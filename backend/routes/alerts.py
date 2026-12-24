from datetime import datetime, timezone
from flask import Blueprint, jsonify, request

from database import SessionLocal
from models import Alert

alerts_bp = Blueprint("alerts", __name__, url_prefix="/api")

VALID_STATUSES = {
    "CANDIDATE_PENDING_REVIEW",
    "UNDER_INVESTIGATION",
    "FIELD_VERIFIED_DEFORESTATION",
    "FALSE_POSITIVE_SEASONAL",
}


@alerts_bp.route("/alerts", methods=["GET"])
def list_alerts():
    aoi_id = request.args.get("aoi_id", type=int)
    run_id = request.args.get("run_id", type=int)
    priority = request.args.get("priority")
    status = request.args.get("status")
    signature = request.args.get("signature")

    db = SessionLocal()
    try:
        q = db.query(Alert)
        if aoi_id:
            q = q.filter(Alert.aoi_id == aoi_id)
        if run_id:
            q = q.filter(Alert.run_id == run_id)
        if priority and priority != "ALL":
            q = q.filter(Alert.priority_level == priority)
        if status and status != "ALL":
            q = q.filter(Alert.verification_status == status)
        if signature and signature != "ALL":
            q = q.filter(Alert.spatial_signature == signature)

        alerts = q.order_by(Alert.anomaly_score.desc(), Alert.id.desc()).all()
        return jsonify({"alerts": [a.to_dict(include_polygon=True) for a in alerts]})
    finally:
        db.close()


@alerts_bp.route("/alerts/<int:alert_id>", methods=["GET"])
def get_alert(alert_id: int):
    db = SessionLocal()
    try:
        alert = db.query(Alert).filter(Alert.id == alert_id).first()
        if not alert:
            return jsonify({"error": "Alert not found"}), 404
        return jsonify({"alert": alert.to_dict(include_polygon=True)})
    finally:
        db.close()


@alerts_bp.route("/alerts/<int:alert_id>/verify", methods=["PATCH", "POST"])
def verify_alert(alert_id: int):
    payload = request.get_json(silent=True) or {}
    new_status = payload.get("verification_status")
    notes = payload.get("analyst_notes", "")
    verified_by = payload.get("verified_by", "Forest GIS Analyst")

    if new_status not in VALID_STATUSES:
        return (
            jsonify(
                {
                    "error": f"Invalid verification_status. Must be one of {sorted(VALID_STATUSES)}"
                }
            ),
            400,
        )

    db = SessionLocal()
    try:
        alert = db.query(Alert).filter(Alert.id == alert_id).first()
        if not alert:
            return jsonify({"error": "Alert not found"}), 404

        alert.verification_status = new_status
        alert.analyst_notes = notes
        alert.verified_by = verified_by
        alert.verified_at = datetime.now(timezone.utc)
        db.commit()
        db.refresh(alert)
        return jsonify({"alert": alert.to_dict(include_polygon=True)})
    except Exception as exc:
        db.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        db.close()
