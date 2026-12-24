import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")

DATA_DIR = BASE_DIR / "data"
RASTER_DIR = DATA_DIR / "rasters"
EVIDENCE_DIR = DATA_DIR / "evidence"
DB_PATH = DATA_DIR / "vandrishti.db"

for _dir in (DATA_DIR, RASTER_DIR, EVIDENCE_DIR):
    _dir.mkdir(parents=True, exist_ok=True)


def _env_bool(name: str, default: bool = False) -> bool:
    val = os.environ.get(name)
    if val is None:
        return default
    return val.strip().lower() in ("1", "true", "yes", "on")


class Config:
    """Configuration for VanDrishti Flask backend and geospatial pipeline."""

    SECRET_KEY = os.environ.get("VANDRISHTI_SECRET_KEY", "vandrishti-hackathon-dev-key")
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL", f"sqlite:///{DB_PATH.as_posix()}"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Sentinel-2 L2A STAC configuration (Element84 Earth Search)
    ENABLE_LIVE_STAC = _env_bool("ENABLE_LIVE_STAC", False)
    STAC_API_URL = os.environ.get(
        "STAC_API_URL", "https://earth-search.aws.element84.com/v1"
    )
    STAC_COLLECTION = os.environ.get("STAC_COLLECTION", "sentinel-2-l2a")
    MAX_CLOUD_COVER = float(os.environ.get("MAX_CLOUD_COVER", "20.0"))
    STAC_TIMEOUT = int(os.environ.get("STAC_TIMEOUT", "30"))
    STAC_RETRY_COUNT = int(os.environ.get("STAC_RETRY_COUNT", "3"))
    TARGET_RESOLUTION = float(os.environ.get("TARGET_RESOLUTION", "10.0"))
    DEFAULT_T1_DATE = os.environ.get("DEFAULT_T1_DATE", "2025-01-15")
    DEFAULT_T2_DATE = os.environ.get("DEFAULT_T2_DATE", "2025-12-15")
    STAC_DATE_WINDOW_DAYS = int(os.environ.get("STAC_DATE_WINDOW_DAYS", "20"))

    # Default Change Detection Thresholds
    DEFAULT_DNDVI_THRESHOLD = -0.18
    DEFAULT_DNDMI_THRESHOLD = -0.12
    DEFAULT_DNBR_THRESHOLD = -0.15
    DEFAULT_MIN_PATCH_AREA_HA = 0.25
    DEFAULT_CLOUD_MASK = True

    # DBSCAN spatial clustering parameters (in meters, projected CRS)
    DBSCAN_EPS_METERS = 650.0
    DBSCAN_MIN_SAMPLES = 2
