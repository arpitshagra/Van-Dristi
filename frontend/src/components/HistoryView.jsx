import React, { useState, useEffect } from 'react';
import { History, GitCompare } from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { api } from '../api/client';

export default function HistoryView({ runs, selectedAoiId }) {
  const [timeline, setTimeline] = useState([]);
  const [runA, setRunA] = useState('');
  const [runB, setRunB] = useState('');
  const [comparison, setComparison] = useState(null);

  useEffect(() => {
    api.getTimeline(selectedAoiId).then((res) => setTimeline(res.timeline || []));
  }, [selectedAoiId, runs]);

  useEffect(() => {
    if (runs.length >= 2) {
      setRunA(runs[runs.length - 1].id);
      setRunB(runs[0].id);
    }
  }, [runs]);

  const handleCompare = async () => {
    if (!runA || !runB) return;
    const res = await api.compareRuns(runA, runB);
    setComparison(res);
  };

  return (
    <div className="space-y-6">
      {/* Timeline Chart */}
      <div
        data-tour="history-chart"
        className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Temporal Disturbance & Canopy Trajectory
          </h2>
        </div>
        <p className="mt-0.5 text-xs text-slate-500">
          Estimated candidate disturbance area (ha) across Sentinel-2 L2A monitoring runs
        </p>

        <div className="mt-4 h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={timeline}>
              <defs>
                <linearGradient id="areaGradLight" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#059669" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="period" stroke="#475569" fontSize={11} />
              <YAxis stroke="#475569" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#ffffff',
                  borderColor: '#cbd5e1',
                  borderRadius: '10px',
                  color: '#0f172a',
                  boxShadow: '0 8px 20px -4px rgba(15,23,42,0.12)',
                }}
              />
              <Area
                type="monotone"
                dataKey="total_area_ha"
                name="Affected Area (ha)"
                stroke="#059669"
                fill="url(#areaGradLight)"
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Period Comparison */}
      <div
        data-tour="history-compare"
        className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <GitCompare className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">
              Compare Observation Periods
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <select
              value={runA}
              onChange={(e) => setRunA(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-900"
            >
              {runs.map((r) => (
                <option key={r.id} value={r.id}>
                  Run #{r.id}: {r.aoi_name} ({r.t1_date} → {r.t2_date})
                </option>
              ))}
            </select>
            <span className="font-medium text-emerald-700">vs</span>
            <select
              value={runB}
              onChange={(e) => setRunB(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-slate-900"
            >
              {runs.map((r) => (
                <option key={r.id} value={r.id}>
                  Run #{r.id}: {r.aoi_name} ({r.t1_date} → {r.t2_date})
                </option>
              ))}
            </select>
            <button
              onClick={handleCompare}
              className="rounded-lg bg-emerald-600 px-3.5 py-1.5 font-semibold text-white hover:bg-emerald-700"
            >
              Compare
            </button>
          </div>
        </div>

        {comparison && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="font-semibold text-emerald-700">
                Run #{comparison.run_a.id} ({comparison.run_a.t1_date} → {comparison.run_a.t2_date})
              </div>
              <div className="mt-2 space-y-1 text-slate-700">
                <div>Patches: {comparison.run_a.total_patches}</div>
                <div>Affected Area: {comparison.run_a.total_area_ha} ha</div>
                <div>Mean NDVI T2: {comparison.run_a.mean_ndvi_t2}</div>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="font-semibold text-amber-800">Period-over-Period Delta</div>
              <div className="mt-2 space-y-1 text-slate-900">
                <div>
                  Area Change:{' '}
                  <strong className="font-mono">
                    {comparison.delta.area_ha_change >= 0 ? '+' : ''}
                    {comparison.delta.area_ha_change} ha
                  </strong>
                </div>
                <div>
                  Patch Count Change:{' '}
                  <strong className="font-mono">
                    {comparison.delta.patch_count_change >= 0 ? '+' : ''}
                    {comparison.delta.patch_count_change}
                  </strong>
                </div>
                <div>
                  NDVI Shift:{' '}
                  <strong className="font-mono">{comparison.delta.mean_ndvi_shift}</strong>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="font-semibold text-emerald-700">
                Run #{comparison.run_b.id} ({comparison.run_b.t1_date} → {comparison.run_b.t2_date})
              </div>
              <div className="mt-2 space-y-1 text-slate-700">
                <div>Patches: {comparison.run_b.total_patches}</div>
                <div>Affected Area: {comparison.run_b.total_area_ha} ha</div>
                <div>Mean NDVI T2: {comparison.run_b.mean_ndvi_t2}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
