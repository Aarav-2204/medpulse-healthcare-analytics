# Deploying MedPulse Healthcare Analytics (Netlify + FastAPI)

Because **Netlify** hosts static frontend apps (React/Vite) and not long-running Python FastAPI/MySQL servers, the standard production setup deploys the **Frontend to Netlify** and the **FastAPI Backend** to Render or Railway.

---

## Step 1: Deploy the FastAPI Backend (Render or Railway)

### Option A: Render (using `render.yaml`)
1. Push this project folder (`healthcare-analytics-dashboard`) to a GitHub repository.
2. Go to [render.com](https://render.com) → **New** → **Blueprint** (or **New Web Service**).
3. Connect your repository (`render.yaml` is already included at the repo root).
4. In Environment Variables, optionally set `DATABASE_URL` to your cloud MySQL URL (or leave `USE_SQLITE_FALLBACK=true` for zero-config deployment).
5. Copy your deployed backend URL, e.g. `https://medpulse-healthcare-api.onrender.com`.

### Option B: Railway (Docker or Python)
1. In Railway, create a new project from your GitHub repo (`backend/` directory contains `Dockerfile` and `Procfile`).
2. Optionally attach a Railway MySQL plugin and set `DATABASE_URL`.

---

## Step 2: Deploy the React Frontend to Netlify

### Method 1: Netlify Web UI (Fastest — No Git Required via Drag & Drop or GitHub)
1. Build the production frontend locally (already tested):
   ```powershell
   cd frontend
   # If connecting to a deployed backend, create frontend/.env first:
   # VITE_API_URL=https://medpulse-healthcare-api.onrender.com/api
   npm run build
   ```
2. **Option 1 (GitHub CI/CD — Recommended)**:
   - Connect your GitHub repo in Netlify (`app.netlify.com` → **Add new site** → **Import an existing project**).
   - Set **Base directory**: `frontend`
   - `frontend/netlify.toml` automatically sets Build command (`npm run build`), Publish directory (`dist`), and SPA routing (`/* -> /index.html`).
   - Add Environment Variable: `VITE_API_URL = https://your-backend-url.onrender.com/api`.
   - Under **Site configuration → Change site name**, set your custom subdomain to **`medplusehealthcare`** → live at `https://medplusehealthcare.netlify.app`!
3. **Option 2 (Netlify CLI)**:
   ```powershell
   cd frontend
   npx netlify-cli login
   npx netlify-cli deploy --prod --dir=dist
   ```
