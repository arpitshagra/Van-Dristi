import json
from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Boolean,
    Text,
    DateTime,
    ForeignKey,
)
from sqlalchemy.orm import declarative_base, relationship

Base = declarative_base()


def utcnow():
    return datetime.now(timezone.utc)


class AOI(Base):
    __tablename__ = "aois"

    id = Column(Integer, primary_key=True)
    slug = Column(String(64), unique=True, nullable=False)
    name = Column(String(128), nullable=False)
    region = Column(String(128), nullable=False)
    state = Column(String(64), nullable=False)
    forest_type = Column(String(128), nullable=False)
    area_ha = Column(Float, nullable=False)
    center_lat = Column(Float, nullable=False)
    center_lon = Column(Float, nullable=False)
    boundary_geojson = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    runs = relationship("MonitoringRun", back_populates="aoi", cascade="all, delete-orphan")
    alerts = relationship("Alert", back_populates="aoi", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "slug": self.slug,
            "name": self.name,
            "region": self.region,
            "state": self.state,
            "forest_type": self.forest_type,
            "area_ha": round(self.area_ha, 2),
            "center": [self.center_lat, self.center_lon],
            "boundary": json.loads(self.boundary_geojson),
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class MonitoringRun(Base):
    __tablename__ = "monitoring_runs"

    id = Column(Integer, primary_key=True)
    aoi_id = Column(Integer, ForeignKey("aois.id"), nullable=False)
    t1_date = Column(String(32), nullable=False)
    t2_date = Column(String(32), nullable=False)
    t1_scene_id = Column(String(128), nullable=True)
    t2_scene_id = Column(String(128), nullable=True)
    data_source = Column(String(64), nullable=False, default="SAMPLE_SENTINEL2_L2A")
    error_message = Column(Text, nullable=True)
    cloud_cover_t1 = Column(Float, default=4.2)
    cloud_cover_t2 = Column(Float, default=6.8)
    cloud_mask_applied = Column(Boolean, default=True)
    dndvi_threshold = Column(Float, default=-0.18)
    dndmi_threshold = Column(Float, nullable=True, default=-0.12)
    dnbr_threshold = Column(Float, nullable=True, default=-0.15)
    min_patch_area_ha = Column(Float, default=0.25)
    status = Column(String(32), default="COMPLETED")
    total_patches = Column(Integer, default=0)
    total_area_ha = Column(Float, default=0.0)
    high_priority_count = Column(Integer, default=0)
    mean_ndvi_t1 = Column(Float, default=0.0)
    mean_ndvi_t2 = Column(Float, default=0.0)
    mean_dndvi = Column(Float, default=0.0)
    evidence_t1_url = Column(String(256))
    evidence_t2_url = Column(String(256))
    evidence_ndvi_diff_url = Column(String(256))
    evidence_mask_url = Column(String(256))
    bounds_json = Column(Text)
    created_at = Column(DateTime(timezone=True), default=utcnow)

    aoi = relationship("AOI", back_populates="runs")
    polygons = relationship(
        "DisturbancePolygon", back_populates="run", cascade="all, delete-orphan"
    )
    alerts = relationship("Alert", back_populates="run", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "aoi_id": self.aoi_id,
            "aoi_name": self.aoi.name if self.aoi else None,
            "aoi_slug": self.aoi.slug if self.aoi else None,
            "t1_date": self.t1_date,
            "t2_date": self.t2_date,
            "t1_scene_id": self.t1_scene_id,
            "t2_scene_id": self.t2_scene_id,
            "data_source": self.data_source,
            "error_message": self.error_message,
            "cloud_cover_t1": self.cloud_cover_t1,
            "cloud_cover_t2": self.cloud_cover_t2,
            "cloud_mask_applied": self.cloud_mask_applied,
            "thresholds": {
                "dndvi": self.dndvi_threshold,
                "dndmi": self.dndmi_threshold,
                "dnbr": self.dnbr_threshold,
                "min_patch_area_ha": self.min_patch_area_ha,
            },
            "status": self.status,
            "total_patches": self.total_patches,
            "total_area_ha": round(self.total_area_ha or 0.0, 2),
            "high_priority_count": self.high_priority_count,
            "mean_ndvi_t1": round(self.mean_ndvi_t1 or 0.0, 4),
            "mean_ndvi_t2": round(self.mean_ndvi_t2 or 0.0, 4),
            "mean_dndvi": round(self.mean_dndvi or 0.0, 4),
            "evidence": {
                "t1_rgb": self.evidence_t1_url,
                "t2_rgb": self.evidence_t2_url,
                "ndvi_diff": self.evidence_ndvi_diff_url,
                "change_mask": self.evidence_mask_url,
                "bounds": json.loads(self.bounds_json) if self.bounds_json else None,
            },
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class DisturbancePolygon(Base):
    __tablename__ = "disturbance_polygons"

    id = Column(Integer, primary_key=True)
    run_id = Column(Integer, ForeignKey("monitoring_runs.id"), nullable=False)
    aoi_id = Column(Integer, ForeignKey("aois.id"), nullable=False)
    patch_code = Column(String(32), nullable=False)
    geometry_geojson = Column(Text, nullable=False)
    centroid_lat = Column(Float, nullable=False)
    centroid_lon = Column(Float, nullable=False)

    # Forest DNA morphological & spatial features
    area_ha = Column(Float, nullable=False)
    perimeter_m = Column(Float, nullable=False)
    compactness = Column(Float, nullable=False)
    fractal_dimension = Column(Float, nullable=False)
    elongation = Column(Float, nullable=False)
    local_density = Column(Float, nullable=False)
    nearest_neighbor_m = Column(Float, nullable=False)
    connectivity_index = Column(Float, nullable=False)
    dbscan_cluster_id = Column(Integer, nullable=False, default=-1)
    spatial_signature = Column(String(32), nullable=False)

    # Spectral & temporal features
    mean_ndvi_t1 = Column(Float, nullable=False)
    mean_ndvi_t2 = Column(Float, nullable=False)
    mean_dndvi = Column(Float, nullable=False)
    mean_dndmi = Column(Float, nullable=False)
    mean_dnbr = Column(Float, nullable=False)
    persistence_score = Column(Float, nullable=False, default=0.85)

    # Anomaly Hunter ML outputs
    isolation_forest_score = Column(Float, nullable=False)
    lof_score = Column(Float, nullable=False)
    anomaly_score = Column(Float, nullable=False)
    priority_level = Column(String(16), nullable=False)

    run = relationship("MonitoringRun", back_populates="polygons")
    alert = relationship("Alert", back_populates="polygon", uselist=False, cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "run_id": self.run_id,
            "aoi_id": self.aoi_id,
            "patch_code": self.patch_code,
            "geometry": json.loads(self.geometry_geojson),
            "centroid": [self.centroid_lat, self.centroid_lon],
            "forest_dna": {
                "area_ha": round(self.area_ha, 3),
                "perimeter_m": round(self.perimeter_m, 1),
                "compactness": round(self.compactness, 3),
                "fractal_dimension": round(self.fractal_dimension, 3),
                "elongation": round(self.elongation, 2),
                "local_density": round(self.local_density, 2),
                "nearest_neighbor_m": round(self.nearest_neighbor_m, 1),
                "connectivity_index": round(self.connectivity_index, 3),
                "dbscan_cluster_id": self.dbscan_cluster_id,
                "spatial_signature": self.spatial_signature,
            },
            "spectral": {
                "mean_ndvi_t1": round(self.mean_ndvi_t1, 4),
                "mean_ndvi_t2": round(self.mean_ndvi_t2, 4),
                "mean_dndvi": round(self.mean_dndvi, 4),
                "mean_dndmi": round(self.mean_dndmi, 4),
                "mean_dnbr": round(self.mean_dnbr, 4),
                "persistence_score": round(self.persistence_score, 3),
            },
            "anomaly": {
                "isolation_forest_score": round(self.isolation_forest_score, 3),
                "lof_score": round(self.lof_score, 3),
                "anomaly_score": round(self.anomaly_score, 1),
                "priority_level": self.priority_level,
            },
        }


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True)
    alert_code = Column(String(32), unique=True, nullable=False)
    run_id = Column(Integer, ForeignKey("monitoring_runs.id"), nullable=False)
    polygon_id = Column(Integer, ForeignKey("disturbance_polygons.id"), nullable=False)
    aoi_id = Column(Integer, ForeignKey("aois.id"), nullable=False)
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    t1_date = Column(String(32), nullable=False)
    t2_date = Column(String(32), nullable=False)
    estimated_area_ha = Column(Float, nullable=False)
    anomaly_score = Column(Float, nullable=False)
    priority_level = Column(String(16), nullable=False)
    spatial_signature = Column(String(32), nullable=False)
    dbscan_cluster_id = Column(Integer, nullable=False, default=-1)
    data_source = Column(String(64), nullable=False, default="SAMPLE_SENTINEL2_L2A")
    verification_status = Column(
        String(48), nullable=False, default="CANDIDATE_PENDING_REVIEW"
    )
    analyst_notes = Column(Text, default="")
    verified_by = Column(String(64), default="")
    verified_at = Column(DateTime(timezone=True), nullable=True)
    evidence_json = Column(Text, default="{}")
    created_at = Column(DateTime(timezone=True), default=utcnow)

    run = relationship("MonitoringRun", back_populates="alerts")
    polygon = relationship("DisturbancePolygon", back_populates="alert")
    aoi = relationship("AOI", back_populates="alerts")

    def to_dict(self, include_polygon=True):
        data = {
            "id": self.id,
            "alert_code": self.alert_code,
            "run_id": self.run_id,
            "polygon_id": self.polygon_id,
            "aoi_id": self.aoi_id,
            "aoi_name": self.aoi.name if self.aoi else None,
            "coordinates": {"lat": round(self.latitude, 5), "lon": round(self.longitude, 5)},
            "t1_date": self.t1_date,
            "t2_date": self.t2_date,
            "estimated_area_ha": round(self.estimated_area_ha, 3),
            "anomaly_score": round(self.anomaly_score, 1),
            "priority_level": self.priority_level,
            "spatial_signature": self.spatial_signature,
            "dbscan_cluster_id": self.dbscan_cluster_id,
            "data_source": self.data_source,
            "verification_status": self.verification_status,
            "analyst_notes": self.analyst_notes or "",
            "verified_by": self.verified_by or "",
            "verified_at": self.verified_at.isoformat() if self.verified_at else None,
            "evidence": json.loads(self.evidence_json) if self.evidence_json else {},
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_polygon and self.polygon:
            data["polygon"] = self.polygon.to_dict()
        return data
