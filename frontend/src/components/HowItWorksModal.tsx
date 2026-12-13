import React from 'react';
import { X, HelpCircle, Database, Cpu, Network, BarChart3, Play, ShieldCheck, CheckCircle2 } from 'lucide-react';

interface HowItWorksModalProps {
  isOpen: boolean;
  onClose: () => void;
  onRunSimulation?: () => void;
}

export const HowItWorksModal: React.FC<HowItWorksModalProps> = ({ isOpen, onClose, onRunSimulation }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div className="panel-glass rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto border border-cyan-500/40 shadow-2xl p-6 sm:p-8 space-y-6 text-slate-200">
        
        {/* Header */}
        <div className="flex items-start justify-between pb-4 border-b border-sentinel-700/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-cyan-950/80 border border-cyan-500/50 text-cyan-400">
              <HelpCircle className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100">
                Welcome to SentinelIQ — Easy Beginner's Guide
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                No technical background needed! Think of SentinelIQ as a smart safety guard + spreadsheet assistant for company computers.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Simple Steps */}
        <div className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400">
            How It Works in 4 Simple Steps
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-4 rounded-xl bg-sentinel-850/90 border border-sentinel-700/60 space-y-2">
              <div className="flex items-center gap-2 text-teal-400 font-bold">
                <Database className="w-4 h-4" />
                <span>1. Load Your Records</span>
              </div>
              <p className="text-slate-300 leading-relaxed">
                Upload a spreadsheet (CSV or JSON) of logins and computer activity. SentinelIQ cleans messy data and sets aside broken rows so nothing crashes.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-sentinel-850/90 border border-sentinel-700/60 space-y-2">
              <div className="flex items-center gap-2 text-red-400 font-bold">
                <Cpu className="w-4 h-4" />
                <span>2. Spot Strange Activity</span>
              </div>
              <p className="text-slate-300 leading-relaxed">
                Built-in safety rules and AI look for red flags — like someone typing the wrong password 3 times, or logging in at unusual hours.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-sentinel-850/90 border border-sentinel-700/60 space-y-2">
              <div className="flex items-center gap-2 text-amber-400 font-bold">
                <Network className="w-4 h-4" />
                <span>3. Connect the Clues</span>
              </div>
              <p className="text-slate-300 leading-relaxed">
                Instead of showing 20 confusing alerts, it connects clues that share the same person or computer and calculates a simple Risk Score (0 to 100).
              </p>
            </div>

            <div className="p-4 rounded-xl bg-sentinel-850/90 border border-sentinel-700/60 space-y-2">
              <div className="flex items-center gap-2 text-cyan-400 font-bold">
                <BarChart3 className="w-4 h-4" />
                <span>4. View Story & Reports</span>
              </div>
              <p className="text-slate-300 leading-relaxed">
                See a clear timeline of what happened, view a visual connection map, or download clean spreadsheets for Power BI reports.
              </p>
            </div>
          </div>
        </div>

        {/* Plain-English Dictionary */}
        <div className="p-4 rounded-xl bg-sentinel-950/70 border border-sentinel-800 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
            Quick Glossary (What Do These Terms Mean?)
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-sentinel-900/90 border border-sentinel-800 space-y-1">
              <span className="font-bold text-cyan-400">Activity Log / Events</span>
              <p className="text-slate-300">Just a digital sign-in sheet showing who logged into which computer and at what time.</p>
            </div>
            <div className="p-3 rounded-lg bg-sentinel-900/90 border border-sentinel-800 space-y-1">
              <span className="font-bold text-cyan-400">IP Address</span>
              <p className="text-slate-300">A computer's street address on the internet (e.g., 192.168.1.50). External ones can be checked against hacker watchlists.</p>
            </div>
            <div className="p-3 rounded-lg bg-sentinel-900/90 border border-sentinel-800 space-y-1">
              <span className="font-bold text-cyan-400">Software Weaknesses (CVE / KEV)</span>
              <p className="text-slate-300">Known software bugs that hackers might exploit. "Actively Exploited" means it is urgent to update that software.</p>
            </div>
            <div className="p-3 rounded-lg bg-sentinel-900/90 border border-sentinel-800 space-y-1">
              <span className="font-bold text-cyan-400">Data Quality Score (0–100%)</span>
              <p className="text-slate-300">Grades your uploaded files on whether there are missing blanks, duplicate lines, or formatting mistakes.</p>
            </div>
          </div>
        </div>

        {/* Risk Score Scale */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
            How to Read the Risk Score (0 to 100)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            <div className="p-3 rounded-lg bg-emerald-950/70 border border-emerald-800 text-emerald-300">
              <div className="font-bold text-sm">🟢 0 – 24 : Safe</div>
              <div className="text-[11px] text-slate-300 mt-0.5">Normal everyday activity. Nothing to worry about.</div>
            </div>
            <div className="p-3 rounded-lg bg-amber-950/70 border border-amber-800 text-amber-300">
              <div className="font-bold text-sm">🟡 25 – 49 : Watch</div>
              <div className="text-[11px] text-slate-300 mt-0.5">Minor warnings or software updates due soon.</div>
            </div>
            <div className="p-3 rounded-lg bg-orange-950/70 border border-orange-800 text-orange-300">
              <div className="font-bold text-sm">🟠 50 – 74 : Alert</div>
              <div className="text-[11px] text-slate-300 mt-0.5">Repeated warnings on an important computer. Check it.</div>
            </div>
            <div className="p-3 rounded-lg bg-red-950/70 border border-red-800 text-red-300">
              <div className="font-bold text-sm">🔴 75 – 100 : Urgent</div>
              <div className="text-[11px] text-slate-300 mt-0.5">High risk! Take recommended action immediately.</div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="pt-4 border-t border-sentinel-700/60 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            Want to see it in action right now? Run a safe practice test!
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 text-slate-300 text-xs font-medium"
            >
              Got it, Close
            </button>
            {onRunSimulation && (
              <button
                onClick={() => {
                  onClose();
                  onRunSimulation();
                }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white text-xs font-semibold transition-all shadow-lg"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Test Sample Attack Now</span>
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
