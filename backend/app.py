from flask import Flask, send_from_directory
from flask_cors import CORS

from config import Config, EVIDENCE_DIR
from database import init_db, SessionLocal
from services.monitoring_service import seed_initial_data
from routes.dashboard import dashboard_bp
from routes.analysis import analysis_bp
from routes.alerts import alerts_bp
from routes.history import history_bp


def create_app():
    app = Flask(__name__)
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

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
