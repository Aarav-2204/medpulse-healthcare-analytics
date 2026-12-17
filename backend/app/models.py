from datetime import datetime, date
from sqlalchemy import (
    Boolean,
    Column,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
)
from sqlalchemy.orm import relationship

from .database import Base


class Department(Base):
    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    code = Column(String(16), unique=True, nullable=False)
    name = Column(String(80), unique=True, nullable=False, index=True)
    head_doctor = Column(String(120), nullable=False)
    bed_capacity = Column(Integer, nullable=False, default=30)
    target_monthly_revenue = Column(Float, nullable=False, default=150000.0)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    doctors = relationship("Doctor", back_populates="department")
    appointments = relationship("Appointment", back_populates="department")
    admissions = relationship("Admission", back_populates="department")
    billings = relationship("Billing", back_populates="department")


class Doctor(Base):
    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True, index=True)
    doctor_code = Column(String(20), unique=True, nullable=False)
    full_name = Column(String(120), nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False, index=True)
    specialization = Column(String(100), nullable=False)
    experience_years = Column(Integer, nullable=False, default=5)
    consultation_fee = Column(Float, nullable=False, default=150.0)
    status = Column(String(20), nullable=False, default="Active")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    department = relationship("Department", back_populates="doctors")
    appointments = relationship("Appointment", back_populates="doctor")
    admissions = relationship("Admission", back_populates="doctor")


class Patient(Base):
    __tablename__ = "patients"

    id = Column(Integer, primary_key=True, index=True)
    patient_code = Column(String(20), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False, index=True)
    age = Column(Integer, nullable=False, index=True)
    gender = Column(String(16), nullable=False, index=True)
    blood_group = Column(String(8), nullable=False, default="O+")
    phone = Column(String(32), nullable=False)
    city = Column(String(80), nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    appointments = relationship(
        "Appointment", back_populates="patient", cascade="all, delete-orphan"
    )
    admissions = relationship(
        "Admission", back_populates="patient", cascade="all, delete-orphan"
    )
    billings = relationship(
        "Billing", back_populates="patient", cascade="all, delete-orphan"
    )


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)
    appointment_code = Column(String(24), unique=True, nullable=False)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False, index=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False, index=True)
    appointment_date = Column(Date, nullable=False, index=True)
    status = Column(String(24), nullable=False, default="Scheduled", index=True)
    visit_type = Column(String(24), nullable=False, default="Outpatient")
    reason = Column(String(200), nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    patient = relationship("Patient", back_populates="appointments")
    doctor = relationship("Doctor", back_populates="appointments")
    department = relationship("Department", back_populates="appointments")


class Admission(Base):
    __tablename__ = "admissions"

    id = Column(Integer, primary_key=True, index=True)
    admission_code = Column(String(24), unique=True, nullable=False)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False, index=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False, index=True)
    admission_date = Column(Date, nullable=False, index=True)
    discharge_date = Column(Date, nullable=True, index=True)
    status = Column(String(24), nullable=False, default="Admitted", index=True)
    diagnosis = Column(String(200), nullable=False)
    ward_bed = Column(String(24), nullable=False)
    severity = Column(String(24), nullable=False, default="Moderate")
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    patient = relationship("Patient", back_populates="admissions")
    department = relationship("Department", back_populates="admissions")
    doctor = relationship("Doctor", back_populates="admissions")
    billings = relationship("Billing", back_populates="admission")


class Billing(Base):
    __tablename__ = "billing"

    id = Column(Integer, primary_key=True, index=True)
    invoice_code = Column(String(24), unique=True, nullable=False)
    patient_id = Column(Integer, ForeignKey("patients.id"), nullable=False, index=True)
    admission_id = Column(Integer, ForeignKey("admissions.id"), nullable=True, index=True)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False, index=True)
    billing_amount = Column(Float, nullable=False)
    insurance_covered = Column(Float, nullable=False, default=0.0)
    payment_status = Column(String(24), nullable=False, default="Paid", index=True)
    billing_date = Column(Date, nullable=False, index=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    patient = relationship("Patient", back_populates="billings")
    admission = relationship("Admission", back_populates="billings")
    department = relationship("Department", back_populates="billings")


class AdminUser(Base):
    __tablename__ = "admin_users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String(60), unique=True, nullable=False, index=True)
    full_name = Column(String(120), nullable=False)
    role = Column(String(60), nullable=False, default="Hospital Administrator")
    password_hash = Column(String(256), nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)
