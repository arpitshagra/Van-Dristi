const API_ORIGIN = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
const API_BASE = `${API_ORIGIN}/api`;

export function resolveEvidenceUrl(path) {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;
  return `${API_ORIGIN}${path}`;
}

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  health: () => request('/health'),
  getSummary: () => request('/dashboard/summary'),
  getAois: () => request('/aois'),
  createAoi: (payload) =>
    request('/aois', { method: 'POST', body: JSON.stringify(payload) }),
  getRuns: (aoiId) => request(`/runs${aoiId ? `?aoi_id=${aoiId}` : ''}`),
  getRunDetail: (runId) => request(`/runs/${runId}`),
  runAnalysis: (payload) =>
    request('/monitoring/run', { method: 'POST', body: JSON.stringify(payload) }),
  getDataSource: () => request('/monitoring/data-source'),
  getMonitoringStatus: () => request('/monitoring/status'),
  getMonitoringScenes: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    });
    const q = qs.toString();
    return request(`/monitoring/scenes${q ? `?${q}` : ''}`);
  },
  getAlerts: (params = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'ALL') {
        qs.set(k, v);
      }
    });
    const query = qs.toString();
    return request(`/alerts${query ? `?${query}` : ''}`);
  },
  getAlert: (id) => request(`/alerts/${id}`),
  verifyAlert: (id, payload) =>
    request(`/alerts/${id}/verify`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getTimeline: (aoiId) => request(`/history/timeline${aoiId ? `?aoi_id=${aoiId}` : ''}`),
  compareRuns: (runA, runB) => request(`/history/compare?run_a=${runA}&run_b=${runB}`),
};
