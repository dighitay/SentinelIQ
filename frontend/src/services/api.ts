const API_BASE = 'https://sentineliq-backend-hf31.onrender.com/api';

export async function fetchHealth() {
  const res = await fetch(`${API_BASE}/health`);
  return res.json();
}

export async function fetchEvents(params: Record<string, any> = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') {
      query.append(k, String(v));
    }
  });
  const res = await fetch(`${API_BASE}/events?${query.toString()}`);
  return res.json();
}

export async function fetchEventDetail(eventId: string) {
  const res = await fetch(`${API_BASE}/events/${eventId}`);
  return res.json();
}


export async function inspectFile(file: File) {
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch(`${API_BASE}/ingestion/inspect`, {
    method: 'POST',
    body: formData,
  });

  const contentType = res.headers.get('content-type') || '';

  let data: any;

  if (contentType.includes('application/json')) {
    data = await res.json();
  } else {
    const text = await res.text();
    throw new Error(text || `Server returned HTTP ${res.status}`);
  }

  if (!res.ok) {
    throw new Error(data?.detail || data?.message || `File inspection failed: HTTP ${res.status}`);
  }

  return data;
}


export async function uploadDataset(file: File, sourceName: string, columnMapping?: Record<string, string>) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('source_name', sourceName);
  if (columnMapping && Object.keys(columnMapping).length > 0) {
    formData.append('column_mapping', JSON.stringify(columnMapping));
  }
  const res = await fetch(`${API_BASE}/ingestion/upload`, {
    method: 'POST',
    body: formData,
  });
  return res.json();
}

export async function fetchBatches() {
  const res = await fetch(`${API_BASE}/ingestion/batches`);
  return res.json();
}

export async function fetchQuarantined(batchId?: string) {
  const url = batchId ? `${API_BASE}/ingestion/quarantined?batch_id=${batchId}` : `${API_BASE}/ingestion/quarantined`;
  const res = await fetch(url);
  return res.json();
}

export async function fetchDataQualityScorecard() {
  const res = await fetch(`${API_BASE}/data-quality/scorecard`);
  return res.json();
}

export async function fetchDataQualityTrends() {
  const res = await fetch(`${API_BASE}/data-quality/trends`);
  return res.json();
}

export async function fetchEdaSummary(params: Record<string, any> = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') query.append(k, String(v));
  });
  const qs = query.toString();
  const res = await fetch(`${API_BASE}/eda/summary${qs ? `?${qs}` : ''}`);
  return res.json();
}

export async function fetchAdvancedEda(params: Record<string, any> = {}) {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') query.append(k, String(v));
  });
  const qs = query.toString();
  const res = await fetch(`${API_BASE}/eda/advanced${qs ? `?${qs}` : ''}`);
  return res.json();
}

export async function fetchOperationalKpis() {
  const res = await fetch(`${API_BASE}/analytics/operational-kpis`);
  return res.json();
}

export async function fetchKpiDrilldown(kpiKey: string) {
  const res = await fetch(`${API_BASE}/analytics/kpi-drilldown/${encodeURIComponent(kpiKey)}`);
  return res.json();
}

export async function fetchDetections() {
  const res = await fetch(`${API_BASE}/detections`);
  return res.json();
}

export async function runDetections() {
  const res = await fetch(`${API_BASE}/detections/run`, { method: 'POST' });
  return res.json();
}

export async function fetchAnomalies() {
  const res = await fetch(`${API_BASE}/detections/anomalies`);
  return res.json();
}

export async function fetchRules() {
  const res = await fetch(`${API_BASE}/rules`);
  return res.json();
}

export async function createRule(rule: any) {
  const res = await fetch(`${API_BASE}/rules`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(rule),
  });
  return res.json();
}

export async function toggleRule(ruleId: number) {
  const res = await fetch(`${API_BASE}/rules/${ruleId}/toggle`, { method: 'PATCH' });
  return res.json();
}

export async function fetchCorrelations() {
  const res = await fetch(`${API_BASE}/correlations`);
  return res.json();
}

export async function runCorrelations() {
  const res = await fetch(`${API_BASE}/correlations/run`, { method: 'POST' });
  return res.json();
}

export async function updateCorrelationFeedback(id: string, status: string) {
  const res = await fetch(`${API_BASE}/correlations/${id}/feedback?status=${encodeURIComponent(status)}`, {
    method: 'POST',
  });
  return res.json();
}

export async function fetchAssetRisk(assetId: string) {
  const res = await fetch(`${API_BASE}/risk/asset/${assetId}`);
  return res.json();
}

export async function fetchFleetRisk() {
  const res = await fetch(`${API_BASE}/risk/summary`);
  return res.json();
}

export async function fetchAssets() {
  const res = await fetch(`${API_BASE}/assets`);
  return res.json();
}

export async function fetchVulnerabilities(cisaOnly: boolean = false) {
  const res = await fetch(`${API_BASE}/vulnerabilities?cisa_kev_only=${cisaOnly}`);
  return res.json();
}

export async function fetchThreatIndicators(type?: string) {
  const url = type ? `${API_BASE}/threat-intel/indicators?indicator_type=${type}` : `${API_BASE}/threat-intel/indicators`;
  const res = await fetch(url);
  return res.json();
}

export async function fetchThreatMatches() {
  const res = await fetch(`${API_BASE}/threat-intel/matches`);
  return res.json();
}

export async function fetchIncidents() {
  const res = await fetch(`${API_BASE}/incidents`);
  return res.json();
}

export async function createIncident(data: any) {
  const res = await fetch(`${API_BASE}/incidents`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return res.json();
}

export async function fetchIncidentTimeline(id: string) {
  const res = await fetch(`${API_BASE}/incidents/${id}/timeline`);
  return res.json();
}

export async function addIncidentNote(id: string, note: string, author: string = 'Senior SOC Analyst') {
  const res = await fetch(`${API_BASE}/incidents/${id}/notes?note=${encodeURIComponent(note)}&author=${encodeURIComponent(author)}`, {
    method: 'POST',
  });
  return res.json();
}

export async function updateIncidentStatus(id: string, status: string, priority?: string) {
  let url = `${API_BASE}/incidents/${id}/status?status=${encodeURIComponent(status)}`;
  if (priority) url += `&priority=${encodeURIComponent(priority)}`;
  const res = await fetch(url, { method: 'PATCH' });
  return res.json();
}

export async function fetchAttackGraph() {
  const res = await fetch(`${API_BASE}/graph/attack-graph`);
  return res.json();
}

export async function fetchRecommendations() {
  const res = await fetch(`${API_BASE}/recommendations`);
  return res.json();
}

export async function fetchSqlSamples() {
  const res = await fetch(`${API_BASE}/sql/samples`);
  return res.json();
}

export async function executeSqlQuery(query: string) {
  const res = await fetch(`${API_BASE}/sql/execute`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || 'SQL Query failed');
  }
  return res.json();
}

export async function fetchPowerBiDocs() {
  const res = await fetch(`${API_BASE}/powerbi/docs`);
  return res.json();
}

export async function fetchPowerBiDataDictionary() {
  const res = await fetch(`${API_BASE}/powerbi/data-dictionary`);
  return res.json();
}

export async function runSimulation() {
  const res = await fetch(`${API_BASE}/simulation/run`, { method: 'POST' });
  return res.json();
}

export async function fetchAuditLogs() {
  const res = await fetch(`${API_BASE}/audit-logs`);
  return res.json();
}
