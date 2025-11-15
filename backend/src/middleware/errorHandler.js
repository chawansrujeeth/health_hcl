const AppError = require("../utils/appError");

const notFound = (req, _res, next) => {
  next(new AppError(`Route ${req.originalUrl} not found`, 404));
};

const errorHandler = (err, _req, res, _next) => {
  const status = err.statusCode || 500;
  const payload = {
    error: status >= 500 ? "Internal server error" : err.message,
  };

  if (status >= 500) {
    console.error(err);
  } else {
    console.warn(err.message);
  }

  res.status(status).json(payload);
};

module.exports = {
  notFound,
  errorHandler,
};
