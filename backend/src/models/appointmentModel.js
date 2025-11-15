const { pool } = require("../config/db");

const APPOINTMENT_STATUS = Object.freeze({
  BOOKED: "BOOKED",
  CANCELLED: "CANCELLED",
});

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

const baseSelectQuery = `SELECT ${appointmentFields} FROM appointments`;

const isDbClient = (value) =>
  value && typeof value === "object" && typeof value.query === "function";

const getClient = (maybeClient) =>
  isDbClient(maybeClient) ? maybeClient : pool;

const resolveDbArgs = (firstArg, secondArg) => {
  if (isDbClient(firstArg) && secondArg) {
    return { client: firstArg, payload: secondArg };
  }
  return { client: pool, payload: firstArg };
};

const queryOne = async (query, params = [], maybeClient) => {
  const client = getClient(maybeClient);
  const { rows } = await client.query(query, params);
  return rows[0] || null;
};

const queryMany = async (query, params = [], maybeClient) => {
  const client = getClient(maybeClient);
  const { rows } = await client.query(query, params);
  return rows;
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
      APPOINTMENT_STATUS.BOOKED,
    ]
  );

  return result.rows[0];
};

const findAppointmentById = async (appointmentId, maybeClient) =>
  queryOne(`${baseSelectQuery} WHERE id = $1`, [appointmentId], maybeClient);

const findConflictingAppointment = async (
  doctorId,
  appointmentDate,
  startTime,
  endTime,
  maybeClient
) =>
  queryOne(
    `
      ${baseSelectQuery}
      WHERE doctor_id = $1
        AND appointment_date = $2
        AND status = $5
        AND start_time < $4
        AND end_time > $3
      LIMIT 1
    `,
    [doctorId, appointmentDate, startTime, endTime, APPOINTMENT_STATUS.BOOKED],
    maybeClient
  );

const getBookedAppointmentsForDoctorOnDate = async (
  doctorId,
  appointmentDate,
  maybeClient
) =>
  queryMany(
    `
      ${baseSelectQuery}
      WHERE doctor_id = $1
        AND appointment_date = $2
        AND status = $3
      ORDER BY start_time
    `,
    [doctorId, appointmentDate, APPOINTMENT_STATUS.BOOKED],
    maybeClient
  );

const updateAppointmentSlot = async (
  { appointmentId, appointmentDate, startTime, endTime },
  maybeClient
) =>
  queryOne(
    `
      UPDATE appointments
      SET appointment_date = $2,
          start_time = $3,
          end_time = $4,
          updated_at = NOW()
      WHERE id = $1
      RETURNING ${appointmentFields}
    `,
    [appointmentId, appointmentDate, startTime, endTime],
    maybeClient
  );

const cancelAppointment = async (appointmentId, maybeClient) =>
  queryOne(
    `
      UPDATE appointments
      SET status = $2,
          updated_at = NOW()
      WHERE id = $1
      RETURNING ${appointmentFields}
    `,
    [appointmentId, APPOINTMENT_STATUS.CANCELLED],
    maybeClient
  );

const updateAppointmentStatus = async (appointmentId, status, maybeClient) =>
  queryOne(
    `
      UPDATE appointments
      SET status = $2,
          updated_at = NOW()
      WHERE id = $1
      RETURNING ${appointmentFields}
    `,
    [appointmentId, status],
    maybeClient
  );

const listAppointmentsForPatient = async (patientId, maybeClient) =>
  queryMany(
    `
      ${baseSelectQuery}
      WHERE patient_id = $1
      ORDER BY appointment_date, start_time
    `,
    [patientId],
    maybeClient
  );

const listAppointmentsForDoctor = async (doctorId, maybeClient) =>
  queryMany(
    `
      ${baseSelectQuery}
      WHERE doctor_id = $1
      ORDER BY appointment_date, start_time
    `,
    [doctorId],
    maybeClient
  );

module.exports = {
  APPOINTMENT_STATUS,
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
