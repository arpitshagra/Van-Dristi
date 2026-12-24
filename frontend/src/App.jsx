import React, { useState, useEffect, useCallback } from 'react';
import { api } from './api/client';
import TopBar from './components/TopBar';
import CoverPage from './components/CoverPage';
import DashboardView from './components/DashboardView';
import DashboardTour, { getTourStorageKey } from './components/DashboardTour';
import GeospatialMapView from './components/GeospatialMapView';
import ChangeDetectionView from './components/ChangeDetectionView';
import ForestDnaView from './components/ForestDnaView';
import AlertsView from './components/AlertsView';
import HistoryView from './components/HistoryView';
import InvestigationPanel from './components/InvestigationPanel';

export default function App() {
  const [showCover, setShowCover] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [health, setHealth] = useState(null);
  const [summary, setSummary] = useState(null);
  const [aois, setAois] = useState([]);
  const [selectedAoiId, setSelectedAoiId] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [runs, setRuns] = useState([]);
  const [dataSource, setDataSource] = useState(null);
  const [monitoringStatus, setMonitoringStatus] = useState(null);
  const [selectedAlertId, setSelectedAlertId] = useState(null);
  const [tourOpen, setTourOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    try {
      setError('');
      const [hRes, sRes, aoiRes, alRes, rRes, dsRes, stRes] = await Promise.all([
        api.health(),
        api.getSummary(),
        api.getAois(),
        api.getAlerts(),
        api.getRuns(),
        api.getDataSource(),
        api.getMonitoringStatus(),
      ]);
      setHealth(hRes);
      setSummary(sRes);
      setAois(aoiRes.aois || []);
      setAlerts(alRes.alerts || []);
      setRuns(rRes.runs || []);
      setDataSource(dsRes);
      setMonitoringStatus(stRes);
      setSelectedAoiId((prev) => prev || aoiRes.aois?.[0]?.id || null);
    } catch (err) {
      setError(err.message || 'Failed to connect to VanDrishti backend API');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!showCover && !loading && summary) {
      try {
        if (!localStorage.getItem(getTourStorageKey(activeTab))) {
          setTourOpen(true);
        } else {
          setTourOpen(false);
        }
      } catch {
        // Ignore storage errors
      }
    }
  }, [showCover, activeTab, loading, summary]);

  const selectedAoi = aois.find((a) => a.id === selectedAoiId) || aois[0] || null;
  const latestRunForAoi =
    runs.find((r) => r.aoi_id === selectedAoi?.id) || runs[0] || null;
  const pendingCount = alerts.filter(
    (a) => a.verification_status === 'CANDIDATE_PENDING_REVIEW'
  ).length;

  if (showCover) {
    return (
      <CoverPage
        summary={summary}
        dataSource={dataSource}
        health={health}
        onEnterTab={(tabId) => {
          setActiveTab(tabId);
          setShowCover(false);
        }}
        onEnterDashboard={() => {
          setActiveTab('dashboard');
          setShowCover(false);
        }}
        onEnterMap={() => {
          setActiveTab('map');
          setShowCover(false);
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f8f6] text-slate-900">
      <TopBar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onShowCover={() => setShowCover(true)}
        onStartTour={() => setTourOpen(true)}
        aois={aois}
        selectedAoiId={selectedAoiId}
        setSelectedAoiId={setSelectedAoiId}
        health={health}
        dataSource={dataSource}
        pendingCount={pendingCount}
      />

      <main className="mx-auto max-w-[1600px] px-4 py-6">
        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 shadow-sm">
            <strong>Backend Connection Error:</strong> {error}
          </div>
        )}

        {activeTab === 'dashboard' && (
          <DashboardView
            summary={summary}
            loading={loading}
            onSelectAlert={(id) => setSelectedAlertId(id)}
            onNavigate={setActiveTab}
            onStartTour={() => setTourOpen(true)}
          />
        )}

        {activeTab === 'map' && (
          <GeospatialMapView
            aois={aois}
            selectedAoi={selectedAoi}
            alerts={alerts}
            latestRun={latestRunForAoi}
            onSelectAlert={(id) => setSelectedAlertId(id)}
            onSelectAoi={(id) => setSelectedAoiId(id)}
            onAoiCreated={async (newAoi) => {
              await loadAll();
              if (newAoi?.id) setSelectedAoiId(newAoi.id);
            }}
          />
        )}

        {activeTab === 'detect' && (
          <ChangeDetectionView
            aois={aois}
            selectedAoiId={selectedAoiId}
            setSelectedAoiId={setSelectedAoiId}
            dataSource={dataSource}
            monitoringStatus={monitoringStatus}
            onAnalysisComplete={() => loadAll()}
          />
        )}

        {activeTab === 'dna' && (
          <ForestDnaView
            alerts={alerts}
            onSelectAlert={(id) => setSelectedAlertId(id)}
          />
        )}

        {activeTab === 'alerts' && (
          <AlertsView
            alerts={alerts}
            onSelectAlert={(id) => setSelectedAlertId(id)}
          />
        )}

        {activeTab === 'history' && (
          <HistoryView runs={runs} selectedAoiId={selectedAoiId} />
        )}
      </main>

      <InvestigationPanel
        alertId={selectedAlertId}
        onClose={() => setSelectedAlertId(null)}
        onUpdated={() => loadAll()}
      />

      <DashboardTour
        open={tourOpen}
        onClose={() => setTourOpen(false)}
        activeTab={activeTab}
      />
    </div>
  );
}
