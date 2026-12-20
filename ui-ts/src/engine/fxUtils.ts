import type { EffectOverlaySpec } from './effectState';

/** Runtime drawing context handed to each overlay renderer (local layer coordinates). */
export interface OverlayEnv {
  ctx: CanvasRenderingContext2D;
  spec: EffectOverlaySpec;
  w: number;
  h: number;
  /** Numeric params copied from spec.params. */
  p: Record<string, number>;
  alpha: number;
  /** Free-running seconds used only for subtle flicker/animation. */
  time: number;
}

export function makeOverlayEnv(
  ctx: CanvasRenderingContext2D,
  spec: EffectOverlaySpec,
  w: number,
  h: number,
  time: number,
): OverlayEnv {
  const p: Record<string, number> = {};
  if (spec.params) {
    for (const k of Object.keys(spec.params)) {
      const v = spec.params[k];
      if (typeof v === 'number' && Number.isFinite(v)) p[k] = v;
    }
  }
  const raw = typeof spec.alpha === 'number' && Number.isFinite(spec.alpha) ? spec.alpha : 1;
  return { ctx, spec, w: Math.max(1, w), h: Math.max(1, h), p, alpha: clampN(raw, 0, 1), time };
}

export function clampN(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function rad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function circlePath(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, TWO_PI);
}

export function linePath(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
}

let scratchCanvas: HTMLCanvasElement | null = null;

/** Reusable CPU-side scratch canvas for low-res procedural fields. */
export function getScratch(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!scratchCanvas) scratchCanvas = document.createElement('canvas');
  scratchCanvas.width = Math.max(1, Math.round(w));
  scratchCanvas.height = Math.max(1, Math.round(h));
  return scratchCanvas;
}

/**
 * Paints a procedural color field at reduced resolution and upscales it onto the
 * target context. `fn(u, v)` receives normalized coords and returns [r,g,b,a] (0..255, 0..1).
 */
export function paintField(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  resW: number,
  resH: number,
  smooth: boolean,
  fn: (u: number, v: number, x: number, y: number) => [number, number, number, number],
): void {
  const rw = Math.max(2, Math.round(resW));
  const rh = Math.max(2, Math.round(resH));
  const cv = getScratch(rw, rh);
  if (!cv) return;
  const sctx = cv.getContext('2d');
  if (!sctx) return;
  const img = sctx.createImageData(rw, rh);
  const d = img.data;
  let o = 0;
  for (let y = 0; y < rh; y++) {
    const v = (y + 0.5) / rh;
    for (let x = 0; x < rw; x++) {
      const u = (x + 0.5) / rw;
      const [r, g, b, a] = fn(u, v, x, y);
      d[o++] = r < 0 ? 0 : r > 255 ? 255 : r;
      d[o++] = g < 0 ? 0 : g > 255 ? 255 : g;
      d[o++] = b < 0 ? 0 : b > 255 ? 255 : b;
      d[o++] = a <= 0 ? 0 : a >= 1 ? 255 : Math.round(a * 255);
    }
  }
  sctx.putImageData(img, 0, 0);
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(cv, 0, 0, w, h);
  ctx.imageSmoothingEnabled = prev;
}

/** Smoothstep between edges. */
export function smoothstep(e0: number, e1: number, x: number): number {
  if (e0 === e1) return x < e0 ? 0 : 1;
  const t = clampN((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Deterministic small PRNG (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = (Math.floor(seed * 9973) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface OverlayRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlacedOverlay {
  spec: EffectOverlaySpec;
  rect: OverlayRect;
}

export const TWO_PI = Math.PI * 2;

const BLEND_MAP: Record<number, GlobalCompositeOperation> = {
  0: 'source-over',
  1: 'multiply',
  2: 'screen',
  3: 'overlay',
  4: 'soft-light',
  5: 'hard-light',
  6: 'lighter',
  7: 'darken',
  8: 'lighten',
  9: 'difference',
  10: 'color-dodge',
  11: 'color-burn',
};

export function blendMode(v: number | string | undefined): GlobalCompositeOperation {
  if (typeof v === 'number') return BLEND_MAP[Math.round(v)] ?? 'source-over';
  if (typeof v === 'string') {
    const k = v.toLowerCase();
    if (k === 'multiply' || k === 'screen' || k === 'overlay' || k === 'soft-light' || k === 'hard-light' || k === 'lighter' || k === 'darken' || k === 'lighten' || k === 'difference' || k === 'color-dodge' || k === 'color-burn') return k;
    if (k === 'add') return 'lighter';
  }
  return 'source-over';
}

function hue2rgb(p: number, q: number, t: number): number {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

/** Parses #rgb/#rrggbb/#rrggbbaa, rgb()/rgba() or hsl()/hsla() into [r,g,b,a]. */
export function parseRgb(color: string | undefined, fallback: [number, number, number, number] = [255, 255, 255, 1]): [number, number, number, number] {
  if (!color) return fallback;
  const c = color.trim().toLowerCase();
  if (c.startsWith('#')) {
    let hex = c.slice(1);
    if (hex.length === 3 || hex.length === 4) hex = hex.split('').map((ch) => ch + ch).join('');
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      if ([r, g, b, a].every((n) => Number.isFinite(n))) return [r, g, b, a];
    }
    return fallback;
  }
  if (c.startsWith('rgb')) {
    const nums = c.match(/[-\d.]+/g);
    if (nums && nums.length >= 3) {
      return [Number(nums[0]), Number(nums[1]), Number(nums[2]), nums[3] !== undefined ? Number(nums[3]) : 1];
    }
    return fallback;
  }
  if (c.startsWith('hsl')) {
    const nums = c.match(/[-\d.]+/g);
    if (nums && nums.length >= 3) {
      const h = (((Number(nums[0]) % 360) + 360) % 360) / 360;
      const s = Math.min(1, Math.max(0, Number(nums[1]) / 100));
      const l = Math.min(1, Math.max(0, Number(nums[2]) / 100));
      let r: number;
      let g: number;
      let b: number;
      if (s === 0) r = g = b = l;
      else {
        const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
        const p = 2 * l - q;
        r = hue2rgb(p, q, h + 1 / 3);
        g = hue2rgb(p, q, h);
        b = hue2rgb(p, q, h - 1 / 3);
      }
      return [r * 255, g * 255, b * 255, nums[3] !== undefined ? Number(nums[3]) : 1];
    }
  }
  return fallback;
}

export function rgba(color: string | undefined, alpha: number, fallback?: [number, number, number, number]): string {
  const [r, g, b, ca] = parseRgb(color, fallback);
  return `rgba(${Math.round(r)},${Math.round(g)},${Math.round(b)},${Math.max(0, Math.min(1, alpha * ca)).toFixed(3)})`;
}

export function mixRgb(a: readonly number[], b: readonly number[], t: number): [number, number, number, number] {
  const k = Math.max(0, Math.min(1, t));
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
}

export function rgbStr(c: readonly number[], alpha: number): string {
  return `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${Math.max(0, Math.min(1, alpha * c[3])).toFixed(3)})`;
}

export function shade(color: string | undefined, mul: number, alpha: number, fallback?: [number, number, number, number]): string {
  const c = parseRgb(color, fallback);
  const m = Math.max(0, Math.min(2, mul));
  return `rgba(${Math.round(Math.min(255, c[0] * m))},${Math.round(Math.min(255, c[1] * m))},${Math.round(Math.min(255, c[2] * m))},${Math.max(0, Math.min(1, alpha * c[3])).toFixed(3)})`;
}

export function hash1(i: number, seed = 0): number {
  const x = Math.sin(i * 12.9898 + seed * 78.233) * 43758.5453123;
  return x - Math.floor(x);
}

export function hash2(x: number, y: number, seed = 0): number {
  const v = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return v - Math.floor(v);
}

/** Smooth value noise in [0,1] sampled on an integer lattice. */
export function valueNoise(x: number, y: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Fractal Brownian motion built from value noise. */
export function fbm(x: number, y: number, seed: number, octaves = 5): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  const oct = Math.max(1, Math.min(9, Math.round(octaves)));
  for (let i = 0; i < oct; i++) {
    sum += valueNoise(x * freq, y * freq, seed + i * 17.3) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

export function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(Math.abs(w), Math.abs(h)) / 2, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export function polygonPath(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>): void {
  ctx.beginPath();
  pts.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.closePath();
}

/** Draws an N-pointed star. */
export function starPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, points: number, outer: number, inner: number, rot = -Math.PI / 2): void {
  const n = Math.max(2, Math.round(points));
  ctx.beginPath();
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / n;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Draws a heart centered near (cx, cy) with overall width ~ size. */
export function heartPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number): void {
  const s = size / 32;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 14 * s);
  ctx.bezierCurveTo(cx - 26 * s, cy - 6 * s, cx - 16 * s, cy - 26 * s, cx, cy - 12 * s);
  ctx.bezierCurveTo(cx + 16 * s, cy - 26 * s, cx + 26 * s, cy - 6 * s, cx, cy + 14 * s);
  ctx.closePath();
}
