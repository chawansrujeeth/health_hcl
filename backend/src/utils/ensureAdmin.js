const bcrypt = require("bcrypt");

const { pool } = require("../config/db");
const { createUser, findUserByEmail } = require("../models/userModel");

const DEFAULT_ADMIN_EMAIL =
  process.env.DEFAULT_ADMIN_EMAIL || "admin123@gmail.com";
const DEFAULT_ADMIN_PASSWORD =
  process.env.DEFAULT_ADMIN_PASSWORD || "1234";
const DEFAULT_ADMIN_NAME =
  process.env.DEFAULT_ADMIN_NAME || "Clinic Admin";
const DEFAULT_ADMIN_PHONE =
  process.env.DEFAULT_ADMIN_PHONE || "0000000000";
const SALT_ROUNDS = Number(process.env.SALT_ROUNDS || 10);

const ensureDefaultAdmin = async () => {
  const existing = await findUserByEmail(DEFAULT_ADMIN_EMAIL);

  if (!existing) {
    const passwordHash = await bcrypt.hash(
      DEFAULT_ADMIN_PASSWORD,
      SALT_ROUNDS
    );
    await createUser({
      fullName: DEFAULT_ADMIN_NAME,
      email: DEFAULT_ADMIN_EMAIL,
      phoneNumber: DEFAULT_ADMIN_PHONE,
      passwordHash,
      role: "ADMIN",
    });
    console.log(
      `Default admin created (${DEFAULT_ADMIN_EMAIL} / ${DEFAULT_ADMIN_PASSWORD})`
    );
    return;
  }

  const needsRoleUpdate = existing.role !== "ADMIN";
  const hasPassword =
    Boolean(existing.password_hash) &&
    typeof existing.password_hash === "string";

  let needsPasswordUpdate = true;
  if (hasPassword) {
    try {
      needsPasswordUpdate = !(await bcrypt.compare(
        DEFAULT_ADMIN_PASSWORD,
        existing.password_hash
      ));
    } catch (_error) {
      needsPasswordUpdate = true;
    }
  }

  if (!(needsRoleUpdate || needsPasswordUpdate)) {
    return;
  }

  const passwordHash = await bcrypt.hash(
    DEFAULT_ADMIN_PASSWORD,
    SALT_ROUNDS
  );

  await pool.query(
    `
      UPDATE users
      SET role = 'ADMIN',
          full_name = $1,
          phone_number = $2,
          password_hash = $3
      WHERE id = $4
    `,
    [
      DEFAULT_ADMIN_NAME,
      DEFAULT_ADMIN_PHONE,
      passwordHash,
      existing.id,
    ]
  );

  console.log(`Default admin credentials reset for ${DEFAULT_ADMIN_EMAIL}`);
};

module.exports = {
  ensureDefaultAdmin,
};
