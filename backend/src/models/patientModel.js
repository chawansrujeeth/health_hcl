const { pool } = require("../config/db");

const patientFields = `
  id,
  user_id AS "userId",
  date_of_birth AS "dateOfBirth",
  gender,
  city,
  state,
  pincode,
  created_at AS "createdAt"
`;

const isDbClient = (value) =>
  value && typeof value === "object" && typeof value.query === "function";

const resolveDbArgs = (firstArg, secondArg) => {
  if (isDbClient(firstArg) && secondArg) {
    return { client: firstArg, payload: secondArg };
  }
  return { client: pool, payload: firstArg };
};

const createPatient = async (maybeClient, maybePayload) => {
  const { client, payload } = resolveDbArgs(maybeClient, maybePayload);
  const { userId, dateOfBirth, gender, city, state, pincode } = payload || {};

  const { rows } = await client.query(
    `
      INSERT INTO patients (user_id, date_of_birth, gender, city, state, pincode)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING ${patientFields}
    `,
    [userId, dateOfBirth, gender, city, state, pincode]
  );

  return rows[0];
};

const findPatientByUserId = async (userId) => {
  const { rows } = await pool.query(
    `SELECT ${patientFields} FROM patients WHERE user_id = $1`,
    [userId]
  );
  return rows[0] || null;
};

const createPatientProfile = (...args) => createPatient(...args);

module.exports = {
  createPatient,
  createPatientProfile,
  findPatientByUserId,
};
