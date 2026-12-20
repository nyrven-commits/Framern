import type { EffectOverlayKind } from './effectState';
import {
  blendMode,
  clampN,
  fbm,
  hash1,
  hash2,
  mixRgb,
  paintField,
  parseRgb,
  rad,
  rgba,
  rgbStr,
  seededRandom,
  smoothstep,
  TWO_PI,
  valueNoise,
  type OverlayEnv,
} from './fxUtils';

/** Noise fields, glitch art, dissolve masks and collider/text overlays. */
export const NOISE_OVERLAY_KINDS: EffectOverlayKind[] = [
  'clouds',
  'turbulence',
  'grunge',
  'timeslice',
  'dissolve',
  'blockdissolve',
  'vaporize',
  'corrupt',
  'glitch',
  'vhs',
  'pixelsort',
  'codedisintegration',
  'collider',
  'textpath',
];

function drawClouds(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const sky = Boolean(p.sky);
  const c1 = parseRgb(spec.color ?? (sky ? '#2457a6' : '#000000'));
  const c2 = parseRgb(spec.color2 ?? (sky ? '#a8cdf0' : '#ffffff'));
  const c3 = parseRgb(spec.color3 ?? spec.color2 ?? '#c8dcf2');
  const scale = Math.max(0.05, p.scale ?? 1);
  const oct = Math.max(1, Math.min(8, Math.round(p.octaves ?? 6)));
  const contrast = p.contrast ?? 2.6;
  const gain = p.gain ?? 0.5;
  const ridges = Boolean(p.ridges);
  const cov = clampN(p.coverage ?? 0.5, 0, 1);
  const density = clampN(p.density ?? 1.2, 0, 3);
  const thick = clampN(p.thickness ?? 1.6, 0, 3);
  const seed = p.seed ?? 0;
  const ev = p.evolution ?? 0;
  const sx = Math.max(0.2, p.stretchX ?? 1);
  const sy = Math.max(0.2, p.stretchY ?? 1);
  const aspect = w / Math.max(1, h);
  const resW = 104;
  const resH = Math.max(24, Math.round(104 / Math.max(0.35, aspect)));
  paintField(ctx, w, h, resW, resH, true, (u, v) => {
    const fx = u * 3.2 * scale * sx * aspect + ev * 0.35 + Math.cos(ev * 0.7) * 0.4;
    const fy = v * 3.2 * scale * sy + ev * 0.22 + Math.sin(ev * 0.9 + seed) * 0.4;
    let n = fbm(fx, fy, seed, oct);
    if (ridges) n = 1 - Math.abs(n * 2 - 1);
    const th = ridges ? 0.35 + cov * 0.4 : 0.62 - cov * 0.35;
    let cloud = smoothstep(th - 0.25 / density, th + (0.25 * thick) / density, n);
    cloud = clampN((cloud - 0.5) * (0.6 + contrast * 0.4) + 0.5 + gain - 0.5, 0, 1);
    if (sky) {
      // vertical gradient sky plus cloud layer
      const skyMix = mixRgb(c1, c2, clampN(v * 1.15 - 0.05, 0, 1));
      const cc = mixRgb(skyMix, c3, cloud * 0.85);
      return [cc[0], cc[1], cc[2], alpha * (0.75 + 0.25 * cloud)];
    }
    const col = mixRgb(c1, c2, cloud);
    return [col[0], col[1], col[2], alpha];
  });
}

function drawTurbulence(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const c1 = parseRgb(spec.color ?? '#000000');
  const c2 = parseRgb(spec.color2 ?? '#ffffff');
  const scale = Math.max(0.05, p.scale ?? 1);
  const ev = p.evolution ?? 0;
  const oct = Math.max(1, Math.min(8, Math.round(p.octaves ?? p.complexity ?? 5)));
  const bias = p.bias ?? 0;
  const sx = Math.max(0.2, p.stretchX ?? 1);
  const sy = Math.max(0.2, p.stretchY ?? 1);
  const seed = p.seed ?? 0;
  const aspect = w / Math.max(1, h);
  const resW = 96;
  const resH = Math.max(24, Math.round(96 / Math.max(0.35, aspect)));
  paintField(ctx, w, h, resW, resH, true, (u, v) => {
    const a = fbm(u * 3 * scale * sx * aspect + Math.cos(ev) * 1.2, v * 3 * scale * sy + ev * 0.25 + Math.sin(ev) * 1.2, seed, oct);
    const b = fbm(u * 3 * scale * sx * aspect - Math.sin(ev * 0.8) * 1.4 + 7.3, v * 3 * scale * sy + Math.cos(ev * 0.6) * 1.4 + 3.1, seed + 11, oct);
    let val = clampN(a * 0.62 + b * 0.58 + bias * 0.5, 0, 1);
    if (p.invert) val = 1 - val;
    const col = mixRgb(c1, c2, val);
    return [col[0], col[1], col[2], alpha * (0.82 + 0.18 * val)];
  });
}

function drawGrunge(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const c = parseRgb(spec.color ?? '#000000');
  const strength = clampN(p.strength ?? 0.5, 0, 1.2);
  const grain = clampN(p.grain ?? 0.6, 0, 1.5);
  const blotches = clampN(p.blotches ?? 0.6, 0, 1.5);
  const scale = Math.max(0.05, p.scale ?? 60);
  const burn = clampN(p.burn ?? 0.6, 0, 1.5);
  const tint = clampN(p.tint ?? 0, 0, 1);
  const detail = p.detail ?? 1;
  const oct = Math.max(1, Math.min(8, Math.round(p.octaves ?? 5)));
  const seed = p.seed ?? 0;
  const ev = p.evolution ?? 0;
  const aspect = w / Math.max(1, h);
  const resW = 110;
  const resH = Math.max(26, Math.round(110 / Math.max(0.35, aspect)));
  const fq = (160 / scale) * 1.4;
  paintField(ctx, w, h, resW, resH, true, (u, v) => {
    const X = u * fq * aspect;
    const Y = v * fq;
    const blot = fbm(X * 0.7 + ev * 0.2, Y * 0.7 + ev * 0.15, seed, oct);
    const fine = valueNoise(u * resW * 0.9 * detail + ev * 3, v * resH * 0.9 * detail, seed + 7);
    const spots = fbm(X * 2.4 + 3.1, Y * 2.4 + ev * 0.3, seed + 23, 3);
    let mask = smoothstep(0.52 - burn * 0.16, 0.7 - burn * 0.08, blot) * blotches;
    mask = Math.max(mask, smoothstep(0.62, 0.78, spots) * blotches * 0.8);
    mask *= 0.65 + fine * 0.7 * grain * 1.2;
    mask = clampN(mask * (0.45 + strength * 0.9), 0, 1);
    const col = tint > 0.01 ? mixRgb(c, [176, 112, 52, 1], tint * 0.7) : c;
    const a = Math.min(1, alpha * (0.35 + mask * 1.15));
    return [col[0], col[1], col[2], a];
  });
}

function drawTimeSlice(e: OverlayEnv): void {
  const { ctx, w, h, p, alpha } = e;
  const dir = p.direction ?? 0;
  const slices = Math.max(1, Math.min(64, Math.round(p.slices ?? 12)));
  const frames = Math.max(1, Math.round(p.frames ?? 4));
  const t = p.time ?? e.time;
  const horizontal = dir !== 1;
  const rng = seededRandom(Math.floor(t * 6) * 3.7 + slices);
  ctx.save();
  for (let i = 0; i < slices; i++) {
    const k = Math.floor(rng() * (frames + 1));
    const shade = k % 2 === 0 ? 255 : 0;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${(alpha * (0.1 + rng() * 0.35)).toFixed(3)})`;
    if (horizontal) {
      const y = (i / slices) * h;
      ctx.fillRect(0, y, w, h / slices + 0.5);
      ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.5).toFixed(3)})`;
      ctx.fillRect(0, y, w, 1);
    } else {
      const x = (i / slices) * w;
      ctx.fillRect(x, 0, w / slices + 0.5, h);
      ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.5).toFixed(3)})`;
      ctx.fillRect(x, 0, 1, h);
    }
  }
  ctx.restore();
}

function drawDissolve(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const grain = Math.max(1, p.grain ?? 1);
  const progress = clampN(p.progress ?? 0, 0, 1);
  const seed = p.seed ?? 0;
  const cell = Math.max(2, Math.round(3 * grain));
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const base = spec.color ? parseRgb(spec.color) : [255, 255, 255, 1];
  ctx.save();
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const hsh = hash2(gx, gy, seed * 7.1);
      // pixels closer to the "dissolved" front sparkle as progress rises
      const mask = Math.abs(hsh - progress);
      const vis = 1 - Math.min(1, mask / (0.16 + grain * 0.05));
      if (vis <= 0.03) continue;
      const burn = 1 - vis;
      const col = burn > 0.65 ? mixRgb(base, [255, 200, 90, 1], 0.65) : base;
      ctx.fillStyle = rgbStr(col, alpha * vis * 0.95);
      ctx.fillRect(gx * cell, gy * cell, cell, cell);
    }
  }
  ctx.restore();
}

function drawBlockDissolve(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const bs = Math.max(3, Math.min(90, Math.round(p.blockSize ?? 16)));
  const sx = Math.max(0.2, p.stretchX ?? 1);
  const sy = Math.max(0.2, p.stretchY ?? 1);
  const seed = p.seed ?? 0;
  const fade = clampN(p.fade ?? 0, 0, 1);
  const strength = clampN(p.strength ?? 0.5, 0, 1.2);
  const ox = (p.offsetX ?? 0) * bs;
  const oy = (p.offsetY ?? 0) * bs;
  const c = spec.color ? parseRgb(spec.color) : [255, 255, 255, 1];
  const rng = seededRandom(seed * 3.3 + 1);
  const cols = Math.ceil(w / (bs * sx)) + 1;
  const rows = Math.ceil(h / (bs * sy)) + 1;
  ctx.save();
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const hsh = rng();
      if (hsh > 0.25 + strength * 0.6) continue;
      const fall = 1 - gy / rows;
      ctx.fillStyle = rgbStr(c, alpha * (0.35 + hsh * 0.65) * (fade > 0 ? fall * fade + (1 - fade) : 1));
      ctx.fillRect(gx * bs * sx + ox, gy * bs * sy + oy, bs * sx + 0.5, bs * sy + 0.5);
    }
  }
  ctx.restore();
}

function drawVaporize(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const dust = parseRgb(spec.color ?? '#ffd9a0');
  const progress = clampN(p.progress ?? 0.3, 0, 1);
  const pixelSize = Math.max(2, p.pixelSize ?? 4);
  const speckSize = Math.max(1, p.speckSize ?? 2);
  const drift = rad(p.driftAngle ?? -90);
  const dist = p.driftDistance ?? 40;
  const life = clampN(p.speckLife ?? 0.4, 0.05, 1);
  const density = clampN(p.density ?? 0.6, 0, 1);
  const seed = p.seed ?? 0;
  const t = p.time ?? e.time;
  const rng = seededRandom(seed * 11.7 + 3);
  const count = Math.min(1800, Math.round(((w * h) / (pixelSize * pixelSize)) * density * progress * 0.5));
  ctx.save();
  for (let i = 0; i < count; i++) {
    const bx = rng() * w;
    const by = rng() * h;
    const phase = ((t * (0.35 + rng() * 0.5) + rng()) % 1 + 1) % 1;
    const travel = dist * progress * (0.4 + phase * 1.4) * 1.4;
    const x = bx + Math.cos(drift) * travel + Math.sin(phase * 6 + i) * 5;
    const y = by + Math.sin(drift) * travel;
    const fade = Math.sin(Math.PI * clampN(phase / Math.max(0.1, life), 0, 1));
    if (fade <= 0.03) continue;
    const sz = speckSize * (0.5 + rng() * 1.4);
    ctx.fillStyle = rgbStr(dust, alpha * fade * (0.5 + rng() * 0.5));
    ctx.fillRect(x, y, sz, sz);
  }
  ctx.restore();
}

function drawCorrupt(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = spec.color ?? '#ffffff';
  const t = p.evolution ?? e.time;
  const frame = Math.floor(t * (p.rate ?? 8));
  const rng = seededRandom((p.seed ?? 0) * 13.1 + frame * 7.7);
  ctx.save();
  if (p.slices !== undefined) {
    const slices = Math.max(1, Math.min(40, Math.round(p.slices)));
    for (let i = 0; i < slices; i++) {
      if (rng() > 0.62) continue;
      const y = rng() * h;
      const bh = 3 + rng() * 16;
      const off = (p.offsetMin ?? -16) + rng() * ((p.offsetMax ?? 32) - (p.offsetMin ?? -16));
      const tint = rng();
      const col = tint > 0.66 ? '0,255,255' : tint > 0.33 ? '255,0,180' : '255,255,255';
      ctx.fillStyle = `rgba(${col},${(alpha * (0.22 + rng() * 0.5)).toFixed(3)})`;
      ctx.fillRect(off, y, w, bh);
    }
    const blocks = p.blocks ?? 0.35;
    const nBlocks = Math.round(blocks * 70);
    const bs = Math.max(4, p.blockSize ?? 16);
    for (let i = 0; i < nBlocks; i++) {
      if (rng() > 0.5) continue;
      const x = Math.floor((rng() * w) / bs) * bs;
      const y = Math.floor((rng() * h) / bs) * bs;
      const v = Math.floor(rng() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},${(alpha * 0.65).toFixed(3)})`;
      ctx.fillRect(x, y, bs * (1 + Math.floor(rng() * 3)), bs);
    }
    const staticAmt = p.staticAmount ?? 0.3;
    const dots = Math.round(staticAmt * 900);
    for (let i = 0; i < dots; i++) {
      const v = Math.floor(rng() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},${(alpha * 0.55).toFixed(3)})`;
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
  } else {
    const bs = Math.max(3, Math.min(40, Math.round(p.block ?? p.blockSize ?? p.blockSize ?? 8)));
    const cols = Math.ceil(w / bs);
    const rows = Math.ceil(h / bs);
    const op = p.operation;
    const base = op !== undefined ? parseRgb(color) : [255, 255, 255, 1];
    const bloom = clampN(p.bloom ?? 0.3, 0, 2);
    const amount = clampN((p.amount ?? p.intensity ?? 0.5) * (p.gate ?? 1), 0, 1.5);
    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const hsh = hash2(gx, gy, frame + 3);
        if (hsh > amount * 0.55) continue;
        const d = Math.hypot(gx / cols - 0.5, gy / rows - 0.5);
        let a = alpha * (0.35 + rng() * 0.6);
        let col: [number, number, number, number];
        if (op !== undefined) {
          col = [base[0], base[1], base[2], 1];
        } else {
          const v = Math.floor(hsh * 255);
          col = [v, v, v, 1];
        }
        if (bloom > 0 && d < 0.28) {
          col = mixRgb(col, base, Math.min(1, bloom));
          a = Math.min(1, a + bloom * 0.25);
        }
        ctx.fillStyle = rgbStr(col, a);
        ctx.fillRect(gx * bs, gy * bs, bs + 0.5, bs + 0.5);
      }
    }
  }
  ctx.restore();
}

function drawGlitch(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const t = e.time;
  const seed = p.seed ?? 0;
  const frame = p.step !== undefined ? p.seed ?? 0 : Math.floor(t * 12);
  const rng = seededRandom(seed * 5.3 + frame * 11.1);
  const strength = clampN(p.strength ?? p.intensity ?? 0.6, 0, 1.5);
  const slices = p.slices ? Math.max(2, Math.min(40, Math.round(p.slices))) : Math.max(3, Math.round(h / Math.max(4, p.blockHeight ?? 20)));
  ctx.save();
  for (let i = 0; i < slices; i++) {
    if (rng() > 0.35 + strength * 0.4) continue;
    const bh = (h / slices) * (0.4 + rng() * 1.6);
    const y = rng() * (h - bh * 0.3);
    const dx = (rng() - 0.5) * 30 * strength * 2;
    const kind = rng();
    if (kind < 0.2) ctx.fillStyle = `rgba(0,255,255,${(alpha * (0.35 + rng() * 0.4)).toFixed(3)})`;
    else if (kind < 0.4) ctx.fillStyle = `rgba(255,0,110,${(alpha * (0.35 + rng() * 0.4)).toFixed(3)})`;
    else if (kind < 0.65) ctx.fillStyle = `rgba(255,255,255,${(alpha * (0.25 + rng() * 0.4)).toFixed(3)})`;
    else ctx.fillStyle = `rgba(0,0,0,${(alpha * (0.4 + rng() * 0.4)).toFixed(3)})`;
    ctx.fillRect(dx, y, w, Math.max(1.5, bh));
    if (rng() < 0.25) {
      ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.55).toFixed(3)})`;
      ctx.fillRect(0, y, w, 1);
    }
  }
  // random pixel noise speckles
  const dots = Math.round(60 * strength + (p.blockHeight ?? 20) * 0.8);
  for (let i = 0; i < dots; i++) {
    const v = rng() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${v},${v},${v},${(alpha * 0.5).toFixed(3)})`;
    ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 6, 2);
  }
  ctx.restore();
}

function drawVhs(e: OverlayEnv): void {
  const { ctx, w, h, p, alpha } = e;
  const t = p.time ?? e.time;
  const rng = seededRandom((p.seed ?? 0) * 3.1 + Math.floor(t * 18));
  const chroma = clampN(p.chroma ?? 0.5, 0, 1.5);
  const smear = p.smear ?? 2;
  const tracking = clampN(p.tracking ?? 0.3, 0, 1.5);
  const noise = clampN(p.noise ?? 0.3, 0, 1.5);
  const wobble = clampN(p.wobble ?? 0.2, 0, 1.5);
  const scan = clampN(p.scanlines ?? 0.3, 0, 1.5);
  const head = p.headSwitch !== 0;
  ctx.save();
  // chroma fringes
  if (chroma > 0.02) {
    ctx.globalCompositeOperation = 'screen';
    const off = 3 + chroma * 10;
    ctx.fillStyle = `rgba(0,255,255,${(alpha * 0.22 * chroma).toFixed(3)})`;
    ctx.fillRect(off, 0, w, h);
    ctx.fillStyle = `rgba(255,0,90,${(alpha * 0.22 * chroma).toFixed(3)})`;
    ctx.fillRect(-off, 0, w, h);
    ctx.globalCompositeOperation = 'source-over';
  }
  // tracking band rolling down
  const bandY = (((t * 0.22 + (p.seed ?? 0) * 0.13) % 1) + 1) % 1 * h;
  const bh = Math.max(8, tracking * 46);
  const g = ctx.createLinearGradient(0, bandY - bh, 0, bandY + bh);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, `rgba(255,255,255,${(alpha * Math.min(0.6, 0.25 * tracking)).toFixed(3)})`);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, bandY - bh, w, bh * 2);
  for (let i = 0; i < 26; i++) {
    const y = bandY + (rng() - 0.5) * bh * 1.6;
    ctx.fillStyle = `rgba(255,255,255,${(alpha * (0.15 + rng() * 0.4) * tracking).toFixed(3)})`;
    ctx.fillRect(rng() * w * 0.4, y, w * (0.2 + rng() * 0.8), 1 + rng() * 2);
  }
  // wobble bars
  if (wobble > 0.05) {
    for (let i = 0; i < 8; i++) {
      const y = rng() * h;
      ctx.fillStyle = `rgba(0,0,0,${(alpha * 0.3 * wobble).toFixed(3)})`;
      ctx.fillRect(0, y, w, 1 + rng() * 3);
    }
  }
  // noise snow
  const dots = Math.round(noise * 700);
  for (let i = 0; i < dots; i++) {
    const v = Math.floor(rng() * 255);
    ctx.fillStyle = `rgba(${v},${v},${v},${(alpha * (0.3 + rng() * 0.5)).toFixed(3)})`;
    ctx.fillRect(rng() * w, rng() * h, 1 + Math.floor(rng() * 3), 2);
  }
  // head-switch noise strip at bottom
  if (head) {
    const hh = Math.max(6, h * 0.05);
    for (let i = 0; i < 150; i++) {
      const v = Math.floor(rng() * 255);
      ctx.fillStyle = `rgba(${v},${v},${v},${(alpha * 0.7).toFixed(3)})`;
      ctx.fillRect(rng() * w, h - hh + rng() * hh, 2 + rng() * 10, 2);
    }
    ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.18).toFixed(3)})`;
    ctx.fillRect(0, h - hh * 0.18, w, hh * 0.18);
  }
  // scanlines
  if (scan > 0.02) {
    ctx.fillStyle = `rgba(0,0,0,${(alpha * 0.34 * Math.min(1, scan)).toFixed(3)})`;
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);
  }
  void smear;
  ctx.restore();
}

function drawPixelSort(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const lower = clampN(p.lower ?? 0.25, 0, 1);
  const upper = clampN(p.upper ?? 0.8, lower + 0.02, 1);
  const amount = clampN(p.amount ?? 0.5, 0, 1);
  const maxSpan = Math.max(8, p.maxSpan ?? 256);
  const jitter = clampN(p.jitter ?? 0, 0, 1);
  const seed = p.seed ?? 0;
  const vertical = Math.abs(spec.angle ?? 0) === 90;
  const rng = seededRandom(seed * 7.9 + 3);
  const c = spec.color ? parseRgb(spec.color) : [255, 255, 255, 1];
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(rad(spec.angle ?? 0));
  const spanW = vertical ? h : w;
  const spanH = vertical ? w : h;
  const lo = (-spanH / 2) + lower * spanH;
  const hi = (-spanH / 2) + upper * spanH;
  const bands = Math.max(3, Math.round((hi - lo) / 26));
  for (let b = 0; b < bands; b++) {
    const y0 = lo + (b / bands) * (hi - lo);
    const y1 = lo + ((b + 1) / bands) * (hi - lo);
    const bandH = y1 - y0;
    for (let x = -spanW / 2; x < spanW / 2; x += 4) {
      const len = Math.min(bandH * 1.6, maxSpan * amount * (0.35 + hash1(x * 0.13 + b, seed) * 0.9));
      const off = (rng() - 0.5) * jitter * 18;
      const bright = 0.25 + hash1(x * 0.05 + b * 7.1, seed + 2) * 0.75;
      ctx.fillStyle = rgbStr(c, alpha * bright * 0.55);
      ctx.fillRect(x + off, y0 + (rng() - 0.5) * bandH * 0.3, 3.2, Math.max(2, len));
    }
  }
  if (p.showMask) {
    ctx.fillStyle = `rgba(255,255,255,${(alpha * 0.16).toFixed(3)})`;
    ctx.fillRect(-spanW / 2, lo, spanW, hi - lo);
  }
  ctx.restore();
}

function drawCodeDisintegration(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const color = parseRgb(spec.color ?? '#3cff6b');
  const progress = clampN(p.progress ?? 0.4, 0, 1);
  const dir = p.direction ?? 0;
  const band = clampN(p.bandWidth ?? 0.3, 0.05, 1);
  const cell = Math.max(6, Math.min(28, p.cellSize ?? 16));
  const trail = Math.max(1, Math.round(p.trailLength ?? 12));
  const rate = Math.max(0.5, p.changeRate ?? 8);
  const keep = clampN(p.keepColor ?? 0.65, 0, 1);
  const glow = clampN(p.headGlow ?? 0.85, 0, 2);
  const seed = p.seed ?? 0;
  const t = p.time ?? e.time;
  const frame = Math.floor(t * rate);
  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const alongRows = dir !== 1;
  const rev = dir === 2 || dir === 3;
  ctx.save();
  if (p.bg) {
    ctx.fillStyle = rgbStr(color, alpha * 0.12);
    ctx.fillRect(0, 0, w, h);
  }
  const n = alongRows ? rows : cols;
  const m = alongRows ? cols : rows;
  const front = (rev ? 1 - progress : progress) * (n + band * n * 0.8 + 1);
  const bandCells = band * n;
  for (let i = 0; i < n; i++) {
    const dist = rev ? i - front : front - i; // >0 means already processed (trail), <0 ahead
    if (dist < -bandCells * 0.5) continue;
    let aFactor: number;
    let isHead = false;
    if (dist >= 0) {
      if (dist > trail) continue;
      aFactor = Math.pow(1 - dist / trail, 1.6) * 0.85;
    } else {
      const k = -dist / (bandCells * 0.5);
      aFactor = k < 0.35 ? 0.9 - k * 1.2 : 0.35;
      isHead = k < 0.4;
    }
    for (let j = 0; j < m; j++) {
      const hsh = hash2(j, i * 3 + Math.floor(t * rate) * 7, seed + 5);
      if (hsh > 0.55 + keep * 0.3) continue;
      const x = alongRows ? j * cell : i * cell;
      const y = alongRows ? i * cell : j * cell;
      const gl = Math.round(100 + hsh * 155);
      const col: [number, number, number, number] = isHead
        ? mixRgb(color, [255, 255, 255, 1], 0.55 + glow * 0.2)
        : [color[0] * (gl / 255) + 20, color[1] * (gl / 255) + 40, color[2] * (gl / 255) + 20, 1];
      const a = Math.min(1, alpha * aFactor * (0.45 + hsh * 0.7) * (1 + glow * 0.2));
      ctx.fillStyle = rgbStr(col, a);
      const cw = cell * (0.35 + hsh * 0.45);
      const chh = cell * (0.3 + hash1(j * 7 + i * 3 + frame, seed) * 0.5);
      ctx.fillRect(x + (cell - cw) / 2, y + (cell - chh) / 2, cw, chh);
    }
  }
  ctx.restore();
}

function drawCollider(e: OverlayEnv): void {
  const { ctx, w, h, p, alpha } = e;
  const color = '#22d3ee';
  const m = 3;
  const lw = 1.5;
  ctx.save();
  ctx.strokeStyle = rgba(color, alpha * 1.2);
  ctx.fillStyle = rgba(color, alpha * 1.2);
  ctx.lineWidth = lw;
  if (p.shape === 1) {
    ctx.beginPath();
    ctx.ellipse(w / 2, h / 2, w / 2 - m, h / 2 - m, 0, 0, TWO_PI);
    ctx.stroke();
  } else if (p.shape === 2) {
    ctx.beginPath();
    const rx = Math.min(w, h) / 2 - m;
    ctx.arc(w / 2, h / 2, rx, 0, TWO_PI);
    ctx.stroke();
  } else {
    ctx.strokeRect(m, m, w - m * 2, h - m * 2);
  }
  // handles
  const hs = 5;
  const corners: Array<[number, number]> = [
    [m, m],
    [w - m, m],
    [w - m, h - m],
    [m, h - m],
  ];
  for (const [x, y] of corners) {
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(x - hs / 2, y - hs / 2, hs, hs);
    ctx.strokeRect(x - hs / 2, y - hs / 2, hs, hs);
  }
  ctx.setLineDash([4, 4]);
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.moveTo(w / 2, 0);
  ctx.lineTo(w / 2, h);
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();
  ctx.restore();
}

function cubicAt(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const mt = 1 - t;
  return mt * mt * mt * p0 + 3 * mt * mt * t * p1 + 3 * mt * t * t * p2 + t * t * t * p3;
}

function drawTextPath(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const text = spec.text && spec.text.length > 0 ? spec.text : 'FRAMERN';
  const shape = p.shape ?? 0;
  const color = spec.color ?? '#ffffff';
  const cx = w / 2;
  const cy = h / 2;
  const samples = 96;
  const pts: Array<{ x: number; y: number; tx: number; ty: number; s: number }> = [];
  let total = 0;
  let prevX = 0;
  let prevY = 0;
  if (shape === 1) {
    const ox = cx + (p.cx ?? 0);
    const oy = cy + (p.cy ?? 0);
    const R = Math.max(4, p.radius ?? 220);
    const sweep = p.reverse ? -TWO_PI : TWO_PI;
    const start = -Math.PI / 2;
    for (let i = 0; i <= samples; i++) {
      const a = start + (i / samples) * sweep;
      const x = ox + Math.cos(a) * R;
      const y = oy + Math.sin(a) * R;
      if (i > 0) total += Math.hypot(x - prevX, y - prevY);
      const tanSign = sweep > 0 ? 1 : -1;
      pts.push({ x, y, tx: -Math.sin(a) * tanSign, ty: Math.cos(a) * tanSign, s: total });
      prevX = x;
      prevY = y;
    }
  } else {
    const ox = cx + (p.sx ?? -300);
    const oy = cy + (p.sy ?? 80);
    const c1x = cx + (p.c1x ?? -200);
    const c1y = cy + (p.c1y ?? -120);
    const c2x = cx + (p.c2x ?? 200);
    const c2y = cy + (p.c2y ?? -120);
    const ex = cx + (p.ex ?? 300);
    const ey = cy + (p.ey ?? 80);
    for (let i = 0; i <= samples; i++) {
      const t = p.reverse ? 1 - i / samples : i / samples;
      const x = cubicAt(ox, c1x, c2x, ex, t);
      const y = cubicAt(oy, c1y, c2y, ey, t);
      if (i > 0) total += Math.hypot(x - prevX, y - prevY);
      let tx = cubicAt(ox, c1x, c2x, ex, Math.min(1, t + 0.01)) - cubicAt(ox, c1x, c2x, ex, Math.max(0, t - 0.01));
      let ty = cubicAt(oy, c1y, c2y, ey, Math.min(1, t + 0.01)) - cubicAt(oy, c1y, c2y, ey, Math.max(0, t - 0.01));
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      if (p.reverse) {
        tx = -tx;
        ty = -ty;
      }
      pts.push({ x, y, tx, ty, s: total });
      prevX = x;
      prevY = y;
    }
  }
  const at = (s: number): { x: number; y: number; tx: number; ty: number } => {
    const sc = clampN(s, 0, total);
    let lo = 0;
    let hi = pts.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (pts[mid].s < sc) lo = mid;
      else hi = mid;
    }
    const a = pts[lo];
    const b = pts[hi];
    const seg = b.s - a.s || 1;
    const f = (sc - a.s) / seg;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, tx: a.tx, ty: a.ty };
  };
  const fontSize = 22;
  ctx.save();
  ctx.font = `700 ${fontSize}px "Space Grotesk", system-ui, sans-serif`;
  ctx.fillStyle = rgba(color, alpha);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const widths = text.split('').map((ch) => Math.max(4, ctx.measureText(ch).width));
  const textW = widths.reduce((a, b) => a + b, 0);
  const aligns = p.align ?? 1;
  let startS: number;
  if (aligns === 0) startS = 0;
  else if (aligns === 2) startS = total - textW;
  else startS = (total - textW) / 2;
  startS += (p.position ?? 0.5) > 0 && (p.position ?? 0.5) !== 0.5 ? ((p.position ?? 0.5) - 0.5) * 200 : 0;
  if ((p.position ?? 0.5) < 0) startS = (p.position ?? 0) * total;
  if ((p.position ?? 0.5) > 1) startS = (p.position ?? 0.5 - 1) * total + (total - textW) / 2;
  const baseline = p.baseline ?? 0;
  const rotate = p.rotate !== 0;
  let cursor = startS;
  for (let i = 0; i < text.length; i++) {
    const cw = widths[i];
    const sMid = cursor + cw / 2;
    if (sMid < -cw || sMid > total + cw) {
      cursor += cw;
      continue;
    }
    const pp = at(sMid);
    ctx.save();
    ctx.translate(pp.x, pp.y);
    if (rotate) ctx.rotate(Math.atan2(pp.ty, pp.tx));
    ctx.translate(0, baseline);
    ctx.fillText(text[i], 0, 0);
    ctx.restore();
    cursor += cw;
  }
  ctx.restore();
}

export function drawNoiseOverlay(e: OverlayEnv): boolean {
  switch (e.spec.kind) {
    case 'clouds':
      drawClouds(e);
      return true;
    case 'turbulence':
      drawTurbulence(e);
      return true;
    case 'grunge':
      drawGrunge(e);
      return true;
    case 'timeslice':
      drawTimeSlice(e);
      return true;
    case 'dissolve':
      drawDissolve(e);
      return true;
    case 'blockdissolve':
      drawBlockDissolve(e);
      return true;
    case 'vaporize':
      drawVaporize(e);
      return true;
    case 'corrupt':
      drawCorrupt(e);
      return true;
    case 'glitch':
      drawGlitch(e);
      return true;
    case 'vhs':
      drawVhs(e);
      return true;
    case 'pixelsort':
      drawPixelSort(e);
      return true;
    case 'codedisintegration':
      drawCodeDisintegration(e);
      return true;
    case 'collider':
      drawCollider(e);
      return true;
    case 'textpath':
      drawTextPath(e);
      return true;
    default:
      return false;
  }
}
