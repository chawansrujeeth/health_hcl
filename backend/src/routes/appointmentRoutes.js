const express = require("express");
const {
  createAppointment,
  listAppointments,
  cancelAppointment,
} = require("../controllers/appointmentController");
const {
  authenticate,
  requireRole,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.use(authenticate);

router.get("/", listAppointments);
router.post("/", requireRole(["PATIENT"]), createAppointment);
router.patch(
  "/:appointmentId/cancel",
  requireRole(["PATIENT", "DOCTOR"]),
  cancelAppointment
);

module.exports = router;
