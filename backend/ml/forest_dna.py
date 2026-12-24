import math
import numpy as np
from scipy.spatial.distance import cdist
from sklearn.cluster import DBSCAN

from config import Config


def _compute_elongation(geom_utm) -> float:
    """Compute aspect ratio of minimum rotated rectangle."""
    rect = geom_utm.minimum_rotated_rectangle
    coords = list(rect.exterior.coords)
    if len(coords) < 4:
        return 1.0
    edges = [
        math.hypot(coords[i + 1][0] - coords[i][0], coords[i + 1][1] - coords[i][1])
        for i in range(4)
    ]
    edges = [e for e in edges if e > 0]
    if not edges:
        return 1.0
    return float(max(edges) / max(min(edges), 1e-3))


def extract_forest_dna(
    patches: list[dict],
    eps_meters: float = Config.DBSCAN_EPS_METERS,
    min_samples: int = Config.DBSCAN_MIN_SAMPLES,
) -> list[dict]:
    """
    Compute Forest DNA morphological, spatial, and DBSCAN cluster features
    for each georeferenced disturbance polygon in projected UTM coordinates.
    """
    if not patches:
        return []

    centroids = np.array(
        [[p["geometry_utm"].centroid.x, p["geometry_utm"].centroid.y] for p in patches]
    )

    if len(patches) > 1:
        dist_matrix = cdist(centroids, centroids, metric="euclidean")
        dbscan = DBSCAN(eps=eps_meters, min_samples=min_samples)
        cluster_labels = dbscan.fit_predict(centroids)
    else:
        dist_matrix = np.array([[0.0]])
        cluster_labels = np.array([-1])

    enriched = []
    for idx, patch in enumerate(patches):
        geom = patch["geometry_utm"]
        area_m2 = max(float(geom.area), 1.0)
        area_ha = area_m2 / 10000.0
        perimeter_m = max(float(geom.length), 1.0)

        compactness = float(
            np.clip((4.0 * math.pi * area_m2) / (perimeter_m ** 2), 0.0, 1.0)
        )
        denom = math.log(max(area_m2, 10.0))
        fractal_dim = float(
            np.clip(2.0 * math.log(max(perimeter_m / 4.0, 1.1)) / denom, 1.0, 2.0)
        )
        elongation = _compute_elongation(geom)

        if len(patches) > 1:
            dists = dist_matrix[idx]
            other_dists = np.delete(dists, idx)
            nearest_neighbor_m = float(np.min(other_dists))
            local_density = float(np.sum(other_dists <= 1000.0))
            connectivity_index = float(np.sum(np.exp(-other_dists / 500.0)))
        else:
            nearest_neighbor_m = 2500.0
            local_density = 0.0
            connectivity_index = 0.0

        cluster_id = int(cluster_labels[idx])

        # Classify spatial disturbance signature
        if elongation >= 3.0 and compactness < 0.42:
            signature = "Linear"
        elif cluster_id >= 0 and local_density >= 2:
            signature = "Clustered"
        elif compactness < 0.52 or cluster_id >= 0:
            signature = "Fragmented"
        else:
            signature = "Dispersed"

        enriched.append(
            {
                **patch,
                "area_ha": area_ha,
                "perimeter_m": perimeter_m,
                "compactness": compactness,
                "fractal_dimension": fractal_dim,
                "elongation": elongation,
                "local_density": local_density,
                "nearest_neighbor_m": nearest_neighbor_m,
                "connectivity_index": connectivity_index,
                "dbscan_cluster_id": cluster_id,
                "spatial_signature": signature,
            }
        )

    return enriched
