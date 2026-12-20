import { clamp, hash01, lerp, waveValue, type EffectRepeatCopy, type FxContext } from './effectState';

const TWO_PI = Math.PI * 2;

function applyRange(copy: EffectRepeatCopy, i: number, n: number, ctx: FxContext, f: number): EffectRepeatCopy {
  const t01 = n <= 1 ? 0 : i / n;
  const rp = ctx.pt('rangePosition', [0, 0]);
  const rs = ctx.n('rangeScale', 1);
  const rr = ctx.n('rangeRotation', 0);
  const ro = ctx.n('rangeOpacity', 1);
  copy.dx += rp[0] * t01 * f;
  copy.dy += rp[1] * t01 * f;
  copy.scale = (copy.scale ?? 1) * lerp(1, rs, t01);
  copy.rot += rr * t01;
  copy.opacity *= lerp(1, ro, t01);
  return copy;
}

function pushCopies(ctx: FxContext, n: number, build: (i: number, total: number) => EffectRepeatCopy | null): void {
  const total = clamp(Math.round(n), 0, 24);
  for (let i = 1; i <= total; i++) {
    const copy = build(i, total);
    if (copy) ctx.addCopy(applyRange(copy, i, total, ctx, ctx.factor));
  }
}

/** Move / Transform (18) + Repeat (9) handlers. */
export function applyMoveRepeatHandlers(ctx: FxContext): boolean {
  const st = ctx.state;
  const f = ctx.factor;
  const t = ctx.t;
  const lt = ctx.lt;
  const dur = ctx.dur;

  switch (ctx.slug) {
    // ======================= MOVE / TRANSFORM =======================
    case 'autoshake': {
      const mag = ctx.n('magnitude', 50);
      const freq = ctx.n('frequency', 2);
      const seed = ctx.n('seed', 0);
      const ev = ctx.n('evolution', 0);
      const amp = clamp(mag, 0, 2000) * 0.085 * f;
      st.dx += (Math.sin((t + ev) * freq * 2.1 + seed) * 0.6 + Math.sin((t + ev) * freq * 3.7 + seed * 2) * 0.4) * amp;
      st.dy += (Math.cos((t + ev) * freq * 1.9 + seed + 1) * 0.6 + Math.sin((t + ev) * freq * 4.3 + seed) * 0.4) * amp;
      st.dRotation += Math.sin((t + ev) * freq * 1.3 + seed) * clamp(mag, 0, 200) * 0.012 * f;
      return true;
    }
    case 'randomdisplace': {
      const mag = ctx.n('magnitude', 50);
      const ev = ctx.n('evolution', 0) + t * ctx.n('speed', 1);
      const seed = ctx.n('seed', 0);
      const scatter = ctx.n('scatter', 0.5);
      const step = Math.floor(ev * 8);
      st.dx += (hash01(step * 3.3 + seed * 17) - 0.5) * mag * (0.1 + scatter * 0.1) * f;
      st.dy += (hash01(step * 7.1 + seed * 17 + 4) - 0.5) * mag * (0.1 + scatter * 0.1) * f;
      st.dRotation += (hash01(step * 1.9 + seed * 17) - 0.5) * mag * 0.025 * f;
      return true;
    }
    case 'randomjitter': {
      const ang = (ctx.n('angle', 45) * Math.PI) / 180;
      const freq = clamp(ctx.n('frequency', 30), 1, 60);
      const mag = ctx.n('magnitude', 25);
      const seed = ctx.n('seed', 0);
      const step = Math.floor(t * freq);
      const jx = (hash01(step * 3.1 + seed * 31) - 0.5) * mag * 0.34 * f;
      const jy = (hash01(step * 5.9 + seed * 31 + 7) - 0.5) * mag * 0.34 * f;
      st.dx += jx * Math.cos(ang) - jy * Math.sin(ang);
      st.dy += jx * Math.sin(ang) + jy * Math.cos(ang);
      st.dRotation += (hash01(step * 2.3 + seed * 31) - 0.5) * mag * 0.03 * f;
      return true;
    }
    case 'oscillate': {
      const dir = ctx.legacy ? 0 : ctx.choice('direction', 0);
      const ang = (ctx.n('angle', 45) * Math.PI) / 180;
      const freq = ctx.n('frequency', 2);
      const mag = clamp(ctx.n('magnitude', 25), 0, 4000);
      const w = waveValue(TWO_PI * (t * freq + ctx.n('phase', 0)), ctx.choice('wave', 0) === 1);
      if (dir === 1) {
        st.dScale += w * mag * 0.07 * f;
      } else if (dir === 2) {
        st.dx += Math.cos(ang) * mag * w * 0.4 * f;
        st.dy += Math.sin(ang) * mag * w * 0.18 * f;
        st.dScale += (w * 0.5 + 0.5) * 0 - 0;
        st.dRotation += w * 4 * f;
      } else {
        st.dx += Math.cos(ang) * mag * 0.45 * f * w;
        st.dy += Math.sin(ang) * mag * 0.45 * f * w;
      }
      return true;
    }
    case 'swing': {
      const freq = ctx.n('freq', ctx.n('frequency', 2));
      const a1 = ctx.n('angle1', -30);
      const a2 = ctx.n('angle2', 30);
      const ph = TWO_PI * (t * freq + ctx.n('phase', 0));
      const w = (waveValue(ph, ctx.choice('wave', 0) === 1) + 1) / 2;
      const rot = lerp(a1, a2, w);
      st.dRotation += rot * 0.65 * f;
      const rpx = (rot * Math.PI) / 180;
      st.dx += Math.sin(rpx) * 14 * f;
      return true;
    }
    case 'spin': {
      const rpm = ctx.legacy || !ctx.has('rpm') ? ctx.nAny(['speed', 'rpm', 'turns'], 60) * 6 : ctx.n('rpm', 60);
      st.dRotation += rpm * 6 * lt * f;
      return true;
    }
    case 'pulsesize': {
      const freq = ctx.n('frequency', 2);
      const shrink = clamp(ctx.n('shrink', 0.9), 0, 1);
      const grow = clamp(ctx.n('grow', 1.1), 1, 2);
      const ph = TWO_PI * (t * freq + ctx.n('phase', 0));
      const w = waveValue(ph, ctx.choice('wave', 0) === 1);
      const scaleMul = lerp(shrink, grow, (w + 1) / 2);
      st.dScale += (scaleMul - 1) * 100 * f;
      if (ctx.choice('style', 0) === 2) st.dRotation += (w * 3) * f;
      return true;
    }
    case 'stretchaxis': {
      const sc = ctx.n('scale', 1);
      const ang = ctx.n('angle', 0);
      st.dScale += (sc - 1) * 60 * f;
      st.skewX += (sc - 1) * 10 * f;
      st.dRotation += clamp(ang, -360, 360) * 0.12 * f;
      ctx.overlay({ kind: 'bulge', x: 0.5, y: 0.5, alpha: clamp(Math.abs(sc - 1) * 0.3 * f + 0.04, 0.04, 0.4), angle: ang, params: { stretch: sc, axis: 1, mask: ctx.b('mask', false) ? 1 : 0 } });
      return true;
    }
    case 'offset': {
      const d = ctx.legacy ? [ctx.n('offsetX', 0), ctx.n('offsetY', 0)] as [number, number] : ctx.pt('offset', [0, 0]);
      st.dx += d[0] * f;
      st.dy += d[1] * f;
      if (ctx.n('seamFeather', 0) > 0) ctx.overlay({ kind: 'feather', alpha: clamp(ctx.n('seamFeather', 0) * 0.5 * f, 0, 0.4) });
      return true;
    }
    case 'rastertransform': {
      const sc = ctx.n('scale', 1);
      const ang = ctx.n('angle', 0);
      const off = ctx.pt('offset', [0, 0]);
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      st.dScale += (sc - 1) * 100 * f;
      st.dRotation += clamp(ang, -360, 360) * f;
      st.dx += off[0] * f;
      st.dy += off[1] * f;
      st.opacityMul *= clamp(1 - (1 - alpha) * Math.min(1, f), 0, 1);
      if (ctx.n('fill', 0) > 0.002) ctx.overlay({ kind: 'fill', color: '#7c6cff', alpha: clamp(ctx.n('fill', 0) * 0.25 * f, 0, 0.5) });
      st.skewX += ctx.choice('sampling', 1) === 0 ? 1.5 * f : 0;
      return true;
    }
    case 'movealongpath': {
      const pr = ctx.n('progress', 0);
      const orient = ctx.n('orientation', 0);
      const off = ctx.pt('offset', [0, 0]);
      const inset = ctx.n('inset', 0);
      const a = pr * TWO_PI;
      const rx = 170 * (1 - clamp(inset / 1000, -0.8, 0.8));
      const ry = 115 * (1 - clamp(inset / 1000, -0.8, 0.8));
      st.dx += (Math.cos(a) * rx + off[0]) * f;
      st.dy += (Math.sin(a) * ry + off[1]) * f;
      const tangent = (Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx) * 180) / Math.PI;
      st.dRotation += (ctx.b('rotate', true) ? tangent * 0.55 : 0) * f + orient * 0.25 * f;
      return true;
    }
    case 'scaleassist': {
      const axis = ctx.choice('axis', 3);
      const sc = clamp(ctx.n('scale', 1), 0, 999.99);
      st.dScale += (sc - 1) * 100 * f;
      if (axis === 0 || axis === 2) st.skewX += (sc - 1) * 9 * f;
      if (axis === 1) st.skewY += (sc - 1) * 9 * f;
      if (axis === 3) { st.skewX += (sc - 1) * 6 * f; st.skewY -= (sc - 1) * 6 * f; }
      return true;
    }
    case 'facetrack':
    case 'objecttrack': {
      const zoom = clamp(ctx.n('zoom', 1), 0.1, 10);
      const pos = ctx.pt('position', [0.5, 0.5]);
      st.dScale += (zoom - 1) * 100 * f;
      st.dx += (0.5 - pos[0]) * 420 * f;
      st.dy += (0.5 - pos[1]) * 320 * f;
      return true;
    }
    case 'stabilizer': {
      const lvl = clamp(ctx.choice('stabilization', 0), 0, 3);
      if (lvl > 0) {
        const k = lvl * 0.5;
        st.dx += Math.sin(t * 1.3) * 3 * k * f;
        st.dy += Math.sin(t * 1.7 + 1) * 3 * k * f;
        st.dRotation += Math.sin(t * 0.9) * 0.8 * k * f;
      }
      return true;
    }
    case 'beatzoom': {
      const b = ctx.beat(10);
      const strength = ctx.legacy ? 1 : ctx.n('strength', 0.15);
      st.dScale += b.impulse * f * (ctx.legacy ? 12 : strength * 100);
      return true;
    }
    case 'beatshake': {
      const b = ctx.beat(10);
      const freq = clamp(ctx.n('frequency', 14), 1, 60);
      const step = Math.floor(t * freq);
      const strength = ctx.legacy ? ctx.nAny(['magnitude', 'strength'], 20) * 0.02 : ctx.n('strength', 0.04);
      st.dx += (hash01(step * 3.1 + b.index * 7.3) - 0.5) * b.impulse * strength * 260 * f;
      st.dy += (hash01(step * 5.3 + b.index * 2.9 + 3) - 0.5) * b.impulse * strength * 260 * f;
      st.dRotation += (hash01(step * 1.7 + b.index * 4.1) - 0.5) * b.impulse * strength * 55 * f;
      return true;
    }
    case 'beatrotate': {
      const b = ctx.beat(10);
      const strength = ctx.legacy ? ctx.nAny(['angle', 'strength'], 6) : ctx.n('strength', 6);
      const rot = b.impulse * strength * (ctx.b('alternate', true) ? b.dir : 1) * f;
      st.dRotation += rot;
      if (ctx.b('cover', true)) st.dScale += Math.abs(rot) * 0.45;
      return true;
    }

    // ======================= REPEAT =======================
    case 'tile': {
      const s = clamp(ctx.n('scale', 0.5), 0.05, 1);
      const off = ctx.pt('offset', [0, 0]);
      const mirror = ctx.b('mirror', false);
      st.dScale += (s - 1) * 100 * f;
      st.dx += off[0] * 100 * f;
      st.dy += off[1] * 100 * f;
      const stepX = 380 * s * f;
      const stepY = 260 * s * f;
      let idx = 0;
      for (let gy = -2; gy <= 2; gy++) {
        for (let gx = -2; gx <= 2; gx++) {
          if (gx === 0 && gy === 0) continue;
          if (idx++ >= 22) break;
          ctx.addCopy({ dx: gx * stepX, dy: gy * stepY, rot: 0, opacity: 1, scale: mirror && (Math.abs(gx) + Math.abs(gy)) % 2 === 1 ? -1 : 1 });
        }
      }
      return true;
    }
    case 'repeat': {
      const count = clamp(Math.round(ctx.n('count', 10)), 0, 22);
      const off = ctx.pt('offset', [0, 0]);
      const ang = (ctx.n('angle', 0) * Math.PI) / 180;
      const sc = ctx.n('scale', 1);
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      const hasOff = Math.abs(off[0]) + Math.abs(off[1]) > 0.001;
      const stepX = hasOff ? off[0] : Math.cos(ang) * 70;
      const stepY = hasOff ? off[1] : Math.sin(ang) * 70;
      pushCopies(ctx, count, (i) => ({ dx: stepX * i * 0.7 * f, dy: stepY * i * 0.7 * f, rot: 0, opacity: Math.pow(alpha, i), scale: Math.pow(sc, i) }));
      return true;
    }
    case 'videofeedback': {
      const copies = clamp(Math.round(ctx.n('copies', 24)), 1, 22);
      const zoom = clamp(ctx.n('zoom', 0.85), 0.1, 1.5);
      const rot = ctx.n('rotation', 0);
      const off = ctx.pt('offset', [0, 0]);
      const fade = clamp(ctx.n('fade', 0.9), 0, 1);
      let z = 1;
      let op = 1;
      pushCopies(ctx, copies, (i) => {
        z *= zoom;
        op *= fade;
        return { dx: off[0] * i * 0.5 * f, dy: off[1] * i * 0.5 * f, rot: rot * i, opacity: op, scale: z, blur: i * 0.25 * f };
      });
      return true;
    }
    case 'linearrepeat': {
      const count = clamp(Math.round(ctx.n('count', 5)), 0, 22);
      const pos = ctx.legacy ? ([ctx.n('offsetX', 0), ctx.n('offsetY', 0)] as [number, number]) : ctx.pt('position', [500, 0]);
      pushCopies(ctx, count, (i) => ({ dx: pos[0] * i * 0.55 * f, dy: pos[1] * i * 0.55 * f, rot: 0, opacity: 1, scale: 1 }));
      return true;
    }
    case 'radialrepeat': {
      const count = clamp(Math.round(ctx.n('count', 8)), 0, 22);
      const rawRad = ctx.n('radius', 300);
      const rad = (ctx.legacy ? rawRad : rawRad * 0.45) * f;
      const orient = ctx.n('orientation', 0);
      const angle = ctx.n('angle', 0);
      const sweep = ctx.n('sweep', 360);
      const sc = ctx.n('scale', 1);
      const total = Math.max(1, count);
      pushCopies(ctx, count, (i) => {
        const a = ((angle + orient + (i / total) * sweep) * Math.PI) / 180;
        return { dx: Math.cos(a) * rad, dy: Math.sin(a) * rad, rot: orient + (i / total) * sweep, opacity: 1, scale: Math.pow(sc, i) };
      });
      return true;
    }
    case 'scatterrepeat': {
      const count = clamp(Math.round(ctx.n('count', 20)), 0, 22);
      const rad = ctx.n('radius', 300) * 0.45 * f;
      const seed = ctx.n('scatterSeed', 0) + Math.floor(ctx.n('evolution', 0) * 3 + t * 1.5);
      pushCopies(ctx, count, (i) => {
        const a = hash01(i * 7.13 + seed * 3.1) * TWO_PI;
        const r = Math.sqrt(hash01(i * 3.37 + seed * 5.7 + 5)) * rad;
        return { dx: Math.cos(a) * r, dy: Math.sin(a) * r, rot: hash01(i * 5.9 + seed) * 360, opacity: 1, scale: 1 };
      });
      return true;
    }
    case 'gridrepeat': {
      const count = clamp(Math.round(ctx.n('count', 5)), 0, 24);
      const pos = ctx.pt('position', [500, 500]);
      const stagger = ctx.n('stagger', 0);
      const cols = Math.ceil(Math.sqrt(Math.max(1, count)));
      const rows = Math.ceil(count / cols);
      let idx = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (c === 0 && r === 0) continue;
          const i = idx++;
          if (i >= 22) break;
          ctx.addCopy(applyRange({ dx: (c * pos[0] * 0.5 + (r % 2) * stagger * 0.5) * f, dy: r * pos[1] * 0.5 * f, rot: 0, opacity: 1, scale: 1 }, i + 1, 22, ctx, f));
        }
      }
      return true;
    }
    case 'repeatalongpath': {
      const count = clamp(Math.round(ctx.n('count', 25)), 0, 22);
      const start = ctx.n('start', 0);
      const end = ctx.n('end', 1);
      const phase = ctx.n('phase', 0);
      const tangent = ctx.b('tangent', false);
      const total = Math.max(1, count);
      pushCopies(ctx, count, (i) => {
        let u = start + (((i + phase) % total) / total) * (end - start);
        u = ((u % 1) + 1) % 1;
        const a = u * TWO_PI;
        const rx = 180;
        const ry = 112;
        const tan = (Math.atan2(Math.cos(a) * ry, -Math.sin(a) * rx) * 180) / Math.PI;
        return { dx: Math.cos(a) * rx * f, dy: Math.sin(a) * ry * f, rot: tangent ? tan : 0, opacity: 1, scale: 1 };
      });
      return true;
    }
    case 'scatterfield': {
      const amount = clamp(Math.round(ctx.n('amount', 15) * 0.9), 1, 24);
      const scale = clamp(ctx.n('scale', 1), 0.05, 20);
      const seed = ctx.n('seed', 0) + Math.floor(ctx.n('evolution', 0) * 2.2 + t * 0.8);
      const sizeVar = clamp(ctx.n('sizeVariance', 0.5), 0, 1);
      const angVar = clamp(ctx.n('angleVariance', 0), 0, 1);
      const ang = ctx.n('angle', 0);
      const fade = clamp(ctx.n('fade', 1), 0, 1);
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      const slack = clamp(ctx.n('slack', 1), 0, 1);
      for (let i = 1; i <= amount; i++) {
        const h1 = hash01(i * 3.17 + seed * 2.3);
        const h2 = hash01(i * 7.71 + seed * 1.9 + 2);
        const h3 = hash01(i * 9.13 + seed + 5);
        const copy: EffectRepeatCopy = {
          dx: (h1 - 0.5) * 520 * scale * f * (0.5 + slack * 0.5),
          dy: (h2 - 0.5) * 360 * scale * f * (0.5 + slack * 0.5),
          rot: ang + (h3 - 0.5) * 360 * angVar,
          opacity: alpha * clamp(1 - fade * (i / amount) * 0.85, 0.08, 1),
          scale: clamp(1 - sizeVar * 0.5 + h3 * sizeVar, 0.2, 2),
        };
        ctx.addCopy(applyRange(copy, i, amount, ctx, f));
      }
      return true;
    }
    default:
      return false;
  }
}
