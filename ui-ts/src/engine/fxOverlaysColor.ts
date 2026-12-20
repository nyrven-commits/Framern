import type { EffectOverlayKind } from './effectState';
import {
  blendMode,
  circlePath,
  hash1,
  heartPath,
  mixRgb,
  parseRgb,
  polygonPath,
  rad,
  rgba,
  rgbStr,
  roundRectPath,
  smoothstep,
  starPath,
  TWO_PI,
  type OverlayEnv,
} from './fxUtils';

/** Color washes, gradients, vignettes and soft-edge overlays. */
export const COLOR_OVERLAY_KINDS: EffectOverlayKind[] = [
  'fill',
  'gradient',
  'fourcolor',
  'longshadow',
  'lighting',
  'iridescence',
  'innerglow',
  'vignette',
  'feather',
  'feather4',
  'backdrop',
  'wipe',
  'polar',
];

function drawFill(e: OverlayEnv): void {
  const { ctx, spec, w, h, alpha } = e;
  ctx.save();
  ctx.globalCompositeOperation = blendMode(spec.style ?? spec.blend ?? 0);
  ctx.fillStyle = rgba(spec.color ?? '#000000', alpha);
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawGradient(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const list = spec.colors && spec.colors.length > 1 ? spec.colors : [spec.color ?? '#3a1c71', spec.color2 ?? '#ffaf7b'];
  const cols = p.reverse ? [...list].reverse() : list;
  const angle = spec.angle ?? 90;
  const style = spec.style ?? 0;
  const scale = Math.max(0.05, spec.scale ?? 1);
  const rep = Math.max(1, Math.min(10, Math.round(p.repeat || 1)));
  const phase = ((p.phase || 0) % 1 + 1) % 1;
  const posterize = Boolean(p.posterize);
  const steps = posterize ? 8 : 0;
  const cx = w / 2;
  const cy = h / 2;

  let grad: CanvasGradient;
  const a = rad(angle + 90);
  if (style === 1) {
    const r = Math.max(4, (Math.max(w, h) * 0.72) / scale);
    grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  } else if (style === 2 && typeof ctx.createConicGradient === 'function') {
    grad = ctx.createConicGradient(rad(angle), cx, cy);
  } else if (style === 2) {
    grad = ctx.createLinearGradient(cx - Math.cos(a) * w * 0.6, cy - Math.sin(a) * h * 0.6, cx + Math.cos(a) * w * 0.6, cy + Math.sin(a) * h * 0.6);
  } else {
    const half = ((Math.abs(Math.cos(a)) * w + Math.abs(Math.sin(a)) * h) / 2) * scale;
    grad = ctx.createLinearGradient(cx - Math.cos(a) * half, cy - Math.sin(a) * half, cx + Math.cos(a) * half, cy + Math.sin(a) * half);
  }

  const stops = steps || 24;
  const total = rep * stops;
  for (let i = 0; i <= total; i++) {
    const pos = i / total;
    let cycle = (pos * rep + phase) % 1;
    if (cycle < 0) cycle += 1;
    if (posterize) cycle = Math.floor(cycle * steps) / steps + 0.001;
    const f = cycle * (cols.length - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(cols.length - 1, i0 + 1);
    const mixed = mixRgb(parseRgb(cols[i0]), parseRgb(cols[i1]), f - i0);
    grad.addColorStop(Math.min(1, Math.max(0, pos)), rgbStr(mixed, alpha));
  }
  ctx.save();
  ctx.globalCompositeOperation = blendMode(spec.blend ?? 0);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawFourColor(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const cols = spec.colors && spec.colors.length >= 4 ? spec.colors : ['#ff3c6e', '#ffc83c', '#3cc8ff', '#6e3cff'];
  ctx.save();
  ctx.globalCompositeOperation = blendMode(spec.style ?? spec.blend ?? 0);
  ctx.globalAlpha = 1;
  // 2x2 bilinear interpolation via tiny canvas scaled up
  const cv = document.createElement('canvas');
  cv.width = 2;
  cv.height = 2;
  const c2 = cv.getContext('2d');
  if (c2) {
    c2.fillStyle = cols[0];
    c2.fillRect(0, 0, 1, 1);
    c2.fillStyle = cols[1];
    c2.fillRect(1, 0, 1, 1);
    c2.fillStyle = cols[2];
    c2.fillRect(0, 1, 1, 1);
    c2.fillStyle = cols[3];
    c2.fillRect(1, 1, 1, 1);
    ctx.imageSmoothingEnabled = true;
    ctx.globalAlpha = alpha;
    ctx.drawImage(cv, 0, 0, w, h);
  }
  // position accents
  const pts: Array<[number, number, string]> = [
    [p.x1 ?? 0, p.y1 ?? 0, cols[0]],
    [p.x2 ?? 1, p.y2 ?? 0, cols[1]],
    [p.x3 ?? 0, p.y3 ?? 1, cols[2]],
    [p.x4 ?? 1, p.y4 ?? 1, cols[3]],
  ];
  const soft = Math.max(0.1, p.softness || 1);
  for (const [ux, uy, col] of pts) {
    const r = Math.max(w, h) * 0.45 * soft;
    const g = ctx.createRadialGradient(ux * w, uy * h, 0, ux * w, uy * h, r);
    g.addColorStop(0, rgba(col, 0.55 * alpha));
    g.addColorStop(1, rgba(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  ctx.restore();
}

function convexHull(pts: Array<[number, number]>): Array<[number, number]> {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: [number, number], a: [number, number], b: [number, number]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const pt of s) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], pt) <= 0) lower.pop();
    lower.push(pt);
  }
  const upper: Array<[number, number]> = [];
  for (let i = s.length - 1; i >= 0; i--) {
    const pt = s[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], pt) <= 0) upper.pop();
    upper.push(pt);
  }
  upper.pop();
  lower.pop();
  return lower.concat(upper);
}

function drawLongShadow(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const ang = rad(spec.angle ?? 45);
  const reach = Math.max(10, p.reach ?? 300);
  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  const corners: Array<[number, number]> = [
    [0, 0],
    [w, 0],
    [w, h],
    [0, h],
  ];
  const near = corners.map(([x, y]) => [x, y] as [number, number]);
  const far = corners.map(([x, y]) => [x + dx * reach, y + dy * reach] as [number, number]);
  const hull = convexHull([...near, ...far]);
  const c0 = parseRgb(spec.color ?? '#000000');
  const g = ctx.createLinearGradient(w / 2, h / 2, w / 2 + dx * reach, h / 2 + dy * reach);
  const fade = Math.max(0, Math.min(1, p.fade ?? 0.5));
  g.addColorStop(0, rgbStr(c0, alpha));
  g.addColorStop(Math.min(0.99, Math.max(0.05, 1 - fade)), rgbStr(c0, alpha * 0.55));
  g.addColorStop(1, rgbStr(c0, 0));
  ctx.save();
  ctx.fillStyle = g;
  polygonPath(ctx, hull);
  ctx.fill();
  // solid base shadow
  const solid = Math.max(0, Math.min(1.5, p.solidity ?? 1));
  ctx.fillStyle = rgbStr(c0, alpha * 0.5 * Math.min(1, solid) * (p.fill ?? 1));
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function drawLighting(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const ang = rad(spec.angle ?? 135);
  const cx = w / 2;
  const cy = h / 2;
  const diag = Math.hypot(w, h) / 2;
  const c = parseRgb(spec.color ?? '#ffffff');
  const ox = Math.cos(ang + Math.PI);
  const oy = Math.sin(ang + Math.PI);
  const g = ctx.createLinearGradient(cx + ox * diag, cy + oy * diag, cx - ox * diag, cy - oy * diag);
  g.addColorStop(0, rgbStr(c, alpha * 0.9));
  g.addColorStop(0.42, rgbStr(c, alpha * 0.28));
  g.addColorStop(0.62, rgbStr(c, 0));
  g.addColorStop(1, rgbStr(c, 0));
  ctx.save();
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  if (p.emboss || p.bevel) {
    const lines = 9;
    ctx.globalAlpha = alpha * 0.35;
    ctx.strokeStyle = rgba(spec.color ?? '#ffffff', 1);
    ctx.lineWidth = 1;
    const step = Math.hypot(w, h) / lines;
    const ux = Math.cos(ang + Math.PI / 2);
    const uy = Math.sin(ang + Math.PI / 2);
    for (let i = -lines; i <= lines; i++) {
      const mx = cx + ux * i * step;
      const my = cy + uy * i * step;
      ctx.beginPath();
      ctx.moveTo(mx - ox * diag, my - oy * diag);
      ctx.lineTo(mx + ox * diag, my + oy * diag);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawIridescence(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const cols = spec.colors && spec.colors.length >= 2 ? spec.colors : ['#ff3cac', '#784ba0', '#2b86c5', '#4ef0c8', '#ffe45e'];
  const scale = Math.max(0.1, spec.scale ?? 1);
  const ev = p.evolution ?? e.time * 0.3;
  const sat = Math.max(0, Math.min(1.5, p.saturation ?? 1));
  const seed = p.seed ?? 0;
  const resW = 96;
  const resH = Math.max(24, Math.round(96 * (h / w)));
  ctx.save();
  ctx.globalCompositeOperation = blendMode(spec.blend ?? 0);
  // Paint bands of thin-film hues
  const cv = document.createElement('canvas');
  cv.width = resW;
  cv.height = resH;
  const sctx = cv.getContext('2d');
  if (sctx) {
    const img = sctx.createImageData(resW, resH);
    const d = img.data;
    const parsed = cols.map((c) => parseRgb(c));
    let o = 0;
    for (let y = 0; y < resH; y++) {
      const v = y / resH;
      for (let x = 0; x < resW; x++) {
        const u = x / resW;
        const phase = (u * 1.3 + v * 2.1) * scale * 2.2 + Math.sin(v * 6 * scale + ev * 2) * 0.35 + Math.sin(u * 5 * scale - ev * 1.4 + seed) * 0.25 + ev;
        const f = ((phase % 1) + 1) % 1;
        const fi = f * parsed.length;
        const i0 = Math.floor(fi) % parsed.length;
        const i1 = (i0 + 1) % parsed.length;
        const c = mixRgb(parsed[i0], parsed[i1], fi - Math.floor(fi));
        const l = 0.5 + 0.5 * Math.sin(phase * Math.PI * 4);
        const wash = 1 - sat * 0.55;
        d[o++] = c[0] * (1 - wash) + 128 * wash;
        d[o++] = c[1] * (1 - wash) + 128 * wash;
        d[o++] = c[2] * (1 - wash) + 128 * wash;
        d[o++] = Math.round(255 * alpha * (0.45 + 0.55 * Math.abs(Math.sin(phase * 3.1 + l))));
      }
    }
    sctx.putImageData(img, 0, 0);
    ctx.drawImage(cv, 0, 0, w, h);
  }
  ctx.restore();
}

function edgeShade(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  color: string,
  inner: number,
  alpha: number,
  sides: [boolean, boolean, boolean, boolean],
): void {
  const g = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
    const gr = ctx.createLinearGradient(x0, y0, x1, y1);
    gr.addColorStop(0, rgba(color, alpha));
    gr.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = gr;
    ctx.fillRect(rx, ry, rw, rh);
  };
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  if (sides[0]) g(0, 0, 0, inner, 0, 0, w, inner);
  if (sides[1]) g(w, 0, w - inner, 0, w - inner, 0, inner, h);
  if (sides[2]) g(0, h, 0, h - inner, 0, h - inner, w, inner);
  if (sides[3]) g(0, 0, inner, 0, 0, 0, inner, h);
  ctx.restore();
}

function drawInnerGlow(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const blur = Math.max(2, p.blur ?? 30);
  const inner = Math.max(4, Math.min(Math.max(w, h) * 0.6, blur * 1.8));
  const intensity = Math.max(0, Math.min(3, p.intensity ?? 1));
  ctx.save();
  ctx.globalCompositeOperation = blendMode(p.blend ?? 0);
  edgeShade(ctx, w, h, spec.color ?? '#ffffff', inner, Math.min(1, alpha * 1.4 * Math.min(intensity, 1.5)), [true, true, true, true]);
  if (p.corners) {
    const r = inner * 1.4;
    const c = parseRgb(spec.color ?? '#ffffff');
    const corners: Array<[number, number]> = [
      [0, 0],
      [w, 0],
      [w, h],
      [0, h],
    ];
    for (const [cx, cy] of corners) {
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, rgbStr(c, alpha * 1.2));
      g.addColorStop(1, rgbStr(c, 0));
      ctx.fillStyle = g;
      ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    }
  }
  ctx.restore();
}

function drawVignette(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const c = spec.color ?? '#000000';
  const extent = Math.max(0.2, p.extent ?? 0.95);
  const feather = Math.max(0.02, Math.min(0.98, p.feather ?? 0.5));
  const rounding = Math.max(0, p.rounding ?? 1.5);
  const cx = (spec.x ?? p.cx ?? 0.5) * w;
  const cy = (spec.y ?? p.cy ?? 0.5) * h;
  const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
  const r = maxR * extent;
  const inner = r * (1 - feather);
  ctx.save();
  let g: CanvasGradient;
  if (rounding >= 3.5) {
    // boxy vignette: use elongated radial in transformed space
    ctx.translate(cx, cy);
    ctx.scale(w / (2 * r), h / (2 * r));
    ctx.translate(-cx, -cy);
    g = ctx.createRadialGradient(cx, cy, inner * 0.5, cx, cy, r);
  } else {
    g = ctx.createRadialGradient(cx, cy, inner, cx, cy, r);
  }
  g.addColorStop(0, rgba(c, 0));
  g.addColorStop(0.55, rgba(c, alpha * 0.55));
  g.addColorStop(1, rgba(c, alpha));
  ctx.fillStyle = g;
  ctx.fillRect(-w, -h, w * 3, h * 3);
  ctx.restore();
}

function drawFeather(e: OverlayEnv, four: boolean): void {
  const { ctx, w, h, alpha, p } = e;
  const size = Math.max(4, Math.min(Math.min(w, h) * 0.45, p.size || p.blur || 28));
  if (four) {
    const s = Math.max(2, size * 0.6);
    edgeShade(ctx, w, h, '#000000', s, alpha, [true, true, true, true]);
  } else {
    edgeShade(ctx, w, h, '#000000', size, alpha * 0.9, [true, true, true, true]);
  }
}

function drawBackdrop(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const feather = Math.max(0, Math.min(1, p.feather ?? 0.05));
  // frosted glass wash
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, `rgba(255,255,255,${(alpha * 0.35).toFixed(3)})`);
  g.addColorStop(0.5, `rgba(220,235,255,${(alpha * 0.14).toFixed(3)})`);
  g.addColorStop(1, `rgba(255,255,255,${(alpha * 0.3).toFixed(3)})`);
  ctx.save();
  roundRectPath(ctx, 0, 0, w, h, Math.max(0, Math.min(w, h) * 0.08));
  ctx.fillStyle = g;
  ctx.fill();
  // scan texture from backdrop effect
  const scan = p.scanStrength ?? 0;
  if (scan > 0.01) {
    const lines = Math.max(8, Math.min(160, Math.round(p.scanCount ?? 60)));
    ctx.strokeStyle = rgba('#ffffff', alpha * 0.18 * Math.min(1, scan));
    ctx.lineWidth = 1;
    for (let i = 0; i < lines; i++) {
      const y = (i / lines) * h + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }
  const edge = Math.max(1, Math.min(w, h) * feather);
  if (edge > 0.5) {
    ctx.globalCompositeOperation = 'destination-out';
    const eg = (x0: number, y0: number, x1: number, y1: number, rx: number, ry: number, rw: number, rh: number) => {
      const gr = ctx.createLinearGradient(x0, y0, x1, y1);
      gr.addColorStop(0, 'rgba(0,0,0,0.85)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr;
      ctx.fillRect(rx, ry, rw, rh);
    };
    eg(0, 0, 0, edge, 0, 0, w, edge);
    eg(0, h, 0, h - edge, 0, h - edge, w, edge);
    eg(0, 0, edge, 0, 0, 0, edge, h);
    eg(w, 0, w - edge, 0, w - edge, 0, edge, h);
  }
  ctx.restore();
}

function drawPolar(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const cx = w / 2;
  const cy = h / 2;
  const R = Math.min(w, h) * 0.42;
  const amt = p.amount ?? p.reach ?? 200;
  ctx.save();
  ctx.strokeStyle = rgba(spec.color ?? '#7fd4ff', alpha);
  ctx.lineWidth = 1.2;
  const lw = ctx.lineWidth;
  ctx.lineWidth = lw + 2;
  ctx.strokeStyle = rgba(spec.color ?? '#7fd4ff', alpha * 0.35);
  const rings = 7;
  for (let i = 1; i <= rings; i++) {
    const r = (i / rings) * R;
    circlePath(ctx, cx, cy, r);
    ctx.stroke();
  }
  ctx.strokeStyle = rgba(spec.color ?? '#7fd4ff', alpha * 0.85);
  ctx.lineWidth = 1.2;
  const spokes = 12;
  const dir = (p.direction ?? 0) * 0.35 + (p.displacement ?? 0) * 0.2;
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * TWO_PI + dir;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * R * 0.12, cy + Math.sin(a) * R * 0.12);
    ctx.lineTo(cx + Math.cos(a + amt * 0.002) * R, cy + Math.sin(a + amt * 0.002) * R);
    ctx.stroke();
  }
  // latitude arcs for sphere mode
  if (p.sphere || p.projection !== undefined) {
    for (let i = -2; i <= 2; i++) {
      const yy = i / 3;
      const rr = R * Math.cos(yy * 1.1);
      const y = cy + R * Math.sin(yy * 1.1);
      ctx.beginPath();
      ctx.ellipse(cx, y, rr, rr * 0.28, 0, 0, TWO_PI);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawColorOverlay(e: OverlayEnv): boolean {
  switch (e.spec.kind) {
    case 'fill':
      drawFill(e);
      return true;
    case 'gradient':
      drawGradient(e);
      return true;
    case 'fourcolor':
      drawFourColor(e);
      return true;
    case 'longshadow':
      drawLongShadow(e);
      return true;
    case 'lighting':
      drawLighting(e);
      return true;
    case 'iridescence':
      drawIridescence(e);
      return true;
    case 'innerglow':
      drawInnerGlow(e);
      return true;
    case 'vignette':
      drawVignette(e);
      return true;
    case 'feather':
      drawFeather(e, false);
      return true;
    case 'feather4':
      drawFeather(e, true);
      return true;
    case 'backdrop':
      drawBackdrop(e);
      return true;
    case 'wipe':
      return true;
    case 'polar':
      drawPolar(e);
      return true;
    default:
      return false;
  }
}
