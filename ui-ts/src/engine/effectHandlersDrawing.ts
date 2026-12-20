import { clamp, hsl, withAlpha, type FxContext } from './effectState';

/** Drawing & Edge handlers (23 AbsentMotion effects). */
export function applyDrawingHandlers(ctx: FxContext): boolean {
  const st = ctx.state;
  const f = ctx.factor;
  const t = ctx.t;
  const ff = Math.min(2.5, f);

  switch (ctx.slug) {
    case 'cartoon': {
      const strength = ctx.n('strength', 20);
      st.contrastMul *= clamp(1 + 0.16 * f + strength * 0.004 * f, 0.5, 3);
      st.saturateMul *= clamp(1 + 0.18 * f, 0.5, 2.5);
      ctx.overlay({ kind: 'outline', color: ctx.s('color', '#000000'), alpha: clamp(0.1 + strength * 0.006, 0.08, 0.5) * ff });
      return true;
    }
    case 'glow': {
      const radius = ctx.n('radius', 100);
      const alpha = clamp(ctx.n('alpha', 0.75), 0, 1);
      const color = ctx.s('color', '#ffffaa');
      const spread = ctx.choice('spread', 0);
      const rpx = Math.round(clamp(radius * 0.28, 1, 64) * clamp(ff, 0.3, 2));
      if (alpha * ff > 0.01) ctx.shadow(`drop-shadow(0 0 ${rpx}px ${withAlpha(color, clamp(alpha * 0.9 * ff, 0, 1))})`);
      ctx.overlay({ kind: 'glow', color, alpha: clamp(alpha * (spread === 1 ? 0.34 : 0.22) * ff, 0, 0.55), params: { radius, hardness: ctx.n('hardness', 0.5), blendMode: ctx.choice('blendMode', 2), spread } });
      return true;
    }
    case 'outline': {
      const style = ctx.choice('style', 0);
      const radius = style === 1 ? ctx.n('rawRadius', 5) >= 0 ? ctx.n('rawRadius', 5) : ctx.n('radius', 5) : ctx.n('radius', 5);
      const color = ctx.s('color', '#000000');
      const r = clamp(radius, 0, 40) * Math.min(1.5, ff);
      if (style === 1) {
        st.contrastMul *= clamp(1 + 0.15 * ff, 0.5, 3);
        ctx.overlay({ kind: 'fill', color, alpha: clamp(0.16 * ff, 0, 0.45) });
        ctx.overlay({ kind: 'outline', color, alpha: clamp(0.25 + radius * 0.01, 0.1, 0.6) * Math.min(1, ff) });
      } else if (r > 0.05) {
        const d = r.toFixed(1);
        if (style === 2) {
          ctx.shadow(`drop-shadow(${d}px 0 0 ${color}) drop-shadow(${-d}px 0 0 ${color})`);
        } else {
          ctx.shadow(`drop-shadow(${d}px 0 0 ${color}) drop-shadow(${-d}px 0 0 ${color}) drop-shadow(0 ${d}px 0 ${color}) drop-shadow(0 ${-d}px 0 ${color})`);
        }
        ctx.overlay({ kind: 'outline', color, alpha: clamp(0.08 + r * 0.012, 0.05, 0.35) * Math.min(1, ff), params: { radius: r, style } });
      }
      return true;
    }
    case 'innerglow': {
      const blur = ctx.n('blur', 30);
      const inten = ctx.n('intensity', 1);
      const op = clamp(ctx.n('opacity', 1), 0, 1);
      st.blurPx += clamp(blur * 0.025 * f, 0, 5);
      ctx.overlay({ kind: 'innerglow', color: ctx.s('color', '#ffffff'), alpha: clamp(op * inten * 0.32 * f, 0, 0.65), params: { blur, intensity: inten, corners: ctx.choice('corners', 0), blend: ctx.choice('blend', 0) } });
      return true;
    }
    case 'edgeglow': {
      const threshold = ctx.n('threshold', 0.1);
      const spread = ctx.n('spread', 1.5);
      const strength = ctx.n('strength', 0.1);
      const color = ctx.s('color', '#ff3cf0');
      const tint = clamp(ctx.n('tint', 0), 0, 1);
      st.contrastMul *= clamp(1 + strength * 1.1 * f, 0.5, 2.8);
      st.brightnessMul *= clamp(1 + ctx.n('brightness', 0) * 0.4 * f, 0.5, 2);
      if (tint > 0.005) ctx.overlay({ kind: 'fill', color: ctx.s('tintColor', '#ffffff'), alpha: clamp(tint * 0.22 * f, 0, 0.4) });
      ctx.overlay({ kind: 'edgeglow', color, alpha: clamp((0.16 + strength * 0.9 + spread * 0.03) * ff, 0.08, 0.68), params: { threshold, blur: ctx.n('blur', 12), smoothing: ctx.n('smoothing', 5), spread, edges: ctx.n('edges', 1), strength, own: ctx.n('own', 0), invert: ctx.b('invert', false) ? 1 : 0, gamma: ctx.n('gamma', 1), mask: ctx.b('mask', false) ? 1 : 0, hardEdges: ctx.n('hardEdges', 0), style: ctx.choice('style', 1) } });
      return true;
    }
    case 'contourlines': {
      const color = ctx.s('color', '#ffffff');
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      st.contrastMul *= 1 + 0.06 * f;
      ctx.overlay({ kind: 'contour', color, alpha: clamp(alpha * 0.45 * ff, 0, 0.75), params: { blur: ctx.n('blur', 20), width: ctx.n('width', 3), fill: ctx.n('fill', 1), count: ctx.n('count', 1), phase: ctx.n('phase', 0) + t * 0.15, spread: ctx.choice('spread', 0), offset: ctx.n('offset', 0) } });
      return true;
    }
    case 'contourgradient': {
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      st.contrastMul *= 1 + 0.06 * f;
      ctx.overlay({ kind: 'contour', color: ctx.s('color1', '#ff3c6e'), color2: ctx.s('color2', '#3cc8ff'), alpha: clamp(alpha * 0.45 * ff, 0, 0.75), params: { blur: ctx.n('blur', 25), fill: ctx.n('fill', 1), fade: ctx.b('fade', false) ? 1 : 0, spread: ctx.choice('spread', 0), offset: ctx.n('offset', 0), phase: t * 0.15, gradient: 1 } });
      return true;
    }
    case 'electricedges': {
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      const glow = ctx.n('glow', 0.5);
      const strength = ctx.n('strength', 0.42);
      st.contrastMul *= 1 + 0.09 * f;
      ctx.overlay({ kind: 'lightning', color: ctx.s('color', '#ffffff'), color2: ctx.s('glowColor', '#3c8cff'), alpha: clamp(alpha * (0.34 + strength) * 0.75 * ff, 0.08, 0.8), params: { blur: ctx.n('blur', 30), thickness: ctx.n('thickness', 0.8), detail: ctx.n('detail', 2), distortion: ctx.n('distortion', 0.5), glow, strength, evolution: ctx.n('evolution', 0) + t * 0.5, seed: ctx.n('seed', 0), fill: ctx.n('fill', 1), maskStrength: ctx.n('maskStrength', 0), contours: ctx.b('contours', false) ? 1 : 0, count: ctx.n('count', 20), phase: ctx.n('phase', 0), contourAngle: ctx.n('contourAngle', 0), electric: 1 } });
      return true;
    }
    case 'glowscan': {
      const style = ctx.choice('style', 1);
      const color = style === 1 ? ctx.s('tint', '#0088ff') : ctx.s('color', '#7fd4ff');
      const pos = style === 0 ? ctx.n('position', 0.5) : 0.5;
      const vel = style === 0 ? ctx.n('speed', 1) : 0.6;
      const inten = style === 0 ? ctx.n('intensity', 1) : clamp(ctx.n('alpha', 1), 0, 1) * 1.5;
      const sweep = ((pos + t * vel * 0.35) % 1 + 1) % 1;
      ctx.overlay({ kind: 'glowscan', color, y: sweep, alpha: clamp((style === 0 ? inten * (ctx.n('softness', 0.1) * 3 + 0.3) : inten * 0.34) * ff, 0.06, 0.7), params: { style, position: sweep, width: ctx.n('width', 0.2), softness: ctx.n('softness', 0.1), blur: ctx.n('blur', 20), threshold: ctx.n('threshold', 0.5), radius: ctx.n('radius', 0.1), feather: ctx.n('feather', 2), smoothing: ctx.n('smoothing', 0.05), fill: ctx.n('fill', 1), blend: ctx.n('blend', 0), show: ctx.b('show', false) ? 1 : 0 } });
      return true;
    }
    case 'edgedetect': {
      const strength = ctx.n('strength', 2);
      const invert = ctx.b('invert', false);
      const style = ctx.choice('style', 0);
      st.contrastMul *= clamp(1 + strength * 0.24 * f, 0.5, 4);
      st.saturateMul *= clamp(1 - strength * 0.14 * f, 0, 2);
      st.brightnessMul *= clamp(1 - strength * 0.06 * f, 0.3, 2);
      ctx.overlay({ kind: 'outline', color: invert ? '#ffffff' : '#000000', alpha: clamp((0.08 + strength * 0.055) * ff, 0.06, 0.5), params: { threshold: ctx.n('threshold', 0), spacing: ctx.n('spacing', 1), style, invert: invert ? 1 : 0, edge: 1 } });
      return true;
    }
    case 'emboss': {
      const strength = ctx.n('strength', 1);
      const angle = ctx.n('angle', 45);
      st.contrastMul *= clamp(1 + strength * 0.35 * f, 0.5, 3);
      st.saturateMul *= clamp(1 - strength * 0.2 * f, 0, 2);
      st.brightnessMul *= clamp(1 + strength * 0.08 * f, 0.5, 2);
      ctx.overlay({ kind: 'lighting', color: '#ffffff', angle, alpha: clamp(0.17 * strength * ff, 0.05, 0.5), params: { emboss: 1, strength } });
      ctx.overlay({ kind: 'lighting', color: '#000000', angle: angle + 180, alpha: clamp(0.14 * strength * ff, 0.05, 0.45), params: { emboss: 1, strength } });
      return true;
    }
    case 'smoothbevel': {
      const style = ctx.choice('style', 1);
      const hi = style === 1 ? ctx.s('color_s', '#ffffff') : ctx.s('highlight', '#ffffff');
      const lo = style === 1 ? ctx.s('color_d', '#ffffff') : ctx.s('shadow', '#000000');
      const angS = style === 1 ? ctx.n('angle_s', 45) : ctx.n('angle', 135);
      const angD = style === 1 ? ctx.n('angle_d', 45) : ctx.n('angle', 135) + 180;
      const intS = style === 1 ? ctx.n('intensity_s', 1) : ctx.n('intensity', 0.6);
      const intD = style === 1 ? ctx.n('intensity_d', 0.5) : ctx.n('intensity', 0.6);
      st.contrastMul *= clamp(1 + 0.14 * Math.max(intS, intD) * f, 0.5, 3);
      ctx.overlay({ kind: 'lighting', color: hi, angle: angS, alpha: clamp(0.2 * intS * ff, 0.05, 0.52), params: { bevel: 1, blur: ctx.n('blur', 44), depth: ctx.n('depth', 1), elev: style === 1 ? ctx.n('elevation_s', 2.2) : 1 } });
      ctx.overlay({ kind: 'lighting', color: lo, angle: angD, alpha: clamp(0.17 * intD * ff, 0.05, 0.45), params: { bevel: 1, blur: ctx.n('blur', 44), depth: ctx.n('depth', 1), elev: style === 1 ? ctx.n('elevation_d', 0) : 1 } });
      return true;
    }
    case 'roughenedges': {
      const strength = ctx.n('strength', 0.2);
      st.blurPx += clamp(strength * 1.5 * f, 0, 5);
      ctx.overlay({ kind: 'grunge', alpha: clamp((0.14 + strength * 0.42) * ff, 0.08, 0.55), params: { strength, evolution: ctx.n('evolution', 0) + t * 0.3, detail: ctx.n('detail', 1), seed: ctx.n('seed', 0), octaves: ctx.n('octaves', 6), blur: ctx.n('blur', 12), inside: ctx.n('inside', 1), rough: 1 } });
      return true;
    }
    case 'halftone': {
      const style = ctx.choice('style', 0);
      const strength = clamp(ctx.n('strength', 0.5), 0, 1);
      st.contrastMul *= 1 + 0.1 * f;
      ctx.overlay({ kind: 'halftone', color: style === 0 ? '#000000' : ctx.s('ink', '#103152'), color2: style === 0 ? '#ffffff' : ctx.s('paper', '#fcecda'), angle: ctx.n('angle', 45), alpha: clamp((style === 0 ? 0.34 : 0.16 + strength * 0.5) * ff, 0.08, 0.68), params: { cell: ctx.n('cell', 10), colored: ctx.b('colored', true) ? 1 : 0, strength, phase: ctx.n('phase', 0.5) + t * 0.1, style } });
      return true;
    }
    case 'halftonelines': {
      st.contrastMul *= 1 + 0.08 * f;
      ctx.overlay({ kind: 'halftone', color: ctx.s('color1', '#113355'), color2: ctx.s('color2', '#ffeedd'), angle: ctx.n('angle', 45), alpha: clamp(ctx.n('strength', 0.5) * 0.7 * ff, 0.08, 0.65), params: { line: 1, amount: ctx.n('amount', 100), phase: ctx.n('phase', 0) + t * 0.1 } });
      return true;
    }
    case 'cmykhalftone': {
      ctx.overlay({ kind: 'halftone', colors: ['#00ffff', '#ff00ff', '#ffff00', hsl(0, 0, clamp(100 - ctx.n('black', 0) * 100, 0, 100))], angle: ctx.n('angle', 45), alpha: clamp((0.22 + ctx.n('strength', 0.5) * 0.55) * ff, 0.1, 0.66), params: { cmyk: 1, amount: ctx.n('amount', 100), black: ctx.n('black', 0), phase: ctx.n('phase', 0.5) + t * 0.12, style: ctx.choice('style', 0) } });
      return true;
    }
    case 'ascii': {
      const contrast = ctx.n('contrast', 1.2);
      st.contrastMul *= clamp(1 + (contrast - 1) * 0.3 * f, 0.6, 2.5);
      st.brightnessMul *= clamp(1 + ctx.n('brightness', 0) * 0.4 * f, 0.5, 2);
      ctx.overlay({ kind: 'ascii', color: ctx.s('textColor', '#ffffff'), color2: ctx.s('background', '#000000'), alpha: clamp((0.3 + contrast * 0.16) * ff, 0.1, 0.72), text: ctx.s('characters', ' .:-=+*#%@'), params: { cell: ctx.n('cell', 12), charset: ctx.choice('charset', 0), colorMode: ctx.choice('colorMode', 0), bg: ctx.choice('backgroundMode', 1), contrast, brightness: ctx.n('brightness', 0), invert: ctx.b('invert', false) ? 1 : 0, edges: ctx.n('edges', 0) } });
      return true;
    }
    case 'pixeltiles': {
      const tile = clamp(ctx.n('tile', 16), 2, 256);
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      st.pixelateBlock = Math.max(st.pixelateBlock, Math.round(tile * 0.5));
      ctx.overlay({ kind: 'pixeltiles', color: ctx.s('foreground', '#ffffff'), color2: ctx.s('background', '#000000'), alpha: clamp(alpha * 0.5 * ff, 0.06, 0.7), params: { tile, pattern: ctx.choice('pattern', 3), tone: ctx.choice('tone', 0), detail: ctx.n('detail', 8), levels: ctx.n('levels', 8), brightness: ctx.n('brightness', 0), contrast: ctx.n('contrast', 1), original: ctx.b('original', false) ? 1 : 0, transparent: ctx.b('transparent', false) ? 1 : 0, chaos: ctx.b('chaos', false) ? 1 : 0, chaosAmount: ctx.n('chaosAmount', 0.25), chaosSpeed: ctx.n('chaosSpeed', 0), seed: ctx.n('seed', 1), scramble: ctx.b('scramble', false) ? 1 : 0 } });
      return true;
    }
    case 'smoothedges': {
      st.blurPx += clamp(ctx.n('blur', 12) * 0.06 * f, 0, 7);
      st.featherPx = Math.max(st.featherPx, ctx.b('mask', false) ? 0 : clamp(2 + ctx.n('blur', 12) * 0.08, 0, 10) * Math.min(1, f));
      return true;
    }
    case 'drawingprogress': {
      const style = ctx.choice('style', 1);
      const p = style === 1 ? clamp(ctx.progress, 0, 1) : clamp(1 - ctx.progress, 0, 1);
      const start = ctx.n('start', 0);
      const end = ctx.n('end', 1);
      const vis = style === 1 ? clamp((p - start) / Math.max(0.001, end - start), 0, 1) : clamp(p + (1 - end), 0, 1);
      if (vis < 0.999) st.clipPath = ctx.state.clipPath || linearRevealClip(vis);
      return true;
    }
    case 'stroketaper': {
      const start = clamp(ctx.n('start', 0), 0, 1);
      const end = clamp(ctx.n('end', 1), 0, 1);
      const p = ctx.legacy ? clamp(ctx.progress, 0, 1) : clamp(lerpLocal(start, end, ctx.progress), 0, 1);
      if (p < 0.999) st.clipPath = st.clipPath || linearRevealClip(p);
      st.dScale *= clamp(0.9 + p * 0.1, 0.8, 1);
      return true;
    }
    case 'strokecolor': {
      const color = ctx.s('color', '#2d1ef6');
      ctx.overlay({ kind: 'fill', color, alpha: clamp(0.2 * f, 0, 0.45) });
      ctx.overlay({ kind: 'outline', color, alpha: clamp(0.25 * f, 0.05, 0.5) });
      return true;
    }
    case 'lightsweep': {
      const ang = ctx.n('angle', 25);
      const width = ctx.n('width', 120);
      const soft = ctx.n('softness', 90);
      const inten = ctx.n('intensity', 1);
      const speed = ctx.n('speed', 1);
      const pos = ctx.n('position', 0);
      const sweep = ((pos + t * speed * 0.28) % 1 + 1) % 1;
      ctx.overlay({ kind: 'lightsweep', angle: ang, alpha: clamp(0.32 * inten * ff, 0, 0.8), params: { width, softness: soft, intensity: inten, speed, position: sweep } });
      return true;
    }
    default:
      return false;
  }
}

function linearRevealClip(progress: number): string {
  const p = clamp(progress, 0, 1);
  if (p <= 0.001) return 'polygon(0% 0%, 0% 0%, 0% 0%)';
  if (p >= 0.999) return '';
  return `polygon(0% 0%, ${(p * 100).toFixed(2)}% 0%, ${(p * 100).toFixed(2)}% 100%, 0% 100%)`;
}

function lerpLocal(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
