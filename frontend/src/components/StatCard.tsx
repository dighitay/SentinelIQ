import React from 'react';
import { LucideIcon } from 'lucide-react';

interface StatCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: LucideIcon;
  badge?: string;
  badgeColor?: 'cyan' | 'red' | 'amber' | 'emerald';
  trend?: string;
  trendPositive?: boolean;
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  title,
  value,
  subtitle,
  icon: Icon,
  badge,
  badgeColor = 'cyan',
  trend,
  trendPositive,
  onClick,
}) => {
  const badgeClasses = {
    cyan: 'bg-cyan-950/80 text-cyan-400 border-cyan-800/60',
    red: 'bg-red-950/80 text-red-400 border-red-800/60',
    amber: 'bg-amber-950/80 text-amber-400 border-amber-800/60',
    emerald: 'bg-emerald-950/80 text-emerald-400 border-emerald-800/60',
  }[badgeColor];

  return (
    <div
      onClick={onClick}
      className={`panel-glass panel-glass-hover rounded-xl p-5 transition-all duration-200 ${
        onClick ? 'cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold text-slate-400">{title}</p>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-slate-100">{value}</span>
            {trend && (
              <span
                className={`text-xs font-medium ${
                  trendPositive ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {trend}
              </span>
            )}
          </div>
          {subtitle && <p className="mt-1 text-xs text-slate-400 leading-snug">{subtitle}</p>}
        </div>

        <div className="flex flex-col items-end gap-2">
          <div className="p-2.5 rounded-lg bg-sentinel-800/90 border border-sentinel-700/60 text-cyan-400 shadow-sm">
            <Icon className="w-5 h-5" />
          </div>
          {badge && (
            <span className={`text-[10px] font-medium px-2 py-0.5 rounded border ${badgeClasses}`}>
              {badge}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
