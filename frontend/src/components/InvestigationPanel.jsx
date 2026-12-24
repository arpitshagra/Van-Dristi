import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  Calendar,
  Layers,
  CheckCircle,
  ShieldCheck,
} from 'lucide-react';
import { api, resolveEvidenceUrl } from '../api/client';

const STATUS_OPTIONS = [
  { value: 'CANDIDATE_PENDING_REVIEW', label: 'Candidate — Pending Review' },
  { value: 'UNDER_INVESTIGATION', label: 'Under Field Investigation' },
  { value: 'FIELD_VERIFIED_DEFORESTATION', label: 'Field Verified Disturbance' },
  { value: 'FALSE_POSITIVE_SEASONAL', label: 'False Positive (Seasonal / Cloud)' },
];

export default function InvestigationPanel({ alertId, onClose, onUpdated }) {
  const [alert, setAlert] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('CANDIDATE_PENDING_REVIEW');
  const [notes, setNotes] = useState('');
  const [verifiedBy, setVerifiedBy] = useState('Forest GIS Analyst');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!alertId) return;
    setLoading(true);
    setError('');
    api
      .getAlert(alertId)
      .then((res) => {
        setAlert(res.alert);
        setStatus(res.alert.verification_status);
        setNotes(res.alert.analyst_notes || '');
        setVerifiedBy(res.alert.verified_by || 'Forest GIS Analyst');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [alertId]);

  if (!alertId) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const res = await api.verifyAlert(alertId, {
        verification_status: status,
        analyst_notes: notes,
        verified_by: verifiedBy,
      });
      setAlert(res.alert);
      if (onUpdated) onUpdated(res.alert);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const poly = alert?.polygon;
  const dna = poly?.forest_dna;
  const spec = poly?.spectral;
  const anom = poly?.anomaly;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-emerald-50/50 px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-sm font-bold text-emerald-700">
                {alert?.alert_code || 'Loading...'}
              </span>
              {alert && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 ring-1 ring-amber-300/60">
                  {alert.priority_level} • Score {alert.anomaly_score}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600">
              {alert?.aoi_name} — Candidate Disturbance Investigation
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {loading && (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading satellite evidence and Forest DNA metrics...
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
              {error}
            </div>
          )}

          {alert && !loading && (
            <>
              {/* Coordinates & Dates */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <MapPin className="h-3.5 w-3.5 text-emerald-600" /> Centroid Coordinates
                  </div>
                  <div className="mt-1 font-mono font-semibold text-slate-900">
                    {alert.coordinates.lat.toFixed(5)}, {alert.coordinates.lon.toFixed(5)}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3">
                  <div className="flex items-center gap-1.5 text-slate-500">
                    <Calendar className="h-3.5 w-3.5 text-emerald-600" /> Observation Window
                  </div>
                  <div className="mt-1 font-semibold text-slate-900">
                    {alert.t1_date} → {alert.t2_date}
                  </div>
                </div>
              </div>

              {/* Satellite Evidence Imagery */}
              <div>
                <h4 className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  <Layers className="h-3.5 w-3.5" /> Sentinel-2 L2A Evidence Layers ({alert.data_source})
                </h4>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {[
                    { label: `Before (${alert.t1_date})`, src: resolveEvidenceUrl(alert.evidence?.t1_rgb) },
                    { label: `After (${alert.t2_date})`, src: resolveEvidenceUrl(alert.evidence?.t2_rgb) },
                    { label: 'ΔNDVI Change Heatmap', src: resolveEvidenceUrl(alert.evidence?.ndvi_diff) },
                  ].map((img) => (
                    <div
                      key={img.label}
                      className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                    >
                      {img.src ? (
                        <img
                          src={img.src}
                          alt={img.label}
                          className="h-28 w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-28 items-center justify-center text-[11px] text-slate-400">
                          No image
                        </div>
                      )}
                      <div className="px-2.5 py-1.5 text-[10px] font-medium text-slate-700">
                        {img.label}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Spectral Changes */}
              {spec && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                    Spectral Vegetation & Moisture Indices
                  </h4>
                  <div className="mt-3 grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="rounded-lg border border-slate-200 bg-white p-2">
                      <div className="text-[10px] text-slate-500">NDVI T1→T2</div>
                      <div className="mt-0.5 font-mono font-semibold text-slate-900">
                        {spec.mean_ndvi_t1.toFixed(2)} → {spec.mean_ndvi_t2.toFixed(2)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2">
                      <div className="text-[10px] text-slate-500">ΔNDVI</div>
                      <div className="mt-0.5 font-mono font-bold text-rose-600">
                        {spec.mean_dndvi.toFixed(3)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2">
                      <div className="text-[10px] text-slate-500">ΔNDMI</div>
                      <div className="mt-0.5 font-mono font-bold text-amber-600">
                        {spec.mean_dndmi.toFixed(3)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2">
                      <div className="text-[10px] text-slate-500">ΔNBR</div>
                      <div className="mt-0.5 font-mono font-bold text-orange-600">
                        {spec.mean_dnbr.toFixed(3)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Forest DNA & Anomaly Hunter */}
              {dna && anom && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                      Forest DNA & Anomaly Hunter Profile
                    </h4>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      {dna.spatial_signature} • Cluster{' '}
                      {dna.dbscan_cluster_id >= 0 ? `#${dna.dbscan_cluster_id}` : 'Noise (-1)'}
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[10px] text-slate-500">Patch Area</div>
                      <div className="font-mono font-semibold text-slate-900">
                        {dna.area_ha.toFixed(2)} ha
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[10px] text-slate-500">Compactness</div>
                      <div className="font-mono font-semibold text-slate-900">
                        {dna.compactness.toFixed(3)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[10px] text-slate-500">Elongation</div>
                      <div className="font-mono font-semibold text-slate-900">
                        {dna.elongation.toFixed(2)}x
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[10px] text-slate-500">Nearest Neighbor</div>
                      <div className="font-mono font-semibold text-slate-900">
                        {dna.nearest_neighbor_m.toFixed(0)} m
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[10px] text-slate-500">Isolation Forest</div>
                      <div className="font-mono font-semibold text-cyan-700">
                        {anom.isolation_forest_score.toFixed(3)}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-200 bg-white p-2.5">
                      <div className="text-[10px] text-slate-500">LOF Score</div>
                      <div className="font-mono font-semibold text-amber-700">
                        {anom.lof_score.toFixed(3)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Human-in-the-Loop Verification Form */}
              <form
                onSubmit={handleSave}
                className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-3"
              >
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-800">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  Field Verification & Triage
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Verification Status
                    </label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                    >
                      {STATUS_OPTIONS.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Verified By
                    </label>
                    <input
                      type="text"
                      value={verifiedBy}
                      onChange={(e) => setVerifiedBy(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600">
                    Analyst / Ranger Notes
                  </label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Record ground-truth observations, canopy condition, or patrol dispatch..."
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <CheckCircle className="h-3.5 w-3.5" />
                    {saving ? 'Saving...' : 'Update Verification'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
