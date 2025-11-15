const AppError = require("../utils/appError");
const asyncHandler = require("../utils/asyncHandler");
const { pool } = require("../config/db");
const {
  getPatientIdByUserId,
  getDoctorIdByUserId,
} = require("../models/userModel");
const { findDoctorById } = require("../models/doctorModel");
const {
  createAppointment,
  findConflictingAppointment,
  listAppointmentsForPatient,
  listAppointmentsForDoctor,
  findAppointmentById,
  updateAppointmentStatus,
} = require("../models/appointmentModel");
const {
  validateTime,
  timeToMinutes,
  ensureFutureOrToday,
  ensureNotEmpty,
} = require("../utils/validators");

const toWeekday = (dateString) => {
  const dayIndex = new Date(dateString).getUTCDay();
  return ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"][dayIndex];
};

const createAppointmentHandler = asyncHandler(async (req, res) => {
  const patientId = await getPatientIdByUserId(req.user.id);
  if (!patientId) {
    throw new AppError("Patient profile not found for this user", 400);
  }

  const doctorId = Number(ensureNotEmpty(req.body.doctorId, "doctorId"));
  if (Number.isNaN(doctorId)) {
    throw new AppError("doctorId must be a number", 400);
  }

  const appointmentDate = ensureFutureOrToday(
    req.body.appointmentDate,
    "appointmentDate"
  );
  const startTime = validateTime(req.body.startTime, "startTime");
  const endTime = validateTime(req.body.endTime, "endTime");
  const diagnosis = req.body.diagnosis?.trim();

  if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
    throw new AppError("endTime must be later than startTime", 400);
  }

  const doctor = await findDoctorById(doctorId);
  if (!doctor) {
    throw new AppError("Doctor not found", 404);
  }

  const appointmentDay = toWeekday(appointmentDate);
  if (!doctor.workingDays.includes(appointmentDay)) {
    throw new AppError(
      `Doctor does not work on ${appointmentDay}`,
      400
    );
  }

  const startMinutes = timeToMinutes(startTime);
  const endMinutes = timeToMinutes(endTime);
  const doctorStart = timeToMinutes(doctor.availableStartTime);
  const doctorEnd = timeToMinutes(doctor.availableEndTime);

  if (startMinutes < doctorStart || endMinutes > doctorEnd) {
    throw new AppError("Requested slot is outside doctor availability", 400);
  }

  const slotLength = endMinutes - startMinutes;
  if (slotLength !== doctor.slotDurationMinutes) {
    throw new AppError(
      `Slot duration must be exactly ${doctor.slotDurationMinutes} minutes`,
      400
    );
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const conflict = await findConflictingAppointment(
      doctorId,
      appointmentDate,
      startTime,
      endTime,
      client
    );
    if (conflict) {
      throw new AppError("This slot is already booked", 409);
    }

    const appointment = await createAppointment(client, {
      patientId,
      doctorId,
      appointmentDate,
      startTime,
      endTime,
      diagnosis,
    });

    await client.query("COMMIT");
    res
      .status(201)
      .json({ appointment: { ...appointment, doctorName: doctor.fullName } });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});

const listAppointmentsHandler = asyncHandler(async (req, res) => {
  const { role } = req.user;
  if (role === "PATIENT") {
    const patientId = await getPatientIdByUserId(req.user.id);
    if (!patientId) {
      throw new AppError("Patient profile not found", 404);
    }
    const appointments = await listAppointmentsForPatient(patientId);
    res.json({ appointments });
    return;
  }

  if (role === "DOCTOR") {
    const doctorId = await getDoctorIdByUserId(req.user.id);
    if (!doctorId) {
      throw new AppError("Doctor profile not found", 404);
    }
    const appointments = await listAppointmentsForDoctor(doctorId);
    res.json({ appointments });
    return;
  }

  throw new AppError("Unsupported role", 403);
});

const cancelAppointmentHandler = asyncHandler(async (req, res) => {
  const appointmentId = Number(req.params.appointmentId);
  if (Number.isNaN(appointmentId)) {
    throw new AppError("appointmentId must be a number", 400);
  }

  const appointment = await findAppointmentById(appointmentId);
  if (!appointment) {
    throw new AppError("Appointment not found", 404);
  }

  if (appointment.status === "CANCELLED") {
    res.json({ appointment });
    return;
  }

  if (req.user.role === "PATIENT") {
    const patientId = await getPatientIdByUserId(req.user.id);
    if (appointment.patientId !== patientId) {
      throw new AppError("You cannot modify this appointment", 403);
    }
  } else if (req.user.role === "DOCTOR") {
    const doctorId = await getDoctorIdByUserId(req.user.id);
    if (appointment.doctorId !== doctorId) {
      throw new AppError("You cannot modify this appointment", 403);
    }
  } else {
    throw new AppError("Unsupported role", 403);
  }

  const updated = await updateAppointmentStatus(appointmentId, "CANCELLED");
  res.json({ appointment: updated });
});

module.exports = {
  createAppointment: createAppointmentHandler,
  listAppointments: listAppointmentsHandler,
  cancelAppointment: cancelAppointmentHandler,
};
