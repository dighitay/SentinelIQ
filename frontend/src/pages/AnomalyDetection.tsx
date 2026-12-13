import React, { useState, useEffect } from 'react';
import {
  Activity, Play, ShieldAlert, Cpu, Sparkles, CheckCircle2,
  AlertTriangle, Filter, RefreshCw, BarChart2
} from 'lucide-react';
import { SeverityBadge } from '../components/SeverityBadge';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchDetections, fetchAnomalies, runDetections } from '../services/api';

export const AnomalyDetection: React.FC = () => {
  const [detections, setDetections] = useState<any[]>([]);
  const [anomalies, setAnomalies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const [dets, anoms] = await Promise.all([fetchDetections(), fetchAnomalies()]);
      setDetections(dets);
      setAnomalies(anoms);
    } catch (err) {
      console.error('Failed to load anomaly detection data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunPipeline = async () => {
    try {
      setRunning(true);
      setStatusMsg('Evaluating deterministic rules & fitting Scikit-Learn Isolation Forest...');
      const res = await runDetections();
      setStatusMsg(`Complete: ${res.rule_detections_count} rule triggers, ${res.anomalies_detected_count} ML anomalies identified.`);
      await loadData();
    } catch (err) {
      setStatusMsg('Error: ' + String(err));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Activity className="w-5 h-5 text-cyan-400" />
            Unusual Behavior & AI Warnings
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Automatically spots suspicious activity using both simple safety rules and Artificial Intelligence (AI).
          </p>
        </div>

        <button
          onClick={handleRunPipeline}
          disabled={running}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-slate-950 font-bold text-xs transition-all shadow-[0_0_12px_rgba(6,182,212,0.3)] disabled:opacity-50"
        >
          {running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
          <span>{running ? 'Checking Activity...' : 'Re-Check All Records'}</span>
        </button>
      </div>

      <PageIntroBanner
        title="How does SentinelIQ spot unusual behavior?"
        plainEnglish="1) Rule Checks look for obvious signs—like someone typing the wrong password 3 times in a row. 2) AI Anomaly Detection (Isolation Forest) compares every login's time, address, and port to spot weird combinations that don't fit normal daily habits."
        tip="An AI warning doesn't automatically mean a hacker—it just points out unusual behavior worth double-checking."
      />

      {statusMsg && (
        <div className="p-3 rounded-lg bg-cyan-950/60 border border-cyan-800 text-xs font-mono text-cyan-300">
          {statusMsg}
        </div>
      )}

      {/* Model Spec HUD */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="panel-glass rounded-xl p-4">
          <div className="flex items-center gap-2 text-cyan-400 text-xs font-mono font-bold mb-1">
            <Cpu className="w-4 h-4" />
            <span>MODEL ALGORITHM</span>
          </div>
          <p className="text-lg font-mono font-bold text-slate-100">Isolation Forest</p>
          <p className="text-[10px] font-mono text-slate-500 mt-0.5">Scikit-Learn (Unsupervised Outlier Trees)</p>
        </div>

        <div className="panel-glass rounded-xl p-4">
          <div className="flex items-center gap-2 text-teal-400 text-xs font-mono font-bold mb-1">
            <BarChart2 className="w-4 h-4" />
            <span>FEATURE VECTOR</span>
          </div>
          <p className="text-lg font-mono font-bold text-slate-100">5-D Feature Space</p>
          <p className="text-[10px] font-mono text-slate-500 mt-0.5">Hour, Port, Severity, AuthFail, ExtIP</p>
        </div>

        <div className="panel-glass rounded-xl p-4">
          <div className="flex items-center gap-2 text-red-400 text-xs font-mono font-bold mb-1">
            <ShieldAlert className="w-4 h-4" />
            <span>RULE DETECTIONS</span>
          </div>
          <p className="text-lg font-mono font-bold text-slate-100">{detections.length} Triggered</p>
          <p className="text-[10px] font-mono text-slate-500 mt-0.5">Deterministic Threshold & MITRE</p>
        </div>

        <div className="panel-glass rounded-xl p-4">
          <div className="flex items-center gap-2 text-amber-400 text-xs font-mono font-bold mb-1">
            <Sparkles className="w-4 h-4" />
            <span>ML ANOMALIES</span>
          </div>
          <p className="text-lg font-mono font-bold text-slate-100">{anomalies.length} Flagged</p>
          <p className="text-[10px] font-mono text-slate-500 mt-0.5">Normalized Score &gt; 50/100</p>
        </div>
      </div>

      {/* Isolation Forest Outlier Records Panel */}
      <div className="panel-glass rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-sentinel-700/60">
          <div>
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              Machine Learning Outlier Records (Explainable Isolation Forest)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Each flagged anomaly shows exact feature vectors and natural language explanations of deviation.
            </p>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
            Explainable AI
          </span>
        </div>

        <div className="space-y-3">
          {anomalies.map((anom) => (
            <div
              key={anom.id}
              className="p-4 rounded-lg bg-sentinel-850/90 border border-sentinel-700/60 hover:border-cyan-500/50 transition-colors"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold text-cyan-400">{anom.event_id}</span>
                  <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-red-950/80 border border-red-800/60 text-red-300 text-xs font-mono">
                    <span>Anomaly Score:</span>
                    <strong className="text-red-400">{anom.normalized_score}/100</strong>
                  </div>
                </div>
                <span className="text-[10px] font-mono text-slate-500">
                  Detected: {new Date(anom.detected_at).toLocaleString()}
                </span>
              </div>

              <p className="text-xs text-slate-300 mt-2 font-mono">{anom.explanation}</p>

              {/* Feature vectors inspector */}
              {anom.features_json && (
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] font-mono">
                  <div className="p-2 rounded bg-sentinel-950/80 border border-sentinel-800">
                    <span className="text-slate-500 block text-[9px] uppercase">Hour of Day</span>
                    <span className="text-slate-200 font-bold">{anom.features_json.hour}:00 UTC</span>
                  </div>
                  <div className="p-2 rounded bg-sentinel-950/80 border border-sentinel-800">
                    <span className="text-slate-500 block text-[9px] uppercase">Port</span>
                    <span className="text-slate-200 font-bold">{anom.features_json.port}</span>
                  </div>
                  <div className="p-2 rounded bg-sentinel-950/80 border border-sentinel-800">
                    <span className="text-slate-500 block text-[9px] uppercase">Severity Score</span>
                    <span className="text-slate-200 font-bold">{anom.features_json.severity_score}</span>
                  </div>
                  <div className="p-2 rounded bg-sentinel-950/80 border border-sentinel-800">
                    <span className="text-slate-500 block text-[9px] uppercase">Failed Auth</span>
                    <span className={anom.features_json.is_failed_auth ? 'text-red-400 font-bold' : 'text-slate-400'}>
                      {anom.features_json.is_failed_auth ? 'TRUE' : 'FALSE'}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-sentinel-950/80 border border-sentinel-800">
                    <span className="text-slate-500 block text-[9px] uppercase">External Source IP</span>
                    <span className={anom.features_json.is_external_ip ? 'text-amber-400 font-bold' : 'text-slate-400'}>
                      {anom.features_json.is_external_ip ? 'TRUE' : 'FALSE'}
                    </span>
                  </div>
                </div>
              )}
            </div>
          ))}
          {anomalies.length === 0 && (
            <p className="text-xs text-slate-500 font-mono text-center py-8">
              No anomalies detected. Run the detection pipeline or attack simulation to analyze events.
            </p>
          )}
        </div>
      </div>

      {/* Deterministic Rule Detections Table */}
      <div className="panel-glass rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-sentinel-700/60">
          <div>
            <h2 className="text-sm font-mono font-bold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-red-400" />
              Deterministic Rule Triggers
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Verified rule-based matches across authentication anomalies, IOC feeds, and critical assets.
            </p>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sentinel-800 text-slate-400 border border-sentinel-700/60">
            {detections.length} Detections
          </span>
        </div>

        <div className="space-y-3">
          {detections.map((det) => (
            <div
              key={det.id}
              className="p-3.5 rounded-lg bg-sentinel-850/80 border border-sentinel-700/60 space-y-2 text-xs font-mono"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-100">{det.rule_name}</span>
                  <SeverityBadge severity={det.severity} size="sm" />
                </div>
                <span className="text-[10px] text-slate-500">
                  {new Date(det.detected_at).toLocaleTimeString()}
                </span>
              </div>

              <p className="text-slate-300">{det.explanation}</p>

              <div className="p-2 rounded bg-sentinel-950/80 border border-sentinel-800 text-[11px] text-cyan-300">
                <strong>Recommended Next Step:</strong> {det.recommended_investigation}
              </div>

              <div className="flex items-center gap-4 text-[10px] text-slate-500 pt-1">
                <span>Rule Code: <strong>{det.rule_code}</strong></span>
                {det.affected_user && <span>User: <strong>{det.affected_user}</strong></span>}
                {det.affected_asset && <span>Asset: <strong>{det.affected_asset}</strong></span>}
                {det.affected_ip && <span>IP: <strong>{det.affected_ip}</strong></span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
