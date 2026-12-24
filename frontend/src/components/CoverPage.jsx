import React, { useState } from 'react';
import {
  Trees,
  Satellite,
  Dna,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  Map as MapIcon,
  CheckCircle2,
  LayoutDashboard,
  Sliders,
  BellRing,
  History,
  ChevronLeft,
  ChevronRight,
  Compass,
  MousePointerClick,
  FileInput,
  BarChart3,
} from 'lucide-react';

const WALKTHROUGH_STEPS = [
  {
    id: 'dashboard',
    stepNum: 1,
    tabLabel: 'Dashboard',
    title: 'Forest Intelligence Dashboard',
    icon: LayoutDashboard,
    badge: 'Operational Overview',
    whatItDoes:
      'Aggregates monitored forest area, candidate disturbance alerts, estimated affected hectares, high-priority anomalies, and Forest DNA / Anomaly Hunter charts.',
    howToInteract:
      'Switch Areas of Interest (AOIs) from the top bar or click any row in Top Priority Candidate Detections to launch the Investigation Panel.',
    inputRequired: 'Selected AOI from the top selector (or global view across all AOIs).',
    outputInsight:
      'Real-time KPIs, Spatial Signature & Priority breakdowns, and ranked candidate alerts.',
  },
  {
    id: 'map',
    stepNum: 2,
    tabLabel: 'Geospatial Map',
    title: 'Interactive Map & Custom AOI Drawing',
    icon: MapIcon,
    badge: 'Leaflet + GeoJSON + Rasters',
    whatItDoes:
      'Renders Esri Satellite & Light Vector basemaps with AOI boundaries, priority-coded disturbance polygons, alert markers, and ΔNDVI / Change Mask overlays.',
    howToInteract:
      'Toggle geospatial layers, click any polygon to investigate, or click "Draw Polygon" to place vertices on the map and save your own custom forest AOI.',
    inputRequired: 'Layer toggles, AOI selection, or 3+ map clicks with an AOI name to save a custom boundary.',
    outputInsight:
      'Georeferenced disturbance footprints and custom monitoring boundaries stored in the database.',
  },
  {
    id: 'detect',
    stepNum: 3,
    tabLabel: 'Change Detection',
    title: 'Sentinel-2 L2A Change Pipeline',
    icon: Sliders,
    badge: 'LIVE STAC & DEMO Mode',
    whatItDoes:
      'Fetches Sentinel-2 L2A bands (B02–B12 + SCL) via Element84 STAC COGs (or DEMO GeoTIFFs), masks clouds/shadows, and computes ΔNDVI, ΔNDMI, and ΔNBR.',
    howToInteract:
      'Toggle "Use Live Element84 STAC", set T1/T2 dates, tune cloud cover and spectral thresholds, click "Check Scenes" to preview imagery, then "Run Detection".',
    inputRequired: 'Target AOI, Baseline (T1) & Target (T2) dates, max cloud %, and ΔNDVI/ΔNDMI/ΔNBR sliders.',
    outputInsight:
      'Discovered Sentinel-2 scene IDs, extracted disturbance polygons, and T1/T2 RGB + ΔNDVI + Change Mask evidence.',
  },
  {
    id: 'dna',
    stepNum: 4,
    tabLabel: 'Forest DNA & ML',
    title: 'Forest DNA & Anomaly Hunter',
    icon: Dna,
    badge: 'DBSCAN + Isolation Forest + LOF',
    whatItDoes:
      'Computes UTM patch morphology (area, compactness, elongation, nearest-neighbor distance) with DBSCAN clustering, then scores anomalies via Isolation Forest and LOF.',
    howToInteract:
      'Explore the Isolation Forest vs. LOF scatter plot, review the 4 spatial signature cards (Clustered, Linear, Fragmented, Dispersed), and click any matrix row.',
    inputRequired: 'Vectorized disturbance polygons generated from Sentinel-2 change detection runs.',
    outputInsight:
      'Spatial signature classification, DBSCAN cluster membership, and 0–100 composite anomaly priority score.',
  },
  {
    id: 'alerts',
    stepNum: 5,
    tabLabel: 'Smart Alerts',
    title: 'Smart Alerts & Investigation Panel',
    icon: BellRing,
    badge: 'Human-in-the-Loop Triage',
    whatItDoes:
      'Manages candidate disturbance alerts and opens a slide-over Investigation Panel with before/after imagery, spectral deltas, Forest DNA, and verification controls.',
    howToInteract:
      'Filter alerts by Priority, Spatial Signature, or Verification State; click any alert card to inspect evidence and submit ranger/analyst verification.',
    inputRequired: 'Alert filters and verification status (Field Verified, Under Investigation, False Positive) + notes.',
    outputInsight:
      'Auditable verification history ensuring all satellite detections receive human confirmation.',
  },
  {
    id: 'history',
    stepNum: 6,
    tabLabel: 'History',
    title: 'Monitoring History & Period Comparison',
    icon: History,
    badge: 'Temporal Trajectory',
    whatItDoes:
      'Tracks candidate disturbance area across monitoring runs and compares any two observation periods side-by-side.',
    howToInteract:
      'Review the temporal disturbance area chart, select Run A and Run B from the dropdowns, and click "Compare".',
    inputRequired: 'Two completed monitoring runs for comparison.',
    outputInsight:
      'Period-over-period delta in affected hectares, patch count, and mean NDVI shift.',
  },
];

export default function CoverPage({
  onEnterDashboard,
  onEnterMap,
  onEnterTab,
  summary,
  dataSource,
  health,
}) {
  const [activeStep, setActiveStep] = useState(0);
  const isLive = (dataSource?.mode || health?.mode) === 'LIVE';
  const kpis = summary?.kpis;
  const current = WALKTHROUGH_STEPS[activeStep];
  const StepIcon = current.icon;

  const features = [
    {
      icon: Satellite,
      title: 'Sentinel-2 L2A Ingestion',
      desc: 'Streams AOI-windowed COGs via Element84 STAC with SCL cloud masking and ΔNDVI, ΔNDMI, ΔNBR indices.',
      accent: 'text-emerald-600 bg-emerald-50 border-emerald-200/80',
    },
    {
      icon: Dna,
      title: 'Forest DNA Signatures',
      desc: 'Vectorizes disturbance patches in UTM coordinates and classifies Clustered, Linear, Fragmented & Dispersed patterns.',
      accent: 'text-teal-600 bg-teal-50 border-teal-200/80',
    },
    {
      icon: Sparkles,
      title: 'Forest Anomaly Hunter',
      desc: 'Combines Isolation Forest & Local Outlier Factor with spectral severity to prioritize high-risk anomalies.',
      accent: 'text-amber-600 bg-amber-50 border-amber-200/80',
    },
    {
      icon: ShieldCheck,
      title: 'Human-Verified Triage',
      desc: 'Treats every detection as a candidate disturbance with before/after imagery and ranger verification workflows.',
      accent: 'text-cyan-600 bg-cyan-50 border-cyan-200/80',
    },
  ];

  const handleOpenCurrentTab = () => {
    if (onEnterTab) {
      onEnterTab(current.id);
    } else if (current.id === 'map') {
      onEnterMap();
    } else {
      onEnterDashboard();
    }
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-[#f4f8f6] text-slate-900">
      {/* Subtle ambient botanical gradients */}
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-emerald-200/40 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 top-1/4 h-96 w-96 rounded-full bg-teal-200/35 blur-3xl" />

      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col justify-between px-6 py-8">
        {/* Top Header */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 shadow-md shadow-emerald-900/15">
              <Trees className="h-6 w-6 text-white" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-slate-900">
                Van<span className="text-emerald-600">Drishti</span>
              </span>
              <p className="text-[11px] text-slate-500">Geospatial Forest Intelligence</p>
            </div>
          </div>

          <div
            className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold shadow-xs ${
              isLive
                ? 'border-emerald-200 bg-white text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full animate-pulse ${
                isLive ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <span>{isLive ? 'LIVE SENTINEL-2 L2A' : 'DEMO MODE ACTIVE'}</span>
          </div>
        </header>

        {/* Hero Section */}
        <main className="my-auto py-10 space-y-12">
          <div className="mx-auto max-w-3xl text-center">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/20 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>AI-Powered Satellite Deforestation & Disturbance Monitoring</span>
            </div>

            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
              Forest Intelligence{' '}
              <span className="bg-gradient-to-r from-emerald-600 to-teal-600 bg-clip-text text-transparent">
                That Thinks Ahead
              </span>
            </h1>

            <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600">
              Detect canopy loss early using multi-temporal Sentinel-2 Level-2A imagery,
              extract spatial <strong className="text-slate-800">Forest DNA</strong> signatures,
              and prioritize candidate disturbances for rapid ranger verification.
            </p>

            {/* Primary CTAs */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={onEnterDashboard}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-emerald-900/15 transition hover:bg-emerald-700"
              >
                <span>Enter Intelligence Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>

              <button
                onClick={onEnterMap}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 shadow-xs transition hover:border-emerald-400 hover:text-emerald-700"
              >
                <MapIcon className="h-4 w-4 text-emerald-600" />
                <span>Explore Geospatial Map</span>
              </button>
            </div>

            {/* Live Metrics Strip */}
            {kpis && (
              <div className="mx-auto mt-10 grid max-w-2xl grid-cols-3 gap-3 rounded-2xl border border-emerald-900/10 bg-white/90 p-4 shadow-xs backdrop-blur-md">
                <div>
                  <div className="text-xs text-slate-500">Monitored Area</div>
                  <div className="mt-0.5 text-lg font-bold text-slate-900">
                    {kpis.monitored_forest_ha.toLocaleString()} ha
                  </div>
                </div>
                <div className="border-x border-slate-200">
                  <div className="text-xs text-slate-500">Active Forest AOIs</div>
                  <div className="mt-0.5 text-lg font-bold text-emerald-700">
                    {kpis.monitored_aois}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Candidate Alerts</div>
                  <div className="mt-0.5 text-lg font-bold text-amber-600">
                    {kpis.candidate_alerts}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* 4-Card Capability Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div
                  key={f.title}
                  className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-xs backdrop-blur-md transition hover:border-emerald-500/30 hover:shadow-md"
                >
                  <div className={`inline-flex rounded-xl border p-2.5 ${f.accent}`}>
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-slate-900">{f.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{f.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Guided Website Walkthrough Section */}
          <section
            aria-label="Guided Website Walkthrough"
            className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-br from-[#071a13] via-[#0a2319] to-[#06140f] p-6 text-emerald-50 shadow-2xl sm:p-8"
          >
            {/* Ambient dark-forest glow */}
            <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-emerald-500/15 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-1/3 h-64 w-64 rounded-full bg-teal-500/10 blur-3xl" />

            {/* Section Header */}
            <div className="relative flex flex-wrap items-center justify-between gap-4 border-b border-emerald-500/20 pb-5">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-300">
                  <Compass className="h-3.5 w-3.5" />
                  <span>Guided Website Walkthrough</span>
                </div>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-white">
                  Explore VanDrishti — See How It Works
                </h2>
                <p className="mt-1 text-xs text-emerald-200/70">
                  Step through all 6 operational modules or jump directly into any live workspace view.
                </p>
              </div>

              <button
                onClick={onEnterDashboard}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-[#04100b] shadow-lg shadow-emerald-950/50 transition hover:bg-emerald-400"
              >
                <span>Start Exploring</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Step Selector Pills */}
            <div className="relative mt-5 flex flex-wrap gap-2">
              {WALKTHROUGH_STEPS.map((s, idx) => {
                const Icon = s.icon;
                const isActive = idx === activeStep;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setActiveStep(idx)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-all ${
                      isActive
                        ? 'border-emerald-400/60 bg-emerald-500/20 text-white shadow-sm ring-1 ring-emerald-400/30'
                        : 'border-emerald-500/15 bg-white/5 text-emerald-100/70 hover:border-emerald-400/35 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-emerald-400 text-[#04100b]'
                          : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {s.stepNum}
                    </span>
                    <Icon className="h-3.5 w-3.5 text-emerald-300" />
                    <span>{s.tabLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Step Glassmorphic Card */}
            <div className="relative mt-6 grid grid-cols-1 gap-6 rounded-2xl border border-emerald-400/20 bg-white/[0.04] p-6 backdrop-blur-xl lg:grid-cols-12">
              {/* Left Summary Column */}
              <div className="flex flex-col justify-between space-y-4 lg:col-span-5">
                <div>
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-400/30 bg-emerald-500/15">
                      <StepIcon className="h-5 w-5 text-emerald-300" />
                    </div>
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                        Step {current.stepNum} of {WALKTHROUGH_STEPS.length} • {current.badge}
                      </span>
                      <h3 className="text-lg font-bold text-white">{current.title}</h3>
                    </div>
                  </div>
                  <p className="mt-4 text-sm leading-relaxed text-emerald-100/85">
                    {current.whatItDoes}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleOpenCurrentTab}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400/20 px-4 py-2 text-xs font-semibold text-emerald-200 ring-1 ring-emerald-400/40 transition hover:bg-emerald-400/30 hover:text-white"
                  >
                    <span>Open {current.tabLabel}</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Right Technical Breakdown Grid */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 lg:col-span-7">
                <div className="rounded-xl border border-emerald-500/20 bg-[#05120d]/80 p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    <MousePointerClick className="h-3.5 w-3.5" />
                    <span>How to Interact</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-100/80">
                    {current.howToInteract}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/20 bg-[#05120d]/80 p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                    <FileInput className="h-3.5 w-3.5" />
                    <span>Input Required</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-100/80">
                    {current.inputRequired}
                  </p>
                </div>

                <div className="rounded-xl border border-emerald-500/20 bg-[#05120d]/80 p-4">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
                    <BarChart3 className="h-3.5 w-3.5" />
                    <span>Output & Insight</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-100/80">
                    {current.outputInsight}
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Step Navigation Bar */}
            <div className="relative mt-5 flex items-center justify-between">
              <button
                type="button"
                onClick={() => setActiveStep((s) => Math.max(0, s - 1))}
                disabled={activeStep === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-white/5 px-3.5 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-white/10 disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Previous</span>
              </button>

              <div className="flex items-center gap-2">
                {WALKTHROUGH_STEPS.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Go to step ${s.stepNum}`}
                    onClick={() => setActiveStep(idx)}
                    className={`h-2 rounded-full transition-all ${
                      idx === activeStep
                        ? 'w-7 bg-emerald-400'
                        : 'w-2 bg-emerald-500/30 hover:bg-emerald-400/60'
                    }`}
                  />
                ))}
              </div>

              <button
                type="button"
                onClick={() =>
                  setActiveStep((s) => Math.min(WALKTHROUGH_STEPS.length - 1, s + 1))
                }
                disabled={activeStep === WALKTHROUGH_STEPS.length - 1}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/25 bg-white/5 px-3.5 py-2 text-xs font-semibold text-emerald-100 transition hover:bg-white/10 disabled:opacity-40"
              >
                <span>Next</span>
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </section>
        </main>

        {/* Footer */}
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-emerald-900/10 pt-4 text-xs text-slate-500">
          <span>VanDrishti v1.0 • Sentinel-2 L2A + Rasterio + GeoPandas + Scikit-Learn</span>
          <span>All detections are candidate disturbances requiring human verification</span>
        </footer>
      </div>
    </div>
  );
}
