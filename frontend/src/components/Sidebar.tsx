import React from 'react';
import {
  LayoutDashboard,
  Shield,
  Activity,
  GitMerge,
  AlertTriangle,
  Network,
  Crosshair,
  Bug,
  Sliders,
  Database,
  BarChart4,
  Terminal,
  FileSpreadsheet,
  Server,
  FileText
} from 'lucide-react';

export type PageId =
  | 'overview'
  | 'events'
  | 'anomalies'
  | 'correlations'
  | 'incidents'
  | 'graph'
  | 'threat'
  | 'vulnerabilities'
  | 'rules'
  | 'quality'
  | 'eda'
  | 'sql'
  | 'powerbi'
  | 'assets'
  | 'audit';

interface SidebarProps {
  currentPage: PageId;
  onSelectPage: (page: PageId) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ currentPage, onSelectPage }) => {
  const sections = [
    {
      title: 'START HERE',
      items: [
        { id: 'overview' as PageId, label: 'Home Overview', icon: LayoutDashboard, desc: 'Summary & safety status' },
      ],
    },
    {
      title: 'SAFETY & WARNINGS',
      items: [
        { id: 'events' as PageId, label: 'Activity Log', icon: Shield, desc: 'All logins & network records' },
        { id: 'anomalies' as PageId, label: 'Unusual Behavior (AI)', icon: Activity, desc: 'Auto-spotted strange actions' },
        { id: 'correlations' as PageId, label: 'Connected Clues', icon: GitMerge, desc: 'Related warnings grouped' },
        { id: 'incidents' as PageId, label: 'Security Cases', icon: AlertTriangle, desc: 'Step-by-step story timeline' },
        { id: 'graph' as PageId, label: 'Visual Connection Map', icon: Network, desc: 'Picture of people & devices' },
      ],
    },
    {
      title: 'RISKS & WEAKNESSES',
      items: [
        { id: 'assets' as PageId, label: 'Device Safety Scores', icon: Server, desc: 'Risk score (0–100) per PC' },
        { id: 'threat' as PageId, label: 'Dangerous Addresses', icon: Crosshair, desc: 'Known hacker IPs & sites' },
        { id: 'vulnerabilities' as PageId, label: 'Software Weaknesses', icon: Bug, desc: 'Bugs that need updating' },
      ],
    },
    {
      title: 'FILES, CHARTS & REPORTS',
      items: [
        { id: 'quality' as PageId, label: 'Upload Files & Check', icon: Database, desc: 'Import CSV/JSON & fix errors' },
        { id: 'eda' as PageId, label: 'Charts & Trends', icon: BarChart4, desc: 'Busiest hours & top users' },
        { id: 'sql' as PageId, label: 'Ask Questions (SQL)', icon: Terminal, desc: 'Search data with one click' },
        { id: 'powerbi' as PageId, label: 'Power BI Export', icon: FileSpreadsheet, desc: 'Download spreadsheets for BI' },
      ],
    },
    {
      title: 'SETTINGS & HISTORY',
      items: [
        { id: 'rules' as PageId, label: 'Warning Rules', icon: Sliders, desc: 'Turn safety rules on or off' },
        { id: 'audit' as PageId, label: 'App History', icon: FileText, desc: 'Record of changes made' },
      ],
    },
  ];

  return (
    <aside className="w-64 border-r border-sentinel-700/60 bg-sentinel-900/95 flex flex-col justify-between h-[calc(100vh-4rem)] sticky top-16 select-none overflow-y-auto">
      <div className="p-3 space-y-4">
        {sections.map((section, sIdx) => (
          <div key={sIdx} className="space-y-1">
            <div className="px-2.5 py-1">
              <span className="text-[11px] font-bold tracking-wide text-slate-400 uppercase">
                {section.title}
              </span>
            </div>

            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = currentPage === item.id;

                return (
                  <button
                    key={item.id}
                    onClick={() => onSelectPage(item.id)}
                    className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-left transition-all duration-150 ${
                      isActive
                        ? 'bg-gradient-to-r from-cyan-950/90 to-sentinel-850 text-cyan-300 font-semibold border-l-2 border-cyan-400 shadow-sm'
                        : 'text-slate-300 hover:text-slate-100 hover:bg-sentinel-850/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 flex-shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                      <div className="truncate">
                        <span className="text-xs font-medium block truncate">{item.label}</span>
                        <span className="text-[11px] text-slate-400 block truncate">{item.desc}</span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Friendly Status Footer */}
      <div className="p-3 border-t border-sentinel-700/60 bg-sentinel-950/70 text-[11px] text-slate-400 space-y-1">
        <div className="flex items-center justify-between">
          <span>Smart Check:</span>
          <span className="text-cyan-400 font-semibold">AI Ready</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Database:</span>
          <span className="text-emerald-400 font-semibold">Connected</span>
        </div>
      </div>
    </aside>
  );
};
