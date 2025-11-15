const AppError = require("../utils/appError");
const asyncHandler = require("../utils/asyncHandler");
const {
  listDoctors,
  findDoctorById,
  findDoctorByUserId,
} = require("../models/doctorModel");

const listAllDoctors = asyncHandler(async (_req, res) => {
  const doctors = await listDoctors();
  res.json({ doctors });
});

const getDoctor = asyncHandler(async (req, res) => {
  const doctorId = Number(req.params.doctorId);
  if (Number.isNaN(doctorId)) {
    throw new AppError("doctorId must be a number", 400);
  }

  const doctor = await findDoctorById(doctorId);
  if (!doctor) {
    throw new AppError("Doctor not found", 404);
  }

  res.json({ doctor });
});

const getDoctorProfile = asyncHandler(async (req, res) => {
  const doctor = await findDoctorByUserId(req.user.id);
  if (!doctor) {
    throw new AppError("Doctor profile not found", 404);
  }

  res.json({ doctor });
});

module.exports = {
  listAllDoctors,
  getDoctor,
  getDoctorProfile,
};
