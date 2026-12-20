import type { EffectOverlayKind } from './effectState';
import {
  blendMode,
  clampN,
  fbm,
  mixRgb,
  paintField,
  parseRgb,
  rad,
  rgba,
  rgbStr,
  seededRandom,
  smoothstep,
  TWO_PI,
  type OverlayEnv,
} from './fxUtils';
import { hash1 } from './fxUtils';

/** Outlines, glows, lightning and other stroke-based overlays. */
export const STROKE_OVERLAY_KINDS: EffectOverlayKind[] = [
  'outline',
  'glow',
  'edgeglow',
  'glowscan',
  'lightsweep',
  'contour',
  'contourstrips',
  'ribbon',
  'lightning',
  'energybeam',
];

function frameRect(ctx: CanvasRenderingContext2D, w: number, h: number, inset: number, r: number): void {
  const x = inset;
  const y = inset;
  const ww = Math.max(1, w - inset * 2);
  const hh = Math.max(1, h - inset * 2);
  const rr = clampN(r, 0, Math.min(ww, hh) / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + ww - rr, y);
  ctx.quadraticCurveTo(x + ww, y, x + ww, y + rr);
  ctx.lineTo(x + ww, y + hh - rr);
  ctx.quadraticCurveTo(x + ww, y + hh, x + ww - rr, y + hh);
  ctx.lineTo(x + rr, y + hh);
  ctx.quadraticCurveTo(x, y + hh, x, y + hh - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

function drawOutline(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#000000';
  const radius = Math.max(1, p.radius ?? 3);
  const style = spec.style ?? 0;
  const edge = Boolean(p.edge);
  const lw = edge ? clampN(radius * 0.55, 1, 6) : clampN(radius, 1.2, 14);
  const inset = Math.max(lw / 2 + 1, (p.own ?? 0) > 0 ? Math.min(w, h) * 0.06 : 0);
  const r = clampN(radius * 1.6, 2, 24);
  ctx.save();
  ctx.strokeStyle = rgba(color, alpha);
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  if (style === 2) {
    // left + right side lines only
    ctx.beginPath();
    ctx.moveTo(inset + lw / 2, inset);
    ctx.lineTo(inset + lw / 2, h - inset);
    ctx.moveTo(w - inset - lw / 2, inset);
    ctx.lineTo(w - inset - lw / 2, h - inset);
    ctx.stroke();
  } else {
    frameRect(ctx, w, h, inset + lw / 2, r);
    ctx.stroke();
  }
  if (edge) {
    // inner secondary frame to suggest detected edges
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = Math.max(1, lw * 0.5);
    ctx.setLineDash([Math.max(4, p.spacing || 1) * 6, Math.max(3, p.spacing || 1) * 4]);
    frameRect(ctx, w, h, inset + lw * 2.2, r);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawGlow(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#ffffaa';
  const radius = Math.max(4, p.radius ?? 100);
  const hardness = clampN(p.hardness ?? 0.5, 0, 1);
  const spread = p.spread ?? 0;
  const blur = clampN(radius * (0.12 + hardness * 0.18), 2, 46);
  const lw = clampN(1.5 + spread * 3 + (1 - hardness) * 3, 1.2, 9);
  ctx.save();
  ctx.globalCompositeOperation = blendMode(p.blendMode ?? 2);
  ctx.strokeStyle = rgba(color, Math.min(1, alpha * 1.5));
  ctx.lineWidth = lw;
  ctx.shadowColor = rgba(color, alpha);
  ctx.shadowBlur = blur;
  frameRect(ctx, w, h, lw + 2, Math.max(2, lw * 2.2));
  ctx.stroke();
  if (spread === 1) {
    ctx.shadowBlur = blur * 0.5;
    frameRect(ctx, w, h, lw + 2 + spread * 4, Math.max(2, lw * 2.2));
    ctx.stroke();
  }
  ctx.restore();
}

function drawEdgeGlow(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#ff3cf0';
  const blur = clampN(p.blur ?? 12, 0, 50);
  const strength = clampN(p.strength ?? 0.1, 0, 1.5);
  const spread = Math.max(0, p.spread ?? 1.5);
  const lw = clampN(1.4 + strength * 3 + spread * 0.5, 1.2, 10);
  const style = spec.style ?? 1;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.shadowColor = rgba(color, Math.min(1, alpha * 1.2));
  ctx.shadowBlur = blur;
  ctx.strokeStyle = rgba(color, Math.min(1, alpha * 1.35));
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  frameRect(ctx, w, h, lw + 2 + spread, 3 + spread);
  ctx.stroke();
  // bright core line
  ctx.shadowBlur = blur * 0.4;
  ctx.strokeStyle = rgba('#ffffff', alpha * 0.45);
  ctx.lineWidth = Math.max(1, lw * 0.4);
  frameRect(ctx, w, h, lw + 2 + spread, 3 + spread);
  ctx.stroke();
  if (style === 2 || p.hardEdges > 0) {
    ctx.strokeStyle = rgba(color, alpha * 0.9);
    ctx.lineWidth = Math.max(1, lw * 0.6);
    ctx.shadowBlur = 0;
    frameRect(ctx, w, h, lw * 2 + 4, 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawGlowScan(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#7fd4ff';
  const style = spec.style ?? 1;
  const pos = clampN(spec.y ?? p.position ?? 0.5, -0.2, 1.2);
  ctx.save();
  ctx.globalCompositeOperation = blendMode(p.blend ?? 0);
  if (style === 0) {
    const band = Math.max(6, (p.width ?? 0.2) * h);
    const soft = clampN(0.35 + (p.softness ?? 0.1) * 2.2, 0.1, 1);
    const cy = pos * h;
    const g = ctx.createLinearGradient(0, cy - band, 0, cy + band);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(Math.max(0, 0.5 - soft * 0.45), rgba(color, alpha * 0.55));
    g.addColorStop(0.5, rgba(color, Math.min(1, alpha * 1.25)));
    g.addColorStop(Math.min(1, 0.5 + soft * 0.45), rgba(color, alpha * 0.55));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, cy - band, w, band * 2);
    ctx.fillStyle = rgba('#ffffff', alpha * 0.55);
    ctx.fillRect(0, cy - 1, w, 2);
  } else {
    const cx = w / 2;
    const cy = h / 2;
    const maxR = Math.hypot(w, h) * 0.62;
    const r = Math.max(6, pos * maxR);
    const ringW = Math.max(4, (p.radius ?? 0.1) * maxR * 2.2);
    const g = ctx.createRadialGradient(cx, cy, Math.max(0, r - ringW), cx, cy, r + ringW);
    g.addColorStop(0, rgba(color, 0));
    g.addColorStop(0.5, rgba(color, alpha));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r + ringW, 0, TWO_PI);
    ctx.arc(cx, cy, Math.max(0, r - ringW), 0, TWO_PI, true);
    ctx.fill('evenodd');
    ctx.strokeStyle = rgba('#ffffff', alpha * 0.5);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TWO_PI);
    ctx.stroke();
    if (p.show) {
      ctx.strokeStyle = rgba(color, alpha * 0.7);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, Math.max(4, (p.threshold ?? 0.5) * maxR), 0, TWO_PI);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawLightSweep(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#ffffff';
  const ang = rad(spec.angle ?? 30);
  const widthFrac = clampN(p.width ?? 0.25, 0.03, 1.2);
  const soft = clampN(p.softness ?? 0.4, 0.02, 1);
  const pos = p.position ?? 0.5;
  const diag = Math.hypot(w, h);
  const band = diag * widthFrac;
  const shift = (pos * 1.6 - 0.3) * diag;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(ang);
  ctx.globalCompositeOperation = 'lighter';
  const half = diag;
  const g = ctx.createLinearGradient(shift - band, 0, shift + band, 0);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(Math.max(0.01, 0.5 - soft * 0.48), rgba(color, alpha * 0.65));
  g.addColorStop(0.5, rgba(color, alpha));
  g.addColorStop(Math.min(0.99, 0.5 + soft * 0.48), rgba(color, alpha * 0.65));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-half, -half * 1.4, half * 2, half * 2.8);
  ctx.restore();
}

function drawContour(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const c1 = parseRgb(spec.color ?? '#ffffff');
  const c2 = spec.color2 ? parseRgb(spec.color2) : c1;
  const grad = Boolean(p.gradient);
  const fade = Boolean(p.fade);
  const blur = Math.max(0.1, p.blur ?? 20);
  const width = Math.max(0.2, p.width ?? 3);
  const fill = p.fill ?? 1;
  const count = Math.max(1, Math.min(8, p.count ?? 1));
  const phase = p.phase ?? 0;
  const spread = p.spread ?? 0;
  const offset = p.offset ?? 0;
  const resW = 110;
  const resH = Math.max(24, Math.round(110 * (h / Math.max(1, w))));
  const lineW = clampN((width / 24) * (1 + blur / 60), 0.035, 0.22);
  const levels = 5 + count * 2;
  const freq = 3.2 * (1 + spread * 0.25);
  paintField(ctx, w, h, resW, resH, true, (u, v) => {
    const n = fbm(u * freq + offset * 3.1, v * freq * (h / Math.max(1, w)) + offset * 1.7, 3 + Math.floor(offset * 10), 4);
    const wave = n + 0.08 * Math.sin(u * 9 + phase * TWO_PI) + 0.05 * Math.cos(v * 11 - phase * 4);
    const vv = ((wave + phase * 0.15) % 1 + 1) % 1;
    const f = vv * levels;
    const frac = f - Math.floor(f);
    const dEdge = Math.min(frac, 1 - frac);
    const line = 1 - smoothstep(0, lineW, dEdge);
    const bandTint = fill > 0 ? 0.16 + 0.2 * Math.sin(Math.floor(f) * 1.7) : 0;
    const aBase = Math.max(line, bandTint * Math.min(1.2, fill));
    const col = grad ? mixRgb(c1, c2, vv) : c1;
    const af = alpha * aBase * (fade ? 0.25 + 0.75 * n : 1);
    return [col[0], col[1], col[2], af];
  });
}

function drawContourStrips(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const c1 = spec.color ?? '#ff9933';
  const c2 = spec.color2 ?? '#aa3399';
  const c3 = spec.color3 ?? '#223355';
  const count = Math.max(2, Math.min(30, Math.round(p.count ?? 10)));
  const height = Math.max(0.25, p.height ?? 1);
  const thickness = Math.max(0.5, (p.thickness ?? 0.005) * 220);
  const phase = p.phase ?? 0;
  const invert = Boolean(p.invert);
  const lightAngle = rad(p.lightAngle ?? 0);
  const blend = blendMode(spec.blend ?? 0);
  const rotation = rad(spec.angle ?? 0);
  const diag = Math.hypot(w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(rotation);
  ctx.globalCompositeOperation = blend;
  const spanW = diag * 1.2;
  const spanH = diag * 1.2;
  const bandH = (spanH / count) * height;
  for (let i = count - 1; i >= 0; i--) {
    const base = -spanH / 2 + ((i + 0.5) / count) * spanH;
    const pts: Array<[number, number]> = [];
    const steps = 28;
    for (let s = 0; s <= steps; s++) {
      const u = s / steps;
      const x = -spanW / 2 + u * spanW;
      const wave =
        Math.sin(u * TWO_PI * (1.2 + count * 0.06) + phase * TWO_PI + i * 0.7) * bandH * 0.28 +
        Math.sin(u * TWO_PI * 2.6 - phase * 2 + i * 1.9) * bandH * 0.1;
      const y = base + (invert ? -wave : wave);
      pts.push([x, y]);
    }
    const grad = ctx.createLinearGradient(-spanW / 2, 0, spanW / 2, 0);
    const shade = 0.55 + 0.45 * Math.cos(lightAngle + i * 0.4);
    grad.addColorStop(0, rgbStr(mixRgb(parseRgb(c1), parseRgb(c2), (i / Math.max(1, count - 1)) * 0.5), alpha));
    grad.addColorStop(0.5, rgbStr(mixRgb(parseRgb(c1), parseRgb(c2), 0.5 + (i / Math.max(1, count - 1)) * 0.5), alpha));
    grad.addColorStop(1, rgba(c1, alpha));
    ctx.beginPath();
    pts.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    for (let k = pts.length - 1; k >= 0; k--) ctx.lineTo(pts[k][0], pts[k][1] + bandH * height * 0.78);
    ctx.closePath();
    ctx.globalAlpha = 0.78 * shade;
    ctx.fillStyle = grad;
    ctx.fill();
    // edge stroke
    ctx.globalAlpha = 1;
    ctx.strokeStyle = rgba(c3, alpha);
    ctx.lineWidth = thickness;
    ctx.beginPath();
    pts.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.stroke();
    // highlight line
    ctx.strokeStyle = rgba(c1, alpha * 0.55 * shade);
    ctx.lineWidth = Math.max(1, thickness * 0.6);
    ctx.beginPath();
    pts.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x, y + bandH * height * 0.78) : ctx.lineTo(x, y + bandH * height * 0.78)));
    ctx.stroke();
  }
  ctx.restore();
}

function drawRibbon(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const c1 = spec.color ?? '#2d1ef6';
  const c2 = spec.color2 ?? '#88ccff';
  const amp = clampN(p.amplitude ?? 0.15, 0, 1);
  const waves = Math.max(0.2, p.waves ?? 3);
  const width = clampN(p.width ?? 0.2, 0.02, 1.5);
  const phase = p.phase ?? 0;
  const shift = p.shift ?? 0;
  const punch = Boolean(p.punch);
  const soften = Math.max(0, p.soften ?? 0.01);
  const tintAmt = clampN(p.tintAmount ?? 0, 0, 1);
  const ang = rad(spec.angle ?? 0);
  const diag = Math.hypot(w, h) * 1.1;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(ang);
  const steps = 64;
  const top: Array<[number, number]> = [];
  const bottom: Array<[number, number]> = [];
  const half = diag / 2;
  const ribbonW = Math.max(4, width * Math.min(w, h) * 0.9);
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = -half + u * diag;
    const gentle = Math.sin(u * TWO_PI * 2 + phase * 0.6) * half * 0.06 * amp;
    const yc = shift * h + Math.sin(u * TWO_PI * waves + phase) * half * amp * 0.42 + gentle;
    const slope =
      (Math.cos(u * TWO_PI * waves + phase) * half * amp * 0.42 * (TWO_PI * waves)) / diag +
      (Math.cos(u * TWO_PI * 2 + phase * 0.6) * half * 0.06 * amp * TWO_PI * 2) / diag;
    const thick = (ribbonW / 2) * (punch ? 0.55 + 0.45 * Math.abs(Math.cos(u * Math.PI * waves + phase)) : 1);
    const nx = -slope;
    const ny = 1;
    const nl = Math.hypot(nx, ny) || 1;
    top.push([x + (nx / nl) * thick, yc + (ny / nl) * thick]);
    bottom.push([x - (nx / nl) * thick, yc - (ny / nl) * thick]);
  }
  const g = ctx.createLinearGradient(-half, 0, half, 0);
  g.addColorStop(0, rgba(c1, alpha));
  g.addColorStop(0.5, rgba(c2, alpha * (0.75 + tintAmt * 0.25)));
  g.addColorStop(1, rgba(c1, alpha * 0.9));
  ctx.shadowColor = rgba(c2, alpha * (0.4 + soften * 12));
  ctx.shadowBlur = Math.min(30, 4 + soften * 400);
  ctx.beginPath();
  top.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  for (let i = bottom.length - 1; i >= 0; i--) ctx.lineTo(bottom[i][0], bottom[i][1]);
  ctx.closePath();
  ctx.fillStyle = g;
  ctx.fill();
  // centre sheen
  ctx.shadowBlur = 0;
  ctx.strokeStyle = rgba('#ffffff', alpha * 0.35);
  ctx.lineWidth = Math.max(1, ribbonW * 0.08);
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const tx = (top[i][0] + bottom[i][0]) / 2;
    const ty = (top[i][1] + bottom[i][1]) / 2;
    if (i === 0) ctx.moveTo(tx, ty);
    else ctx.lineTo(tx, ty);
  }
  ctx.stroke();
  ctx.restore();
}

function boltPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  segs: number,
  jag: number,
  seed: number,
): Array<[number, number]> {
  const rng = seededRandom(seed);
  const pts: Array<[number, number]> = [];
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const n = Math.max(4, Math.round(segs));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const env = Math.sin(t * Math.PI);
    const off = i === 0 || i === n ? 0 : (rng() * 2 - 1) * jag * len * 0.32 * (0.4 + env);
    pts.push([x1 + dx * t + px * off, y1 + dy * t + py * off]);
  }
  return pts;
}

function strokePolyline(ctx: CanvasRenderingContext2D, pts: Array<[number, number]>): void {
  ctx.beginPath();
  pts.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.stroke();
}

function drawLightning(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#ffffff';
  const glowColor = spec.color2 ?? '#3c8cff';
  const blur = clampN(p.blur ?? 24, 0, 50);
  const width = clampN((p.thickness ?? p.width ?? 1) * 1.6, 0.6, 8);
  const glowAmt = clampN(p.glow ?? 0.5, 0, 1);
  const ev = p.evolution ?? 0;
  const seedBase = p.seed ?? 0;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const drawGlowBolt = (pts: Array<[number, number]>, strength: number): void => {
    ctx.globalCompositeOperation = 'lighter';
    ctx.shadowColor = rgba(glowColor, Math.min(1, alpha * (0.7 + glowAmt * 0.5)));
    ctx.shadowBlur = blur * (0.6 + glowAmt * 0.6);
    ctx.strokeStyle = rgba(glowColor, Math.min(1, alpha * 0.75 * strength));
    ctx.lineWidth = width * (2.4 + glowAmt * 2.2);
    strokePolyline(ctx, pts);
    ctx.shadowBlur = blur * 0.35;
    ctx.strokeStyle = rgba(color, Math.min(1, alpha * 1.1 * strength));
    ctx.lineWidth = width;
    strokePolyline(ctx, pts);
    ctx.shadowBlur = 0;
    ctx.strokeStyle = rgba('#ffffff', Math.min(1, alpha * 0.85 * strength));
    ctx.lineWidth = Math.max(0.6, width * 0.36);
    strokePolyline(ctx, pts);
  };
  if (spec.from && spec.to) {
    const segs = 10 + Math.round((p.detail ?? 2) * 5);
    const pts = boltPoints(spec.from[0], spec.from[1], spec.to[0], spec.to[1], segs, clampN(p.jag ?? 0.15, 0.02, 0.6), seedBase + Math.floor(ev * 7));
    drawGlowBolt(pts, 1);
    // branch
    const mid = pts[Math.floor(pts.length * 0.55)];
    const bp = boltPoints(mid[0], mid[1], mid[0] + (spec.to[0] - spec.from[0]) * 0.3 + 24, mid[1] + Math.abs(spec.to[1] - spec.from[1]) * 0.35, 6, 0.2, seedBase + 5 + Math.floor(ev * 5));
    drawGlowBolt(bp, 0.6);
  } else {
    // electric edge bolts around the layer perimeter
    const frame = Math.max(8, Math.min(28, Math.min(w, h) * 0.12));
    const x0 = frame;
    const y0 = frame;
    const x1 = w - frame;
    const y1 = h - frame;
    const corners: Array<[number, number]> = [
      [x0, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ];
    const passes = 2;
    for (let pass = 0; pass < passes; pass++) {
      const rng = seededRandom(seedBase * 13 + pass * 7 + Math.floor(ev * 0.5));
      const pts: Array<[number, number]> = [];
      for (let s = 0; s < 4; s++) {
        const a = corners[s];
        const b = corners[(s + 1) % 4];
        const segs = 14;
        const nx = -(b[1] - a[1]);
        const ny = b[0] - a[0];
        const nl = Math.hypot(nx, ny) || 1;
        for (let i = 0; i < segs; i++) {
          const t = i / segs;
          const jitter = i === 0 ? 0 : (rng() * 2 - 1) * (4 + (p.strength ?? 0.3) * 14);
          pts.push([a[0] + (b[0] - a[0]) * t + (nx / nl) * jitter, a[1] + (b[1] - a[1]) * t + (ny / nl) * jitter]);
        }
      }
      pts.push([pts[0][0], pts[0][1]]);
      drawGlowBolt(pts, pass === 0 ? 1 : 0.55);
    }
    const contours = p.contours ? p.count || 20 : 0;
    if (contours > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = rgba(glowColor, alpha * 0.35);
      ctx.lineWidth = 1;
      const lines = Math.min(40, Math.round(contours));
      for (let i = 0; i < lines; i++) {
        const yy = ((i + 0.5) / lines) * h;
        const pts: Array<[number, number]> = [];
        for (let s = 0; s <= 20; s++) {
          const u = s / 20;
          pts.push([u * w, yy + Math.sin(u * 14 + i * 1.3 + ev) * 4 + Math.sin(u * 31 + i) * 2]);
        }
        strokePolyline(ctx, pts);
      }
    }
  }
  ctx.restore();
}

function drawEnergyBeam(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#4da6ff';
  const haloCol = spec.color2 ?? '#2b5cff';
  const from = spec.from ?? [-w * 0.3, h * 0.2];
  const to = spec.to ?? [w * 0.3, -h * 0.2];
  const width = clampN(p.width ?? 6, 0.8, 40);
  const glow = clampN(p.glow ?? 1.2, 0, 4);
  const halo = clampN(p.halo ?? 0.5, 0, 2);
  const haloW = Math.max(2, p.haloWidth ?? 40);
  const progress = clampN(p.progress ?? 1, 0.02, 1);
  const wiggle = p.wiggle ?? 0.3;
  const freq = p.frequency ?? 6;
  const ev = p.evolution ?? 0;
  const dim = clampN(p.dim ?? 0.4, 0, 1);
  const cx = w / 2;
  const cy = h / 2;
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const pts: Array<[number, number]> = [];
  const steps = Math.max(16, Math.round(len / 14));
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * progress;
    const wob =
      Math.sin(t * freq * TWO_PI + ev * 3) * wiggle * 26 * Math.sin(t * Math.PI) +
      Math.sin(t * freq * 2.3 * TWO_PI - ev * 5) * wiggle * 9 * Math.sin(t * Math.PI);
    pts.push([cx + from[0] + dx * t + px * wob, cy + from[1] + dy * t + py * wob]);
  }
  ctx.save();
  ctx.globalCompositeOperation = blendMode(spec.blend ?? 0) === 'source-over' ? 'lighter' : blendMode(spec.blend ?? 0);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // outer halo
  if (halo > 0.01) {
    ctx.shadowColor = rgba(haloCol, alpha * halo);
    ctx.shadowBlur = haloW * 0.9;
    ctx.strokeStyle = rgba(haloCol, alpha * halo * (1 - dim * 0.5) * 0.55);
    ctx.lineWidth = width + haloW * 0.55;
    strokePolyline(ctx, pts);
  }
  // glow
  ctx.shadowColor = rgba(haloCol, alpha);
  ctx.shadowBlur = 10 + glow * 12 + width * 2;
  ctx.strokeStyle = rgba(haloCol, Math.min(1, alpha * 0.85));
  ctx.lineWidth = width * 1.8;
  strokePolyline(ctx, pts);
  // core
  ctx.shadowBlur = 6 + glow * 4;
  ctx.strokeStyle = rgba(color, Math.min(1, alpha * 1.1));
  ctx.lineWidth = width;
  strokePolyline(ctx, pts);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = rgba('#ffffff', Math.min(1, alpha * 0.9));
  ctx.lineWidth = Math.max(0.8, width * 0.38);
  strokePolyline(ctx, pts);
  ctx.restore();
}

export function drawStrokeOverlay(e: OverlayEnv): boolean {
  switch (e.spec.kind) {
    case 'outline':
      drawOutline(e);
      return true;
    case 'glow':
      drawGlow(e);
      return true;
    case 'edgeglow':
      drawEdgeGlow(e);
      return true;
    case 'glowscan':
      drawGlowScan(e);
      return true;
    case 'lightsweep':
      drawLightSweep(e);
      return true;
    case 'contour':
      drawContour(e);
      return true;
    case 'contourstrips':
      drawContourStrips(e);
      return true;
    case 'ribbon':
      drawRibbon(e);
      return true;
    case 'lightning':
      drawLightning(e);
      return true;
    case 'energybeam':
      drawEnergyBeam(e);
      return true;
    default:
      return false;
  }
}
