import React, { useState, useEffect } from 'react';
import {
  ShieldAlert, Activity, AlertOctagon, Server, CheckCircle,
  ArrowRight, Terminal, Play, UploadCloud,
  Network, Shield, Compass, Sparkles
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, PieChart, Pie, Cell } from 'recharts';
import { StatCard } from '../components/StatCard';
import { SeverityBadge } from '../components/SeverityBadge';
import { HowItWorksModal } from '../components/HowItWorksModal';
import {
  fetchHealth, fetchEdaSummary, fetchDetections, fetchFleetRisk,
  fetchRecommendations, fetchIncidents, fetchDataQualityScorecard, runSimulation
} from '../services/api';
import { PageId } from '../components/Sidebar';

interface OverviewProps {
  onNavigate: (page: PageId) => void;
}

export const Overview: React.FC<OverviewProps> = ({ onNavigate }) => {
  const [health, setHealth] = useState<any>(null);
  const [eda, setEda] = useState<any>(null);
  const [detections, setDetections] = useState<any[]>([]);
  const [fleetRisk, setFleetRisk] = useState<any>(null);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [quality, setQuality] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showGuide, setShowGuide] = useState(false);
  const [simulating, setSimulating] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      const [h, e, d, r, recs, inc, q] = await Promise.all([
        fetchHealth(),
        fetchEdaSummary(),
        fetchDetections(),
        fetchFleetRisk(),
        fetchRecommendations(),
        fetchIncidents(),
        fetchDataQualityScorecard()
      ]);
      setHealth(h);
      setEda(e);
      setDetections(d);
      setFleetRisk(r);
      setRecommendations(recs);
      setIncidents(inc);
      setQuality(q);
    } catch (err) {
      console.error('Failed to load dashboard overview data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleQuickSimulate = async () => {
    try {
      setSimulating(true);
      await runSimulation();
      await loadData();
    } catch (err) {
      alert('Simulation error: ' + String(err));
    } finally {
      setSimulating(false);
    }
  };

  const SEVERITY_COLORS: Record<string, string> = {
    Critical: '#EF4444',
    High: '#F97316',
    Medium: '#EAB308',
    Low: '#10B981',
  };

  const pieData = (eda?.severity_distribution || []).map((s: any) => ({
    name: s.severity,
    value: s.count,
    color: SEVERITY_COLORS[s.severity] || '#38BDF8'
  }));

  const openCasesCount = incidents.filter((i: any) => i.status !== 'Closed').length;
  const avgRisk = fleetRisk?.fleet_average_risk || 0;

  return (
    <div className="space-y-6">
      {/* Friendly Welcome & Status Banner */}
      <div className="panel-glass rounded-2xl p-5 border border-sentinel-700/60 bg-gradient-to-r from-sentinel-900 via-sentinel-850 to-sentinel-900 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-cyan-400" />
            <h1 className="text-lg font-bold text-slate-100">
              Welcome to SentinelIQ
            </h1>
            <span className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
              openCasesCount > 0
                ? 'bg-amber-950/70 text-amber-300 border-amber-700/60'
                : 'bg-emerald-950/70 text-emerald-300 border-emerald-700/60'
            }`}>
              {openCasesCount > 0 ? `${openCasesCount} Open Security Case${openCasesCount > 1 ? 's' : ''}` : 'All Looking Safe'}
            </span>
          </div>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            This dashboard checks your company's computer logins and file records for unusual activity, explains why anything looks risky in plain English, and tells you what to do next.
          </p>
        </div>

        <button
          onClick={() => setShowGuide(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-xs font-semibold text-cyan-300 transition-colors self-start md:self-auto flex-shrink-0"
        >
          <Compass className="w-4 h-4 text-cyan-400" />
          <span>New Here? Open Easy Guide</span>
        </button>
      </div>

      {/* Simple 1-Click Actions */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2.5">
          What would you like to do?
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            onClick={handleQuickSimulate}
            disabled={simulating}
            className="p-4 rounded-xl bg-gradient-to-br from-red-950/50 to-sentinel-850 border border-red-800/50 hover:border-red-500 text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="p-2 rounded-lg bg-red-950 text-red-400 border border-red-800/80">
                <Play className="w-4 h-4 fill-current" />
              </span>
              <span className="text-xs font-semibold text-red-400 group-hover:translate-x-0.5 transition-transform">Try Demo &rarr;</span>
            </div>
            <p className="text-sm font-bold text-slate-100 mt-2.5">Test Sample Attack</p>
            <p className="text-xs text-slate-400 mt-0.5">Run a safe practice attack to see alerts & timelines in action.</p>
          </button>

          <button
            onClick={() => onNavigate('quality')}
            className="p-4 rounded-xl bg-gradient-to-br from-teal-950/50 to-sentinel-850 border border-teal-800/50 hover:border-teal-500 text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="p-2 rounded-lg bg-teal-950 text-teal-400 border border-teal-800/80">
                <UploadCloud className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-teal-400 group-hover:translate-x-0.5 transition-transform">Upload &rarr;</span>
            </div>
            <p className="text-sm font-bold text-slate-100 mt-2.5">Upload Log Files</p>
            <p className="text-xs text-slate-400 mt-0.5">Import your own CSV/JSON file and check its quality score.</p>
          </button>

          <button
            onClick={() => onNavigate('graph')}
            className="p-4 rounded-xl bg-gradient-to-br from-cyan-950/50 to-sentinel-850 border border-cyan-800/50 hover:border-cyan-500 text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="p-2 rounded-lg bg-cyan-950 text-cyan-400 border border-cyan-800/80">
                <Network className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-cyan-400 group-hover:translate-x-0.5 transition-transform">View Map &rarr;</span>
            </div>
            <p className="text-sm font-bold text-slate-100 mt-2.5">Visual Connection Map</p>
            <p className="text-xs text-slate-400 mt-0.5">See a picture of how users, computers, and alerts connect.</p>
          </button>

          <button
            onClick={() => onNavigate('sql')}
            className="p-4 rounded-xl bg-gradient-to-br from-indigo-950/50 to-sentinel-850 border border-indigo-800/50 hover:border-indigo-500 text-left transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="p-2 rounded-lg bg-indigo-950 text-indigo-400 border border-indigo-800/80">
                <Terminal className="w-4 h-4" />
              </span>
              <span className="text-xs font-semibold text-indigo-400 group-hover:translate-x-0.5 transition-transform">Ask &rarr;</span>
            </div>
            <p className="text-sm font-bold text-slate-100 mt-2.5">Ask Questions (SQL)</p>
            <p className="text-xs text-slate-400 mt-0.5">Click ready-made questions to get instant answers from data.</p>
          </button>
        </div>
      </div>

      {/* Plain-English Summary Numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Records Checked"
          value={health?.total_events || 0}
          subtitle="Total logins & activities saved"
          icon={ShieldAlert}
          badge="Click to Browse"
          badgeColor="cyan"
          onClick={() => onNavigate('events')}
        />

        <StatCard
          title="Warnings Spotted"
          value={detections.length}
          subtitle="Unusual activities flagged by AI & rules"
          icon={Activity}
          badge="See Warnings"
          badgeColor="red"
          onClick={() => onNavigate('anomalies')}
        />

        <StatCard
          title="Open Security Cases"
          value={openCasesCount}
          subtitle="Cases waiting to be reviewed"
          icon={AlertOctagon}
          badge="Open Cases"
          badgeColor="amber"
          onClick={() => onNavigate('incidents')}
        />

        <StatCard
          title="Average Device Risk"
          value={`${avgRisk} / 100`}
          subtitle={`Data quality health: ${quality?.overall_quality_score || 100}%`}
          icon={Server}
          badge={avgRisk >= 75 ? 'Urgent' : avgRisk >= 50 ? 'Alert' : 'Monitored'}
          badgeColor={avgRisk >= 50 ? 'red' : 'emerald'}
          onClick={() => onNavigate('assets')}
        />
      </div>

      {/* Plain-English Risk Meter Key */}
      <div className="panel-glass rounded-xl p-3.5 border border-sentinel-700/60 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-200">
          <Shield className="w-4 h-4 text-cyan-400" />
          <span className="font-bold">How to Read Risk Scores (0 to 100):</span>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-950/80 border border-emerald-800 text-emerald-300">
            🟢 0–24: Safe (Normal)
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-amber-950/80 border border-amber-800 text-amber-300">
            🟡 25–49: Watch (Minor Issues)
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-orange-950/80 border border-orange-800 text-orange-300">
            🟠 50–74: Needs Attention
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-red-950/80 border border-red-800 text-red-300">
            🔴 75–100: Urgent Action
          </span>
        </div>
      </div>

      {/* Easy-to-Read Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 panel-glass rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                When Activity Happened (24-Hour Chart)
              </h2>
              <p className="text-xs text-slate-400">
                Shows which hours of the day had the most logins and network traffic. Spikes late at night can be a clue.
              </p>
            </div>
            <button
              onClick={() => onNavigate('eda')}
              className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 flex-shrink-0"
            >
              <span>More Charts</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={eda?.events_by_hour || []} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="cyberArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <XAxis dataKey="hour" stroke="#64748b" fontSize={11} />
                <YAxis stroke="#64748b" fontSize={11} />
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B0F19', borderColor: '#253556', borderRadius: '8px', fontSize: '12px' }}
                  itemStyle={{ color: '#22D3EE' }}
                />
                <Area type="monotone" dataKey="count" name="Events" stroke="#06B6D4" strokeWidth={2} fillOpacity={1} fill="url(#cyberArea)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Severity Breakdown Donut Chart */}
        <div className="panel-glass rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-100">
              How Serious Are the Events?
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Breakdown of all recorded events from Low (safe) to Critical (urgent).
            </p>
          </div>

          <div className="h-44 relative flex items-center justify-center my-2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={70}
                  paddingAngle={4}
                  dataKey="value"
                >
                  {pieData.map((entry: any, index: number) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ backgroundColor: '#0B0F19', borderColor: '#253556', borderRadius: '8px', fontSize: '12px' }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="absolute text-center">
              <span className="text-xl font-bold text-slate-100">{health?.total_events || 0}</span>
              <p className="text-[10px] text-slate-400">Total Records</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            {pieData.map((item: any) => (
              <div key={item.name} className="flex items-center gap-2 p-2 rounded-lg bg-sentinel-850/80 border border-sentinel-700/40">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-slate-300">{item.name}:</span>
                <span className="font-bold text-slate-100">{item.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Panels: Plain-English Warnings & What To Do Next */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="panel-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                Latest Warnings Found
              </h2>
              <p className="text-xs text-slate-400">Plain-English reasons why the system flagged these activities.</p>
            </div>
            <button
              onClick={() => onNavigate('anomalies')}
              className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1"
            >
              <span>See All Warnings</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-3">
            {detections.slice(0, 4).map((d: any) => (
              <div
                key={d.id}
                className="p-3.5 rounded-xl bg-sentinel-850/90 border border-sentinel-700/60 hover:border-cyan-500/50 transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-slate-100">{d.rule_name}</span>
                      <SeverityBadge severity={d.severity} size="sm" />
                    </div>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      <strong className="text-slate-200">Why flagged:</strong> {d.explanation}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
                      {d.affected_user && <span>Person: <strong className="text-cyan-300">{d.affected_user}</strong></span>}
                      {d.affected_asset && <span>Computer: <strong className="text-cyan-300">{d.affected_asset}</strong></span>}
                      {d.affected_ip && <span>Address: <strong className="text-amber-300">{d.affected_ip}</strong></span>}
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {detections.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-8">
                No warnings right now. Click "Test Sample Attack" at the top to see an example!
              </p>
            )}
          </div>
        </div>

        <div className="panel-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-100">
                What Should You Do Next?
              </h2>
              <p className="text-xs text-slate-400">Simple step-by-step suggestions based on the current data.</p>
            </div>
            <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-sentinel-800 text-slate-300 border border-sentinel-700/60">
              {recommendations.length} Suggestions
            </span>
          </div>

          <div className="space-y-3">
            {recommendations.slice(0, 4).map((rec: any) => (
              <div
                key={rec.id}
                className="p-3.5 rounded-xl bg-sentinel-850/90 border border-sentinel-700/60 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-100">{rec.title}</span>
                  <SeverityBadge severity={rec.priority === 'Urgent' ? 'Critical' : rec.priority} size="sm" />
                </div>
                <p className="text-slate-300 leading-relaxed">{rec.description}</p>
                <div className="p-2.5 rounded-lg bg-sentinel-950/80 border border-sentinel-800 text-xs text-cyan-300 flex items-start gap-2">
                  <CheckCircle className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                  <span><strong>Next Step:</strong> {rec.suggested_action}</span>
                </div>
              </div>
            ))}
            {recommendations.length === 0 && (
              <p className="text-xs text-slate-500 text-center py-8">
                Everything looks good — no urgent tasks pending.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Guide Modal */}
      <HowItWorksModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        onRunSimulation={handleQuickSimulate}
      />
    </div>
  );
};
