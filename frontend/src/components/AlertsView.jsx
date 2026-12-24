import React, { useState } from 'react';
import { BellRing, Filter, MapPin, ChevronRight } from 'lucide-react';

const PRIO_BADGE = {
  CRITICAL: 'bg-rose-50 text-rose-700 ring-1 ring-rose-300',
  HIGH: 'bg-orange-50 text-orange-700 ring-1 ring-orange-300',
  MEDIUM: 'bg-amber-50 text-amber-700 ring-1 ring-amber-300',
  LOW: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-300',
};

export default function AlertsView({ alerts, onSelectAlert }) {
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sigFilter, setSigFilter] = useState('ALL');

  const filtered = alerts.filter((a) => {
    if (priorityFilter !== 'ALL' && a.priority_level !== priorityFilter) return false;
    if (statusFilter !== 'ALL' && a.verification_status !== statusFilter) return false;
    if (sigFilter !== 'ALL' && a.spatial_signature !== sigFilter) return false;
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div
        data-tour="alerts-filter"
        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white/95 p-4 shadow-xs"
      >
        <div className="flex items-center gap-2">
          <BellRing className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-bold text-slate-900">
            Smart Alert Engine ({filtered.length} candidate alerts)
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Filter className="h-3.5 w-3.5 text-emerald-600" />
          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-800"
          >
            <option value="ALL">All Priorities</option>
            <option value="CRITICAL">CRITICAL</option>
            <option value="HIGH">HIGH</option>
            <option value="MEDIUM">MEDIUM</option>
            <option value="LOW">LOW</option>
          </select>

          <select
            value={sigFilter}
            onChange={(e) => setSigFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-800"
          >
            <option value="ALL">All Signatures</option>
            <option value="Clustered">Clustered</option>
            <option value="Linear">Linear</option>
            <option value="Fragmented">Fragmented</option>
            <option value="Dispersed">Dispersed</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-slate-800"
          >
            <option value="ALL">All Verification States</option>
            <option value="CANDIDATE_PENDING_REVIEW">Pending Review</option>
            <option value="UNDER_INVESTIGATION">Under Investigation</option>
            <option value="FIELD_VERIFIED_DEFORESTATION">Verified Disturbance</option>
            <option value="FALSE_POSITIVE_SEASONAL">False Positive</option>
          </select>
        </div>
      </div>

      {/* Alert Cards */}
      <div
        data-tour="alerts-grid"
        className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
      >
        {filtered.map((a) => (
          <div
            key={a.id}
            onClick={() => onSelectAlert(a.id)}
            className="group cursor-pointer rounded-2xl border border-emerald-900/10 bg-white/95 p-4 shadow-xs transition hover:border-emerald-500/40 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="font-mono text-xs font-bold text-emerald-700">
                  {a.alert_code}
                </div>
                <div className="mt-0.5 text-sm font-semibold text-slate-900">
                  {a.aoi_name}
                </div>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  PRIO_BADGE[a.priority_level] || PRIO_BADGE.LOW
                }`}
              >
                {a.priority_level}
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-slate-200/80 bg-slate-50 p-2.5 text-center text-xs">
              <div>
                <div className="text-[10px] text-slate-500">Area</div>
                <div className="font-semibold text-slate-900">
                  {a.estimated_area_ha.toFixed(2)} ha
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Anomaly</div>
                <div className="font-mono font-bold text-amber-700">
                  {a.anomaly_score}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Signature</div>
                <div className="font-semibold text-emerald-700">
                  {a.spatial_signature}
                </div>
              </div>
            </div>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
              <span className="flex items-center gap-1">
                <MapPin className="h-3 w-3 text-emerald-600" />
                {a.coordinates.lat.toFixed(4)}, {a.coordinates.lon.toFixed(4)}
              </span>
              <span className="flex items-center gap-0.5 font-semibold text-emerald-700 group-hover:translate-x-0.5 transition">
                Inspect <ChevronRight className="h-3.5 w-3.5" />
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
