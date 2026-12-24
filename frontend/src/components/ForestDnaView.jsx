import React from 'react';
import { Dna, Sparkles } from 'lucide-react';
import {
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  ZAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export default function ForestDnaView({ alerts, onSelectAlert }) {
  const scatterData = alerts
    .filter((a) => a.polygon)
    .map((a) => ({
      id: a.id,
      alert_code: a.alert_code,
      iso: Number(a.polygon.anomaly.isolation_forest_score.toFixed(3)),
      lof: Number(a.polygon.anomaly.lof_score.toFixed(3)),
      area: Number(a.estimated_area_ha.toFixed(2)),
      score: a.anomaly_score,
      signature: a.spatial_signature,
    }));

  return (
    <div className="space-y-6">
      <div data-tour="dna-charts" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Anomaly Hunter Scatter */}
        <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Forest Anomaly Hunter — Isolation Forest vs LOF
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Contextual anomaly scoring combining spectral drop, morphology, and spatial isolation
          </p>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <ScatterChart>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis
                  type="number"
                  dataKey="iso"
                  name="Isolation Forest"
                  domain={[0, 1]}
                  stroke="#475569"
                  fontSize={11}
                />
                <YAxis
                  type="number"
                  dataKey="lof"
                  name="LOF Score"
                  domain={[0, 1]}
                  stroke="#475569"
                  fontSize={11}
                />
                <ZAxis type="number" dataKey="area" range={[60, 400]} name="Area (ha)" />
                <Tooltip
                  cursor={{ strokeDasharray: '3 3' }}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#cbd5e1',
                    borderRadius: '10px',
                    color: '#0f172a',
                    fontSize: '12px',
                    boxShadow: '0 8px 20px -4px rgba(15,23,42,0.12)',
                  }}
                />
                <Scatter data={scatterData} fill="#059669" />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Spatial Signature Guide */}
        <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs space-y-3">
          <div className="flex items-center gap-2">
            <Dna className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Forest DNA — Spatial Disturbance Taxonomy
            </h3>
          </div>
          <p className="text-xs text-slate-600">
            Each vectorized polygon is characterized in projected UTM coordinates using DBSCAN clustering and shape morphology:
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
            {[
              {
                name: 'Clustered',
                color: 'border-emerald-200 bg-emerald-50/70 text-emerald-800',
                desc: 'DBSCAN cluster member with high local patch density — typical of active logging blocks or encroachment.',
              },
              {
                name: 'Linear',
                color: 'border-amber-200 bg-amber-50/70 text-amber-800',
                desc: 'High elongation (≥3.0x) & low compactness — characteristic of illegal haul roads or corridor cuts.',
              },
              {
                name: 'Fragmented',
                color: 'border-rose-200 bg-rose-50/70 text-rose-800',
                desc: 'Irregular perimeter & low Polsby-Popper compactness — edge degradation and selective felling.',
              },
              {
                name: 'Dispersed',
                color: 'border-sky-200 bg-sky-50/70 text-sky-800',
                desc: 'DBSCAN noise (-1) with large nearest-neighbor distance — isolated small clearings.',
              },
            ].map((item) => (
              <div key={item.name} className={`rounded-xl border p-3 ${item.color}`}>
                <div className="font-bold">{item.name}</div>
                <p className="mt-1 text-[11px] text-slate-700">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Full Forest DNA Feature Table */}
      <div
        data-tour="dna-table"
        className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs"
      >
        <h3 className="text-sm font-semibold text-slate-900">
          Extracted Forest DNA Feature Matrix
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="pb-2">Alert</th>
                <th className="pb-2">Signature</th>
                <th className="pb-2">Cluster</th>
                <th className="pb-2">Area (ha)</th>
                <th className="pb-2">Compactness</th>
                <th className="pb-2">Elongation</th>
                <th className="pb-2">NN Dist (m)</th>
                <th className="pb-2">Connectivity</th>
                <th className="pb-2">Anomaly Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {alerts
                .filter((a) => a.polygon)
                .slice(0, 15)
                .map((a) => {
                  const dna = a.polygon.forest_dna;
                  return (
                    <tr
                      key={a.id}
                      onClick={() => onSelectAlert(a.id)}
                      className="cursor-pointer hover:bg-emerald-50/70"
                    >
                      <td className="py-2.5 font-mono font-semibold text-emerald-700">
                        {a.alert_code}
                      </td>
                      <td className="py-2.5 font-medium text-slate-900">{dna.spatial_signature}</td>
                      <td className="py-2.5 font-mono text-slate-600">
                        {dna.dbscan_cluster_id >= 0 ? `#${dna.dbscan_cluster_id}` : 'Noise'}
                      </td>
                      <td className="py-2.5 font-mono text-slate-800">{dna.area_ha.toFixed(2)}</td>
                      <td className="py-2.5 font-mono text-slate-800">{dna.compactness.toFixed(3)}</td>
                      <td className="py-2.5 font-mono text-slate-800">{dna.elongation.toFixed(2)}x</td>
                      <td className="py-2.5 font-mono text-slate-800">{dna.nearest_neighbor_m.toFixed(0)}</td>
                      <td className="py-2.5 font-mono text-slate-800">{dna.connectivity_index.toFixed(2)}</td>
                      <td className="py-2.5 font-mono font-bold text-amber-700">
                        {a.anomaly_score}
                      </td>
                    </tr>
                  );
                })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
