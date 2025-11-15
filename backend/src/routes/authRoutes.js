const express = require("express");
const {
  registerPatient,
  registerDoctor,
  login,
  getProfile,
} = require("../controllers/authController");
const { authenticate } = require("../middleware/authMiddleware");

const router = express.Router();

router.post("/register/patient", registerPatient);
router.post("/register/doctor", registerDoctor);
router.post("/login", login);
router.get("/me", authenticate, getProfile);

module.exports = router;
