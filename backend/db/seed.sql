INSERT INTO users (full_name, email, phone_number, password_hash, role)
VALUES
    ('Clinic Admin', 'admin123@gmail.com', '0000000000', '$2b$10$PG7tvpSQB99FpbYB5hhXDOa8Fh./eOPrZFbilEI8KQHyG.LK9RxXS', 'ADMIN')
ON CONFLICT (email) DO NOTHING;

INSERT INTO users (full_name, email, phone_number, password_hash, role)
VALUES
    ('Test Patient', 'patient@example.com', '9999999999', 'hashed-password', 'PATIENT'),
    ('Dr. Test Doctor', 'doctor@example.com', '8888888888', 'hashed-password', 'DOCTOR');

INSERT INTO patients (user_id, date_of_birth, gender, city, state, pincode)
VALUES
    (
        (SELECT id FROM users WHERE email = 'patient@example.com'),
        '1995-01-01',
        'MALE',
        'Delhi',
        'Delhi',
        '110001'
    );

INSERT INTO doctors (
    user_id,
    hospital_name,
    clinic_city,
    clinic_state,
    clinic_pincode,
    specialization,
    years_experience,
    consultation_fee,
    working_days,
    available_start_time,
    available_end_time,
    slot_duration_minutes,
    medical_reg_no,
    license_document_url
)
VALUES
    (
        (SELECT id FROM users WHERE email = 'doctor@example.com'),
        'City Hospital',
        'Delhi',
        'Delhi',
        '110001',
        'Dermatology',
        5,
        500.00,
        ARRAY['MON', 'TUE', 'WED', 'THU', 'FRI'],
        '10:00',
        '17:00',
        20,
        'REG-12345',
        NULL
    );

INSERT INTO appointments (
    patient_id,
    doctor_id,
    appointment_date,
    start_time,
    end_time,
    status
)
VALUES
    (
        (SELECT id FROM patients WHERE user_id = (SELECT id FROM users WHERE email = 'patient@example.com')),
        (SELECT id FROM doctors WHERE user_id = (SELECT id FROM users WHERE email = 'doctor@example.com')),
        '2025-12-01',
        '10:00',
        '10:20',
        'BOOKED'
    );
