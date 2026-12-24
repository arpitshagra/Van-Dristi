# VanDrishti — Forest Intelligence That Thinks Ahead

AI-powered geospatial forest monitoring platform for satellite-based forest change detection, spatial disturbance intelligence (**Forest DNA**), contextual anomaly prioritization (**Forest Anomaly Hunter**), and human-verified alert generation.

## Architecture

- **Backend (`backend/`)**: Python Flask REST APIs, SQLAlchemy (PostgreSQL+PostGIS via `DATABASE_URL` or local SQLite), Rasterio + GeoPandas + Shapely + NumPy geospatial pipeline, Scikit-Learn (DBSCAN, Isolation Forest, Local Outlier Factor).
- **Frontend (`frontend/`)**: React 19 + Vite + Tailwind CSS v4 + React-Leaflet + Recharts + Lucide Icons.

## Quick Start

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
python -m pytest backend/tests/test_pipeline.py -v
```

> **Note on Data Provenance**: When live Copernicus/STAC APIs are not connected, VanDrishti generates and processes multi-band Sentinel-2 Level-2A sample GeoTIFFs (`SAMPLE_SENTINEL2_L2A`) with real Rasterio/GeoPandas/Scikit-Learn calculations. All detections are treated as candidate disturbances requiring human verification.
