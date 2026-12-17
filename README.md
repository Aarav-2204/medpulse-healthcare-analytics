# MedPulse Analytics — AI-Powered Healthcare Analytics Dashboard

A full-stack healthcare operations, clinical performance, and revenue analytics platform built with **React.js**, **FastAPI**, **Pandas/NumPy**, **Recharts**, and **MySQL** (with automatic local SQLite fallback for zero-friction evaluation).

---

## 1. Project Structure

```text
healthcare-analytics-dashboard/
├── database/
│   └── schema.sql                 # MySQL 8.0 DDL (Departments, Doctors, Patients, Appointments, Admissions, Billing, AdminUsers)
├── backend/
│   ├── .env.example               # Environment configuration template (MySQL URI, JWT secret, CORS)
│   ├── requirements.txt           # Python dependencies (FastAPI, SQLAlchemy, PyMySQL, Pandas, NumPy, OpenPyXL, Pytest)
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py              # Settings loader & environment variables
│   │   ├── database.py            # SQLAlchemy engine (MySQL primary + optional SQLite fallback)
│   │   ├── models.py              # ORM models for all 7 tables
│   │   ├── schemas.py             # Pydantic request/response validation schemas
│   │   ├── auth.py                # Admin authentication (PBKDF2 password hashing + HMAC-SHA256 JWT)
│   │   ├── seed.py                # Deterministic realistic synthetic healthcare dataset generator
│   │   ├── analytics_service.py   # Pandas & NumPy KPI, chart aggregation, department & AI insight engine
│   │   ├── export_service.py      # CSV & styled multi-sheet Excel (OpenPyXL) report generator
│   │   └── main.py                # FastAPI application, routers, validation & exception handlers
│   └── tests/
│       └── test_api.py            # Automated API, analytics, CRUD, auth & export tests
└── frontend/
    ├── package.json
    ├── vite.config.js             # Vite dev server + /api proxy to FastAPI
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── index.html
    └── src/
        ├── main.jsx
        ├── index.css
        ├── api/
        │   └── client.js          # Axios/Fetch API client with auth token & blob downloads
        ├── context/
        │   └── AuthContext.jsx    # Admin session state & login/logout persistence
        ├── components/
        │   ├── Sidebar.jsx        # Responsive clinical navigation sidebar
        │   ├── Header.jsx         # Top bar with DB engine badge, export dropdown & admin menu
        │   ├── FilterBar.jsx      # Global filters (Date Range, Department, Gender, Patient Status)
        │   ├── KpiCard.jsx        # Healthcare KPI stat cards with trend badges
        │   └── PatientModal.jsx   # Create / Edit Patient Admission modal with validation
        └── pages/
            ├── LoginPage.jsx          # Admin login screen with demo credentials helper
            ├── OverviewPage.jsx       # 6 KPIs + 8 interactive Recharts visualizations
            ├── PatientsPage.jsx       # Searchable, filterable, sortable, paginated patient directory
            ├── DepartmentsPage.jsx    # 6-department clinical & financial deep-dive
            └── AiInsightsPage.jsx     # AI-Powered operational & revenue insight engine
```

---

## 2. System Architecture

1. **Presentation Layer (React + Vite + Tailwind CSS + Recharts)**
   - Single-page responsive light-theme hospital dashboard with persistent sidebar navigation, global analytics filter bar, interactive Recharts charts (Area, Bar, Line, Pie/Donut, Composed), paginated data grid, and file download triggers.
   - Communicates exclusively over REST JSON endpoints (`/api/...`) using JWT Bearer authentication.
2. **API & Analytics Layer (Python FastAPI + Pandas + NumPy)**
   - **FastAPI** exposes typed REST endpoints with Pydantic input validation and structured error responses.
   - **Pandas & NumPy** compute dynamic KPIs, month-over-month deltas, age-group binning (`0–17`, `18–34`, `35–49`, `50–64`, `65+`), admission/discharge time series, length-of-stay (LOS) statistics, department performance scores, and rule/statistics-driven **AI Insights** (linear trend slopes, z-score anomaly detection, cancellation spike alerts, and executive monthly summaries—without requiring a paid external LLM API).
   - **OpenPyXL + Pandas** generate formatted `.csv` and multi-sheet `.xlsx` reports on demand.
3. **Persistence Layer (MySQL 8.0 + SQLAlchemy)**
   - Normalized relational schema across `departments`, `doctors`, `patients`, `appointments`, `admissions`, `billing`, and `admin_users`.
   - Connects to MySQL via `mysql+pymysql://...` configured in `backend/.env`. If MySQL is not yet configured locally and `USE_SQLITE_FALLBACK=true`, automatically falls back to a local SQLite file so the application works immediately out of the box.

---

## 3. Running Locally

### Option A: MySQL Setup (Recommended for Production / Portfolio)
1. Create the MySQL schema:
   ```sql
   mysql -u root -p < database/schema.sql
   ```
2. Configure `backend/.env` (copy from `backend/.env.example`):
   ```env
   DATABASE_URL=mysql+pymysql://root:YOUR_PASSWORD@localhost:3306/healthcare_analytics
   USE_SQLITE_FALLBACK=false
   ```

### Option B: Immediate Local Run (Zero-Config SQLite Fallback)
If `DATABASE_URL` cannot connect and `USE_SQLITE_FALLBACK=true` (default in `.env.example`), the backend initializes and seeds `healthcare_analytics.db` automatically on startup.

### Start Backend
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --port 8000
```

### Start Frontend
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173` and sign in with:
- **Username**: `admin`
- **Password**: `MedPulse@2026`
