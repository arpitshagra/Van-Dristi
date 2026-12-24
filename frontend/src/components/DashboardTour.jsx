import React, { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight, X, Sparkles, CheckCircle2 } from 'lucide-react';

export const getTourStorageKey = (tab) => `vandrishti_tour_done_${tab}`;

const TAB_TOUR_STEPS = {
  dashboard: [
    {
      id: 'welcome',
      target: null,
      title: 'Welcome to VanDrishti Dashboard — Your Forest Intelligence Command Center.',
      description:
        'Take a quick tour of the Dashboard KPIs, Forest DNA & Anomaly Hunter charts, and candidate alert triage tools.',
    },
    {
      id: 'aoi-selector',
      target: '[data-tour="aoi-selector"]',
      title: 'Area of Interest (AOI) Selector',
      description:
        'Switch between monitored Indian forest ranges—or any custom polygon you draw on the Geospatial Map—to focus your monitoring workflow.',
    },
    {
      id: 'kpi-monitored',
      target: '[data-tour="kpi-monitored"]',
      title: 'Monitored Forest Area',
      description:
        'Displays the total forest hectares currently under active Sentinel-2 Level-2A surveillance across all configured AOIs.',
    },
    {
      id: 'kpi-alerts',
      target: '[data-tour="kpi-alerts"]',
      title: 'Candidate Disturbance Alerts',
      description:
        'Tracks every vectorized vegetation-loss patch detected by the pipeline. All detections are treated as candidates requiring human verification.',
    },
    {
      id: 'kpi-area',
      target: '[data-tour="kpi-area"]',
      title: 'Estimated Affected Hectares',
      description:
        'Sums the projected UTM polygon area (in hectares) of all detected disturbance patches across your monitoring runs.',
    },
    {
      id: 'kpi-anomalies',
      target: '[data-tour="kpi-anomalies"]',
      title: 'High-Priority Anomalies',
      description:
        'Counts CRITICAL and HIGH priority detections ranked by our Isolation Forest + Local Outlier Factor (LOF) ML engine and spectral drop severity.',
    },
    {
      id: 'charts-section',
      target: '[data-tour="charts-section"]',
      title: 'Forest DNA & Anomaly Hunter Visualizations',
      description:
        'Left: DBSCAN & morphological spatial signatures (Clustered, Linear, Fragmented, Dispersed). Right: Priority breakdown across CRITICAL, HIGH, MEDIUM, and LOW alerts.',
    },
    {
      id: 'recent-detections',
      target: '[data-tour="recent-detections"]',
      title: 'Top Priority Candidate Detections & Investigation Panel',
      description:
        'Click any row in this table to open the slide-over Investigation Panel—inspecting before/after imagery, ΔNDVI/ΔNDMI/ΔNBR indices, Forest DNA metrics, and field verification controls.',
    },
  ],
  map: [
    {
      id: 'map-controls',
      target: '[data-tour="map-controls"]',
      title: 'Map Layers & Custom Polygon Drawing',
      description:
        'Switch between Esri Satellite and Light Vector basemaps, toggle ΔNDVI / Change Mask overlays, or click "Draw Polygon" to define and save your own custom forest AOI.',
    },
    {
      id: 'map-canvas',
      target: '[data-tour="map-canvas"]',
      title: 'Interactive Satellite Map Canvas',
      description:
        'Inspect AOI boundaries, color-coded disturbance polygons, and alert markers directly over satellite imagery. Click any polygon to open its Investigation Panel.',
    },
  ],
  detect: [
    {
      id: 'detect-form',
      target: '[data-tour="detect-form"]',
      title: 'Sentinel-2 L2A Pipeline & STAC Controls',
      description:
        'Toggle Live Element84 STAC (real Sentinel-2 L2A COGs) or DEMO mode, pick Baseline (T1) and Target (T2) dates, tune cloud and ΔNDVI/ΔNDMI/ΔNBR thresholds, and run detection.',
    },
    {
      id: 'detect-output',
      target: '[data-tour="detect-output"]',
      title: 'Scene Discovery & Visual Evidence',
      description:
        'Preview discovered Sentinel-2 scenes with "Check Scenes", then inspect extracted patch counts, cloud coverage, and T1/T2 RGB + ΔNDVI + Change Mask evidence layers.',
    },
  ],
  dna: [
    {
      id: 'dna-charts',
      target: '[data-tour="dna-charts"]',
      title: 'Anomaly Hunter Scatter & Spatial Taxonomy',
      description:
        'Visualize Isolation Forest vs. Local Outlier Factor (LOF) scores and explore how DBSCAN classifies Clustered, Linear, Fragmented, and Dispersed disturbance shapes.',
    },
    {
      id: 'dna-table',
      target: '[data-tour="dna-table"]',
      title: 'Forest DNA Feature Matrix',
      description:
        'Review projected UTM area, compactness, elongation, nearest-neighbor distance, connectivity index, and DBSCAN cluster IDs for every detected patch.',
    },
  ],
  alerts: [
    {
      id: 'alerts-filter',
      target: '[data-tour="alerts-filter"]',
      title: 'Smart Alert Engine Filters',
      description:
        'Filter candidate alerts by Priority (CRITICAL–LOW), Spatial Signature, or Verification State to focus ranger and analyst triage.',
    },
    {
      id: 'alerts-grid',
      target: '[data-tour="alerts-grid"]',
      title: 'Candidate Alert Queue & Verification',
      description:
        'Click any alert card to open the Investigation Panel, review satellite evidence, and record field-verified deforestation or false-positive status.',
    },
  ],
  history: [
    {
      id: 'history-chart',
      target: '[data-tour="history-chart"]',
      title: 'Temporal Disturbance Trajectory',
      description:
        'Track estimated affected hectares across sequential Sentinel-2 L2A monitoring runs for the selected Area of Interest.',
    },
    {
      id: 'history-compare',
      target: '[data-tour="history-compare"]',
      title: 'Compare Observation Periods',
      description:
        'Select any two completed runs (Run A vs. Run B) to compute period-over-period deltas in affected area, patch count, and mean NDVI shift.',
    },
  ],
};

const TAB_LABELS = {
  dashboard: 'Dashboard',
  map: 'Geospatial Map',
  detect: 'Change Detection',
  dna: 'Forest DNA & ML',
  alerts: 'Smart Alerts',
  history: 'History',
};

export default function DashboardTour({ open, onClose, activeTab }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState(null);

  const steps = TAB_TOUR_STEPS[activeTab] || [];
  const step = steps[stepIndex] || steps[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === steps.length - 1;

  const updateTargetRect = useCallback(() => {
    if (!open || !step?.target) {
      setRect(null);
      return;
    }
    const el = document.querySelector(step.target);
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: r.height,
    });
  }, [open, step]);

  // Reset step index whenever the tab changes or the tour opens
  useEffect(() => {
    setStepIndex(0);
  }, [activeTab, open]);

  useEffect(() => {
    if (!open || !step) return;

    const scrollTimer = setTimeout(() => {
      if (step.target) {
        const el = document.querySelector(step.target);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
        }
      }
    }, 100);

    const measureTimer = setTimeout(updateTargetRect, 280);
    window.addEventListener('resize', updateTargetRect);
    window.addEventListener('scroll', updateTargetRect, true);

    return () => {
      clearTimeout(scrollTimer);
      clearTimeout(measureTimer);
      window.removeEventListener('resize', updateTargetRect);
      window.removeEventListener('scroll', updateTargetRect, true);
    };
  }, [open, stepIndex, step, updateTargetRect]);

  if (!open || !step) return null;

  const finishTour = () => {
    try {
      localStorage.setItem(getTourStorageKey(activeTab), 'true');
    } catch {
      // Ignore storage errors in restricted environments
    }
    onClose();
  };

  // Compute smart tooltip position so it avoids covering the highlighted element
  const getTooltipStyle = () => {
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const cardWidth = Math.min(400, vw - 24);

    if (!rect) {
      return {
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: `${cardWidth}px`,
      };
    }

    const pad = 14;
    const spaceBelow = vh - (rect.top + rect.height);
    const spaceAbove = rect.top;
    let top;

    if (spaceBelow >= 230) {
      top = Math.min(vh - 240, rect.top + rect.height + pad);
    } else if (spaceAbove >= 230) {
      top = Math.max(12, rect.top - 230 - pad);
    } else {
      top = Math.max(12, vh - 250);
    }

    const rawLeft = rect.left + rect.width / 2 - cardWidth / 2;
    const left = Math.max(12, Math.min(vw - cardWidth - 12, rawLeft));

    return {
      top: `${top}px`,
      left: `${left}px`,
      width: `${cardWidth}px`,
    };
  };

  return (
    <div
      className="fixed inset-0 z-[1000]"
      role="dialog"
      aria-modal="true"
      aria-label={`VanDrishti ${TAB_LABELS[activeTab] || ''} Tour`}
    >
      {/* Dimmed backdrop when no spotlight target is active */}
      {!rect && (
        <div
          className="fixed inset-0 bg-slate-900/45 backdrop-blur-[2px] transition-opacity duration-300"
          onClick={finishTour}
        />
      )}

      {/* Spotlight Cutout */}
      {rect && (
        <div
          className="pointer-events-none fixed rounded-2xl ring-2 ring-emerald-500 transition-all duration-300 ease-out"
          style={{
            top: `${Math.max(4, rect.top - 6)}px`,
            left: `${Math.max(4, rect.left - 6)}px`,
            width: `${rect.width + 12}px`,
            height: `${rect.height + 12}px`,
            boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.52)',
          }}
        />
      )}

      {/* Light Site-Themed Contextual Tooltip */}
      <div
        className="fixed z-[1010] rounded-2xl border border-emerald-900/15 bg-white/95 p-5 text-slate-900 shadow-2xl backdrop-blur-xl transition-all duration-300 ease-out"
        style={getTooltipStyle()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
            <Sparkles className="h-3.5 w-3.5 text-emerald-600" />
            <span>
              {TAB_LABELS[activeTab] || activeTab} • Step {stepIndex + 1} of {steps.length}
            </span>
          </div>
          <button
            type="button"
            onClick={finishTour}
            aria-label="Skip Tour"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <h3 className="mt-2 text-base font-bold leading-snug text-slate-900">
          {step.title}
        </h3>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          {step.description}
        </p>

        {/* Progress Dots */}
        <div className="mt-4 flex flex-wrap items-center gap-1.5">
          {steps.map((s, idx) => (
            <span
              key={s.id}
              className={`h-1.5 rounded-full transition-all ${
                idx === stepIndex
                  ? 'w-5 bg-emerald-600'
                  : idx < stepIndex
                  ? 'w-2 bg-emerald-400'
                  : 'w-2 bg-slate-200'
              }`}
            />
          ))}
        </div>

        {/* Navigation Controls */}
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-200 pt-3">
          <button
            type="button"
            onClick={finishTour}
            className="text-[11px] font-medium text-slate-500 transition hover:text-slate-800"
          >
            Skip Tour
          </button>

          <div className="flex items-center gap-2">
            {!isFirst && (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-emerald-400 hover:text-emerald-700"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </button>
            )}

            {isLast ? (
              <button
                type="button"
                onClick={finishTour}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Finish Tour</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStepIndex((i) => Math.min(steps.length - 1, i + 1))}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <span>Next</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
