ALTER TABLE appointments
  DROP CONSTRAINT IF EXISTS appointments_doctor_id_appointment_date_start_time_key;

ALTER TABLE appointments
  ADD CONSTRAINT appointments_unique_active_slot
  UNIQUE (doctor_id, appointment_date, start_time, status);
