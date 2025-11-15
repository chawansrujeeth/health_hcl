const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");

const AppError = require("../utils/appError");
const asyncHandler = require("../utils/asyncHandler");
const { pool } = require("../config/db");
const {
  createUser,
  findUserByEmail,
  findUserById,
} = require("../models/userModel");
const { createPatient, findPatientByUserId } = require("../models/patientModel");
const {
  createDoctor,
  findDoctorByUserId,
} = require("../models/doctorModel");
const {
  normalizeWorkingDays,
  validateTime,
  timeToMinutes,
  ensurePositiveNumber,
  ensureNotEmpty,
} = require("../utils/validators");

const SALT_ROUNDS = 10;
const ALLOWED_GENDERS = new Set(["MALE", "FEMALE", "OTHER"]);
const ALLOWED_SLOT_DURATIONS = [15, 20, 30];

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined. Set it in the environment.");
}

const signToken = (user) =>
  jwt.sign({ id: user.id, role: user.role }, JWT_SECRET, {
    expiresIn: "12h",
  });

const formatUser = (user) => ({
  id: user.id,
  fullName: user.fullName,
  email: user.email,
  phoneNumber: user.phoneNumber,
  role: user.role,
  createdAt: user.createdAt,
});

const ensureGender = (value) => {
  const normalized = String(value || "").toUpperCase();
  if (!ALLOWED_GENDERS.has(normalized)) {
    throw new AppError("gender must be MALE, FEMALE or OTHER", 400);
  }
  return normalized;
};

const registerPatient = asyncHandler(async (req, res) => {
  const requiredFields = [
    "fullName",
    "email",
    "phoneNumber",
    "password",
    "dateOfBirth",
    "gender",
    "city",
    "state",
    "pincode",
  ];

  const missing = requiredFields.filter((field) => !req.body[field]);
  if (missing.length) {
    throw new AppError(`Missing fields: ${missing.join(", ")}`, 400);
  }

  const email = req.body.email.toLowerCase();
  const existing = await findUserByEmail(email);
  if (existing) {
    throw new AppError("Email already registered", 409);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const passwordHash = await bcrypt.hash(req.body.password, SALT_ROUNDS);
    const user = await createUser(client, {
      fullName: req.body.fullName.trim(),
      email,
      phoneNumber: req.body.phoneNumber,
      passwordHash,
      role: "PATIENT",
    });

    const patientProfile = await createPatient(client, {
      userId: user.id,
      dateOfBirth: req.body.dateOfBirth,
      gender: ensureGender(req.body.gender),
      city: req.body.city.trim(),
      state: req.body.state.trim(),
      pincode: req.body.pincode.trim(),
    });

    await client.query("COMMIT");

    res.status(201).json({
      token: signToken(user),
      user: {
        ...formatUser(user),
        patientProfile,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const registerDoctor = asyncHandler(async (req, res) => {
  const requiredFields = [
    "fullName",
    "email",
    "phoneNumber",
    "password",
    "clinicCity",
    "clinicState",
    "clinicPincode",
    "specialization",
    "yearsExperience",
    "consultationFee",
    "workingDays",
    "availableStartTime",
    "availableEndTime",
    "slotDurationMinutes",
  ];

  const missing = requiredFields.filter((field) => !req.body[field]);
  if (missing.length) {
    throw new AppError(`Missing fields: ${missing.join(", ")}`, 400);
  }

  const email = req.body.email.toLowerCase();
  const existing = await findUserByEmail(email);
  if (existing) {
    throw new AppError("Email already registered", 409);
  }

  const workingDays = normalizeWorkingDays(req.body.workingDays);
  const availableStartTime = validateTime(
    req.body.availableStartTime,
    "availableStartTime"
  );
  const availableEndTime = validateTime(
    req.body.availableEndTime,
    "availableEndTime"
  );

  if (timeToMinutes(availableEndTime) <= timeToMinutes(availableStartTime)) {
    throw new AppError("availableEndTime must be after availableStartTime", 400);
  }

  const slotDuration = ensurePositiveNumber(
    req.body.slotDurationMinutes,
    "slotDurationMinutes"
  );

  if (!ALLOWED_SLOT_DURATIONS.includes(slotDuration)) {
    throw new AppError(
      `slotDurationMinutes must be one of: ${ALLOWED_SLOT_DURATIONS.join(
        ", "
      )}`,
      400
    );
  }

  const yearsExperience = ensurePositiveNumber(
    req.body.yearsExperience,
    "yearsExperience",
    { allowZero: true }
  );
  const consultationFee = ensurePositiveNumber(
    req.body.consultationFee,
    "consultationFee"
  );

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const passwordHash = await bcrypt.hash(req.body.password, SALT_ROUNDS);
    const user = await createUser(client, {
      fullName: req.body.fullName.trim(),
      email,
      phoneNumber: req.body.phoneNumber,
      passwordHash,
      role: "DOCTOR",
    });

    await createDoctor(client, {
      userId: user.id,
      hospitalName: req.body.hospitalName?.trim(),
      clinicCity: req.body.clinicCity.trim(),
      clinicState: req.body.clinicState.trim(),
      clinicPincode: req.body.clinicPincode.trim(),
      specialization: req.body.specialization.trim(),
      yearsExperience,
      consultationFee,
      workingDays,
      availableStartTime,
      availableEndTime,
      slotDurationMinutes: slotDuration,
      medicalRegNo: req.body.medicalRegNo?.trim(),
      licenseDocumentUrl: req.body.licenseDocumentUrl?.trim(),
    });

    await client.query("COMMIT");

    const doctorProfile = await findDoctorByUserId(user.id);

    res.status(201).json({
      token: signToken(user),
      user: {
        ...formatUser(user),
        doctorProfile,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const login = asyncHandler(async (req, res) => {
  const email = ensureNotEmpty(req.body.email, "email").toLowerCase();
  const password = ensureNotEmpty(req.body.password, "password");

  const user = await findUserByEmail(email);
  if (!user) {
    throw new AppError("Invalid credentials", 401);
  }

  const passwordMatch = await bcrypt.compare(password, user.password_hash);
  if (!passwordMatch) {
    throw new AppError("Invalid credentials", 401);
  }

  delete user.password_hash;

  let profile = null;
  if (user.role === "PATIENT") {
    profile = await findPatientByUserId(user.id);
  } else if (user.role === "DOCTOR") {
    profile = await findDoctorByUserId(user.id);
  }

  res.json({
    token: signToken(user),
    user: {
      ...formatUser(user),
      profile,
    },
  });
});

const getProfile = asyncHandler(async (req, res) => {
  const user = await findUserById(req.user.id);
  if (!user) {
    throw new AppError("User not found", 404);
  }

  let profile = null;
  if (user.role === "PATIENT") {
    profile = await findPatientByUserId(user.id);
  } else if (user.role === "DOCTOR") {
    profile = await findDoctorByUserId(user.id);
  }

  res.json({
    user: {
      ...formatUser(user),
      profile,
    },
  });
});

module.exports = {
  registerPatient,
  registerDoctor,
  login,
  getProfile,
};
