const {
  registerPatient,
  registerDoctor,
  login,
  getProfile,
} = require("./authController");

module.exports = {
  signupPatient: registerPatient,
  signupDoctor: registerDoctor,
  login,
  getProfile,
};
