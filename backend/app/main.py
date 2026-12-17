from contextlib import asynccontextmanager
from datetime import date
import math
from typing import Any, Dict, Optional

from fastapi import Depends, FastAPI, HTTPException, Query, Response, status
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from sqlalchemy import asc, desc, func
from sqlalchemy.orm import Session

from . import database
from .analytics_service import (
    answer_insight_question,
    get_ai_insights,
    get_department_analytics,
    get_overview_analytics,
)
from .auth import create_access_token, get_current_admin, hash_password, verify_password
from .config import settings
from .database import Base, SessionLocal, engine, get_db
from .export_service import (
    build_patients_dataframe,
    export_analytics_csv,
    export_analytics_excel,
    export_patients_csv,
    export_patients_excel,
)
from .models import AdminUser, Admission, Appointment, Billing, Department, Doctor, Patient
from .schemas import (
    AdminProfile,
    ChangePasswordRequest,
    DoctorCreate,
    DoctorRow,
    DoctorsListResponse,
    DoctorUpdate,
    LoginRequest,
    LoginResponse,
    PaginatedPatientsResponse,
    PatientManagementRow,
    PatientRecordCreate,
    PatientRecordUpdate,
)
from .seed import seed_database


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"https://.*\.netlify\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class InsightAskRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=300)


# ---------------------------------------------------------------------------
# Health & Auth
# ---------------------------------------------------------------------------
@app.get("/api/health")
def health_check(db: Session = Depends(get_db)) -> Dict[str, Any]:
    patient_count = db.query(func.count(Patient.id)).scalar() or 0
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "database_backend": database.active_db_backend,
        "database_note": database.active_db_note,
        "patient_count": patient_count,
    }


@app.post("/api/auth/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> LoginResponse:
    user = db.query(AdminUser).filter(AdminUser.username == payload.username.strip()).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password.",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Administrator account is disabled.",
        )
    token = create_access_token(
        subject=user.username, role=user.role, full_name=user.full_name
    )
    return LoginResponse(
        access_token=token,
        user=AdminProfile(
            username=user.username,
            full_name=user.full_name,
            role=user.role,
        ),
    )


@app.get("/api/auth/me", response_model=AdminProfile)
def read_current_admin(current_user: AdminUser = Depends(get_current_admin)) -> AdminProfile:
    return AdminProfile(
        username=current_user.username,
        full_name=current_user.full_name,
        role=current_user.role,
    )


@app.post("/api/auth/change-password")
def change_admin_password(
    payload: ChangePasswordRequest,
    current_user: AdminUser = Depends(get_current_admin),
    db: Session = Depends(get_db),
) -> Dict[str, str]:
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Current password is incorrect.",
        )
    current_user.password_hash = hash_password(payload.new_password)
    db.add(current_user)
    db.commit()
    return {"message": "Password updated successfully."}


# ---------------------------------------------------------------------------
# Dashboard Overview & Department Analytics
# ---------------------------------------------------------------------------
@app.get("/api/analytics/overview")
def analytics_overview(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    department: Optional[str] = Query(default=None),
    gender: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> Dict[str, Any]:
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=400, detail="start_date cannot be after end_date."
        )
    return get_overview_analytics(
        db,
        start_date=start_date,
        end_date=end_date,
        department=department,
        gender=gender,
        status=status_filter,
    )


@app.get("/api/departments")
def department_analytics(
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> Dict[str, Any]:
    if start_date and end_date and start_date > end_date:
        raise HTTPException(
            status_code=400, detail="start_date cannot be after end_date."
        )
    return get_department_analytics(db, start_date=start_date, end_date=end_date)


# ---------------------------------------------------------------------------
# AI-Powered Insights
# ---------------------------------------------------------------------------
@app.get("/api/insights")
def ai_insights(
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> Dict[str, Any]:
    return get_ai_insights(db)


@app.post("/api/insights/ask")
def ask_ai_insights(
    payload: InsightAskRequest,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> Dict[str, Any]:
    return answer_insight_question(db, payload.question)


# ---------------------------------------------------------------------------
# Patient Management (Search, Filtering, Sorting, Pagination, CRUD)
# ---------------------------------------------------------------------------
@app.get("/api/patients", response_model=PaginatedPatientsResponse)
def list_patients(
    search: Optional[str] = Query(default=None),
    department: Optional[str] = Query(default=None),
    gender: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    sort_by: str = Query(
        default="admission_date",
        pattern="^(patient_id|patient_name|age|gender|department|admission_date|discharge_date|billing_amount|status)$",
    ),
    sort_order: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=100),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> PaginatedPatientsResponse:
    query = (
        db.query(Admission, Patient, Department, Doctor, Billing)
        .join(Patient, Admission.patient_id == Patient.id)
        .join(Department, Admission.department_id == Department.id)
        .join(Doctor, Admission.doctor_id == Doctor.id)
        .outerjoin(Billing, Billing.admission_id == Admission.id)
    )

    if department and department != "All":
        query = query.filter(Department.name == department)
    if gender and gender != "All":
        query = query.filter(Patient.gender == gender)
    if status_filter and status_filter != "All":
        query = query.filter(Admission.status == status_filter)
    if start_date:
        query = query.filter(Admission.admission_date >= start_date)
    if end_date:
        query = query.filter(Admission.admission_date <= end_date)
    if search and search.strip():
        like = f"%{search.strip()}%"
        query = query.filter(
            (Patient.patient_code.ilike(like))
            | (Patient.full_name.ilike(like))
            | (Admission.diagnosis.ilike(like))
            | (Department.name.ilike(like))
            | (Doctor.full_name.ilike(like))
        )

    sort_map = {
        "patient_id": Patient.patient_code,
        "patient_name": Patient.full_name,
        "age": Patient.age,
        "gender": Patient.gender,
        "department": Department.name,
        "admission_date": Admission.admission_date,
        "discharge_date": Admission.discharge_date,
        "billing_amount": Billing.billing_amount,
        "status": Admission.status,
    }
    sort_col = sort_map.get(sort_by, Admission.admission_date)
    order_fn = asc if sort_order == "asc" else desc

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size))
    offset = (page - 1) * page_size

    results = query.order_by(order_fn(sort_col), desc(Admission.id)).offset(offset).limit(page_size).all()

    items = []
    for adm, pat, dept, doc, bill in results:
        los = (
            (adm.discharge_date - adm.admission_date).days
            if adm.discharge_date
            else (date(2026, 12, 16) - adm.admission_date).days
        )
        items.append(
            PatientManagementRow(
                id=adm.id,
                patient_id=pat.patient_code,
                patient_name=pat.full_name,
                age=pat.age,
                gender=pat.gender,
                blood_group=pat.blood_group,
                phone=pat.phone,
                city=pat.city,
                department=dept.name,
                doctor_id=doc.id,
                doctor_name=doc.full_name,
                admission_date=adm.admission_date.isoformat() if adm.admission_date else None,
                discharge_date=adm.discharge_date.isoformat() if adm.discharge_date else None,
                length_of_stay=max(1, los),
                status=adm.status,
                diagnosis=adm.diagnosis,
                billing_amount=round(float(bill.billing_amount), 2) if bill else 0.0,
                payment_status=bill.payment_status if bill else "Pending",
            )
        )

    return PaginatedPatientsResponse(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@app.post("/api/patients", response_model=PatientManagementRow, status_code=201)
def create_patient_admission(
    payload: PatientRecordCreate,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> PatientManagementRow:
    dept = db.query(Department).filter(Department.name == payload.department).first()
    if not dept:
        raise HTTPException(
            status_code=400, detail=f"Unknown department '{payload.department}'."
        )
    if payload.doctor_id is not None:
        doc = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
        if not doc:
            raise HTTPException(status_code=400, detail="Selected doctor not found.")
        if doc.department_id != dept.id:
            raise HTTPException(
                status_code=400,
                detail=f"Selected doctor does not belong to {dept.name}.",
            )
    else:
        doc = db.query(Doctor).filter(Doctor.department_id == dept.id).first()
    if not doc:
        raise HTTPException(status_code=400, detail="No doctor assigned to this department.")

    next_pat_num = (db.query(func.max(Patient.id)).scalar() or 0) + 1001
    patient = Patient(
        patient_code=f"PAT-{next_pat_num}",
        full_name=payload.full_name.strip(),
        age=payload.age,
        gender=payload.gender,
        blood_group=payload.blood_group,
        phone=payload.phone.strip(),
        city=payload.city.strip(),
    )
    db.add(patient)
    db.flush()

    next_adm_num = (db.query(func.max(Admission.id)).scalar() or 0) + 20260001
    adm_status = payload.status
    if payload.discharge_date and adm_status == "Admitted":
        adm_status = "Discharged"

    admission = Admission(
        admission_code=f"ADM-{next_adm_num}",
        patient_id=patient.id,
        department_id=dept.id,
        doctor_id=doc.id,
        admission_date=payload.admission_date,
        discharge_date=payload.discharge_date,
        status=adm_status,
        diagnosis=payload.diagnosis.strip(),
        ward_bed=f"{dept.code}-{100 + (next_adm_num % 300)}",
        severity="Critical" if adm_status == "Critical" else "Moderate",
    )
    db.add(admission)
    db.flush()

    next_inv_num = (db.query(func.max(Billing.id)).scalar() or 0) + 20260001
    billing = Billing(
        invoice_code=f"INV-{next_inv_num}",
        patient_id=patient.id,
        admission_id=admission.id,
        department_id=dept.id,
        billing_amount=round(payload.billing_amount, 2),
        insurance_covered=round(payload.billing_amount * 0.65, 2),
        payment_status=payload.payment_status,
        billing_date=payload.discharge_date or payload.admission_date,
    )
    db.add(billing)
    db.commit()
    db.refresh(admission)

    los = (
        (admission.discharge_date - admission.admission_date).days
        if admission.discharge_date
        else (date(2026, 12, 16) - admission.admission_date).days
    )
    return PatientManagementRow(
        id=admission.id,
        patient_id=patient.patient_code,
        patient_name=patient.full_name,
        age=patient.age,
        gender=patient.gender,
        blood_group=patient.blood_group,
        phone=patient.phone,
        city=patient.city,
        department=dept.name,
        doctor_id=doc.id,
        doctor_name=doc.full_name,
        admission_date=admission.admission_date.isoformat(),
        discharge_date=admission.discharge_date.isoformat()
        if admission.discharge_date
        else None,
        length_of_stay=max(1, los),
        status=admission.status,
        diagnosis=admission.diagnosis,
        billing_amount=round(float(billing.billing_amount), 2),
        payment_status=billing.payment_status,
    )


@app.put("/api/patients/{admission_id}", response_model=PatientManagementRow)
def update_patient_admission(
    admission_id: int,
    payload: PatientRecordUpdate,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> PatientManagementRow:
    admission = db.query(Admission).filter(Admission.id == admission_id).first()
    if not admission:
        raise HTTPException(status_code=404, detail="Admission record not found.")

    patient = db.query(Patient).filter(Patient.id == admission.patient_id).first()
    dept = db.query(Department).filter(Department.id == admission.department_id).first()
    doc = db.query(Doctor).filter(Doctor.id == admission.doctor_id).first()
    bill = db.query(Billing).filter(Billing.admission_id == admission.id).first()

    if payload.full_name is not None:
        patient.full_name = payload.full_name.strip()
    if payload.age is not None:
        patient.age = payload.age
    if payload.gender is not None:
        patient.gender = payload.gender
    if payload.department is not None:
        new_dept = db.query(Department).filter(Department.name == payload.department).first()
        if not new_dept:
            raise HTTPException(status_code=400, detail="Invalid department.")
        dept = new_dept
        admission.department_id = new_dept.id
        new_doc = db.query(Doctor).filter(Doctor.department_id == new_dept.id).first()
        if new_doc:
            doc = new_doc
            admission.doctor_id = new_doc.id
        if bill:
            bill.department_id = new_dept.id
    if payload.doctor_id is not None:
        chosen_doc = db.query(Doctor).filter(Doctor.id == payload.doctor_id).first()
        if not chosen_doc:
            raise HTTPException(status_code=400, detail="Selected doctor not found.")
        if chosen_doc.department_id != dept.id:
            raise HTTPException(
                status_code=400,
                detail=f"Selected doctor does not belong to {dept.name}.",
            )
        doc = chosen_doc
        admission.doctor_id = chosen_doc.id

    new_adm_date = payload.admission_date or admission.admission_date
    new_dis_date = (
        payload.discharge_date
        if payload.discharge_date is not None
        else admission.discharge_date
    )
    if new_dis_date and new_dis_date < new_adm_date:
        raise HTTPException(
            status_code=400, detail="Discharge date cannot precede admission date."
        )

    admission.admission_date = new_adm_date
    admission.discharge_date = new_dis_date
    if payload.status is not None:
        admission.status = payload.status
    if payload.diagnosis is not None:
        admission.diagnosis = payload.diagnosis.strip()

    if bill:
        if payload.billing_amount is not None:
            bill.billing_amount = round(payload.billing_amount, 2)
        if payload.payment_status is not None:
            bill.payment_status = payload.payment_status

    db.commit()

    los = (
        (admission.discharge_date - admission.admission_date).days
        if admission.discharge_date
        else (date(2026, 12, 16) - admission.admission_date).days
    )
    return PatientManagementRow(
        id=admission.id,
        patient_id=patient.patient_code,
        patient_name=patient.full_name,
        age=patient.age,
        gender=patient.gender,
        blood_group=patient.blood_group,
        phone=patient.phone,
        city=patient.city,
        department=dept.name,
        doctor_id=doc.id,
        doctor_name=doc.full_name,
        admission_date=admission.admission_date.isoformat(),
        discharge_date=admission.discharge_date.isoformat()
        if admission.discharge_date
        else None,
        length_of_stay=max(1, los),
        status=admission.status,
        diagnosis=admission.diagnosis,
        billing_amount=round(float(bill.billing_amount), 2) if bill else 0.0,
        payment_status=bill.payment_status if bill else "Pending",
    )


@app.delete("/api/patients/{admission_id}")
def delete_patient_admission(
    admission_id: int,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> Dict[str, str]:
    admission = db.query(Admission).filter(Admission.id == admission_id).first()
    if not admission:
        raise HTTPException(status_code=404, detail="Admission record not found.")
    db.query(Billing).filter(Billing.admission_id == admission.id).delete()
    db.delete(admission)
    db.commit()
    return {"message": "Admission record deleted successfully."}


# ---------------------------------------------------------------------------
# Doctors Management (List, Create, Update, Delete)
# ---------------------------------------------------------------------------
@app.get("/api/doctors", response_model=DoctorsListResponse)
def list_doctors(
    department: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    search: Optional[str] = Query(default=None),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> DoctorsListResponse:
    query = db.query(Doctor, Department).join(
        Department, Doctor.department_id == Department.id
    )
    if department and department != "All":
        query = query.filter(Department.name == department)
    if status_filter and status_filter != "All":
        query = query.filter(Doctor.status == status_filter)
    if search and search.strip():
        like = f"%{search.strip()}%"
        query = query.filter(
            (Doctor.doctor_code.ilike(like))
            | (Doctor.full_name.ilike(like))
            | (Doctor.specialization.ilike(like))
            | (Department.name.ilike(like))
        )

    adm_counts = dict(
        db.query(Admission.doctor_id, func.count(Admission.id))
        .group_by(Admission.doctor_id)
        .all()
    )
    apt_counts = dict(
        db.query(Appointment.doctor_id, func.count(Appointment.id))
        .group_by(Appointment.doctor_id)
        .all()
    )

    rows = []
    for doc, dept in query.order_by(Department.name.asc(), Doctor.full_name.asc()).all():
        rows.append(
            DoctorRow(
                id=doc.id,
                doctor_code=doc.doctor_code,
                full_name=doc.full_name,
                department=dept.name,
                specialization=doc.specialization,
                experience_years=doc.experience_years,
                consultation_fee=round(float(doc.consultation_fee), 2),
                status=doc.status,
                admissions_count=int(adm_counts.get(doc.id, 0)),
                appointments_count=int(apt_counts.get(doc.id, 0)),
            )
        )
    return DoctorsListResponse(items=rows, total=len(rows))


@app.post("/api/doctors", response_model=DoctorRow, status_code=201)
def create_doctor(
    payload: DoctorCreate,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> DoctorRow:
    dept = db.query(Department).filter(Department.name == payload.department).first()
    if not dept:
        raise HTTPException(
            status_code=400, detail=f"Unknown department '{payload.department}'."
        )

    next_doc_num = (db.query(func.max(Doctor.id)).scalar() or 0) + 1
    doc_name = payload.full_name.strip()
    if not doc_name.lower().startswith("dr."):
        doc_name = f"Dr. {doc_name}"

    doc = Doctor(
        doctor_code=f"DOC-{next_doc_num:03d}",
        full_name=doc_name,
        department_id=dept.id,
        specialization=payload.specialization.strip(),
        experience_years=payload.experience_years,
        consultation_fee=round(payload.consultation_fee, 2),
        status=payload.status,
    )
    db.add(doc)
    db.commit()
    db.refresh(doc)

    return DoctorRow(
        id=doc.id,
        doctor_code=doc.doctor_code,
        full_name=doc.full_name,
        department=dept.name,
        specialization=doc.specialization,
        experience_years=doc.experience_years,
        consultation_fee=round(float(doc.consultation_fee), 2),
        status=doc.status,
        admissions_count=0,
        appointments_count=0,
    )


@app.put("/api/doctors/{doctor_id}", response_model=DoctorRow)
def update_doctor(
    doctor_id: int,
    payload: DoctorUpdate,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> DoctorRow:
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")

    dept = db.query(Department).filter(Department.id == doc.department_id).first()
    if payload.department is not None:
        new_dept = db.query(Department).filter(Department.name == payload.department).first()
        if not new_dept:
            raise HTTPException(status_code=400, detail="Invalid department.")
        dept = new_dept
        doc.department_id = new_dept.id
    if payload.full_name is not None:
        doc.full_name = payload.full_name.strip()
    if payload.specialization is not None:
        doc.specialization = payload.specialization.strip()
    if payload.experience_years is not None:
        doc.experience_years = payload.experience_years
    if payload.consultation_fee is not None:
        doc.consultation_fee = round(payload.consultation_fee, 2)
    if payload.status is not None:
        doc.status = payload.status

    db.commit()
    db.refresh(doc)

    adm_cnt = db.query(func.count(Admission.id)).filter(Admission.doctor_id == doc.id).scalar() or 0
    apt_cnt = db.query(func.count(Appointment.id)).filter(Appointment.doctor_id == doc.id).scalar() or 0

    return DoctorRow(
        id=doc.id,
        doctor_code=doc.doctor_code,
        full_name=doc.full_name,
        department=dept.name,
        specialization=doc.specialization,
        experience_years=doc.experience_years,
        consultation_fee=round(float(doc.consultation_fee), 2),
        status=doc.status,
        admissions_count=int(adm_cnt),
        appointments_count=int(apt_cnt),
    )


@app.delete("/api/doctors/{doctor_id}")
def delete_doctor(
    doctor_id: int,
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> Dict[str, str]:
    doc = db.query(Doctor).filter(Doctor.id == doctor_id).first()
    if not doc:
        raise HTTPException(status_code=404, detail="Doctor not found.")
    adm_cnt = db.query(func.count(Admission.id)).filter(Admission.doctor_id == doc.id).scalar() or 0
    apt_cnt = db.query(func.count(Appointment.id)).filter(Appointment.doctor_id == doc.id).scalar() or 0
    if adm_cnt > 0 or apt_cnt > 0:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a doctor with existing patient admissions or appointments. Set status to 'On Leave' instead.",
        )
    db.delete(doc)
    db.commit()
    return {"message": "Doctor removed successfully."}


# ---------------------------------------------------------------------------
# CSV & Excel Exports
# ---------------------------------------------------------------------------
@app.get("/api/export/patients/{fmt}")
def export_patients(
    fmt: str,
    search: Optional[str] = Query(default=None),
    department: Optional[str] = Query(default=None),
    gender: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> Response:
    df = build_patients_dataframe(
        db,
        search=search,
        department=department,
        gender=gender,
        status=status_filter,
        start_date=start_date,
        end_date=end_date,
    )
    if fmt == "csv":
        return Response(
            content=export_patients_csv(df),
            media_type="text/csv",
            headers={"Content-Disposition": 'attachment; filename="patients_report.csv"'},
        )
    if fmt in ("xlsx", "excel"):
        return Response(
            content=export_patients_excel(df),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": 'attachment; filename="patients_report.xlsx"'},
        )
    raise HTTPException(status_code=400, detail="Unsupported export format. Use csv or xlsx.")


@app.get("/api/export/analytics/{fmt}")
def export_analytics(
    fmt: str,
    start_date: Optional[date] = Query(default=None),
    end_date: Optional[date] = Query(default=None),
    department: Optional[str] = Query(default=None),
    gender: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    _: AdminUser = Depends(get_current_admin),
) -> Response:
    if fmt == "csv":
        return Response(
            content=export_analytics_csv(
                db, start_date, end_date, department, gender, status_filter
            ),
            media_type="text/csv",
            headers={
                "Content-Disposition": 'attachment; filename="hospital_analytics_report.csv"'
            },
        )
    if fmt in ("xlsx", "excel"):
        return Response(
            content=export_analytics_excel(
                db, start_date, end_date, department, gender, status_filter
            ),
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "Content-Disposition": 'attachment; filename="hospital_analytics_report.xlsx"'
            },
        )
    raise HTTPException(status_code=400, detail="Unsupported export format. Use csv or xlsx.")
