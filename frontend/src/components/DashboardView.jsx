import React from 'react';
import {
  Trees,
  AlertTriangle,
  Flame,
  Maximize2,
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Play,
  HelpCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
} from 'recharts';

const SIG_COLORS = {
  Clustered: '#059669',
  Linear: '#d97706',
  Fragmented: '#e11d48',
  Dispersed: '#0284c7',
};

const PRIO_COLORS = {
  CRITICAL: '#e11d48',
  HIGH: '#ea580c',
  MEDIUM: '#d97706',
  LOW: '#059669',
};

export default function DashboardView({
  summary,
  onSelectAlert,
  onNavigate,
  onStartTour,
  loading,
}) {
  if (loading || !summary) {
    return (
      <div className="flex h-96 items-center justify-center">
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-900/10 bg-white px-6 py-4 text-sm text-slate-700 shadow-sm">
          <Activity className="h-5 w-5 animate-spin text-emerald-600" />
          <span>Loading VanDrishti Forest Intelligence...</span>
        </div>
      </div>
    );
  }

  const { kpis, processing_status, signature_breakdown, priority_breakdown, recent_detections } =
    summary;

  const cards = [
    {
      tourId: 'kpi-monitored',
      label: 'Monitored Forest Area',
      value: `${kpis.monitored_forest_ha.toLocaleString()} ha`,
      sub: `${kpis.monitored_aois} Active AOIs (India)`,
      icon: Trees,
      accent: 'text-emerald-600',
      iconBg: 'bg-emerald-50 border-emerald-200/70',
    },
    {
      tourId: 'kpi-alerts',
      label: 'Candidate Alerts',
      value: kpis.candidate_alerts,
      sub: `${kpis.pending_review} pending human review`,
      icon: AlertTriangle,
      accent: 'text-amber-600',
      iconBg: 'bg-amber-50 border-amber-200/70',
    },
    {
      tourId: 'kpi-area',
      label: 'Est. Affected Area',
      value: `${kpis.estimated_affected_ha.toFixed(2)} ha`,
      sub: 'Vectorized Sentinel-2 L2A patches',
      icon: Maximize2,
      accent: 'text-cyan-600',
      iconBg: 'bg-cyan-50 border-cyan-200/70',
    },
    {
      tourId: 'kpi-anomalies',
      label: 'High-Priority Anomalies',
      value: kpis.high_priority_anomalies,
      sub: 'Isolation Forest + LOF ranked',
      icon: Flame,
      accent: 'text-rose-600',
      iconBg: 'bg-rose-50 border-rose-200/70',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-emerald-900/10 bg-gradient-to-r from-emerald-50/90 via-white to-teal-50/70 p-6 shadow-sm">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>Engine Status: {processing_status.state}</span>
            <span className="text-emerald-900/25">•</span>
            <span className="text-slate-600">{processing_status.engine}</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-900">
            Operational Forest Disturbance Intelligence
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            All detections are candidate disturbances generated from multi-band Sentinel-2 L2A rasters ({processing_status.data_source}) and require analyst verification.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {onStartTour && (
            <button
              type="button"
              onClick={onStartTour}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-600/25 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-700 shadow-xs transition hover:border-emerald-400 hover:bg-emerald-50"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              <span>Take Dashboard Tour</span>
            </button>
          )}
          <button
            onClick={() => onNavigate('map')}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-emerald-300 hover:text-emerald-700"
          >
            Open Interactive Map
          </button>
          <button
            onClick={() => onNavigate('detect')}
            className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-emerald-900/15 transition hover:bg-emerald-700"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
            Run Change Detection
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              data-tour={c.tourId}
              className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs backdrop-blur-md transition hover:border-emerald-600/30 hover:shadow-md"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">{c.label}</span>
                <div className={`rounded-lg border p-1.5 ${c.iconBg}`}>
                  <Icon className={`h-4 w-4 ${c.accent}`} />
                </div>
              </div>
              <div className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                {c.value}
              </div>
              <div className="mt-1 text-[11px] text-slate-500">{c.sub}</div>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div data-tour="charts-section" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900">
            Forest DNA — Spatial Signature Distribution
          </h3>
          <p className="text-xs text-slate-500">
            DBSCAN & morphological classification of detected disturbance patches
          </p>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={signature_breakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="signature" stroke="#475569" fontSize={12} />
                <YAxis stroke="#475569" fontSize={12} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#cbd5e1',
                    borderRadius: '10px',
                    color: '#0f172a',
                    boxShadow: '0 8px 20px -4px rgba(15,23,42,0.12)',
                  }}
                />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {signature_breakdown.map((entry) => (
                    <Cell
                      key={entry.signature}
                      fill={SIG_COLORS[entry.signature] || '#059669'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs">
          <h3 className="text-sm font-semibold text-slate-900">
            Anomaly Hunter — Priority Breakdown
          </h3>
          <p className="text-xs text-slate-500">
            Candidate alerts ranked by Isolation Forest + LOF + spectral severity
          </p>
          <div className="mt-4 flex h-60 items-center justify-center">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={priority_breakdown}
                  dataKey="count"
                  nameKey="priority"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={88}
                  paddingAngle={4}
                >
                  {priority_breakdown.map((entry) => (
                    <Cell
                      key={entry.priority}
                      fill={PRIO_COLORS[entry.priority] || '#059669'}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#cbd5e1',
                    borderRadius: '10px',
                    color: '#0f172a',
                    boxShadow: '0 8px 20px -4px rgba(15,23,42,0.12)',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap justify-center gap-4 text-xs">
            {priority_breakdown.map((p) => (
              <div key={p.priority} className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: PRIO_COLORS[p.priority] }}
                />
                <span className="text-slate-700">
                  {p.priority}: <strong>{p.count}</strong>
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Detections Table */}
      <div
        data-tour="recent-detections"
        className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs"
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Top Priority Candidate Detections
            </h3>
            <p className="text-xs text-slate-500">
              Click any candidate alert to open the full Investigation Panel
            </p>
          </div>
          <button
            onClick={() => onNavigate('alerts')}
            className="flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:text-emerald-600"
          >
            View All Alerts <ArrowUpRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="pb-2.5 font-medium">Alert ID</th>
                <th className="pb-2.5 font-medium">AOI</th>
                <th className="pb-2.5 font-medium">Period</th>
                <th className="pb-2.5 font-medium">Area (ha)</th>
                <th className="pb-2.5 font-medium">Signature</th>
                <th className="pb-2.5 font-medium">Anomaly</th>
                <th className="pb-2.5 font-medium">Priority</th>
                <th className="pb-2.5 font-medium">Verification</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recent_detections.map((a) => (
                <tr
                  key={a.id}
                  onClick={() => onSelectAlert(a.id)}
                  className="cursor-pointer transition hover:bg-emerald-50/70"
                >
                  <td className="py-3 font-mono font-semibold text-emerald-700">
                    {a.alert_code}
                  </td>
                  <td className="py-3 font-medium text-slate-800">{a.aoi_name}</td>
                  <td className="py-3 text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {a.t1_date} → {a.t2_date}
                    </span>
                  </td>
                  <td className="py-3 font-medium text-slate-900">
                    {a.estimated_area_ha.toFixed(2)}
                  </td>
                  <td className="py-3 text-slate-700">{a.spatial_signature}</td>
                  <td className="py-3 font-mono font-bold text-slate-900">
                    {a.anomaly_score}
                  </td>
                  <td className="py-3">
                    <span
                      className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: `${PRIO_COLORS[a.priority_level]}18`,
                        color: PRIO_COLORS[a.priority_level],
                      }}
                    >
                      {a.priority_level}
                    </span>
                  </td>
                  <td className="py-3 text-[11px] font-medium text-amber-700">
                    {a.verification_status.replaceAll('_', ' ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
