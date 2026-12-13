import React, { useState, useEffect } from 'react';
import {
  GitMerge, Play, CheckCircle, XCircle, Clock, ShieldCheck,
  AlertCircle, RefreshCw, ArrowRight, ExternalLink
} from 'lucide-react';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchCorrelations, runCorrelations, updateCorrelationFeedback } from '../services/api';

export const AlertCorrelation: React.FC = () => {
  const [correlations, setCorrelations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await fetchCorrelations();
      setCorrelations(data);
    } catch (err) {
      console.error('Failed to load correlations:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRunCorrelations = async () => {
    try {
      setRunning(true);
      setStatusMsg('Evaluating multi-factor temporal & identity event clusters...');
      const res = await runCorrelations();
      setStatusMsg(`Correlation run complete: ${res.new_correlations} relationships identified.`);
      await loadData();
    } catch (err) {
      setStatusMsg('Error: ' + String(err));
    } finally {
      setRunning(false);
    }
  };

  const handleFeedback = async (id: string, newStatus: string) => {
    try {
      await updateCorrelationFeedback(id, newStatus);
      await loadData();
    } catch (err) {
      alert('Failed to update feedback: ' + String(err));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <GitMerge className="w-5 h-5 text-cyan-400" />
            Connected Clues (Related Events)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Groups separate warnings together when they share the same person, internet address, or happen right after one another.
          </p>
        </div>

        <button
          onClick={handleRunCorrelations}
          disabled={running}
          className="flex items-center gap-2 px-4 py-2 rounded-lg bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-slate-950 font-bold text-xs transition-all shadow-[0_0_12px_rgba(6,182,212,0.3)] disabled:opacity-50"
        >
          {running ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4 fill-current" />}
          <span>{running ? 'Grouping Clues...' : 'Find Connected Clues'}</span>
        </button>
      </div>

      <PageIntroBanner
        title="Why group clues together?"
        plainEnglish="Instead of reading 10 separate small warnings, SentinelIQ connects clues that appear to be part of the same event—and lets you click 'Confirm' if the connection makes sense or 'Reject' if it's a coincidence."
      />

      {statusMsg && (
        <div className="p-3 rounded-lg bg-cyan-950/60 border border-cyan-800 text-xs font-mono text-cyan-300">
          {statusMsg}
        </div>
      )}

      {/* Correlations List */}
      <div className="space-y-4">
        {correlations.map((corr) => {
          const isConfirmed = corr.analyst_status === 'Confirmed';
          const isRejected = corr.analyst_status === 'Rejected';

          return (
            <div
              key={corr.id}
              className={`panel-glass rounded-xl p-5 border transition-all ${
                isConfirmed
                  ? 'border-emerald-700/60'
                  : isRejected
                  ? 'border-slate-800 opacity-60'
                  : 'border-sentinel-700/60'
              }`}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-sentinel-800">
                <div className="flex items-center gap-3">
                  <span className="text-xs font-mono font-bold text-cyan-400">{corr.correlation_id}</span>
                  <span className="text-xs font-mono font-bold text-slate-200">{corr.correlation_type}</span>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded border uppercase ${
                    corr.evidence_strength === 'High'
                      ? 'bg-red-950 text-red-400 border-red-800'
                      : 'bg-amber-950 text-amber-400 border-amber-800'
                  }`}>
                    {corr.evidence_strength} Strength
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono text-slate-400">
                    Confidence: <strong className="text-cyan-300">{Math.round(corr.confidence_score * 100)}%</strong>
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-sentinel-800 text-slate-300 border border-sentinel-700">
                    {corr.analyst_status}
                  </span>
                </div>
              </div>

              {/* Body */}
              <div className="py-3 text-xs font-mono space-y-2">
                <p className="text-slate-200">{corr.explanation}</p>
                <div className="flex flex-wrap items-center gap-4 text-slate-400 text-[11px] pt-1">
                  <span>Primary Key: <strong className="text-slate-300">{corr.primary_identifier}</strong></span>
                  <span>Events Linked: <strong className="text-cyan-400">{corr.event_count}</strong></span>
                  <span>Time Span: <strong className="text-slate-300">{corr.time_span_seconds}s</strong></span>
                </div>

                {/* Evidence event IDs */}
                {corr.event_ids && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-2">
                    <span className="text-[10px] uppercase text-slate-500 mr-1">Event Chain:</span>
                    {corr.event_ids.map((eid: string) => (
                      <span key={eid} className="text-[10px] px-2 py-0.5 rounded bg-sentinel-950 border border-sentinel-800 text-cyan-300 font-mono">
                        {eid}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Analyst Decision Actions */}
              <div className="pt-3 border-t border-sentinel-800/80 flex items-center justify-between text-xs font-mono">
                <span className="text-slate-500 text-[11px]">
                  Analyst Validation Loop: Confirming or rejecting proposed relationships trains correlation weights.
                </span>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleFeedback(corr.correlation_id, 'Confirmed')}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs transition-colors ${
                      isConfirmed
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'bg-emerald-950/80 hover:bg-emerald-900 text-emerald-300 border border-emerald-800/60'
                    }`}
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>Confirm</span>
                  </button>

                  <button
                    onClick={() => handleFeedback(corr.correlation_id, 'Rejected')}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded text-xs transition-colors ${
                      isRejected
                        ? 'bg-red-500 text-slate-950 font-bold'
                        : 'bg-red-950/80 hover:bg-red-900 text-red-300 border border-red-800/60'
                    }`}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {correlations.length === 0 && (
          <div className="panel-glass rounded-xl p-8 text-center font-mono text-xs text-slate-500">
            No active event correlations. Run the correlation engine or attack simulator.
          </div>
        )}
      </div>
    </div>
  );
};
