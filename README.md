# VanDrishti — Forest Intelligence That Thinks Ahead

AI-powered geospatial forest monitoring platform for satellite-based forest change detection, spatial disturbance intelligence (**Forest DNA**), contextual anomaly prioritization (**Forest Anomaly Hunter**), and human-verified alert generation.

## Architecture

- **Backend (`backend/`)**: Python Flask REST APIs, SQLAlchemy (PostgreSQL+PostGIS via `DATABASE_URL` or local SQLite), Rasterio + GeoPandas + Shapely + NumPy geospatial pipeline, Element84 Earth Search STAC (`sentinel-2-l2a`), and Scikit-Learn (DBSCAN, Isolation Forest, Local Outlier Factor).
- **Frontend (`frontend/`)**: React 19 + Vite + Tailwind CSS v4 + React-Leaflet + Recharts + Lucide Icons.

## Local Development

### 1. Backend
```powershell
cd backend
pip install -r requirements.txt
python app.py
```
The Flask API runs on `http://127.0.0.1:5000`.

### 2. Frontend
```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```
The React app runs on `http://localhost:5173` and proxies `/api/*` to the Flask backend.

### 3. Run Tests
```powershell
python -m pytest backend/tests/ -v
```

## Production Deployment

### Option A: One-Click Render Deployment (Recommended)
This repository includes a multi-stage [`Dockerfile`](Dockerfile) and [`render.yaml`](render.yaml) Blueprint that builds the React frontend and serves both the UI and Flask/Gunicorn API from a single service:
1. Go to [Render](https://render.com) → **New +** → **Blueprint** (or **Web Service**).
2. Connect your GitHub repo (`arpitshagra/Van-Dristi`).
3. Render automatically detects `render.yaml` / `Dockerfile` and deploys with `ENABLE_LIVE_STAC=true`.
4. (Optional) Add a `DATABASE_URL` environment variable pointing to PostgreSQL/PostGIS or Supabase for persistent production storage.

### Option B: Docker (Any Cloud / VPS / Railway / Fly.io)
```bash
docker build -t vandrishti .
docker run -p 5000:5000 -e ENABLE_LIVE_STAC=true vandrishti
```

### Option C: Split Deployment (Vercel Frontend + Render Backend)
- Deploy `backend/` as a Python web service (`gunicorn app:app --bind 0.0.0.0:$PORT --timeout 120`).
- Deploy `frontend/` to Vercel (`Root Directory: frontend`, `Build Command: npm run build`, `Output Directory: dist`) with environment variable:
  - `VITE_API_URL=https://your-backend-url.onrender.com`

> **Note on Data Provenance**: In `LIVE` mode (`ENABLE_LIVE_STAC=true`), VanDrishti queries Element84 Earth Search for real Sentinel-2 Level-2A COGs. In `DEMO` mode (`ENABLE_LIVE_STAC=false`), it processes clearly labeled `SAMPLE_SENTINEL2_L2A` GeoTIFFs. All detections are treated as candidate disturbances requiring human verification.
