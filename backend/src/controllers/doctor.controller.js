const { pool } = require("../config/db");
const { generateSlots } = require("../utils/slotUtils");
const { getBookedAppointmentsForDoctorOnDate } = require("../models/appointmentModel");
const { findDoctorByUserId } = require("../models/doctorModel");
const {
  normalizeWorkingDays: normalizeWorkingDaysInput,
  validateTime,
  timeToMinutes,
  ensurePositiveNumber,
} = require("../utils/validators");

const ALLOWED_SLOT_DURATIONS = [15, 20, 30];

const normalizeWorkingDays = (value) => {
  if (!value) {
    return [];
  }

  if (Array.isArray(value)) {
    return value.map((day) => day.toUpperCase());
  }

  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) {
        return parsed.map((day) => String(day).toUpperCase());
      }
    } catch (_error) {
      // ignore parsing errors, fall back to comma split
    }
    return value.split(",").map((day) => day.trim().toUpperCase());
  }

  return [];
};

const baseDoctorFields = `
  d.id AS "id",
  d.id AS "doctorId",
  u.full_name AS "fullName",
  u.email,
  u.phone_number AS "phoneNumber",
  d.specialization,
  d.years_experience AS "yearsExperience",
  d.consultation_fee AS "consultationFee",
  d.clinic_city AS "clinicCity",
  d.clinic_state AS "clinicState",
  d.clinic_pincode AS "clinicPincode"
`;

const detailedDoctorFields = `
  ${baseDoctorFields},
  d.working_days AS "workingDays",
  d.available_start_time AS "availableStartTime",
  d.available_end_time AS "availableEndTime",
  d.slot_duration_minutes AS "slotDurationMinutes"
`;

const formatTimeToHHMM = (timeValue) => {
  if (!timeValue) {
    return null;
  }

  const [hours = "00", minutes = "00"] = String(timeValue).split(":");
  return `${hours.padStart(2, "0")}:${minutes.padStart(2, "0")}`;
};

const getAllDoctors = async (req, res) => {
  const { specialization } = req.query;

  try {
    let query = `
      SELECT
        ${baseDoctorFields}
      FROM doctors d
      INNER JOIN users u ON d.user_id = u.id
    `;
    const params = [];

    if (specialization) {
      params.push(`%${specialization}%`);
      query += ` WHERE d.specialization ILIKE $${params.length}`;
    }

    query += " ORDER BY u.full_name";

    const result = await pool.query(query, params);
    res.status(200).json({ doctors: result.rows });
  } catch (error) {
    console.error("Failed to fetch doctors", error);
    res.status(500).json({ message: "Failed to fetch doctors" });
  }
};

const getDoctorById = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `
        SELECT
          ${detailedDoctorFields}
        FROM doctors d
        INNER JOIN users u ON d.user_id = u.id
        WHERE d.id = $1
      `,
      [id]
    );

    const doctor = result.rows[0];
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    return res.status(200).json({ doctor });
  } catch (error) {
    console.error("Failed to fetch doctor", error);
    return res.status(500).json({ message: "Failed to fetch doctor" });
  }
};

const getDoctorProfile = async (req, res) => {
  if (!req.user || req.user.role !== "DOCTOR") {
    return res.status(403).json({ message: "Forbidden" });
  }

  try {
    const result = await pool.query(
      `
        SELECT
          ${detailedDoctorFields}
        FROM doctors d
        INNER JOIN users u ON d.user_id = u.id
        WHERE d.user_id = $1
      `,
      [req.user.userId]
    );

    const doctor = result.rows[0];
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    return res.status(200).json({ doctor });
  } catch (error) {
    console.error("Failed to fetch doctor profile", error);
    return res.status(500).json({ message: "Failed to fetch doctor profile" });
  }
};

const updateDoctorSchedule = async (req, res) => {
  if (!req.user || req.user.role !== "DOCTOR") {
    return res.status(403).json({ message: "Forbidden" });
  }

  const payload = {
    workingDays: normalizeWorkingDaysInput(req.body.workingDays),
    availableStartTime: validateTime(
      req.body.availableStartTime,
      "availableStartTime"
    ),
    availableEndTime: validateTime(
      req.body.availableEndTime,
      "availableEndTime"
    ),
    slotDurationMinutes: ensurePositiveNumber(
      req.body.slotDurationMinutes,
      "slotDurationMinutes"
    ),
  };

  if (
    timeToMinutes(payload.availableEndTime) <=
    timeToMinutes(payload.availableStartTime)
  ) {
    return res
      .status(400)
      .json({ message: "availableEndTime must be after availableStartTime" });
  }

  if (!ALLOWED_SLOT_DURATIONS.includes(payload.slotDurationMinutes)) {
    return res.status(400).json({
      message: `slotDurationMinutes must be one of: ${ALLOWED_SLOT_DURATIONS.join(
        ", "
      )}`,
    });
  }

  try {
    const result = await pool.query(
      `
        UPDATE doctors
        SET
          working_days = $1,
          available_start_time = $2,
          available_end_time = $3,
          slot_duration_minutes = $4
        WHERE user_id = $5
        RETURNING id
      `,
      [
        payload.workingDays,
        payload.availableStartTime,
        payload.availableEndTime,
        payload.slotDurationMinutes,
        req.user.userId,
      ]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    const doctor = await findDoctorByUserId(req.user.userId);
    return res.status(200).json({ doctor });
  } catch (error) {
    console.error("Failed to update doctor schedule", error);
    return res
      .status(500)
      .json({ message: "Failed to update doctor schedule" });
  }
};

const getDoctorFreeSlots = async (req, res) => {
  const { id } = req.params;
  const { date } = req.query;

  if (!date) {
    return res.status(400).json({
      message: "date query param is required (YYYY-MM-DD)",
    });
  }

  const requestedDate = new Date(date);
  if (Number.isNaN(requestedDate.getTime())) {
    return res.status(400).json({
      message: "date query param is required (YYYY-MM-DD)",
    });
  }

  try {
    const doctorResult = await pool.query(
      `
        SELECT
          d.id AS "doctorId",
          d.working_days AS "workingDays",
          d.available_start_time AS "availableStartTime",
          d.available_end_time AS "availableEndTime",
          d.slot_duration_minutes AS "slotDurationMinutes"
        FROM doctors d
        WHERE d.id = $1
      `,
      [id]
    );

    const doctor = doctorResult.rows[0];
    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    const weekdayCodes = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
    const dayCode = weekdayCodes[requestedDate.getUTCDay()];
    const workingDays = normalizeWorkingDays(doctor.workingDays);

    if (!workingDays.includes(dayCode)) {
      return res.status(200).json({ doctorId: Number(id), date, slots: [] });
    }

    const slots = generateSlots({
      startTime: doctor.availableStartTime,
      endTime: doctor.availableEndTime,
      slotDurationMinutes: doctor.slotDurationMinutes,
    });

    const bookedAppointments =
      await getBookedAppointmentsForDoctorOnDate(id, date);

    const bookedStartTimes = new Set(
      bookedAppointments
        .map((appointment) =>
          formatTimeToHHMM(appointment.start_time || appointment.startTime)
        )
        .filter(Boolean)
    );

    const availableSlots = slots.filter(
      (slot) => !bookedStartTimes.has(slot.startTime)
    );

    return res.status(200).json({
      doctorId: Number(id),
      date,
      slots: availableSlots,
    });
  } catch (error) {
    console.error("Failed to fetch free slots", error);
    return res.status(500).json({ message: "Failed to fetch free slots" });
  }
};

module.exports = {
  getAllDoctors,
  getDoctorById,
  getDoctorProfile,
  updateDoctorSchedule,
  getDoctorFreeSlots,
};
