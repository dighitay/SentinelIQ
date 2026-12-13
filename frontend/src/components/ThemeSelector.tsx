import React, { useState, useRef, useEffect } from 'react';
import { Palette, Check } from 'lucide-react';
import { useTheme, ThemeName, THEMES } from '../context/ThemeContext';

export const ThemeSelector: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (t: ThemeName) => {
    setTheme(t);
    document.documentElement.setAttribute('data-theme', t);
    setOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sentinel-850 hover:bg-sentinel-800 border border-sentinel-700/60 text-slate-300 hover:text-cyan-300 text-xs font-mono transition-all"
        title="Change Background Theme & Color"
      >
        <Palette className="w-3.5 h-3.5 text-cyan-400" />
        <span className="hidden sm:inline">Theme</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-56 rounded-xl panel-glass border border-sentinel-700 shadow-2xl p-2 z-50 text-xs font-mono space-y-1">
          <div className="px-2 py-1 text-[10px] uppercase text-slate-400 font-bold tracking-wider border-b border-sentinel-800 pb-1.5">
            Select Background Theme
          </div>

          {(Object.keys(THEMES) as ThemeName[]).map((tKey) => {
            const isSelected = theme === tKey;
            const t = THEMES[tKey];
            return (
              <button
                key={tKey}
                onClick={() => handleSelect(tKey)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left transition-colors ${
                  isSelected
                    ? 'bg-cyan-500/20 text-cyan-300 font-bold border border-cyan-800/80'
                    : 'text-slate-300 hover:bg-sentinel-800'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full border border-slate-600"
                    style={{
                      backgroundColor:
                        tKey === 'midnight'
                          ? '#0f172a'
                          : tKey === 'obsidian'
                          ? '#09090b'
                          : tKey === 'cyber'
                          ? '#060911'
                          : '#f8fafc',
                    }}
                  />
                  <span>{t.name}</span>
                </div>
                {isSelected && <Check className="w-3.5 h-3.5 text-cyan-400" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
