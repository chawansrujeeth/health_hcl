const express = require("express");
const {
  getAllDoctors,
  getDoctorById,
  getDoctorProfile,
  updateDoctorSchedule,
  getDoctorFreeSlots,
} = require("../controllers/doctor.controller");
const { authenticate } = require("../middleware/auth");

const router = express.Router();

router.get("/", authenticate, getAllDoctors);
router.get("/me", authenticate, getDoctorProfile);
router.patch("/me/schedule", authenticate, updateDoctorSchedule);
router.get("/:id/slots", authenticate, getDoctorFreeSlots);
router.get("/:id", authenticate, getDoctorById);

module.exports = router;
