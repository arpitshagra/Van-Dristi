from flask import Blueprint, jsonify, request

from database import SessionLocal
from models import MonitoringRun, Alert

history_bp = Blueprint("history", __name__, url_prefix="/api")


@history_bp.route("/history/timeline", methods=["GET"])
def monitoring_timeline():
    aoi_id = request.args.get("aoi_id", type=int)
    db = SessionLocal()
    try:
        q = db.query(MonitoringRun)
        if aoi_id:
            q = q.filter(MonitoringRun.aoi_id == aoi_id)
        runs = q.order_by(MonitoringRun.t2_date.asc(), MonitoringRun.id.asc()).all()

        timeline = [
            {
                "run_id": r.id,
                "aoi_id": r.aoi_id,
                "aoi_name": r.aoi.name if r.aoi else None,
                "period": f"{r.t1_date} → {r.t2_date}",
                "t1_date": r.t1_date,
                "t2_date": r.t2_date,
                "total_patches": r.total_patches,
                "total_area_ha": round(r.total_area_ha or 0.0, 2),
                "high_priority_count": r.high_priority_count,
                "mean_ndvi_t1": round(r.mean_ndvi_t1 or 0.0, 4),
                "mean_ndvi_t2": round(r.mean_ndvi_t2 or 0.0, 4),
                "mean_dndvi": round(r.mean_dndvi or 0.0, 4),
                "data_source": r.data_source,
            }
            for r in runs
        ]
        return jsonify({"timeline": timeline})
    finally:
        db.close()


@history_bp.route("/history/compare", methods=["GET"])
def compare_runs():
    run_a_id = request.args.get("run_a", type=int)
    run_b_id = request.args.get("run_b", type=int)
    if not run_a_id or not run_b_id:
        return jsonify({"error": "Both run_a and run_b query params are required"}), 400

    db = SessionLocal()
    try:
        run_a = db.query(MonitoringRun).filter(MonitoringRun.id == run_a_id).first()
        run_b = db.query(MonitoringRun).filter(MonitoringRun.id == run_b_id).first()
        if not run_a or not run_b:
            return jsonify({"error": "One or both monitoring runs not found"}), 404

        alerts_a = db.query(Alert).filter(Alert.run_id == run_a.id).all()
        alerts_b = db.query(Alert).filter(Alert.run_id == run_b.id).all()

        return jsonify(
            {
                "run_a": run_a.to_dict(),
                "run_b": run_b.to_dict(),
                "delta": {
                    "area_ha_change": round(
                        (run_b.total_area_ha or 0.0) - (run_a.total_area_ha or 0.0), 2
                    ),
                    "patch_count_change": run_b.total_patches - run_a.total_patches,
                    "high_priority_change": run_b.high_priority_count
                    - run_a.high_priority_count,
                    "mean_ndvi_shift": round(
                        (run_b.mean_ndvi_t2 or 0.0) - (run_a.mean_ndvi_t2 or 0.0), 4
                    ),
                },
                "alerts_a_count": len(alerts_a),
                "alerts_b_count": len(alerts_b),
            }
        )
    finally:
        db.close()
