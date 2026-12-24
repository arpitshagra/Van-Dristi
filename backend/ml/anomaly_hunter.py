import numpy as np
from sklearn.ensemble import IsolationForest
from sklearn.neighbors import LocalOutlierFactor
from sklearn.preprocessing import StandardScaler


def _normalize_to_unit(arr: np.ndarray) -> np.ndarray:
    if len(arr) == 0:
        return arr
    min_v = float(np.min(arr))
    max_v = float(np.max(arr))
    if max_v - min_v < 1e-9:
        return np.full_like(arr, 0.5, dtype=float)
    return (arr - min_v) / (max_v - min_v)


def score_anomalies(patches: list[dict]) -> list[dict]:
    """
    Forest Anomaly Hunter:
    Combines Isolation Forest and Local Outlier Factor (LOF) across spectral,
    morphological, spatial, and temporal features with severity weighting
    to rank candidate disturbances by priority.
    """
    if not patches:
        return []

    n = len(patches)
    feature_matrix = np.array(
        [
            [
                abs(p["mean_dndvi"]),
                abs(p["mean_dndmi"]),
                abs(p["mean_dnbr"]),
                p["area_ha"],
                p["compactness"],
                p["elongation"],
                p["local_density"],
                p["nearest_neighbor_m"],
                p["connectivity_index"],
                p.get("persistence_score", 0.85),
            ]
            for p in patches
        ],
        dtype=float,
    )

    if n >= 3:
        scaler = StandardScaler()
        x_scaled = scaler.fit_transform(feature_matrix)

        iso = IsolationForest(
            n_estimators=100,
            contamination=min(0.25, max(0.05, 2.0 / n)),
            random_state=42,
        )
        iso.fit(x_scaled)
        # Higher raw value -> more anomalous
        iso_raw = -iso.decision_function(x_scaled)
        iso_norm = _normalize_to_unit(iso_raw)

        n_neighbors = min(max(2, n - 1), 10)
        lof = LocalOutlierFactor(n_neighbors=n_neighbors, contamination="auto")
        lof.fit_predict(x_scaled)
        lof_raw = -lof.negative_outlier_factor_
        lof_norm = _normalize_to_unit(lof_raw)
    else:
        iso_norm = np.full(n, 0.55, dtype=float)
        lof_norm = np.full(n, 0.55, dtype=float)

    scored = []
    for idx, patch in enumerate(patches):
        # Domain-grounded severity signal (spectral drop + area + spatial clustering/linear corridor)
        spectral_sev = min(
            1.0,
            (abs(patch["mean_dndvi"]) / 0.45) * 0.55
            + (abs(patch["mean_dnbr"]) / 0.40) * 0.45,
        )
        area_sev = min(1.0, np.log1p(patch["area_ha"]) / np.log1p(15.0))
        pattern_bonus = (
            0.12
            if patch["spatial_signature"] in ("Linear", "Clustered")
            else 0.04
        )

        ml_blend = 0.5 * float(iso_norm[idx]) + 0.5 * float(lof_norm[idx])
        composite = 100.0 * np.clip(
            0.42 * spectral_sev + 0.25 * area_sev + 0.33 * ml_blend + pattern_bonus,
            0.05,
            0.99,
        )

        if composite >= 78.0:
            priority = "CRITICAL"
        elif composite >= 62.0:
            priority = "HIGH"
        elif composite >= 44.0:
            priority = "MEDIUM"
        else:
            priority = "LOW"

        scored.append(
            {
                **patch,
                "persistence_score": patch.get("persistence_score", 0.86),
                "isolation_forest_score": float(iso_norm[idx]),
                "lof_score": float(lof_norm[idx]),
                "anomaly_score": float(round(composite, 1)),
                "priority_level": priority,
            }
        )

    scored.sort(key=lambda x: x["anomaly_score"], reverse=True)
    return scored
