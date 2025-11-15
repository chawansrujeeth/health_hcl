const { pool } = require("../config/db");

const isDbClient = (value) =>
  value && typeof value === "object" && typeof value.query === "function";

const appointmentFields = `
  id,
  patient_id AS "patientId",
  doctor_id AS "doctorId",
  appointment_date AS "appointmentDate",
  start_time AS "startTime",
  end_time AS "endTime",
  diagnosis,
  status,
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`;

const resolveDbArgs = (firstArg, secondArg) => {
  if (isDbClient(firstArg) && secondArg) {
    return { client: firstArg, payload: secondArg };
  }
  return { client: pool, payload: firstArg };
};

const createAppointment = async (maybeClient, maybePayload) => {
  const { client, payload } = resolveDbArgs(maybeClient, maybePayload);
  const {
    patientId,
    doctorId,
    appointmentDate,
    startTime,
    endTime,
    diagnosis,
  } = payload || {};

  const result = await client.query(
    `
      INSERT INTO appointments (
        patient_id,
        doctor_id,
        appointment_date,
        start_time,
        end_time,
        diagnosis,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING ${appointmentFields}
    `,
    [
      patientId,
      doctorId,
      appointmentDate,
      startTime,
      endTime,
      diagnosis ?? null,
      "BOOKED",
    ]
  );

  return result.rows[0];
};

const findAppointmentById = async (appointmentId) => {
  const result = await pool.query(
    `SELECT ${appointmentFields} FROM appointments WHERE id = $1`,
    [appointmentId]
  );

  return result.rows[0] || null;
};

const findConflictingAppointment = async (
  doctorId,
  appointmentDate,
  startTime,
  endTime,
  maybeClient
) => {
  const client = isDbClient(maybeClient) ? maybeClient : pool;
  const result = await client.query(
    `
      SELECT ${appointmentFields}
      FROM appointments
      WHERE doctor_id = $1
        AND appointment_date = $2
        AND status = 'BOOKED'
        AND start_time < $4
        AND end_time > $3
      LIMIT 1
    `,
    [doctorId, appointmentDate, startTime, endTime]
  );

  return result.rows[0] || null;
};

const getBookedAppointmentsForDoctorOnDate = async (
  doctorId,
  appointmentDate
) => {
  const result = await pool.query(
    `
      SELECT ${appointmentFields}
      FROM appointments
      WHERE doctor_id = $1
        AND appointment_date = $2
        AND status = 'BOOKED'
      ORDER BY start_time
    `,
    [doctorId, appointmentDate]
  );

  return result.rows;
};

const updateAppointmentSlot = async ({
  appointmentId,
  appointmentDate,
  startTime,
  endTime,
}) => {
  const result = await pool.query(
    `
      UPDATE appointments
      SET appointment_date = $2,
          start_time = $3,
          end_time = $4,
          updated_at = NOW()
      WHERE id = $1
      RETURNING ${appointmentFields}
    `,
    [appointmentId, appointmentDate, startTime, endTime]
  );

  return result.rows[0] || null;
};

const cancelAppointment = async (appointmentId) => {
  const result = await pool.query(
    `
      UPDATE appointments
      SET status = 'CANCELLED',
          updated_at = NOW()
      WHERE id = $1
      RETURNING ${appointmentFields}
    `,
    [appointmentId]
  );

  return result.rows[0] || null;
};

const updateAppointmentStatus = async (appointmentId, status) => {
  const result = await pool.query(
    `
      UPDATE appointments
      SET status = $2,
          updated_at = NOW()
      WHERE id = $1
      RETURNING ${appointmentFields}
    `,
    [appointmentId, status]
  );

  return result.rows[0] || null;
};

const listAppointmentsForPatient = async (patientId) => {
  const result = await pool.query(
    `
      SELECT ${appointmentFields}
      FROM appointments
      WHERE patient_id = $1
      ORDER BY appointment_date, start_time
    `,
    [patientId]
  );

  return result.rows;
};

const listAppointmentsForDoctor = async (doctorId) => {
  const result = await pool.query(
    `
      SELECT ${appointmentFields}
      FROM appointments
      WHERE doctor_id = $1
      ORDER BY appointment_date, start_time
    `,
    [doctorId]
  );

  return result.rows;
};

module.exports = {
  createAppointment,
  findAppointmentById,
  findConflictingAppointment,
  getBookedAppointmentsForDoctorOnDate,
  updateAppointmentSlot,
  cancelAppointment,
  updateAppointmentStatus,
  listAppointmentsForPatient,
  listAppointmentsForDoctor,
};
