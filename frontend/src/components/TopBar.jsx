import React from 'react';
import {
  Trees,
  LayoutDashboard,
  Map as MapIcon,
  Sliders,
  Dna,
  BellRing,
  History,
  Satellite,
  ShieldAlert,
  HelpCircle,
} from 'lucide-react';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'map', label: 'Geospatial Map', icon: MapIcon },
  { id: 'detect', label: 'Change Detection', icon: Sliders },
  { id: 'dna', label: 'Forest DNA & ML', icon: Dna },
  { id: 'alerts', label: 'Smart Alerts', icon: BellRing },
  { id: 'history', label: 'History', icon: History },
];

export default function TopBar({
  activeTab,
  setActiveTab,
  onShowCover,
  onStartTour,
  aois,
  selectedAoiId,
  setSelectedAoiId,
  health,
  dataSource,
  pendingCount,
}) {
  const isLive = (dataSource?.mode || health?.mode) === 'LIVE';
  return (
    <header className="sticky top-0 z-40 border-b border-emerald-900/10 bg-white/85 backdrop-blur-xl shadow-xs">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-3">
        {/* Brand */}
        <button
          type="button"
          onClick={onShowCover}
          title="Back to Cover Page"
          className="flex items-center gap-3 text-left transition hover:opacity-85"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 shadow-md shadow-emerald-900/15">
            <Trees className="h-6 w-6 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-slate-900">
                Van<span className="text-emerald-600">Drishti</span>
              </h1>
              <span className="rounded-full border border-emerald-600/20 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                v1.0 MVP
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Forest Intelligence That Thinks Ahead
            </p>
          </div>
        </button>

        {/* Navigation */}
        <nav className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-white text-emerald-700 shadow-sm ring-1 ring-emerald-600/15'
                    : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
                {item.id === 'alerts' && pendingCount > 0 && (
                  <span className="ml-1 rounded-full bg-amber-100 px-1.5 py-0.2 text-[10px] font-semibold text-amber-800 ring-1 ring-amber-300/60">
                    {pendingCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* AOI Selector & Status */}
        <div className="flex items-center gap-2.5">
          <div
            data-tour="aoi-selector"
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 shadow-xs"
          >
            <Satellite className="h-3.5 w-3.5 text-emerald-600" />
            <select
              value={selectedAoiId || ''}
              onChange={(e) => setSelectedAoiId(Number(e.target.value))}
              aria-label="Select Area of Interest"
              className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none"
            >
              {aois.map((a) => (
                <option key={a.id} value={a.id} className="bg-white text-slate-800">
                  {a.name} ({a.state})
                </option>
              ))}
            </select>
          </div>

          <div
            title={health?.note || 'Candidate detections require human verification'}
            className={`hidden items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold xl:flex ${
              isLive
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <ShieldAlert className={`h-3.5 w-3.5 ${isLive ? 'text-emerald-600' : 'text-amber-600'}`} />
            <span>{isLive ? 'LIVE SATELLITE DATA' : 'DEMO MODE'}</span>
            <span className={`h-1.5 w-1.5 rounded-full animate-pulse ${isLive ? 'bg-emerald-500' : 'bg-amber-500'}`} />
          </div>

          {onStartTour && (
            <button
              type="button"
              onClick={onStartTour}
              title="Take Platform Tour"
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-slate-200 bg-white text-emerald-700 shadow-xs transition hover:border-emerald-400 hover:bg-emerald-50"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
