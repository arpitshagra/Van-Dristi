import json
import re
from datetime import datetime, timezone
from flask import Blueprint, jsonify, request
from sqlalchemy import func
import geopandas as gpd
from shapely.geometry import shape

from config import Config
from database import SessionLocal
from models import AOI, MonitoringRun, DisturbancePolygon, Alert
from geospatial.stac_fetcher import normalize_aoi_geometry, estimate_utm_epsg, STACFetchError

dashboard_bp = Blueprint("dashboard", __name__, url_prefix="/api")


@dashboard_bp.route("/health", methods=["GET"])
def health():
    return jsonify(
        {
            "status": "ok",
            "service": "VanDrishti Geospatial Intelligence Engine",
            "mode": "LIVE" if Config.ENABLE_LIVE_STAC else "DEMO",
            "data_mode": "LIVE_SENTINEL2_L2A" if Config.ENABLE_LIVE_STAC else "SAMPLE_SENTINEL2_L2A",
            "note": "Detections represent candidate disturbances requiring human verification.",
        }
    )


@dashboard_bp.route("/aois", methods=["GET"])
def list_aois():
    db = SessionLocal()
    try:
        aois = db.query(AOI).order_by(AOI.id.asc()).all()
        result = []
        for a in aois:
            d = a.to_dict()
            latest_run = (
                db.query(MonitoringRun)
                .filter(MonitoringRun.aoi_id == a.id)
                .order_by(MonitoringRun.id.desc())
                .first()
            )
            d["latest_run"] = latest_run.to_dict() if latest_run else None
            d["alert_count"] = db.query(Alert).filter(Alert.aoi_id == a.id).count()
            result.append(d)
        return jsonify({"aois": result})
    finally:
        db.close()


@dashboard_bp.route("/aois", methods=["POST"])
def create_aoi():
    payload = request.get_json(silent=True) or {}
    name = (payload.get("name") or "").strip()
    region = (payload.get("region") or "Custom Region").strip()
    state = (payload.get("state") or "Custom AOI").strip()
    forest_type = (payload.get("forest_type") or "User-Defined Forest Boundary").strip()
    boundary = payload.get("boundary")

    if not name:
        return jsonify({"error": "AOI name is required"}), 400
    if not boundary:
        return jsonify({"error": "AOI boundary GeoJSON is required"}), 400

    try:
        norm_geojson, _ = normalize_aoi_geometry(boundary)
        geom = shape(norm_geojson)
        centroid = geom.centroid
        utm_epsg = estimate_utm_epsg(centroid.x, centroid.y)
        gdf_utm = gpd.GeoDataFrame(geometry=[geom], crs="EPSG:4326").to_crs(epsg=utm_epsg)
        area_ha = float(gdf_utm.geometry.iloc[0].area / 10000.0)
    except STACFetchError as exc:
        return jsonify({"error": str(exc)}), 400
    except Exception as exc:
        return jsonify({"error": f"Invalid AOI geometry: {exc}"}), 400

    base_slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-") or "custom-aoi"
    slug = f"{base_slug[:40]}-{int(datetime.now(timezone.utc).timestamp())}"

    db = SessionLocal()
    try:
        aoi = AOI(
            slug=slug,
            name=name,
            region=region,
            state=state,
            forest_type=forest_type,
            area_ha=round(area_ha, 2),
            center_lat=float(centroid.y),
            center_lon=float(centroid.x),
            boundary_geojson=json.dumps(norm_geojson),
        )
        db.add(aoi)
        db.commit()
        db.refresh(aoi)
        d = aoi.to_dict()
        d["latest_run"] = None
        d["alert_count"] = 0
        return jsonify({"aoi": d, "message": "Custom AOI saved and ready for monitoring."}), 201
    except Exception as exc:
        db.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        db.close()


@dashboard_bp.route("/dashboard/summary", methods=["GET"])
def dashboard_summary():
    db = SessionLocal()
    try:
        aois = db.query(AOI).all()
        total_monitored_ha = sum(a.area_ha for a in aois)
        total_alerts = db.query(Alert).count()
        pending_alerts = (
            db.query(Alert)
            .filter(Alert.verification_status == "CANDIDATE_PENDING_REVIEW")
            .count()
        )
        high_priority_anomalies = (
            db.query(Alert)
            .filter(Alert.priority_level.in_(["CRITICAL", "HIGH"]))
            .count()
        )
        total_affected_ha = (
            db.query(func.coalesce(func.sum(Alert.estimated_area_ha), 0.0)).scalar()
            or 0.0
        )

        # Signature breakdown
        sig_rows = (
            db.query(Alert.spatial_signature, func.count(Alert.id))
            .group_by(Alert.spatial_signature)
            .all()
        )
        signature_breakdown = [
            {"signature": s, "count": c} for s, c in sig_rows
        ]

        # Priority breakdown
        prio_rows = (
            db.query(Alert.priority_level, func.count(Alert.id))
            .group_by(Alert.priority_level)
            .all()
        )
        priority_breakdown = [
            {"priority": p, "count": c} for p, c in prio_rows
        ]

        recent_alerts = (
            db.query(Alert)
            .order_by(Alert.anomaly_score.desc(), Alert.id.desc())
            .limit(8)
            .all()
        )
        recent_runs = (
            db.query(MonitoringRun)
            .order_by(MonitoringRun.id.desc())
            .limit(6)
            .all()
        )

        return jsonify(
            {
                "kpis": {
                    "monitored_forest_ha": round(total_monitored_ha, 1),
                    "monitored_aois": len(aois),
                    "candidate_alerts": total_alerts,
                    "pending_review": pending_alerts,
                    "estimated_affected_ha": round(float(total_affected_ha), 2),
                    "high_priority_anomalies": high_priority_anomalies,
                },
                "processing_status": {
                    "engine": "Rasterio + GeoPandas + Scikit-Learn",
                    "mode": "LIVE" if Config.ENABLE_LIVE_STAC else "DEMO",
                    "data_source": "LIVE_SENTINEL2_L2A" if Config.ENABLE_LIVE_STAC else "SAMPLE_SENTINEL2_L2A",
                    "last_run_at": recent_runs[0].created_at.isoformat()
                    if recent_runs and recent_runs[0].created_at
                    else None,
                    "state": "READY",
                },
                "signature_breakdown": signature_breakdown,
                "priority_breakdown": priority_breakdown,
                "recent_detections": [a.to_dict(include_polygon=False) for a in recent_alerts],
                "recent_runs": [r.to_dict() for r in recent_runs],
            }
        )
    finally:
        db.close()
