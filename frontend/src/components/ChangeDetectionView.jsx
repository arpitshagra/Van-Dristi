import React, { useState, useEffect } from 'react';
import {
  Play,
  Satellite,
  Sliders,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
} from 'lucide-react';
import { api, resolveEvidenceUrl } from '../api/client';

export default function ChangeDetectionView({
  aois,
  selectedAoiId,
  setSelectedAoiId,
  dataSource,
  monitoringStatus,
  onAnalysisComplete,
}) {
  const [t1Date, setT1Date] = useState(dataSource?.default_t1_date || '2025-01-15');
  const [t2Date, setT2Date] = useState(dataSource?.default_t2_date || '2025-12-15');
  const [dndvi, setDndvi] = useState(-0.18);
  const [dndmi, setDndmi] = useState(-0.12);
  const [dnbr, setDnbr] = useState(-0.15);
  const [minArea, setMinArea] = useState(0.25);
  const [maxCloud, setMaxCloud] = useState(dataSource?.max_cloud_cover ?? 20);
  const [cloudMask, setCloudMask] = useState(true);
  const [liveStac, setLiveStac] = useState(Boolean(dataSource?.enable_live_stac));

  const [scenes, setScenes] = useState([]);
  const [loadingScenes, setLoadingScenes] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (dataSource) {
      setLiveStac(Boolean(dataSource.enable_live_stac));
      if (dataSource.max_cloud_cover !== undefined) {
        setMaxCloud(dataSource.max_cloud_cover);
      }
    }
  }, [dataSource]);

  const handleDiscoverScenes = async () => {
    setLoadingScenes(true);
    setError('');
    try {
      const res = await api.getMonitoringScenes({
        aoi_id: selectedAoiId,
        t1_date: t1Date,
        t2_date: t2Date,
        max_cloud_cover: maxCloud,
        live: liveStac,
      });
      setScenes(res.scenes || []);
    } catch (err) {
      setError(err.message);
      setScenes([]);
    } finally {
      setLoadingScenes(false);
    }
  };

  const handleRun = async (e) => {
    e.preventDefault();
    setRunning(true);
    setError('');
    try {
      const res = await api.runAnalysis({
        aoi_id: selectedAoiId,
        t1_date: t1Date,
        t2_date: t2Date,
        dndvi_threshold: dndvi,
        dndmi_threshold: dndmi,
        dnbr_threshold: dnbr,
        min_patch_area_ha: minArea,
        max_cloud_cover: maxCloud,
        apply_cloud_mask: cloudMask,
        enable_live_stac: liveStac,
      });
      setResult(res);
      if (onAnalysisComplete) onAnalysisComplete(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setRunning(false);
    }
  };

  const lastRun = monitoringStatus?.last_successful_run;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      {/* Configuration Form */}
      <form
        data-tour="detect-form"
        onSubmit={handleRun}
        className="space-y-4 rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs backdrop-blur-md"
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Sliders className="h-4 w-4 text-emerald-600" />
              Sentinel-2 L2A Change Pipeline
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Configure STAC imagery source & spectral thresholds
            </p>
          </div>
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
              liveStac
                ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300'
                : 'bg-amber-50 text-amber-800 ring-1 ring-amber-300'
            }`}
          >
            {liveStac ? 'LIVE SATELLITE DATA' : 'DEMO MODE'}
          </span>
        </div>

        {/* Live STAC Toggle */}
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/50 px-3.5 py-2.5 text-xs font-medium text-emerald-950">
          <span>Use Live Element84 STAC (Sentinel-2 L2A)</span>
          <input
            type="checkbox"
            checked={liveStac}
            onChange={(e) => setLiveStac(e.target.checked)}
            className="accent-emerald-600"
          />
        </label>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Target Area of Interest (AOI)
          </label>
          <select
            value={selectedAoiId || ''}
            onChange={(e) => setSelectedAoiId(Number(e.target.value))}
            className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-emerald-500 focus:outline-none"
          >
            {aois.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} ({a.state})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Baseline (T1)
            </label>
            <input
              type="date"
              value={t1Date}
              onChange={(e) => setT1Date(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Target (T2)
            </label>
            <input
              type="date"
              value={t2Date}
              onChange={(e) => setT2Date(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
            />
          </div>
        </div>

        {/* Sliders */}
        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 text-xs">
          <div>
            <div className="flex justify-between text-slate-700">
              <span>Max Cloud Cover (%)</span>
              <span className="font-mono font-bold text-emerald-700">{maxCloud}%</span>
            </div>
            <input
              type="range"
              min="5"
              max="60"
              step="5"
              value={maxCloud}
              onChange={(e) => setMaxCloud(Number(e.target.value))}
              className="mt-1 w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-700">
              <span>ΔNDVI Threshold</span>
              <span className="font-mono font-bold text-emerald-700">{dndvi}</span>
            </div>
            <input
              type="range"
              min="-0.40"
              max="-0.05"
              step="0.01"
              value={dndvi}
              onChange={(e) => setDndvi(Number(e.target.value))}
              className="mt-1 w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-700">
              <span>ΔNDMI Moisture Threshold</span>
              <span className="font-mono font-bold text-emerald-700">{dndmi}</span>
            </div>
            <input
              type="range"
              min="-0.35"
              max="-0.02"
              step="0.01"
              value={dndmi}
              onChange={(e) => setDndmi(Number(e.target.value))}
              className="mt-1 w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-700">
              <span>ΔNBR Burn/Clearing Threshold</span>
              <span className="font-mono font-bold text-emerald-700">{dnbr}</span>
            </div>
            <input
              type="range"
              min="-0.35"
              max="-0.02"
              step="0.01"
              value={dnbr}
              onChange={(e) => setDnbr(Number(e.target.value))}
              className="mt-1 w-full accent-emerald-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-700">
              <span>Minimum Patch Area (ha)</span>
              <span className="font-mono font-bold text-emerald-700">{minArea} ha</span>
            </div>
            <input
              type="range"
              min="0.10"
              max="2.00"
              step="0.05"
              value={minArea}
              onChange={(e) => setMinArea(Number(e.target.value))}
              className="mt-1 w-full accent-emerald-600"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-700">
          <span>Apply Sentinel-2 SCL Cloud & Shadow Mask</span>
          <input
            type="checkbox"
            checked={cloudMask}
            onChange={(e) => setCloudMask(e.target.checked)}
            className="accent-emerald-600"
          />
        </label>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleDiscoverScenes}
            disabled={loadingScenes}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2.5 text-xs font-semibold text-slate-700 hover:border-emerald-400 hover:text-emerald-700 disabled:opacity-60"
          >
            {loadingScenes ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Search className="h-3.5 w-3.5" />
            )}
            Check Scenes
          </button>

          <button
            type="submit"
            disabled={running}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
          >
            {running ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Running...
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5 fill-current" />
                Run Detection
              </>
            )}
          </button>
        </div>

        {lastRun && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] text-slate-600">
            <div className="font-semibold text-slate-800">Last Successful Run</div>
            <div>
              Run #{lastRun.id} ({lastRun.data_source}) • {lastRun.t1_date} → {lastRun.t2_date}
            </div>
          </div>
        )}
      </form>

      {/* Output, Scene Discovery & Visual Evidence */}
      <div data-tour="detect-output" className="space-y-4 lg:col-span-2">
        {scenes.length > 0 && (
          <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-4 shadow-xs">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Discovered Sentinel-2 L2A Scenes ({scenes.length})
            </h3>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-1.5">Scene ID</th>
                    <th className="pb-1.5">Date</th>
                    <th className="pb-1.5">Cloud %</th>
                    <th className="pb-1.5">Coverage</th>
                    <th className="pb-1.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {scenes.map((s) => (
                    <tr key={`${s.selection_status}-${s.scene_id}`}>
                      <td className="py-2 font-mono text-[11px] text-slate-800">{s.scene_id}</td>
                      <td className="py-2 text-slate-700">{s.acquisition_date}</td>
                      <td className="py-2 font-mono text-slate-700">{s.cloud_cover}%</td>
                      <td className="py-2 font-mono text-slate-700">{s.spatial_coverage_pct}%</td>
                      <td className="py-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            s.selection_status.startsWith('SELECTED')
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {s.selection_status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!result ? (
          <div className="flex h-full min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-600/25 bg-white/70 p-8 text-center">
            <Satellite className="h-10 w-10 text-emerald-600/70" />
            <h3 className="mt-3 text-sm font-semibold text-slate-900">
              Ready to Execute Geospatial Change Pipeline
            </h3>
            <p className="mt-1 max-w-md text-xs text-slate-500">
              Toggle <strong>Use Live Element84 STAC</strong> for real Sentinel-2 L2A COGs or keep DEMO MODE for instant local GeoTIFF analysis.
            </p>
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
                <span>
                  Run #{result.run.id} Complete — {result.run.total_patches} Candidate Patches Extracted
                </span>
              </div>
              <span
                className={`rounded-full border px-3 py-1 text-[11px] font-semibold ${
                  result.run.data_source === 'LIVE_SENTINEL2_L2A'
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
                }`}
              >
                {result.run.data_source}
              </span>
            </div>

            {(result.run.t1_scene_id || result.run.t2_scene_id) && (
              <div className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-[11px] sm:grid-cols-2">
                <div>
                  <span className="font-semibold text-slate-600">T1 Scene ({result.run.t1_date}):</span>{' '}
                  <span className="font-mono text-slate-900">{result.run.t1_scene_id}</span>
                </div>
                <div>
                  <span className="font-semibold text-slate-600">T2 Scene ({result.run.t2_date}):</span>{' '}
                  <span className="font-mono text-slate-900">{result.run.t2_scene_id}</span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Affected Area</div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {result.run.total_area_ha.toFixed(2)} ha
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">High-Priority</div>
                <div className="mt-1 text-lg font-bold text-rose-600">
                  {result.run.high_priority_count}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Mean ΔNDVI</div>
                <div className="mt-1 font-mono text-lg font-bold text-amber-600">
                  {result.run.mean_dndvi.toFixed(4)}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <div className="text-slate-500">Cloud Cover (T1/T2)</div>
                <div className="mt-1 font-mono text-sm font-bold text-emerald-700">
                  {result.run.cloud_cover_t1}% / {result.run.cloud_cover_t2}%
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: `T1 RGB (${result.run.t1_date})`, src: resolveEvidenceUrl(result.run.evidence.t1_rgb) },
                { label: `T2 RGB (${result.run.t2_date})`, src: resolveEvidenceUrl(result.run.evidence.t2_rgb) },
                { label: 'ΔNDVI Heatmap', src: resolveEvidenceUrl(result.run.evidence.ndvi_diff) },
                { label: 'Change Mask', src: resolveEvidenceUrl(result.run.evidence.change_mask) },
              ].map((img) => (
                <div
                  key={img.label}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                >
                  <img src={img.src} alt={img.label} className="h-36 w-full object-cover" />
                  <div className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700">
                    {img.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
