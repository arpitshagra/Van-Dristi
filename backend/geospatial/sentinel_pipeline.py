import math
from pathlib import Path
import numpy as np
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import reproject, Resampling
from rasterio.features import shapes, geometry_mask
import geopandas as gpd
from shapely.geometry import shape, mapping
from scipy.ndimage import binary_opening, binary_closing, gaussian_filter
from PIL import Image

from config import Config, RASTER_DIR, EVIDENCE_DIR
from geospatial.stac_fetcher import (
    discover_t1_t2_scenes,
    fetch_aligned_scene_geotiff,
    normalize_aoi_geometry,
    STACFetchError,
)

# Sentinel-2 L2A SCL classes to mask:
# 0: No Data, 1: Saturated/Defective, 3: Cloud Shadows,
# 8: Cloud Medium Prob, 9: Cloud High Prob, 10: Thin Cirrus
SCL_INVALID_CLASSES = {0, 1, 3, 8, 9, 10}


def _seed_from_key(key: str) -> int:
    return sum((i + 1) * ord(c) for i, c in enumerate(key)) % (2**31 - 1)


def generate_sample_sentinel2_pair(
    aoi_slug: str,
    bounds_wgs84: tuple[float, float, float, float],
    utm_epsg: int,
    t1_date: str,
    t2_date: str,
    width: int = 240,
    height: int = 240,
) -> tuple[Path, Path]:
    """
    Generate a pair of physically-grounded Sentinel-2 L2A sample GeoTIFFs
    (7 bands: B02, B03, B04, B08, B11, B12, SCL) for demonstration when
    live Copernicus/STAC imagery is not connected.
    """
    t1_path = RASTER_DIR / f"{aoi_slug}_{t1_date}_S2L2A_SAMPLE.tif"
    t2_path = RASTER_DIR / f"{aoi_slug}_{t2_date}_S2L2A_SAMPLE.tif"
    if t1_path.exists() and t2_path.exists():
        return t1_path, t2_path

    rng = np.random.default_rng(_seed_from_key(f"{aoi_slug}_{t1_date}_{t2_date}"))

    # Convert WGS84 bounds to UTM for metric-accurate GeoTIFF
    gdf_bounds = gpd.GeoDataFrame(
        geometry=[
            shape(
                {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [bounds_wgs84[0], bounds_wgs84[1]],
                            [bounds_wgs84[2], bounds_wgs84[1]],
                            [bounds_wgs84[2], bounds_wgs84[3]],
                            [bounds_wgs84[0], bounds_wgs84[3]],
                            [bounds_wgs84[0], bounds_wgs84[1]],
                        ]
                    ],
                }
            )
        ],
        crs="EPSG:4326",
    ).to_crs(epsg=utm_epsg)
    minx, miny, maxx, maxy = gdf_bounds.total_bounds
    transform = from_bounds(minx, miny, maxx, maxy, width, height)

    # Base forest canopy spatial texture
    y_grid, x_grid = np.mgrid[0:height, 0:width]
    base_noise = gaussian_filter(rng.normal(0.0, 1.0, (height, width)), sigma=6.0)
    canopy_density = np.clip(0.68 + 0.14 * (base_noise / (np.std(base_noise) + 1e-6)), 0.35, 0.92)

    # Add a natural river / water channel (low NDVI in both T1 and T2)
    river_y = (0.72 * height + 14 * np.sin(x_grid / 28.0)).astype(float)
    river_mask = np.abs(y_grid - river_y) < 3.5

    # Construct T1 bands (healthy forest)
    def build_bands(density, disturbance_mask, cloud_center):
        b02 = 0.025 + 0.02 * (1.0 - density) + rng.normal(0, 0.003, (height, width))
        b03 = 0.045 + 0.02 * (1.0 - density) + rng.normal(0, 0.004, (height, width))
        b04 = 0.032 + 0.03 * (1.0 - density) + rng.normal(0, 0.004, (height, width))
        b08 = 0.380 + 0.10 * density + rng.normal(0, 0.012, (height, width))
        b11 = 0.145 + 0.04 * (1.0 - density) + rng.normal(0, 0.008, (height, width))
        b12 = 0.075 + 0.03 * (1.0 - density) + rng.normal(0, 0.006, (height, width))

        # Apply river reflectance
        b02[river_mask] = 0.055
        b03[river_mask] = 0.065
        b04[river_mask] = 0.048
        b08[river_mask] = 0.042
        b11[river_mask] = 0.025
        b12[river_mask] = 0.018

        # Apply disturbance (cleared soil / dry slash / road)
        if disturbance_mask is not None:
            d = disturbance_mask
            b02[d] = 0.085 + rng.normal(0, 0.008, d.sum())
            b03[d] = 0.115 + rng.normal(0, 0.010, d.sum())
            b04[d] = 0.155 + rng.normal(0, 0.012, d.sum())
            b08[d] = 0.195 + rng.normal(0, 0.015, d.sum())
            b11[d] = 0.285 + rng.normal(0, 0.015, d.sum())
            b12[d] = 0.215 + rng.normal(0, 0.012, d.sum())

        # Scene Classification Layer (4 = Vegetation, 6 = Water, 9 = Cloud, 3 = Shadow)
        scl = np.full((height, width), 4, dtype=np.float32)
        scl[river_mask] = 6
        if disturbance_mask is not None:
            scl[disturbance_mask] = 5  # Bare soil / non-vegetated

        # Add a realistic small cloud + shadow pair to test SCL masking
        cy, cx = cloud_center
        cloud = ((y_grid - cy) ** 2 + (x_grid - cx) ** 2) < 9 ** 2
        shadow = ((y_grid - (cy + 10)) ** 2 + (x_grid - (cx + 10)) ** 2) < 7 ** 2
        scl[cloud] = 9
        scl[shadow] = 3
        b02[cloud] = 0.72
        b03[cloud] = 0.74
        b04[cloud] = 0.75
        b08[cloud] = 0.78
        b02[shadow] *= 0.35
        b03[shadow] *= 0.35
        b04[shadow] *= 0.35
        b08[shadow] *= 0.30

        stack = np.stack(
            [
                np.clip(b02, 0.001, 1.0),
                np.clip(b03, 0.001, 1.0),
                np.clip(b04, 0.001, 1.0),
                np.clip(b08, 0.001, 1.0),
                np.clip(b11, 0.001, 1.0),
                np.clip(b12, 0.001, 1.0),
                scl,
            ],
            axis=0,
        ).astype(np.float32)
        return stack

    # Build T2 disturbance masks (Clustered, Linear road, Fragmented, Dispersed)
    disturb = np.zeros((height, width), dtype=bool)

    # 1. Clustered logging / encroachment zone (top-left/center)
    for dy, dx, ry, rx in [
        (58, 72, 11, 13),
        (74, 88, 9, 10),
        (52, 95, 7, 9),
        (82, 65, 6, 8),
    ]:
        patch = (((y_grid - dy) / ry) ** 2 + ((x_grid - dx) / rx) ** 2) < 1.0
        disturb |= patch

    # 2. Linear corridor (illegal road / transmission cut)
    for t in np.linspace(0, 1, 160):
        ly = int(115 + 32 * t + 3 * np.sin(t * 6))
        lx = int(115 + 75 * t)
        if 0 <= ly < height and 0 <= lx < width:
            disturb[max(0, ly - 2) : min(height, ly + 3), max(0, lx - 2) : min(width, lx + 3)] = True

    # 3. Fragmented edge patches
    for dy, dx, r in [(42, 165, 6), (55, 178, 5), (48, 190, 4), (66, 168, 5)]:
        disturb |= ((y_grid - dy) ** 2 + (x_grid - dx) ** 2) < r ** 2

    # 4. Dispersed isolated clearings
    for dy, dx, r in [(142, 48, 5), (195, 145, 6), (32, 128, 4)]:
        disturb |= ((y_grid - dy) ** 2 + (x_grid - dx) ** 2) < r ** 2

    # Exclude river from disturbance
    disturb &= ~river_mask

    # Slight seasonal variation in T2 canopy
    seasonal_shift = 0.02 * np.sin(_seed_from_key(t2_date))
    t1_stack = build_bands(canopy_density, None, (28, 34))
    t2_stack = build_bands(np.clip(canopy_density - seasonal_shift, 0.3, 0.95), disturb, (205, 205))

    profile = {
        "driver": "GTiff",
        "height": height,
        "width": width,
        "count": 7,
        "dtype": "float32",
        "crs": f"EPSG:{utm_epsg}",
        "transform": transform,
        "compress": "lzw",
    }
    with rasterio.open(t1_path, "w", **profile) as dst:
        dst.write(t1_stack)
    with rasterio.open(t2_path, "w", **profile) as dst:
        dst.write(t2_stack)

    return t1_path, t2_path


def _align_raster_to_reference(src_path: Path, ref_profile: dict) -> np.ndarray:
    """Reproject and align all bands of src_path onto ref_profile's grid."""
    with rasterio.open(src_path) as src:
        if (
            src.crs == ref_profile["crs"]
            and src.transform == ref_profile["transform"]
            and src.width == ref_profile["width"]
            and src.height == ref_profile["height"]
        ):
            return src.read()

        aligned = np.zeros(
            (src.count, ref_profile["height"], ref_profile["width"]), dtype=np.float32
        )
        for band_idx in range(1, src.count + 1):
            reproject(
                source=rasterio.band(src, band_idx),
                destination=aligned[band_idx - 1],
                src_transform=src.transform,
                src_crs=src.crs,
                dst_transform=ref_profile["transform"],
                dst_crs=ref_profile["crs"],
                resampling=Resampling.bilinear
                if band_idx < src.count
                else Resampling.nearest,
            )
        return aligned


def _compute_indices(bands: np.ndarray) -> dict[str, np.ndarray]:
    """Compute NDVI, NDMI, NBR from Sentinel-2 L2A bands [B02,B03,B04,B08,B11,B12,SCL]."""
    b04 = bands[2]
    b08 = bands[3]
    b11 = bands[4]
    b12 = bands[5]

    ndvi = (b08 - b04) / (b08 + b04 + 1e-6)
    ndmi = (b08 - b11) / (b08 + b11 + 1e-6)
    nbr = (b08 - b12) / (b08 + b12 + 1e-6)
    return {"ndvi": ndvi, "ndmi": ndmi, "nbr": nbr}


def _save_rgb_png(bands: np.ndarray, out_path: Path) -> None:
    """Render true-color RGB PNG from B04, B03, B02."""
    rgb = np.stack([bands[2], bands[1], bands[0]], axis=-1)
    rgb = np.clip((rgb / 0.25) * 255.0, 0, 255).astype(np.uint8)
    Image.fromarray(rgb, mode="RGB").save(out_path)


def _save_ndvi_diff_png(dndvi: np.ndarray, valid_mask: np.ndarray, out_path: Path) -> None:
    """Render RGBA heatmap for dNDVI (red = severe loss, amber = moderate, transparent = stable)."""
    h, w = dndvi.shape
    rgba = np.zeros((h, w, 4), dtype=np.uint8)

    loss = np.clip(-dndvi, 0.0, 0.6) / 0.6
    active = valid_mask & (dndvi < -0.06)

    rgba[active, 0] = np.clip(180 + 75 * loss[active], 0, 255).astype(np.uint8)
    rgba[active, 1] = np.clip(160 * (1.0 - loss[active]), 0, 255).astype(np.uint8)
    rgba[active, 2] = 40
    rgba[active, 3] = np.clip(70 + 170 * loss[active], 0, 240).astype(np.uint8)
    Image.fromarray(rgba, mode="RGBA").save(out_path)


def _save_change_mask_png(mask: np.ndarray, out_path: Path) -> None:
    """Render binary vegetation-change mask as crisp emerald/crimson RGBA overlay."""
    h, w = mask.shape
    rgba = np.zeros((h, w, 4), dtype=np.uint8)
    rgba[mask] = [239, 68, 68, 210]  # Red-500 highlight for candidate disturbance
    Image.fromarray(rgba, mode="RGBA").save(out_path)


def run_change_detection_pipeline(
    aoi_slug: str,
    bounds_wgs84: tuple[float, float, float, float],
    utm_epsg: int,
    t1_date: str,
    t2_date: str,
    dndvi_threshold: float = -0.18,
    dndmi_threshold: float = -0.12,
    dnbr_threshold: float = -0.15,
    min_patch_area_ha: float = 0.25,
    apply_cloud_mask: bool = True,
    run_tag: str = "run",
    enable_live_stac: bool | None = None,
    aoi_geojson: dict | None = None,
    max_cloud_cover: float = Config.MAX_CLOUD_COVER,
) -> dict:
    """
    Execute the full Sentinel-2 L2A change detection pipeline in LIVE or DEMO mode:
    1. Load/align T1 & T2 multi-band GeoTIFFs (from Element84 STAC COGs or sample GeoTIFFs)
    2. Apply SCL cloud & shadow mask
    3. Compute NDVI, NDMI, NBR and temporal differences
    4. Generate configurable vegetation-change mask & morphological cleanup
    5. Vectorize disturbance polygons in projected metric CRS & compute zonal stats
    6. Render evidence PNG overlays
    """
    use_live = Config.ENABLE_LIVE_STAC if enable_live_stac is None else enable_live_stac
    t1_scene_id = None
    t2_scene_id = None
    actual_t1_date = t1_date
    actual_t2_date = t2_date

    if use_live:
        aoi_input = aoi_geojson if aoi_geojson is not None else list(bounds_wgs84)
        _, norm_bounds = normalize_aoi_geometry(aoi_input)
        discovery = discover_t1_t2_scenes(
            aoi_input=aoi_input,
            t1_date=t1_date,
            t2_date=t2_date,
            max_cloud_cover=max_cloud_cover,
        )
        if not discovery["t1_items"]:
            raise STACFetchError(
                f"No Sentinel-2 L2A scenes found for T1 ({t1_date} ± {Config.STAC_DATE_WINDOW_DAYS}d) "
                f"with cloud cover <= {max_cloud_cover}%."
            )
        if not discovery["t2_items"]:
            raise STACFetchError(
                f"No Sentinel-2 L2A scenes found for T2 ({t2_date} ± {Config.STAC_DATE_WINDOW_DAYS}d) "
                f"with cloud cover <= {max_cloud_cover}%."
            )

        t1_path, t1_meta = fetch_aligned_scene_geotiff(
            items=discovery["t1_items"],
            aoi_slug=aoi_slug,
            bounds_wgs84=norm_bounds,
            utm_epsg=utm_epsg,
        )
        t2_path, t2_meta = fetch_aligned_scene_geotiff(
            items=discovery["t2_items"],
            aoi_slug=aoi_slug,
            bounds_wgs84=norm_bounds,
            utm_epsg=utm_epsg,
        )
        t1_scene_id = t1_meta["scene_id"]
        t2_scene_id = t2_meta["scene_id"]
        actual_t1_date = t1_meta["acquisition_date"]
        actual_t2_date = t2_meta["acquisition_date"]
        data_source = "LIVE_SENTINEL2_L2A"
    else:
        t1_path, t2_path = generate_sample_sentinel2_pair(
            aoi_slug=aoi_slug,
            bounds_wgs84=bounds_wgs84,
            utm_epsg=utm_epsg,
            t1_date=t1_date,
            t2_date=t2_date,
        )
        t1_scene_id = f"SAMPLE_{aoi_slug.upper()}_{t1_date}"
        t2_scene_id = f"SAMPLE_{aoi_slug.upper()}_{t2_date}"
        data_source = "SAMPLE_SENTINEL2_L2A"

    with rasterio.open(t1_path) as src1:
        t1_bands = src1.read()
        ref_profile = src1.profile.copy()

    t2_bands = _align_raster_to_reference(t2_path, ref_profile)

    scl_t1 = np.rint(t1_bands[6]).astype(np.int32)
    scl_t2 = np.rint(t2_bands[6]).astype(np.int32)

    cloud_t1_pct = float(np.mean(np.isin(scl_t1, list(SCL_INVALID_CLASSES))) * 100.0)
    cloud_t2_pct = float(np.mean(np.isin(scl_t2, list(SCL_INVALID_CLASSES))) * 100.0)

    if apply_cloud_mask:
        valid_mask = (~np.isin(scl_t1, list(SCL_INVALID_CLASSES))) & (
            ~np.isin(scl_t2, list(SCL_INVALID_CLASSES))
        )
    else:
        valid_mask = np.ones(scl_t1.shape, dtype=bool)

    idx_t1 = _compute_indices(t1_bands)
    idx_t2 = _compute_indices(t2_bands)

    dndvi = idx_t2["ndvi"] - idx_t1["ndvi"]
    dndmi = idx_t2["ndmi"] - idx_t1["ndmi"]
    dnbr = idx_t2["nbr"] - idx_t1["nbr"]

    # Forest baseline: only flag areas that were vegetated at T1 (NDVI_t1 > 0.42)
    raw_change = (
        valid_mask
        & (idx_t1["ndvi"] > 0.42)
        & (dndvi <= dndvi_threshold)
        & (dndmi <= dndmi_threshold)
        & (dnbr <= dnbr_threshold)
    )

    # Morphological cleanup to remove isolated single-pixel noise
    cleaned_mask = binary_opening(raw_change, structure=np.ones((2, 2)))
    cleaned_mask = binary_closing(cleaned_mask, structure=np.ones((2, 2)))

    # Save visual evidence overlays
    t1_png = EVIDENCE_DIR / f"{run_tag}_t1_rgb.png"
    t2_png = EVIDENCE_DIR / f"{run_tag}_t2_rgb.png"
    ndvi_diff_png = EVIDENCE_DIR / f"{run_tag}_ndvi_diff.png"
    mask_png = EVIDENCE_DIR / f"{run_tag}_change_mask.png"

    _save_rgb_png(t1_bands, t1_png)
    _save_rgb_png(t2_bands, t2_png)
    _save_ndvi_diff_png(dndvi, valid_mask, ndvi_diff_png)
    _save_change_mask_png(cleaned_mask, mask_png)

    # Vectorize disturbance mask into polygons in projected UTM CRS
    mask_uint8 = cleaned_mask.astype(np.uint8)
    geoms = []
    for geom_dict, val in shapes(mask_uint8, mask=cleaned_mask, transform=ref_profile["transform"]):
        if val == 1:
            geom = shape(geom_dict)
            if not geom.is_valid:
                geom = geom.buffer(0)
            area_ha = geom.area / 10000.0
            if area_ha >= min_patch_area_ha:
                geoms.append(geom)

    if geoms:
        gdf_utm = gpd.GeoDataFrame({"geometry": geoms}, crs=ref_profile["crs"])
        gdf_wgs84 = gdf_utm.to_crs(epsg=4326)
    else:
        gdf_utm = gpd.GeoDataFrame({"geometry": []}, crs=ref_profile["crs"])
        gdf_wgs84 = gpd.GeoDataFrame({"geometry": []}, crs="EPSG:4326")

    # Compute zonal spectral statistics for each polygon
    patches = []
    for i, row_utm in gdf_utm.iterrows():
        geom_utm = row_utm.geometry
        geom_wgs84 = gdf_wgs84.loc[i, "geometry"]
        poly_mask = ~geometry_mask(
            [geom_utm],
            out_shape=cleaned_mask.shape,
            transform=ref_profile["transform"],
            all_touched=True,
        )
        if not np.any(poly_mask):
            continue

        centroid_wgs = geom_wgs84.centroid
        patches.append(
            {
                "index": len(patches),
                "geometry_utm": geom_utm,
                "geometry_wgs84": geom_wgs84,
                "geojson": mapping(geom_wgs84),
                "centroid_lat": float(centroid_wgs.y),
                "centroid_lon": float(centroid_wgs.x),
                "mean_ndvi_t1": float(np.mean(idx_t1["ndvi"][poly_mask])),
                "mean_ndvi_t2": float(np.mean(idx_t2["ndvi"][poly_mask])),
                "mean_dndvi": float(np.mean(dndvi[poly_mask])),
                "mean_dndmi": float(np.mean(dndmi[poly_mask])),
                "mean_dnbr": float(np.mean(dnbr[poly_mask])),
            }
        )

    # Compute WGS84 bounds for Leaflet ImageOverlay [[south, west], [north, east]]
    raster_box_utm = gpd.GeoDataFrame(
        geometry=[
            shape(
                {
                    "type": "Polygon",
                    "coordinates": [
                        [
                            [
                                ref_profile["transform"][2],
                                ref_profile["transform"][5]
                                + ref_profile["height"] * ref_profile["transform"][4],
                            ],
                            [
                                ref_profile["transform"][2]
                                + ref_profile["width"] * ref_profile["transform"][0],
                                ref_profile["transform"][5]
                                + ref_profile["height"] * ref_profile["transform"][4],
                            ],
                            [
                                ref_profile["transform"][2]
                                + ref_profile["width"] * ref_profile["transform"][0],
                                ref_profile["transform"][5],
                            ],
                            [
                                ref_profile["transform"][2],
                                ref_profile["transform"][5],
                            ],
                            [
                                ref_profile["transform"][2],
                                ref_profile["transform"][5]
                                + ref_profile["height"] * ref_profile["transform"][4],
                            ],
                        ]
                    ],
                }
            )
        ],
        crs=ref_profile["crs"],
    ).to_crs(epsg=4326)
    minx, miny, maxx, maxy = raster_box_utm.total_bounds
    leaflet_bounds = [[float(miny), float(minx)], [float(maxy), float(maxx)]]

    return {
        "data_source": data_source,
        "t1_date": actual_t1_date,
        "t2_date": actual_t2_date,
        "t1_scene_id": t1_scene_id,
        "t2_scene_id": t2_scene_id,
        "cloud_cover_t1": round(cloud_t1_pct, 2),
        "cloud_cover_t2": round(cloud_t2_pct, 2),
        "mean_ndvi_t1": float(np.mean(idx_t1["ndvi"][valid_mask])),
        "mean_ndvi_t2": float(np.mean(idx_t2["ndvi"][valid_mask])),
        "mean_dndvi": float(np.mean(dndvi[valid_mask])),
        "patches": patches,
        "utm_epsg": utm_epsg,
        "evidence_files": {
            "t1_rgb": f"/api/evidence/{t1_png.name}",
            "t2_rgb": f"/api/evidence/{t2_png.name}",
            "ndvi_diff": f"/api/evidence/{ndvi_diff_png.name}",
            "change_mask": f"/api/evidence/{mask_png.name}",
            "bounds": leaflet_bounds,
        },
    }
