const { Pool } = require("pg");

const { DATABASE_URL, NODE_ENV } = process.env;

if (!DATABASE_URL) {
  throw new Error("DATABASE_URL is not defined. Set it in your environment.");
}

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: NODE_ENV === "production" ? { rejectUnauthorized: false } : false,
});

console.log("Postgres pool initialized");

const checkDbConnection = async () => {
  await pool.query("SELECT 1 AS ok;");
  return true;
};

module.exports = {
  pool,
  checkDbConnection,
};
