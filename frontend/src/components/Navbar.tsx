import React, { useState, useEffect } from 'react';
import { ShieldAlert, Play, RefreshCw, HelpCircle, CheckCircle2 } from 'lucide-react';
import { runSimulation } from '../services/api';
import { HowItWorksModal } from './HowItWorksModal';
import { ThemeSelector } from './ThemeSelector';

interface NavbarProps {
  onRefresh?: () => void;
  onSimulationSuccess?: (result: any) => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onRefresh, onSimulationSuccess }) => {
  const [simulating, setSimulating] = useState(false);
  const [showGuide, setShowGuide] = useState(false);

  const handleRunSimulation = async () => {
    try {
      setSimulating(true);
      const res = await runSimulation();
      if (onSimulationSuccess) onSimulationSuccess(res);
      if (onRefresh) onRefresh();
    } catch (err) {
      alert('Simulation error: ' + String(err));
    } finally {
      setSimulating(false);
    }
  };

  return (
    <>
      <header className="h-16 border-b border-sentinel-700/60 bg-sentinel-900/95 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between sticky top-0 z-40 transition-colors">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-cyan-500 to-teal-500 flex items-center justify-center shadow-[0_0_15px_rgba(6,182,212,0.35)]">
            <ShieldAlert className="w-5 h-5 text-slate-950 font-bold" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-lg tracking-tight text-slate-100">
                Sentinel<span className="text-cyan-400">IQ</span>
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-950/80 border border-emerald-700/60 text-emerald-300 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                System Active
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden md:block">
              Simple Security Monitoring & Data Analytics Assistant
            </p>
          </div>
        </div>

        {/* Center: Plain-English Live Status */}
        <div className="hidden lg:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sentinel-950/70 border border-sentinel-700/60 text-xs text-slate-300">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>Database & Auto-Checks:</span>
          <span className="text-emerald-400 font-semibold">Running Smoothly</span>
        </div>

        {/* Right Actions: Theme Selector + Guide + Test Attack + Refresh */}
        <div className="flex items-center gap-2.5">
          <ThemeSelector />

          <button
            onClick={() => setShowGuide(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700/60 text-slate-300 hover:text-cyan-300 text-xs font-medium transition-all"
            title="Open an easy step-by-step guide explaining how to use SentinelIQ"
          >
            <HelpCircle className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">How to Use</span>
          </button>

          <button
            onClick={handleRunSimulation}
            disabled={simulating}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white text-xs font-semibold transition-all shadow-[0_0_12px_rgba(239,68,68,0.25)] disabled:opacity-50"
            title="Run a safe practice test to see how SentinelIQ catches an attack"
          >
            {simulating ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            <span>{simulating ? 'Testing...' : 'Test Sample Attack'}</span>
          </button>

          {onRefresh && (
            <button
              onClick={onRefresh}
              className="p-2 rounded-lg bg-sentinel-850 border border-sentinel-700/60 text-slate-400 hover:text-cyan-400 transition-colors"
              title="Refresh screen data"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      <HowItWorksModal
        isOpen={showGuide}
        onClose={() => setShowGuide(false)}
        onRunSimulation={handleRunSimulation}
      />
    </>
  );
};
