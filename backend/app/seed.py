from datetime import date, timedelta
import random
import numpy as np
from sqlalchemy.orm import Session

from .auth import hash_password
from .models import (
    AdminUser,
    Admission,
    Appointment,
    Billing,
    Department,
    Doctor,
    Patient,
)


DEPARTMENTS_DATA = [
    {
        "code": "CARD",
        "name": "Cardiology",
        "head_doctor": "Dr. Elena Vance",
        "bed_capacity": 48,
        "target_monthly_revenue": 240000.0,
        "diagnoses": [
            "Acute Coronary Syndrome",
            "Atrial Fibrillation",
            "Congestive Heart Failure",
            "Hypertensive Crisis",
            "Valvular Heart Disease",
        ],
        "reasons": [
            "Chest pain evaluation",
            "Echocardiogram follow-up",
            "Arrhythmia consultation",
            "Post-stent checkup",
        ],
        "base_bill": (4200, 14500),
        "avg_los": 5.2,
    },
    {
        "code": "NEUR",
        "name": "Neurology",
        "head_doctor": "Dr. Marcus Sterling",
        "bed_capacity": 36,
        "target_monthly_revenue": 185000.0,
        "diagnoses": [
            "Ischemic Stroke",
            "Refractory Epilepsy",
            "Chronic Migraine Disorder",
            "Peripheral Neuropathy",
            "Transient Ischemic Attack",
        ],
        "reasons": [
            "EEG diagnostic review",
            "Migraine management",
            "Post-stroke rehabilitation",
            "Seizure medication review",
        ],
        "base_bill": (3800, 12800),
        "avg_los": 6.1,
    },
    {
        "code": "ORTH",
        "name": "Orthopedics",
        "head_doctor": "Dr. Priya Nair",
        "bed_capacity": 42,
        "target_monthly_revenue": 210000.0,
        "diagnoses": [
            "Total Knee Arthroplasty",
            "Femoral Neck Fracture",
            "Lumbar Disc Herniation",
            "Rotator Cuff Tear",
            "ACL Reconstruction",
        ],
        "reasons": [
            "Joint replacement consult",
            "Post-op mobility check",
            "Sports injury assessment",
            "Spinal MRI follow-up",
        ],
        "base_bill": (3500, 13200),
        "avg_los": 4.4,
    },
    {
        "code": "PEDI",
        "name": "Pediatrics",
        "head_doctor": "Dr. Hannah Brooks",
        "bed_capacity": 38,
        "target_monthly_revenue": 135000.0,
        "diagnoses": [
            "Acute Bronchiolitis",
            "Pediatric Asthma Exacerbation",
            "Viral Gastroenteritis",
            "Febrile Seizure",
            "Community-Acquired Pneumonia",
        ],
        "reasons": [
            "Pediatric wellness & fever",
            "Asthma inhaler check",
            "Immunization follow-up",
            "Respiratory evaluation",
        ],
        "base_bill": (1400, 5200),
        "avg_los": 3.1,
    },
    {
        "code": "GMED",
        "name": "General Medicine",
        "head_doctor": "Dr. Samuel Okafor",
        "bed_capacity": 56,
        "target_monthly_revenue": 165000.0,
        "diagnoses": [
            "Type 2 Diabetes Ketoacidosis",
            "Severe Sepsis Observation",
            "Chronic Kidney Disease Flare",
            "Hypertension & Metabolic Syndrome",
            "Acute Pyelonephritis",
        ],
        "reasons": [
            "Chronic disease management",
            "Annual internal medicine exam",
            "Lab panel follow-up",
            "Blood pressure adjustment",
        ],
        "base_bill": (1600, 6400),
        "avg_los": 3.8,
    },
    {
        "code": "EMER",
        "name": "Emergency",
        "head_doctor": "Dr. Lucas Chen",
        "bed_capacity": 40,
        "target_monthly_revenue": 225000.0,
        "diagnoses": [
            "Multiple Trauma Stabilization",
            "Acute Appendicitis",
            "Anaphylactic Shock",
            "Acute Respiratory Distress",
            "Severe Dehydration & Syncope",
        ],
        "reasons": [
            "Urgent triage evaluation",
            "Acute trauma follow-up",
            "Post-ER observation review",
            "Wound care reassessment",
        ],
        "base_bill": (2400, 9800),
        "avg_los": 2.6,
    },
]

FIRST_NAMES = [
    "James", "Olivia", "Liam", "Emma", "Noah", "Ava", "Ethan", "Sophia",
    "Mason", "Isabella", "Lucas", "Mia", "Benjamin", "Charlotte", "Daniel",
    "Amelia", "Henry", "Harper", "Alexander", "Evelyn", "Sebastian", "Abigail",
    "Michael", "Emily", "David", "Elizabeth", "Joseph", "Sofia", "Matthew",
    "Avery", "Samuel", "Ella", "Jack", "Scarlett", "Owen", "Grace", "Leo",
    "Chloe", "Nathan", "Victoria", "Aarav", "Priya", "Rohan", "Ananya",
    "Carlos", "Lucia", "Tariq", "Nadia", "Kenji", "Mei",
]

LAST_NAMES = [
    "Anderson", "Martinez", "Thompson", "Garcia", "Robinson", "Clark", "Lewis",
    "Walker", "Hall", "Allen", "Young", "King", "Wright", "Scott", "Torres",
    "Nguyen", "Hill", "Flores", "Green", "Adams", "Baker", "Nelson", "Carter",
    "Mitchell", "Perez", "Roberts", "Turner", "Phillips", "Campbell", "Parker",
    "Evans", "Edwards", "Collins", "Stewart", "Patel", "Sharma", "Kim", "Chen",
    "O'Connor", "Murphy",
]

CITIES = [
    "Boston", "Cambridge", "Worcester", "Springfield", "Providence",
    "Hartford", "New Haven", "Portland", "Manchester", "Albany",
]

BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"]


def seed_database(db: Session) -> None:
    """Populate database with realistic synthetic healthcare data if empty."""
    # Ensure admin accounts exist even on fresh schema
    if db.query(AdminUser).count() == 0:
        db.add_all(
            [
                AdminUser(
                    username="admin",
                    full_name="Dr. Claire Bennett",
                    role="Chief Medical Information Officer",
                    password_hash=hash_password("MedPulse@2026"),
                    is_active=True,
                ),
                AdminUser(
                    username="analyst",
                    full_name="Jordan Hayes",
                    role="Senior Healthcare Data Analyst",
                    password_hash=hash_password("Analyst@2026"),
                    is_active=True,
                ),
            ]
        )
        db.commit()

    if db.query(Department).count() > 0:
        return

    rng = random.Random(202612)
    np_rng = np.random.default_rng(202612)

    # 1. Seed Departments
    dept_objs = []
    for d in DEPARTMENTS_DATA:
        dept = Department(
            code=d["code"],
            name=d["name"],
            head_doctor=d["head_doctor"],
            bed_capacity=d["bed_capacity"],
            target_monthly_revenue=d["target_monthly_revenue"],
        )
        db.add(dept)
        dept_objs.append(dept)
    db.flush()

    dept_by_name = {d.name: d for d in dept_objs}
    dept_meta = {d["name"]: d for d in DEPARTMENTS_DATA}

    # 2. Seed Doctors (3 per department = 18)
    doctors_by_dept = {}
    doc_counter = 1
    doctor_titles = [
        ("Senior Attending", 14, 240.0),
        ("Specialist Consultant", 9, 190.0),
        ("Clinical Fellow", 5, 145.0),
    ]
    for dept in dept_objs:
        doctors_by_dept[dept.id] = []
        head = dept_meta[dept.name]["head_doctor"]
        for idx, (spec_role, exp, fee) in enumerate(doctor_titles):
            name = (
                head
                if idx == 0
                else f"Dr. {rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}"
            )
            doc = Doctor(
                doctor_code=f"DOC-{doc_counter:03d}",
                full_name=name,
                department_id=dept.id,
                specialization=f"{dept.name} ({spec_role})",
                experience_years=exp + rng.randint(0, 4),
                consultation_fee=fee,
                status="Active",
            )
            db.add(doc)
            doctors_by_dept[dept.id].append(doc)
            doc_counter += 1
    db.flush()

    # 3. Seed Patients (360 patients across age groups & genders)
    patients = []
    for i in range(1, 361):
        age_bucket = rng.choices(
            ["peds", "young", "middle", "senior", "elderly"],
            weights=[0.14, 0.22, 0.24, 0.23, 0.17],
        )[0]
        if age_bucket == "peds":
            age = rng.randint(1, 17)
        elif age_bucket == "young":
            age = rng.randint(18, 34)
        elif age_bucket == "middle":
            age = rng.randint(35, 49)
        elif age_bucket == "senior":
            age = rng.randint(50, 64)
        else:
            age = rng.randint(65, 92)

        gender = rng.choices(["Female", "Male", "Other"], weights=[0.51, 0.47, 0.02])[0]
        p = Patient(
            patient_code=f"PAT-{1000 + i}",
            full_name=f"{rng.choice(FIRST_NAMES)} {rng.choice(LAST_NAMES)}",
            age=age,
            gender=gender,
            blood_group=rng.choice(BLOOD_GROUPS),
            phone=f"+1 ({rng.randint(201, 978)}) {rng.randint(200, 999)}-{rng.randint(1000, 9999)}",
            city=rng.choice(CITIES),
        )
        db.add(p)
        patients.append(p)
    db.flush()

    # Reference period: 12 months from Jan 1, 2026 to Dec 16, 2026
    ref_today = date(2026, 12, 16)
    month_starts = [date(2026, m, 1) for m in range(1, 13)]

    def random_day_in_month(m_idx: int) -> date:
        start = month_starts[m_idx]
        if m_idx == 11:
            max_day = 16
        elif m_idx in (0, 2, 4, 6, 7, 9):
            max_day = 31
        elif m_idx == 1:
            max_day = 28
        else:
            max_day = 30
        return start + timedelta(days=rng.randint(0, max_day - 1))

    # 4. Seed Appointments (~960 appointments across 12 months)
    appt_counter = 1
    billing_counter = 1
    dept_names = [d.name for d in dept_objs]

    for m_idx in range(12):
        # Gradual volume growth over the year + mild seasonal bump in winter
        base_appts = 68 + int(m_idx * 2.3) + (8 if m_idx in (0, 10, 11) else 0)
        for _ in range(base_appts):
            patient = rng.choice(patients)
            # Pediatrics prefers younger patients
            if patient.age < 18 and rng.random() < 0.72:
                dept_name = "Pediatrics"
            else:
                weights = [0.22, 0.14, 0.17, 0.09, 0.21, 0.17]
                # Cardiology & Emergency grow faster in H2
                if m_idx >= 6:
                    weights = [0.26, 0.14, 0.16, 0.08, 0.17, 0.19]
                dept_name = rng.choices(dept_names, weights=weights)[0]

            dept = dept_by_name[dept_name]
            doc = rng.choice(doctors_by_dept[dept.id])
            appt_date = random_day_in_month(m_idx)

            # Higher cancellation rate in Q4 for Neurology and Orthopedics to create actionable AI insight
            cancel_prob = 0.11
            if m_idx >= 9 and dept_name in ("Neurology", "Orthopedics"):
                cancel_prob = 0.23
            if appt_date > ref_today - timedelta(days=3) and rng.random() < 0.45:
                status = "Scheduled"
            else:
                r = rng.random()
                if r < (0.76 - cancel_prob):
                    status = "Completed"
                elif r < 0.76:
                    status = "Cancelled"
                elif r < 0.88:
                    status = "No-Show"
                else:
                    status = "Scheduled"

            visit_type = (
                "Emergency"
                if dept_name == "Emergency"
                else rng.choices(
                    ["Outpatient", "Follow-Up", "Telehealth"],
                    weights=[0.52, 0.34, 0.14],
                )[0]
            )

            appt = Appointment(
                appointment_code=f"APT-{20260000 + appt_counter}",
                patient_id=patient.id,
                doctor_id=doc.id,
                department_id=dept.id,
                appointment_date=appt_date,
                status=status,
                visit_type=visit_type,
                reason=rng.choice(dept_meta[dept_name]["reasons"]),
            )
            db.add(appt)
            appt_counter += 1

            # Generate outpatient billing for ~55% of completed appointments
            if status == "Completed" and rng.random() < 0.55:
                outpatient_fee = round(float(doc.consultation_fee * rng.uniform(1.1, 2.4)), 2)
                ins_cov = round(outpatient_fee * rng.uniform(0.45, 0.8), 2)
                db.add(
                    Billing(
                        invoice_code=f"INV-{20260000 + billing_counter}",
                        patient_id=patient.id,
                        admission_id=None,
                        department_id=dept.id,
                        billing_amount=outpatient_fee,
                        insurance_covered=ins_cov,
                        payment_status=rng.choices(
                            ["Paid", "Insurance Claim", "Pending"],
                            weights=[0.68, 0.22, 0.10],
                        )[0],
                        billing_date=appt_date,
                    )
                )
                billing_counter += 1

    # 5. Seed Admissions (~440 admissions across 12 months) & linked Inpatient Billing
    adm_counter = 1
    for m_idx in range(12):
        # Increasing admissions trend in Cardiology and Emergency across H2
        base_adm = 29 + int(m_idx * 1.4) + (4 if m_idx in (0, 10, 11) else 0)
        for _ in range(base_adm):
            patient = rng.choice(patients)
            if patient.age < 18 and rng.random() < 0.78:
                dept_name = "Pediatrics"
            else:
                weights = [0.23, 0.14, 0.17, 0.08, 0.18, 0.20]
                if m_idx >= 7:
                    weights = [0.28, 0.13, 0.15, 0.07, 0.15, 0.22]
                dept_name = rng.choices(dept_names, weights=weights)[0]

            dept = dept_by_name[dept_name]
            meta = dept_meta[dept_name]
            doc = rng.choice(doctors_by_dept[dept.id])
            adm_date = random_day_in_month(m_idx)

            los = max(1, int(round(float(np_rng.normal(meta["avg_los"], 1.8)))))
            potential_discharge = adm_date + timedelta(days=los)

            if potential_discharge <= ref_today:
                status = "Discharged"
                discharge_date = potential_discharge
            else:
                status = "Critical" if (dept_name in ("Emergency", "Cardiology") and rng.random() < 0.28) else "Admitted"
                discharge_date = None

            severity = (
                "Critical"
                if status == "Critical"
                else rng.choices(["Low", "Moderate", "High"], weights=[0.28, 0.50, 0.22])[0]
            )

            adm = Admission(
                admission_code=f"ADM-{20260000 + adm_counter}",
                patient_id=patient.id,
                department_id=dept.id,
                doctor_id=doc.id,
                admission_date=adm_date,
                discharge_date=discharge_date,
                status=status,
                diagnosis=rng.choice(meta["diagnoses"]),
                ward_bed=f"{dept.code}-{rng.randint(101, 420)}",
                severity=severity,
            )
            db.add(adm)
            db.flush()
            adm_counter += 1

            low, high = meta["base_bill"]
            los_factor = 1.0 + (los - 3) * 0.12
            amount = round(max(low * 0.75, rng.uniform(low, high) * los_factor), 2)
            ins_cov = round(amount * rng.uniform(0.50, 0.85), 2)
            bill_date = discharge_date if discharge_date else adm_date
            pay_status = (
                "Paid"
                if status == "Discharged" and rng.random() < 0.7
                else rng.choices(
                    ["Insurance Claim", "Partial", "Pending", "Paid"],
                    weights=[0.42, 0.20, 0.18, 0.20],
                )[0]
            )
            db.add(
                Billing(
                    invoice_code=f"INV-{20260000 + billing_counter}",
                    patient_id=patient.id,
                    admission_id=adm.id,
                    department_id=dept.id,
                    billing_amount=amount,
                    insurance_covered=ins_cov,
                    payment_status=pay_status,
                    billing_date=bill_date,
                )
            )
            billing_counter += 1

    db.commit()
