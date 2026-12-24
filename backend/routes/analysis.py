import json
from flask import Blueprint, jsonify, request

from config import Config
from database import SessionLocal
from models import AOI, MonitoringRun, DisturbancePolygon
from geospatial.stac_fetcher import discover_t1_t2_scenes, STACFetchError
from services.monitoring_service import execute_monitoring_run

analysis_bp = Blueprint("analysis", __name__, url_prefix="/api")


@analysis_bp.route("/analyze", methods=["POST"])
@analysis_bp.route("/monitoring/run", methods=["POST"])
def run_analysis():
    payload = request.get_json(silent=True) or {}
    aoi_id = payload.get("aoi_id")
    t1_date = payload.get("t1_date", Config.DEFAULT_T1_DATE)
    t2_date = payload.get("t2_date", Config.DEFAULT_T2_DATE)
    enable_live_stac = payload.get("enable_live_stac", None)

    try:
        dndvi_threshold = float(
            payload.get("dndvi_threshold", Config.DEFAULT_DNDVI_THRESHOLD)
        )
        dndmi_threshold = float(
            payload.get("dndmi_threshold", Config.DEFAULT_DNDMI_THRESHOLD)
        )
        dnbr_threshold = float(
            payload.get("dnbr_threshold", Config.DEFAULT_DNBR_THRESHOLD)
        )
        min_patch_area_ha = float(
            payload.get("min_patch_area_ha", Config.DEFAULT_MIN_PATCH_AREA_HA)
        )
        max_cloud_cover = float(
            payload.get("max_cloud_cover", Config.MAX_CLOUD_COVER)
        )
        apply_cloud_mask = bool(payload.get("apply_cloud_mask", True))
    except (TypeError, ValueError) as exc:
        return jsonify({"error": f"Invalid numeric parameter: {exc}"}), 400

    db = SessionLocal()
    try:
        aoi = (
            db.query(AOI).filter(AOI.id == aoi_id).first()
            if aoi_id
            else db.query(AOI).first()
        )
        if not aoi:
            return jsonify({"error": "Selected AOI not found"}), 404

        run = execute_monitoring_run(
            db=db,
            aoi=aoi,
            t1_date=t1_date,
            t2_date=t2_date,
            dndvi_threshold=dndvi_threshold,
            dndmi_threshold=dndmi_threshold,
            dnbr_threshold=dnbr_threshold,
            min_patch_area_ha=min_patch_area_ha,
            apply_cloud_mask=apply_cloud_mask,
            enable_live_stac=enable_live_stac,
            max_cloud_cover=max_cloud_cover,
        )
        polygons = (
            db.query(DisturbancePolygon)
            .filter(DisturbancePolygon.run_id == run.id)
            .order_by(DisturbancePolygon.anomaly_score.desc())
            .all()
        )
        return jsonify(
            {
                "run": run.to_dict(),
                "polygons": [p.to_dict() for p in polygons],
                "message": "Candidate disturbance analysis completed. Human verification required.",
            }
        ), 201
    except STACFetchError as exc:
        db.rollback()
        return jsonify(
            {
                "error": str(exc),
                "mode": "LIVE",
                "hint": "Switch to DEMO mode or adjust date window / max cloud cover.",
            }
        ), 502
    except Exception as exc:
        db.rollback()
        return jsonify({"error": f"Analysis failed: {str(exc)}"}), 500
    finally:
        db.close()


@analysis_bp.route("/monitoring/data-source", methods=["GET"])
def get_data_source():
    mode = "LIVE" if Config.ENABLE_LIVE_STAC else "DEMO"
    return jsonify(
        {
            "mode": mode,
            "enable_live_stac": Config.ENABLE_LIVE_STAC,
            "data_source": "LIVE_SENTINEL2_L2A" if Config.ENABLE_LIVE_STAC else "SAMPLE_SENTINEL2_L2A",
            "stac_api_url": Config.STAC_API_URL,
            "stac_collection": Config.STAC_COLLECTION,
            "max_cloud_cover": Config.MAX_CLOUD_COVER,
            "target_resolution_m": Config.TARGET_RESOLUTION,
            "default_t1_date": Config.DEFAULT_T1_DATE,
            "default_t2_date": Config.DEFAULT_T2_DATE,
        }
    )


@analysis_bp.route("/monitoring/status", methods=["GET"])
def get_monitoring_status():
    db = SessionLocal()
    try:
        latest_run = (
            db.query(MonitoringRun)
            .order_by(MonitoringRun.id.desc())
            .first()
        )
        total_runs = db.query(MonitoringRun).count()
        return jsonify(
            {
                "status": "READY",
                "mode": "LIVE" if Config.ENABLE_LIVE_STAC else "DEMO",
                "total_runs": total_runs,
                "last_successful_run": latest_run.to_dict() if latest_run else None,
            }
        )
    finally:
        db.close()


@analysis_bp.route("/monitoring/scenes", methods=["GET"])
def list_monitoring_scenes():
    aoi_id = request.args.get("aoi_id", type=int)
    t1_date = request.args.get("t1_date", Config.DEFAULT_T1_DATE)
    t2_date = request.args.get("t2_date", Config.DEFAULT_T2_DATE)
    max_cloud = request.args.get("max_cloud_cover", default=Config.MAX_CLOUD_COVER, type=float)
    live_param = request.args.get("live")
    use_live = (
        live_param.lower() in ("1", "true", "yes")
        if live_param is not None
        else Config.ENABLE_LIVE_STAC
    )

    db = SessionLocal()
    try:
        aoi = (
            db.query(AOI).filter(AOI.id == aoi_id).first()
            if aoi_id
            else db.query(AOI).first()
        )
        if not aoi:
            return jsonify({"error": "AOI not found"}), 404

        if not use_live:
            return jsonify(
                {
                    "mode": "DEMO",
                    "aoi_id": aoi.id,
                    "aoi_name": aoi.name,
                    "scenes": [
                        {
                            "scene_id": f"SAMPLE_{aoi.slug.upper()}_{t1_date}",
                            "acquisition_date": t1_date,
                            "cloud_cover": 4.2,
                            "satellite": "sentinel-2-sample",
                            "spatial_coverage_pct": 100.0,
                            "selection_status": "SELECTED_T1",
                            "collection": "sample-sentinel-2-l2a",
                        },
                        {
                            "scene_id": f"SAMPLE_{aoi.slug.upper()}_{t2_date}",
                            "acquisition_date": t2_date,
                            "cloud_cover": 6.8,
                            "satellite": "sentinel-2-sample",
                            "spatial_coverage_pct": 100.0,
                            "selection_status": "SELECTED_T2",
                            "collection": "sample-sentinel-2-l2a",
                        },
                    ],
                }
            )

        aoi_geojson = json.loads(aoi.boundary_geojson)
        discovery = discover_t1_t2_scenes(
            aoi_input=aoi_geojson,
            t1_date=t1_date,
            t2_date=t2_date,
            max_cloud_cover=max_cloud,
        )
        return jsonify(
            {
                "mode": "LIVE",
                "aoi_id": aoi.id,
                "aoi_name": aoi.name,
                "scenes": discovery["scenes"],
            }
        )
    except STACFetchError as exc:
        return jsonify({"error": str(exc), "mode": "LIVE", "scenes": []}), 502
    finally:
        db.close()


@analysis_bp.route("/runs", methods=["GET"])
def list_runs():
    aoi_id = request.args.get("aoi_id", type=int)
    db = SessionLocal()
    try:
        q = db.query(MonitoringRun)
        if aoi_id:
            q = q.filter(MonitoringRun.aoi_id == aoi_id)
        runs = q.order_by(MonitoringRun.id.desc()).all()
        return jsonify({"runs": [r.to_dict() for r in runs]})
    finally:
        db.close()


@analysis_bp.route("/runs/<int:run_id>", methods=["GET"])
def get_run_detail(run_id: int):
    db = SessionLocal()
    try:
        run = db.query(MonitoringRun).filter(MonitoringRun.id == run_id).first()
        if not run:
            return jsonify({"error": "Monitoring run not found"}), 404
        polygons = (
            db.query(DisturbancePolygon)
            .filter(DisturbancePolygon.run_id == run.id)
            .order_by(DisturbancePolygon.anomaly_score.desc())
            .all()
        )
        return jsonify(
            {"run": run.to_dict(), "polygons": [p.to_dict() for p in polygons]}
        )
    finally:
        db.close()
