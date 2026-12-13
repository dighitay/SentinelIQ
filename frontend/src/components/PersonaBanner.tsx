import React from 'react';
import { ShieldCheck, BarChart3, Info, Layers, Compass } from 'lucide-react';
import { useRole } from '../context/RoleContext';

interface PersonaBannerProps {
  onOpenGuide?: () => void;
}

export const PersonaBanner: React.FC<PersonaBannerProps> = ({ onOpenGuide }) => {
  const { role, isCyber, isData, isAll } = useRole();

  const getTheme = () => {
    if (isCyber) {
      return {
        border: 'border-cyan-800/60',
        bg: 'from-sentinel-900 via-cyan-950/40 to-sentinel-900',
        iconBg: 'bg-cyan-950/80 text-cyan-400 border-cyan-700/60',
        badge: 'bg-cyan-500/20 text-cyan-300 border border-cyan-800',
        title: 'Cybersecurity Analyst Focus Active',
        description: 'Prioritizing threats, brute-force anomalies, incident response, MITRE ATT&CK mapping, and the interactive attack graph.',
        icon: ShieldCheck,
      };
    }
    if (isData) {
      return {
        border: 'border-teal-800/60',
        bg: 'from-sentinel-900 via-teal-950/40 to-sentinel-900',
        iconBg: 'bg-teal-950/80 text-teal-400 border-teal-700/60',
        badge: 'bg-teal-500/20 text-teal-300 border border-teal-800',
        title: 'Data Analyst Focus Active',
        description: 'Prioritizing dataset ingestion, schema validation, 5-dimension quality scorecards, EDA trends, SQL sandboxing, and Power BI modeling.',
        icon: BarChart3,
      };
    }
    return {
      border: 'border-slate-800',
      bg: 'from-sentinel-900 via-sentinel-850 to-sentinel-900',
      iconBg: 'bg-sentinel-800 text-slate-300 border-sentinel-700',
      badge: 'bg-slate-800 text-slate-300 border border-slate-700',
      title: 'Integrated Command Center (Full System View)',
      description: 'Displaying the complete end-to-end security pipeline from data ingestion to machine learning detection and Power BI analytics.',
      icon: Layers,
    };
  };

  const theme = getTheme();
  const IconComponent = theme.icon;

  return (
    <div className={`rounded-2xl p-4 sm:p-5 border bg-gradient-to-r ${theme.bg} ${theme.border} transition-all`}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className={`p-2.5 rounded-xl border ${theme.iconBg} flex-shrink-0 shadow-sm`}>
            <IconComponent className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-mono font-bold text-slate-100">{theme.title}</span>
              <span className={`text-[10px] font-mono font-bold px-2 py-0.5 rounded ${theme.badge}`}>
                {role}
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-1 max-w-2xl leading-relaxed">
              {theme.description}
            </p>
          </div>
        </div>

        {onOpenGuide && (
          <button
            onClick={onOpenGuide}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700/60 text-xs font-mono text-cyan-300 hover:text-cyan-200 transition-colors self-start md:self-auto flex-shrink-0"
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Open System Guide</span>
          </button>
        )}
      </div>
    </div>
  );
};
