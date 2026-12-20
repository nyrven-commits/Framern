import React, { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Cloud,
  Copy,
  Cpu,
  ExternalLink,
  HardDrive,
  Heart,
  Info,
  Keyboard,
  Layers,
  Maximize2,
  Palette,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Volume2,
} from 'lucide-react';
import type { ThemeMode } from '../types/project';
import { ACCENT_SWATCHES, KEYBOARD_SHORTCUTS } from '../data/mockData';
import { useTheme } from '../context/ThemeContext';
import { useApp } from '../context/AppContext';
import { NyrvenLogo } from '../components/BrandLogo';
import { ModalShell, ToggleSwitch } from '../components/OverlayKit';
import { StudioDropdown } from '../components/ui/StudioOverlays';
import {
  ShimmerImage,
  SupportCardSkeleton,
  useCardShimmerStage,
} from '../components/ui/Shimmer';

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
  { id: 'support', label: 'Support Dev', icon: Heart },
];

interface SupportMethod {
  id: 'qris' | 'sociabuzz' | 'paypal';
  title: string;
  badge: string;
  qrSrc: string;
  qrBacking: 'light' | 'dark';
  qrAlt: string;
  recipientLabel: string;
  recipientValue: string;
  metaLabel: string;
  metaValue: string;
  copyValue: string;
  copyLabel: string;
  externalUrl?: string;
  externalLabel?: string;
}

const SUPPORT_METHODS: SupportMethod[] = [
  {
    id: 'qris',
    title: 'QRIS',
    badge: 'All Payment',
    qrSrc: '/assets/aistudio/QRIS-NYRVEN_FAWNID_Makanan_2309c9a3.png',
    qrBacking: 'light',
    qrAlt: 'QRIS NYRVEN, FAWNID, Makanan',
    recipientLabel: 'Penerima',
    recipientValue: 'NYRVEN, FAWNID, Makanan',
    metaLabel: 'NMID',
    metaValue: 'ID1025463457420',
    copyValue: 'ID1025463457420',
    copyLabel: 'Copy NMID',
  },
  {
    id: 'sociabuzz',
    title: 'SociaBuzz',
    badge: 'Tribe',
    qrSrc: '/assets/aistudio/qr-sociabuzz-com-2048px_6b5aeb63.png',
    qrBacking: 'dark',
    qrAlt: 'QR SociaBuzz nyrvenofficial_',
    recipientLabel: 'Creator',
    recipientValue: '@nyrvenofficial_',
    metaLabel: 'Link',
    metaValue: 'sociabuzz.com/nyrvenofficial_/tribe',
    copyValue: 'https://sociabuzz.com/nyrvenofficial_/tribe',
    copyLabel: 'Copy Link',
    externalUrl: 'https://sociabuzz.com/nyrvenofficial_/tribe',
    externalLabel: 'Open SociaBuzz',
  },
  {
    id: 'paypal',
    title: 'PayPal',
    badge: 'International',
    qrSrc: '/assets/aistudio/QR-GET-PAID-PAYPAL_38e7501f.png',
    qrBacking: 'light',
    qrAlt: 'QR PayPal MUHAMMAD SHEVA RADITYA',
    recipientLabel: 'Atas Nama',
    recipientValue: 'MUHAMMAD SHEVA RADITYA',
    metaLabel: 'PayPal.Me',
    metaValue: 'paypal.me/rmdzav/',
    copyValue: 'https://www.paypal.me/rmdzav/',
    copyLabel: 'Copy Link',
    externalUrl: 'https://www.paypal.me/rmdzav/',
    externalLabel: 'Open PayPal',
  },
];

interface RGB { r: number; g: number; b: number; }
interface HSV { h: number; s: number; v: number; }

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
    Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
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
  let rn = 0; let gn = 0; let bn = 0;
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

export function SettingsPage() {
  const { settings, updateSettings, resetAccent } = useTheme();
  const { navigate, toast } = useApp();
  const animate = settings.smoothMotionOutsideEditor;

  const [activeTab, setActiveTab] = useState<SettingsTab>('appearance');
  const [hexDraft, setHexDraft] = useState(settings.accentHex.toUpperCase());
  const [previewToggle, setPreviewToggle] = useState(true);
  const [clearingCache, setClearingCache] = useState(false);
  const [pickerFlash, setPickerFlash] = useState(false);
  const [previewQr, setPreviewQr] = useState<SupportMethod | null>(null);
  const supportCardsLoading = useCardShimmerStage(
    activeTab === 'support' ? 'support-active' : 'other',
    animate ? 260 : 0,
  );

  const squareRef = useRef<HTMLDivElement | null>(null);
  const hexInputRef = useRef<HTMLInputElement | null>(null);
  const [hueHold, setHueHold] = useState<number>(() => {
    const parsed = hexToRgb(settings.accentHex);
    return parsed ? rgbToHsv(parsed).h : 0;
  });

  const rgb = useMemo(
    () => hexToRgb(settings.accentHex) ?? { r: 255, g: 255, b: 255 },
    [settings.accentHex],
  );
  const hsv = useMemo(() => {
    const parsed = rgbToHsv(rgb);
    return { h: parsed.s === 0 ? hueHold : parsed.h, s: parsed.s, v: parsed.v };
  }, [rgb, hueHold]);

  const pureHueHex = useMemo(
    () => rgbToHex(hsvToRgb({ h: hsv.h, s: 1, v: 1 })),
    [hsv.h],
  );

  const applyHex = (hex: string, nextHue?: number) => {
    const norm = hex.toUpperCase();
    setHexDraft(norm);
    if (typeof nextHue === 'number') setHueHold(nextHue);
    updateSettings({ accentHex: norm });
  };

  const updateFromSquareEvent = (clientX: number, clientY: number) => {
    const el = squareRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    applyHex(rgbToHex(hsvToRgb({ h: hsv.h, s, v })), hsv.h);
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
    resetAccent();
    toast('Accent color reset to default white.');
  };

  const handleClearCache = () => {
    setClearingCache(true);
    window.setTimeout(() => {
      updateSettings({ cacheSizeGb: 0 });
      setClearingCache(false);
      toast('Compiled shader and preview frame cache cleared.');
    }, 520);
  };

  const handleCopyText = (text: string, label: string) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(
        () => toast(`Copied ${label}`),
        () => toast(`Failed to copy ${label}`, 'warning'),
      );
    } else {
      toast(`${label}: ${text}`, 'info');
    }
  };

  const themeOptions: { id: ThemeMode; label: string }[] = [
    { id: 'bw', label: 'Black & White' },
    { id: 'dark', label: 'Pure Dark' },
    { id: 'light', label: 'Soft Light' },
  ];

  const isLightDefaultWhite =
    settings.themeMode === 'light' && settings.accentHex.toUpperCase() === '#FFFFFF';

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-[24px] font-semibold tracking-tight text-on-surface">
          Settings
        </h1>
        <p className="text-[12px] text-on-surface-subtle">Workspace / Settings</p>
      </div>

      <div className="flex flex-col lg:flex-row items-start gap-6 lg:gap-7">
        {/* Inner Sub-Menu (224px) */}
        <nav
          aria-label="Settings categories"
          className="w-full lg:w-[224px] shrink-0 rounded-lg bg-surface-card border border-border-hairline p-2.5 flex lg:flex-col gap-1.5 overflow-x-auto framern-scroll"
        >
          {SUB_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={active ? 'true' : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`relative w-auto lg:w-full text-left px-3.5 py-2.5 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer flex items-center gap-2.5 shrink-0 ${
                  active
                    ? 'text-on-surface'
                    : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated/60'
                }`}
              >
                {active && animate && (
                  <motion.span
                    layoutId="settings-subtab-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    className="absolute inset-0 rounded-md bg-surface-elevated border border-border-strong/50"
                  />
                )}
                {active && !animate && (
                  <span className="absolute inset-0 rounded-md bg-surface-elevated border border-border-strong/50" />
                )}
                <span className="relative z-10 truncate">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Pane */}
        <section
          aria-label={`${activeTab} settings`}
          className="flex-1 min-w-0 w-full rounded-lg bg-surface-card border border-border-hairline p-6 lg:p-8 flex flex-col gap-6"
        >
          {activeTab === 'appearance' && (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-hairline">
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-[15px] font-semibold text-on-surface">Theme Mode</h2>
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
                        onClick={() => updateSettings({ themeMode: opt.id })}
                        className={`relative px-3 py-1.5 rounded text-[12px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                          active
                            ? 'text-accent-ink'
                            : 'text-on-surface-muted hover:text-on-surface'
                        }`}
                      >
                        {active && animate && (
                          <motion.span
                            layoutId="settings-theme-pill"
                            transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                            className="absolute inset-0 rounded bg-accent"
                          />
                        )}
                        {active && !animate && (
                          <span className="absolute inset-0 rounded bg-accent" />
                        )}
                        <span className="relative z-10">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-[15px] font-semibold text-on-surface">Accent Color</h2>
                  <p className="text-[12px] text-on-surface-subtle">Default: Pure White</p>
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
                          applyHex(sw.hex, parsed ? rgbToHsv(parsed).h : 0);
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
                      window.setTimeout(() => setPickerFlash(false), 600);
                    }}
                    className="w-7 h-7 rounded-full bg-surface-elevated border border-border-strong flex items-center justify-center text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Interactive Custom Colour Picker */}
              <div
                className={`rounded-lg bg-surface-elevated border p-6 flex flex-col gap-5 transition-colors duration-200 ${
                  pickerFlash ? 'border-on-surface' : 'border-border-hairline'
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-border-strong shrink-0"
                    style={{
                      backgroundColor: isLightDefaultWhite ? '#09090B' : settings.accentHex,
                    }}
                    aria-hidden="true"
                  />
                  <h3 className="text-[14px] font-semibold text-on-surface">
                    Custom Colour Picker
                  </h3>
                </div>

                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
                  <div className="flex flex-col gap-2.5 w-full sm:w-[236px] shrink-0">
                    <div
                      ref={squareRef}
                      onPointerDown={(e) => {
                        e.currentTarget.setPointerCapture(e.pointerId);
                        updateFromSquareEvent(e.clientX, e.clientY);
                      }}
                      onPointerMove={(e) => {
                        if (e.buttons === 1) updateFromSquareEvent(e.clientX, e.clientY);
                      }}
                      role="slider"
                      aria-label="Color saturation and brightness"
                      aria-valuenow={Math.round(hsv.s * 100)}
                      tabIndex={0}
                      className="relative w-full h-[126px] rounded-md border border-border-strong overflow-hidden cursor-crosshair touch-none"
                      style={{
                        backgroundColor: pureHueHex,
                        backgroundImage:
                          'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
                      }}
                    >
                      <span
                        className="absolute w-3.5 h-3.5 rounded-full border-2 border-white -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                        style={{
                          left: `${hsv.s * 100}%`,
                          top: `${(1 - hsv.v) * 100}%`,
                        }}
                      />
                    </div>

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
                        onChange={(e) => {
                          const nextHue = Number(e.target.value);
                          setHueHold(nextHue);
                          const sat = hsv.s === 0 ? 0.85 : hsv.s;
                          const val = hsv.v < 0.15 ? 0.95 : hsv.v;
                          applyHex(rgbToHex(hsvToRgb({ h: nextHue, s: sat, v: val })), nextHue);
                        }}
                        aria-label="Hue"
                        className="w-full h-full opacity-0 cursor-pointer"
                      />
                      <span
                        className="absolute w-3.5 h-3.5 rounded-full bg-white border border-black/60 pointer-events-none -translate-x-1/2"
                        style={{
                          left: `${Math.max(3, Math.min(97, (hsv.h / 360) * 100))}%`,
                        }}
                      />
                    </div>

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
                          updateSettings({ accentAlpha: Number(e.target.value) })
                        }
                        aria-label="Opacity"
                        className="relative z-10 w-full h-full opacity-0 cursor-pointer"
                      />
                      <span
                        className="absolute z-10 w-3.5 h-3.5 rounded-full bg-white border border-black/60 pointer-events-none -translate-x-1/2"
                        style={{
                          left: `${Math.max(3, Math.min(97, settings.accentAlpha))}%`,
                        }}
                      />
                    </div>
                  </div>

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
                          className="w-full h-8 px-2.5 rounded bg-canvas border border-border-hairline focus:border-border-strong font-mono text-[13px] text-on-surface uppercase focus:outline-none tabular-nums select-text"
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

                  <div className="w-full xl:w-[236px] shrink-0 rounded-lg bg-surface-card border border-border-hairline p-3.5 flex flex-col gap-3">
                    <span className="text-[12px] font-medium text-on-surface-muted">
                      UI Accent Preview
                    </span>
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => toast('Dynamic accent preview active.')}
                        className="h-8 px-3 rounded bg-accent text-accent-ink text-[12px] font-medium hover:opacity-90 transition-opacity cursor-pointer whitespace-nowrap"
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

              {/* Motion & UI Effects */}
              <div className="pt-5 border-t border-border-hairline flex flex-col gap-4">
                <div className="flex flex-col gap-0.5">
                  <h2 className="text-[15px] font-semibold text-on-surface">
                    Motion &amp; UI Effects
                  </h2>
                  <p className="text-[12px] text-on-surface-subtle">
                    Optimize workspace interface responsiveness
                  </p>
                </div>

                <div className="flex items-center justify-between gap-6 pt-3 border-t border-border-hairline/70">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-medium text-on-surface">
                      Smooth Framer Motion UI (Outside Editor)
                    </span>
                    <span className="text-[12px] text-on-surface-subtle">
                      Enables spring &amp; bezier transitions for panels, modals, and rail menus.
                    </span>
                  </div>
                  <ToggleSwitch
                    checked={settings.smoothMotionOutsideEditor}
                    onChange={(next) =>
                      updateSettings({ smoothMotionOutsideEditor: next })
                    }
                    label="Smooth Framer Motion UI (Outside Editor)"
                  />
                </div>

                <div className="flex items-center justify-between gap-6 pt-3 border-t border-border-hairline/70">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[13px] font-medium text-on-surface">
                      Default Performance Mode in Editor
                    </span>
                    <span className="text-[12px] text-on-surface-subtle">
                      Disables backdrop-filter blur, ambient effects, and heavy UI animations inside the editor workspace to prioritize 60+ FPS rendering performance.
                    </span>
                  </div>
                  <ToggleSwitch
                    checked={settings.defaultPerfModeInEditor}
                    onChange={(next) =>
                      updateSettings({ defaultPerfModeInEditor: next })
                    }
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
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-on-surface-muted">
                    Auto-Save Interval
                  </span>
                  <StudioDropdown
                    value={settings.autoSaveInterval}
                    ariaLabel="Auto-Save Interval"
                    options={[
                      'Every 30 seconds',
                      'Every 2 minutes',
                      'Every 5 minutes',
                      'Manual only',
                    ]}
                    onChange={(v) => updateSettings({ autoSaveInterval: v })}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-on-surface-muted">
                    Default Preview Resolution
                  </span>
                  <StudioDropdown
                    value={settings.previewQuality}
                    ariaLabel="Default Preview Resolution"
                    options={[
                      'Full (1/1) — Crisp Detail',
                      'Half (1/2) — Fast Scrub',
                      'Quarter (1/4) — Battery Saver',
                    ]}
                    onChange={(v) => updateSettings({ previewQuality: v })}
                  />
                </div>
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
                  checked={settings.defaultPerfModeInEditor}
                  onChange={(next) => updateSettings({ defaultPerfModeInEditor: next })}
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
              <div className="flex flex-col gap-1.5 max-w-md">
                <span className="text-[12px] font-medium text-on-surface-muted">
                  Graphics Backend
                </span>
                <StudioDropdown
                  value={settings.gpuBackend}
                  ariaLabel="Graphics Backend"
                  options={[
                    'Direct3D 11 / WebView2',
                    'Direct3D 12 (Experimental)',
                    'Vulkan 1.3 Compute',
                    'Software Rasterizer (CPU)',
                  ]}
                  onChange={(v) => updateSettings({ gpuBackend: v })}
                />
              </div>
              <div className="flex flex-col gap-2 max-w-md">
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
                  onChange={(e) => updateSettings({ ramLimitGb: Number(e.target.value) })}
                  className="framern-range w-full"
                />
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
                    {settings.cacheSizeGb.toFixed(1)} GB used · Local AppData Cache
                  </span>
                </div>
                <button
                  type="button"
                  disabled={clearingCache || settings.cacheSizeGb === 0}
                  onClick={handleClearCache}
                  className="h-9 px-4 rounded bg-surface-card border border-border-strong text-[12px] font-medium text-on-surface hover:bg-surface-hover disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${clearingCache ? 'animate-spin' : ''}`} />
                  <span>{clearingCache ? 'Clearing...' : 'Clear Cache'}</span>
                </button>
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
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-on-surface-muted">
                    Output Device
                  </span>
                  <StudioDropdown
                    value={settings.audioOutputDevice}
                    ariaLabel="Output Device"
                    options={[
                      'System Default (48 kHz Stereo)',
                      'WASAPI Shared — Studio Monitors',
                      'ASIO Low-Latency Interface',
                    ]}
                    onChange={(v) => updateSettings({ audioOutputDevice: v })}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-medium text-on-surface-muted">
                    Audio Buffer Latency
                  </span>
                  <StudioDropdown
                    value={settings.audioLatencyMs}
                    ariaLabel="Audio Buffer Latency"
                    options={[
                      '6 ms (Ultra Low)',
                      '12 ms (Low Latency)',
                      '24 ms (Balanced)',
                      '48 ms (Safe)',
                    ]}
                    onChange={(v) => updateSettings({ audioLatencyMs: v })}
                  />
                </div>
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
                  Core workspace bindings optimized for desktop timeline editing.
                </p>
              </div>
              <div className="divide-y divide-border-hairline rounded-lg border border-border-hairline overflow-hidden">
                {KEYBOARD_SHORTCUTS.map((sc) => (
                  <div
                    key={sc.action}
                    className="px-4 py-2 bg-surface-elevated/40 flex items-center justify-between gap-4"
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
                  onClick={() => toast('NyrCircle sync completed.')}
                  className="h-8 px-3 rounded bg-surface-card border border-border-strong text-[12px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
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
                  onChange={(next) => updateSettings({ cloudAutoSync: next })}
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
                <dd className="text-on-surface">C++20 / Skia + FFmpeg (IPC Bridge)</dd>
                <dt className="text-on-surface-subtle">Shader Library</dt>
                <dd className="text-on-surface tabular-nums">12 Categories · 183 Schema Slots</dd>
                <dt className="text-on-surface-subtle">XML Compatibility</dt>
                <dd className="text-on-surface">Alight Motion XML v5.0</dd>
                <dt className="text-on-surface-subtle">License Tier</dt>
                <dd className="text-on-surface">Nyrven Studio Pro</dd>
              </dl>
              <div className="pt-4 border-t border-border-hairline flex items-center gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => navigate('ui-kit')}
                  className="h-9 px-4 rounded bg-accent text-accent-ink text-[13px] font-medium hover:opacity-90 inline-flex items-center gap-2 cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  <span>Open UI Component Kit</span>
                </button>
                <button
                  type="button"
                  onClick={() => toast('Framern v1.0.0-alpha is up to date.')}
                  className="h-9 px-4 rounded bg-surface-elevated border border-border-strong text-[13px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
                >
                  Check for Updates
                </button>
              </div>
            </div>
          )}

          {activeTab === 'support' && (
            <div className="flex flex-col gap-6">
              <div className="flex items-start justify-between gap-4 pb-5 border-b border-border-hairline flex-wrap">
                <div className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <Heart className="w-4 h-4 text-accent" />
                    <h2 className="text-[18px] font-semibold text-on-surface">
                      Support Developer
                    </h2>
                  </div>
                  <p className="text-[12px] text-on-surface-subtle max-w-xl">
                    Suka dengan Framern Studio by Nyrven? Dukungan sukarela kamu membantu pengembangan fitur, performa engine, dan update rutin berikutnya.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
                {supportCardsLoading
                  ? Array.from({ length: 3 }).map((_, idx) => (
                      <SupportCardSkeleton key={`support-skel-${idx}`} />
                    ))
                  : SUPPORT_METHODS.map((method) => {
                  const isDarkQr = method.qrBacking === 'dark';
                  return (
                    <div
                      key={method.id}
                      className="rounded-xl bg-surface-elevated/60 border border-border-hairline hover:border-border-strong transition-colors p-5 flex flex-col gap-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[15px] font-semibold text-on-surface">
                          {method.title}
                        </span>
                        <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-canvas border border-border-strong text-on-surface-muted whitespace-nowrap">
                          {method.badge}
                        </span>
                      </div>

                      {/* Clickable QR Container with proper high-contrast backing & shimmer */}
                      <button
                        type="button"
                        onClick={() => setPreviewQr(method)}
                        title={`Perbesar QR ${method.title}`}
                        className={`relative aspect-square w-full rounded-lg border border-border-strong p-3 flex items-center justify-center overflow-hidden group cursor-pointer ${
                          isDarkQr ? 'bg-[#09090B]' : 'bg-white'
                        }`}
                      >
                        <ShimmerImage
                          src={method.qrSrc}
                          alt={method.qrAlt}
                          loading="lazy"
                          minRevealMs={180}
                          wrapperClassName="relative w-full h-full overflow-hidden rounded"
                          className="w-full h-full object-contain select-none"
                        />
                        <span className="absolute bottom-2 right-2 w-7 h-7 rounded-md bg-black/70 text-white border border-white/15 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity z-10">
                          <Maximize2 className="w-3.5 h-3.5" />
                        </span>
                      </button>

                      {/* Recipient / NMID / Link Info */}
                      <div className="flex flex-col gap-2 text-[12px] flex-1">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-on-surface-subtle">
                            {method.recipientLabel}
                          </span>
                          <span className="font-semibold text-on-surface leading-snug">
                            {method.recipientValue}
                          </span>
                        </div>
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[10px] font-mono uppercase tracking-wider text-on-surface-subtle">
                            {method.metaLabel}
                          </span>
                          <span className="font-mono text-[11px] text-on-surface-muted break-all tabular-nums">
                            {method.metaValue}
                          </span>
                        </div>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 pt-1">
                        {method.externalUrl ? (
                          <a
                            href={method.externalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 h-9 px-3 rounded-md bg-accent text-accent-ink text-[12px] font-semibold hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Open</span>
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setPreviewQr(method)}
                            className="flex-1 h-9 px-3 rounded-md bg-accent text-accent-ink text-[12px] font-semibold hover:opacity-90 transition-opacity inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                          >
                            <Maximize2 className="w-3.5 h-3.5" />
                            <span>Scan QR</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleCopyText(
                              method.copyValue,
                              method.id === 'qris' ? 'NMID' : `${method.title} link`,
                            )
                          }
                          className="h-9 px-3 rounded-md bg-surface-card border border-border-strong text-[12px] font-medium text-on-surface hover:bg-surface-hover transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          <span>{method.copyLabel}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Full-size QR Preview Modal for Easy Scanning */}
      <ModalShell
        open={previewQr !== null}
        title={previewQr ? `${previewQr.title} — ${previewQr.badge}` : 'Scan QR'}
        onClose={() => setPreviewQr(null)}
        maxWidth="max-w-[440px]"
        footer={
          previewQr && (
            <>
              <button
                type="button"
                onClick={() =>
                  handleCopyText(
                    previewQr.copyValue,
                    previewQr.id === 'qris' ? 'NMID' : `${previewQr.title} link`,
                  )
                }
                className="h-9 px-4 rounded-md border border-border-strong bg-surface-card text-[12px] font-medium text-on-surface hover:bg-surface-hover inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                {previewQr.copyLabel}
              </button>
              {previewQr.externalUrl ? (
                <a
                  href={previewQr.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-4 rounded-md bg-accent text-accent-ink text-[12px] font-semibold hover:opacity-90 inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {previewQr.externalLabel ?? 'Open Link'}
                </a>
              ) : (
                <button
                  type="button"
                  onClick={() => setPreviewQr(null)}
                  className="h-9 px-4 rounded-md bg-accent text-accent-ink text-[12px] font-semibold hover:opacity-90 cursor-pointer"
                >
                  Done
                </button>
              )}
            </>
          )
        }
      >
        {previewQr && (
          <div className="flex flex-col items-center gap-4">
            <div
              className={`w-full max-w-[300px] aspect-square rounded-xl border border-border-strong p-4 flex items-center justify-center ${
                previewQr.qrBacking === 'dark' ? 'bg-[#09090B]' : 'bg-white'
              }`}
            >
              <ShimmerImage
                src={previewQr.qrSrc}
                alt={previewQr.qrAlt}
                minRevealMs={160}
                wrapperClassName="relative w-full h-full overflow-hidden rounded"
                className="w-full h-full object-contain select-none"
              />
            </div>
            <div className="text-center space-y-1 w-full">
              <div className="text-[11px] font-mono uppercase tracking-wider text-on-surface-subtle">
                {previewQr.recipientLabel}
              </div>
              <div className="text-[15px] font-semibold text-on-surface">
                {previewQr.recipientValue}
              </div>
              <div className="font-mono text-[12px] text-on-surface-muted break-all tabular-nums">
                {previewQr.metaLabel}: {previewQr.metaValue}
              </div>
            </div>
          </div>
        )}
      </ModalShell>

      <footer className="flex justify-end pt-1">
        <p className="text-[12px] text-on-surface-subtle">
          All settings auto-saved to local configuration
        </p>
      </footer>
    </div>
  );
}
