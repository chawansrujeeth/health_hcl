const express = require("express");
const {
  signupPatient,
  signupDoctor,
  login,
} = require("../controllers/auth.controller");

const router = express.Router();

router.post("/signup/patient", signupPatient);
router.post("/register/patient", signupPatient);
router.post("/signup/doctor", signupDoctor);
router.post("/register/doctor", signupDoctor);
router.post("/login", login);

module.exports = router;
