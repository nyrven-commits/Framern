import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { StudioSettings } from '../types/project';
import { DEFAULT_SETTINGS } from '../data/mockData';

const STORAGE_KEY = 'framern-v2-settings';

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

/**
 * WCAG 2.1 relative luminance contrast helper so --accent-ink is always legible
 * (#050505 or #FFFFFF) for any user-selected custom accent color.
 */
function computeRelativeLuminance(r: number, g: number, b: number): number {
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function computeAccentInk(hex: string): string {
  const rgb = hexToRgb(hex);
  if (!rgb) return '#050505';
  const lum = computeRelativeLuminance(rgb.r, rgb.g, rgb.b);
  const contrastWithWhite = 1.05 / (lum + 0.05);
  const contrastWithDark = (lum + 0.05) / 0.06;
  return contrastWithDark >= contrastWithWhite ? '#050505' : '#FFFFFF';
}

function readSettings(): StudioSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<StudioSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

interface ThemeContextValue {
  settings: StudioSettings;
  updateSettings: (patch: Partial<StudioSettings>) => void;
  toggleTheme: () => void;
  resetAccent: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<StudioSettings>(readSettings);
  const prevThemeRef = useRef(settings.themeMode);
  const transitionTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }, [settings]);

  const applyThemeTokens = useCallback((themeMode: StudioSettings['themeMode'], accentHex: string) => {
    const root = document.documentElement;
    if (themeMode === 'bw') {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', themeMode);
    }

    const upperHex = accentHex.toUpperCase();
    const effectiveHex =
      themeMode === 'light' && upperHex === '#FFFFFF'
        ? '#09090B'
        : upperHex;

    const rgb = hexToRgb(effectiveHex) ?? { r: 255, g: 255, b: 255 };
    const ink = computeAccentInk(effectiveHex);

    root.style.setProperty('--accent', effectiveHex);
    root.style.setProperty('--accent-ink', ink);
    root.style.setProperty('--on-accent', ink);
    root.style.setProperty('--accent-muted', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.14)`);
    root.style.setProperty('--accent-border', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.34)`);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const isThemeSwitch = prevThemeRef.current !== settings.themeMode;

    if (!isThemeSwitch) {
      applyThemeTokens(settings.themeMode, settings.accentHex);
      return;
    }

    prevThemeRef.current = settings.themeMode;
    const docWithVT = document as Document & {
      startViewTransition?: (callback: () => void) => { finished: Promise<void> };
    };

    if (typeof docWithVT.startViewTransition === 'function') {
      try {
        docWithVT.startViewTransition(() => {
          applyThemeTokens(settings.themeMode, settings.accentHex);
        });
        return;
      } catch {
        // Fall through to lightweight fallback if browser aborts view transition
      }
    }

    root.classList.add('theme-fallback-transition');
    applyThemeTokens(settings.themeMode, settings.accentHex);
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current);
    }
    transitionTimerRef.current = window.setTimeout(() => {
      root.classList.remove('theme-fallback-transition');
      transitionTimerRef.current = null;
    }, 1250);
  }, [settings.themeMode, settings.accentHex, applyThemeTokens]);

  useEffect(() => {
    return () => {
      if (transitionTimerRef.current !== null) {
        window.clearTimeout(transitionTimerRef.current);
      }
    };
  }, []);

  const commitThemeWithTransition = useCallback(
    (updater: (prev: StudioSettings) => StudioSettings) => {
      const docWithVT = document as Document & {
        startViewTransition?: (callback: () => void) => { finished: Promise<void>; skipTransition?: () => void };
      };

      if (typeof docWithVT.startViewTransition === 'function') {
        try {
          docWithVT.startViewTransition(() => {
            flushSync(() => {
              setSettings((prev) => {
                const next = updater(prev);
                applyThemeTokens(next.themeMode, next.accentHex);
                prevThemeRef.current = next.themeMode;
                return next;
              });
            });
          });
          return;
        } catch {
          // Fallback below
        }
      }

      setSettings(updater);
    },
    [applyThemeTokens],
  );

  const updateSettings = useCallback(
    (patch: Partial<StudioSettings>) => {
      if (patch.themeMode !== undefined) {
        commitThemeWithTransition((prev) =>
          prev.themeMode === patch.themeMode ? prev : { ...prev, ...patch },
        );
        return;
      }
      setSettings((prev) => ({ ...prev, ...patch }));
    },
    [commitThemeWithTransition],
  );

  const toggleTheme = useCallback(() => {
    commitThemeWithTransition((prev) => ({
      ...prev,
      themeMode: prev.themeMode === 'light' ? 'bw' : 'light',
    }));
  }, [commitThemeWithTransition]);

  const resetAccent = useCallback(() => {
    setSettings((prev) => ({ ...prev, accentHex: '#FFFFFF', accentAlpha: 100 }));
  }, []);

  return (
    <ThemeContext.Provider value={{ settings, updateSettings, toggleTheme, resetAccent }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}
