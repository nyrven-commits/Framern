import { clamp, hash01, hsl, lerp, linearWipeClip, radialWipeMask, waveValue, type FxContext } from './effectState';

const TWO_PI = Math.PI * 2;

/** Matte / Mask / Key (13) + Opacity / Visibility (8) + Other (11) handlers. */
export function applyMatteOtherHandlers(ctx: FxContext): boolean {
  const st = ctx.state;
  const f = ctx.factor;
  const t = ctx.t;
  const lt = ctx.lt;
  const dur = ctx.dur;

  switch (ctx.slug) {
    // ======================= MATTE / MASK / KEY =======================
    case 'vignette': {
      if (ctx.legacy || ctx.legacy === false && !ctx.has('extent') && ctx.has('strength') && !ctx.has('feather')) {
        const str = clamp(ctx.nAny(['strength', 'amount', 'intensity'], 0.6), 0, 1);
        const alpha = clamp(str * 0.85 * Math.min(1.5, f), 0, 0.95);
        st.vignetteAlpha = Math.max(st.vignetteAlpha, alpha);
        st.vignetteColor = ctx.sAny(['color'], '#000000');
        ctx.overlay({ kind: 'vignette', color: st.vignetteColor, alpha, params: { extent: ctx.n('radius', 0.95), feather: 0.5, rounding: 1.5, tint: 0, punch: 0, style: 0 } });
      } else {
        const strength = clamp(ctx.n('strength', 0.8), 0, 1);
        const punch = ctx.b('punch', false);
        const color = ctx.s('color', '#000000');
        const alpha = clamp(strength * (punch ? 1.15 : 0.82) * Math.min(1.6, f), 0, 0.95);
        st.vignetteAlpha = Math.max(st.vignetteAlpha, alpha);
        if (alpha >= st.vignetteAlpha - 0.001) st.vignetteColor = color;
        ctx.overlay({ kind: 'vignette', color, alpha, params: { extent: ctx.n('extent', 0.95), rounding: ctx.n('rounding', 1.5), feather: ctx.n('feather', 0.5), tint: ctx.n('tint', 0.2), punch: punch ? 1 : 0, style: ctx.choice('style', 0) } });
      }
      return true;
    }
    case 'chromakey': {
      if (ctx.legacy || !ctx.has('key')) {
        const keyCol = ctx.sAny(['keyColor', 'color', 'key'], '#00ff00');
        let tol = ctx.nAny(['threshold', 'tolerance'], 0.25);
        if (tol > 1) tol /= 100;
        st.chromaKeyActive = true;
        st.chromaKeyColor = keyCol;
        st.chromaKeyTolerance = clamp(tol, 0, 1);
      } else {
        const style = ctx.choice('style', 0);
        st.chromaKeyColor = ctx.s('key', '#00ff00');
        st.chromaKeyTolerance = clamp(ctx.n('tolerance', 0.25), 0, 1) * 0.6 + clamp(ctx.n('softness', 0.1), 0, 1) * 0.4;
        st.chromaKeyActive = true;
        if (style === 1) st.lumaKeyThreshold = clamp(ctx.n('luma', 0.25), 0, 1);
        if (ctx.b('invert', false)) {
          st.grayscalePct = Math.max(st.grayscalePct, 20 * f);
          ctx.overlay({ kind: 'fill', color: ctx.s('key', '#00ff00'), alpha: clamp(0.08 * f, 0, 0.2) });
        }
        if (ctx.b('defringe', false)) st.saturateMul *= clamp(1 - 0.12 * f, 0.5, 1.5);
      }
      return true;
    }
    case 'advancedchromakey': {
      let first: { color: string; threshold: number; mode: number } | null = null;
      for (let i = 1; i <= 4; i++) {
        if (!ctx.b(`c${i}active`, i <= 2)) continue;
        const c = { color: ctx.s(`c${i}color`, '#00ff00'), threshold: ctx.n(`c${i}threshold`, 0.1), mode: ctx.choice(`c${i}mode`, 0) };
        if (!first) first = c;
        if (c.mode === 0) ctx.overlay({ kind: 'fill', color: c.color, alpha: clamp(0.05 * f, 0, 0.15) });
      }
      if (first) {
        st.chromaKeyActive = true;
        st.chromaKeyColor = first.color;
        st.chromaKeyTolerance = clamp(first.threshold * 2 + 0.08, 0, 1);
      }
      if (ctx.b('showMask', false)) {
        st.grayscalePct = Math.max(st.grayscalePct, 70 * Math.min(1, f));
        st.contrastMul *= 1 + 0.4 * Math.min(1, f);
      }
      return true;
    }
    case 'spillclean': {
      const strength = clamp(ctx.n('strength', 0.5), 0, 1);
      st.saturateMul *= clamp(1 - strength * 0.26 * f, 0.4, 2);
      st.blurPx += clamp(ctx.n('blur', 50) * 0.01 * f, 0, 3);
      ctx.overlay({ kind: 'outline', color: ctx.choice('channel', 0) === 2 ? '#ff2222' : '#22ff22', alpha: clamp(strength * 0.16 * f, 0, 0.3) });
      return true;
    }
    case 'lumakey': {
      if (ctx.legacy || !ctx.has('high') && ctx.has('low')) {
        const low = clamp(ctx.nAny(['low', 'threshold'], 0.2), 0, 1);
        st.lumaKeyThreshold = low;
        st.lumaKeyInvert = ctx.b('invert', false);
        ctx.overlay({ kind: 'vignette', color: '#000000', alpha: clamp(low * 0.35 * f, 0, 0.4), params: { extent: 0.7, feather: 0.8, rounding: 1 } });
      } else {
        const style = ctx.choice('style', 0);
        const threshold = clamp(ctx.n('threshold', 0.3), 0, 1);
        const invert = ctx.b('invert', false);
        st.lumaKeyThreshold = style === 0 ? threshold * 0.5 : threshold;
        st.lumaKeyInvert = invert;
        st.contrastMul *= 1 + 0.08 * f;
      }
      return true;
    }
    case 'differencematte': {
      const threshold = clamp(ctx.n('threshold', 0.1), 0, 1);
      st.contrastMul *= 1 + 0.12 * f;
      ctx.overlay({ kind: 'vignette', color: '#000000', alpha: clamp(threshold * 0.7 * f + 0.04, 0, 0.4), params: { extent: 0.75, feather: 0.6, rounding: 1, matte: 1 } });
      return true;
    }
    case 'lumastamp': {
      const color = ctx.s('color', '#ff5566');
      const gammaAdj = ctx.n('gamma', 1);
      st.grayscalePct = Math.max(st.grayscalePct, 30 * Math.min(1, f));
      st.contrastMul *= clamp(1 + 0.16 * (gammaAdj > 1 ? 1 : 0.7) * f, 0.5, 2.5);
      if (ctx.b('invert', false)) st.invertPct = Math.max(st.invertPct, 30 * Math.min(1, f));
      ctx.overlay({ kind: ctx.choice('compositing', 0) === 1 ? 'fill' : 'outline', color, alpha: clamp(0.26 * f, 0, 0.55), params: { low: ctx.n('low', 0.1), high: ctx.n('high', 0.6), gamma: gammaAdj, stamp: 1 } });
      return true;
    }
    case 'solidmatte': {
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      const color = ctx.s('color', '#2d1ef6');
      if (ctx.b('punch', false)) {
        st.opacityMul *= clamp(1 - alpha * 0.5 * f, 0.05, 1);
        ctx.overlay({ kind: 'vignette', color, alpha: clamp(alpha * 0.4 * f, 0, 0.6), params: { extent: 0.8, feather: 0.4, rounding: 1 } });
      } else {
        ctx.overlay({ kind: 'fill', color, alpha: clamp(alpha * Math.min(1.2, f), 0, 1) });
      }
      return true;
    }
    case 'crop': {
      const l = clamp(ctx.n('left', 0), 0, 0.98);
      const tp = clamp(ctx.n('top', 0), 0, 0.98);
      const r = clamp(ctx.n('right', 0), 0, Math.max(0, 0.99 - l));
      const b = clamp(ctx.n('bottom', 0), 0, Math.max(0, 0.99 - tp));
      const rad = clamp(ctx.n('radius', 0), 0, 1) * 100;
      const inset = `inset(${(tp * 100).toFixed(2)}% ${(r * 100).toFixed(2)}% ${(b * 100).toFixed(2)}% ${(l * 100).toFixed(2)}%${rad > 0.1 ? ` round ${rad.toFixed(1)}px` : ''})`;
      if (l + tp + r + b > 0.0005 || rad > 0.1) st.clipPath = st.clipPath || inset;
      const feather = ctx.n('feather', 0);
      if (feather > 0.05) st.featherPx = Math.max(st.featherPx, clamp(feather * 0.22 * f, 0, 20));
      return true;
    }
    case 'wipe': {
      const ang = ctx.n('angle', 0);
      if (ctx.legacy && !ctx.has('start') && !ctx.has('end')) {
        const raw = ctx.nAny(['progress', 'amount'], ctx.progress * 100);
        const p = clamp(raw > 1.001 ? raw / 100 : raw, 0, 1);
        const clip = linearWipeClip(ang, p);
        if (clip) st.clipPath = clip;
      } else {
        const start = ctx.n('start', 0);
        const end = ctx.n('end', 1);
        const p = clamp(lerp(start, end, ctx.progress), 0, 1);
        const clip = linearWipeClip(ang, p);
        if (clip) st.clipPath = clip;
      }
      const soft = ctx.n('softness', 0) + ctx.n('feather', 0);
      if (soft > 0.05) st.featherPx = Math.max(st.featherPx, clamp(soft * 0.2 * Math.min(1, f), 0, 20));
      return true;
    }
    case 'radialwipe': {
      const prog = ctx.n('progress', 45);
      const start = ctx.n('start', 0);
      const c = ctx.pt('center', [0.5, 0.5]);
      const dir = ctx.choice('direction', 0);
      const count = clamp(Math.round(ctx.n('count', 1)), 1, 16);
      const wedgesExact = ctx.choice('wedges', 0) === 1;
      const wedges = wedgesExact ? count : 1;
      const deg = wedges > 1 ? prog : prog * Math.min(count, 16);
      const mask = radialWipeMask(deg, start, c[0], c[1], dir === 2 ? 'BOTH' : dir === 1 ? 'CCW' : 'CW', wedges);
      if (mask) st.maskImage = st.maskImage || mask;
      const soft = ctx.n('feather', 0);
      if (soft > 0.05) st.featherPx = Math.max(st.featherPx, clamp(soft * 0.16 * Math.min(1, f), 0, 16));
      return true;
    }
    case 'mattechoker': {
      const amount = clamp(ctx.n('amount', 0.75), 0.5, 1);
      const softness = clamp(ctx.n('softness', 0.1), 0.001, 0.5);
      st.contrastMul *= clamp(1 + (amount - 0.7) * 0.5 * f, 0.6, 2);
      st.featherPx = Math.max(st.featherPx, clamp(softness * 10 * Math.min(1, f), 0, 8));
      if (ctx.choice('method', 0) === 1) st.blurPx += clamp(ctx.n('blur', 10) * 0.05 * f, 0, 4);
      if (ctx.b('invert', false)) st.opacityMul *= clamp(1 - 0.12 * Math.min(1, f), 0.5, 1);
      ctx.overlay({ kind: 'outline', color: '#000000', alpha: clamp((amount - 0.5) * 0.22 * f, 0, 0.25) });
      return true;
    }
    case 'fringeclean': {
      const feather = clamp(ctx.n('feather', 0.5), 0, 1);
      st.blurPx += clamp(ctx.n('blur', 20) * 0.012 * f, 0, 3);
      st.saturateMul *= clamp(1 - 0.12 * feather * f, 0.5, 1.5);
      const c1 = ctx.s('color1', '#3366cc');
      const c2 = ctx.s('color2', '#3366cc');
      const c3 = ctx.s('color3', '#3366cc');
      ctx.overlay({ kind: 'outline', color: c1, alpha: clamp(0.12 * feather * f, 0, 0.28) });
      if (c2 !== c1) ctx.overlay({ kind: 'outline', color: c2, alpha: clamp(0.08 * feather * f, 0, 0.2) });
      if (c3 !== c1) ctx.overlay({ kind: 'outline', color: c3, alpha: clamp(0.08 * feather * f, 0, 0.2) });
      return true;
    }

    // ======================= OPACITY / VISIBILITY =======================
    case 'dissolve': {
      const pr = clamp(ctx.n('progress', 0.75), 0, 1);
      st.opacityMul *= clamp(pr, 0, 1);
      if (pr < 0.999) ctx.overlay({ kind: 'dissolve', alpha: clamp((1 - pr) * 0.85, 0, 0.85), params: { seed: ctx.n('seed', 0), grain: ctx.n('grain', 1), progress: pr } });
      return true;
    }
    case 'blockdissolve': {
      const strength = clamp(ctx.n('strength', 0.75), 0, 1);
      const bs = clamp(ctx.n('blockSize', 10), 1, 500);
      const stretch = ctx.pt('stretch', [1, 1]);
      const off = ctx.pt('offset', [0, 0]);
      st.opacityMul *= clamp(1 - strength * 0.42 * Math.min(1, f), 0.05, 1);
      ctx.overlay({ kind: 'blockdissolve', alpha: clamp(strength * 0.8 * Math.min(1.4, f), 0.05, 0.9), params: { blockSize: bs, stretchX: stretch[0], stretchY: stretch[1], seed: ctx.n('seed', 0), fade: ctx.n('fade', 0), offsetX: off[0], offsetY: off[1], strength } });
      return true;
    }
    case 'blink': {
      const freq = ctx.n('frequency', 2);
      const phase = (t * freq + 0.5) % 1;
      const visible = phase < 0.5;
      st.opacityMul *= visible ? 1 : 0;
      if (ctx.choice('style', 0) === 1) st.brightnessMul *= visible ? 1.05 : 0.92;
      return true;
    }
    case 'fade': {
      const fin = ctx.legacy ? ctx.nAny(['inSec', 'fadeIn'], 0.5) : ctx.n('fadeIn', 0.5);
      const fout = ctx.legacy ? ctx.nAny(['outSec', 'fadeOut'], 0.5) : ctx.n('fadeOut', 0.5);
      let k = 1;
      if (fin > 0.0005) k = Math.min(k, clamp(lt / fin, 0, 1));
      if (fout > 0.0005) k = Math.min(k, clamp((dur - lt) / fout, 0, 1));
      st.opacityMul *= k;
      return true;
    }
    case 'feather': {
      const strength = clamp(ctx.n('strength', 0.15), 0, 2);
      const iter = ctx.choice('style', 1) === 1 ? clamp(ctx.n('iter', 3), 1, 10) : 1;
      const soft = clamp(strength * 22 * (0.6 + iter * 0.2) * Math.min(1.5, f), 0, 40);
      st.featherPx = Math.max(st.featherPx, soft);
      if (ctx.choice('mode', 1) === 1) st.blurPx += clamp(strength * 1.2 * f, 0, 3);
      return true;
    }
    case 'flicker': {
      const speed = ctx.n('speed', 7);
      const intensity = ctx.legacy ? ctx.nAny(['amount', 'strength', 'intensity'], 0.75) : ctx.n('intensity', 0.75);
      const seed = ctx.n('seed', 0);
      if (ctx.choice('style', 0) === 1) {
        const k = 1 - clamp(intensity, 0, 1) * 0.38 * (0.5 + 0.5 * Math.sin(t * speed * 4 + seed));
        st.opacityMul *= clamp(k, 0.05, 1);
      } else {
        const step = Math.floor(t * speed * 2 + seed);
        const r = hash01(step * 3.7 + seed);
        st.opacityMul *= clamp(1 - clamp(intensity, 0, 1) * clamp(r * 1.5, 0, 1) * 0.9, 0.04, 1);
      }
      return true;
    }
    case 'pulseopacity': {
      const freq = ctx.n('frequency', 2);
      const strength = clamp(ctx.n('strength', 1), 0, 1);
      const ph = TWO_PI * (t * freq + ctx.n('phase', 0));
      const w = waveValue(ph, ctx.choice('wave', 0) === 1);
      st.opacityMul *= clamp(1 - strength * 0.5 * (1 - w), 0, 1);
      return true;
    }
    case 'vaporize': {
      const style = ctx.choice('style', 0);
      const pr = clamp(ctx.n('progress', 0.4), 0, 1);
      const dustColor = ctx.s('dustColor', '#ffffff');
      const colorMode = ctx.choice('colorMode', 0);
      const pixelSize = ctx.n('pixelSize', 2);
      st.opacityMul *= clamp(1 - pr * 0.4 * Math.min(1, f), 0.05, 1);
      if (style === 0 && pixelSize > 1) st.pixelateBlock = Math.max(st.pixelateBlock, Math.round(pixelSize * pr * 5));
      st.rgbSplitPx += style === 1 ? pr * 4 * f : 0;
      ctx.overlay({ kind: 'vaporize', color: colorMode === 0 ? dustColor : undefined, alpha: clamp((pr * 0.8 + 0.12) * Math.min(1.3, f), 0.05, 0.85), params: { style, progress: pr, pixelSize, speckSize: ctx.n('speckSize', 2), linesPerStep: ctx.n('linesPerStep', 4), driftAngle: ctx.n('driftAngle', -90), driftDistance: ctx.n('driftDistance', 40), speckLife: ctx.n('speckLife', 0.4), density: ctx.n('density', 0.6), colorMode, edgeSoftness: ctx.n('edgeSoftness', 0.25), seed: ctx.n('seed', 0), time: t } });
      return true;
    }

    // ======================= OTHER =======================
    case 'backdrop': {
      const mix = clamp(ctx.n('mix', 0), 0, 1);
      st.blurPx += mix * 7 * f;
      ctx.overlay({ kind: 'backdrop', alpha: clamp((mix * 0.9 + 0.06) * Math.min(1.5, f), 0.04, 0.85), params: { mix, mask: ctx.b('mask', true) ? 1 : 0, spill: ctx.b('spill', false) ? 1 : 0 } });
      return true;
    }
    case 'channelremap': {
      const r = ctx.choice('r', 0);
      const g = ctx.choice('g', 1);
      const b = ctx.choice('b', 2);
      const a = ctx.choice('a', 3);
      const changed = (r !== 0 ? 1 : 0) + (g !== 1 ? 1 : 0) + (b !== 2 ? 1 : 0);
      st.saturateMul *= clamp(1 - 0.18 * changed * f + 0.06 * (changed > 0 ? 1 : 0), 0.3, 2);
      st.hueRotateDeg += (r * 85 + g * 170 + b * 255) * 0.02 * f;
      st.contrastMul *= clamp(1 + 0.07 * changed * f, 0.5, 2);
      if (a !== 3) st.opacityMul *= clamp(0.55 + a * 0.075, 0.25, 1.2);
      ctx.overlay({ kind: 'fill', color: hsl(r * 120, 80, 55), alpha: clamp(0.09 * (r + g + b + 1) / 4 * f, 0, 0.3) });
      return true;
    }
    case 'channelremaphsv': {
      const h = ctx.choice('h', 0);
      const s = ctx.choice('s', 1);
      const v = ctx.choice('v', 2);
      const a = ctx.choice('a', 3);
      st.hueRotateDeg += (h - 0) * 18 * f + (s - 1) * 30 * f;
      st.saturateMul *= clamp(1 + (s - 1) * 0.25 * f + (h !== 0 ? 0.08 * f : 0), 0.3, 2.5);
      st.brightnessMul *= clamp(1 + (v - 2) * 0.16 * f, 0.4, 2);
      if (a !== 3) st.opacityMul *= clamp(0.55 + a * 0.075, 0.25, 1.2);
      if (v !== 2 || h !== 0) ctx.overlay({ kind: 'fill', color: hsl(h * 60, 70, 55), alpha: clamp(0.08 * f, 0, 0.25) });
      return true;
    }
    case 'fillbehind': {
      const blur = ctx.n('blur', 60);
      const bgA = clamp(ctx.n('bgAlpha', 1), 0, 1);
      const tint = clamp(ctx.n('tint', 0), 0, 1);
      const bgScale = clamp(ctx.n('bgScale', 1), 0.05, 20);
      st.blurPx += clamp(blur * 0.035 * f, 0, 6);
      st.dScale += (bgScale - 1) * 25 * f;
      st.saturateMul *= clamp(1 + ctx.n('saturation', 0) * 0.5 * f, 0, 3);
      st.brightnessMul *= clamp(1 + ctx.n('brightness', 0) * 0.5 * f, 0.2, 3);
      if (tint > 0.002) ctx.overlay({ kind: 'fill', color: ctx.s('tintColor', '#3d7eff'), alpha: clamp(tint * 0.35 * f, 0, 0.55) });
      const edge = clamp(ctx.n('edgeStrength', 0), 0, 1);
      if (edge > 0.002) ctx.overlay({ kind: 'outline', color: ctx.s('edgeColor', '#000000'), alpha: clamp(edge * 0.35 * f, 0, 0.5) });
      ctx.overlay({ kind: 'backdrop', alpha: clamp(bgA * 0.55 * Math.min(1.5, f), 0.04, 0.8), params: { blur, feather: ctx.n('feather', 0.05), gamma: ctx.n('gamma', 1), scanStrength: ctx.n('scanStrength', 0), scanCount: ctx.n('scanCount', 720), bg: 1 } });
      return true;
    }
    case 'magnifybackground': {
      const sc = clamp(ctx.n('scale', 1), 0.05, 50);
      st.dScale += (sc - 1) * 100 * f;
      if (ctx.b('magnify', false)) st.blurPx += clamp((sc - 1) * 4 * f, 0, 8);
      return true;
    }
    case 'parenthelper': {
      const sMode = ctx.choice('scaleMode', 0);
      const rMode = ctx.choice('rotateMode', 0);
      const sw = ctx.n('scaleWeight', 1);
      const rw = ctx.n('rotateWeight', 1);
      const auto = ctx.choice('autoRotate', 0);
      const rad = ctx.n('radiusAdjust', 0);
      if (auto > 0) {
        const a = t * 1.4 * rw;
        st.dRotation += Math.sin(a) * 8 * f * auto;
        st.dScale += Math.cos(a) * 4 * f * auto;
      }
      st.dScale += (sMode === 2 ? sw * 2 : (sMode === 1 ? 0 : (sw - 1) * 1.5)) * f;
      st.dRotation += (rMode === 2 ? rw * 1.2 : (rMode === 1 ? 0 : (rw - 1) * 0.8)) * f + rad * 0.01 * f;
      return true;
    }
    case 'echo': {
      const seconds = clamp(ctx.n('seconds', 0.5), -10, 10);
      const count = clamp(Math.round(ctx.nAny(['count', 'echoes'], 1)), 0, 10);
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      const mode = ctx.choice('mode', 1);
      const dir = seconds < 0 ? -1 : 1;
      const stepPx = 18 * clamp(Math.abs(seconds), 0.1, 3);
      for (let i = 1; i <= count; i++) {
        ctx.addCopy({ dx: dir * i * stepPx * 0.7 * Math.min(1.5, f), dy: i * 2.5 * dir * f, rot: 0, opacity: Math.pow(alpha, i) * (mode === 0 ? 0.9 : 0.72), scale: 1, blur: mode === 1 ? i * 0.35 * f : 0 });
      }
      return true;
    }
    case 'timequant': {
      const fps = clamp(ctx.n('fps', 5), 0.1, 120);
      const stepped = Math.floor(t * fps) / fps;
      st.dx += Math.round(Math.sin(stepped * 2.3) * 3) * 1.3 * f;
      st.dRotation += Math.round(Math.cos(stepped * 1.7) * 2) * 0.9 * f;
      ctx.overlay({ kind: 'scanlines', alpha: clamp(0.07 * f, 0, 0.2), params: { quant: 1, fps, stepped } });
      return true;
    }
    case 'timeslice': {
      const frames = clamp(ctx.n('frames', -2), -30, 30);
      st.dx += Math.sin(t * 5) * frames * 1.3 * f;
      st.rgbSplitPx += Math.abs(frames) * 0.35 * f;
      ctx.overlay({ kind: 'timeslice', alpha: clamp(0.3 * f + 0.1, 0.08, 0.6), params: { direction: ctx.choice('direction', 0), slices: clamp(Math.round(ctx.n('slices', 12)), 1, 64), frames, time: t } });
      return true;
    }
    case 'spritecontroller': {
      const dirMode = ctx.choice('directions', 0);
      const speed = ctx.b('sprint', false) ? ctx.n('sprintSpeed', 750) : ctx.b('run', false) ? ctx.n('runSpeed', 500) : ctx.n('walkSpeed', 300);
      const k = clamp(speed / 300, 0.15, 5) * Math.min(1.5, f);
      const bob = Math.abs(Math.sin(t * 7 * Math.sqrt(k)));
      if (dirMode === 1) {
        st.dx += Math.sin(t * 2.2 * Math.sqrt(k)) * 30 * k;
        st.dy += -bob * 6 * k;
      } else if (dirMode === 0) {
        st.dx += Math.sin(t * 2.0 * Math.sqrt(k)) * 26 * k;
        st.dy += Math.cos(t * 2.0 * Math.sqrt(k)) * 14 * k - bob * 5 * k;
      } else {
        st.dy += -bob * 4 * k;
        st.dRotation += Math.sin(t * 4 * Math.sqrt(k)) * 1.2 * k;
      }
      st.dScale += (ctx.choice('stopped', 0) === 1 ? 0 : bob * 1.2) * f;
      return true;
    }
    case 'collider2d': {
      const w = clamp(ctx.n('width', 200), 1, 20000);
      const h = clamp(ctx.n('height', 200), 1, 20000);
      ctx.overlay({ kind: 'outline', color: '#22d3ee', alpha: clamp(0.3 * f, 0.06, 0.55), params: { shape: ctx.choice('shape', 0), colW: w, colH: h, collider: 1 } });
      return true;
    }
    default:
      return false;
  }
}
