import React, { useState, useEffect } from 'react';
import {
  Crosshair, ShieldAlert, Globe, Hash, ShieldCheck,
  AlertTriangle, Filter, CheckCircle2, RefreshCw
} from 'lucide-react';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchThreatIndicators, fetchThreatMatches } from '../services/api';

export const ThreatIntelligence: React.FC = () => {
  const [indicators, setIndicators] = useState<any[]>([]);
  const [matches, setMatches] = useState<any[]>([]);
  const [filterType, setFilterType] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      setLoading(true);
      const [ind, mat] = await Promise.all([
        fetchThreatIndicators(filterType || undefined),
        fetchThreatMatches()
      ]);
      setIndicators(ind);
      setMatches(mat);
    } catch (err) {
      console.error('Failed to load threat intel data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [filterType]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Crosshair className="w-5 h-5 text-red-400" />
            Known Dangerous Addresses (Watchlist)
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            A watchlist of internet addresses, fake websites, and harmful files linked to cybercrime. Automatically checked against your company activity.
          </p>
        </div>

        <button
          onClick={loadData}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60 hover:border-cyan-500/60 text-xs font-medium text-slate-200"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Check Watchlist</span>
        </button>
      </div>

      <PageIntroBanner
        title="Why keep a watchlist?"
        plainEnglish="If any company computer communicates with a known dangerous address on this watchlist, a red warning box appears right here so you know immediately."
      />

      {/* Live Threat Telemetry Matches Banner */}
      {matches.length > 0 && (
        <div className="p-4 rounded-xl bg-red-950/60 border border-red-700/80 shadow-[0_0_15px_rgba(239,68,68,0.2)] space-y-2">
          <div className="flex items-center gap-2 text-red-400 text-xs font-mono font-bold">
            <AlertTriangle className="w-4 h-4 animate-bounce" />
            <span>CRITICAL ALERT: {matches.length} TELEMETRY EVENTS MATCH ACTIVE THREAT INDICATORS</span>
          </div>
          <div className="space-y-1.5 text-xs font-mono text-slate-200">
            {matches.map((m, idx) => (
              <div key={idx} className="flex items-center justify-between p-2 rounded bg-sentinel-950/80 border border-red-900/60">
                <span className="text-red-400 font-bold">{m.matched_indicator}</span>
                <span className="text-slate-300">{m.threat_type}</span>
                <span className="text-slate-400">Event: {m.event_id}</span>
                <span className="text-cyan-300">Host: {m.asset_id || 'N/A'}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex items-center gap-2">
        {['', 'IP', 'Domain', 'Hash'].map((type) => (
          <button
            key={type}
            onClick={() => setFilterType(type)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors ${
              filterType === type
                ? 'bg-cyan-500 text-slate-950 font-bold'
                : 'bg-sentinel-850 text-slate-400 border border-sentinel-700/60 hover:text-slate-200'
            }`}
          >
            {type || 'All Indicators'}
          </button>
        ))}
      </div>

      {/* Indicators Table */}
      <div className="panel-glass rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono">
            <thead className="bg-sentinel-850/90 text-slate-400 uppercase text-[11px] border-b border-sentinel-700/60">
              <tr>
                <th className="py-3 px-4">Indicator Value</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Threat Classification</th>
                <th className="py-3 px-4">Confidence</th>
                <th className="py-3 px-4">Feed Source</th>
                <th className="py-3 px-4">Associated CVE</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sentinel-800">
              {indicators.map((ind) => (
                <tr key={ind.id} className="hover:bg-sentinel-850/50">
                  <td className="py-3 px-4 font-bold text-cyan-300 truncate max-w-[240px]">
                    {ind.indicator_value}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded bg-sentinel-800 border border-sentinel-700 text-slate-300">
                      {ind.indicator_type}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-200">{ind.threat_type}</td>
                  <td className="py-3 px-4">
                    <span className={`font-bold ${ind.confidence >= 90 ? 'text-red-400' : 'text-amber-400'}`}>
                      {ind.confidence}%
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-400">{ind.source}</td>
                  <td className="py-3 px-4 text-rose-400 font-bold">{ind.cve_references || '-'}</td>
                  <td className="py-3 px-4 text-center">
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Active
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
