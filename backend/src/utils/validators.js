const AppError = require("./appError");

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;
const allowedWorkingDays = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];

const ensureNotEmpty = (value, field) => {
  if (value === undefined || value === null || value === "") {
    throw new AppError(`${field} is required`, 400);
  }
  return value;
};

const normalizeWorkingDays = (value) => {
  ensureNotEmpty(value, "workingDays");
  const asArray = Array.isArray(value)
    ? value
    : String(value)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);

  if (!asArray.length) {
    throw new AppError("Provide at least one working day", 400);
  }

  const normalized = asArray.map((day) => {
    const upper = day.toUpperCase();
    const short = upper.slice(0, 3);
    if (!allowedWorkingDays.includes(short)) {
      throw new AppError(
        `Invalid working day "${day}". Use MON, TUE, ... SUN.`,
        400
      );
    }
    return short;
  });

  return Array.from(new Set(normalized));
};

const validateTime = (value, field) => {
  ensureNotEmpty(value, field);
  if (!timeRegex.test(value)) {
    throw new AppError(`${field} must follow HH:MM 24h format`, 400);
  }
  return value;
};

const timeToMinutes = (value) => {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
};

const validateDate = (value, field = "date") => {
  ensureNotEmpty(value, field);
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) {
    throw new AppError(`${field} is not a valid date`, 400);
  }
  return value;
};

const ensureFutureOrToday = (value, field) => {
  const dateValue = new Date(validateDate(value, field));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (dateValue < today) {
    throw new AppError(`${field} cannot be in the past`, 400);
  }
  return value;
};

const ensurePositiveNumber = (value, field, { allowZero = false } = {}) => {
  const numeric = Number(value);
  if (Number.isNaN(numeric)) {
    throw new AppError(`${field} must be a number`, 400);
  }
  if (numeric < 0 || (!allowZero && numeric === 0)) {
    throw new AppError(
      `${field} must be ${allowZero ? "positive or zero" : "greater than zero"}`,
      400
    );
  }
  return numeric;
};

module.exports = {
  normalizeWorkingDays,
  validateTime,
  timeToMinutes,
  validateDate,
  ensureFutureOrToday,
  ensurePositiveNumber,
  ensureNotEmpty,
};
