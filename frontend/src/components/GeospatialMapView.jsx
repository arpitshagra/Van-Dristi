import React, { useState, useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  GeoJSON,
  CircleMarker,
  Polygon,
  Popup,
  ImageOverlay,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  Layers,
  Eye,
  ZoomIn,
  ZoomOut,
  Compass,
  PenTool,
  Undo2,
  Trash2,
  Check,
  X,
} from 'lucide-react';
import { api, resolveEvidenceUrl } from '../api/client';

const PRIO_COLORS = {
  CRITICAL: '#e11d48',
  HIGH: '#ea580c',
  MEDIUM: '#d97706',
  LOW: '#059669',
};

function MapController({ center, zoom }) {
  const map = useMap();
  useEffect(() => {
    if (center) {
      map.flyTo(center, zoom || 13, { duration: 0.9 });
    }
  }, [center, zoom, map]);
  return null;
}

function PolygonDrawer({ active, onAddPoint }) {
  useMapEvents({
    click(e) {
      if (active) {
        onAddPoint([e.latlng.lat, e.latlng.lng]);
      }
    },
  });
  return null;
}

function CustomZoomControls() {
  const map = useMap();
  return (
    <div className="absolute right-4 top-4 z-[400] flex flex-col gap-1.5">
      <button
        onClick={() => map.zoomIn()}
        title="Zoom In"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-700 shadow-md backdrop-blur-md hover:bg-emerald-50 hover:text-emerald-700"
      >
        <ZoomIn className="h-4 w-4" />
      </button>
      <button
        onClick={() => map.zoomOut()}
        title="Zoom Out"
        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white/95 text-slate-700 shadow-md backdrop-blur-md hover:bg-emerald-50 hover:text-emerald-700"
      >
        <ZoomOut className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function GeospatialMapView({
  aois,
  selectedAoi,
  alerts,
  latestRun,
  onSelectAlert,
  onSelectAoi,
  onAoiCreated,
}) {
  const [basemap, setBasemap] = useState('satellite');
  const [showAoiBoundary, setShowAoiBoundary] = useState(true);
  const [showPolygons, setShowPolygons] = useState(true);
  const [showMarkers, setShowMarkers] = useState(true);
  const [showNdviOverlay, setShowNdviOverlay] = useState(true);
  const [showMaskOverlay, setShowMaskOverlay] = useState(false);

  // Custom AOI Polygon Drawing State
  const [drawMode, setDrawMode] = useState(false);
  const [drawPoints, setDrawPoints] = useState([]);
  const [customName, setCustomName] = useState('');
  const [customState, setCustomState] = useState('');
  const [savingAoi, setSavingAoi] = useState(false);
  const [drawError, setDrawError] = useState('');

  const aoiAlerts = alerts.filter((a) => !selectedAoi || a.aoi_id === selectedAoi.id);
  const evidence = latestRun?.evidence;

  const handleSaveCustomAoi = async (e) => {
    e.preventDefault();
    if (drawPoints.length < 3) {
      setDrawError('Click at least 3 points on the map to form a polygon.');
      return;
    }
    if (!customName.trim()) {
      setDrawError('Please enter a name for your custom forest polygon.');
      return;
    }
    setSavingAoi(true);
    setDrawError('');
    try {
      const ring = drawPoints.map(([lat, lon]) => [lon, lat]);
      ring.push(ring[0]);
      const res = await api.createAoi({
        name: customName.trim(),
        state: customState.trim() || 'Custom Region',
        boundary: {
          type: 'Polygon',
          coordinates: [ring],
        },
      });
      setDrawMode(false);
      setDrawPoints([]);
      setCustomName('');
      setCustomState('');
      if (onAoiCreated) await onAoiCreated(res.aoi);
    } catch (err) {
      setDrawError(err.message);
    } finally {
      setSavingAoi(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-4">
      {/* Left Layer & AOI Control Panel */}
      <div
        data-tour="map-controls"
        className="space-y-4 rounded-2xl border border-emerald-900/10 bg-white/95 p-4 shadow-xs backdrop-blur-md"
      >
        <div>
          <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Layers className="h-4 w-4 text-emerald-600" />
            Map Layers & Controls
          </h3>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Toggle Sentinel-2 rasters or draw your own AOI polygon
          </p>
        </div>

        {/* Draw Custom Polygon Button */}
        <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-900">Custom Forest AOI</span>
            <button
              type="button"
              onClick={() => {
                setDrawMode(!drawMode);
                setDrawError('');
              }}
              className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                drawMode
                  ? 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
              }`}
            >
              {drawMode ? (
                <>
                  <X className="h-3 w-3" /> Cancel
                </>
              ) : (
                <>
                  <PenTool className="h-3 w-3" /> Draw Polygon
                </>
              )}
            </button>
          </div>

          {drawMode && (
            <form onSubmit={handleSaveCustomAoi} className="space-y-2 pt-1 text-xs">
              <p className="text-[11px] text-emerald-800">
                Click on the map to place vertices ({drawPoints.length} placed, min 3).
              </p>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setDrawPoints((p) => p.slice(0, -1))}
                  disabled={drawPoints.length === 0}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white py-1 text-[11px] font-medium text-slate-700 disabled:opacity-40"
                >
                  <Undo2 className="h-3 w-3" /> Undo
                </button>
                <button
                  type="button"
                  onClick={() => setDrawPoints([])}
                  disabled={drawPoints.length === 0}
                  className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white py-1 text-[11px] font-medium text-slate-700 disabled:opacity-40"
                >
                  <Trash2 className="h-3 w-3" /> Clear
                </button>
              </div>
              <input
                type="text"
                placeholder="AOI Name (e.g. Bandipur Block A)"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
              <input
                type="text"
                placeholder="State / Region (optional)"
                value={customState}
                onChange={(e) => setCustomState(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
              {drawError && (
                <div className="text-[11px] font-medium text-rose-600">{drawError}</div>
              )}
              <button
                type="submit"
                disabled={savingAoi || drawPoints.length < 3}
                className="flex w-full items-center justify-center gap-1 rounded-lg bg-emerald-600 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                {savingAoi ? 'Saving AOI...' : 'Save & Select AOI'}
              </button>
            </form>
          )}
        </div>

        {/* Basemap */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Basemap
          </div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { id: 'satellite', label: 'Satellite' },
              { id: 'light', label: 'Light Vector' },
            ].map((b) => (
              <button
                key={b.id}
                onClick={() => setBasemap(b.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                  basemap === b.id
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-600/30'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>
        </div>

        {/* Layer Toggles */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            Geospatial Overlays
          </div>
          {[
            { label: 'AOI Boundaries', state: showAoiBoundary, set: setShowAoiBoundary },
            { label: 'Disturbance Polygons', state: showPolygons, set: setShowPolygons },
            { label: 'Alert Centroid Markers', state: showMarkers, set: setShowMarkers },
            { label: 'ΔNDVI Heatmap Raster', state: showNdviOverlay, set: setShowNdviOverlay },
            { label: 'Vegetation Change Mask', state: showMaskOverlay, set: setShowMaskOverlay },
          ].map((l) => (
            <label
              key={l.label}
              className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/70 px-3 py-2 text-xs text-slate-700 hover:bg-emerald-50/40"
            >
              <span className="flex items-center gap-2">
                <Eye className="h-3.5 w-3.5 text-emerald-600" />
                {l.label}
              </span>
              <input
                type="checkbox"
                checked={l.state}
                onChange={(e) => l.set(e.target.checked)}
                className="accent-emerald-600"
              />
            </label>
          ))}
        </div>

        {/* AOI Quick Jump */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            <Compass className="h-3.5 w-3.5" /> Monitored AOIs ({aois.length})
          </div>
          <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {aois.map((aoi) => (
              <button
                key={aoi.id}
                onClick={() => onSelectAoi(aoi.id)}
                className={`w-full rounded-lg border px-3 py-2 text-left text-xs transition ${
                  selectedAoi?.id === aoi.id
                    ? 'border-emerald-500/50 bg-emerald-50 text-emerald-950 shadow-xs'
                    : 'border-slate-200 bg-slate-50/60 text-slate-600 hover:border-emerald-300 hover:text-slate-900'
                }`}
              >
                <div className="font-semibold">{aoi.name}</div>
                <div className="text-[10px] text-slate-500">
                  {aoi.state} • {aoi.area_ha.toLocaleString()} ha
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Interactive Leaflet Map */}
      <div
        data-tour="map-canvas"
        className={`relative h-[680px] overflow-hidden rounded-2xl border border-emerald-900/15 bg-slate-100 shadow-sm lg:col-span-3 ${
          drawMode ? 'cursor-crosshair' : ''
        }`}
      >
        <MapContainer
          center={selectedAoi?.center || [11.685, 76.245]}
          zoom={13}
          zoomControl={false}
          className="h-full w-full"
        >
          <MapController center={selectedAoi?.center} zoom={13} />
          <PolygonDrawer
            active={drawMode}
            onAddPoint={(pt) => setDrawPoints((prev) => [...prev, pt])}
          />
          <CustomZoomControls />

          {basemap === 'satellite' ? (
            <TileLayer
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution="Tiles &copy; Esri"
            />
          ) : (
            <TileLayer
              url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
              attribution="&copy; CARTO"
            />
          )}

          {/* Live Drawing Polygon Preview */}
          {drawPoints.length >= 2 && (
            <Polygon
              positions={drawPoints}
              pathOptions={{
                color: '#059669',
                weight: 2.5,
                dashArray: '5 5',
                fillColor: '#10b981',
                fillOpacity: 0.2,
              }}
            />
          )}
          {drawPoints.map((pt, idx) => (
            <CircleMarker
              key={`draw-pt-${idx}`}
              center={pt}
              radius={5}
              pathOptions={{
                color: '#ffffff',
                weight: 2,
                fillColor: '#059669',
                fillOpacity: 1,
              }}
            />
          ))}

          {/* Raster Overlays */}
          {showNdviOverlay && evidence?.ndvi_diff && evidence?.bounds && (
            <ImageOverlay
              url={resolveEvidenceUrl(evidence.ndvi_diff)}
              bounds={evidence.bounds}
              opacity={0.72}
            />
          )}
          {showMaskOverlay && evidence?.change_mask && evidence?.bounds && (
            <ImageOverlay
              url={resolveEvidenceUrl(evidence.change_mask)}
              bounds={evidence.bounds}
              opacity={0.78}
            />
          )}

          {/* AOI Boundary */}
          {showAoiBoundary &&
            aois.map((aoi) => (
              <GeoJSON
                key={`aoi-${aoi.id}`}
                data={aoi.boundary}
                style={{
                  color: selectedAoi?.id === aoi.id ? '#059669' : '#10b981',
                  weight: selectedAoi?.id === aoi.id ? 2.5 : 1.5,
                  dashArray: '6 4',
                  fillOpacity: 0.04,
                }}
              />
            ))}

          {/* Disturbance Polygons */}
          {showPolygons &&
            aoiAlerts.map(
              (alert) =>
                alert.polygon?.geometry && (
                  <GeoJSON
                    key={`poly-${alert.id}`}
                    data={alert.polygon.geometry}
                    style={{
                      color: PRIO_COLORS[alert.priority_level] || '#059669',
                      weight: 2,
                      fillColor: PRIO_COLORS[alert.priority_level] || '#059669',
                      fillOpacity: 0.35,
                    }}
                    eventHandlers={{
                      click: () => !drawMode && onSelectAlert(alert.id),
                    }}
                  />
                )
            )}

          {/* Alert Markers */}
          {showMarkers &&
            aoiAlerts.map((alert) => (
              <CircleMarker
                key={`marker-${alert.id}`}
                center={[alert.coordinates.lat, alert.coordinates.lon]}
                radius={6}
                pathOptions={{
                  color: '#ffffff',
                  weight: 1.5,
                  fillColor: PRIO_COLORS[alert.priority_level] || '#059669',
                  fillOpacity: 0.95,
                }}
                eventHandlers={{
                  click: () => !drawMode && onSelectAlert(alert.id),
                }}
              >
                <Popup>
                  <div className="space-y-1 text-xs">
                    <div className="font-mono font-bold text-emerald-700">
                      {alert.alert_code}
                    </div>
                    <div className="text-slate-800">
                      <strong>{alert.priority_level}</strong> • Score {alert.anomaly_score}
                    </div>
                    <div className="text-slate-600">
                      Area: {alert.estimated_area_ha.toFixed(2)} ha • {alert.spatial_signature}
                    </div>
                    <button
                      onClick={() => onSelectAlert(alert.id)}
                      className="mt-1 rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      Investigate Patch
                    </button>
                  </div>
                </Popup>
              </CircleMarker>
            ))}
        </MapContainer>

        {/* Bottom HUD */}
        <div className="pointer-events-none absolute bottom-4 left-4 z-[400] rounded-xl border border-slate-200 bg-white/92 px-4 py-2 text-xs text-slate-700 shadow-md backdrop-blur-md">
          {drawMode ? (
            <span className="font-semibold text-emerald-700">
              Draw Mode Active: Click map to add polygon vertices ({drawPoints.length} points)
            </span>
          ) : (
            <>
              <span className="font-semibold text-emerald-700">{selectedAoi?.name}</span> •{' '}
              {aoiAlerts.length} candidate disturbance polygons • Click any polygon to inspect Forest DNA
            </>
          )}
        </div>
      </div>
    </div>
  );
}
