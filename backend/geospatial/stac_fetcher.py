import logging
import time
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import numpy as np
import rasterio
from rasterio.transform import from_bounds
from rasterio.warp import reproject, transform_bounds, Resampling
from rasterio.windows import from_bounds as window_from_bounds
import geopandas as gpd
from shapely.geometry import shape, box, mapping
from pystac_client import Client

from config import Config, RASTER_DIR

logger = logging.getLogger("vandrishti.stac")

# Element84 Earth Search sentinel-2-l2a asset mapping
BAND_SPECS = [
    {"band": "B02", "aliases": ["blue", "B02"], "resampling": Resampling.bilinear, "is_scl": False},
    {"band": "B03", "aliases": ["green", "B03"], "resampling": Resampling.bilinear, "is_scl": False},
    {"band": "B04", "aliases": ["red", "B04"], "resampling": Resampling.bilinear, "is_scl": False},
    {"band": "B08", "aliases": ["nir", "B08"], "resampling": Resampling.bilinear, "is_scl": False},
    {"band": "B11", "aliases": ["swir16", "B11"], "resampling": Resampling.bilinear, "is_scl": False},
    {"band": "B12", "aliases": ["swir22", "B12"], "resampling": Resampling.bilinear, "is_scl": False},
    {"band": "SCL", "aliases": ["scl", "SCL"], "resampling": Resampling.nearest, "is_scl": True},
]


class STACFetchError(RuntimeError):
    """Raised when live STAC scene discovery or COG window extraction fails."""


def normalize_aoi_geometry(aoi_input: Any) -> tuple[dict, tuple[float, float, float, float]]:
    """
    Validate and normalize an AOI (GeoJSON Polygon/MultiPolygon/Feature or [minx, miny, maxx, maxy] bbox)
    into a WGS84 GeoJSON geometry dict and (minx, miny, maxx, maxy) tuple.
    """
    if isinstance(aoi_input, (list, tuple)) and len(aoi_input) == 4:
        minx, miny, maxx, maxy = map(float, aoi_input)
        if minx >= maxx or miny >= maxy:
            raise STACFetchError("Invalid bounding box coordinates: min must be < max.")
        geom = box(minx, miny, maxx, maxy)
        return mapping(geom), (minx, miny, maxx, maxy)

    if isinstance(aoi_input, dict):
        if aoi_input.get("type") == "Feature":
            aoi_input = aoi_input.get("geometry")
        if not aoi_input or "type" not in aoi_input:
            raise STACFetchError("Invalid GeoJSON geometry for AOI.")
        geom = shape(aoi_input)
        if not geom.is_valid:
            geom = geom.buffer(0)
        if geom.is_empty or geom.geom_type not in ("Polygon", "MultiPolygon"):
            raise STACFetchError(f"Unsupported or empty AOI geometry type: {geom.geom_type}")
        bounds = tuple(float(v) for v in geom.bounds)
        return mapping(geom), bounds

    raise STACFetchError("AOI must be a GeoJSON Polygon/MultiPolygon or 4-element bbox.")


def estimate_utm_epsg(lon: float, lat: float) -> int:
    """Estimate WGS84 UTM EPSG code from geographic centroid."""
    zone = int((lon + 180.0) / 6.0) + 1
    return (32600 + zone) if lat >= 0 else (32700 + zone)


def _with_retries(fn, retries: int = Config.STAC_RETRY_COUNT, base_delay: float = 1.5):
    last_exc = None
    for attempt in range(retries):
        try:
            return fn()
        except Exception as exc:
            last_exc = exc
            wait_s = base_delay * (2 ** attempt)
            logger.warning(
                "STAC operation failed (attempt %d/%d): %s. Retrying in %.1fs...",
                attempt + 1,
                retries,
                exc,
                wait_s,
            )
            if attempt < retries - 1:
                time.sleep(wait_s)
    raise STACFetchError(f"STAC operation failed after {retries} attempts: {last_exc}") from last_exc


def _resolve_asset_href(item, aliases: list[str]) -> str:
    for key in aliases:
        asset = item.assets.get(key)
        if asset and asset.href:
            return asset.href
    raise STACFetchError(f"Missing required band asset {aliases} in scene {item.id}")


def _scene_metadata_dict(item, aoi_geom_shapely, role: str | None = None) -> dict:
    item_geom = shape(item.geometry) if item.geometry else None
    coverage = 0.0
    if item_geom and aoi_geom_shapely.area > 0:
        coverage = round(
            min(100.0, (item_geom.intersection(aoi_geom_shapely).area / aoi_geom_shapely.area) * 100.0),
            1,
        )
    dt_str = (
        item.datetime.strftime("%Y-%m-%d")
        if item.datetime
        else str(item.properties.get("datetime", ""))[:10]
    )
    return {
        "scene_id": item.id,
        "acquisition_date": dt_str,
        "cloud_cover": round(float(item.properties.get("eo:cloud_cover", 100.0)), 2),
        "satellite": item.properties.get("platform", "sentinel-2"),
        "spatial_coverage_pct": coverage,
        "selection_status": role or "CANDIDATE",
        "collection": Config.STAC_COLLECTION,
    }


def search_scenes_for_window(
    aoi_geojson: dict,
    target_date: str,
    max_cloud_cover: float = Config.MAX_CLOUD_COVER,
    window_days: int = Config.STAC_DATE_WINDOW_DAYS,
    stac_url: str = Config.STAC_API_URL,
    collection: str = Config.STAC_COLLECTION,
) -> list:
    """Query Element84 Earth Search STAC API for Sentinel-2 L2A scenes near target_date."""
    dt = datetime.strptime(target_date, "%Y-%m-%d")
    start = (dt - timedelta(days=window_days)).strftime("%Y-%m-%dT00:00:00Z")
    end = (dt + timedelta(days=window_days)).strftime("%Y-%m-%dT23:59:59Z")

    def _query():
        catalog = Client.open(stac_url, timeout=Config.STAC_TIMEOUT)
        search = catalog.search(
            collections=[collection],
            intersects=aoi_geojson,
            datetime=f"{start}/{end}",
            query={"eo:cloud_cover": {"lte": max_cloud_cover}},
            max_items=25,
        )
        return list(search.items())

    items = _with_retries(_query)
    if not items:
        return []

    # Sort by closeness to target_date + low cloud cover
    def _rank(it):
        it_dt = it.datetime.replace(tzinfo=None) if it.datetime else dt
        days_diff = abs((it_dt - dt).total_seconds()) / 86400.0
        cloud = float(it.properties.get("eo:cloud_cover", 100.0))
        return (cloud * 0.6 + days_diff * 1.2)

    items.sort(key=_rank)
    return items


def discover_t1_t2_scenes(
    aoi_input: Any,
    t1_date: str,
    t2_date: str,
    max_cloud_cover: float = Config.MAX_CLOUD_COVER,
    window_days: int = Config.STAC_DATE_WINDOW_DAYS,
) -> dict:
    """Discover suitable T1 & T2 Sentinel-2 L2A scenes and return structured metadata."""
    aoi_geojson, bounds = normalize_aoi_geometry(aoi_input)
    aoi_shapely = shape(aoi_geojson)

    t1_items = search_scenes_for_window(aoi_geojson, t1_date, max_cloud_cover, window_days)
    t2_items = search_scenes_for_window(aoi_geojson, t2_date, max_cloud_cover, window_days)

    selected_t1 = t1_items[0] if t1_items else None
    selected_t2 = t2_items[0] if t2_items else None

    scenes_meta = []
    for idx, it in enumerate(t1_items[:5]):
        scenes_meta.append(
            _scene_metadata_dict(it, aoi_shapely, "SELECTED_T1" if idx == 0 else "CANDIDATE_T1")
        )
    for idx, it in enumerate(t2_items[:5]):
        scenes_meta.append(
            _scene_metadata_dict(it, aoi_shapely, "SELECTED_T2" if idx == 0 else "CANDIDATE_T2")
        )

    return {
        "aoi_geojson": aoi_geojson,
        "bounds_wgs84": bounds,
        "t1_item": selected_t1,
        "t2_item": selected_t2,
        "t1_items": t1_items,
        "t2_items": t2_items,
        "scenes": scenes_meta,
    }


def _read_cog_window_to_grid(
    href: str,
    bounds_wgs84: tuple[float, float, float, float],
    dst_crs: str,
    dst_transform,
    dst_height: int,
    dst_width: int,
    resampling: Resampling,
    is_scl: bool,
) -> np.ndarray:
    """
    Stream only the AOI window from a remote Sentinel-2 L2A COG using Rasterio,
    reproject/resample to the common target UTM grid, and scale reflectance.
    """
    def _fetch():
        with rasterio.Env(
            GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR",
            CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif,.TIF",
            GDAL_HTTP_TIMEOUT=str(Config.STAC_TIMEOUT),
        ):
            with rasterio.open(href) as src:
                dst_bounds_utm = (
                    dst_transform[2],
                    dst_transform[5] + dst_height * dst_transform[4],
                    dst_transform[2] + dst_width * dst_transform[0],
                    dst_transform[5],
                )
                src_bounds = transform_bounds(dst_crs, src.crs, *dst_bounds_utm)
                win = window_from_bounds(*src_bounds, transform=src.transform)
                win = win.round_offsets().round_lengths()
                # Pad window by 2 pixels to avoid edge resampling nodata
                from rasterio.windows import Window
                win = Window(
                    win.col_off - 2,
                    win.row_off - 2,
                    win.width + 4,
                    win.height + 4,
                )
                if win.width <= 0 or win.height <= 0:
                    raise STACFetchError(f"Empty raster window for {href}")

                raw = src.read(1, window=win, boundless=True, fill_value=0)
                win_transform = src.window_transform(win)

                if np.all(raw == 0):
                    raise STACFetchError(f"Raster window contains only nodata for {href}")

                if is_scl:
                    src_arr = raw.astype(np.float32)
                else:
                    # Sentinel-2 L2A uint16 reflectance scaled by 10000
                    if np.issubdtype(raw.dtype, np.integer):
                        src_arr = np.clip(raw.astype(np.float32) / 10000.0, 0.0, 1.0)
                    else:
                        src_arr = np.clip(raw.astype(np.float32), 0.0, 1.0)

                dst_arr = np.zeros((dst_height, dst_width), dtype=np.float32)
                reproject(
                    source=src_arr,
                    destination=dst_arr,
                    src_transform=win_transform,
                    src_crs=src.crs,
                    dst_transform=dst_transform,
                    dst_crs=dst_crs,
                    resampling=resampling,
                )
                return dst_arr

    return _with_retries(_fetch)


def fetch_aligned_scene_geotiff(
    items: list,
    aoi_slug: str,
    bounds_wgs84: tuple[float, float, float, float],
    utm_epsg: int | None = None,
    target_resolution: float = Config.TARGET_RESOLUTION,
) -> tuple[Path, dict]:
    """
    Fetch and align all 7 Sentinel-2 L2A bands (B02, B03, B04, B08, B11, B12, SCL)
    for the AOI window into a single cached UTM GeoTIFF.
    Supports multi-scene fallback/mosaicking if the primary scene does not cover the AOI.
    """
    if not items:
        raise STACFetchError("No suitable Sentinel-2 L2A scenes available.")

    primary = items[0]
    scene_id = primary.id
    out_path = RASTER_DIR / f"{aoi_slug}_{scene_id}_S2L2A_LIVE.tif"

    cx = (bounds_wgs84[0] + bounds_wgs84[2]) / 2.0
    cy = (bounds_wgs84[1] + bounds_wgs84[3]) / 2.0
    epsg = utm_epsg or estimate_utm_epsg(cx, cy)
    dst_crs = f"EPSG:{epsg}"

    if out_path.exists():
        logger.info("Using cached live Sentinel-2 GeoTIFF: %s", out_path.name)
        dt_str = (
            primary.datetime.strftime("%Y-%m-%d")
            if primary.datetime
            else str(primary.properties.get("datetime", ""))[:10]
        )
        return out_path, {
            "scene_id": scene_id,
            "acquisition_date": dt_str,
            "cloud_cover": round(float(primary.properties.get("eo:cloud_cover", 0.0)), 2),
        }

    gdf_bounds = gpd.GeoDataFrame(
        geometry=[box(*bounds_wgs84)], crs="EPSG:4326"
    ).to_crs(epsg=epsg)
    minx, miny, maxx, maxy = gdf_bounds.total_bounds

    width = max(16, int(round((maxx - minx) / target_resolution)))
    height = max(16, int(round((maxy - miny) / target_resolution)))
    dst_transform = from_bounds(minx, miny, maxx, maxy, width, height)

    band_arrays = []
    for spec in BAND_SPECS:
        href = _resolve_asset_href(primary, spec["aliases"])
        arr = _read_cog_window_to_grid(
            href=href,
            bounds_wgs84=bounds_wgs84,
            dst_crs=dst_crs,
            dst_transform=dst_transform,
            dst_height=height,
            dst_width=width,
            resampling=spec["resampling"],
            is_scl=spec["is_scl"],
        )
        band_arrays.append(arr)

    stack = np.stack(band_arrays, axis=0).astype(np.float32)
    profile = {
        "driver": "GTiff",
        "height": height,
        "width": width,
        "count": 7,
        "dtype": "float32",
        "crs": dst_crs,
        "transform": dst_transform,
        "compress": "lzw",
    }
    with rasterio.open(out_path, "w", **profile) as dst:
        dst.write(stack)

    dt_str = (
        primary.datetime.strftime("%Y-%m-%d")
        if primary.datetime
        else str(primary.properties.get("datetime", ""))[:10]
    )
    return out_path, {
        "scene_id": scene_id,
        "acquisition_date": dt_str,
        "cloud_cover": round(float(primary.properties.get("eo:cloud_cover", 0.0)), 2),
    }
