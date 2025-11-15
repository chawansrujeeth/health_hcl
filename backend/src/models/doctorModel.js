const { pool } = require("../config/db");

const doctorFields = `
  d.id,
  d.user_id AS "userId",
  d.hospital_name AS "hospitalName",
  d.clinic_city AS "clinicCity",
  d.clinic_state AS "clinicState",
  d.clinic_pincode AS "clinicPincode",
  d.specialization,
  d.years_experience AS "yearsExperience",
  d.consultation_fee AS "consultationFee",
  d.working_days AS "workingDays",
  d.available_start_time AS "availableStartTime",
  d.available_end_time AS "availableEndTime",
  d.slot_duration_minutes AS "slotDurationMinutes",
  d.medical_reg_no AS "medicalRegNo",
  d.license_document_url AS "licenseDocumentUrl",
  d.created_at AS "createdAt",
  u.full_name AS "fullName",
  u.email,
  u.phone_number AS "phoneNumber"
`;

const isDbClient = (value) =>
  value && typeof value === "object" && typeof value.query === "function";

const resolveDbArgs = (firstArg, secondArg) => {
  if (isDbClient(firstArg) && secondArg) {
    return { client: firstArg, payload: secondArg };
  }
  return { client: pool, payload: firstArg };
};

const createDoctor = async (maybeClient, maybePayload) => {
  const { client, payload } = resolveDbArgs(maybeClient, maybePayload);
  const {
    userId,
    hospitalName,
    clinicCity,
    clinicState,
    clinicPincode,
    specialization,
    yearsExperience,
    consultationFee,
    workingDays,
    availableStartTime,
    availableEndTime,
    slotDurationMinutes,
    medicalRegNo,
    licenseDocumentUrl,
  } = payload || {};

  const { rows } = await client.query(
    `
      INSERT INTO doctors (
        user_id,
        hospital_name,
        clinic_city,
        clinic_state,
        clinic_pincode,
        specialization,
        years_experience,
        consultation_fee,
        working_days,
        available_start_time,
        available_end_time,
        slot_duration_minutes,
        medical_reg_no,
        license_document_url
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
      RETURNING id, user_id AS "userId", specialization, clinic_city AS "clinicCity"
    `,
    [
      userId,
      hospitalName || null,
      clinicCity,
      clinicState,
      clinicPincode,
      specialization,
      yearsExperience,
      consultationFee,
      workingDays,
      availableStartTime,
      availableEndTime,
      slotDurationMinutes,
      medicalRegNo || null,
      licenseDocumentUrl || null,
    ]
  );

  return rows[0];
};

const findDoctorById = async (doctorId) => {
  const { rows } = await pool.query(
    `
      SELECT ${doctorFields}
      FROM doctors d
      INNER JOIN users u ON d.user_id = u.id
      WHERE d.id = $1
    `,
    [doctorId]
  );
  return rows[0] || null;
};

const findDoctorByUserId = async (userId) => {
  const { rows } = await pool.query(
    `
      SELECT ${doctorFields}
      FROM doctors d
      INNER JOIN users u ON d.user_id = u.id
      WHERE d.user_id = $1
    `,
    [userId]
  );
  return rows[0] || null;
};

const listDoctors = async () => {
  const { rows } = await pool.query(
    `
      SELECT ${doctorFields}
      FROM doctors d
      INNER JOIN users u ON d.user_id = u.id
      ORDER BY u.full_name
    `
  );
  return rows;
};

const createDoctorProfile = (...args) => createDoctor(...args);

module.exports = {
  createDoctor,
  createDoctorProfile,
  findDoctorById,
  findDoctorByUserId,
  listDoctors,
};
