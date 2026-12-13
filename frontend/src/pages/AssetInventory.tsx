import React, { useState, useEffect } from 'react';
import {
  Server, ShieldAlert, Cpu, HardDrive, CheckCircle2,
  ChevronRight, ArrowRight, Bug, RefreshCw, AlertTriangle
} from 'lucide-react';
import { SeverityBadge } from '../components/SeverityBadge';
import { PageIntroBanner } from '../components/PageIntroBanner';
import { fetchAssets, fetchAssetRisk } from '../services/api';

export const AssetInventory: React.FC = () => {
  const [assets, setAssets] = useState<any[]>([]);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [riskAssessment, setRiskAssessment] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [assessing, setAssessing] = useState(false);

  const loadAssets = async () => {
    try {
      setLoading(true);
      const data = await fetchAssets();
      setAssets(data);
      if (data.length > 0 && !selectedAssetId) {
        setSelectedAssetId(data[0].asset_id);
      }
    } catch (err) {
      console.error('Failed to load assets:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadRisk = async (assetId: string) => {
    try {
      setAssessing(true);
      const res = await fetchAssetRisk(assetId);
      setRiskAssessment(res);
    } catch (err) {
      console.error('Failed to load risk for asset:', err);
    } finally {
      setAssessing(false);
    }
  };

  useEffect(() => {
    loadAssets();
  }, []);

  useEffect(() => {
    if (selectedAssetId) {
      loadRisk(selectedAssetId);
    }
  }, [selectedAssetId]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-bold text-slate-100 flex items-center gap-2">
          <Server className="w-5 h-5 text-cyan-400" />
          Device Safety Scores (Computers & Servers)
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Click any computer on the left to see its Risk Score (0–100) and the exact reasons behind that score.
        </p>
      </div>

      <PageIntroBanner
        title="How is a computer's Risk Score calculated?"
        plainEnglish="Instead of guessing, SentinelIQ adds up points from 4 clear areas: How important the computer is (up to 25 pts), How serious its warnings are (up to 30 pts), How often warnings happen (up to 20 pts), and Unpatched software bugs (up to 25 pts)."
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column: Asset Directory */}
        <div className="panel-glass rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-sentinel-700/60">
            <span className="text-xs font-mono font-bold uppercase text-slate-300">
              Managed Hosts ({assets.length})
            </span>
          </div>

          <div className="space-y-2.5 max-h-[calc(100vh-18rem)] overflow-y-auto">
            {assets.map((a) => {
              const isSelected = a.asset_id === selectedAssetId;
              return (
                <div
                  key={a.id}
                  onClick={() => setSelectedAssetId(a.asset_id)}
                  className={`p-3.5 rounded-lg border cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-sentinel-800 border-cyan-500/80 shadow-[0_0_12px_rgba(6,182,212,0.15)]'
                      : 'bg-sentinel-850/70 border-sentinel-700/60 hover:border-slate-500'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-cyan-400">{a.asset_id}</span>
                    <SeverityBadge severity={a.criticality} size="sm" />
                  </div>
                  <p className="text-xs font-medium text-slate-200 mt-1 line-clamp-1">{a.name}</p>
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mt-2">
                    <span>IP: {a.ip_address}</span>
                    <span>{a.event_count} Events</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column (2 cols): Explainable Risk Engine Inspector */}
        <div className="lg:col-span-2 space-y-5">
          {riskAssessment && (
            <div className="panel-glass rounded-xl p-5 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-sentinel-700/60">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-cyan-400">{riskAssessment.target_id}</span>
                    <SeverityBadge severity={riskAssessment.risk_level} size="sm" />
                  </div>
                  <h2 className="text-base font-bold text-slate-100 mt-1">
                    Explainable Risk Assessment Dossier
                  </h2>
                </div>

                <div className="text-right">
                  <div className="text-3xl font-mono font-bold text-cyan-400">
                    {riskAssessment.overall_score}
                    <span className="text-xs text-slate-500"> / 100</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-400 block uppercase">
                    Confidence: {Math.round((riskAssessment.confidence_score || 0.9) * 100)}%
                  </span>
                </div>
              </div>

              {/* Mathematical Factor Breakdown Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
                <div className="p-3 rounded-lg bg-sentinel-850 border border-sentinel-700/60">
                  <span className="text-[10px] uppercase text-slate-500 block">Criticality (Max 25)</span>
                  <span className="text-lg font-bold text-slate-100 mt-1 block">
                    {riskAssessment.breakdown?.asset_criticality || 0} pts
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-sentinel-850 border border-sentinel-700/60">
                  <span className="text-[10px] uppercase text-slate-500 block">Severity (Max 30)</span>
                  <span className="text-lg font-bold text-slate-100 mt-1 block">
                    {riskAssessment.breakdown?.event_severity || 0} pts
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-sentinel-850 border border-sentinel-700/60">
                  <span className="text-[10px] uppercase text-slate-500 block">Frequency (Max 20)</span>
                  <span className="text-lg font-bold text-slate-100 mt-1 block">
                    {riskAssessment.breakdown?.activity_frequency || 0} pts
                  </span>
                </div>

                <div className="p-3 rounded-lg bg-sentinel-850 border border-sentinel-700/60">
                  <span className="text-[10px] uppercase text-slate-500 block">Vulnerabilities (Max 25)</span>
                  <span className="text-lg font-bold text-slate-100 mt-1 block">
                    {riskAssessment.breakdown?.vulnerability_exposure || 0} pts
                  </span>
                </div>
              </div>

              {/* Explanation Narrative */}
              <div className="p-4 rounded-lg bg-sentinel-950/80 border border-sentinel-800 text-xs font-mono text-slate-300 space-y-1">
                <span className="text-cyan-400 font-bold uppercase text-[10px] block">
                  Explainable Decision Trail
                </span>
                <p>{riskAssessment.explanation}</p>
              </div>

              {/* Positive and Negative Adjusters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-mono">
                <div className="p-3 rounded-lg bg-red-950/30 border border-red-900/60 space-y-1.5">
                  <span className="text-red-400 font-bold text-[10px] uppercase block">
                    Positive Risk Adjusters (Threat Drivers)
                  </span>
                  {riskAssessment.positive_adjusters?.length > 0 ? (
                    riskAssessment.positive_adjusters.map((adj: string, idx: number) => (
                      <div key={idx} className="text-slate-300">• {adj}</div>
                    ))
                  ) : (
                    <div className="text-slate-500">No positive risk modifiers active.</div>
                  )}
                </div>

                <div className="p-3 rounded-lg bg-emerald-950/30 border border-emerald-900/60 space-y-1.5">
                  <span className="text-emerald-400 font-bold text-[10px] uppercase block">
                    Mitigating Dampeners (Defensive Controls)
                  </span>
                  {riskAssessment.negative_adjusters?.length > 0 ? (
                    riskAssessment.negative_adjusters.map((adj: string, idx: number) => (
                      <div key={idx} className="text-slate-300">• {adj}</div>
                    ))
                  ) : (
                    <div className="text-slate-500">No mitigating control dampeners applied.</div>
                  )}
                </div>
              </div>

              {/* Suggested Next Step */}
              <div className="p-3.5 rounded-lg bg-cyan-950/40 border border-cyan-800/80 text-xs font-mono text-cyan-300 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-slate-100 uppercase text-[10px]">
                    Prescriptive Next Investigative Step:
                  </strong>
                  <span>{riskAssessment.next_step}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
