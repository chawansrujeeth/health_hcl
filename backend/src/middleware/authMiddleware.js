const jwt = require("jsonwebtoken");
const AppError = require("../utils/appError");

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  throw new Error("JWT_SECRET is not defined. Set it in the environment.");
}

const authenticate = (req, _res, next) => {
  const authHeader = req.headers.authorization || "";
  if (!authHeader.toLowerCase().startsWith("bearer ")) {
    return next(new AppError("Missing Authorization header", 401));
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    return next(new AppError("Missing Authorization token", 401));
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    const userId = payload.userId ?? payload.id;
    req.user = {
      id: userId,
      userId,
      role: payload.role,
      email: payload.email ?? null,
    };
    next();
  } catch (error) {
    next(new AppError("Invalid or expired token", 401));
  }
};

const requireRole =
  (roles = []) =>
  (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError("Forbidden", 403));
    }
    next();
  };

module.exports = {
  authenticate,
  requireRole,
};
