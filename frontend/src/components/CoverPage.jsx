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
} from 'lucide-react';

export default function CoverPage({ onEnterDashboard, onEnterMap, summary, dataSource, health }) {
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
        <main className="my-auto py-12">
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
          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
