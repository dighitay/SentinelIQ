import React from 'react';
import { HelpCircle } from 'lucide-react';

interface PageIntroBannerProps {
  title: string;
  plainEnglish: string;
  tip?: string;
}

export const PageIntroBanner: React.FC<PageIntroBannerProps> = ({ title, plainEnglish, tip }) => {
  return (
    <div className="panel-glass rounded-xl p-4 border-l-4 border-l-cyan-400 flex items-start gap-3">
      <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 flex-shrink-0 mt-0.5">
        <HelpCircle className="w-4 h-4" />
      </div>
      <div className="space-y-1 text-sm">
        <div className="font-semibold text-slate-100">{title}</div>
        <p className="text-xs text-slate-300 leading-relaxed">{plainEnglish}</p>
        {tip && (
          <p className="text-[11px] text-cyan-300 font-medium pt-0.5">
            💡 Tip: {tip}
          </p>
        )}
      </div>
    </div>
  );
};
