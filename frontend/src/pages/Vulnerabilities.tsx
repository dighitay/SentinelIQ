import React, { useState, useEffect } from 'react';
import {
  Bug, ShieldAlert, CheckCircle2, AlertOctagon,
  ExternalLink, Search, RefreshCw, FileText
} from 'lucide-react';
import { SeverityBadge } from '../components/SeverityBadge';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchVulnerabilities } from '../services/api';

export const Vulnerabilities: React.FC = () => {
  const [vulns, setVulns] = useState<any[]>([]);
  const [cisaOnly, setCisaOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await fetchVulnerabilities(cisaOnly);
      setVulns(data);
    } catch (err) {
      console.error('Failed to load vulnerabilities:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [cisaOnly]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
            <Bug className="w-5 h-5 text-rose-400" />
            Software Weaknesses & Updates Needed
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Lists known security bugs in software used on your computers and explains how to fix them.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer bg-sentinel-850 px-3 py-1.5 rounded-lg border border-sentinel-700/60">
            <input
              type="checkbox"
              checked={cisaOnly}
              onChange={(e) => setCisaOnly(e.target.checked)}
              className="rounded bg-sentinel-950 border-sentinel-700 text-rose-500 focus:ring-0"
            />
            <span>Actively Exploited Only (Urgent)</span>
          </label>

          <button
            onClick={loadData}
            className="p-1.5 rounded-lg bg-sentinel-850 border border-sentinel-700/60 text-slate-400 hover:text-cyan-400"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      <PageIntroBanner
        title="What does 'CISA KEV Exploited' mean?"
        plainEnglish="Every software bug has an official ID (like CVE-2024-21413) and a danger score from 0 to 10. Items labeled 'CISA KEV EXPLOITED' mean cybercriminals are actively using that bug in the real world right now—so those should be updated first."
      />

      {/* Vulnerabilities Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {vulns.map((v) => (
          <div
            key={v.id}
            className={`panel-glass rounded-xl p-5 border space-y-3 ${
              v.is_cisa_kev ? 'border-rose-700/60' : 'border-sentinel-700/60'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono font-bold text-rose-400">{v.cve_id}</span>
                  <SeverityBadge severity={v.severity} size="sm" />
                  {v.is_cisa_kev && (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-red-950 text-red-300 border border-red-800 font-bold uppercase tracking-wider">
                      CISA KEV EXPLOITED
                    </span>
                  )}
                </div>
                <h3 className="text-xs font-bold text-slate-200 mt-1">{v.title}</h3>
              </div>
              <div className="text-right">
                <span className="text-lg font-mono font-bold text-rose-400">{v.cvss_score}</span>
                <span className="text-[9px] font-mono text-slate-500 block uppercase">CVSS v3.1</span>
              </div>
            </div>

            <p className="text-xs text-slate-300 font-mono">{v.description}</p>

            {/* Affected Assets */}
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono pt-1">
              <span className="text-slate-500 text-[10px] uppercase">Affected Enterprise Hosts:</span>
              {v.affected_assets?.length > 0 ? (
                v.affected_assets.map((assetId: string) => (
                  <span key={assetId} className="px-2 py-0.5 rounded bg-sentinel-950 border border-sentinel-800 text-cyan-300">
                    {assetId}
                  </span>
                ))
              ) : (
                <span className="text-slate-500">None detected</span>
              )}
            </div>

            {/* Remediation */}
            <div className="p-3 rounded-lg bg-sentinel-950/80 border border-sentinel-800 text-[11px] font-mono text-slate-300 space-y-1">
              <span className="text-emerald-400 font-bold uppercase text-[10px] block">
                Remediation Guidance
              </span>
              <p>{v.remediation}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
