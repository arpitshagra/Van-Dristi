import json


def build_alert_payload(
    alert_code: str,
    run_id: int,
    polygon_id: int,
    aoi_id: int,
    patch: dict,
    t1_date: str,
    t2_date: str,
    data_source: str,
    evidence_files: dict,
) -> dict:
    """
    Smart Alert Engine:
    Construct a structured candidate disturbance alert record requiring
    human analyst verification.
    """
    evidence = {
        "t1_rgb": evidence_files.get("t1_rgb"),
        "t2_rgb": evidence_files.get("t2_rgb"),
        "ndvi_diff": evidence_files.get("ndvi_diff"),
        "change_mask": evidence_files.get("change_mask"),
        "mean_ndvi_t1": round(patch["mean_ndvi_t1"], 4),
        "mean_ndvi_t2": round(patch["mean_ndvi_t2"], 4),
        "mean_dndvi": round(patch["mean_dndvi"], 4),
        "mean_dndmi": round(patch["mean_dndmi"], 4),
        "mean_dnbr": round(patch["mean_dnbr"], 4),
    }

    return {
        "alert_code": alert_code,
        "run_id": run_id,
        "polygon_id": polygon_id,
        "aoi_id": aoi_id,
        "latitude": patch["centroid_lat"],
        "longitude": patch["centroid_lon"],
        "t1_date": t1_date,
        "t2_date": t2_date,
        "estimated_area_ha": patch["area_ha"],
        "anomaly_score": patch["anomaly_score"],
        "priority_level": patch["priority_level"],
        "spatial_signature": patch["spatial_signature"],
        "dbscan_cluster_id": patch["dbscan_cluster_id"],
        "data_source": data_source,
        "verification_status": "CANDIDATE_PENDING_REVIEW",
        "evidence_json": json.dumps(evidence),
    }
