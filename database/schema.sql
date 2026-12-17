-- ============================================================================
-- MedPulse Analytics - Healthcare Analytics Dashboard
-- MySQL 8.0 Database Schema
-- ============================================================================

CREATE DATABASE IF NOT EXISTS healthcare_analytics
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE healthcare_analytics;

-- 1. Departments
CREATE TABLE IF NOT EXISTS departments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    code VARCHAR(16) NOT NULL UNIQUE,
    name VARCHAR(80) NOT NULL UNIQUE,
    head_doctor VARCHAR(120) NOT NULL,
    bed_capacity INT NOT NULL DEFAULT 30,
    target_monthly_revenue DECIMAL(12, 2) NOT NULL DEFAULT 150000.00,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Doctors
CREATE TABLE IF NOT EXISTS doctors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    doctor_code VARCHAR(20) NOT NULL UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    department_id INT NOT NULL,
    specialization VARCHAR(100) NOT NULL,
    experience_years INT NOT NULL DEFAULT 5,
    consultation_fee DECIMAL(10, 2) NOT NULL DEFAULT 150.00,
    status ENUM('Active', 'On Leave') NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_doctors_department
        FOREIGN KEY (department_id) REFERENCES departments(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX idx_doctors_department (department_id)
) ENGINE=InnoDB;

-- 3. Patients
CREATE TABLE IF NOT EXISTS patients (
    id INT AUTO_INCREMENT PRIMARY KEY,
    patient_code VARCHAR(20) NOT NULL UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    age INT NOT NULL,
    gender ENUM('Male', 'Female', 'Other') NOT NULL,
    blood_group VARCHAR(8) NOT NULL DEFAULT 'O+',
    phone VARCHAR(32) NOT NULL,
    city VARCHAR(80) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_patients_gender (gender),
    INDEX idx_patients_age (age)
) ENGINE=InnoDB;

-- 4. Appointments
CREATE TABLE IF NOT EXISTS appointments (
    id INT AUTO_INCREMENT PRIMARY KEY,
    appointment_code VARCHAR(24) NOT NULL UNIQUE,
    patient_id INT NOT NULL,
    doctor_id INT NOT NULL,
    department_id INT NOT NULL,
    appointment_date DATE NOT NULL,
    status ENUM('Completed', 'Scheduled', 'Cancelled', 'No-Show') NOT NULL DEFAULT 'Scheduled',
    visit_type ENUM('Outpatient', 'Follow-Up', 'Emergency', 'Telehealth') NOT NULL DEFAULT 'Outpatient',
    reason VARCHAR(200) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_appointments_patient
        FOREIGN KEY (patient_id) REFERENCES patients(id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_appointments_doctor
        FOREIGN KEY (doctor_id) REFERENCES doctors(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_appointments_department
        FOREIGN KEY (department_id) REFERENCES departments(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX idx_appointments_date (appointment_date),
    INDEX idx_appointments_status (status),
    INDEX idx_appointments_dept_date (department_id, appointment_date)
) ENGINE=InnoDB;

-- 5. Admissions
CREATE TABLE IF NOT EXISTS admissions (
    id INT AUTO_INCREMENT PRIMARY KEY,
    admission_code VARCHAR(24) NOT NULL UNIQUE,
    patient_id INT NOT NULL,
    department_id INT NOT NULL,
    doctor_id INT NOT NULL,
    admission_date DATE NOT NULL,
    discharge_date DATE NULL,
    status ENUM('Admitted', 'Discharged', 'Critical') NOT NULL DEFAULT 'Admitted',
    diagnosis VARCHAR(200) NOT NULL,
    ward_bed VARCHAR(24) NOT NULL,
    severity ENUM('Low', 'Moderate', 'High', 'Critical') NOT NULL DEFAULT 'Moderate',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_admissions_patient
        FOREIGN KEY (patient_id) REFERENCES patients(id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_admissions_department
        FOREIGN KEY (department_id) REFERENCES departments(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_admissions_doctor
        FOREIGN KEY (doctor_id) REFERENCES doctors(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX idx_admissions_dates (admission_date, discharge_date),
    INDEX idx_admissions_status (status),
    INDEX idx_admissions_dept (department_id)
) ENGINE=InnoDB;

-- 6. Billing
CREATE TABLE IF NOT EXISTS billing (
    id INT AUTO_INCREMENT PRIMARY KEY,
    invoice_code VARCHAR(24) NOT NULL UNIQUE,
    patient_id INT NOT NULL,
    admission_id INT NULL,
    department_id INT NOT NULL,
    billing_amount DECIMAL(12, 2) NOT NULL,
    insurance_covered DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    payment_status ENUM('Paid', 'Pending', 'Partial', 'Insurance Claim') NOT NULL DEFAULT 'Paid',
    billing_date DATE NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_billing_patient
        FOREIGN KEY (patient_id) REFERENCES patients(id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_billing_admission
        FOREIGN KEY (admission_id) REFERENCES admissions(id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_billing_department
        FOREIGN KEY (department_id) REFERENCES departments(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    INDEX idx_billing_date (billing_date),
    INDEX idx_billing_dept (department_id),
    INDEX idx_billing_status (payment_status)
) ENGINE=InnoDB;

-- 7. Admin Users (Authentication)
CREATE TABLE IF NOT EXISTS admin_users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(60) NOT NULL UNIQUE,
    full_name VARCHAR(120) NOT NULL,
    role VARCHAR(60) NOT NULL DEFAULT 'Hospital Administrator',
    password_hash VARCHAR(256) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;
