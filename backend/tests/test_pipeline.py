import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

import pytest
from app import create_app


@pytest.fixture(scope="module")
def client():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as c:
        yield c


def test_health(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "ok"
    assert data["data_mode"] in ("SAMPLE_SENTINEL2_L2A", "LIVE_SENTINEL2_L2A")


def test_dashboard_and_aois(client):
    res_aois = client.get("/api/aois")
    assert res_aois.status_code == 200
    aois = res_aois.get_json()["aois"]
    assert len(aois) >= 4

    res_dash = client.get("/api/dashboard/summary")
    assert res_dash.status_code == 200
    dash = res_dash.get_json()
    assert dash["kpis"]["monitored_aois"] >= 4
    assert dash["kpis"]["candidate_alerts"] > 0
    assert len(dash["recent_detections"]) > 0


def test_run_change_detection_and_verify_alert(client):
    res_aois = client.get("/api/aois")
    satpura = next(a for a in res_aois.get_json()["aois"] if a["slug"] == "satpura-buffer")

    res_analyze = client.post(
        "/api/analyze",
        json={
            "aoi_id": satpura["id"],
            "t1_date": "2026-04-01",
            "t2_date": "2026-11-25",
            "dndvi_threshold": -0.18,
            "dndmi_threshold": -0.12,
            "dnbr_threshold": -0.15,
            "min_patch_area_ha": 0.25,
            "apply_cloud_mask": True,
            "enable_live_stac": False,
        },
    )
    assert res_analyze.status_code == 201
    payload = res_analyze.get_json()
    assert payload["run"]["total_patches"] > 0
    assert len(payload["polygons"]) == payload["run"]["total_patches"]

    first_poly = payload["polygons"][0]
    assert "forest_dna" in first_poly
    assert "anomaly" in first_poly
    assert 0 <= first_poly["anomaly"]["anomaly_score"] <= 100

    # Verify evidence PNG endpoint works
    ev_url = payload["run"]["evidence"]["t1_rgb"]
    ev_res = client.get(ev_url)
    assert ev_res.status_code == 200

    # Verify alert filtering & human verification endpoint
    res_alerts = client.get(f"/api/alerts?run_id={payload['run']['id']}")
    assert res_alerts.status_code == 200
    alerts = res_alerts.get_json()["alerts"]
    assert len(alerts) > 0

    alert_id = alerts[0]["id"]
    res_verify = client.patch(
        f"/api/alerts/{alert_id}/verify",
        json={
            "verification_status": "FIELD_VERIFIED_DEFORESTATION",
            "analyst_notes": "Confirmed via automated test.",
            "verified_by": "QA Ranger",
        },
    )
    assert res_verify.status_code == 200
    assert res_verify.get_json()["alert"]["verification_status"] == "FIELD_VERIFIED_DEFORESTATION"


def test_create_custom_aoi_polygon(client):
    res = client.post(
        "/api/aois",
        json={
            "name": "Bandipur Custom Test Block",
            "state": "Karnataka",
            "boundary": {
                "type": "Polygon",
                "coordinates": [[[76.40, 11.65], [76.45, 11.65], [76.45, 11.70], [76.40, 11.70], [76.40, 11.65]]],
            },
        },
    )
    assert res.status_code == 201
    aoi = res.get_json()["aoi"]
    assert aoi["name"] == "Bandipur Custom Test Block"
    assert aoi["area_ha"] > 0
