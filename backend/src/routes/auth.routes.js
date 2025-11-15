const express = require("express");
const {
  signupPatient,
  signupDoctor,
  login,
} = require("../controllers/auth.controller");
const {
  authenticate,
  requireRole,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/signup/patient", signupPatient);
router.post("/register/patient", signupPatient);
router.post(
  "/signup/doctor",
  authenticate,
  requireRole(["ADMIN"]),
  signupDoctor
);
router.post(
  "/register/doctor",
  authenticate,
  requireRole(["ADMIN"]),
  signupDoctor
);
router.post("/login", login);

module.exports = router;
