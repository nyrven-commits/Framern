import { clamp, hash01, hsl, withAlpha, type FxContext } from './effectState';

/** Distortion / Warp handlers (40 AbsentMotion effects). */
export function applyWarpHandlers(ctx: FxContext): boolean {
  const st = ctx.state;
  const f = ctx.factor;
  const t = ctx.t;

  switch (ctx.slug) {
    case 'twirl': {
      const c = ctx.pt('center', [0.5, 0.5]);
      const s = ctx.n('strength', 0.1);
      const r = ctx.n('radius', 0.3);
      ctx.overlay({ kind: 'twirl', x: c[0], y: c[1], alpha: clamp(Math.abs(s) * 3 * f + 0.08, 0.08, 0.75), params: { strength: s * 220 * f, radius: Math.max(0.02, r), reach: ctx.choice('reach', 0) } });
      st.dRotation += s * 14 * f;
      return true;
    }
    case 'bulge': {
      const c = ctx.pt('center', [0.5, 0.5]);
      const a = ctx.n('amount', -0.9);
      const r = ctx.n('radius', 0.3);
      ctx.overlay({ kind: 'bulge', x: c[0], y: c[1], alpha: clamp(Math.abs(a) * 0.6 * f + 0.08, 0.08, 0.7), params: { amount: a * f, radius: Math.max(0.02, r), curve: ctx.choice('curve', 0), reach: ctx.choice('reach', 0) } });
      return true;
    }
    case 'puppet': {
      const exp = ctx.n('expansion', 0);
      const sway = ctx.b('sway', false);
      const amp = ctx.n('swayAmount', 15);
      const spd = ctx.n('swaySpeed', 1);
      if (sway) {
        st.dx += Math.sin(t * spd * 2.2) * amp * 0.04 * f;
        st.dy += Math.cos(t * spd * 1.7) * amp * 0.02 * f;
      }
      ctx.overlay({ kind: 'swirl', alpha: clamp(0.1 + Math.abs(exp) / 500 * 0.35 + ctx.n('density', 24) / 48 * 0.15, 0.06, 0.5) * Math.min(1.5, f), params: { density: ctx.n('density', 24), falloff: ctx.n('falloff', 1), expansion: exp * f, sway: sway ? 1 : 0, swaySpeed: spd, swayAmount: amp, pins: ctx.choice('swayPins', 0) } });
      return true;
    }
    case 'innerbulge': {
      const c = ctx.pt('center', [0.5, 0.5]);
      const s = ctx.n('strength', 0.5);
      ctx.overlay({ kind: 'bulge', x: c[0], y: c[1], alpha: clamp(Math.abs(s) * 0.55 * f + 0.06, 0.06, 0.7), params: { amount: -s * f, radius: Math.max(0.02, ctx.n('radius', 0.3)), feather: ctx.n('feather', 0.1), gaussian: ctx.b('gaussian', false) ? 1 : 0, inner: 1, style: ctx.choice('style', 1) } });
      return true;
    }
    case 'glitch': {
      const inten = ctx.n('intensity', 0.5);
      const seed = ctx.n('seed', 0);
      const step = Math.floor(t * 14);
      st.dx += (hash01(step * 7.3 + seed) - 0.5) * inten * 46 * f;
      st.rgbSplitPx += inten * 12 * f;
      st.skewX += (hash01(step * 3.1 + seed + 4) - 0.5) * inten * 5 * f;
      ctx.overlay({ kind: 'glitch', alpha: clamp(inten * 0.55 * f, 0.04, 0.7), params: { blockHeight: ctx.n('blockHeight', 20), intensity: inten, seed, step } });
      return true;
    }
    case 'noisedisplace': {
      const amt = ctx.n('amount', 30);
      const sc = ctx.n('scale', 100);
      const sp = ctx.n('speed', 1);
      st.dx += Math.sin(t * 3.1 * sp) * amt * 0.06 * f;
      st.dy += Math.cos(t * 2.3 * sp) * amt * 0.05 * f;
      ctx.overlay({ kind: 'turbulence', alpha: clamp(amt / 100 * 0.5 * f, 0.05, 0.55), params: { amount: amt * f, scale: 1 / Math.max(0.05, sc / 100), evolution: t * sp } });
      return true;
    }
    case 'ripple': {
      const c = ctx.pt('center', [0.5, 0.5]);
      const amp = ctx.n('amplitude', 20);
      const sp = ctx.n('speed', 2);
      st.dy += Math.sin(t * sp * 2) * amp * 0.05 * f;
      ctx.overlay({ kind: 'ripple', x: c[0], y: c[1], alpha: clamp(amp / 100 * 0.75 * f + 0.08, 0.08, 0.65), params: { amplitude: amp * f, wavelength: ctx.n('wavelength', 30), speed: sp, phase: t * sp } });
      return true;
    }
    case 'circularripple': {
      const c = ctx.pt('center', [0.5, 0.5]);
      const s = ctx.n('strength', 0.03);
      const freq = ctx.n('frequency', 20);
      const ph = ctx.n('phase', 0);
      st.dScale += Math.sin(t * freq * 0.25 + ph) * s * 10 * f;
      ctx.overlay({ kind: 'ripple', x: c[0], y: c[1], alpha: clamp(Math.abs(s) * 6 * f + 0.08, 0.08, 0.65), params: { frequency: freq, radius: ctx.n('radius', 0.3), feather: ctx.n('feather', 0.1), strength: s * f, phase: ph + t * freq * 0.2, ring: 1 } });
      return true;
    }
    case 'wavewarp': {
      const ph = ctx.n('phase', 0);
      const mag = ctx.n('magnitude', 4);
      const sp = ctx.n('speed', 0);
      const ang = ctx.n('angle', 0);
      st.dx += Math.sin(t * (1.6 + sp) + ph * 0.05) * mag * 0.9 * f;
      st.skewX += Math.sin(t * (1.2 + sp) + ph * 0.05) * mag * 0.35 * f;
      ctx.overlay({ kind: 'ripple', x: 0.5, y: 0.5, alpha: clamp(mag / 30 * 0.5 * f + 0.06, 0.06, 0.5), angle: ang, params: { spacing: ctx.n('spacing', 20), magnitude: mag * f, angle: ang, warp: ctx.n('warp', 90), damping: ctx.n('damping', 0), phase: ph + t * (0.4 + sp), wave: 1 } });
      return true;
    }
    case 'turbulentdisplace': {
      const s = ctx.n('strength', 0.25);
      const ev = ctx.n('evolution', 0);
      st.dx += Math.sin(t * 1.7 + ev) * s * 9 * f;
      st.dy += Math.cos(t * 1.3 + ev) * s * 9 * f;
      ctx.overlay({ kind: 'turbulence', alpha: clamp(s * 0.9 * f, 0.06, 0.65), params: { scale: ctx.n('scale', 1), evolution: ev + t * 0.3, strength: s * f, octaves: ctx.n('octaves', 6), direction: ctx.choice('direction', 0), seed: ctx.n('seed', 0), bias: ctx.n('bias', 0) } });
      return true;
    }
    case 'fractalwarp': {
      const s = ctx.n('strength', 0.15);
      const inten = ctx.n('intensity', 1);
      const ev = ctx.n('evolution', 0);
      st.skewX += Math.sin(t * 1.4 + ev) * s * 12 * f;
      st.dy += Math.cos(t * 1.1 + ev) * s * 6 * f;
      ctx.overlay({ kind: 'turbulence', alpha: clamp(s * inten * 0.85 * f, 0.06, 0.6), params: { scale: ctx.n('scale', 1), evolution: ev + t * 0.25, complexity: ctx.n('complexity', 4), seed: ctx.n('seed', 0), fractal: 1 } });
      return true;
    }
    case 'tiles': {
      const zoom = ctx.n('zoom', 1);
      const ang = ctx.n('angle', 0);
      st.dScale *= clamp(1 + (zoom - 1) * 0.3 * Math.min(1.5, f), 0.4, 2.5);
      st.dRotation += ang * 0.1 * f;
      ctx.overlay({ kind: 'tiles', alpha: clamp(0.22 * f, 0.04, 0.5), angle: ang, params: { zoom, offset: ctx.n('offset', 0), mirror: ctx.b('mirror', false) ? 1 : 0, vertical: ctx.b('vertical', false) ? 1 : 0, sizing: ctx.choice('sizing', 0) } });
      return true;
    }
    case 'hexagontiling': {
      const sc = ctx.n('scale', 1);
      const ang = ctx.n('angle', 0);
      st.dScale *= clamp(1 + (sc - 1) * 0.15 * Math.min(1.5, f), 0.5, 2);
      ctx.overlay({ kind: 'hexgrid', alpha: clamp((0.28 + ctx.n('lineWidth', 0) * 0.5 + ctx.n('feather', 0.05) * 0.4) * f, 0.06, 0.7), angle: ang, params: { scale: sc, lineWidth: ctx.n('lineWidth', 0), feather: ctx.n('feather', 0.05), fit: ctx.choice('fit', 0), crop: ctx.n('crop', 1), mirror: ctx.b('mirror', false) ? 1 : 0, outline: 1 } });
      return true;
    }
    case 'tilerotate': {
      const rot = ctx.n('rotation', 45);
      st.dRotation += clamp(rot, -360, 360) * 0.08 * f;
      ctx.overlay({ kind: 'tiles', alpha: clamp(0.26 * f, 0.05, 0.5), angle: ctx.n('angle', 0) + 45, params: { count: ctx.n('count', 10), rotation: rot * 0.2 * f, random: ctx.n('random', 0), seed: ctx.n('seed', 0), edges: ctx.choice('edges', 0) } });
      return true;
    }
    case 'tileshift': {
      const s = ctx.n('strength', 0.1);
      st.dx += Math.sin(t * 1.6 + ctx.n('seed', 0)) * s * 70 * f;
      ctx.overlay({ kind: 'tiles', alpha: clamp(s * 1.6 * f + 0.08, 0.08, 0.5), angle: ctx.n('angle', 0) + 45, params: { count: ctx.n('count', 10), random: 1, seed: ctx.n('seed', 0), shift: ctx.n('strength', 0.1) * 10, edges: ctx.choice('edges', 0) } });
      return true;
    }
    case 'hexagontilerotate': {
      const rot = ctx.n('rotation', 60);
      st.dRotation += clamp(rot, -360, 360) * 0.06 * f;
      ctx.overlay({ kind: 'hexgrid', alpha: clamp(0.26 * f, 0.05, 0.5), angle: ctx.n('angle', 0) + 15, params: { count: ctx.n('count', 10), rotation: rot * 0.2 * f, random: ctx.n('random', 0), seed: ctx.n('seed', 0), outline: 1 } });
      return true;
    }
    case 'hexagontileshift': {
      const s = ctx.n('strength', 0.1);
      st.dx += Math.sin(t * 1.5 + ctx.n('seed', 0)) * s * 60 * f;
      st.dy += Math.cos(t * 1.2 + ctx.n('seed', 0)) * s * 30 * f;
      ctx.overlay({ kind: 'hexgrid', alpha: clamp(s * 1.6 * f + 0.08, 0.08, 0.5), angle: ctx.n('angle', 0) + 15, params: { count: ctx.n('count', 10), random: 1, seed: ctx.n('seed', 0), shift: 1, outline: 1 } });
      return true;
    }
    case 'squeeze': {
      const a = ctx.n('amount', 0);
      st.dScale += a * 8 * f;
      ctx.overlay({ kind: 'bulge', x: 0.5, y: 0.5, alpha: clamp(Math.abs(a) * 0.4 * f + 0.06, 0.06, 0.5), params: { amount: -a * f, radius: 1, feather: 0.85, squeeze: 1, shape: ctx.choice('shape', 2) } });
      return true;
    }
    case 'polar': {
      const amt = ctx.n('amount', 1);
      const dir = ctx.choice('direction', 0);
      st.dRotation += (dir === 0 ? 1 : -1) * amt * 10 * f;
      st.dScale *= clamp(1 + (amt - 1) * 0.15 * Math.min(1.5, f), 0.6, 1.7);
      ctx.overlay({ kind: 'polar', alpha: clamp(amt * 0.4 * f, 0.06, 0.6), params: { amount: amt, direction: dir, middle: ctx.choice('middle', 0), radius: ctx.n('radius', 0), angle: ctx.n('angle', 0), scale: ctx.n('scale', 1), repeat: ctx.n('repeat', 1), mirror: ctx.b('mirror', false) ? 1 : 0, style: ctx.choice('style', 0) } });
      return true;
    }
    case 'viewer360': {
      const yaw = ctx.n('yaw', 0);
      const pitch = ctx.n('pitch', 0);
      const roll = ctx.n('roll', 0);
      const fov = ctx.n('fov', 90);
      st.rotY += yaw * 0.3 * f;
      st.rotX += pitch * 0.3 * f;
      st.dRotation += roll * 0.2 * f;
      st.dScale *= clamp(1 + (fov - 90) / 90 * 0.15 * Math.min(1.5, f), 0.6, 1.6);
      ctx.overlay({ kind: 'polar', alpha: clamp(Math.abs(yaw + pitch) / 360 * 0.3 * f + 0.06, 0.06, 0.35), params: { yaw, pitch, roll, fov, projection: ctx.choice('projection', 0), sphere: 1 } });
      return true;
    }
    case 'reorient360': {
      st.rotY += ctx.n('yaw', 0) * 0.35 * f;
      st.rotX += ctx.n('pitch', 0) * 0.35 * f;
      st.dRotation += ctx.n('roll', 0) * 0.22 * f;
      return true;
    }
    case 'stretch': {
      const span = ctx.n('span', 10);
      const ang = ctx.n('cutAngle', 0);
      st.skewX += clamp(span, -600, 600) * 0.025 * f;
      st.dScale *= clamp(1 + span / 900 * 0.35 * Math.min(1.5, f), 0.4, 2);
      ctx.overlay({ kind: 'bulge', x: 0.5, y: 0.5, alpha: clamp(0.08 + Math.abs(span) * 0.002, 0.06, 0.4) * Math.min(1, f), angle: ang, params: { amount: 0.3, angle: ang, stretch: 1, span: span * f, shift: ctx.n('shift', 0) } });
      return true;
    }
    case 'bend': {
      const origin = ctx.choice('origin', 3);
      const amt = ctx.n('amount', 0);
      st.dRotation += clamp(amt, -360, 360) * 0.12 * f;
      st.skewX += clamp(amt, -360, 360) * 0.08 * f;
      ctx.overlay({ kind: 'bulge', x: origin === 0 ? 0 : origin === 1 ? 1 : 0.5, y: origin === 2 ? 0 : origin === 3 ? 1 : 0.5, alpha: clamp(Math.abs(amt) / 360 * 0.5 * f + 0.05, 0.05, 0.5), params: { bend: amt * f, origin, start: ctx.n('start', 0), before: ctx.choice('before', 0), head: ctx.n('tuneHead', 0.75), tail: ctx.n('tuneTail', 0.25) } });
      return true;
    }
    case 'curl': {
      const off = ctx.n('offset', 0.5);
      const rad = ctx.n('radius', 1);
      const fromLeft = ctx.choice('curlFrom', 1) === 0;
      st.dRotation += (fromLeft ? 1 : -1) * 9 * f;
      st.dx += (fromLeft ? 1 : -1) * rad * 4 * f;
      st.dy += (ctx.choice('direction', 0) === 0 ? -1 : 1) * rad * 3 * f;
      ctx.overlay({ kind: 'swirl', x: fromLeft ? 0 : 1, y: 0.5, alpha: clamp(0.15 + rad * 0.06 + Math.abs(off - 0.5) * 0.3, 0.08, 0.5) * Math.min(1, f), params: { radius: rad, offset: off, fromLeft: fromLeft ? 1 : 0, direction: ctx.choice('direction', 0), stretch: ctx.n('stretch', 1), curl: 1 } });
      return true;
    }
    case 'glass': {
      const blur = ctx.n('blur', 24);
      const tint = ctx.n('tint', 0.15);
      st.blurPx += clamp(blur * 0.05 * f, 0, 8);
      ctx.overlay({ kind: 'glass', color: ctx.s('color', '#bfe6ff'), angle: ctx.n('angle', 135), alpha: clamp((0.14 + tint * 0.6) * Math.min(1, f), 0.06, 0.55), params: { refraction: ctx.n('refraction', 30), highlight: ctx.n('highlight', 0.6), blur, tint, fill: ctx.n('fill', 0), light: ctx.choice('light', 0) } });
      return true;
    }
    case 'brokenglass': {
      const style = ctx.choice('style', 1);
      const pr = style === 1 ? ctx.n('progress', 0.2) : 0.15;
      const pieces = style === 1 ? ctx.n('pieces', 14) : ctx.n('debris', 15);
      const impact = ctx.pt('impact', [0.5, 0.5]);
      const seed = ctx.n('seed', 0);
      st.dx += Math.sin(t * 9 + seed) * pr * 6 * f;
      st.rgbSplitPx += pr * 6 * f;
      ctx.overlay({ kind: 'cracks', x: impact[0], y: impact[1], alpha: clamp(0.22 + pr * 0.45, 0.1, 0.75) * Math.min(1, f), params: { progress: pr, pieces, force: ctx.n('force', 1), spin: ctx.n('spin', 180), tilt: ctx.n('tilt', 0.6), gravity: ctx.n('gravity', 0.5), cracks: ctx.n('cracks', 1), crackWidth: ctx.n('crackWidth', 1.5), seed, debris: ctx.n('debris', 15), style } });
      return true;
    }
    case 'displacementmap': {
      const off = ctx.pt('offset', [0, 0]);
      st.dx += off[0] * 0.02 * f + Math.sin(t * 1.2) * 5 * f;
      st.dy += off[1] * 0.02 * f + Math.cos(t * 1.4) * 5 * f;
      ctx.overlay({ kind: 'turbulence', alpha: clamp(0.18 * f, 0.05, 0.45), params: { scale: 1, evolution: t * 0.3, displacement: 1, xchannel: ctx.choice('xchannel', 0), ychannel: ctx.choice('ychannel', 1), invert: ctx.b('invert', false) ? 1 : 0 } });
      return true;
    }
    case 'polardisplacement': {
      const reach = ctx.n('reach', 0);
      const ang = ctx.n('angle', 0);
      st.dRotation += clamp(reach, -1000, 1000) * 0.02 * f;
      ctx.overlay({ kind: 'polar', alpha: clamp(0.1 + Math.abs(reach) / 1000 * 0.4, 0.06, 0.5) * Math.min(1, f), angle: ang, params: { angle: ang, reach: reach * f, phi: ctx.choice('phi', 0), rho: ctx.choice('rho', 0), displacement: 1 } });
      return true;
    }
    case 'ominoglass': {
      const inten = ctx.n('intensity', 1);
      const amt = ctx.n('amount', 0);
      const ab = ctx.n('aberration', 5);
      st.blurPx += clamp(Math.abs(amt) * 4 * f, 0, 6);
      st.rgbSplitPx += clamp(Math.abs(ab) * 0.3 * f, 0, 12);
      ctx.overlay({ kind: 'glass', color: ctx.s('color', '#ff5566'), alpha: clamp((0.16 + inten * 0.16 + Math.abs(amt) * 0.3) * Math.min(1, f), 0.06, 0.55), params: { refraction: ctx.n('refraction', 5), aberration: ab, feature: ctx.n('feature', 100), bevel: ctx.n('bevel', 0.1), shine: ctx.n('shine', 0.8), intensity: inten, amount: amt, scale: ctx.n('scale', 1), evolution: ctx.n('evolution', 0) + t * 0.25, shading: ctx.choice('shading', 1) } });
      return true;
    }
    case 'liquidglass': {
      const blur = ctx.n('blur', 40);
      const disp = ctx.n('dispersion', 0.3);
      st.blurPx += clamp(blur * 0.04 * f, 0, 7);
      st.rgbSplitPx += clamp(disp * 12 * f, 0, 10);
      ctx.overlay({ kind: 'glass', color: ctx.s('color', '#ffffff'), angle: ctx.n('angle', 135), alpha: clamp((0.16 + ctx.n('tint', 0.08) * 0.8 + ctx.n('highlight', 0.8) * 0.12) * Math.min(1, f), 0.06, 0.55), params: { refraction: ctx.n('refraction', 45), frost: ctx.n('frost', 3), dispersion: disp, highlight: ctx.n('highlight', 0.8), blur, liquid: 1, evolution: t * 0.35 } });
      return true;
    }
    case 'pixelate': {
      const bs = clamp(ctx.n('blockSize', 20), 1, 500);
      const vig = ctx.n('vignette', 0);
      st.pixelateBlock = Math.max(st.pixelateBlock, Math.round(bs * Math.min(1.5, f)));
      if (ctx.n('saturation', 0) > 0.001) st.saturateMul *= clamp(1 + ctx.n('saturation', 0) * 0.5 * f, 0.5, 2.5);
      if (vig > 0.001) st.vignetteAlpha = Math.max(st.vignetteAlpha, clamp(vig * 0.6 * f, 0, 0.8));
      ctx.overlay({ kind: 'mosaic', alpha: clamp(0.12 * f, 0, 0.3), params: { cells: bs, stretchX: 1, stretchY: 1, grid: 1 } });
      return true;
    }
    case 'kaleidoscope': {
      const c = ctx.pt('center', [0.5, 0.5]);
      const ang = ctx.n('angle', 0);
      const dir = ctx.choice('direction', 0);
      st.dRotation += (dir === 0 ? 1 : -1) * ang * 0.12 * f;
      ctx.overlay({ kind: 'kaleidoscope', x: c[0], y: c[1], angle: ang, alpha: clamp(0.3 * f, 0.06, 0.5), params: { segments: ctx.n('segments', 6), mirror: ctx.b('mirror', true) ? 1 : 0, direction: dir } });
      return true;
    }
    case 'mirror': {
      const c = ctx.pt('center', [0.5, 0.5]);
      const style = ctx.choice('style', 0);
      const off = ctx.n('offset', 0);
      if (style === 1) st.dx += off * 12 * f;
      ctx.overlay({ kind: 'mirror', x: c[0], y: c[1], angle: ctx.n('angle', 90), alpha: clamp((style === 1 ? ctx.n('alpha', 1) * 0.6 : 0.32) * f, 0.06, 0.7), style, params: { offset: off, blend: ctx.choice('blend', 0) } });
      return true;
    }
    case 'beatglitch': {
      const b = ctx.beat(9);
      const s = ctx.n('strength', 0.5);
      const imp = b.impulse * s * f;
      st.dx += (hash01(b.index * 5.7 + 1) - 0.5) * imp * 60;
      st.rgbSplitPx += imp * 18;
      st.skewX += (hash01(b.index * 2.3) - 0.5) * imp * 6;
      ctx.overlay({ kind: 'glitch', alpha: clamp(imp * 0.85, 0, 0.75), params: { slices: ctx.n('slices', 14), strength: s, beat: b.index, beatImpulse: b.impulse } });
      return true;
    }
    case 'vhs': {
      const chroma = ctx.n('chroma', 4);
      const scan = ctx.n('scanlines', 0.3);
      const noise = ctx.n('noise', 0.3);
      const wobble = ctx.n('wobble', 1.5);
      const tracking = ctx.n('tracking', 0.5);
      const seed = ctx.n('seed', 1);
      st.rgbSplitPx += chroma * 1.7 * f;
      st.scanlinesAlpha = Math.max(st.scanlinesAlpha, clamp(scan * 0.75 * f, 0, 0.75));
      st.grainAlpha = Math.max(st.grainAlpha, clamp(noise * 0.55 * f, 0, 0.55));
      st.saturateMul *= clamp(1 - (1 - ctx.n('saturation', 0.7)) * 0.5 * f, 0.3, 2);
      st.dx += Math.sin(t * 11 + seed) * wobble * 0.8 * f + Math.sin(t * 3.3 + seed) * tracking * 3.5 * f;
      st.skewX += Math.sin(t * 5 + seed) * wobble * 0.3 * f;
      st.blurPx += clamp(ctx.n('smear', 2) * 0.4 * f, 0, 4);
      ctx.overlay({ kind: 'vhs', alpha: clamp((scan + noise + tracking) * 0.32 * f, 0.05, 0.55), params: { chroma, smear: ctx.n('smear', 2), tracking, noise, wobble, scanlines: scan, headSwitch: ctx.b('headSwitch', true) ? 1 : 0, seed, time: t } });
      return true;
    }
    case 'datamosh': {
      const start = ctx.n('start', 0);
      const end = ctx.n('end', 2);
      const inten = ctx.n('intensity', 1);
      const block = ctx.n('block', 16);
      const gl = ctx.n('glitch', 0.1);
      const decay = ctx.n('decay', 0.05);
      const inWindow = t >= start && t <= Math.max(end, start + 0.4);
      const tail = t > end ? clamp(1 - (t - Math.max(end, start + 0.4)) * decay * 3, 0, 1) : inWindow ? 1 : 0;
      const gate = inWindow ? 1 : tail;
      if (gate > 0.01) {
        st.pixelateBlock = Math.max(st.pixelateBlock, Math.round(block * 0.5 * gate));
        st.rgbSplitPx += gate * inten * gl * 45 * f;
        st.dx += gate * (hash01(Math.floor(t * 14)) - 0.5) * inten * 34 * f;
        st.contrastMul *= clamp(1 + gate * inten * 0.15 * f, 0.6, 2);
      }
      ctx.overlay({ kind: 'corrupt', alpha: clamp(gate * (0.22 + gl) * inten * 0.45 * f, 0, 0.6), params: { block, bloom: ctx.n('bloom', 0.3), intensity: inten, gate } });
      return true;
    }
    case 'spritecorruption': {
      const rate = ctx.n('rate', 12);
      const seed = ctx.n('seed', 0);
      const ch = ctx.n('channelSplit', 6);
      const density = ctx.n('density', 0.5);
      st.rgbSplitPx += ch * 0.9 * f;
      st.dx += (hash01(Math.floor(t * rate) + seed) - 0.5) * 12 * f;
      if (ctx.b('pixelSnap', false)) st.pixelateBlock = Math.max(st.pixelateBlock, 4);
      ctx.overlay({ kind: 'corrupt', alpha: clamp((density * 0.42 + ctx.n('staticAmount', 0.3) * 0.25) * f, 0.05, 0.6), params: { slices: ctx.n('slices', 12), offsetMin: ctx.n('offsetMin', -16), offsetMax: ctx.n('offsetMax', 32), blocks: ctx.n('blocks', 0.35), blockSize: ctx.n('blockSize', 16), rate, burst: ctx.n('burst', 0.6), seed, staticAmount: ctx.n('staticAmount', 0.3) } });
      return true;
    }
    case 'codedisintegration': {
      const pr = ctx.n('progress', 0.5);
      const seed = ctx.n('seed', 0);
      st.rgbSplitPx += pr * 3 * f;
      st.dx += Math.sin(t * 3.5 + seed) * pr * 3 * f;
      ctx.overlay({ kind: 'codedisintegration', color: ctx.s('codeColor', '#3cff6b'), alpha: clamp(0.32 + pr * 0.42, 0.15, 0.85) * Math.min(1, f), params: { progress: pr, direction: ctx.choice('direction', 0), bandWidth: ctx.n('bandWidth', 0.3), cellSize: ctx.n('cellSize', 16), fallSpeed: ctx.n('fallSpeed', 1.2), trail: ctx.n('trailLength', 12), rate: ctx.n('changeRate', 8), keep: ctx.n('keepColor', 0.65), glow: ctx.n('headGlow', 0.85), bg: ctx.choice('background', 0), seed, time: t } });
      return true;
    }
    case 'pixelsort': {
      const dir = ctx.choice('direction', 0);
      const amt = ctx.n('amount', 1);
      const seed = ctx.n('seed', 0);
      st.dx += Math.sin(t * 2.2 + seed) * amt * 3 * f;
      ctx.overlay({ kind: 'pixelsort', alpha: clamp((0.22 + amt * 0.32) * f, 0.06, 0.6), angle: dir === 1 ? 90 : dir === 2 ? ctx.n('angle', 0) : 0, params: { lower: ctx.n('lower', 0.25), upper: ctx.n('upper', 0.8), amount: amt, sortBy: ctx.choice('sortBy', 0), order: ctx.choice('order', 0), mask: ctx.choice('maskMode', 0), showMask: ctx.b('showMask', false) ? 1 : 0, maxSpan: ctx.n('maxSpan', 256), jitter: ctx.n('jitter', 0), seed } });
      return true;
    }
    case 'bitwisecorruption': {
      const op = ctx.choice('operation', 0);
      const amt = ctx.n('amount', 0.3);
      const bs = ctx.n('blockSize', 16);
      const bits = ctx.n('bits', 3);
      const rate = ctx.n('rate', 8);
      const seed = ctx.n('seed', 0);
      st.rgbSplitPx += ctx.n('chromaShift', 0.35) * 16 * f;
      st.pixelateBlock = Math.max(st.pixelateBlock, Math.round(bs * 0.35 * amt * f));
      ctx.overlay({ kind: 'corrupt', color: hsl(op * 70 + bits * 14 + Math.floor(t * rate) * 23, 85, 60), alpha: clamp(amt * 0.6 * f, 0.05, 0.6), params: { blockSize: bs, amount: amt, bits, quantize: ctx.n('quantize', 32), rate, seed, operation: op, evolution: t * rate } });
      return true;
    }
    default:
      return false;
  }
}
