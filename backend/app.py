import os
from pathlib import Path
from flask import Flask, send_from_directory
from flask_cors import CORS

from config import Config, EVIDENCE_DIR
from database import init_db, SessionLocal
from services.monitoring_service import seed_initial_data
from routes.dashboard import dashboard_bp
from routes.analysis import analysis_bp
from routes.alerts import alerts_bp
from routes.history import history_bp

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


def create_app():
    app = Flask(
        __name__,
        static_folder=str(FRONTEND_DIST) if FRONTEND_DIST.exists() else None,
        static_url_path="/",
    )
    app.config.from_object(Config)
    CORS(app, resources={r"/api/*": {"origins": "*"}})

    init_db()
    db = SessionLocal()
    try:
        seed_initial_data(db)
    finally:
        db.close()

    app.register_blueprint(dashboard_bp)
    app.register_blueprint(analysis_bp)
    app.register_blueprint(alerts_bp)
    app.register_blueprint(history_bp)

    @app.route("/api/evidence/<path:filename>", methods=["GET"])
    def serve_evidence(filename: str):
        return send_from_directory(EVIDENCE_DIR, filename)

    @app.route("/", defaults={"path": ""})
    @app.route("/<path:path>")
    def serve_frontend(path: str):
        if not FRONTEND_DIST.exists():
            return {"service": "VanDrishti API", "status": "running"}, 200
        target = FRONTEND_DIST / path
        if path and target.is_file():
            return send_from_directory(FRONTEND_DIST, path)
        return send_from_directory(FRONTEND_DIST, "index.html")

    return app


app = create_app()

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    debug = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    app.run(host="0.0.0.0", port=port, debug=debug)
