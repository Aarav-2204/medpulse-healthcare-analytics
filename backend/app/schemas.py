from datetime import date
from typing import List, Optional
from pydantic import BaseModel, Field, ValidationInfo, field_validator


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=2, max_length=60)
    password: str = Field(..., min_length=4, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=4, max_length=128)
    new_password: str = Field(..., min_length=6, max_length=128)


class AdminProfile(BaseModel):
    username: str
    full_name: str
    role: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: AdminProfile


class PatientRecordCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    age: int = Field(..., ge=0, le=120)
    gender: str = Field(..., pattern="^(Male|Female|Other)$")
    blood_group: str = Field(default="O+", max_length=8)
    phone: str = Field(default="+1 (555) 010-9900", min_length=5, max_length=32)
    city: str = Field(default="Boston", min_length=2, max_length=80)
    department: str = Field(..., min_length=2, max_length=80)
    doctor_id: Optional[int] = Field(default=None, ge=1)
    admission_date: date
    discharge_date: Optional[date] = None
    status: str = Field(default="Admitted", pattern="^(Admitted|Discharged|Critical)$")
    diagnosis: str = Field(..., min_length=2, max_length=200)
    billing_amount: float = Field(..., ge=0.0, le=2000000.0)
    payment_status: str = Field(
        default="Paid", pattern="^(Paid|Pending|Partial|Insurance Claim)$"
    )

    @field_validator("discharge_date")
    @classmethod
    def validate_dates(cls, v: Optional[date], info: ValidationInfo) -> Optional[date]:
        adm = info.data.get("admission_date")
        if v is not None and adm is not None and v < adm:
            raise ValueError("Discharge date cannot be earlier than admission date")
        return v


class PatientRecordUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    age: Optional[int] = Field(default=None, ge=0, le=120)
    gender: Optional[str] = Field(default=None, pattern="^(Male|Female|Other)$")
    department: Optional[str] = Field(default=None, min_length=2, max_length=80)
    doctor_id: Optional[int] = Field(default=None, ge=1)
    admission_date: Optional[date] = None
    discharge_date: Optional[date] = None
    status: Optional[str] = Field(default=None, pattern="^(Admitted|Discharged|Critical)$")
    diagnosis: Optional[str] = Field(default=None, min_length=2, max_length=200)
    billing_amount: Optional[float] = Field(default=None, ge=0.0, le=2000000.0)
    payment_status: Optional[str] = Field(
        default=None, pattern="^(Paid|Pending|Partial|Insurance Claim)$"
    )


class PatientManagementRow(BaseModel):
    id: int
    patient_id: str
    patient_name: str
    age: int
    gender: str
    blood_group: str
    phone: str
    city: str
    department: str
    doctor_id: int
    doctor_name: str
    admission_date: Optional[str]
    discharge_date: Optional[str]
    length_of_stay: Optional[int]
    status: str
    diagnosis: str
    billing_amount: float
    payment_status: str


class PaginatedPatientsResponse(BaseModel):
    items: List[PatientManagementRow]
    total: int
    page: int
    page_size: int
    total_pages: int


class DoctorCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    department: str = Field(..., min_length=2, max_length=80)
    specialization: str = Field(..., min_length=2, max_length=100)
    experience_years: int = Field(default=5, ge=0, le=70)
    consultation_fee: float = Field(default=175.0, ge=0.0, le=10000.0)
    status: str = Field(default="Active", pattern="^(Active|On Leave)$")


class DoctorUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    department: Optional[str] = Field(default=None, min_length=2, max_length=80)
    specialization: Optional[str] = Field(default=None, min_length=2, max_length=100)
    experience_years: Optional[int] = Field(default=None, ge=0, le=70)
    consultation_fee: Optional[float] = Field(default=None, ge=0.0, le=10000.0)
    status: Optional[str] = Field(default=None, pattern="^(Active|On Leave)$")


class DoctorRow(BaseModel):
    id: int
    doctor_code: str
    full_name: str
    department: str
    specialization: str
    experience_years: int
    consultation_fee: float
    status: str
    admissions_count: int
    appointments_count: int


class DoctorsListResponse(BaseModel):
    items: List[DoctorRow]
    total: int
