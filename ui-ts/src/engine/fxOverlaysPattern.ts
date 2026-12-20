import type { EffectOverlayKind } from './effectState';
import {
  blendMode,
  clampN,
  fbm,
  getScratch,
  hash1,
  hash2,
  mixRgb,
  paintField,
  parseRgb,
  polygonPath,
  rad,
  rgba,
  rgbStr,
  seededRandom,
  smoothstep,
  starPath,
  TWO_PI,
  valueNoise,
  type OverlayEnv,
} from './fxUtils';

/** Dot / line / pixel pattern overlays. */
export const PATTERN_OVERLAY_KINDS: EffectOverlayKind[] = [
  'halftone',
  'ascii',
  'pixeltiles',
  'dither',
  'dots',
  'voronoi',
  'hexgrid',
  'grid',
  'checker',
  'stripes',
  'scanlines',
  'noise',
  'blocknoise',
  'mosaic',
  'tiles',
];

function paletteOf(spec: { colors?: string[]; color?: string; color2?: string }): string[] {
  if (spec.colors && spec.colors.length >= 2) return spec.colors;
  return [spec.color ?? '#ffffff', spec.color2 ?? '#000000'];
}

function drawHalftone(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const inks = paletteOf(spec);
  const c1 = spec.color ?? '#000000';
  const c2 = spec.color2 ?? '#ffffff';
  const cell = Math.max(4, Math.min(40, p.cell ?? 10));
  const ang = rad(spec.angle ?? 45);
  const phase = p.phase ?? 0;
  const strength = clampN(p.strength ?? 0.5, 0, 1.5);
  const style = spec.style ?? 0;
  const amount = clampN((p.amount ?? 100) / 100, 0, 1.5);
  const cmyk = Boolean(p.cmyk);
  const lineMode = Boolean(p.line);
  const colored = p.colored !== 0;
  ctx.save();
  if (!cmyk && style === 0 && p.colored === undefined && !spec.colors) {
    // legacy mono halftone: ink dots on paper
    ctx.globalAlpha = 1;
    ctx.fillStyle = rgba(c2, alpha * 0.85);
    ctx.fillRect(0, 0, w, h);
  } else if (style === 0 && !spec.colors && !cmyk && colored) {
    ctx.fillStyle = rgba(c2, alpha * 0.75);
    ctx.fillRect(0, 0, w, h);
  }
  const diag = Math.hypot(w, h);
  ctx.translate(w / 2, h / 2);
  ctx.rotate(ang);
  const half = diag / 2 + cell;
  if (lineMode) {
    // line-based halftone (engraving style)
    ctx.strokeStyle = rgba(c1, alpha * Math.min(1, 0.5 + strength * 0.6));
    const lines = Math.max(8, Math.round((diag * 1.2) / (cell * 0.7)));
    for (let i = 0; i < lines; i++) {
      const y = -half + (i / lines) * half * 2;
      ctx.lineWidth = Math.max(0.6, cell * 0.42 * (0.4 + 0.6 * Math.abs(Math.sin(i * 0.45 + phase * TWO_PI))) * amount);
      ctx.beginPath();
      ctx.moveTo(-half, y);
      ctx.lineTo(half, y);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  const cols = Math.ceil((half * 2) / cell);
  const rng = seededRandom((p.seed ?? 0) + 3);
  const channels = cmyk ? [spec.colors?.[0] ?? '#00ffff', spec.colors?.[1] ?? '#ff00ff', spec.colors?.[2] ?? '#ffff00', spec.colors?.[3] ?? '#111111'] : null;
  const angleOffsets = cmyk ? [0, Math.PI / 6, Math.PI / 3, Math.PI / 12] : [0];
  const passes = cmyk ? 4 : 1;
  for (let pass = 0; pass < passes; pass++) {
    ctx.save();
    ctx.rotate(angleOffsets[pass]);
    const rngP = seededRandom((p.seed ?? 0) + pass * 17 + 3);
    const chColor = channels ? channels[pass] : c1;
    for (let gy = 0; gy < cols; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const x = -half + gx * cell + (gy % 2 ? cell / 2 : 0);
        const y = -half + gy * cell;
        const u = (x + w / 2) / w;
        const v = (y + h / 2) / h;
        const pattern =
          0.5 +
          0.28 * Math.sin(u * 5.2 + phase * TWO_PI + pass * 1.3) +
          0.16 * Math.cos(v * 6.4 - phase * 5.1) +
          0.1 * Math.sin((u + v) * 12 + pass);
        const d = clampN(pattern + (rngP() - 0.5) * 0.08, 0, 1);
        const f = clampN(d * strength * (cmyk ? 1.15 : 1.3), 0, 1);
        const r = cell * 0.5 * Math.sqrt(f) * Math.min(1.15, amount);
        if (r < 0.35) continue;
        if (cmyk) {
          ctx.fillStyle = rgba(chColor, alpha * 0.8);
          ctx.beginPath();
          ctx.arc(x, y, r, 0, TWO_PI);
          ctx.fill();
        } else if (spec.colors && style !== 0) {
          const idx = Math.floor(d * mounts(spec.colors.length));
          ctx.fillStyle = rgba(spec.colors[idx], alpha * 0.85 * Math.min(1.2, 0.5 + strength));
          ctx.beginPath();
          ctx.arc(x, y, r, 0, TWO_PI);
          ctx.fill();
        } else {
          const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
          const ink = colored && chColor.startsWith('#') ? chColor : c1;
          g.addColorStop(0, rgba(ink, alpha * Math.min(1, 0.55 + strength * 0.6)));
          g.addColorStop(1, rgba(ink, alpha * 0.15));
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(x, y, r, 0, TWO_PI);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  void rng;
  ctx.restore();
}

function mounts(n: number): number {
  return Math.max(2, n - 0.001);
}

function drawAscii(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const cell = Math.max(7, Math.min(28, p.cell ?? 12));
  const chars = (spec.text && spec.text.length > 1 ? spec.text : ' .:-=+*#%@').split('');
  const fg = spec.color ?? '#ffffff';
  const bg = spec.color2 ?? '#000000';
  const bgMode = p.bg ?? 1;
  const colorMode = p.colorMode ?? 0;
  const invert = Boolean(p.invert);
  const phase = p.phase ?? 0;
  ctx.save();
  if (bgMode === 1) {
    ctx.fillStyle = rgba(bg, alpha);
    ctx.fillRect(0, 0, w, h);
  }
  ctx.font = `bold ${Math.round(cell * 0.95)}px ui-monospace, SFMono-Regular, Menlo, monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const parsedFg = parseRgb(fg);
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const u = gx / cols;
      const v = gy / rows;
      const n =
        0.5 +
        0.32 * Math.sin(u * 7.5 + v * 3.1 + e.time * 0.6 + phase) * Math.cos(v * 8.2 - u * 2.4) +
        0.2 * valueNoise(u * 9, v * 9, Math.floor(e.time * 1.5));
      let idx = Math.floor(clampN(n, 0.02, 0.98) * chars.length);
      if (invert) idx = chars.length - 1 - idx;
      const ch = chars[idx] ?? ' ';
      if (ch === ' ') continue;
      const x = gx * cell + cell / 2;
      const y = gy * cell + cell / 2;
      if (colorMode === 1) {
        const mix = mixRgb(parsedFg, parseRgb(spec.color2 ?? '#ff9a3c'), n);
        ctx.fillStyle = rgbStr(mix, alpha * 0.92);
      } else if (colorMode === 2) {
        ctx.fillStyle = rgba(`hsl(${Math.round(u * 300)}, 85%, 62%)`, alpha * 0.92);
      } else {
        ctx.fillStyle = rgba(fg, alpha * 0.92);
      }
      ctx.fillText(ch, x, y);
    }
  }
  ctx.restore();
}

function drawPixelTiles(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const pal = paletteOf(spec);
  const tile = Math.max(3, Math.min(32, p.tile ?? 8));
  const levels = Math.max(2, Math.round(p.levels ?? 8));
  const pattern = p.pattern ?? 0;
  const detail = p.detail ?? 8;
  const seed = p.seed ?? 1;
  const chaos = p.chaos ? clampN(p.chaosAmount ?? 0.25, 0, 1) : 0;
  const scramble = p.scramble ? 1 : 0;
  const brightness = p.brightness ?? 0;
  const contrast = p.contrast ?? 1;
  const cols = Math.ceil(w / tile);
  const rows = Math.ceil(h / tile);
  const frameStep = scramble ? Math.floor(e.time * 6) : 0;
  ctx.save();
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      let sx = gx;
      let sy = gy;
      if (scramble) {
        sx = (gx + frameStep * 3) % cols;
        sy = (gy + Math.floor(frameStep / 2)) % rows;
      }
      const u = (sx + 0.5) / cols;
      const v = (sy + 0.5) / rows;
      let val: number;
      if (pattern === 5 || pattern === 3) {
        val = 0.5 + 0.5 * Math.sin(u * detail * 0.9 + Math.cos(v * detail * 0.7) * 2 + frameStep);
      } else if (pattern === 1) {
        val = Math.abs(((u * detail + v * detail) % 1) - 0.5) * 2;
      } else if (pattern === 2) {
        val = valueNoise(u * detail, v * detail, seed + Math.floor(e.time * 2));
      } else if (pattern === 4) {
        val = (((sx + sy) % 2) + levels * 0.5) / (levels + 1);
      } else {
        val = 0.5 + 0.5 * Math.sin(u * detail + Math.sin(v * 6 + frameStep * 0.4) * 1.6);
      }
      val = clampN((val - 0.5) * contrast + 0.5 + brightness, 0, 0.999);
      if (chaos > 0) val = clampN(val + (hash2(sx, sy, seed + frameStep) - 0.5) * chaos, 0, 0.999);
      const li = Math.min(pal.length - 1, Math.floor(val * levels) % pal.length);
      const color = pal[(li + (pattern === 3 ? 0 : 0)) % pal.length];
      ctx.fillStyle = rgba(color, alpha * (p.transparent ? 0.85 : 1));
      ctx.fillRect(gx * tile, gy * tile, tile + 0.5, tile + 0.5);
    }
  }
  ctx.restore();
}

function drawDither(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const pal = paletteOf(spec);
  const c1 = parseRgb(pal[0]);
  const c2 = parseRgb(pal[1 % pal.length]);
  const c3 = parseRgb(pal[2 % pal.length]);
  const cell = 5;
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const phase = (p.phase ?? 0) + e.time * 0.25;
  ctx.save();
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const u = (gx + 0.5) / cols;
      const v = (gy + 0.5) / rows;
      const n = clampN(0.5 + 0.34 * Math.sin(u * 6 + phase * 1.3 + v * 2) * Math.cos(v * 7 - phase) + 0.18 * (valueNoise(u * 8, v * 8, 2) - 0.5), 0, 0.999);
      const idx = (gx % 4) + (gy % 4) * 4;
      const thr = (bayer[idx] + 0.5) / 16;
      const col = n > thr ? c2 : n > thr * 0.45 ? c1 : c3;
      ctx.fillStyle = rgbStr(col, alpha);
      ctx.fillRect(gx * cell, gy * cell, cell + 0.4, cell + 0.4);
    }
  }
  ctx.restore();
}

function drawDots(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const c1 = parseRgb(spec.color ?? '#ffffff');
  const c2 = parseRgb(spec.color2 ?? '#000000');
  const density = Math.max(3, Math.min(40, p.density ?? 12));
  const zoom = Math.max(0.2, p.zoom ?? 1);
  const phase = p.phase ?? 0;
  const radiusFrac = clampN(p.dotRadius ?? 0.2, 0.02, 1);
  const fill = p.fill ?? 1;
  const seed = p.seed ?? 0;
  const ox = p.offsetX ?? 0;
  const oy = p.offsetY ?? 0;
  const step = Math.max(5, (Math.min(w, h) / density) * 1.05);
  ctx.save();
  ctx.fillStyle = rgbStr(c1, alpha);
  ctx.beginPath();
  const cols = Math.ceil(w / step) + 2;
  const rows = Math.ceil(h / step) + 2;
  for (let gy = -1; gy < rows; gy++) {
    for (let gx = -1; gx < cols; gx++) {
      const u = (gx + 0.5) / cols;
      const v = (gy + 0.5) / rows;
      const n = 0.5 + 0.5 * Math.sin(u * density * 0.55 * zoom + phase * TWO_PI + ox) * Math.cos(v * density * 0.55 * zoom * (h / w + 0.4) - phase * 4 + oy);
      const n2 = valueNoise(u * density * 0.6 * zoom, v * density * 0.6 * zoom, Math.floor(seed + phase * 2));
      const d = clampN(n * 0.55 + n2 * 0.55, 0, 1);
      const r = step * radiusFrac * (0.35 + 0.65 * d);
      const cx = gx * step + step / 2 + ox * 20;
      const cy = gy * step + step / 2 + oy * 20;
      ctx.moveTo(cx + r, cy);
      ctx.arc(cx, cy, r, 0, TWO_PI);
    }
  }
  if (fill > 0) {
    ctx.fillStyle = rgbStr(c2, alpha * 0.5 * Math.min(1, fill));
    ctx.fillRect(0, 0, w, h);
  }
  ctx.fillStyle = rgbStr(c1, alpha * 0.92);
  ctx.fill();
  ctx.restore();
}

function drawVoronoi(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const c1 = parseRgb(spec.color ?? '#ffffff');
  const c2 = parseRgb(spec.color2 ?? '#000000');
  const c3 = parseRgb(spec.color3 ?? '#0000ff');
  const scale = Math.max(0.3, p.cellScale ?? 1);
  const phase = p.phase ?? 0;
  const seed = Math.floor(p.seed ?? 0);
  const lineW = Math.max(0, p.lineWidth ?? 0);
  const resW = 96;
  const resH = Math.max(24, Math.round(96 * (h / Math.max(1, w))));
  const aspect = w / Math.max(1, h);
  // seed points jittered grid
  const gx = Math.max(2, Math.round(4 * scale));
  const gy = Math.max(2, Math.round((4 * scale) / Math.max(0.3, aspect)));
  const pts: Array<[number, number]> = [];
  for (let j = 0; j < gy; j++) {
    for (let i = 0; i < gx; i++) {
      const id = j * gx + i + seed * 31;
      const px = (i + 0.5 + (hash1(id, 1) - 0.5) * 0.7 + 0.08 * Math.sin(phase * TWO_PI + id)) / gx;
      const py = (j + 0.5 + (hash1(id, 2) - 0.5) * 0.7 + 0.08 * Math.cos(phase * TWO_PI + id * 1.7)) / gy;
      pts.push([px, py]);
    }
  }
  paintField(ctx, w, h, resW, resH, false, (u, v) => {
    let d1 = 9;
    let d2 = 9;
    let best = 0;
    for (let i = 0; i < pts.length; i++) {
      const dx = (u - pts[i][0]) * aspect;
      const dy = v - pts[i][1];
      const d = dx * dx + dy * dy;
      if (d < d1) {
        d2 = d1;
        d1 = d;
        best = i;
      } else if (d < d2) {
        d2 = d;
      }
    }
    const edge = Math.sqrt(d2) - Math.sqrt(d1);
    const isLine = lineW > 0.01 && edge < lineW * 0.02;
    const shade = clampN(0.25 + hash1(best + seed, 5) * 0.75 + (Math.sqrt(d1) * 3 - 0.4), 0, 1);
    const mix = isLine ? c3 : mixRgb(c2, c1, shade);
    return [mix[0], mix[1], mix[2], alpha * (isLine ? 0.95 : 0.85)];
  });
}

function hexPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, rot: number): void {
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = rot + (i * Math.PI) / 3;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawHexGrid(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const outline = Boolean(p.outline);
  const colored = Boolean(spec.colors && spec.colors.length > 0);
  const cols = spec.colors && spec.colors.length ? spec.colors : [spec.color ?? '#ffffff'];
  let R: number;
  if (p.cell) R = clampN(p.cell * 0.5, 6, 160);
  else if (p.count) R = clampN(Math.min(w, h) / (p.count * 1.7), 5, 120);
  else R = clampN(40 * (p.scale ?? 1), 6, 160);
  const stretch = clampN(p.stretch ?? 1, 0.2, 3);
  const rot = rad((p.rotation ?? 0) + (spec.angle ?? 0));
  const gap = clampN(p.gap ?? 0.08, 0, 0.8);
  const ox = (p.offsetX ?? 0) * R + (p.shift ? Math.sin(e.time * 0.7) * R * 0.4 : 0);
  const oy = (p.offsetY ?? 0) * R + (p.shift ? e.time * 14 : 0);
  const seed = Math.floor(p.seed ?? 0);
  const sx = R * 1.5 * stretch;
  const sy = R * Math.sqrt(3);
  const colCount = Math.ceil(w / sx) + 3;
  const rowCount = Math.ceil(h / sy) + 3;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(rot);
  ctx.translate(-w / 2 - ox, -h / 2 - oy);
  if (!outline && p.blend !== undefined) ctx.globalCompositeOperation = blendMode(p.blend);
  for (let row = 0; row < rowCount; row++) {
    for (let col = 0; col < colCount; col++) {
      const cx = (col - 0.5) * sx + (row % 2 ? sx / 2 : 0);
      const cy = (row - 0.5) * sy;
      if (colored || p.colors) {
        const idx = p.random ? Math.floor(hash2(col, row, seed + Math.floor(e.time * 2)) * cols.length) : (col + row * 2) % cols.length;
        const colStr = cols[idx % cols.length];
        const r = R * (1 - gap);
        hexPath(ctx, cx, cy, r, Math.PI / 6);
        ctx.fillStyle = rgba(colStr, alpha * (0.55 + 0.35 * hash2(col, row, seed + 3)));
        ctx.fill();
        if (gap > 0.01) {
          ctx.strokeStyle = rgba('#000000', alpha * 0.25);
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      } else {
        const twinkle = 0.55 + 0.45 * Math.sin(col * 0.6 + row * 0.7 + e.time * 1.2 + seed);
        hexPath(ctx, cx, cy, R * 0.92, Math.PI / 6);
        ctx.strokeStyle = rgba(cols[0], alpha * twinkle);
        ctx.lineWidth = Math.max(0.8, p.lineWidth ?? 1.2);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawGrid(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#ffffff';
  const count = Math.max(2, Math.min(120, Math.round(p.count ?? 10)));
  const width = clampN(p.width ?? 0.02, 0.002, 0.25);
  const ang = rad(spec.angle ?? 0);
  const diag = Math.hypot(w, h) * 1.15;
  const spacing = Math.max(2, (p.spacing ?? 0.02) * diag);
  const lw = Math.max(0.7, width * 26);
  const ox = (p.offsetX ?? 0) * spacing;
  const oy = (p.offsetY ?? 0) * spacing;
  const style = spec.style ?? 0;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(ang);
  ctx.strokeStyle = rgba(color, alpha);
  ctx.fillStyle = rgba(color, alpha);
  ctx.lineWidth = lw;
  const span = diag / 2;
  if (style === 2) {
    // polar grid
    const rings = Math.max(3, count);
    for (let i = 1; i <= rings; i++) {
      ctx.beginPath();
      ctx.arc(0, 0, (i / rings) * span * 0.75, 0, TWO_PI);
      ctx.stroke();
    }
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TWO_PI;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * span * 0.75, Math.sin(a) * span * 0.75);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  const half = count / 2;
  for (let i = -Math.ceil(half) - 1; i <= half + 1; i++) {
    const x = i * spacing + ox;
    ctx.beginPath();
    ctx.moveTo(x, -span);
    ctx.lineTo(x, span);
    ctx.stroke();
    const y = i * spacing + oy;
    ctx.beginPath();
    ctx.moveTo(-span, y);
    ctx.lineTo(span, y);
    ctx.stroke();
  }
  if (style === 1) {
    for (let iy = -Math.ceil(half); iy <= half; iy++) {
      for (let ix = -Math.ceil(half); ix <= half; ix++) {
        ctx.beginPath();
        ctx.arc(ix * spacing + ox, iy * spacing + oy, lw * 1.6, 0, TWO_PI);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawChecker(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#2d1ef6';
  const cells = Math.max(2, Math.min(60, Math.round(p.cells ?? 10)));
  const ang = rad(spec.angle ?? 0);
  const diag = Math.hypot(w, h);
  const size = diag / cells;
  const ox = (p.offsetX ?? 0) * size + e.time * 12;
  const oy = (p.offsetY ?? 0) * size;
  const stretchX = Math.max(0.1, p.stretchX ?? 1);
  const punch = Boolean(p.punch);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(ang);
  ctx.fillStyle = rgba(color, alpha);
  const n = Math.ceil(cells / 2) + 2;
  for (let iy = -n; iy <= n; iy++) {
    for (let ix = -n; ix <= n; ix++) {
      if ((ix + iy) % 2 !== 0) continue;
      const cx = ix * size + ox;
      const cy = iy * size + oy;
      if (punch) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + size * 0.72 * stretchX, cy);
        ctx.lineTo(cx, cy + size * 0.72);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillRect(cx, cy, size * 0.98 * stretchX, size * 0.98);
      }
    }
  }
  ctx.restore();
}

function drawStripes(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#2d1ef6';
  const count = Math.max(2, Math.min(80, Math.round(p.count ?? 10)));
  const width = clampN(p.width ?? 0.3, 0.02, 1);
  const phase = p.phase ?? 0;
  const ang = rad(spec.angle ?? 45);
  const diag = Math.hypot(w, h) * 1.25;
  const period = diag / count;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(ang);
  const half = diag / 2;
  const rng = seededRandom((p.seed ?? 0) + count);
  for (let i = -1; i < count + 1; i++) {
    const base = -half + ((i + phase) % 1 + 1) % 1 * period + Math.floor(i + phase) * period;
    const ww = period * width * (p.punch ? 0.55 + rng() * 0.8 : 1);
    ctx.fillStyle = rgba(color, alpha);
    ctx.fillRect(base, -half * 1.2, ww, diag * 1.2);
  }
  ctx.restore();
}

function drawScanlines(e: OverlayEnv): void {
  const { ctx, w, h, p, alpha } = e;
  const spacing = clampN(p.spacing ?? 6, 2, 40);
  const roll = (p.roll ?? 0) % spacing;
  const darkness = clampN(p.darkness ?? 0.85, 0, 1);
  ctx.save();
  ctx.fillStyle = `rgba(0,0,0,${(alpha * darkness).toFixed(3)})`;
  const lh = Math.max(1, spacing * 0.42);
  for (let y = -spacing + roll; y < h + spacing; y += spacing) {
    ctx.fillRect(0, y, w, lh);
  }
  if (p.quant) {
    ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.25).toFixed(3)})`;
    for (let y = 0; y < h; y += spacing * 3) ctx.fillRect(0, y, w, 1);
  }
  ctx.restore();
}

function drawNoise(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const grainSize = clampN(p.grainSize ?? 4, 1, 24);
  const amount = clampN(p.amount ?? 0.5, 0, 1.5);
  const phase = p.phase ?? e.time * 20;
  const frame = p.static ? 7 : Math.floor(phase * 30);
  const rng = seededRandom(frame * 0.137 + (p.seed ?? 0));
  const colored = Boolean(spec.colors) || spec.color === 'rgb';
  const mono = p.mono !== 0 && !colored;
  const maxDots = 5200;
  const area = w * h;
  const density = clampN((area / (grainSize * grainSize)) * 0.22 * amount, 20, maxDots);
  const n = Math.round(density);
  const size = Math.max(1, grainSize * 0.6);
  ctx.save();
  // light and dark speckles
  for (let i = 0; i < n; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const b = rng();
    if (mono) {
      const gray = b > 0.5 ? 255 : 0;
      ctx.fillStyle = `rgba(${gray},${gray},${gray},${(alpha * (0.35 + rng() * 0.65)).toFixed(3)})`;
    } else {
      ctx.fillStyle = `rgba(${Math.floor(rng() * 255)},${Math.floor(rng() * 255)},${Math.floor(rng() * 255)},${(alpha * 0.85).toFixed(3)})`;
    }
    ctx.fillRect(x, y, size, size);
  }
  ctx.restore();
}

function drawBlockNoise(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const bs = Math.max(3, Math.min(80, p.blockSize ?? 16));
  const strength = clampN(p.strength ?? 0.5, 0, 1.5);
  const mono = Boolean(p.mono);
  const extremes = Boolean(p.extremes);
  const overshoot = clampN(p.overshoot ?? 2, 0, 4);
  const ev = (p.evolution ?? 0) + e.time;
  const seed = p.seed ?? 0;
  const rng = seededRandom(Math.floor(ev * 18) * 1.31 + seed * 3.7);
  const cols = Math.ceil(w / bs);
  const rows = Math.ceil(h / bs);
  const sx = Math.max(1, p.stretchX ?? 1);
  const sy = Math.max(1, p.stretchY ?? 1);
  ctx.save();
  ctx.globalCompositeOperation = blendMode(p.blend ?? 0);
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      if (rng() > 0.86) continue;
      let v = rng();
      if (extremes) v = v > 0.5 ? 0.75 + rng() * 0.25 * overshoot : rng() * 0.25;
      else v = clampN(v * (0.6 + strength * 0.6), 0, 1);
      if (mono) {
        const c = Math.round(v * 255);
        ctx.fillStyle = `rgba(${c},${c},${c},${(alpha * (0.5 + strength * 0.5)).toFixed(3)})`;
      } else {
        const r = Math.round(clampN(v * 1.3 - rng() * 0.3, 0, 1) * 255);
        const g = Math.round(clampN(rng() * 0.9, 0, 1) * 255);
        const b = Math.round(clampN(v * 0.9 + rng() * 0.3, 0, 1) * 255);
        ctx.fillStyle = `rgba(${r},${g},${b},${(alpha * (0.6 + strength * 0.4)).toFixed(3)})`;
      }
      ctx.fillRect(gx * bs * sx, gy * bs * sy, bs * sx + 0.5, bs * sy + 0.5);
    }
  }
  ctx.restore();
}

function drawMosaic(e: OverlayEnv): void {
  const { ctx, w, h, p, alpha } = e;
  const cells = Math.max(2, Math.min(80, p.cells ?? 20));
  const sx = Math.max(0.2, p.stretchX ?? 1);
  const sy = Math.max(0.2, p.stretchY ?? 1);
  const stepX = (w / cells) * sx;
  const stepY = (h / cells) * sy;
  const rng = seededRandom((p.seed ?? 0) + 9);
  ctx.save();
  // subtle per-cell tint variation suggests mosaic fragmentation
  for (let y = 0; y < h; y += stepY) {
    for (let x = 0; x < w; x += stepX) {
      const r = rng();
      ctx.fillStyle = r > 0.5 ? `rgba(255,255,255,${(alpha * 0.5).toFixed(3)})` : `rgba(0,0,0,${(alpha * 0.6).toFixed(3)})`;
      ctx.fillRect(x, y, stepX, stepY);
    }
  }
  if (p.grid) {
    ctx.strokeStyle = `rgba(255,255,255,${(alpha * 1.8).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= w; x += stepX) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = 0; y <= h; y += stepY) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawTiles(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#ffffff';
  const count = p.count ? Math.max(2, Math.min(30, Math.round(p.count))) : Math.max(2, Math.round(4 * (p.zoom ?? 1)));
  const ang = rad(spec.angle ?? 0);
  const rot = rad((p.rotation ?? 0) + e.time * 0.05);
  const diag = Math.hypot(w, h) * 1.15;
  const size = diag / count;
  const mirror = Boolean(p.mirror);
  const rng = seededRandom((p.seed ?? 0) + 5);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(ang + (p.vertical ? Math.PI / 2 : 0));
  const n = Math.ceil(count / 2) + 1;
  const ox = ((p.offset ?? 0) % 1 + 1) % 1 * size;
  for (let gy = -n; gy <= n; gy++) {
    for (let gx = -n; gx <= n; gx++) {
      const x = gx * size - ox;
      const y = gy * size - ox;
      const hsh = p.random ? rng() : hash2(gx, gy, p.seed ?? 0);
      ctx.fillStyle = rgba(color, alpha * (0.1 + hsh * 0.22));
      ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
      ctx.strokeStyle = rgba(color, alpha * (0.55 + hsh * 0.4));
      ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 0.5, y + 0.5, size - 1, size - 1);
      if (mirror) {
        ctx.save();
        ctx.translate(x + size / 2, y + size / 2);
        ctx.rotate(rot * (hsh > 0.5 ? 1 : -1));
        ctx.beginPath();
        ctx.moveTo(-size * 0.18, size * 0.12);
        ctx.lineTo(0, -size * 0.14);
        ctx.lineTo(size * 0.18, size * 0.12);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
  void starPath;
  void polygonPath;
  void getScratch;
  ctx.restore();
}

export function drawPatternOverlay(e: OverlayEnv): boolean {
  switch (e.spec.kind) {
    case 'halftone':
      drawHalftone(e);
      return true;
    case 'ascii':
      drawAscii(e);
      return true;
    case 'pixeltiles':
      drawPixelTiles(e);
      return true;
    case 'dither':
      drawDither(e);
      return true;
    case 'dots':
      drawDots(e);
      return true;
    case 'voronoi':
      drawVoronoi(e);
      return true;
    case 'hexgrid':
      drawHexGrid(e);
      return true;
    case 'grid':
      drawGrid(e);
      return true;
    case 'checker':
      drawChecker(e);
      return true;
    case 'stripes':
      drawStripes(e);
      return true;
    case 'scanlines':
      drawScanlines(e);
      return true;
    case 'noise':
      drawNoise(e);
      return true;
    case 'blocknoise':
      drawBlockNoise(e);
      return true;
    case 'mosaic':
      drawMosaic(e);
      return true;
    case 'tiles':
      drawTiles(e);
      return true;
    default:
      return false;
  }
}
