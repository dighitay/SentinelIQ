import React from 'react';

interface SeverityBadgeProps {
  severity: string;
  size?: 'sm' | 'md';
}

export const SeverityBadge: React.FC<SeverityBadgeProps> = ({ severity, size = 'md' }) => {
  const sevLower = (severity || 'low').toLowerCase();

  const styles: Record<string, string> = {
    critical: 'bg-red-950/80 text-red-400 border-red-700/60 shadow-[0_0_8px_rgba(239,68,68,0.25)]',
    high: 'bg-orange-950/80 text-orange-400 border-orange-700/60 shadow-[0_0_8px_rgba(249,115,22,0.25)]',
    medium: 'bg-amber-950/80 text-amber-400 border-amber-700/60',
    low: 'bg-emerald-950/80 text-emerald-400 border-emerald-700/60',
  };

  const currentStyle = styles[sevLower] || styles.low;
  const padding = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs';

  return (
    <span className={`inline-flex items-center gap-1.5 font-mono font-medium rounded border uppercase tracking-wider ${padding} ${currentStyle}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${
        sevLower === 'critical' ? 'bg-red-400 animate-pulse' :
        sevLower === 'high' ? 'bg-orange-400' :
        sevLower === 'medium' ? 'bg-amber-400' : 'bg-emerald-400'
      }`} />
      {severity}
    </span>
  );
};
