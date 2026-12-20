import type { EffectCategory, EffectItem, EffectParamValue, EffectPoint } from '../types/project';

/** Visual overlay commands rendered by the preview canvas over the stage layers. */
export type EffectOverlayKind =
  | 'fill'
  | 'gradient'
  | 'fourcolor'
  | 'longshadow'
  | 'lighting'
  | 'outline'
  | 'glow'
  | 'edgeglow'
  | 'glowscan'
  | 'lightsweep'
  | 'contour'
  | 'halftone'
  | 'ascii'
  | 'pixeltiles'
  | 'dither'
  | 'particles'
  | 'starfield'
  | 'lensflare'
  | 'star'
  | 'rays'
  | 'lightning'
  | 'energybeam'
  | 'clouds'
  | 'turbulence'
  | 'grunge'
  | 'noise'
  | 'blocknoise'
  | 'scanlines'
  | 'stripes'
  | 'grid'
  | 'checker'
  | 'dots'
  | 'voronoi'
  | 'hexgrid'
  | 'contourstrips'
  | 'ribbon'
  | 'iridescence'
  | 'tiles'
  | 'mosaic'
  | 'mirror'
  | 'kaleidoscope'
  | 'cracks'
  | 'glass'
  | 'swirl'
  | 'bulge'
  | 'vortex'
  | 'ripple'
  | 'streaks'
  | 'smear'
  | 'radialblur'
  | 'zoomstreaks'
  | 'spinstreaks'
  | 'twirl'
  | 'wipe'
  | 'polar'
  | 'prim3d'
  | 'tunnel'
  | 'scatter3d'
  | 'fracture'
  | 'codedisintegration'
  | 'pixelsort'
  | 'corrupt'
  | 'vhs'
  | 'glitch'
  | 'timeslice'
  | 'vignette'
  | 'innerglow'
  | 'feather'
  | 'feather4'
  | 'blockdissolve'
  | 'dissolve'
  | 'vaporize'
  | 'collider'
  | 'textpath'
  | 'backdrop';

export interface EffectOverlaySpec {
  kind: EffectOverlayKind;
  color?: string;
  color2?: string;
  color3?: string;
  colors?: string[];
  alpha?: number;
  angle?: number;
  scale?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  count?: number;
  size?: number;
  speed?: number;
  seed?: number;
  style?: number;
  blend?: number | string;
  text?: string;
  from?: [number, number];
  to?: [number, number];
  params?: Record<string, number>;
  /** Filled in by the editor preview for layer-local overlays. */
  layerId?: string;
}

export interface EffectRepeatCopy {
  dx: number;
  dy: number;
  rot: number;
  opacity: number;
  scale?: number;
  blur?: number;
}

export interface EvaluatedEffectRenderState {
  // Transform
  dx: number;
  dy: number;
  dScale: number;
  dRotation: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  skewX: number;
  skewY: number;
  // Visibility & color grading
  opacityMul: number;
  blurPx: number;
  brightnessMul: number;
  contrastMul: number;
  saturateMul: number;
  grayscalePct: number;
  hueRotateDeg: number;
  invertPct: number;
  sepiaPct: number;
  // Styling channels
  dropShadowGlow: string;
  rgbSplitPx: number;
  rgbSplitAngle: number;
  vignetteAlpha: number;
  vignetteColor: string;
  flashAlpha: number;
  flashColor: string;
  grainAlpha: number;
  scanlinesAlpha: number;
  edgeContrast: number;
  turbulenceScale: number;
  chromaKeyActive: boolean;
  chromaKeyColor: string;
  chromaKeyTolerance: number;
  lumaKeyThreshold: number;
  lumaKeyInvert: boolean;
  clipPath: string;
  maskImage: string;
  repeatCopies: EffectRepeatCopy[];
  letterSpacingPx: number;
  lineHeightMul: number;
  fontWeightOverride: number | null;
  textShadowExtra: string[];
  displayTextOverride: string | null;
  pixelateBlock: number;
  featherPx: number;
  vignetteOverlayPending: boolean;
  overlays: EffectOverlaySpec[];
}

export function createEmptyEffectState(): EvaluatedEffectRenderState {
  return {
    dx: 0,
    dy: 0,
    dScale: 0,
    dRotation: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    skewX: 0,
    skewY: 0,
    opacityMul: 1,
    blurPx: 0,
    brightnessMul: 1,
    contrastMul: 1,
    saturateMul: 1,
    grayscalePct: 0,
    hueRotateDeg: 0,
    invertPct: 0,
    sepiaPct: 0,
    dropShadowGlow: '',
    rgbSplitPx: 0,
    rgbSplitAngle: 0,
    vignetteAlpha: 0,
    vignetteColor: '#000000',
    flashAlpha: 0,
    flashColor: '#ffffff',
    grainAlpha: 0,
    scanlinesAlpha: 0,
    edgeContrast: 0,
    turbulenceScale: 0,
    chromaKeyActive: false,
    chromaKeyColor: '#00ff00',
    chromaKeyTolerance: 0.25,
    lumaKeyThreshold: 0,
    lumaKeyInvert: false,
    clipPath: '',
    maskImage: '',
    repeatCopies: [],
    letterSpacingPx: 0,
    lineHeightMul: 1,
    fontWeightOverride: null,
    textShadowExtra: [],
    displayTextOverride: null,
    pixelateBlock: 0,
    featherPx: 0,
    vignetteOverlayPending: false,
    overlays: [],
  };
}

export interface BeatSample {
  impulse: number;
  index: number;
  dir: number;
}

export interface FxContext {
  fx: EffectItem;
  slug: string;
  category: EffectCategory;
  params: Record<string, EffectParamValue>;
  factor: number;
  t: number;
  lt: number;
  dur: number;
  progress: number;
  baseText: string;
  legacy: boolean;
  state: EvaluatedEffectRenderState;
  has(key: string): boolean;
  n(key: string, fallback?: number): number;
  nAny(keys: string[], fallback: number): number;
  s(key: string, fallback: string): string;
  sAny(keys: string[], fallback: string): string;
  b(key: string, fallback: boolean): boolean;
  choice(key: string, fallback?: number): number;
  pt(key: string, fallback?: EffectPoint): EffectPoint;
  ptAny(keys: string[], fallback: EffectPoint): EffectPoint;
  beat(legacyFallbackRate?: number): BeatSample;
  overlay(spec: EffectOverlaySpec): void;
  shadow(spec: string): void;
  addCopy(copy: EffectRepeatCopy): void;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Deterministic pseudo-random in [0, 1) from an integer seed. */
export function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export function waveValue(phase: number, triangle: boolean): number {
  const s = Math.sin(phase);
  if (!triangle) return s;
  return (2 / Math.PI) * Math.asin(s);
}

const HEX_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

/** Applies an alpha multiplier to a CSS color; accepts #rgb/#rrggbb/#rrggbbaa and rgb()/hsl(). */
export function withAlpha(color: string | undefined, alpha: number): string {
  const a = clamp(alpha, 0, 1);
  if (!color) return `rgba(0,0,0,${a.toFixed(3)})`;
  const c = color.trim();
  if (HEX_RE.test(c)) {
    let hex = c.slice(1);
    if (hex.length === 3) hex = hex.split('').map((ch) => ch + ch).join('');
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    const baseA = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
    return `rgba(${r}, ${g}, ${b}, ${(a * baseA).toFixed(3)})`;
  }
  return c;
}

export function hsl(h: number, s: number, l: number): string {
  const hh = ((h % 360) + 360) % 360;
  return `hsl(${hh.toFixed(0)} ${clamp(s, 0, 100).toFixed(0)}% ${clamp(l, 0, 100).toFixed(0)}%)`;
}

/** Parses an AbsentMotion palette string ("000000 1d2b53 ..." possibly 8-digit AARRGGBB). */
export function parsePalette(text: string): string[] {
  return text
    .trim()
    .split(/\s+/)
    .slice(0, 12)
    .map((tok) => {
      const h = tok.replace(/[^0-9a-fA-F]/g, '');
      if (h.length === 6) return `#${h}`;
      if (h.length === 8) return `#${h.slice(2)}`;
      if (h.length === 3) return `#${h}`;
      return '#000000';
    });
}

/**
 * Generates a CSS clip-path polygon that reveals a rectangle from a linear wipe
 * oriented along `angleDeg` up to `progress` (0..1).
 */
export function linearWipeClip(angleDeg: number, progress: number): string {
  const p = clamp(progress, 0, 1);
  if (p <= 0.001) return 'polygon(0% 0%, 0% 0%, 0% 0%)';
  if (p >= 0.999) return '';
  const rad = (angleDeg * Math.PI) / 180;
  const dx = Math.cos(rad);
  const dy = Math.sin(rad);
  const rect: [number, number][] = [
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ];
  const proj = rect.map(([x, y]) => x * dx + y * dy);
  const min = Math.min(...proj);
  const max = Math.max(...proj);
  const threshold = min + p * (max - min);
  const inside = (pt: [number, number]) => pt[0] * dx + pt[1] * dy <= threshold;
  const out: [number, number][] = [];
  for (let i = 0; i < rect.length; i++) {
    const a = rect[i];
    const b = rect[(i + 1) % rect.length];
    const ain = inside(a);
    const bin = inside(b);
    if (ain) out.push(a);
    if (ain !== bin) {
      const pa = a[0] * dx + a[1] * dy;
      const pb = b[0] * dx + b[1] * dy;
      const t = Math.abs(pb - pa) < 1e-6 ? 0 : (threshold - pa) / (pb - pa);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  if (out.length < 3) return 'polygon(0% 0%, 0% 0%, 0% 0%)';
  return `polygon(${out.map(([x, y]) => `${x.toFixed(2)}% ${y.toFixed(2)}%`).join(', ')})`;
}

/** Builds a CSS conic-gradient mask for a radial wipe. */
export function radialWipeMask(
  progressDeg: number,
  startDeg: number,
  cx: number,
  cy: number,
  direction: 'CW' | 'CCW' | 'BOTH',
  wedges: number,
): string {
  const p = clamp(progressDeg, 0, 360);
  if (p >= 359.5) return '';
  const cxPct = clamp(cx * 100, 0, 100).toFixed(2);
  const cyPct = clamp(cy * 100, 0, 100).toFixed(2);
  const start = startDeg - 90;
  const deg = p.toFixed(1);
  if (direction === 'BOTH') {
    const half = p / 2;
    return `conic-gradient(from ${(start - half).toFixed(1)}deg at ${cxPct}% ${cyPct}%, transparent 0deg, #000 ${half.toFixed(1)}deg, transparent ${(half * 2).toFixed(1)}deg)`;
  }
  if (wedges > 1) {
    const step = 360 / wedges;
    const slice = (p / 360) * step;
    const stops: string[] = [];
    for (let i = 0; i < wedges; i++) {
      const a0 = i * step;
      stops.push(`transparent ${a0.toFixed(1)}deg, #000 ${a0.toFixed(1)}deg, #000 ${(a0 + slice).toFixed(1)}deg, transparent ${(a0 + slice).toFixed(1)}deg`);
    }
    return `conic-gradient(from ${(direction === 'CCW' ? -start : start).toFixed(1)}deg at ${cxPct}% ${cyPct}%, ${stops.join(', ')})`;
  }
  if (direction === 'CCW') {
    return `conic-gradient(from ${start.toFixed(1)}deg at ${cxPct}% ${cyPct}%, transparent 0deg, transparent ${(360 - p).toFixed(1)}deg, #000 ${(360 - p).toFixed(1)}deg)`;
  }
  return `conic-gradient(from ${start.toFixed(1)}deg at ${cxPct}% ${cyPct}%, #000 0deg, #000 ${deg}deg, transparent ${deg}deg)`;
}
