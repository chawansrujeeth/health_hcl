const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const dotenv = require("dotenv");

dotenv.config();

const { checkDbConnection } = require("./config/db");
const authRoutes = require("./routes/auth.routes");
const doctorRoutes = require("./routes/doctor.routes");
const appointmentRoutes = require("./routes/appointmentRoutes");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "1mb" }));
app.use("/auth", authRoutes);
app.use("/api/auth", authRoutes);
app.use("/doctors", doctorRoutes);
app.use("/api/doctors", doctorRoutes);
app.use(express.urlencoded({ extended: true }));
app.use(
  morgan(process.env.NODE_ENV === "production" ? "combined" : "dev")
);

app.get("/", (req, res) => {
  res.json({ status: "ok", service: "clinic-api" });
});

app.get("/health", async (req, res) => {
  try {
    await checkDbConnection();
    res.status(200).json({ status: "ok", db: "up" });
  } catch (error) {
    console.error("Health check failed:", error);
    res.status(500).json({ status: "error", db: "down" });
  }
});

app.use("/api/appointments", appointmentRoutes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
