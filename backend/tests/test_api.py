import os
import sys
from pathlib import Path

os.environ["DATABASE_URL"] = "sqlite:///./test_healthcare.db"
os.environ["USE_SQLITE_FALLBACK"] = "true"

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402
from app.database import Base, engine  # noqa: E402


def _get_auth_headers(client: TestClient) -> dict:
    resp = client.post(
        "/api/auth/login",
        json={"username": "admin", "password": "MedPulse@2026"},
    )
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_full_healthcare_api_flow():
    test_db = Path("./test_healthcare.db")
    if test_db.exists():
        test_db.unlink()

    with TestClient(app) as client:
        # 1. Health check
        health = client.get("/api/health")
        assert health.status_code == 200
        assert health.json()["patient_count"] >= 300

        # 2. Unauthorized check
        unauth = client.get("/api/analytics/overview")
        assert unauth.status_code == 401

        # 3. Login
        headers = _get_auth_headers(client)

        # 4. Overview KPIs & 8 Charts
        ov = client.get("/api/analytics/overview", headers=headers)
        assert ov.status_code == 200
        data = ov.json()
        assert data["kpis"]["total_patients"] >= 300
        assert data["kpis"]["total_appointments"] >= 700
        assert data["kpis"]["total_revenue"] > 0
        assert len(data["charts"]["monthly_admissions"]) == 12
        assert len(data["charts"]["monthly_revenue"]) == 12
        assert len(data["charts"]["department_distribution"]) == 6
        assert len(data["charts"]["age_groups"]) == 5
        assert len(data["charts"]["gender_distribution"]) >= 2
        assert len(data["charts"]["appointment_status"]) == 4
        assert len(data["charts"]["top_departments"]) == 6
        assert len(data["charts"]["admission_discharge_trends"]) == 12

        # Filtered overview
        ov_card = client.get(
            "/api/analytics/overview?department=Cardiology&gender=Female",
            headers=headers,
        )
        assert ov_card.status_code == 200
        assert ov_card.json()["kpis"]["total_patients"] < data["kpis"]["total_patients"]

        # 5. Department Analytics (all 6 required departments)
        depts = client.get("/api/departments", headers=headers)
        assert depts.status_code == 200
        dept_names = {d["department"] for d in depts.json()["departments"]}
        assert dept_names == {
            "Cardiology",
            "Neurology",
            "Orthopedics",
            "Pediatrics",
            "General Medicine",
            "Emergency",
        }

        # 6. AI Insights & Q&A
        insights = client.get("/api/insights", headers=headers)
        assert insights.status_code == 200
        assert len(insights.json()["insights"]) >= 4
        ask = client.post(
            "/api/insights/ask",
            json={"question": "Which department has the highest revenue?"},
            headers=headers,
        )
        assert ask.status_code == 200
        assert "$" in ask.json()["answer"]

        # 7. Patient Management: Search, Sort, Paginate, Create, Update, Delete
        plist = client.get(
            "/api/patients?page=1&page_size=10&sort_by=billing_amount&sort_order=desc",
            headers=headers,
        )
        assert plist.status_code == 200
        assert len(plist.json()["items"]) == 10

        created = client.post(
            "/api/patients",
            headers=headers,
            json={
                "full_name": "Test Patient Alpha",
                "age": 45,
                "gender": "Female",
                "department": "Cardiology",
                "admission_date": "2026-12-10",
                "status": "Admitted",
                "diagnosis": "Arrhythmia Monitoring",
                "billing_amount": 5400.0,
                "payment_status": "Pending",
            },
        )
        assert created.status_code == 201, created.text
        created_id = created.json()["id"]

        updated = client.put(
            f"/api/patients/{created_id}",
            headers=headers,
            json={"status": "Discharged", "discharge_date": "2026-12-14"},
        )
        assert updated.status_code == 200
        assert updated.json()["status"] == "Discharged"

        deleted = client.delete(f"/api/patients/{created_id}", headers=headers)
        assert deleted.status_code == 200

        # 8. CSV & Excel Exports
        assert client.get("/api/export/patients/csv", headers=headers).status_code == 200
        assert client.get("/api/export/patients/xlsx", headers=headers).status_code == 200
        assert client.get("/api/export/analytics/csv", headers=headers).status_code == 200
        assert client.get("/api/export/analytics/xlsx", headers=headers).status_code == 200
        assert client.get("/api/export/patients/pdf", headers=headers).status_code == 400

        # 9. Validation & Error Handling
        bad_login = client.post(
            "/api/auth/login",
            json={"username": "admin", "password": "wrongpassword"},
        )
        assert bad_login.status_code == 401

        bad_dates = client.post(
            "/api/patients",
            headers=headers,
            json={
                "full_name": "Invalid Date Patient",
                "age": 30,
                "gender": "Male",
                "department": "Cardiology",
                "admission_date": "2026-12-10",
                "discharge_date": "2026-12-05",
                "status": "Discharged",
                "diagnosis": "Checkup",
                "billing_amount": 500.0,
            },
        )
        assert bad_dates.status_code == 422

        # 10. Change Password
        bad_pw = client.post(
            "/api/auth/change-password",
            headers=headers,
            json={"current_password": "wrong", "new_password": "NewPass@2026"},
        )
        assert bad_pw.status_code == 400
        ok_pw = client.post(
            "/api/auth/change-password",
            headers=headers,
            json={"current_password": "MedPulse@2026", "new_password": "NewPass@2026"},
        )
        assert ok_pw.status_code == 200
        relogin = client.post(
            "/api/auth/login",
            json={"username": "admin", "password": "NewPass@2026"},
        )
        assert relogin.status_code == 200

        # 11. Doctors Directory CRUD & Assigning Doctor to Patient
        doc_list = client.get("/api/doctors", headers=headers)
        assert doc_list.status_code == 200
        assert doc_list.json()["total"] == 18

        new_doc = client.post(
            "/api/doctors",
            headers=headers,
            json={
                "full_name": "Maya Lin",
                "department": "Cardiology",
                "specialization": "Interventional Cardiology",
                "experience_years": 11,
                "consultation_fee": 225.0,
                "status": "Active",
            },
        )
        assert new_doc.status_code == 201, new_doc.text
        new_doc_id = new_doc.json()["id"]
        assert new_doc.json()["full_name"] == "Dr. Maya Lin"

        upd_doc = client.put(
            f"/api/doctors/{new_doc_id}",
            headers=headers,
            json={"status": "On Leave", "consultation_fee": 240.0},
        )
        assert upd_doc.status_code == 200
        assert upd_doc.json()["status"] == "On Leave"

        # Assign new doctor to patient admission
        pat_with_doc = client.post(
            "/api/patients",
            headers=headers,
            json={
                "full_name": "Doctor Assigned Patient",
                "age": 54,
                "gender": "Male",
                "department": "Cardiology",
                "doctor_id": new_doc_id,
                "admission_date": "2026-12-12",
                "status": "Admitted",
                "diagnosis": "Valve Evaluation",
                "billing_amount": 3200.0,
                "payment_status": "Pending",
            },
        )
        assert pat_with_doc.status_code == 201
        assert pat_with_doc.json()["doctor_id"] == new_doc_id
        assert pat_with_doc.json()["doctor_name"] == "Dr. Maya Lin"

        # Doctor with admission cannot be deleted
        blocked_del = client.delete(f"/api/doctors/{new_doc_id}", headers=headers)
        assert blocked_del.status_code == 400

        # Delete admission first, then doctor deletes cleanly
        assert client.delete(f"/api/patients/{pat_with_doc.json()['id']}", headers=headers).status_code == 200
        assert client.delete(f"/api/doctors/{new_doc_id}", headers=headers).status_code == 200

    engine.dispose()
    if test_db.exists():
        test_db.unlink()
