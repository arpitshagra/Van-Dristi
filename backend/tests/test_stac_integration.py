import sys
from datetime import datetime, timezone
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

import numpy as np
import pytest
import rasterio
from rasterio.transform import from_bounds

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app import create_app
from geospatial.stac_fetcher import (
    BAND_SPECS,
    STACFetchError,
    discover_t1_t2_scenes,
    fetch_aligned_scene_geotiff,
    normalize_aoi_geometry,
)


def _create_mock_cog(path: Path, is_scl: bool = False, value: int = 4000, size: int = 64):
    """Create a local GeoTIFF simulating a remote Sentinel-2 L2A COG covering the AOI."""
    transform = from_bounds(76.15, 11.60, 76.35, 11.78, size, size)
    dtype = "uint8" if is_scl else "uint16"
    arr = np.full((size, size), 4 if is_scl else value, dtype=dtype)
    with rasterio.open(
        path,
        "w",
        driver="GTiff",
        height=size,
        width=size,
        count=1,
        dtype=dtype,
        crs="EPSG:4326",
        transform=transform,
    ) as dst:
        dst.write(arr, 1)


def _make_mock_item(scene_id: str, dt_str: str, cloud_cover: float, asset_dir: Path, nir_val: int, red_val: int):
    assets = {}
    for spec in BAND_SPECS:
        key = spec["aliases"][0]
        p = asset_dir / f"{scene_id}_{key}.tif"
        if spec["band"] == "B08":
            val = nir_val
        elif spec["band"] == "B04":
            val = red_val
        else:
            val = 1500
        _create_mock_cog(p, is_scl=spec["is_scl"], value=val, size=32 if spec["band"] in ("B11", "B12", "SCL") else 64)
        assets[key] = SimpleNamespace(href=str(p))

    return SimpleNamespace(
        id=scene_id,
        datetime=datetime.fromisoformat(dt_str).replace(tzinfo=timezone.utc),
        properties={"eo:cloud_cover": cloud_cover, "platform": "sentinel-2b"},
        geometry={
            "type": "Polygon",
            "coordinates": [[[76.20, 11.65], [76.29, 11.65], [76.29, 11.72], [76.20, 11.72], [76.20, 11.65]]],
        },
        assets=assets,
    )


def test_normalize_aoi_geometry():
    geojson, bounds = normalize_aoi_geometry([76.21, 11.65, 76.28, 11.71])
    assert geojson["type"] == "Polygon"
    assert bounds == (76.21, 11.65, 76.28, 11.71)

    multipoly = {
        "type": "MultiPolygon",
        "coordinates": [[[[76.21, 11.65], [76.28, 11.65], [76.28, 11.71], [76.21, 11.71], [76.21, 11.65]]]],
    }
    mp_geojson, _ = normalize_aoi_geometry(multipoly)
    assert mp_geojson["type"] == "MultiPolygon"

    with pytest.raises(STACFetchError):
        normalize_aoi_geometry([76.28, 11.65, 76.21, 11.71])


def test_stac_discovery_and_aligned_window_extraction(tmp_path):
    t1_item = _make_mock_item("S2B_T1_TEST", "2025-01-15T05:00:00", 5.2, tmp_path, nir_val=4200, red_val=350)
    t2_item = _make_mock_item("S2B_T2_TEST", "2025-12-15T05:00:00", 8.4, tmp_path, nir_val=1900, red_val=1600)

    def fake_search(**kwargs):
        dt_range = kwargs.get("datetime", "")
        items = [t1_item] if "2025-01" in dt_range or "2024-12" in dt_range else [t2_item]
        return SimpleNamespace(items=lambda: items)

    fake_catalog = SimpleNamespace(search=fake_search)

    with patch("geospatial.stac_fetcher.Client.open", return_value=fake_catalog):
        res = discover_t1_t2_scenes([76.21, 11.655, 76.28, 11.715], "2025-01-15", "2025-12-15", max_cloud_cover=20.0)
        assert res["t1_item"].id == "S2B_T1_TEST"
        assert res["t2_item"].id == "S2B_T2_TEST"
        assert len(res["scenes"]) == 2

    out_tif, meta = fetch_aligned_scene_geotiff(
        items=[t1_item],
        aoi_slug=f"test-{tmp_path.name}",
        bounds_wgs84=(76.21, 11.655, 76.28, 11.715),
        utm_epsg=32643,
        target_resolution=50.0,
    )
    assert out_tif.exists()
    assert meta["scene_id"] == "S2B_T1_TEST"
    with rasterio.open(out_tif) as src:
        assert src.count == 7
        assert str(src.crs) == "EPSG:32643"
        scl_band = src.read(7)
        assert np.all(np.rint(scl_band) == 4)


def test_monitoring_endpoints_demo_and_live_failure():
    app = create_app()
    app.config["TESTING"] = True
    with app.test_client() as client:
        ds = client.get("/api/monitoring/data-source").get_json()
        assert ds["mode"] in ("DEMO", "LIVE")

        st = client.get("/api/monitoring/status").get_json()
        assert st["status"] == "READY"
        assert st["total_runs"] >= 1

        sc = client.get("/api/monitoring/scenes?live=false").get_json()
        assert sc["mode"] == "DEMO"
        assert len(sc["scenes"]) == 2

        # Live mode with no scenes found must return 502 error, not fake demo data
        empty_catalog = SimpleNamespace(search=lambda **kw: SimpleNamespace(items=lambda: []))
        with patch("geospatial.stac_fetcher.Client.open", return_value=empty_catalog):
            res = client.post(
                "/api/monitoring/run",
                json={
                    "aoi_id": 1,
                    "t1_date": "2025-01-15",
                    "t2_date": "2025-12-15",
                    "enable_live_stac": True,
                },
            )
            assert res.status_code == 502
            assert "No Sentinel-2 L2A scenes found" in res.get_json()["error"]
