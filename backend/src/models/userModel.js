const { pool } = require("../config/db");

const baseUserFields =
  "id, full_name AS \"fullName\", email, phone_number AS \"phoneNumber\", role, created_at AS \"createdAt\"";

const isDbClient = (value) =>
  value && typeof value === "object" && typeof value.query === "function";

const resolveDbArgs = (firstArg, secondArg) => {
  if (isDbClient(firstArg) && secondArg) {
    return { client: firstArg, payload: secondArg };
  }
  return { client: pool, payload: firstArg };
};

const createUser = async (maybeClient, maybePayload) => {
  const { client, payload } = resolveDbArgs(maybeClient, maybePayload);
  const { fullName, email, phoneNumber, passwordHash, role } = payload || {};
  const normalizedEmail = (email || "").toLowerCase();

  const { rows } = await client.query(
    `
      INSERT INTO users (full_name, email, phone_number, password_hash, role)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING ${baseUserFields}
    `,
    [fullName, normalizedEmail, phoneNumber, passwordHash, role]
  );

  return rows[0];
};

const findUserByEmail = async (email) => {
  const normalizedEmail = (email || "").toLowerCase();
  const { rows } = await pool.query(
    `
      SELECT ${baseUserFields}, password_hash
      FROM users
      WHERE email = $1
    `,
    [normalizedEmail]
  );
  return rows[0] || null;
};

const findUserById = async (id) => {
  const { rows } = await pool.query(
    `
      SELECT ${baseUserFields}
      FROM users
      WHERE id = $1
    `,
    [id]
  );
  return rows[0] || null;
};

const getPatientIdByUserId = async (userId, client = pool) => {
  const executor = isDbClient(client) ? client : pool;
  const { rows } = await executor.query(
    "SELECT id FROM patients WHERE user_id = $1",
    [userId]
  );
  return rows[0]?.id ?? null;
};

const getDoctorIdByUserId = async (userId, client = pool) => {
  const executor = isDbClient(client) ? client : pool;
  const { rows } = await executor.query(
    "SELECT id FROM doctors WHERE user_id = $1",
    [userId]
  );
  return rows[0]?.id ?? null;
};

module.exports = {
  createUser,
  findUserByEmail,
  findUserById,
  getPatientIdByUserId,
  getDoctorIdByUserId,
};
