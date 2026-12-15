-- ============================================================
-- Elderly Care Management System - PostgreSQL schema
-- Run in pgAdmin: create database "elderly_care", open Query Tool, run this file
-- ============================================================

DROP TABLE IF EXISTS notification, medicine_log, meal_log, allocation,
    care_requirement, prescription, medicine, medical_report,
    patient, nurse, doctor, guardian, app_user CASCADE;

-- ---------- Login accounts ----------
CREATE TABLE app_user (
    user_id        SERIAL PRIMARY KEY,
    username       VARCHAR(50)  NOT NULL UNIQUE,
    password_hash  VARCHAR(255) NOT NULL,
    role           VARCHAR(10)  NOT NULL CHECK (role IN ('admin','doctor','nurse')),
    is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMP    NOT NULL DEFAULT NOW()
);

-- ---------- People ----------
CREATE TABLE guardian (
    guardian_id    SERIAL PRIMARY KEY,
    name           VARCHAR(100) NOT NULL,
    phone          VARCHAR(20)  NOT NULL,
    email          VARCHAR(100),
    relationship   VARCHAR(50),
    address        TEXT
);

CREATE TABLE doctor (
    doctor_id      SERIAL PRIMARY KEY,
    user_id        INT NOT NULL UNIQUE REFERENCES app_user(user_id),
    name           VARCHAR(100) NOT NULL,
    specialization VARCHAR(100),
    phone          VARCHAR(20)
);

CREATE TABLE nurse (
    nurse_id       SERIAL PRIMARY KEY,
    user_id        INT NOT NULL UNIQUE REFERENCES app_user(user_id),
    name           VARCHAR(100) NOT NULL,
    phone          VARCHAR(20),
    shift          VARCHAR(10) CHECK (shift IN ('day','night')),
    is_available   BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE patient (
    patient_id     SERIAL PRIMARY KEY,
    guardian_id    INT NOT NULL REFERENCES guardian(guardian_id),
    name           VARCHAR(100) NOT NULL,
    date_of_birth  DATE NOT NULL,
    gender         VARCHAR(10) CHECK (gender IN ('male','female','other')),
    nic_no         VARCHAR(20),
    room_no        VARCHAR(10),
    admission_date DATE NOT NULL DEFAULT CURRENT_DATE,
    status         VARCHAR(20) NOT NULL DEFAULT 'awaiting_checkup'
                   CHECK (status IN ('awaiting_checkup','active','discharged','deceased')),
    created_at     TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- Medical ----------
CREATE TABLE medical_report (
    report_id      SERIAL PRIMARY KEY,
    patient_id     INT NOT NULL REFERENCES patient(patient_id),
    doctor_id      INT NOT NULL REFERENCES doctor(doctor_id),
    report_type    VARCHAR(10) NOT NULL CHECK (report_type IN ('admission','weekly','night')),
    report_date    DATE NOT NULL DEFAULT CURRENT_DATE,
    diagnosis      TEXT,
    notes          TEXT,
    created_at     TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE medicine (
    medicine_id    SERIAL PRIMARY KEY,
    name           VARCHAR(100) NOT NULL UNIQUE,
    unit           VARCHAR(20)  -- mg, ml, tablet
);

-- Doctor sets medicines inside a report (initial or weekly checkup)
CREATE TABLE prescription (
    prescription_id SERIAL PRIMARY KEY,
    report_id       INT NOT NULL REFERENCES medical_report(report_id),
    patient_id      INT NOT NULL REFERENCES patient(patient_id),
    medicine_id     INT NOT NULL REFERENCES medicine(medicine_id),
    dosage          VARCHAR(50) NOT NULL,
    dose_times      TIME[] NOT NULL,          -- e.g. {'08:00','20:00'}
    instructions    TEXT,
    start_date      DATE NOT NULL DEFAULT CURRENT_DATE,
    end_date        DATE,
    status          VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active','stopped')),
    CHECK (end_date IS NULL OR end_date >= start_date)
);

-- Doctor sets diet, allergies, mobility and other needs
CREATE TABLE care_requirement (
    requirement_id SERIAL PRIMARY KEY,
    report_id      INT NOT NULL REFERENCES medical_report(report_id),
    patient_id     INT NOT NULL REFERENCES patient(patient_id),
    type           VARCHAR(20) NOT NULL CHECK (type IN ('diet','allergy','mobility','special_care','other')),
    description    TEXT NOT NULL,
    status         VARCHAR(10) NOT NULL DEFAULT 'active' CHECK (status IN ('active','stopped')),
    created_at     TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- Daily care ----------
-- One nurse per patient per day
CREATE TABLE allocation (
    allocation_id  SERIAL PRIMARY KEY,
    patient_id     INT NOT NULL REFERENCES patient(patient_id),
    nurse_id       INT NOT NULL REFERENCES nurse(nurse_id),
    alloc_date     DATE NOT NULL DEFAULT CURRENT_DATE,
    assigned_by    INT REFERENCES app_user(user_id),
    UNIQUE (patient_id, alloc_date)
);

CREATE TABLE meal_log (
    meal_log_id    SERIAL PRIMARY KEY,
    allocation_id  INT NOT NULL REFERENCES allocation(allocation_id),
    meal_type      VARCHAR(10) NOT NULL CHECK (meal_type IN ('breakfast','lunch','dinner','snack')),
    food_given     VARCHAR(200),
    amount_eaten   VARCHAR(10) NOT NULL CHECK (amount_eaten IN ('none','quarter','half','most','all')),
    notes          TEXT,
    logged_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE (allocation_id, meal_type)
);

CREATE TABLE medicine_log (
    med_log_id      SERIAL PRIMARY KEY,
    allocation_id   INT NOT NULL REFERENCES allocation(allocation_id),
    prescription_id INT NOT NULL REFERENCES prescription(prescription_id),
    scheduled_time  TIME NOT NULL,
    status          VARCHAR(10) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending','given','missed','refused')),
    given_at        TIMESTAMP,
    reason          TEXT,
    UNIQUE (allocation_id, prescription_id, scheduled_time)
);

-- ---------- Guardian updates ----------
CREATE TABLE notification (
    notification_id SERIAL PRIMARY KEY,
    patient_id      INT NOT NULL REFERENCES patient(patient_id),
    guardian_id     INT NOT NULL REFERENCES guardian(guardian_id),
    slot            VARCHAR(10) NOT NULL CHECK (slot IN ('08:00','11:00','20:00','report')),
    message         TEXT NOT NULL,
    channel         VARCHAR(10) NOT NULL DEFAULT 'email' CHECK (channel IN ('email','sms')),
    send_status     VARCHAR(10) NOT NULL DEFAULT 'pending' CHECK (send_status IN ('pending','sent','failed')),
    sent_at         TIMESTAMP,
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- Indexes for common queries ----------
CREATE INDEX idx_patient_guardian    ON patient(guardian_id);
CREATE INDEX idx_report_patient      ON medical_report(patient_id, report_date);
CREATE INDEX idx_prescription_pat    ON prescription(patient_id, status);
CREATE INDEX idx_requirement_pat     ON care_requirement(patient_id, status);
CREATE INDEX idx_allocation_date     ON allocation(alloc_date, nurse_id);
CREATE INDEX idx_medlog_allocation   ON medicine_log(allocation_id);
CREATE INDEX idx_meallog_allocation  ON meal_log(allocation_id);
CREATE INDEX idx_notification_pat    ON notification(patient_id, created_at);

-- ============================================================
-- SAMPLE DATA (for testing; delete when no longer needed)
-- Password hashes are placeholders - your backend must generate real bcrypt hashes
-- ============================================================
INSERT INTO app_user (username, password_hash, role) VALUES
 ('admin1',  'CHANGE_ME_HASH', 'admin'),
 ('doctor1', 'CHANGE_ME_HASH', 'doctor'),
 ('nurse1',  'CHANGE_ME_HASH', 'nurse');

INSERT INTO doctor (user_id, name, specialization, phone) VALUES (2, 'Dr. Perera', 'Geriatrics', '0771234567');
INSERT INTO nurse  (user_id, name, phone, shift)          VALUES (3, 'Nurse Silva', '0777654321', 'day');

INSERT INTO guardian (name, phone, email, relationship) VALUES ('Kamal Fernando', '0712345678', 'kamal@example.com', 'Son');
INSERT INTO patient (guardian_id, name, date_of_birth, gender, room_no, status)
 VALUES (1, 'Mary Fernando', '1945-03-12', 'female', 'R101', 'active');

INSERT INTO medicine (name, unit) VALUES ('Metformin', 'mg'), ('Amlodipine', 'mg');

INSERT INTO medical_report (patient_id, doctor_id, report_type, diagnosis, notes)
 VALUES (1, 1, 'admission', 'Type 2 diabetes, hypertension', 'Initial checkup');

INSERT INTO prescription (report_id, patient_id, medicine_id, dosage, dose_times)
 VALUES (1, 1, 1, '500 mg', ARRAY['08:00','20:00']::TIME[]),
        (1, 1, 2, '5 mg',   ARRAY['08:00']::TIME[]);

INSERT INTO care_requirement (report_id, patient_id, type, description)
 VALUES (1, 1, 'diet', 'Diabetic diet, no added sugar'),
        (1, 1, 'mobility', 'Needs help when walking');

INSERT INTO allocation (patient_id, nurse_id, alloc_date, assigned_by) VALUES (1, 1, CURRENT_DATE, 1);
