import io
from datetime import date
from typing import Optional
import pandas as pd
from sqlalchemy.orm import Session

from .analytics_service import (
    get_ai_insights,
    get_department_analytics,
    get_overview_analytics,
)
from .models import Admission, Billing, Department, Doctor, Patient


def build_patients_dataframe(
    db: Session,
    search: Optional[str] = None,
    department: Optional[str] = None,
    gender: Optional[str] = None,
    status: Optional[str] = None,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
) -> pd.DataFrame:
    """Build a flattened DataFrame of patient admission & billing records for export."""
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
    if status and status != "All":
        query = query.filter(Admission.status == status)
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
        )

    rows = []
    for adm, pat, dept, doc, bill in query.order_by(Admission.admission_date.desc()).all():
        los = (
            (adm.discharge_date - adm.admission_date).days
            if adm.discharge_date
            else (date(2026, 12, 16) - adm.admission_date).days
        )
        rows.append(
            {
                "Patient ID": pat.patient_code,
                "Patient Name": pat.full_name,
                "Age": pat.age,
                "Gender": pat.gender,
                "Department": dept.name,
                "Attending Doctor": doc.full_name,
                "Admission Date": adm.admission_date.isoformat(),
                "Discharge Date": adm.discharge_date.isoformat()
                if adm.discharge_date
                else "Inpatient",
                "Length of Stay (Days)": max(1, los),
                "Status": adm.status,
                "Diagnosis": adm.diagnosis,
                "Billing Amount ($)": round(float(bill.billing_amount), 2) if bill else 0.0,
                "Payment Status": bill.payment_status if bill else "Pending",
            }
        )

    return pd.DataFrame(rows)


def export_patients_csv(df: pd.DataFrame) -> bytes:
    return df.to_csv(index=False).encode("utf-8-sig")


def export_patients_excel(df: pd.DataFrame) -> bytes:
    buffer = io.BytesIO()
    with pd.ExcelWriter(buffer, engine="openpyxl") as writer:
        df.to_excel(writer, sheet_name="Patient Records", index=False)
        ws = writer.sheets["Patient Records"]
        for col_cells in ws.columns:
            max_len = max(len(str(c.value or "")) for c in col_cells)
            ws.column_dimensions[col_cells[0].column_letter].width = min(max_len + 4, 36)
    buffer.seek(0)
    return buffer.getvalue()


def export_analytics_csv(
    db: Session,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    department: Optional[str] = None,
    gender: Optional[str] = None,
    status: Optional[str] = None,
) -> bytes:
    overview = get_overview_analytics(db, start_date, end_date, department, gender, status)
    dept_data = get_department_analytics(db, start_date, end_date)
    df_depts = pd.DataFrame(dept_data["departments"])
    if not df_depts.empty and "monthly_trend" in df_depts.columns:
        df_depts = df_depts.drop(columns=["monthly_trend"])

    kpi_rows = [
        {"Metric": "Total Patients", "Value": overview["kpis"]["total_patients"]},
        {"Metric": "Total Appointments", "Value": overview["kpis"]["total_appointments"]},
        {"Metric": "Total Hospital Revenue ($)", "Value": overview["kpis"]["total_revenue"]},
        {"Metric": "Average Patient Age", "Value": overview["kpis"]["avg_patient_age"]},
        {"Metric": "Average Length of Stay (Days)", "Value": overview["kpis"]["avg_length_of_stay"]},
        {"Metric": "Patient Admission Rate (%)", "Value": overview["kpis"]["admission_rate"]},
    ]
    df_kpi = pd.DataFrame(kpi_rows)
    csv_text = "# MedPulse Hospital KPIs\n" + df_kpi.to_csv(index=False)
    csv_text += "\n# Department Performance\n" + df_depts.to_csv(index=False)
    return csv_text.encode("utf-8-sig")


def export_analytics_excel(
    db: Session,
    start_date: Optional[date] = None,
    end_date: Optional[date] = None,
    department: Optional[str] = None,
    gender: Optional[str] = None,
    status: Optional[str] = None,
) -> bytes:
    overview = get_overview_analytics(db, start_date, end_date, department, gender, status)
    dept_data = get_department_analytics(db, start_date, end_date)
    ai_data = get_ai_insights(db)

    buffer = io.BytesIO()
    with pd.ExcelWriter(buffer, engine="openpyxl") as writer:
        # Sheet 1: KPIs
        df_kpis = pd.DataFrame(
            [
                {"KPI": "Total Patients", "Value": overview["kpis"]["total_patients"]},
                {"KPI": "Total Appointments", "Value": overview["kpis"]["total_appointments"]},
                {"KPI": "Total Hospital Revenue ($)", "Value": overview["kpis"]["total_revenue"]},
                {"KPI": "Average Patient Age (Years)", "Value": overview["kpis"]["avg_patient_age"]},
                {"KPI": "Average Length of Stay (Days)", "Value": overview["kpis"]["avg_length_of_stay"]},
                {"KPI": "Patient Admission Rate (%)", "Value": overview["kpis"]["admission_rate"]},
            ]
        )
        df_kpis.to_excel(writer, sheet_name="Executive KPIs", index=False)

        # Sheet 2: Monthly Revenue & Admissions
        df_rev = pd.DataFrame(overview["charts"]["monthly_revenue"])
        df_adm = pd.DataFrame(overview["charts"]["admission_discharge_trends"])
        if not df_rev.empty and not df_adm.empty:
            df_monthly = df_adm.merge(
                df_rev[["month_key", "revenue", "insurance", "invoices"]],
                on="month_key",
                how="outer",
            ).sort_values("month_key")
        else:
            df_monthly = df_rev if not df_rev.empty else df_adm
        df_monthly.to_excel(writer, sheet_name="Monthly Trends", index=False)

        # Sheet 3: Department Performance
        df_depts = pd.DataFrame(dept_data["departments"])
        if not df_depts.empty and "monthly_trend" in df_depts.columns:
            df_depts = df_depts.drop(columns=["monthly_trend"])
        df_depts.to_excel(writer, sheet_name="Departments", index=False)

        # Sheet 4: AI Insights
        df_ai = pd.DataFrame(ai_data["insights"])
        df_ai.to_excel(writer, sheet_name="AI Insights", index=False)

        for sheet in writer.sheets.values():
            for col_cells in sheet.columns:
                max_len = max(len(str(c.value or "")) for c in col_cells)
                sheet.column_dimensions[col_cells[0].column_letter].width = min(max_len + 4, 42)

    buffer.seek(0)
    return buffer.getvalue()
