import json
from datetime import datetime, timezone

from config import Config
from models import AOI, MonitoringRun, DisturbancePolygon, Alert
from geospatial.sentinel_pipeline import run_change_detection_pipeline
from geospatial.stac_fetcher import normalize_aoi_geometry, estimate_utm_epsg
from ml.forest_dna import extract_forest_dna
from ml.anomaly_hunter import score_anomalies
from ml.alert_engine import build_alert_payload

# Metadata for curated Indian forest monitoring AOIs
AOI_CATALOG = [
    {
        "slug": "wayanad-corridor",
        "name": "Wayanad–Nilgiri Wildlife Corridor",
        "region": "Western Ghats",
        "state": "Kerala / Karnataka",
        "forest_type": "Tropical Moist Deciduous & Evergreen",
        "area_ha": 4820.0,
        "center_lat": 11.685,
        "center_lon": 76.245,
        "bounds_wgs84": (76.210, 11.655, 76.280, 11.715),
        "utm_epsg": 32643,
    },
    {
        "slug": "simlipal-core",
        "name": "Simlipal Biosphere Buffer",
        "region": "Eastern Highlands",
        "state": "Odisha",
        "forest_type": "Northern Tropical Semi-Evergreen",
        "area_ha": 5140.0,
        "center_lat": 21.845,
        "center_lon": 86.345,
        "bounds_wgs84": (86.310, 21.815, 86.380, 21.875),
        "utm_epsg": 32645,
    },
    {
        "slug": "kaziranga-karbi",
        "name": "Kaziranga–Karbi Anglong Link",
        "region": "Brahmaputra Valley",
        "state": "Assam",
        "forest_type": "Alluvial Floodplain & Sub-Himalayan",
        "area_ha": 4490.0,
        "center_lat": 26.575,
        "center_lon": 93.345,
        "bounds_wgs84": (93.310, 26.545, 93.380, 26.605),
        "utm_epsg": 32646,
    },
    {
        "slug": "satpura-buffer",
        "name": "Satpura–Melghat Forest Range",
        "region": "Central Indian Highlands",
        "state": "Madhya Pradesh",
        "forest_type": "Dry Teak & Mixed Deciduous",
        "area_ha": 4960.0,
        "center_lat": 22.465,
        "center_lon": 78.145,
        "bounds_wgs84": (78.110, 22.435, 78.180, 22.495),
        "utm_epsg": 32643,
    },
]

AOI_META_BY_SLUG = {item["slug"]: item for item in AOI_CATALOG}


def _bounds_to_geojson(bounds: tuple[float, float, float, float]) -> dict:
    minx, miny, maxx, maxy = bounds
    return {
        "type": "Polygon",
        "coordinates": [
            [[minx, miny], [maxx, miny], [maxx, maxy], [minx, maxy], [minx, miny]]
        ],
    }


def execute_monitoring_run(
    db,
    aoi: AOI,
    t1_date: str,
    t2_date: str,
    dndvi_threshold: float = Config.DEFAULT_DNDVI_THRESHOLD,
    dndmi_threshold: float = Config.DEFAULT_DNDMI_THRESHOLD,
    dnbr_threshold: float = Config.DEFAULT_DNBR_THRESHOLD,
    min_patch_area_ha: float = Config.DEFAULT_MIN_PATCH_AREA_HA,
    apply_cloud_mask: bool = Config.DEFAULT_CLOUD_MASK,
    enable_live_stac: bool | None = None,
    max_cloud_cover: float = Config.MAX_CLOUD_COVER,
) -> MonitoringRun:
    """
    Run end-to-end Sentinel-2 change detection -> Forest DNA -> Anomaly Hunter
    -> Smart Alert Engine and persist results in the database.
    """
    aoi_geojson = json.loads(aoi.boundary_geojson) if aoi.boundary_geojson else None
    meta = AOI_META_BY_SLUG.get(aoi.slug)
    if meta:
        bounds_wgs84 = meta["bounds_wgs84"]
        utm_epsg = meta["utm_epsg"]
    else:
        _, bounds_wgs84 = normalize_aoi_geometry(aoi_geojson)
        utm_epsg = estimate_utm_epsg(aoi.center_lon, aoi.center_lat)

    run_tag = f"{aoi.slug}_{t1_date}_{t2_date}_{int(datetime.now(timezone.utc).timestamp())}"

    pipeline_res = run_change_detection_pipeline(
        aoi_slug=aoi.slug,
        bounds_wgs84=bounds_wgs84,
        utm_epsg=utm_epsg,
        t1_date=t1_date,
        t2_date=t2_date,
        dndvi_threshold=dndvi_threshold,
        dndmi_threshold=dndmi_threshold,
        dnbr_threshold=dnbr_threshold,
        min_patch_area_ha=min_patch_area_ha,
        apply_cloud_mask=apply_cloud_mask,
        run_tag=run_tag,
        enable_live_stac=enable_live_stac,
        aoi_geojson=aoi_geojson,
        max_cloud_cover=max_cloud_cover,
    )

    dna_patches = extract_forest_dna(pipeline_res["patches"])
    scored_patches = score_anomalies(dna_patches)

    total_area_ha = sum(p["area_ha"] for p in scored_patches)
    high_priority_count = sum(
        1 for p in scored_patches if p["priority_level"] in ("CRITICAL", "HIGH")
    )

    ev = pipeline_res["evidence_files"]
    run = MonitoringRun(
        aoi_id=aoi.id,
        t1_date=pipeline_res["t1_date"],
        t2_date=pipeline_res["t2_date"],
        t1_scene_id=pipeline_res.get("t1_scene_id"),
        t2_scene_id=pipeline_res.get("t2_scene_id"),
        data_source=pipeline_res["data_source"],
        cloud_cover_t1=pipeline_res["cloud_cover_t1"],
        cloud_cover_t2=pipeline_res["cloud_cover_t2"],
        cloud_mask_applied=apply_cloud_mask,
        dndvi_threshold=dndvi_threshold,
        dndmi_threshold=dndmi_threshold,
        dnbr_threshold=dnbr_threshold,
        min_patch_area_ha=min_patch_area_ha,
        status="COMPLETED",
        total_patches=len(scored_patches),
        total_area_ha=total_area_ha,
        high_priority_count=high_priority_count,
        mean_ndvi_t1=pipeline_res["mean_ndvi_t1"],
        mean_ndvi_t2=pipeline_res["mean_ndvi_t2"],
        mean_dndvi=pipeline_res["mean_dndvi"],
        evidence_t1_url=ev["t1_rgb"],
        evidence_t2_url=ev["t2_rgb"],
        evidence_ndvi_diff_url=ev["ndvi_diff"],
        evidence_mask_url=ev["change_mask"],
        bounds_json=json.dumps(ev["bounds"]),
    )
    db.add(run)
    db.flush()

    existing_alert_count = db.query(Alert).count()

    for idx, p in enumerate(scored_patches, start=1):
        poly = DisturbancePolygon(
            run_id=run.id,
            aoi_id=aoi.id,
            patch_code=f"{aoi.slug[:3].upper()}-R{run.id}-P{idx:03d}",
            geometry_geojson=json.dumps(p["geojson"]),
            centroid_lat=p["centroid_lat"],
            centroid_lon=p["centroid_lon"],
            area_ha=p["area_ha"],
            perimeter_m=p["perimeter_m"],
            compactness=p["compactness"],
            fractal_dimension=p["fractal_dimension"],
            elongation=p["elongation"],
            local_density=p["local_density"],
            nearest_neighbor_m=p["nearest_neighbor_m"],
            connectivity_index=p["connectivity_index"],
            dbscan_cluster_id=p["dbscan_cluster_id"],
            spatial_signature=p["spatial_signature"],
            mean_ndvi_t1=p["mean_ndvi_t1"],
            mean_ndvi_t2=p["mean_ndvi_t2"],
            mean_dndvi=p["mean_dndvi"],
            mean_dndmi=p["mean_dndmi"],
            mean_dnbr=p["mean_dnbr"],
            persistence_score=p["persistence_score"],
            isolation_forest_score=p["isolation_forest_score"],
            lof_score=p["lof_score"],
            anomaly_score=p["anomaly_score"],
            priority_level=p["priority_level"],
        )
        db.add(poly)
        db.flush()

        alert_num = existing_alert_count + idx
        alert_code = f"VD-2026-{alert_num:04d}"
        alert_payload = build_alert_payload(
            alert_code=alert_code,
            run_id=run.id,
            polygon_id=poly.id,
            aoi_id=aoi.id,
            patch=p,
            t1_date=t1_date,
            t2_date=t2_date,
            data_source=pipeline_res["data_source"],
            evidence_files=ev,
        )
        alert = Alert(**alert_payload)
        db.add(alert)

    db.commit()
    db.refresh(run)
    return run


def seed_initial_data(db):
    """Seed AOIs and initial multi-period monitoring runs if database is empty."""
    if db.query(AOI).count() > 0:
        return

    aois = {}
    for item in AOI_CATALOG:
        aoi = AOI(
            slug=item["slug"],
            name=item["name"],
            region=item["region"],
            state=item["state"],
            forest_type=item["forest_type"],
            area_ha=item["area_ha"],
            center_lat=item["center_lat"],
            center_lon=item["center_lon"],
            boundary_geojson=json.dumps(_bounds_to_geojson(item["bounds_wgs84"])),
        )
        db.add(aoi)
        db.flush()
        aois[item["slug"]] = aoi
    db.commit()

    # Seed historical & current runs for Wayanad and Simlipal in DEMO mode for fast startup
    run1_hist = execute_monitoring_run(
        db, aois["wayanad-corridor"], "2026-01-15", "2026-06-15", dndvi_threshold=-0.20, enable_live_stac=False
    )
    run1_curr = execute_monitoring_run(
        db, aois["wayanad-corridor"], "2026-06-15", "2026-12-10", dndvi_threshold=-0.18, enable_live_stac=False
    )
    execute_monitoring_run(
        db, aois["simlipal-core"], "2026-05-10", "2026-12-05", dndvi_threshold=-0.18, enable_live_stac=False
    )

    # Mark a couple of historical alerts as verified/reviewed for realistic demo state
    hist_alerts = db.query(Alert).filter(Alert.run_id == run1_hist.id).all()
    if len(hist_alerts) >= 2:
        hist_alerts[0].verification_status = "FIELD_VERIFIED_DEFORESTATION"
        hist_alerts[0].verified_by = "Range Officer K. Nair"
        hist_alerts[0].analyst_notes = "Confirmed illegal timber clearing along corridor edge."
        hist_alerts[0].verified_at = datetime.now(timezone.utc)

        hist_alerts[1].verification_status = "FALSE_POSITIVE_SEASONAL"
        hist_alerts[1].verified_by = "GIS Analyst R. Verma"
        hist_alerts[1].analyst_notes = "Dry-season deciduous leaf-shedding confirmed via ground check."
        hist_alerts[1].verified_at = datetime.now(timezone.utc)

    curr_alerts = db.query(Alert).filter(Alert.run_id == run1_curr.id).all()
    if curr_alerts:
        curr_alerts[0].verification_status = "UNDER_INVESTIGATION"
        curr_alerts[0].verified_by = "VanDrishti Triage"
        curr_alerts[0].analyst_notes = "Dispatched beat guard for ground-truth verification."
    db.commit()
