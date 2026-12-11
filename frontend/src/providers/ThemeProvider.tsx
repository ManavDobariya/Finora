import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { ThemeId } from '../types/domain';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  mode: 'dark' | 'light';
  tokens: {
    canvas: string;
    deep: string;
    card: string;
    primary: string;
    glow: string;
    teal: string;
    textPrimary: string;
  };
}

export const FINORA_THEMES: ThemeDefinition[] = [
  {
    id: 'midnight-violet',
    name: 'Velvet Midnight',
    description: 'Cozy deep midnight surfaces with violet & teal clarity',
    mode: 'dark',
    tokens: {
      canvas: '#0B1020',
      deep: '#11182B',
      card: '#151F35',
      primary: '#8065FF',
      glow: '#A895FF',
      teal: '#20C7B0',
      textPrimary: '#F5F7FF'
    }
  },
  {
    id: 'pure-obsidian',
    name: 'Pure Noir (Black)',
    description: 'True pitch-black OLED canvas with crisp ivory contrast',
    mode: 'dark',
    tokens: {
      canvas: '#000000',
      deep: '#09090B',
      card: '#111115',
      primary: '#FFFFFF',
      glow: '#D4D4D8',
      teal: '#2DD4BF',
      textPrimary: '#FAFAFA'
    }
  },
  {
    id: 'pure-alabaster',
    name: 'Pure Alabaster (White)',
    description: 'Spotless pure white gallery theme with razor-sharp ink text',
    mode: 'light',
    tokens: {
      canvas: '#FFFFFF',
      deep: '#F9FAFB',
      card: '#FFFFFF',
      primary: '#111827',
      glow: '#4F46E5',
      teal: '#0D9488',
      textPrimary: '#09090B'
    }
  },
  {
    id: 'warm-espresso',
    name: 'Cozy Mocha',
    description: 'Warm espresso cocoa surfaces with amber honey accents',
    mode: 'dark',
    tokens: {
      canvas: '#14100E',
      deep: '#1C1613',
      card: '#241C18',
      primary: '#E8944A',
      glow: '#F7B77D',
      teal: '#5EC2A6',
      textPrimary: '#FBF6F0'
    }
  },
  {
    id: 'matcha-sage',
    name: 'Matcha & Cream',
    description: 'Calm botanical sage dark palette with emerald glow',
    mode: 'dark',
    tokens: {
      canvas: '#0A1411',
      deep: '#0F1E1A',
      card: '#142721',
      primary: '#22C58B',
      glow: '#6EE7B7',
      teal: '#38BDF8',
      textPrimary: '#EFFBF6'
    }
  },
  {
    id: 'nordic-sky',
    name: 'Soft Mist (Day)',
    description: 'Airy frosted daylight blue-pearl with indigo & sky accents',
    mode: 'light',
    tokens: {
      canvas: '#F2F5FB',
      deep: '#FFFFFF',
      card: '#FFFFFF',
      primary: '#5B5FEF',
      glow: '#7C7FF7',
      teal: '#0EA5E9',
      textPrimary: '#0F172A'
    }
  }
];

const STORAGE_KEY = 'finora_theme_id';

interface ThemeContextValue {
  themeId: ThemeId;
  activeTheme: ThemeDefinition;
  themes: ThemeDefinition[];
  setThemeId: (id: ThemeId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [themeId, setThemeState] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as ThemeId | null;
      if (saved && FINORA_THEMES.some((t) => t.id === saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return 'midnight-violet';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeId);
    try {
      localStorage.setItem(STORAGE_KEY, themeId);
    } catch {
      // ignore
    }
  }, [themeId]);

  const setThemeId = useCallback((id: ThemeId) => {
    if (FINORA_THEMES.some((t) => t.id === id)) {
      setThemeState(id);
    }
  }, []);

  const activeTheme = FINORA_THEMES.find((t) => t.id === themeId) || FINORA_THEMES[0];

  return (
    <ThemeContext.Provider value={{ themeId, activeTheme, themes: FINORA_THEMES, setThemeId }}>
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
