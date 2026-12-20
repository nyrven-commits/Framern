import type { EffectOverlayKind } from './effectState';
import {
  blendMode,
  clampN,
  hash1,
  hash2,
  heartPath,
  mixRgb,
  parseRgb,
  polygonPath,
  rad,
  rgba,
  rgbStr,
  seededRandom,
  starPath,
  TWO_PI,
  type OverlayEnv,
} from './fxUtils';

/** Particles, light sprites, blurs, warps and glass/crack overlays. */
export const MOTION_OVERLAY_KINDS: EffectOverlayKind[] = [
  'particles',
  'starfield',
  'lensflare',
  'star',
  'rays',
  'streaks',
  'smear',
  'radialblur',
  'zoomstreaks',
  'spinstreaks',
  'twirl',
  'swirl',
  'bulge',
  'vortex',
  'ripple',
  'cracks',
  'glass',
  'mirror',
  'kaleidoscope',
];

const LIGHT_KINDS = new Set<string>(['particles', 'starfield', 'lensflare', 'star', 'rays', 'streaks', 'spinstreaks', 'zoomstreaks', 'vortex']);

function drawParticles(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const c1 = parseRgb(spec.color ?? '#ffffff');
  const c2 = parseRgb(spec.color2 ?? '#8fd3ff');
  const count = Math.max(1, Math.min(500, Math.round(p.count ?? 40)));
  const kind = p.kind ?? 0;
  const lifetime = Math.max(0.2, p.lifetime ?? 4);
  const speed = p.speed ?? 30;
  const dir = rad(spec.angle ?? p.direction ?? 90);
  const spread = rad(p.spread ?? 40);
  const gravity = p.gravity ?? 300;
  const wind = p.wind ?? 0;
  const swirl = p.swirl ?? 18;
  const baseSize = Math.max(0.2, p.size ?? 1);
  const tint = p.tint ?? 0;
  const lifeVar = clampN(p.lifeVariation ?? 0.2, 0, 1);
  const speedVar = clampN(p.speedVariation ?? 0.5, 0, 1);
  const sizeVar = clampN(p.sizeVariation ?? 0.5, 0, 1);
  const emitter = p.emitter ?? 1;
  const seed = p.seed ?? 0;
  const rng = seededRandom(seed * 3.1 + 1);
  // emitter point
  let ex = w / 2;
  let ey = h / 2;
  if (p.layer !== undefined) {
    // layer emitter
    if (emitter === 0) ey = h * 0.15;
    else if (emitter === 2) {
      ex = w * 0.15;
      ey = h * 0.5;
    } else if (emitter === 3) {
      ex = w * 0.85;
      ey = h * 0.5;
    } else if (emitter === 4) ey = h * 0.85;
    else ex = w / 2;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(ex, ey);
  for (let i = 0; i < count; i++) {
    const rLife = 1 - lifeVar * rng();
    const life = lifetime * rLife;
    const phase = ((time / life + rng()) % 1 + 1) % 1;
    const age = phase * life;
    const a0 = dir + (rng() - 0.5) * spread;
    const sp = speed * (1 - speedVar + rng() * speedVar * 2);
    const sx = (rng() - 0.5) * w * 0.06;
    const sy = (rng() - 0.5) * h * 0.06;
    let x = sx + Math.cos(a0) * sp * age + 0.5 * wind * age * age;
    let y = sy + Math.sin(a0) * sp * age + 0.5 * gravity * age * age;
    if (swirl > 0) {
      const sw = swirl * 0.02 * age;
      const nx = x * Math.cos(sw) - y * Math.sin(sw);
      const ny = x * Math.sin(sw) + y * Math.cos(sw);
      x = nx;
      y = ny;
    }
    const fadeIn = clampN(phase / 0.12, 0, 1);
    const fadeOut = clampN((1 - phase) / 0.35, 0, 1);
    const a = alpha * fadeIn * fadeOut;
    if (a <= 0.01) continue;
    const sz = Math.max(0.8, baseSize * 6 * (1 - sizeVar + rng() * sizeVar * 2) * (0.6 + 0.4 * fadeIn));
    const mixF = clampN(tint + (rng() - 0.5) * 0.3, 0, 1);
    const col = mixRgb(c1, c2, mixF);
    ctx.fillStyle = rgbStr(col, a);
    if (kind === 1) {
      // spark / star
      starPath(ctx, x, y, 4, sz * 1.7, sz * 0.42);
      ctx.fill();
    } else if (kind === 2) {
      ctx.fillRect(x - sz / 2, y - sz / 2, sz, sz);
    } else if (kind === 3) {
      heartPath(ctx, x, y, sz * 2.4);
      ctx.fill();
    } else if (kind === 4) {
      // confetti paper strip
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(age * 6 * (rng() > 0.5 ? 1 : -1) + rng() * 6);
      ctx.fillRect(-sz * 1.4, -sz * 0.5, sz * 2.8, sz);
      ctx.restore();
    } else if (kind === 5) {
      ctx.strokeStyle = rgbStr(col, a);
      ctx.lineWidth = Math.max(1, sz * 0.22);
      ctx.beginPath();
      ctx.arc(x, y, sz, 0, TWO_PI);
      ctx.stroke();
    } else {
      // glowing orb
      ctx.shadowColor = rgbStr(col, a);
      ctx.shadowBlur = sz * 2.2;
      ctx.beginPath();
      ctx.arc(x, y, sz * 0.55, 0, TWO_PI);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  ctx.restore();
}

function drawStarfield(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const c = parseRgb(spec.color ?? '#ffffff');
  const scale = Math.max(0.05, p.scale ?? 1);
  const brightness = clampN(p.brightness ?? 1, 0, 4);
  const ox = p.offsetX ?? 0;
  const oy = p.offsetY ?? 0;
  const drift = (p.drift ?? time * 4) % Math.max(1, w + 40);
  const amount = p.amount !== undefined ? Math.max(4, Math.round(p.amount * 3.5)) : 140;
  const size = p.size ?? 0.5;
  const blocky = Boolean(p.blocky);
  const depth = p.depth ?? 0;
  const rng = seededRandom((spec.seed ?? p.seed ?? 0) * 5.7 + 1);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (p.dark !== undefined) {
    // deep-space nebula glow
    const c2 = parseRgb(spec.color2 ?? '#4a6cff');
    for (let i = 0; i < 4; i++) {
      const gx = rng() * w;
      const gy = rng() * h;
      const gr = Math.max(w, h) * (0.25 + rng() * 0.3) * scale;
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      g.addColorStop(0, rgbStr(c2, alpha * 0.35));
      g.addColorStop(1, rgbStr(c2, 0));
      ctx.fillStyle = g;
      ctx.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
    }
  }
  for (let i = 0; i < amount; i++) {
    let x = rng() * (w + 40) - 20 + ox * 30;
    let y = rng() * h + oy * 30;
    const dep = 0.35 + rng() * 0.9;
    if (depth > 0.01) {
      x += Math.sin(time * 0.2 + i) * depth * 25 * dep;
      y += Math.cos(time * 0.17 + i * 1.3) * depth * 14 * dep;
    }
    if (p.drift !== undefined) y = ((y + drift * dep) % (h + 20)) - 10;
    x = ((x % (w + 40)) + w + 40) % (w + 40) - 20;
    const twinkle = 0.55 + 0.45 * Math.sin(time * (1.2 + rng() * 2.2) + rng() * 9);
    const r = Math.max(0.5, size * (0.5 + rng() * 1.8) * dep * Math.max(0.4, scale) * 1.8);
    const a = clampN(alpha * brightness * twinkle * (0.35 + rng() * 0.65), 0, 1);
    if (p.dark !== undefined) {
      ctx.fillStyle = rgbStr(c, a * 0.9);
    } else {
      ctx.fillStyle = rgbStr(mixRgb(c, [190, 220, 255, 1], rng() * 0.5), a);
    }
    if (blocky) {
      ctx.fillRect(x - r / 2, y - r / 2, r, r);
    } else {
      ctx.shadowColor = rgbStr(c, a);
      ctx.shadowBlur = r * 2.4;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, TWO_PI);
      ctx.fill();
      ctx.shadowBlur = 0;
      if (r > 1.6) {
        ctx.strokeStyle = rgbStr(c, a * 0.5);
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(x - r * 2.4, y);
        ctx.lineTo(x + r * 2.4, y);
        ctx.moveTo(x, y - r * 2.4);
        ctx.lineTo(x, y + r * 2.4);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawFlare(ctx: CanvasRenderingContext2D, cx: number, cy: number, R: number, col: [number, number, number, number], alpha: number, points: number, shine: number): void {
  // outer glow
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.1);
  g.addColorStop(0, rgbStr(col, alpha));
  g.addColorStop(0.25, rgbStr(col, alpha * 0.55));
  g.addColorStop(0.6, rgbStr(col, alpha * 0.14));
  g.addColorStop(1, rgbStr(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 1.1, 0, TWO_PI);
  ctx.fill();
  // bright core
  ctx.fillStyle = rgbStr([255, 255, 255, 1], alpha * 0.95);
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(1, R * 0.14), 0, TWO_PI);
  ctx.fill();
  // star spikes
  const n = Math.max(3, Math.round(points));
  starPath(ctx, cx, cy, n, R * 1.25, Math.max(1, R * 0.05));
  ctx.fillStyle = rgbStr(col, alpha * (0.45 + shine * 0.25));
  ctx.fill();
  // anamorphic streak
  const sw = R * 2.4;
  const sg = ctx.createLinearGradient(cx - sw, cy, cx + sw, cy);
  sg.addColorStop(0, rgbStr(col, 0));
  sg.addColorStop(0.5, rgbStr([255, 255, 255, 1], alpha * 0.75));
  sg.addColorStop(1, rgbStr(col, 0));
  ctx.fillStyle = sg;
  ctx.fillRect(cx - sw, cy - Math.max(1, R * 0.035), sw * 2, Math.max(1.5, R * 0.07));
  // halo ring
  ctx.strokeStyle = rgbStr(col, alpha * 0.35);
  ctx.lineWidth = Math.max(1, R * 0.05);
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.62, 0, TWO_PI);
  ctx.stroke();
}

function drawLensflare(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const col = parseRgb(spec.color ?? '#ffe9b0');
  const cx = (spec.x ?? p.cx ?? 0.5) * w;
  const cy = (spec.y ?? p.cy ?? 0.5) * h;
  const R = Math.max(w, h) * 0.16 * Math.max(0.1, p.radius ?? 1);
  const points = p.points ?? 6;
  const shine = clampN(p.shine ?? 0.5, -1, 1);
  ctx.save();
  ctx.globalCompositeOperation = p.blend !== undefined ? blendMode(p.blend) : 'lighter';
  drawFlare(ctx, cx, cy, R, col, alpha, points, shine);
  // ghosts along the optical axis through the frame center
  const fx = w / 2;
  const fy = h / 2;
  const rng = seededRandom((p.seed ?? 0) + 7);
  for (let i = 1; i <= 5; i++) {
    const t = -0.35 - i * 0.28 + rng() * 0.16;
    const gx = cx + (fx - cx) * (1 - t) * 1.2;
    const gy = cy + (fy - cy) * (1 - t) * 1.2;
    const gr = R * (0.12 + rng() * 0.34);
    const gg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
    gg.addColorStop(0, rgbStr(col, alpha * 0.3));
    gg.addColorStop(0.8, rgbStr(mixRgb(col, [120, 170, 255, 1], 0.5), alpha * 0.18));
    gg.addColorStop(1, rgbStr(col, 0));
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(gx, gy, gr, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = rgbStr(col, alpha * 0.22);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

function drawStar(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const col = parseRgb(spec.color ?? '#ffe9b0');
  const cx = (spec.x ?? 0.5) * w;
  const cy = (spec.y ?? 0.5) * h;
  const R = Math.max(w, h) * 0.22 * Math.max(0.05, p.radius ?? 0.3);
  const style = spec.style ?? 0;
  ctx.save();
  ctx.globalCompositeOperation = blendMode(p.blend ?? 2);
  if (style === 1) {
    // four point sparkle
    ctx.fillStyle = rgbStr(col, alpha);
    ctx.beginPath();
    ctx.moveTo(cx, cy - R);
    ctx.quadraticCurveTo(cx + R * 0.08, cy - R * 0.08, cx + R, cy);
    ctx.quadraticCurveTo(cx + R * 0.08, cy + R * 0.08, cx, cy + R);
    ctx.quadraticCurveTo(cx - R * 0.08, cy + R * 0.08, cx - R, cy);
    ctx.quadraticCurveTo(cx - R * 0.08, cy - R * 0.08, cx, cy - R);
    ctx.fill();
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 0.5);
    g.addColorStop(0, rgbStr([255, 255, 255, 1], alpha));
    g.addColorStop(1, rgbStr(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.5, 0, TWO_PI);
    ctx.fill();
  } else {
    drawFlare(ctx, cx, cy, R * 0.85, col, alpha, p.points ?? 5, p.shine ?? 0.3);
  }
  ctx.restore();
}

function drawRays(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const col = parseRgb(spec.color ?? '#ffe9b0');
  const cx = (spec.x ?? 0.5) * w;
  const cy = (spec.y ?? 0.5) * h;
  const count = Math.max(2, Math.min(120, Math.round(p.count ?? 12)));
  const width = clampN(p.width ?? 0.5, 0.02, 1);
  const reach = Math.max(0.1, p.reach ?? 1);
  const style = styleOf(p.style ?? 0);
  const maxR = Math.hypot(w, h) * reach;
  const baseAng = rad((spec.angle ?? 0) - 90);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (style === 2) {
    // parallel god rays
    const diag = Math.hypot(w, h) * 1.4;
    ctx.translate(w / 2, h / 2);
    ctx.rotate(baseAng + Math.PI / 4);
    const period = diag / count;
    for (let i = 0; i < count; i++) {
      const x = -diag / 2 + i * period;
      const g = ctx.createLinearGradient(0, -diag / 2, 0, diag / 2);
      g.addColorStop(0, rgbStr(col, 0));
      g.addColorStop(0.5, rgbStr(col, alpha * (0.35 + hash1(i, 3) * 0.5)));
      g.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x, -diag / 2, period * width * 0.9, diag);
    }
    ctx.restore();
    return;
  }
  const full = style === 0 || style === 1;
  const halfSpan = full ? Math.PI : Math.PI * 0.45;
  for (let i = 0; i < count; i++) {
    const a =
      style === 1
        ? baseAng + (i / count) * Math.PI * (i % 2 ? 0.55 : 1) * (hash1(i, 5) > 0.5 ? 1 : 0.75) * 0.45
        : (i / count) * TWO_PI + hash1(i, 9) * 0.3;
    const half = (width * Math.PI) / count;
    const len = maxR * (0.65 + hash1(i, 1) * 0.35) * (p.threshold !== undefined ? 0.7 + (p.threshold ?? 0.6) * 0.4 : 1);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, len);
    const rayA = alpha * (0.45 + hash1(i, 2) * 0.5);
    g.addColorStop(0, rgbStr(col, rayA));
    g.addColorStop(0.55, rgbStr(col, rayA * 0.5));
    g.addColorStop(1, rgbStr(col, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a - half) * len, cy + Math.sin(a - half) * len);
    ctx.lineTo(cx + Math.cos(a + half) * len, cy + Math.sin(a + half) * len);
    ctx.closePath();
    ctx.fill();
  }
  void cx;
  void cy;
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR * 0.35);
  core.addColorStop(0, rgbStr(col, alpha * 0.55));
  core.addColorStop(1, rgbStr(col, 0));
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, maxR * 0.35, 0, TWO_PI);
  ctx.fill();
  void full;
  void halfSpan;
  ctx.restore();
}

function styleOf(v: number): number {
  return Math.max(0, Math.round(v));
}

function drawStreaks(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const col = spec.color ? parseRgb(spec.color) : [255, 255, 255, 1];
  const angle = rad(spec.angle ?? 0);
  const reach = Math.max(10, p.reach ?? 120);
  const strips = Boolean(p.strips);
  const count = strips ? Math.max(2, Math.min(60, Math.round(p.count ?? 10))) : 56;
  const phase = p.phase ?? 0;
  const diag = Math.hypot(w, h) * 1.2;
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(angle);
  ctx.globalCompositeOperation = 'lighter';
  const rng = seededRandom((p.seed ?? 0) + 11);
  if (strips) {
    const span = diag * 1.1;
    const gap = span / count;
    for (let i = 0; i < count; i++) {
      const y = -span / 2 + i * gap + (rng() - 0.5) * gap * 0.4;
      const len = reach * (0.4 + rng() * 0.8);
      const x = ((phase * 0.7 + rng()) % 1 + 1) % 1 * (span * 1.4) - span * 0.7;
      const g = ctx.createLinearGradient(x - len / 2, 0, x + len / 2, 0);
      g.addColorStop(0, rgbStr(col, 0));
      g.addColorStop(0.5, rgbStr(col, alpha * (0.5 + rng() * 0.5)));
      g.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x - len / 2, y, len, Math.max(1.2, gap * 0.16));
    }
  } else {
    for (let i = 0; i < count; i++) {
      const len = reach * (0.25 + rng() * 0.9);
      const y = (rng() - 0.5) * diag;
      const x0 = ((phase * (0.4 + rng() * 0.6) + rng()) % 1 + 1) % 1 * diag - diag / 2;
      const g = ctx.createLinearGradient(x0, y, x0 + len, y);
      g.addColorStop(0, rgbStr(col, 0));
      g.addColorStop(0.5, rgbStr(col, alpha * (0.3 + rng() * 0.7)));
      g.addColorStop(1, rgbStr(col, 0));
      ctx.fillStyle = g;
      ctx.fillRect(x0, y, len, 1 + rng() * 2.4);
    }
  }
  ctx.restore();
}

function drawSmear(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const col = spec.color ? parseRgb(spec.color) : [255, 255, 255, 1];
  const len = Math.max(8, p.length ?? 40);
  const ang = rad(spec.angle ?? 0);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(ang);
  ctx.globalCompositeOperation = 'lighter';
  const layers = 7;
  for (let i = layers - 1; i >= 0; i--) {
    const k = i / layers;
    const l = len * (0.5 + (1 - k) * 0.5);
    const x = -l / 2 + (k - 0.5) * len * 0.3;
    const hh = h * (0.5 + k * 0.45);
    const g = ctx.createLinearGradient(x, 0, x + l, 0);
    g.addColorStop(0, rgbStr(col, 0));
    g.addColorStop(0.55, rgbStr(col, alpha * 0.22 * (1 - k * 0.5)));
    g.addColorStop(1, rgbStr(col, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x, -hh / 2, l, hh);
  }
  ctx.restore();
}

function radialStreaks(e: OverlayEnv, mode: 'radial' | 'zoom'): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const col = spec.color ? parseRgb(spec.color) : [255, 255, 255, 1];
  const cx = (spec.x ?? 0.5) * w;
  const cy = (spec.y ?? 0.5) * h;
  const zoom = clampN(p.zoom ?? 0.2, 0.02, 2);
  const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
  const rng = seededRandom((p.seed ?? 0) + 21);
  const n = mode === 'zoom' ? 90 : 48;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const a = rng() * TWO_PI;
    const r0 = maxR * (mode === 'zoom' ? 0.12 + rng() * 0.35 : 0.2 + rng() * 0.5);
    const r1 = Math.min(maxR * 1.25, r0 + maxR * zoom * (0.35 + rng() * 0.75));
    const g = ctx.createLinearGradient(Math.cos(a) * r0, Math.sin(a) * r0, Math.cos(a) * r1, Math.sin(a) * r1);
    const aa = alpha * (0.35 + rng() * 0.65);
    g.addColorStop(0, rgbStr(col, mode === 'zoom' ? aa * 0.2 : aa));
    g.addColorStop(0.7, rgbStr(col, aa * 0.7));
    g.addColorStop(1, rgbStr(col, 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = Math.max(0.8, (mode === 'zoom' ? 1 : 1.6) + rng() * 2.2 * zoom * 4);
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }
  // central haze
  const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, maxR * 0.75);
  halo.addColorStop(0, rgbStr(col, alpha * 0.28));
  halo.addColorStop(0.5, rgbStr(col, alpha * 0.1));
  halo.addColorStop(1, rgbStr(col, 0));
  ctx.fillStyle = halo;
  ctx.fillRect(-maxR * 1.4, -maxR * 1.4, maxR * 2.8, maxR * 2.8);
  ctx.restore();
}

function drawSpinStreaks(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const col = spec.color ? parseRgb(spec.color) : [255, 255, 255, 1];
  const cx = (spec.x ?? 0.5) * w;
  const cy = (spec.y ?? 0.5) * h;
  const sweep = clampN(p.sweep ?? 15, 1, 360);
  const sweepRad = rad(Math.min(359, sweep));
  const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
  const rng = seededRandom((spec.seed ?? 0) + 3);
  const n = 54;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(time * 0.25);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const r = maxR * (0.16 + rng() * 0.9);
    const start = rng() * TWO_PI;
    const len = sweepRad * (0.35 + rng() * 0.65);
    const aa = alpha * (0.3 + rng() * 0.7);
    ctx.strokeStyle = rgbStr(col, aa * 0.75);
    ctx.lineWidth = Math.max(1, 1 + rng() * 3.4 * (sweep / 60));
    ctx.beginPath();
    ctx.arc(0, 0, r, start, start + len);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTwirl(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const cx = (spec.x ?? 0.5) * w;
  const cy = (spec.y ?? 0.5) * h;
  const strength = p.strength ?? 120;
  const radiusFrac = Math.max(0.02, p.radius ?? 0.5);
  const R = radiusFrac * Math.max(w, h);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = rgba(spec.color ?? '#ffffff', alpha * 0.85);
  const rings = 16;
  for (let i = 0; i < rings; i++) {
    const rr = ((i + 0.5) / rings) * Math.min(R, Math.hypot(w, h) * 0.75);
    const twist = rad(strength) * (1 - Math.min(1, rr / R)) * (1 - Math.min(1, rr / R));
    const steps = 40;
    ctx.lineWidth = 1 + (i % 3) * 0.6;
    ctx.globalAlpha = 0.35 + 0.65 * (i / rings);
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const ang = t * TWO_PI + twist;
      const r2 = rr * (0.55 + 0.45 * t);
      const x = Math.cos(ang) * r2;
      const y = Math.sin(ang) * r2;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawSwirl(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const density = Math.max(4, Math.min(60, Math.round(p.density ?? 24)));
  const exp = p.expansion ?? 40;
  const sway = Boolean(p.sway);
  const swayAmp = p.swayAmount ?? 0.2;
  const swaySpeed = p.swaySpeed ?? 1;
  const cx = w / 2;
  const cy = h / 2;
  const maxR = Math.hypot(w, h) * 0.62;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const rng = seededRandom((p.seed ?? 0) + 13);
  for (let i = 0; i < density; i++) {
    const baseA = (i / density) * TWO_PI + rng() * 0.4;
    const steps = 26;
    const amp = exp * 0.0012;
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const r = t * maxR;
      let a = baseA + amp * 40 * Math.pow(t, 1.3) * (p.falloff ?? 1) + (p.sway ? Math.sin(time * swaySpeed + t * 6 + i) * swayAmp * 0.6 * t : 0);
      if (p.sway) a += Math.sin(time * swaySpeed * 0.7 + i) * 0.08;
      const x = cx + Math.cos(a) * r * (1 + t * 0.1);
      const y = cy + Math.sin(a) * r;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, maxR);
    g.addColorStop(0, rgba(spec.color ?? '#ffffff', alpha * 0.12));
    g.addColorStop(0.6, rgba(spec.color ?? '#ffffff', alpha * 0.55));
    g.addColorStop(1, rgba(spec.color ?? '#ffffff', alpha * 0.15));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1.2 + (i % 4) * 0.4;
    ctx.stroke();
  }
  ctx.restore();
}

function drawBulge(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const cx = (spec.x ?? 0.5) * w;
  const cy = (spec.y ?? 0.5) * h;
  const amount = clampN(p.amount ?? 0.5, -3, 3);
  const radiusPx = Math.max(8, (p.radius ?? 0.3) * Math.min(w, h));
  const feather = clampN(p.feather ?? 0.35, 0.05, 1);
  const R = radiusPx * (1 + feather);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rgba(spec.color ?? '#ffffff', alpha);
  const rings = 7;
  for (let i = 1; i <= rings; i++) {
    const base = (i / rings) * R * 0.85;
    ctx.beginPath();
    const steps = 56;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      let ang = t * TWO_PI + rad(spec.angle ?? 0);
      let r = base;
      if (p.squeeze) {
        // lens squeeze: pull rings toward the horizontal axis based on amount
        const pull = clampN(amount * 0.2, -0.6, 0.6);
        r *= 1 + pull * (0.5 - 0.5 * Math.cos(ang)) * 0.5;
        ang = ang * (1 + pull * 0.15);
      } else {
        const k = base / R;
        const scale = 1 - amount * 0.22 * Math.sin(Math.PI * clampN(k, 0, 1)) * (1 - feather * 0.5);
        r = base * Math.max(0.25, scale);
      }
      const x = cx + Math.cos(ang) * r * (p.stretch ? 1 : 1);
      const y = cy + Math.sin(ang) * r;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.lineWidth = 1 + (i % 3) * 0.5;
    ctx.globalAlpha = 0.3 + 0.7 * (i / rings);
    ctx.stroke();
  }
  ctx.restore();
}

function drawVortex(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const cx = (spec.x ?? 0.5) * w;
  const cy = (spec.y ?? 0.5) * h;
  const R = Math.max(0.05, p.radius ?? 0.3) * Math.hypot(w, h) * 1.3;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalCompositeOperation = 'lighter';
  ctx.rotate(time * 0.35);
  const arms = 22;
  for (let i = 0; i < arms; i++) {
    const base = (i / arms) * TWO_PI;
    const steps = 30;
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, rgba(spec.color ?? '#ffffff', 0));
    g.addColorStop(0.25, rgba(spec.color ?? '#ffffff', alpha * 0.7));
    g.addColorStop(1, rgba(spec.color ?? '#ffffff', 0));
    ctx.strokeStyle = g;
    ctx.lineWidth = 1 + (i % 4) * 0.7;
    ctx.beginPath();
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const a = base + t * Math.PI * 1.9;
      const r = t * R;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function drawRipple(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const cx = (spec.x ?? 0.5) * w;
  const cy = (spec.y ?? 0.5) * h;
  const col = rgba(spec.color ?? '#ffffff', 1);
  const maxR = Math.hypot(Math.max(cx, w - cx), Math.max(cy, h - cy));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = col;
  if (p.wave) {
    // linear wave interference
    const spacing = Math.max(6, p.spacing ?? 20);
    const mag = p.magnitude ?? 6;
    const warp = rad(p.warp ?? 90);
    const ang = rad(spec.angle ?? 0);
    ctx.rotate(ang);
    const diag = Math.hypot(w, h);
    ctx.rotate(warp);
    for (let y = -diag / 2; y <= diag / 2; y += spacing) {
      ctx.beginPath();
      for (let s = 0; s <= 40; s++) {
        const t = s / 40;
        const x = -diag / 2 + t * diag;
        const wave = Math.sin(t * 14 + y * 0.05 + (p.phase ?? 0) * 3) * mag * Math.exp(-(p.damping ?? 0) * Math.abs(y) * 0.01);
        if (s === 0) ctx.moveTo(x, y + wave);
        else ctx.lineTo(x, y + wave);
      }
      ctx.globalAlpha = alpha * 0.8;
      ctx.lineWidth = (p.frequency ?? 1) * 1.2;
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  if (p.ring) {
    const freq = Math.max(1, p.frequency ?? 2);
    const R = Math.max(0.05, p.radius ?? 0.3) * maxR;
    const rings = 5;
    for (let i = 0; i < rings; i++) {
      const phase = (((p.phase ?? 0) + i / rings) % 1 + 1) % 1;
      const r = phase * R;
      ctx.globalAlpha = alpha * (1 - phase) * 0.95;
      ctx.lineWidth = 1.5 + (p.strength ?? 1) * 0.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, TWO_PI);
      ctx.stroke();
    }
    void freq;
    void time;
  } else {
    const spacing = Math.max(8, p.wavelength ?? 30);
    const amp = p.amplitude ?? 5;
    const count = Math.min(40, Math.ceil(maxR / spacing));
    for (let i = 1; i <= count; i++) {
      const base = i * spacing;
      ctx.beginPath();
      for (let s = 0; s <= 56; s++) {
        const a = (s / 56) * TWO_PI;
        const r = base + Math.sin(a * 6 + (p.phase ?? 0) * 8 + i * 0.8) * amp * Math.sin((i / count) * Math.PI);
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.globalAlpha = alpha * (0.25 + 0.75 * (1 - i / count));
      ctx.lineWidth = 1.1 + (i % 3) * 0.4;
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCracks(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const ix = spec.x !== undefined && (spec.x !== 0 || (spec.y ?? 0) !== 0) ? spec.x * w : w / 2;
  const iy = spec.y !== undefined && (spec.x ?? 0) !== 0 ? spec.y * h : h / 2;
  const eq = spec.x === 0 && (spec.y ?? 0) === 0;
  const px = eq ? w / 2 : ix;
  const py = eq ? h / 2 : iy;
  const progress = clampN(p.progress ?? 0.4, 0, 1);
  const cracks = Math.max(3, Math.min(24, Math.round(p.cracks ?? 8)));
  const width = clampN(p.crackWidth ?? 1.5, 0.3, 6);
  const pieces = Math.max(3, Math.min(20, Math.round(p.pieces ?? 8)));
  const seed = p.seed ?? 0;
  const maxR = Math.hypot(w, h) * 0.55 * (0.4 + progress * 0.8);
  const rng = seededRandom(seed * 7.3 + 3);
  ctx.save();
  const drawCrack = (x0: number, y0: number, ang: number, len: number, lw: number, a: number) => {
    let x = x0;
    let y = y0;
    let a0 = ang;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = Math.max(4, Math.round(len / 18));
    for (let s = 0; s < segs; s++) {
      a0 += (rng() - 0.5) * 0.8;
      const step = len / segs;
      x += Math.cos(a0) * step;
      y += Math.sin(a0) * step;
      ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(0,0,0,${(a * 0.7).toFixed(3)})`;
    ctx.lineWidth = lw + 1.6;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${a.toFixed(3)})`;
    ctx.lineWidth = lw;
    ctx.stroke();
    return [x, y] as [number, number];
  };
  // radial cracks
  for (let i = 0; i < cracks; i++) {
    const ang = (i / cracks) * TWO_PI + rng() * 0.5;
    const len = maxR * (0.45 + rng() * 0.65);
    const [ex, ey] = drawCrack(px, py, ang, len, width * (0.7 + rng() * 0.6), alpha);
    if (len > maxR * 0.5) {
      const bAng = ang + (rng() > 0.5 ? 0.9 : -0.9);
      drawCrack(px + Math.cos(ang) * len * 0.55, py + Math.sin(ang) * len * 0.55, bAng, len * 0.4, width * 0.7, alpha * 0.85);
    }
    void ex;
    void ey;
  }
  // concentric fracture arcs
  for (let k = 1; k <= pieces; k++) {
    const rr = (k / pieces) * maxR * 0.85;
    const a0 = rng() * TWO_PI;
    const a1 = a0 + Math.PI * (0.35 + rng() * 0.8) * progress;
    ctx.beginPath();
    for (let s = 0; s <= 12; s++) {
      const a = a0 + ((a1 - a0) * s) / 12;
      const r = rr * (0.92 + rng() * 0.16);
      const x = px + Math.cos(a) * r;
      const y = py + Math.sin(a) * r;
      if (s === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      if (rng() < 0.25 && k < pieces) {
        drawCrack(x, y, a + Math.PI / 2 + (rng() - 0.5) * 0.6, maxR * 0.2 * progress, width * 0.55, alpha * 0.8);
      }
    }
    ctx.strokeStyle = `rgba(0,0,0,${(alpha * 0.6).toFixed(3)})`;
    ctx.lineWidth = width * 1.2 + 1.2;
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${(alpha * 0.9).toFixed(3)})`;
    ctx.lineWidth = width * 0.8;
    ctx.stroke();
  }
  // debris flecks
  const debris = Math.max(0, Math.round(p.debris ?? 15));
  for (let i = 0; i < debris; i++) {
    const a = rng() * TWO_PI;
    const d = maxR * (0.15 + rng() * 0.55);
    const s = 2 + rng() * 5;
    ctx.fillStyle = `rgba(255,255,255,${(alpha * (0.35 + rng() * 0.5)).toFixed(3)})`;
    ctx.save();
    ctx.translate(px + Math.cos(a) * d, py + Math.sin(a) * d);
    ctx.rotate(a);
    polygonPath(ctx, [
      [-s, -s * 0.4],
      [s, -s * 0.6],
      [s * 0.3, s * 0.7],
    ]);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function drawGlass(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const colStr = spec.color ?? '#bfe6ff';
  const col = parseRgb(colStr);
  const ang = rad(spec.angle ?? 135);
  const tint = clampN(p.tint ?? 0.1, 0, 1);
  const highlight = clampN(p.highlight ?? 0.7, 0, 1.5);
  const frost = clampN(p.frost ?? 0, 0, 2);
  const liquid = Boolean(p.liquid);
  const ev = p.evolution ?? time * 0.3;
  ctx.save();
  // tinted glass pane
  const g = ctx.createLinearGradient(w / 2 - Math.cos(ang) * w, h / 2 - Math.sin(ang) * h, w / 2 + Math.cos(ang) * w, h / 2 + Math.sin(ang) * h);
  g.addColorStop(0, rgbStr(col, alpha * (0.45 + tint * 0.4)));
  g.addColorStop(0.45, rgbStr(col, alpha * 0.16));
  g.addColorStop(0.55, rgbStr([255, 255, 255, 1], alpha * 0.3 * highlight));
  g.addColorStop(0.7, rgbStr(col, alpha * 0.12));
  g.addColorStop(1, rgbStr(col, alpha * (0.35 + tint * 0.3)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // inner highlight border
  ctx.strokeStyle = rgbStr([255, 255, 255, 1], alpha * 0.55 * Math.min(1, highlight + 0.2));
  ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.012);
  const inset = Math.max(2, Math.min(w, h) * 0.025);
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(inset, inset, w - inset * 2, h - inset * 2, 10) : ctx.rect(inset, inset, w - inset * 2, h - inset * 2);
  ctx.stroke();
  // diagonal sheen streaks
  ctx.globalCompositeOperation = 'lighter';
  const sheenCount = 2 + Math.round(highlight * 2);
  for (let i = 0; i < sheenCount; i++) {
    const x = w * (0.12 + i * 0.26 + 0.05 * Math.sin(ev + i));
    const sw = w * (0.035 + 0.02 * Math.sin(ev * 0.7 + i * 2));
    const sg = ctx.createLinearGradient(x, 0, x + sw, 0);
    sg.addColorStop(0, rgbStr([255, 255, 255, 1], 0));
    sg.addColorStop(0.5, rgbStr([255, 255, 255, 1], alpha * 0.4 * highlight));
    sg.addColorStop(1, rgbStr([255, 255, 255, 1], 0));
    ctx.save();
    ctx.transform(1, 0, -0.5, 1, h * 0.5, 0);
    ctx.fillStyle = sg;
    ctx.fillRect(x, 0, sw, h * 1.2);
    ctx.restore();
  }
  if (frost > 0.02) {
    const rng = seededRandom((p.seed ?? 0) + 17);
    const n = Math.min(700, Math.round(frost * 260));
    ctx.fillStyle = rgbStr([255, 255, 255, 1], alpha * 0.45);
    for (let i = 0; i < n; i++) {
      const r = 0.6 + rng() * 2.2;
      ctx.fillRect(rng() * w, rng() * h, r, r);
    }
  }
  if (liquid) {
    ctx.strokeStyle = rgbStr([255, 255, 255, 1], alpha * 0.28);
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      for (let s = 0; s <= 24; s++) {
        const t = s / 24;
        const x = t * w;
        const y = h * ((i + 0.5) / 6) + Math.sin(t * 8 + ev * 2 + i * 1.3) * h * 0.035;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawMirror(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha } = e;
  const cx = (spec.x ?? 0.5) * w;
  const cy = (spec.y ?? 0.5) * h;
  const ang = rad(spec.angle ?? 0);
  const col = spec.color ? parseRgb(spec.color) : [255, 255, 255, 1];
  const style = spec.style ?? 0;
  const offset = p.offset ?? 0;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  const diag = Math.hypot(w, h) * 1.2;
  // mirror seam glow
  ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(-diag / 2, 0, diag / 2, 0);
  g.addColorStop(0, rgbStr(col, 0));
  g.addColorStop(0.5, rgbStr(col, alpha * (style === 1 ? 0.85 : 0.55)));
  g.addColorStop(1, rgbStr(col, 0));
  ctx.strokeStyle = g;
  ctx.lineWidth = style === 1 ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.moveTo(-diag / 2, offset * 20);
  ctx.lineTo(diag / 2, offset * 20);
  ctx.stroke();
  // reflection fade on one half
  const half = ctx.createLinearGradient(0, 0, 0, diag * 0.42);
  half.addColorStop(0, rgbStr(col, alpha * 0.42));
  half.addColorStop(0.4, rgbStr(col, alpha * 0.14));
  half.addColorStop(1, rgbStr(col, 0));
  ctx.fillStyle = half;
  ctx.fillRect(-diag / 2, 0, diag, diag * 0.42);
  // mirrored chevrons
  ctx.strokeStyle = rgbStr(col, alpha * 0.75);
  ctx.lineWidth = 1.4;
  const count = 5;
  for (let i = 0; i < count; i++) {
    const yy = 24 + i * 22;
    const s = 8 + i * 3;
    ctx.beginPath();
    ctx.moveTo(-s, yy + s * 0.6);
    ctx.lineTo(0, yy);
    ctx.lineTo(s, yy + s * 0.6);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';
  if (style === 1) {
    // edge-to-edge shine sweep
    const sweep = ctx.createLinearGradient(-diag / 2, -diag / 4, diag / 2, diag / 4);
    sweep.addColorStop(0, rgbStr(col, 0));
    sweep.addColorStop(0.5, rgbStr(col, alpha * 0.3));
    sweep.addColorStop(1, rgbStr(col, 0));
    ctx.fillStyle = sweep;
    ctx.fillRect(-diag / 2, -diag / 2, diag, diag);
  }
  ctx.restore();
}

function drawKaleidoscope(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const cx = (spec.x ?? 0.5) * w;
  const cy = (spec.y ?? 0.5) * h;
  const segments = Math.max(2, Math.min(24, Math.round(p.segments ?? 6)));
  const R = Math.hypot(w, h) * 0.45;
  const rot = rad(spec.angle ?? 0) + time * 0.12;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalCompositeOperation = 'lighter';
  const hueStep = 360 / segments;
  for (let s = 0; s < segments; s++) {
    ctx.save();
    ctx.rotate(rot + (s * TWO_PI) / segments);
    const hue = (s * hueStep + time * 20) % 360;
    const col = `hsl(${hue.toFixed(0)} 85% 62%)`;
    for (let layer = 0; layer < 3; layer++) {
      const rr = R * (0.3 + layer * 0.25);
      const a = alpha * (0.75 - layer * 0.18);
      ctx.fillStyle = rgba(col, a * 0.45);
      ctx.strokeStyle = rgba(col, a);
      ctx.lineWidth = 1.4 + layer * 0.5;
      // petal
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(rr * 0.55, rr * (0.18 + layer * 0.08), rr, 0);
      ctx.quadraticCurveTo(rr * 0.55, -rr * (0.18 + layer * 0.08), 0, 0);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, rr * 0.32, -Math.PI / 8, Math.PI / 8);
      ctx.stroke();
    }
    if (p.mirror) {
      ctx.scale(1, -1);
      ctx.fillStyle = rgba(col, alpha * 0.25);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(R * 0.3, R * 0.2, R * 0.45, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
  const core = ctx.createRadialGradient(0, 0, 0, 0, 0, R * 0.3);
  core.addColorStop(0, `rgba(255,255,255,${(alpha * 0.55).toFixed(3)})`);
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, R * 0.3, 0, TWO_PI);
  ctx.fill();
  ctx.restore();
}

export function drawMotionOverlay(e: OverlayEnv): boolean {
  const { ctx } = e;
  if (LIGHT_KINDS.has(e.spec.kind) && e.spec.kind !== 'particles' && e.spec.kind !== 'starfield') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.restore();
  }
  switch (e.spec.kind) {
    case 'particles':
      drawParticles(e);
      return true;
    case 'starfield':
      drawStarfield(e);
      return true;
    case 'lensflare':
      drawLensflare(e);
      return true;
    case 'star':
      drawStar(e);
      return true;
    case 'rays':
      drawRays(e);
      return true;
    case 'streaks':
      drawStreaks(e);
      return true;
    case 'smear':
      drawSmear(e);
      return true;
    case 'radialblur':
      radialStreaks(e, 'radial');
      return true;
    case 'zoomstreaks':
      radialStreaks(e, 'zoom');
      return true;
    case 'spinstreaks':
      drawSpinStreaks(e);
      return true;
    case 'twirl':
      drawTwirl(e);
      return true;
    case 'swirl':
      drawSwirl(e);
      return true;
    case 'bulge':
      drawBulge(e);
      return true;
    case 'vortex':
      drawVortex(e);
      return true;
    case 'ripple':
      drawRipple(e);
      return true;
    case 'cracks':
      drawCracks(e);
      return true;
    case 'glass':
      drawGlass(e);
      return true;
    case 'mirror':
      drawMirror(e);
      return true;
    case 'kaleidoscope':
      drawKaleidoscope(e);
      return true;
    default:
      return false;
  }
}

void hash2;
void heartPath;
void styleOf;
