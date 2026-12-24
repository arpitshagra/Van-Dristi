import React from 'react';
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
  Info,
  Layers,
  MapPin,
  GitCompare,
} from 'lucide-react';

const GUIDE_SECTIONS = [
  {
    num: '01',
    name: 'Dashboard',
    subtitle: 'Operational Forest Intelligence Overview',
    icon: LayoutDashboard,
    purpose:
      'Provides a unified command view of monitored forest ranges so analysts can immediately assess canopy risk, active candidate alerts, and overall ML triage status.',
    instruction:
      'Click on Dashboard in the top navigation bar (or "Enter Intelligence Dashboard" above) to inspect live monitoring metrics across all Areas of Interest.',
    whatYouCanDo:
      'Switch between Areas of Interest from the top bar, review Spatial Signature and Priority distributions, and click any row in Top Priority Candidate Detections to open the Investigation Panel.',
    outputs:
      'Monitored Forest Area (ha), Candidate Alerts count, Estimated Affected Area (ha), High-Priority Anomalies, and ranked detection records.',
    previewType: 'dashboard',
  },
  {
    num: '02',
    name: 'Geospatial Map',
    subtitle: 'Interactive Satellite & Custom AOI Canvas',
    icon: MapIcon,
    purpose:
      'Transforms spectral detections into georeferenced spatial footprints so teams can see exactly where canopy loss is occurring relative to forest boundaries and terrain.',
    instruction:
      'Click on Geospatial Map in the top navigation bar to visualize forest disturbance candidates across your selected Area of Interest.',
    whatYouCanDo:
      'Switch between Esri Satellite and Light Vector basemaps, toggle AOI Boundaries, Disturbance Polygons, Alert Centroid Markers, ΔNDVI Heatmap, and Vegetation Change Mask layers, or click "Draw Polygon" to define and save a custom forest AOI.',
    outputs:
      'Color-coded priority polygons, interactive centroid popups, custom saved AOI boundaries, and direct click-through to the Investigation Panel.',
    previewType: 'map',
  },
  {
    num: '03',
    name: 'Change Detection',
    subtitle: 'Sentinel-2 Level-2A Multi-Temporal Pipeline',
    icon: Sliders,
    purpose:
      'Automates cloud-masked satellite differencing between two observation dates to isolate genuine vegetation loss from seasonal noise or cloud cover.',
    instruction:
      'Click on Change Detection in the top navigation bar to configure observation dates, spectral thresholds, and run a new satellite analysis.',
    whatYouCanDo:
      'Toggle between Live Element84 STAC (real Sentinel-2 L2A COGs) and DEMO mode, select Baseline (T1) and Target (T2) dates, tune Max Cloud Cover (%), ΔNDVI, ΔNDMI, ΔNBR, and Minimum Patch Area (ha) sliders, preview scenes via "Check Scenes", and click "Run Detection".',
    outputs:
      'Discovered Sentinel-2 scene IDs, cloud coverage percentages, vectorized disturbance patches, and four visual evidence layers (T1 RGB, T2 RGB, ΔNDVI Heatmap, Change Mask).',
    previewType: 'detect',
  },
  {
    num: '04',
    name: 'Forest DNA & ML',
    subtitle: 'Spatial Morphology & Anomaly Hunter',
    icon: Dna,
    purpose:
      'Goes beyond pixel-level NDVI drops by characterizing the geometric shape and spatial clustering of each patch—helping distinguish illegal logging corridors or encroachment blocks from isolated natural clearings.',
    instruction:
      'Click on Forest DNA & ML in the top navigation bar to inspect DBSCAN spatial signatures and Isolation Forest / LOF anomaly rankings.',
    whatYouCanDo:
      'Analyze the Isolation Forest vs. Local Outlier Factor (LOF) scatter plot, review the spatial taxonomy (Clustered, Linear, Fragmented, Dispersed), and click any row in the Forest DNA Feature Matrix to investigate that patch.',
    outputs:
      'Projected UTM patch area, compactness, elongation, nearest-neighbor distance, connectivity index, DBSCAN cluster ID, and composite 0–100 anomaly scores.',
    previewType: 'dna',
  },
  {
    num: '05',
    name: 'Smart Alerts',
    subtitle: 'Structured Triage & Field Verification Panel',
    icon: BellRing,
    purpose:
      'Converts raw ML detections into accountable, human-verified alerts so forest rangers and GIS analysts can confirm real deforestation and filter out false positives.',
    instruction:
      'Click on Smart Alerts in the top navigation bar to filter candidate alerts and open the slide-over Investigation Panel.',
    whatYouCanDo:
      'Filter alerts by Priority (CRITICAL, HIGH, MEDIUM, LOW), Spatial Signature, or Verification State; click any alert to inspect before/after imagery and spectral indices, then update its verification status and ranger notes.',
    outputs:
      'Structured alert IDs, coordinates, anomaly scores, and persistent human verification records (Field Verified Disturbance, Under Investigation, False Positive, or Pending Review).',
    previewType: 'alerts',
  },
  {
    num: '06',
    name: 'History',
    subtitle: 'Temporal Trajectory & Period Comparison',
    icon: History,
    purpose:
      'Enables longitudinal tracking of forest health so teams can measure whether disturbance activity is accelerating, stabilizing, or shifting across monitoring windows.',
    instruction:
      'Click on History in the top navigation bar to view temporal disturbance trends and compare any two completed monitoring runs.',
    whatYouCanDo:
      'Inspect the Temporal Disturbance & Canopy Trajectory area chart for the active AOI, select any two runs (Run A vs. Run B) from the dropdowns, and click "Compare".',
    outputs:
      'Period-over-period deltas in affected hectares, extracted patch counts, and mean NDVI shifts.',
    previewType: 'history',
  },
];

function SectionVisualPreview({ type }) {
  if (type === 'dashboard') {
    return (
      <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 text-[11px] text-slate-500">
          <span className="font-mono font-semibold text-emerald-700">VIEW // DASHBOARD</span>
          <span>Live KPI & Chart Summary</span>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="text-[10px] text-slate-500">Monitored Forest</div>
            <div className="mt-1 text-base font-bold text-slate-900">19,410 ha</div>
          </div>
          <div className="rounded-xl border border-slate-200/80 bg-slate-50 p-3">
            <div className="text-[10px] text-slate-500">High-Priority Anomalies</div>
            <div className="mt-1 text-base font-bold text-rose-600">Isolation Forest + LOF</div>
          </div>
        </div>
        <div className="mt-3 flex items-end gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3">
          {[45, 80, 60, 35].map((h, i) => (
            <div key={i} className="flex-1 space-y-1 text-center">
              <div
                className="mx-auto w-full rounded-t-md bg-gradient-to-t from-emerald-600 to-emerald-400"
                style={{ height: `${h * 0.6}px` }}
              />
              <span className="block text-[9px] font-medium text-slate-500">
                {['Clustered', 'Linear', 'Fragmented', 'Dispersed'][i]}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'map') {
    return (
      <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 text-[11px] text-slate-500">
          <span className="font-mono font-semibold text-emerald-700">VIEW // GEOSPATIAL MAP</span>
          <span className="inline-flex items-center gap-1">
            <Layers className="h-3 w-3 text-emerald-600" /> Esri Satellite + Overlays
          </span>
        </div>
        <div className="relative mt-4 h-44 overflow-hidden rounded-xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-[#edf6f2] to-teal-50 p-4">
          <div className="h-full w-full rounded-lg border-2 border-dashed border-emerald-500/60 p-3">
            <div className="flex items-center justify-between text-[10px] text-emerald-800">
              <span className="font-semibold">AOI Boundary (GeoJSON)</span>
              <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-700">
                Draw Polygon Ready
              </span>
            </div>
            <div className="mt-4 flex items-center gap-5 px-3">
              <div className="h-10 w-14 rounded-md border border-rose-500 bg-rose-500/20" />
              <div className="h-4 w-20 -rotate-12 rounded-sm border border-amber-500 bg-amber-500/25" />
              <div className="h-7 w-7 rounded-full border border-emerald-600 bg-emerald-500/25" />
            </div>
          </div>
          <div className="absolute bottom-2.5 right-3 rounded-md border border-slate-200 bg-white/90 px-2 py-1 text-[10px] font-medium text-slate-700 shadow-xs">
            ΔNDVI Heatmap • Change Mask
          </div>
        </div>
      </div>
    );
  }

  if (type === 'detect') {
    return (
      <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 text-[11px] text-slate-500">
          <span className="font-mono font-semibold text-emerald-700">PIPELINE // SENTINEL-2 L2A</span>
          <span>Element84 STAC / Demo</span>
        </div>
        <div className="mt-4 grid grid-cols-4 gap-2 text-center text-[10px]">
          {[
            { label: 'T1 RGB', bg: 'from-emerald-200 to-emerald-400' },
            { label: 'T2 RGB', bg: 'from-emerald-200 to-amber-300' },
            { label: 'ΔNDVI', bg: 'from-rose-300 to-amber-200' },
            { label: 'Mask', bg: 'from-rose-400 to-slate-200' },
          ].map((tile) => (
            <div key={tile.label} className="overflow-hidden rounded-lg border border-slate-200">
              <div className={`h-16 bg-gradient-to-br ${tile.bg}`} />
              <div className="bg-slate-50 py-1 font-medium text-slate-700">{tile.label}</div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-[10px] text-slate-700">
          <span>SCL Cloud Mask: ON</span>
          <span>ΔNDVI ≤ -0.18</span>
          <span>ΔNBR ≤ -0.15</span>
        </div>
      </div>
    );
  }

  if (type === 'dna') {
    return (
      <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 text-[11px] text-slate-500">
          <span className="font-mono font-semibold text-emerald-700">ML ENGINE // FOREST DNA</span>
          <span>DBSCAN + Isolation Forest + LOF</span>
        </div>
        <div className="mt-4 space-y-2 text-[11px]">
          {[
            { sig: 'Linear Corridor', meta: 'Elongation 4.2x • Compactness 0.31', score: '86.4' },
            { sig: 'Clustered Block', meta: 'DBSCAN #0 • Density 3 patches/km²', score: '79.1' },
            { sig: 'Fragmented Edge', meta: 'NN Dist 145 m • Connectivity 1.82', score: '64.8' },
          ].map((row) => (
            <div
              key={row.sig}
              className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2"
            >
              <div>
                <div className="font-semibold text-slate-900">{row.sig}</div>
                <div className="text-[10px] text-slate-500">{row.meta}</div>
              </div>
              <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono font-bold text-amber-800">
                {row.score}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (type === 'alerts') {
    return (
      <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-sm">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 text-[11px] text-slate-500">
          <span className="font-mono font-semibold text-emerald-700">TRIAGE // SMART ALERTS</span>
          <span>Human-in-the-Loop</span>
        </div>
        <div className="mt-4 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-mono font-bold text-emerald-700">VD-2026-0001</span>
            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
              CRITICAL
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
            <MapPin className="h-3.5 w-3.5 text-emerald-600" />
            <span>11.68520, 76.24510 • Candidate Pending Review</span>
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1 text-[10px]">
            <div className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 font-medium text-emerald-800">
              Field Verified Disturbance
            </div>
            <div className="rounded border border-slate-200 bg-white px-2.5 py-1.5 text-slate-600">
              False Positive (Seasonal)
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-emerald-900/10 bg-white/95 p-5 shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3 text-[11px] text-slate-500">
        <span className="font-mono font-semibold text-emerald-700">ANALYTICS // MONITORING HISTORY</span>
        <span className="inline-flex items-center gap-1">
          <GitCompare className="h-3 w-3 text-emerald-600" /> Period Comparison
        </span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center text-[11px]">
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="text-[10px] text-slate-500">Run A (T1→T2)</div>
          <div className="mt-1 font-mono font-bold text-slate-900">12.4 ha</div>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-3">
          <div className="text-[10px] text-amber-700">Period Delta</div>
          <div className="mt-1 font-mono font-bold text-amber-800">+3.2 ha</div>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div className="text-[10px] text-slate-500">Run B (T1→T2)</div>
          <div className="mt-1 font-mono font-bold text-slate-900">15.6 ha</div>
        </div>
      </div>
    </div>
  );
}

export default function CoverPage({
  onEnterDashboard,
  onEnterMap,
  summary,
  dataSource,
  health,
}) {
  const isLive = (dataSource?.mode || health?.mode) === 'LIVE';
  const kpis = summary?.kpis;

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
        <main className="my-auto py-10 space-y-14">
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

          {/* Long-Form Vertical Guided Website Walkthrough (Light CoverPage Theme) */}
          <section
            aria-label="Explore VanDrishti — See How It Works"
            className="border-t border-emerald-900/10 pt-14"
          >
            {/* Section Title */}
            <div className="mx-auto max-w-3xl text-center">
              <div className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
                Guided Platform Documentation
              </div>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
                Explore VanDrishti — See How It Works
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Follow this end-to-end guide to understand how each module in VanDrishti
                processes Sentinel-2 satellite observations, characterizes spatial disturbance
                patterns, and supports human-verified forest protection.
              </p>
            </div>

            {/* Continuous Vertical Alternating Sections */}
            <div className="mt-12 divide-y divide-emerald-900/10">
              {GUIDE_SECTIONS.map((sec, idx) => {
                const Icon = sec.icon;
                const isReversed = idx % 2 === 1;
                return (
                  <div
                    key={sec.num}
                    className="grid grid-cols-1 items-center gap-8 py-10 first:pt-2 last:pb-2 lg:grid-cols-12"
                  >
                    {/* Text Column */}
                    <div
                      className={`space-y-4 lg:col-span-6 ${
                        isReversed ? 'lg:order-2' : 'lg:order-1'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                            Module {sec.num} • {sec.subtitle}
                          </div>
                          <h3 className="text-xl font-bold text-slate-900">{sec.name}</h3>
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-slate-700">
                        {sec.purpose}
                      </p>

                      <div className="border-l-2 border-emerald-600/70 pl-4 text-xs leading-relaxed text-slate-700">
                        <span className="font-semibold text-slate-900">How to access: </span>
                        {sec.instruction}
                      </div>

                      <div className="space-y-2 text-xs leading-relaxed text-slate-600">
                        <p>
                          <strong className="text-emerald-800">What you can do: </strong>
                          {sec.whatYouCanDo}
                        </p>
                        <p>
                          <strong className="text-teal-800">Insights & outputs: </strong>
                          {sec.outputs}
                        </p>
                      </div>
                    </div>

                    {/* Visual Preview Column */}
                    <div
                      className={`lg:col-span-6 ${
                        isReversed ? 'lg:order-1' : 'lg:order-2'
                      }`}
                    >
                      <SectionVisualPreview type={sec.previewType} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Subtle Research Prototype Disclaimer */}
            <div className="mt-10 flex items-start gap-2.5 border-t border-emerald-900/10 pt-6 text-xs text-slate-500">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <p>
                <strong className="text-slate-700">Research Prototype Notice:</strong>{' '}
                VanDrishti is a functional geospatial AI research prototype built for
                demonstration and evaluation, not a final production-ready system. All
                satellite-derived detections represent candidate disturbances requiring
                human analyst and field-officer verification.
              </p>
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
