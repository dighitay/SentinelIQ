import React, { useState, useEffect } from 'react';
import {
  BarChart4, Users, Server, Sparkles, Download, RefreshCw,
  TrendingUp, GitCommitHorizontal, AlertCircle, X, Eye, Database,
  Filter, SlidersHorizontal, Activity
} from 'lucide-react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  Line, Legend, ComposedChart, ReferenceLine
} from 'recharts';
import { PageIntroBanner } from '../components/PageIntroBanner';
import {
  fetchEdaSummary, fetchAdvancedEda, fetchOperationalKpis, fetchKpiDrilldown
} from '../services/api';

type EdaTab = 'overview' | 'period' | 'moving_avg' | 'correlation' | 'outliers' | 'kpis';

export const AnalyticsReports: React.FC = () => {
  const [activeTab, setActiveTab] = useState<EdaTab>('overview');
  const [eda, setEda] = useState<any>(null);
  const [advEda, setAdvEda] = useState<any>(null);
  const [opKpis, setOpKpis] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // EDA Overview Filters
  const [filterStart, setFilterStart] = useState('');
  const [filterEnd, setFilterEnd] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('');

  // Period Comparison Date Pickers
  const [periodAStart, setPeriodAStart] = useState('');
  const [periodAEnd, setPeriodAEnd] = useState('');
  const [periodBStart, setPeriodBStart] = useState('');
  const [periodBEnd, setPeriodBEnd] = useState('');

  // Moving Average & Outlier Controls
  const [rollingWindow, setRollingWindow] = useState(7);
  const [zThreshold, setZThreshold] = useState(2.5);
  const [outlierField, setOutlierField] = useState('user_event_count');
  const [outliersOnlyFilter, setOutliersOnlyFilter] = useState(false);

  // Drill-through modal state
  const [drilldown, setDrilldown] = useState<any | null>(null);
  const [drillLoading, setDrillLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const edaParams: Record<string, any> = {};
      if (filterStart) edaParams.start_date = filterStart;
      if (filterEnd) edaParams.end_date = filterEnd;
      if (filterCategory) edaParams.category = filterCategory;
      if (filterSeverity) edaParams.severity = filterSeverity;

      const advParams: Record<string, any> = {
        rolling_window: rollingWindow,
        z_threshold: zThreshold,
        outlier_field: outlierField,
      };
      if (periodAStart && periodAEnd && periodBStart && periodBEnd) {
        advParams.period_a_start = periodAStart;
        advParams.period_a_end = periodAEnd;
        advParams.period_b_start = periodBStart;
        advParams.period_b_end = periodBEnd;
      }

      const [data, adv, kpis] = await Promise.all([
        fetchEdaSummary(edaParams),
        fetchAdvancedEda(advParams),
        fetchOperationalKpis()
      ]);
      setEda(data);
      setAdvEda(adv);
      setOpKpis(kpis);
    } catch (err) {
      console.error('Failed to load EDA summary:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [rollingWindow, zThreshold, outlierField, filterCategory, filterSeverity]);

  const handleOpenDrilldown = async (kpiKey: string) => {
    try {
      setDrillLoading(true);
      const res = await fetchKpiDrilldown(kpiKey);
      setDrilldown(res);
    } catch (err) {
      alert('Failed to load KPI records: ' + String(err));
    } finally {
      setDrillLoading(false);
    }
  };

  const handleExportDrilldownCsv = () => {
    if (!drilldown || !drilldown.columns?.length) return;
    const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const header = drilldown.columns.map(esc).join(',');
    const body = drilldown.records.map((r: any) => drilldown.columns.map((c: string) => esc(r[c])).join(',')).join('\n');
    const blob = new Blob([`${header}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kpi_${drilldown.kpi_key}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const stats = eda?.numerical_stats?.severity_score;
  const periodComp = advEda?.period_comparison;
  const movingAvg = advEda?.moving_average;
  const corrMatrix = advEda?.correlation_matrix;
  const outliers = advEda?.statistical_outliers;

  const displayedOutlierRecords = (outliers?.records || []).filter((r: any) =>
    outliersOnlyFilter ? r.is_outlier : true
  );

  const tabs: { id: EdaTab; label: string }[] = [
    { id: 'overview', label: 'Overview & Stats' },
    { id: 'period', label: 'Period Comparison' },
    { id: 'moving_avg', label: 'Moving Average' },
    { id: 'correlation', label: 'Correlation Matrix' },
    { id: 'outliers', label: 'Statistical Outliers (Z / IQR)' },
    { id: 'kpis', label: 'Auditable KPIs' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <BarChart4 className="w-5 h-5 text-teal-400" />
            Charts, Trends & Statistical Analysis
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Exploratory data analysis, period comparisons, moving averages, Pearson correlations, Z-Score/IQR outliers, and auditable KPIs.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href="https://sentineliq-backend-hf31.onrender.com/api/eda/report"
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60 hover:border-cyan-500/60 text-xs font-medium text-cyan-300"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download EDA Report</span>
          </a>

          <button
            onClick={loadData}
            className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60 hover:border-cyan-500/60 text-xs font-medium text-slate-200"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      <PageIntroBanner
        title="What can you explore here?"
        plainEnglish="Use the tabs below to inspect summary statistics, compare two date periods, view a smoothed moving average trendline, check Pearson correlations, inspect Z-Score/IQR statistical outliers, or click any KPI card to verify its exact SQL and records."
      />

      {/* Section Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-sentinel-700/60 pb-3">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
              activeTab === t.id
                ? 'bg-cyan-500 text-slate-950 shadow-sm'
                : 'bg-sentinel-850 text-slate-300 hover:bg-sentinel-800 border border-sentinel-700/60'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW & DESCRIPTIVE STATISTICS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* EDA Filter Bar */}
          <div className="panel-glass rounded-xl p-4 flex flex-wrap items-end gap-3 text-xs">
            <div className="flex items-center gap-1.5 text-slate-300 font-semibold mr-2">
              <Filter className="w-4 h-4 text-cyan-400" />
              <span>Filter EDA:</span>
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Start Date</label>
              <input type="date" value={filterStart} onChange={(e) => setFilterStart(e.target.value)} className="bg-sentinel-950 border border-sentinel-700 rounded px-2.5 py-1 text-xs text-slate-200" />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">End Date</label>
              <input type="date" value={filterEnd} onChange={(e) => setFilterEnd(e.target.value)} className="bg-sentinel-950 border border-sentinel-700 rounded px-2.5 py-1 text-xs text-slate-200" />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Category</label>
              <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="bg-sentinel-950 border border-sentinel-700 rounded px-2.5 py-1 text-xs text-slate-200">
                <option value="">All Categories</option>
                <option value="Authentication">Authentication</option>
                <option value="Network">Network</option>
                <option value="System">System</option>
                <option value="Access Control">Access Control</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Severity</label>
              <select value={filterSeverity} onChange={(e) => setFilterSeverity(e.target.value)} className="bg-sentinel-950 border border-sentinel-700 rounded px-2.5 py-1 text-xs text-slate-200">
                <option value="">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
            <button onClick={loadData} className="px-3 py-1.5 rounded bg-cyan-500 text-slate-950 font-bold">
              Apply Filters
            </button>
            {(filterStart || filterEnd || filterCategory || filterSeverity) && (
              <button
                onClick={() => { setFilterStart(''); setFilterEnd(''); setFilterCategory(''); setFilterSeverity(''); }}
                className="px-3 py-1.5 rounded bg-sentinel-850 text-slate-300 border border-sentinel-700"
              >
                Reset
              </button>
            )}
          </div>

          {stats ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div className="panel-glass rounded-xl p-3.5">
                <span className="text-[11px] font-medium text-slate-400">Mean Severity</span>
                <p className="text-xl font-bold text-cyan-400 mt-1">{stats.mean}</p>
                <span className="text-[10px] text-slate-500">Average (1 to 4)</span>
              </div>
              <div className="panel-glass rounded-xl p-3.5">
                <span className="text-[11px] font-medium text-slate-400">Std Deviation</span>
                <p className="text-xl font-bold text-slate-200 mt-1">{stats.std}</p>
                <span className="text-[10px] text-slate-500">Score Spread</span>
              </div>
              <div className="panel-glass rounded-xl p-3.5">
                <span className="text-[11px] font-medium text-slate-400">Median</span>
                <p className="text-xl font-bold text-slate-200 mt-1">{stats.median}</p>
                <span className="text-[10px] text-slate-500">50th Percentile</span>
              </div>
              <div className="panel-glass rounded-xl p-3.5">
                <span className="text-[11px] font-medium text-slate-400">25th Percentile</span>
                <p className="text-xl font-bold text-slate-200 mt-1">{stats.p25}</p>
                <span className="text-[10px] text-slate-500">Q1 Lower Quartile</span>
              </div>
              <div className="panel-glass rounded-xl p-3.5">
                <span className="text-[11px] font-medium text-slate-400">75th Percentile</span>
                <p className="text-xl font-bold text-slate-200 mt-1">{stats.p75}</p>
                <span className="text-[10px] text-slate-500">Q3 Upper Quartile</span>
              </div>
              <div className="panel-glass rounded-xl p-3.5">
                <span className="text-[11px] font-medium text-slate-400">Filtered Records</span>
                <p className="text-xl font-bold text-teal-400 mt-1">{eda?.total_events || 0}</p>
                <span className="text-[10px] text-slate-500">{eda?.suspicious_events_total || 0} Suspicious</span>
              </div>
            </div>
          ) : (
            <div className="panel-glass rounded-xl p-6 text-center text-xs text-slate-400">
              No records match the selected filters. Try clearing your date or category filter.
            </div>
          )}

          {/* Automated Insight Cards */}
          <div className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              Automated Data Findings
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {(eda?.insight_cards || []).map((card: any, idx: number) => (
                <div key={idx} className="panel-glass rounded-xl p-4 space-y-2 text-xs border-l-4 border-l-cyan-400">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-100">{card.title}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-800">{card.importance}</span>
                  </div>
                  <p className="text-slate-300 leading-relaxed">{card.description}</p>
                  <div className="pt-2 text-[11px] text-slate-400">Evidence: <strong className="text-cyan-400">{card.evidence}</strong></div>
                </div>
              ))}
            </div>
          </div>

          {/* Category Bar Chart + Top Users/Assets */}
          <div className="panel-glass rounded-xl p-5 space-y-4">
            <h2 className="text-sm font-bold text-slate-100">Activity Volume by Category</h2>
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={eda?.category_distribution || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2A45" />
                  <XAxis dataKey="category" stroke="#64748b" fontSize={11} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#0B0F19', borderColor: '#253556', borderRadius: '8px', fontSize: '12px' }} />
                  <Bar dataKey="count" name="Events" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="panel-glass rounded-xl p-5">
              <h2 className="text-sm font-bold text-slate-100 mb-3 flex items-center gap-2">
                <Users className="w-4 h-4 text-indigo-400" />
                Top Users by Activity
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-sentinel-700/60 text-[11px]">
                  <tr><th className="py-2">User</th><th className="py-2 text-center">Total Events</th><th className="py-2 text-right">Suspicious</th></tr>
                </thead>
                <tbody className="divide-y divide-sentinel-800">
                  {(eda?.top_users || []).map((u: any, idx: number) => (
                    <tr key={idx}><td className="py-2 font-semibold text-slate-200">{u.username}</td><td className="py-2 text-center text-slate-300">{u.total_events}</td><td className="py-2 text-right font-bold text-red-400">{u.suspicious_events}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="panel-glass rounded-xl p-5">
              <h2 className="text-sm font-bold text-slate-100 mb-3 flex items-center gap-2">
                <Server className="w-4 h-4 text-teal-400" />
                Top Assets by Activity
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="text-slate-400 border-b border-sentinel-700/60 text-[11px]">
                  <tr><th className="py-2">Asset ID</th><th className="py-2 text-center">Total Events</th><th className="py-2 text-right">Suspicious</th></tr>
                </thead>
                <tbody className="divide-y divide-sentinel-800">
                  {(eda?.top_assets || []).map((a: any, idx: number) => (
                    <tr key={idx}><td className="py-2 font-semibold text-cyan-400">{a.asset_id}</td><td className="py-2 text-center text-slate-300">{a.total_events}</td><td className="py-2 text-right font-bold text-red-400">{a.suspicious_events}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PERIOD-OVER-PERIOD COMPARISON */}
      {activeTab === 'period' && (
        <div className="panel-glass rounded-xl p-5 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-cyan-400" />
                Period-over-Period Comparison
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{periodComp?.comparison_basis}</p>
            </div>
          </div>

          {/* Date Range Pickers */}
          <div className="p-4 rounded-xl bg-sentinel-850/70 border border-sentinel-700/60 grid grid-cols-1 md:grid-cols-5 gap-3 items-end text-xs">
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Period A Start</label>
              <input type="date" value={periodAStart} onChange={(e) => setPeriodAStart(e.target.value)} className="w-full bg-sentinel-950 border border-sentinel-700 rounded px-2 py-1.5 text-slate-200" />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Period A End</label>
              <input type="date" value={periodAEnd} onChange={(e) => setPeriodAEnd(e.target.value)} className="w-full bg-sentinel-950 border border-sentinel-700 rounded px-2 py-1.5 text-slate-200" />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Period B Start</label>
              <input type="date" value={periodBStart} onChange={(e) => setPeriodBStart(e.target.value)} className="w-full bg-sentinel-950 border border-sentinel-700 rounded px-2 py-1.5 text-slate-200" />
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Period B End</label>
              <input type="date" value={periodBEnd} onChange={(e) => setPeriodBEnd(e.target.value)} className="w-full bg-sentinel-950 border border-sentinel-700 rounded px-2 py-1.5 text-slate-200" />
            </div>
            <div className="flex gap-2">
              <button onClick={loadData} className="flex-1 px-3 py-1.5 rounded bg-cyan-500 text-slate-950 font-bold">Compare</button>
              <button
                onClick={() => { setPeriodAStart(''); setPeriodAEnd(''); setPeriodBStart(''); setPeriodBEnd(''); setTimeout(loadData, 50); }}
                className="px-2.5 py-1.5 rounded bg-sentinel-900 border border-sentinel-700 text-slate-300"
              >
                Auto
              </button>
            </div>
          </div>

          {periodComp?.sufficient_data ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-400 border-b border-sentinel-700/60 text-[11px] uppercase">
                    <tr>
                      <th className="py-2">Metric</th>
                      <th className="py-2 text-center">Period A</th>
                      <th className="py-2 text-center">Period B</th>
                      <th className="py-2 text-center">Abs Diff</th>
                      <th className="py-2 text-right">% Change</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sentinel-800">
                    {periodComp.metrics.map((m: any) => (
                      <tr key={m.metric} className="hover:bg-sentinel-850/40">
                        <td className="py-2.5 font-medium text-slate-200">{m.metric}</td>
                        <td className="py-2.5 text-center text-slate-400">{m.previous}</td>
                        <td className="py-2.5 text-center font-bold text-slate-100">{m.current}</td>
                        <td className="py-2.5 text-center text-slate-300">{m.abs_diff > 0 ? `+${m.abs_diff}` : m.abs_diff}</td>
                        <td className="py-2.5 text-right font-bold">
                          {m.pct_change === null ? (
                            <span className="text-slate-500">N/A (0 base)</span>
                          ) : (
                            <span className={m.pct_change > 0 ? 'text-amber-400' : m.pct_change < 0 ? 'text-emerald-400' : 'text-slate-400'}>
                              {m.pct_change > 0 ? `▲ +${m.pct_change}%` : m.pct_change < 0 ? `▼ ${m.pct_change}%` : '0.0%'}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={periodComp.metrics.slice(0, 5)} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2A45" />
                    <XAxis dataKey="metric" stroke="#64748b" fontSize={10} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#0B0F19', borderColor: '#253556', borderRadius: '8px', fontSize: '12px' }} />
                    <Legend />
                    <Bar dataKey="previous" name="Period A (Previous)" fill="#64748b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="current" name="Period B (Current)" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">{periodComp?.message}</p>
          )}
        </div>
      )}

      {/* TAB 3: MOVING AVERAGE */}
      {activeTab === 'moving_avg' && (
        <div className="panel-glass rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyan-400" />
                Raw Activity vs. Rolling Moving Average
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{movingAvg?.note}</p>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-400">Rolling Window:</span>
              {[3, 7, 14].map((w) => (
                <button
                  key={w}
                  onClick={() => setRollingWindow(w)}
                  className={`px-2.5 py-1 rounded ${rollingWindow === w ? 'bg-cyan-500 text-slate-950 font-bold' : 'bg-sentinel-850 text-slate-300 border border-sentinel-700'}`}
                >
                  {w} Periods
                </button>
              ))}
            </div>
          </div>

          {movingAvg?.sufficient_data ? (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={movingAvg.series} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1E2A45" />
                  <XAxis dataKey="label" stroke="#64748b" fontSize={10} />
                  <YAxis stroke="#64748b" fontSize={11} />
                  <Tooltip contentStyle={{ backgroundColor: '#0B0F19', borderColor: '#253556', borderRadius: '8px', fontSize: '12px' }} />
                  <Legend />
                  <Bar dataKey="raw_events" name="Raw Event Count" fill="#334155" radius={[4, 4, 0, 0]} />
                  <Line type="monotone" dataKey="moving_avg" name={`${rollingWindow}-Period Moving Avg`} stroke="#06B6D4" strokeWidth={3} dot={{ r: 3 }} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-8 text-center">No time-series events available yet.</p>
          )}
        </div>
      )}

      {/* TAB 4: PEARSON CORRELATION MATRIX */}
      {activeTab === 'correlation' && corrMatrix && (
        <div className="panel-glass rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
              <GitCommitHorizontal className="w-4 h-4 text-teal-400" />
              Pearson Correlation Matrix (n = {corrMatrix.sample_size || 0})
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{corrMatrix.note}</p>
          </div>

          {corrMatrix.sufficient_data ? (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-[11px] font-mono">
                  <thead className="text-slate-400 border-b border-sentinel-700/60">
                    <tr>
                      <th className="p-2 text-left">Feature</th>
                      {corrMatrix.features.map((f: string) => (<th key={f} className="p-2">{f}</th>))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-sentinel-800">
                    {corrMatrix.matrix.map((row: any) => (
                      <tr key={row.feature}>
                        <td className="p-2 text-left font-bold text-slate-200">{row.feature}</td>
                        {corrMatrix.features.map((col: string) => {
                          const val = row.values[col] ?? 0;
                          const absVal = Math.abs(val);
                          const bgClass =
                            val === 1 ? 'bg-cyan-500/20 text-cyan-300 font-bold'
                              : absVal >= 0.5 ? (val > 0 ? 'bg-teal-500/25 text-teal-300 font-bold' : 'bg-rose-500/25 text-rose-300 font-bold')
                              : absVal >= 0.25 ? 'bg-sentinel-800 text-slate-200'
                              : 'text-slate-500';
                          return <td key={col} className={`p-2 rounded ${bgClass}`}>{val.toFixed(2)}</td>;
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {corrMatrix.highlights?.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2">
                  {corrMatrix.highlights.map((h: any, idx: number) => (
                    <div key={idx} className="p-2.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60 text-xs">
                      <strong className="text-cyan-400">{h.pair}:</strong>{' '}
                      <span className="text-slate-300">{h.interpretation}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-400">{corrMatrix.note}</p>
          )}
        </div>
      )}

      {/* TAB 5: STATISTICAL OUTLIERS (Z-SCORE & IQR) */}
      {activeTab === 'outliers' && outliers && (
        <div className="panel-glass rounded-xl p-5 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                Classical Statistical Outliers (Z-Score &amp; Tukey IQR)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{outliers.security_note}</p>
            </div>
            <a
             href={`https://sentineliq-backend-hf31.onrender.com/api/eda/outliers/export?z_threshold=${zThreshold}&outlier_field=${outlierField}`}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sentinel-850 border border-sentinel-700 text-xs font-medium text-cyan-300 self-start"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Outliers CSV</span>
            </a>
          </div>

          {/* Controls */}
          <div className="p-3.5 rounded-xl bg-sentinel-850/70 border border-sentinel-700/60 flex flex-wrap items-center gap-4 text-xs">
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">Numerical Field</label>
              <select value={outlierField} onChange={(e) => setOutlierField(e.target.value)} className="bg-sentinel-950 border border-sentinel-700 rounded px-2.5 py-1 text-slate-200">
                <option value="user_event_count">Events per User</option>
                <option value="asset_event_count">Events per Asset</option>
                <option value="severity_score">Event Severity Score</option>
                <option value="port">Destination Port</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">|Z-Score| Threshold (Default 2.5)</label>
              <select value={zThreshold} onChange={(e) => setZThreshold(parseFloat(e.target.value))} className="bg-sentinel-950 border border-sentinel-700 rounded px-2.5 py-1 text-slate-200">
                <option value={1.5}>1.5 (Sensitive)</option>
                <option value={2.0}>2.0 (Moderate)</option>
                <option value={2.5}>2.5 (Standard Default)</option>
                <option value={3.0}>3.0 (Strict)</option>
              </select>
            </div>
            <label className="flex items-center gap-2 cursor-pointer mt-4">
              <input type="checkbox" checked={outliersOnlyFilter} onChange={(e) => setOutliersOnlyFilter(e.target.checked)} />
              <span className="text-slate-300">Show Outliers Only</span>
            </label>
          </div>

          {/* Summary KPIs */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-sentinel-850 border border-sentinel-700/60">
              <span className="text-slate-400 block">Analyzed</span>
              <span className="text-xl font-bold text-slate-100">{outliers.total_analyzed}</span>
            </div>
            <div className="p-3 rounded-lg bg-sentinel-850 border border-sentinel-700/60">
              <span className="text-slate-400 block">Normal Records</span>
              <span className="text-xl font-bold text-emerald-400">{outliers.normal_count}</span>
            </div>
            <div className="p-3 rounded-lg bg-sentinel-850 border border-sentinel-700/60">
              <span className="text-slate-400 block">Statistical Outliers</span>
              <span className="text-xl font-bold text-amber-400">{outliers.outlier_count} ({outliers.outlier_pct}%)</span>
            </div>
            <div className="p-3 rounded-lg bg-sentinel-850 border border-sentinel-700/60">
              <span className="text-slate-400 block">IsolationForest (ML)</span>
              <span className="text-xl font-bold text-cyan-400">{outliers.isolation_forest_outliers}</span>
            </div>
          </div>

          {/* IQR Box-Plot Summary Bar */}
          {outliers.iqr_stats && outliers.iqr_stats.q1 !== undefined && (
            <div className="p-4 rounded-xl bg-sentinel-950/70 border border-sentinel-800 space-y-2 text-xs font-mono">
              <div className="font-bold text-slate-200">IQR &amp; Box-Plot Boundaries ({outliers.entity_type})</div>
              <div className="grid grid-cols-3 sm:grid-cols-7 gap-2 text-center">
                <div className="p-2 rounded bg-sentinel-900"><span className="text-[10px] text-slate-500 block">Lower Fence</span><strong className="text-rose-300">{outliers.iqr_stats.lower_bound}</strong></div>
                <div className="p-2 rounded bg-sentinel-900"><span className="text-[10px] text-slate-500 block">Min</span><strong className="text-slate-200">{outliers.iqr_stats.min}</strong></div>
                <div className="p-2 rounded bg-sentinel-900"><span className="text-[10px] text-slate-500 block">Q1 (25%)</span><strong className="text-cyan-300">{outliers.iqr_stats.q1}</strong></div>
                <div className="p-2 rounded bg-sentinel-900"><span className="text-[10px] text-slate-500 block">Median</span><strong className="text-cyan-400">{outliers.iqr_stats.median}</strong></div>
                <div className="p-2 rounded bg-sentinel-900"><span className="text-[10px] text-slate-500 block">Q3 (75%)</span><strong className="text-cyan-300">{outliers.iqr_stats.q3}</strong></div>
                <div className="p-2 rounded bg-sentinel-900"><span className="text-[10px] text-slate-500 block">Max</span><strong className="text-slate-200">{outliers.iqr_stats.max}</strong></div>
                <div className="p-2 rounded bg-sentinel-900"><span className="text-[10px] text-slate-500 block">Upper Fence</span><strong className="text-amber-300">{outliers.iqr_stats.upper_bound}</strong></div>
              </div>
              <p className="text-[11px] text-slate-400 pt-1 font-sans">{outliers.comparison_note}</p>
            </div>
          )}

          {/* Z-Score Distribution Bar Chart */}
          {displayedOutlierRecords.length > 0 && (
            <div className="p-4 rounded-xl bg-sentinel-950/50 border border-sentinel-800 space-y-2">
              <div className="text-xs font-semibold text-slate-200">
                Z-Score Visualization (Dashed lines show ±{zThreshold} threshold)
              </div>
              <div className="h-52">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={displayedOutlierRecords.slice(0, 15)} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1E2A45" />
                    <XAxis dataKey="label" stroke="#64748b" fontSize={10} />
                    <YAxis stroke="#64748b" fontSize={11} />
                    <Tooltip contentStyle={{ backgroundColor: '#0B0F19', borderColor: '#253556', borderRadius: '8px', fontSize: '12px' }} />
                    <ReferenceLine y={zThreshold} stroke="#F59E0B" strokeDasharray="4 4" />
                    <ReferenceLine y={-zThreshold} stroke="#F59E0B" strokeDasharray="4 4" />
                    <Bar dataKey="z_score" name="Z-Score" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          {/* Records Table */}
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-sentinel-700/60 text-[11px] sticky top-0 bg-sentinel-900">
                <tr>
                  <th className="py-2 px-2">{outliers.entity_type}</th>
                  <th className="py-2 px-2 text-center">Value</th>
                  <th className="py-2 px-2 text-center">Z-Score</th>
                  <th className="py-2 px-2 text-center">Suspicious Events</th>
                  <th className="py-2 px-2">Status / Explanation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-sentinel-800">
                {displayedOutlierRecords.slice(0, 50).map((r: any, idx: number) => (
                  <tr key={idx} className="hover:bg-sentinel-850/40">
                    <td className="py-2 px-2 font-semibold text-slate-200">{r.label}</td>
                    <td className="py-2 px-2 text-center text-cyan-300 font-mono">{r.value}</td>
                    <td className="py-2 px-2 text-center font-mono text-slate-300">{r.z_score}</td>
                    <td className="py-2 px-2 text-center text-red-400 font-semibold">{r.suspicious_count}</td>
                    <td className="py-2 px-2">
                      {r.is_outlier ? (
                        <span className="text-[11px] text-amber-300 font-medium">Flagged: {r.flag_reason}</span>
                      ) : (
                        <span className="text-[11px] text-slate-500">Normal</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: AUDITABLE KPIS & DRILL-THROUGH */}
      {activeTab === 'kpis' && opKpis?.kpis && (
        <div className="panel-glass rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-100 flex items-center gap-2">
                <Database className="w-4 h-4 text-cyan-400" />
                Interactive KPI Explorer (Click Any Card to Audit SQL &amp; Records)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Every metric displays its exact business definition, numerator/denominator, and SQL drill-through.
              </p>
            </div>
            {opKpis?.detection_quality && (
              <span className="text-[11px] px-2.5 py-1 rounded-lg bg-sentinel-850 border border-sentinel-700/60 text-slate-300">
                False-Positive Review: {opKpis.detection_quality.status_note}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {opKpis.kpis.map((kpi: any) => (
              <button
                key={kpi.key}
                onClick={() => handleOpenDrilldown(kpi.drilldown_key)}
                className="p-4 rounded-xl bg-sentinel-850/80 hover:bg-sentinel-800 border border-sentinel-700/60 hover:border-cyan-500/60 text-left transition-all group space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-200">{kpi.label}</span>
                  <span className="text-[11px] text-cyan-400 flex items-center gap-1 opacity-80 group-hover:opacity-100">
                    <Eye className="w-3.5 h-3.5" />
                    <span>Drill Through</span>
                  </span>
                </div>
                <div className="text-2xl font-bold text-slate-100">{kpi.value}</div>
                <p className="text-[11px] text-slate-400 leading-snug">{kpi.definition}</p>
                <div className="text-[11px] text-slate-400">
                  Numerator: <strong className="text-slate-200">{kpi.numerator}</strong> / Denominator: <strong className="text-slate-200">{kpi.denominator}</strong>
                </div>
                <div className="text-[10px] font-mono text-slate-500 pt-1 border-t border-sentinel-800 truncate">
                  {kpi.formula}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* KPI Drill-Through Modal */}
      {(drilldown || drillLoading) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="panel-glass rounded-2xl w-full max-w-4xl max-h-[85vh] overflow-y-auto border border-cyan-500/40 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-sentinel-700/60">
              <div>
                <h3 className="text-base font-bold text-slate-100">
                  {drillLoading ? 'Loading Underlying Records...' : drilldown?.title}
                </h3>
                {drilldown && (
                  <p className="text-xs text-slate-400 mt-0.5">
                    {drilldown.definition} ({drilldown.count} record(s) matched)
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {drilldown && drilldown.records?.length > 0 && (
                  <button
                    onClick={handleExportDrilldownCsv}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700 text-xs text-cyan-300"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                )}
                <button
                  onClick={() => setDrilldown(null)}
                  className="p-1.5 rounded-lg hover:bg-sentinel-800 text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {drilldown && (
              <>
                <div className="p-3 rounded-lg bg-sentinel-950 border border-sentinel-800 text-xs font-mono text-cyan-300 overflow-x-auto">
                  <span className="text-[10px] uppercase text-slate-500 block mb-1">Auditable SQL Query</span>
                  {drilldown.sql_equivalent}
                </div>

                <div className="overflow-x-auto max-h-80">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-sentinel-850 text-slate-400 uppercase text-[10px] sticky top-0">
                      <tr>
                        {drilldown.columns.map((col: string) => (
                          <th key={col} className="p-2.5 border-b border-sentinel-700">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sentinel-800">
                      {drilldown.records.map((rec: any, idx: number) => (
                        <tr key={idx} className="hover:bg-sentinel-850/40">
                          {drilldown.columns.map((col: string) => (
                            <td key={col} className="p-2.5 text-slate-300 truncate max-w-[200px]">
                              {String(rec[col] ?? '')}
                            </td>
                          ))}
                        </tr>
                      ))}
                      {drilldown.records.length === 0 && (
                        <tr>
                          <td colSpan={drilldown.columns.length} className="p-6 text-center text-slate-500">
                            No matching records found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
