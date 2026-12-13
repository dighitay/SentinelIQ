import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

export type ThemeName = 'midnight' | 'obsidian' | 'cyber' | 'light';

interface ThemeConfig {
  id: ThemeName;
  name: string;
  bgBody: string;
  bgNavbar: string;
  bgSidebar: string;
  bgPanel: string;
  bgCard: string;
  borderColor: string;
  textColor: string;
  textMuted: string;
  accent: string;
}

export const THEMES: Record<ThemeName, ThemeConfig> = {
  midnight: {
    id: 'midnight',
    name: 'Midnight Slate (Soft Dark)',
    bgBody: 'bg-[#0f172a]',
    bgNavbar: 'bg-[#1e293b]/95',
    bgSidebar: 'bg-[#1e293b]/95',
    bgPanel: 'bg-[#1e293b]/70',
    bgCard: 'bg-[#0f172a]/80',
    borderColor: 'border-slate-700/60',
    textColor: 'text-slate-100',
    textMuted: 'text-slate-400',
    accent: '#38bdf8',
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidian Black (Minimalist)',
    bgBody: 'bg-[#09090b]',
    bgNavbar: 'bg-[#121215]/95',
    bgSidebar: 'bg-[#121215]/95',
    bgPanel: 'bg-[#18181b]/70',
    bgCard: 'bg-[#09090b]/80',
    borderColor: 'border-zinc-800/80',
    textColor: 'text-zinc-100',
    textMuted: 'text-zinc-400',
    accent: '#06b6d4',
  },
  cyber: {
    id: 'cyber',
    name: 'Cyber Navy (Command Center)',
    bgBody: 'bg-[#060911]',
    bgNavbar: 'bg-[#0b0f19]/95',
    bgSidebar: 'bg-[#0b0f19]/95',
    bgPanel: 'bg-[#101625]/75',
    bgCard: 'bg-[#161f33]/80',
    borderColor: 'border-[#253556]/60',
    textColor: 'text-slate-100',
    textMuted: 'text-slate-400',
    accent: '#06b6d4',
  },
  light: {
    id: 'light',
    name: 'Clean Daylight (Light Mode)',
    bgBody: 'bg-[#f8fafc]',
    bgNavbar: 'bg-[#ffffff]/95',
    bgSidebar: 'bg-[#ffffff]/95',
    bgPanel: 'bg-[#ffffff]',
    bgCard: 'bg-[#f1f5f9]',
    borderColor: 'border-slate-200',
    textColor: 'text-slate-900',
    textMuted: 'text-slate-500',
    accent: '#0284c7',
  },
};

interface ThemeContextType {
  theme: ThemeName;
  setTheme: (t: ThemeName) => void;
  config: ThemeConfig;
  isLight: boolean;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<ThemeName>(() => {
    return (localStorage.getItem('sentineliq_theme') as ThemeName) || 'midnight';
  });

  useEffect(() => {
    localStorage.setItem('sentineliq_theme', theme);
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'light') {
      root.classList.remove('dark');
      root.classList.add('light');
    } else {
      root.classList.add('dark');
      root.classList.remove('light');
    }
  }, [theme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        setTheme,
        config: THEMES[theme],
        isLight: theme === 'light',
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
};
