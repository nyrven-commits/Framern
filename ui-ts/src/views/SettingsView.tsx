import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  Cloud,
  Cpu,
  HardDrive,
  Heart,
  Info,
  Keyboard,
  Layers,
  Palette,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import type { ScreenId, StudioSettings, ThemeMode } from '../types';
import { ACCENT_SWATCHES, KEYBOARD_SHORTCUTS } from '../data/studioData';
import { NyrvenLogo } from '../components/BrandMark';
import { ToggleSwitch } from '../components/OverlayKit';

interface SettingsViewProps {
  settings: StudioSettings;
  onUpdateSettings: (patch: Partial<StudioSettings>) => void;
  onNavigate: (screen: ScreenId) => void;
  onToast: (msg: string) => void;
}

type SettingsTab =
  | 'appearance'
  | 'editor'
  | 'rendering'
  | 'storage'
  | 'audio'
  | 'shortcuts'
  | 'cloud'
  | 'about'
  | 'support';

const SUB_TABS: { id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'appearance', label: 'Appearance', icon: Palette },
  { id: 'editor', label: 'Editor & Performance', icon: SlidersHorizontal },
  { id: 'rendering', label: 'Rendering & GPU', icon: Cpu },
  { id: 'storage', label: 'Storage & Cache', icon: HardDrive },
  { id: 'audio', label: 'Audio Devices', icon: Volume2 },
  { id: 'shortcuts', label: 'Shortcuts', icon: Keyboard },
  { id: 'cloud', label: 'Cloud (NyrCircle)', icon: Cloud },
  { id: 'about', label: 'About', icon: Info },
  { id: 'support', label: 'Support Developer', icon: Heart },
];

interface RGB {
  r: number;
  g: number;
  b: number;
}

interface HSV {
  h: number; // 0-360
  s: number; // 0-1
  v: number; // 0-1
}

function hexToRgb(hex: string): RGB | null {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9A-Fa-f]{6}$/.test(clean)) return null;
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

function rgbToHsv({ r, g, b }: RGB): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

function hsvToRgb({ h, s, v }: HSV): RGB {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (h < 60) [rn, gn, bn] = [c, x, 0];
  else if (h < 120) [rn, gn, bn] = [x, c, 0];
  else if (h < 180) [rn, gn, bn] = [0, c, x];
  else if (h < 240) [rn, gn, bn] = [0, x, c];
  else if (h < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];
  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onNavigate,
  onToast,
}: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const [hexDraft, setHexDraft] = useState(settings.accentHex.toUpperCase());
  const [previewToggle, setPreviewToggle] = useState(true);
  const [clearingCache, setClearingCache] = useState(false);
  const [pickerFlash, setPickerFlash] = useState(false);

  const squareRef = useRef<HTMLDivElement | null>(null);
  const hexInputRef = useRef<HTMLInputElement | null>(null);
  const [hueHold, setHueHold] = useState<number>(() => {
    const rgb = hexToRgb(settings.accentHex);
    return rgb ? rgbToHsv(rgb).h : 0;
  });

  const rgb = useMemo(
    () => hexToRgb(settings.accentHex) ?? { r: 255, g: 255, b: 255 },
    [settings.accentHex],
  );
  const hsv = useMemo(() => {
    const parsed = rgbToHsv(rgb);
    return {
      h: parsed.s === 0 ? hueHold : parsed.h,
      s: parsed.s,
      v: parsed.v,
    };
  }, [rgb, hueHold]);

  const pureHueHex = useMemo(
    () => rgbToHex(hsvToRgb({ h: hsv.h, s: 1, v: 1 })),
    [hsv.h],
  );

  const applyHex = (hex: string, nextHue?: number) => {
    const normalized = hex.toUpperCase();
    setHexDraft(normalized);
    if (typeof nextHue === 'number') setHueHold(nextHue);
    onUpdateSettings({ accentHex: normalized });
  };

  const updateFromSquareEvent = (clientX: number, clientY: number) => {
    const el = squareRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const nextHex = rgbToHex(hsvToRgb({ h: hsv.h, s, v }));
    applyHex(nextHex, hsv.h);
  };

  const handleSquarePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    updateFromSquareEvent(e.clientX, e.clientY);
  };

  const handleSquarePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.buttons !== 1) return;
    updateFromSquareEvent(e.clientX, e.clientY);
  };

  const handleHueChange = (nextHue: number) => {
    setHueHold(nextHue);
    const sat = hsv.s === 0 ? 0.85 : hsv.s;
    const val = hsv.v < 0.15 ? 0.95 : hsv.v;
    const nextHex = rgbToHex(hsvToRgb({ h: nextHue, s: sat, v: val }));
    applyHex(nextHex, nextHue);
  };

  const handleHexCommit = (raw: string) => {
    setHexDraft(raw.toUpperCase());
    let clean = raw.trim();
    if (!clean.startsWith('#')) clean = `#${clean}`;
    const parsed = hexToRgb(clean);
    if (parsed) {
      const pHsv = rgbToHsv(parsed);
      applyHex(clean, pHsv.s > 0 ? pHsv.h : hueHold);
    }
  };

  const handleResetWhite = () => {
    setHueHold(0);
    setHexDraft('#FFFFFF');
    onUpdateSettings({ accentHex: '#FFFFFF', accentAlpha: 100 });
    onToast('Accent color reset to default white.');
  };

  const handleClearCache = () => {
    setClearingCache(true);
    setTimeout(() => {
      onUpdateSettings({ cacheSizeGb: 0 });
      setClearingCache(false);
      onToast('Compiled shader and preview frame cache cleared.');
    }, 550);
  };

  const themeOptions: { id: ThemeMode; label: string }[] = [
    { id: 'bw', label: 'Black & White' },
    { id: 'dark', label: 'Pure Dark' },
    { id: 'light', label: 'Soft Light' },
  ];

  const isLightDefaultWhite =
    settings.themeMode === 'light' && settings.accentHex.toUpperCase() === '#FFFFFF';

  const swatchPreviewColor = isLightDefaultWhite ? '#09090B' : settings.accentHex;

  return (
    <div className="max-w-[1360px] mx-auto flex flex-col justify-between min-h-full gap-6">
      <div className="flex flex-col gap-5">
        {/* Page Header */}
        <div className="flex flex-col gap-1">
          <h1 className="text-[24px] font-semibold tracking-tight text-on-surface">
            Settings
          </h1>
          <p className="text-[12px] text-on-surface-subtle">Workspace / Settings</p>
        </div>

        {/* 2-Pane Settings Layout */}
        <div className="flex flex-col lg:flex-row items-start gap-6">
          {/* Inner Sub-Menu Column (200px) */}
          <nav
            aria-label="Settings categories"
            className="w-full lg:w-[210px] shrink-0 rounded-lg bg-surface-card border border-border-hairline p-2 flex lg:flex-col gap-1 overflow-x-auto framern-scroll"
          >
            {SUB_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={active ? 'true' : undefined}
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-auto lg:w-full text-left px-3 py-2 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer flex items-center gap-2.5 shrink-0 ${
                    active
                      ? 'bg-surface-elevated text-on-surface'
                      : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated/60'
                  }`}
                >
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Settings Pane */}
          <section
            aria-label={`${activeTab} settings`}
            className="flex-1 min-w-0 w-full rounded-lg bg-surface-card border border-border-hairline p-5 lg:p-6 flex flex-col gap-6"
          >
            {activeTab === 'appearance' && (
              <>
                {/* 1. Theme Mode Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-hairline">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-[15px] font-semibold text-on-surface">
                      Theme Mode
                    </h2>
                    <p className="text-[12px] text-on-surface-subtle">
                      Select your interface aesthetic
                    </p>
                  </div>

                  <div
                    className="inline-flex items-center p-1 rounded-md bg-canvas border border-border-hairline gap-1 self-start sm:self-auto"
                    role="radiogroup"
                    aria-label="Theme Mode"
                  >
                    {themeOptions.map((opt) => {
                      const active = settings.themeMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onUpdateSettings({ themeMode: opt.id })}
                          className={`px-3 py-1.5 rounded text-[12px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                            active
                              ? 'bg-accent text-on-accent'
                              : 'text-on-surface-muted hover:text-on-surface'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Accent Color Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-[15px] font-semibold text-on-surface">
                      Accent Color
                    </h2>
                    <p className="text-[12px] text-on-surface-subtle">
                      Default: Pure White
                    </p>
                  </div>

                  <div
                    className="flex items-center flex-wrap gap-2"
                    role="radiogroup"
                    aria-label="Accent color presets"
                  >
                    {ACCENT_SWATCHES.map((sw) => {
                      const active =
                        settings.accentHex.toUpperCase() === sw.hex.toUpperCase();
                      return (
                        <button
                          key={sw.hex}
                          type="button"
                          role="radio"
                          aria-label={sw.label}
                          aria-checked={active}
                          onClick={() => {
                            const parsed = hexToRgb(sw.hex);
                            const h = parsed ? rgbToHsv(parsed).h : 0;
                            applyHex(sw.hex, h);
                          }}
                          style={{ backgroundColor: sw.hex }}
                          className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform hover:scale-105 cursor-pointer border border-border-strong/50 ${
                            active
                              ? 'ring-2 ring-on-surface ring-offset-2 ring-offset-surface-card'
                              : ''
                          }`}
                        >
                          {active && (
                            <Check
                              className={`w-3.5 h-3.5 ${
                                sw.lightCheck ? 'text-white' : 'text-[#050505]'
                              }`}
                              strokeWidth={2.5}
                            />
                          )}
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      aria-label="Custom color"
                      onClick={() => {
                        setPickerFlash(true);
                        hexInputRef.current?.focus();
                        setTimeout(() => setPickerFlash(false), 600);
                      }}
                      className="w-7 h-7 rounded-full bg-surface-elevated border border-border-strong flex items-center justify-center text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* 3. Expanded Custom Colour Picker Card */}
                <div
                  className={`rounded-lg bg-surface-elevated border p-5 flex flex-col gap-5 transition-colors duration-200 ${
                    pickerFlash ? 'border-on-surface' : 'border-border-hairline'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-border-strong shrink-0"
                      style={{ backgroundColor: swatchPreviewColor }}
                      aria-hidden="true"
                    />
                    <h3 className="text-[15px] font-semibold text-on-surface">
                      Custom Colour Picker
                    </h3>
                  </div>

                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
                    {/* Left: 2D SB Square + Hue + Alpha Sliders */}
                    <div className="flex flex-col gap-2.5 w-full sm:w-[236px] shrink-0">
                      <div
                        ref={squareRef}
                        onPointerDown={handleSquarePointerDown}
                        onPointerMove={handleSquarePointerMove}
                        role="slider"
                        aria-label="Color saturation and brightness"
                        aria-valuenow={Math.round(hsv.s * 100)}
                        tabIndex={0}
                        className="relative w-full h-[126px] rounded-md border border-border-strong overflow-hidden cursor-crosshair touch-none select-none"
                        style={{
                          backgroundColor: pureHueHex,
                          backgroundImage:
                            'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
                        }}
                      >
                        <span
                          className="absolute w-3.5 h-3.5 rounded-full border-2 border-white shadow-sm -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                          style={{
                            left: `${hsv.s * 100}%`,
                            top: `${(1 - hsv.v) * 100}%`,
                          }}
                        />
                      </div>

                      {/* Hue Slider */}
                      <div
                        className="relative w-full h-3 rounded-full border border-border-hairline flex items-center"
                        style={{
                          background:
                            'linear-gradient(to right, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
                        }}
                      >
                        <input
                          type="range"
                          min={0}
                          max={360}
                          value={Math.round(hsv.h)}
                          onChange={(e) => handleHueChange(Number(e.target.value))}
                          aria-label="Hue"
                          className="w-full h-full opacity-0 cursor-pointer"
                        />
                        <span
                          className="absolute w-3.5 h-3.5 rounded-full bg-white border border-black/60 pointer-events-none -translate-x-1/2 shadow-sm"
                          style={{
                            left: `${Math.max(3, Math.min(97, (hsv.h / 360) * 100))}%`,
                          }}
                        />
                      </div>

                      {/* Alpha Slider */}
                      <div className="relative w-full h-3 rounded-full border border-border-hairline checkerboard-sm flex items-center overflow-hidden">
                        <div
                          className="absolute inset-0 pointer-events-none"
                          style={{
                            background: `linear-gradient(to right, transparent, ${settings.accentHex})`,
                          }}
                        />
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={settings.accentAlpha}
                          onChange={(e) =>
                            onUpdateSettings({ accentAlpha: Number(e.target.value) })
                          }
                          aria-label="Opacity"
                          className="relative z-10 w-full h-full opacity-0 cursor-pointer"
                        />
                        <span
                          className="absolute z-10 w-3.5 h-3.5 rounded-full bg-white border border-black/60 pointer-events-none -translate-x-1/2 shadow-sm"
                          style={{
                            left: `${Math.max(3, Math.min(97, settings.accentAlpha))}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Middle: Live Swatch + Editable HEX + RGBA Readout + Reset Button */}
                    <div className="flex flex-col gap-3 flex-1 min-w-[200px]">
                      <div className="flex items-start gap-3">
                        <div
                          className="w-12 h-12 rounded-md border border-border-strong shrink-0 checkerboard-sm relative overflow-hidden"
                          aria-hidden="true"
                        >
                          <div
                            className="absolute inset-0"
                            style={{
                              backgroundColor: settings.accentHex,
                              opacity: settings.accentAlpha / 100,
                            }}
                          />
                        </div>
                        <div className="flex flex-col gap-1.5 flex-1 max-w-[240px]">
                          <input
                            ref={hexInputRef}
                            type="text"
                            value={hexDraft}
                            onChange={(e) => handleHexCommit(e.target.value)}
                            aria-label="Hex color code"
                            className="w-full h-8 px-2.5 rounded bg-canvas border border-border-hairline focus:border-border-strong font-mono text-[13px] text-on-surface uppercase focus:outline-none tabular-nums"
                          />
                          <p className="font-mono text-[12px] text-on-surface-muted tabular-nums whitespace-nowrap">
                            R: {rgb.r}&nbsp;&nbsp;G: {rgb.g}&nbsp;&nbsp;B: {rgb.b}&nbsp;&nbsp;A:{' '}
                            {settings.accentAlpha}%
                          </p>
                        </div>
                      </div>

                      <div>
                        <button
                          type="button"
                          onClick={handleResetWhite}
                          className="h-8 px-3 rounded bg-surface-card border border-border-strong text-on-surface hover:bg-surface-hover text-[12px] font-medium transition-colors cursor-pointer"
                        >
                          Reset to Default White
                        </button>
                      </div>
                    </div>

                    {/* Right: UI Accent Preview Mini Card */}
                    <div className="w-full xl:w-[236px] shrink-0 rounded-lg bg-surface-card border border-border-hairline p-3.5 flex flex-col gap-3">
                      <span className="text-[12px] font-medium text-on-surface-muted">
                        UI Accent Preview
                      </span>
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => onToast('Accent preview active.')}
                          className="h-8 px-3 rounded bg-accent text-on-accent text-[12px] font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
                        >
                          Active Button
                        </button>
                        <ToggleSwitch
                          checked={previewToggle}
                          onChange={setPreviewToggle}
                          label="Preview accent toggle"
                          size="sm"
                        />
                      </div>
                      <div className="relative w-full h-1.5 rounded-full bg-surface-elevated flex items-center">
                        <div className="w-1/2 h-full rounded-full bg-accent" />
                        <span className="w-3 h-3 rounded-full bg-accent border border-canvas -ml-1.5" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* 4. Motion & UI Effects */}
                <div className="pt-6 border-t border-border-hairline flex flex-col gap-4">
                  <div className="flex flex-col gap-1">
                    <h2 className="text-[15px] font-semibold text-on-surface">
                      Motion &amp; UI Effects
                    </h2>
                    <p className="text-[12px] text-on-surface-subtle">
                      Optimize workspace interface responsiveness
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-6 pt-3 border-t border-border-hairline/70">
                    <div className="flex flex-col gap-1">
                      <span className="text-[13px] font-medium text-on-surface">
                        Smooth Framer Motion UI (Outside Editor)
                      </span>
                      <span className="text-[12px] text-on-surface-subtle">
                        Enables spring &amp; bezier transitions for panels, modals, and rail menus.
                      </span>
                    </div>
                    <ToggleSwitch
                      checked={settings.smoothMotion}
                      onChange={(next) => onUpdateSettings({ smoothMotion: next })}
                      label="Smooth Framer Motion UI (Outside Editor)"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-6 pt-3 border-t border-border-hairline/70">
                    <div className="flex flex-col gap-1">
                      <span className="text-[13px] font-medium text-on-surface">
                        Default Performance Mode in Editor
                      </span>
                      <span className="text-[12px] text-on-surface-subtle">
                        Disables backdrop-filter blur, ambient effects, and heavy UI animations inside the editor workspace to prioritize 60+ FPS rendering performance.
                      </span>
                    </div>
                    <ToggleSwitch
                      checked={settings.defaultPerfMode}
                      onChange={(next) => onUpdateSettings({ defaultPerfMode: next })}
                      label="Default Performance Mode in Editor"
                    />
                  </div>
                </div>
              </>
            )}

            {activeTab === 'editor' && (
              <div className="flex flex-col gap-5">
                <div className="pb-4 border-b border-border-hairline">
                  <h2 className="text-[16px] font-semibold text-on-surface">
                    Editor &amp; Performance
                  </h2>
                  <p className="text-[12px] text-on-surface-subtle mt-1">
                    Tune autosave cadence, viewport resolution scaling, and playback priority.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-on-surface-muted">
                      Auto-Save Interval
                    </span>
                    <select
                      value={settings.autoSaveInterval}
                      onChange={(e) =>
                        onUpdateSettings({ autoSaveInterval: e.target.value })
                      }
                      className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[13px] text-on-surface focus:outline-none"
                    >
                      <option>Every 30 seconds</option>
                      <option>Every 2 minutes</option>
                      <option>Every 5 minutes</option>
                      <option>Manual only</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-on-surface-muted">
                      Default Preview Resolution
                    </span>
                    <select
                      value={settings.previewQuality}
                      onChange={(e) =>
                        onUpdateSettings({ previewQuality: e.target.value })
                      }
                      className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[13px] text-on-surface focus:outline-none"
                    >
                      <option>Full (1/1) — Crisp Detail</option>
                      <option>Half (1/2) — Fast Scrub</option>
                      <option>Quarter (1/4) — Battery Saver</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-center justify-between gap-4 pt-4 border-t border-border-hairline">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-medium text-on-surface">
                      Start Projects in Performance Mode
                    </span>
                    <span className="text-[12px] text-on-surface-subtle">
                      Keep timeline keyframe scrubbing locked at 60–120 FPS on complex stacks.
                    </span>
                  </div>
                  <ToggleSwitch
                    checked={settings.defaultPerfMode}
                    onChange={(next) => onUpdateSettings({ defaultPerfMode: next })}
                    label="Start Projects in Performance Mode"
                  />
                </div>
              </div>
            )}

            {activeTab === 'rendering' && (
              <div className="flex flex-col gap-5">
                <div className="pb-4 border-b border-border-hairline">
                  <h2 className="text-[16px] font-semibold text-on-surface">
                    Rendering &amp; GPU
                  </h2>
                  <p className="text-[12px] text-on-surface-subtle mt-1">
                    Configure graphics API acceleration and dedicated RAM frame-buffer limits.
                  </p>
                </div>

                <label className="flex flex-col gap-1.5 max-w-md">
                  <span className="text-[12px] font-medium text-on-surface-muted">
                    Graphics Backend
                  </span>
                  <select
                    value={settings.gpuBackend}
                    onChange={(e) => onUpdateSettings({ gpuBackend: e.target.value })}
                    className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[13px] text-on-surface focus:outline-none"
                  >
                    <option>Direct3D 11 / WebView2</option>
                    <option>Direct3D 12 (Experimental)</option>
                    <option>Vulkan 1.3 Compute</option>
                    <option>Software Rasterizer (CPU)</option>
                  </select>
                </label>

                <div className="flex flex-col gap-2 max-w-md pt-2">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-on-surface-muted">
                      RAM Frame Cache Limit
                    </span>
                    <span className="font-mono tabular-nums text-on-surface">
                      {settings.ramLimitGb} GB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={64}
                    step={2}
                    value={settings.ramLimitGb}
                    onChange={(e) =>
                      onUpdateSettings({ ramLimitGb: Number(e.target.value) })
                    }
                    className="framern-range w-full"
                  />
                  <div className="flex justify-between font-mono text-[11px] text-on-surface-subtle">
                    <span>4 GB</span>
                    <span>32 GB</span>
                    <span>64 GB</span>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'storage' && (
              <div className="flex flex-col gap-5">
                <div className="pb-4 border-b border-border-hairline">
                  <h2 className="text-[16px] font-semibold text-on-surface">
                    Storage &amp; Cache
                  </h2>
                  <p className="text-[12px] text-on-surface-subtle mt-1">
                    Manage compiled WGSL/GLSL shader caches and temporary proxy frames.
                  </p>
                </div>

                <div className="rounded-lg bg-surface-elevated border border-border-hairline p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex flex-col gap-1">
                    <span className="text-[13px] font-medium text-on-surface">
                      Shader &amp; Preview Disk Cache
                    </span>
                    <span className="font-mono text-[12px] text-on-surface-muted tabular-nums">
                      {settings.cacheSizeGb.toFixed(1)} GB used · C:\Users\Nyrven\AppData\Local\Framern\Cache
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={clearingCache || settings.cacheSizeGb === 0}
                    onClick={handleClearCache}
                    className="h-9 px-4 rounded bg-surface-card border border-border-strong text-[12px] font-medium text-on-surface hover:bg-surface-hover disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${clearingCache ? 'animate-spin' : ''}`}
                    />
                    <span>{clearingCache ? 'Clearing...' : 'Clear Cache'}</span>
                  </button>
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between text-[12px] font-mono tabular-nums">
                    <span className="text-on-surface-subtle">Local Allocation</span>
                    <span className="text-on-surface">
                      {settings.cacheSizeGb.toFixed(1)} / 25.0 GB
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-surface-elevated overflow-hidden">
                    <div
                      className="h-full bg-accent transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (settings.cacheSizeGb / 25) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'audio' && (
              <div className="flex flex-col gap-5">
                <div className="pb-4 border-b border-border-hairline">
                  <h2 className="text-[16px] font-semibold text-on-surface">
                    Audio Devices
                  </h2>
                  <p className="text-[12px] text-on-surface-subtle mt-1">
                    Select your monitoring output interface and scrub buffer latency.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-on-surface-muted">
                      Output Device
                    </span>
                    <select
                      value={settings.audioOutputDevice}
                      onChange={(e) =>
                        onUpdateSettings({ audioOutputDevice: e.target.value })
                      }
                      className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[13px] text-on-surface focus:outline-none"
                    >
                      <option>System Default (48 kHz Stereo)</option>
                      <option>WASAPI Shared — Studio Monitors</option>
                      <option>ASIO Low-Latency Interface</option>
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium text-on-surface-muted">
                      Audio Buffer Latency
                    </span>
                    <select
                      value={settings.audioLatencyMs}
                      onChange={(e) =>
                        onUpdateSettings({ audioLatencyMs: e.target.value })
                      }
                      className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[13px] text-on-surface focus:outline-none"
                    >
                      <option>6 ms (Ultra Low)</option>
                      <option>12 ms (Low Latency)</option>
                      <option>24 ms (Balanced)</option>
                      <option>48 ms (Safe)</option>
                    </select>
                  </label>
                </div>
              </div>
            )}

            {activeTab === 'shortcuts' && (
              <div className="flex flex-col gap-4">
                <div className="pb-4 border-b border-border-hairline">
                  <h2 className="text-[16px] font-semibold text-on-surface">
                    Keyboard Shortcuts
                  </h2>
                  <p className="text-[12px] text-on-surface-subtle mt-1">
                    Core workspace bindings optimized for rapid desktop timeline editing.
                  </p>
                </div>

                <div className="divide-y divide-border-hairline rounded-lg border border-border-hairline overflow-hidden">
                  {KEYBOARD_SHORTCUTS.map((sc) => (
                    <div
                      key={sc.action}
                      className="px-4 py-2.5 bg-surface-elevated/40 flex items-center justify-between gap-4"
                    >
                      <span className="text-[13px] text-on-surface">{sc.action}</span>
                      <kbd className="px-2 py-0.5 rounded bg-canvas border border-border-strong font-mono text-[11px] text-on-surface-muted whitespace-nowrap">
                        {sc.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'cloud' && (
              <div className="flex flex-col gap-5">
                <div className="pb-4 border-b border-border-hairline">
                  <h2 className="text-[16px] font-semibold text-on-surface">
                    Cloud (NyrCircle)
                  </h2>
                  <p className="text-[12px] text-on-surface-subtle mt-1">
                    Sync project manifests, custom presets, and fonts across authorized devices.
                  </p>
                </div>

                <div className="rounded-lg bg-surface-elevated border border-border-hairline p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-9 h-9 rounded-md bg-surface-card border border-border-strong flex items-center justify-center">
                      <Cloud className="w-4 h-4 text-on-surface" />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[13px] font-medium text-on-surface">
                        Nyrven Studio · Pro License
                      </span>
                      <span className="font-mono text-[11px] text-success">
                        Connected · 18.4 GB of 50 GB used
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToast('NyrCircle sync completed.')}
                    className="h-8 px-3 rounded bg-surface-card border border-border-strong text-[12px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer whitespace-nowrap"
                  >
                    Sync Now
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 pt-2 border-t border-border-hairline">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-medium text-on-surface">
                      Background Auto-Sync
                    </span>
                    <span className="text-[12px] text-on-surface-subtle">
                      Upload lightweight project diffs whenever you save locally.
                    </span>
                  </div>
                  <ToggleSwitch
                    checked={settings.cloudAutoSync}
                    onChange={(next) => onUpdateSettings({ cloudAutoSync: next })}
                    label="Background Auto-Sync"
                  />
                </div>
              </div>
            )}

            {activeTab === 'about' && (
              <div className="flex flex-col gap-5">
                <div className="flex items-center gap-4 pb-5 border-b border-border-hairline">
                  <div className="w-12 h-12 rounded-lg bg-surface-elevated border border-border-strong flex items-center justify-center">
                    <NyrvenLogo className="w-7 h-7 text-on-surface" />
                  </div>
                  <div className="flex flex-col">
                    <h2 className="text-[18px] font-semibold text-on-surface">
                      Framern Studio
                    </h2>
                    <span className="font-mono text-[12px] text-on-surface-muted tabular-nums">
                      Version 1.0.0-alpha · by Nyrven
                    </span>
                  </div>
                </div>

                <dl className="grid grid-cols-[140px_1fr] gap-y-2.5 gap-x-4 font-mono text-[12px]">
                  <dt className="text-on-surface-subtle">Rendering Engine</dt>
                  <dd className="text-on-surface">C++20 / Skia + FFmpeg</dd>
                  <dt className="text-on-surface-subtle">Shader Library</dt>
                  <dd className="text-on-surface tabular-nums">183 Effects (WGSL/GLSL)</dd>
                  <dt className="text-on-surface-subtle">XML Compatibility</dt>
                  <dd className="text-on-surface">Alight Motion XML v5.0</dd>
                  <dt className="text-on-surface-subtle">License Tier</dt>
                  <dd className="text-on-surface">Nyrven Studio Pro</dd>
                </dl>

                <div className="pt-4 border-t border-border-hairline flex items-center gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onNavigate('ui-kit')}
                    className="h-9 px-4 rounded bg-accent text-on-accent text-[13px] font-medium hover:opacity-90 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Layers className="w-4 h-4" />
                    <span>Open UI Component Kit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToast('Framern v1.0.0-alpha is up to date.')}
                    className="h-9 px-4 rounded bg-surface-elevated border border-border-strong text-[13px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer whitespace-nowrap"
                  >
                    Check for Updates
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'support' && (
              <div className="flex flex-col gap-5">
                <div className="pb-4 border-b border-border-hairline">
                  <h2 className="text-[16px] font-semibold text-on-surface">
                    Support Developer
                  </h2>
                  <p className="text-[12px] text-on-surface-subtle mt-1">
                    Help accelerate new shader packs, hardware encoders, and desktop motion tools.
                  </p>
                </div>

                <p className="text-[13px] text-on-surface-muted leading-relaxed max-w-xl">
                  Framern Studio is crafted independently by Nyrven with a focus on zero-bloat
                  monochrome ergonomics and smooth 60–120 FPS playback on desktop hardware.
                </p>

                <div className="flex items-center gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => onToast('Thank you for supporting Framern Studio.')}
                    className="h-9 px-4 rounded bg-accent text-on-accent text-[13px] font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
                  >
                    Sponsor via NyrCircle
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('report-bug')}
                    className="h-9 px-4 rounded bg-surface-elevated border border-border-strong text-[13px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer whitespace-nowrap"
                  >
                    Send Feedback / Report Bug
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Bottom-Right Auto-Save Note */}
      <footer className="pt-2 flex justify-end">
        <p className="text-[12px] text-on-surface-subtle">
          All settings auto-saved to local configuration
        </p>
      </footer>
    </div>
  );
}
