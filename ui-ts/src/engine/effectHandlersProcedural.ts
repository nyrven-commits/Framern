import { clamp, hsl, withAlpha, type FxContext } from './effectState';

const OMINO_PALETTES: string[][] = [
  ['#000000', '#ffffff'],
  ['#000000', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff', '#ffffff'],
  ['#000000', '#ff0000', '#00ff00', '#0000ff', '#ffff00', '#00ffff', '#ff00ff', '#ffffff'],
  ['#000000', '#333333', '#666666', '#999999', '#cccccc', '#ffffff'],
  ['#000000', '#555555', '#aaaaaa', '#ffffff'],
  ['#000000', '#888888', '#ffffff'],
  ['#000000', '#00aa00', '#ff5555', '#ffff55'],
  ['#000000', '#00aaaa', '#aa00aa', '#ffffff'],
  ['#000000', '#5555ff', '#55ffff', '#ff55ff', '#ffffff'],
  ['#1b1464', '#c70039', '#ffc300', '#ffffff'],
];

/** Procedural handlers (28 AbsentMotion effects). */
export function applyProceduralHandlers(ctx: FxContext): boolean {
  const st = ctx.state;
  const f = ctx.factor;
  const t = ctx.t;

  switch (ctx.slug) {
    case 'ominodiffusion': {
      const pal = ctx.choice('palette', 2);
      let colors = OMINO_PALETTES[clamp(pal, 0, OMINO_PALETTES.length - 1)];
      if (pal === 10) colors = [ctx.s('color1', '#000000'), ctx.s('color2', '#5555ff')];
      else if (pal === 11) colors = [ctx.s('color1', '#000000'), ctx.s('color2', '#5555ff'), ctx.s('color3', '#55ff55')];
      else if (pal === 12) colors = [ctx.s('color1', '#000000'), ctx.s('color2', '#5555ff'), ctx.s('color3', '#55ff55'), ctx.s('color4', '#55ffff')];
      else if (pal === 13) colors = [ctx.s('color1', '#000000'), ctx.s('color2', '#5555ff'), ctx.s('color3', '#55ff55'), ctx.s('color4', '#55ffff'), ctx.s('color5', '#ff5555')];
      else if (pal === 14) colors = [ctx.s('color1', '#000000'), ctx.s('color2', '#5555ff'), ctx.s('color3', '#55ff55'), ctx.s('color4', '#55ffff'), ctx.s('color5', '#ff5555'), ctx.s('color6', '#ff55ff')];
      const strength = clamp(ctx.n('strength', 1), 0.01, 1);
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      st.contrastMul *= clamp(1 + 0.3 * strength * f, 0.5, 3);
      st.grayscalePct = Math.max(st.grayscalePct, 100 * clamp(strength, 0, 1));
      ctx.overlay({ kind: 'gradient', colors, alpha: clamp(alpha * 0.55 * f, 0, 0.75), angle: ctx.n('angle', 0), style: 0, params: { map: 1, posterize: 1, steps: ctx.n('steps', 35), weight: ctx.n('weight', 0.75), falloff: ctx.n('falloff', 0), strength, blend: ctx.choice('blend', 0) } });
      return true;
    }
    case 'hexgrid': {
      const off = ctx.pt('offset', [0, 0]);
      const op = clamp(ctx.n('opacity', 0.5), 0, 1);
      const cnt = ctx.choice('colors', 2);
      ctx.overlay({ kind: 'hexgrid', colors: [ctx.s('color1', '#ff3a6e'), ctx.s('color2', '#35d0ff'), ctx.s('color3', '#ffd23f')], alpha: clamp(op * 0.65 * f, 0.04, 0.75), angle: ctx.n('angle', 0), params: { cell: ctx.n('cell', 80), stretch: ctx.n('stretch', 1), colors: cnt, opacity: op, gap: ctx.n('gap', 0.1), feather: ctx.n('feather', 0.1), blend: ctx.choice('blend', 0), offsetX: off[0] + t * 0, offsetY: off[1] } });
      return true;
    }
    case 'contourstrips': {
      ctx.overlay({ kind: 'contourstrips', color: ctx.s('color1', '#ff9933'), color2: ctx.s('color2', '#aa3399'), color3: ctx.s('edgeColor', '#223355'), alpha: clamp(0.36 * f, 0.05, 0.7), angle: ctx.n('angle', 0), params: { count: ctx.n('count', 10), height: ctx.n('height', 1), thickness: ctx.n('thickness', 0.005), phase: ctx.n('phase', 0) + t * 0.2, invert: ctx.b('invert', false) ? 1 : 0, lightAngle: ctx.n('lightAngle', 0), map: ctx.choice('map', 1), mask: ctx.b('mask', true) ? 1 : 0, style: ctx.choice('style', 0) } });
      return true;
    }
    case 'ribbon': {
      const amp = ctx.n('amplitude', 0.2);
      ctx.overlay({ kind: 'ribbon', color: ctx.s('color', '#2d1ef6'), color2: ctx.s('tint', '#88ccff'), alpha: clamp((0.28 + amp * 0.7) * f, 0.08, 0.75), angle: ctx.n('tilt', 0), params: { amplitude: amp, waves: ctx.n('waves', 3), width: ctx.n('width', 0.2), phase: ctx.n('phase', 0) + t * 0.35, shift: ctx.n('shift', 0), punch: ctx.b('punch', false) ? 1 : 0, soften: ctx.n('soften', 0.01), tintAmount: ctx.n('tintAmount', 0) } });
      return true;
    }
    case 'lensflare': {
      const c = ctx.pt('center', [0.75, 0.25]);
      const style = ctx.choice('style', 1);
      const br = ctx.n('brightness', 3);
      const alpha = style === 1 ? clamp(ctx.n('alpha', 1), 0, 1) : 1;
      st.brightnessMul *= 1 + clamp(br, 0, 10) * 0.03 * f;
      ctx.overlay({ kind: 'lensflare', x: c[0], y: c[1], color: ctx.s('color', '#2d1ef6'), alpha: clamp(alpha * 0.62 * f, 0, 0.85), params: { radius: ctx.n('radius', 1), brightness: br, shine: ctx.n('shine', -0.8), points: ctx.n('points', 6), blend: ctx.choice('blendMode', 2), style } });
      return true;
    }
    case 'scanlines': {
      const darkness = clamp(ctx.n('darkness', 0.4), 0, 1);
      const roll = ctx.n('roll_speed', 0.3);
      st.scanlinesAlpha = Math.max(st.scanlinesAlpha, clamp(darkness * 0.8 * f, 0, 0.8));
      ctx.overlay({ kind: 'scanlines', alpha: clamp(0.35 * f, 0.05, 0.55), params: { spacing: ctx.n('spacing', 6), darkness, roll: t * roll } });
      return true;
    }
    case 'stripes': {
      const w = ctx.n('width', 0.5);
      st.contrastMul *= 1 + 0.05 * f;
      ctx.overlay({ kind: 'stripes', color: ctx.s('color', '#2d1ef6'), alpha: clamp((0.2 + w * 0.28) * f, 0.06, 0.65), angle: ctx.n('angle', 45), params: { count: ctx.n('count', 10), width: w, phase: ctx.n('phase', 0) + t * 0.25, punch: ctx.b('punch', false) ? 1 : 0, smoothing: ctx.n('smoothing', 0.01) } });
      return true;
    }
    case 'voronoicells': {
      ctx.overlay({ kind: 'voronoi', color: ctx.s('color1', '#ffffff'), color2: ctx.s('color2', '#000000'), color3: ctx.s('lineColor', '#0000ff'), alpha: clamp(0.48 * f, 0.08, 0.75), params: { cellScale: ctx.n('cellScale', 1), phase: ctx.n('phase', 0) + t * 0.15, lineWidth: ctx.n('lineWidth', 0), seed: ctx.n('seed', 0) } });
      return true;
    }
    case 'star': {
      const p = ctx.pt('position', [0.5, 0.5]);
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      const br = ctx.n('brightness', 3);
      st.brightnessMul *= 1 + clamp(br, 0, 5) * 0.025 * f;
      ctx.overlay({ kind: 'star', x: p[0], y: p[1], color: ctx.s('color', '#2d1ef6'), alpha: clamp(alpha * 0.7 * f, 0, 0.9), params: { radius: ctx.n('radius', 0.3), brightness: br, shine: ctx.n('shine', -0.1), points: ctx.n('points', 5), blend: ctx.choice('blend', 2) } });
      return true;
    }
    case 'checker': {
      const off = ctx.pt('offset', [0, 0]);
      st.contrastMul *= 1 + 0.04 * f;
      ctx.overlay({ kind: 'checker', color: ctx.s('color', '#2d1ef6'), alpha: clamp(0.28 * f, 0.05, 0.55), angle: ctx.n('angle', 0), params: { cells: ctx.n('cells', 10), stretchX: 1, stretchY: 1, offsetX: off[0], offsetY: off[1], punch: ctx.b('punch', false) ? 1 : 0 } });
      return true;
    }
    case 'grid': {
      const off = ctx.pt('offset', [0, 0]);
      const w = ctx.n('width', 0.1);
      ctx.overlay({ kind: 'grid', color: ctx.s('color', '#ffffff'), alpha: clamp((0.22 + w * 0.45) * f, 0.06, 0.68), angle: ctx.n('angle', 0), params: { count: ctx.n('count', 10), spacing: ctx.n('spacing', 0.1), width: w, origin: ctx.choice('origin', 0), punch: ctx.b('punch', false) ? 1 : 0, smoothing: ctx.n('smoothing', 0.05), offsetX: off[0], offsetY: off[1], style: ctx.choice('style', 0) } });
      return true;
    }
    case 'dots': {
      const off = ctx.pt('offset', [0, 0]);
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      ctx.overlay({ kind: 'dots', color: ctx.s('color1', '#ffffff'), color2: ctx.s('color2', '#000000'), alpha: clamp(alpha * 0.55 * f, 0.05, 0.75), params: { zoom: ctx.n('zoom', 1), phase: ctx.n('phase', 0) + t * 0.2, dotRadius: ctx.n('dotRadius', 0.2), feather: ctx.n('feather', 0.1), density: ctx.n('density', 12), offsetX: off[0], offsetY: off[1], fill: ctx.n('fill', 1), blend: ctx.choice('blend', 0), seed: ctx.n('seed', 0), slack: ctx.n('slack', 1) } });
      return true;
    }
    case 'radialrays': {
      const c = ctx.pt('center', [0.5, 0.5]);
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      ctx.overlay({ kind: 'rays', x: c[0], y: c[1], color: ctx.s('color', '#2d1ef6'), alpha: clamp(alpha * 0.5 * f, 0, 0.8), angle: ctx.n('angle', 0), params: { count: ctx.n('count', 5), width: ctx.n('width', 0.5), reach: 1.5, style: 2 } });
      return true;
    }
    case 'lightning': {
      const glow = ctx.n('glow', 1);
      ctx.overlay({ kind: 'lightning', color: ctx.s('color', '#80a0ff'), from: ctx.pt('from', [0.5, 0.05]), to: ctx.pt('to', [0.5, 0.95]), alpha: clamp((0.32 + glow * 0.28) * f, 0.08, 0.85), params: { width: ctx.n('width', 4), jag: ctx.n('jag', 0.15), evolution: ctx.n('evolution', 0) + t * 0.7, glow, seed: ctx.n('seed', 0) } });
      return true;
    }
    case 'energybeam': {
      const op = clamp(ctx.n('opacity', 1), 0, 1);
      ctx.overlay({ kind: 'energybeam', color: ctx.s('color', '#4da6ff'), color2: ctx.s('haloColor', '#2b5cff'), from: ctx.pt('from', [-150, 100]), to: ctx.pt('to', [150, -100]), alpha: clamp(op * 0.72 * f, 0, 0.9), params: { width: ctx.n('width', 6), glow: ctx.n('glow', 1.2), halo: ctx.n('halo', 0.5), haloWidth: ctx.n('haloWidth', 40), progress: ctx.n('progress', 1), span: ctx.n('span', 1), wiggle: ctx.n('wiggle', 0.3), frequency: ctx.n('frequency', 6), evolution: ctx.n('evolution', 0) + t * 0.7, dim: ctx.n('dim', 0.4), blend: ctx.choice('blend', 0) } });
      return true;
    }
    case 'iridescence': {
      const alpha = clamp(ctx.n('alpha', 0.8), 0, 1);
      const sat = ctx.n('saturation', 0.6);
      const shift = ctx.n('shift', 0);
      const ev = ctx.n('evolution', 0) + t * 0.25;
      const colors = Array.from({ length: 8 }, (_, i) => hsl(i * 45 + shift * 60 + ev * 40, 65 + sat * 35, 62));
      ctx.overlay({ kind: 'iridescence', colors, alpha: clamp(alpha * 0.48 * f, 0.06, 0.68), params: { scale: ctx.n('scale', 1), evolution: ev, saturation: sat, blend: ctx.choice('blend', 0), seed: ctx.n('seed', 0) } });
      return true;
    }
    case 'starfield': {
      const off = ctx.pt('offset', [0, 0]);
      st.brightnessMul *= clamp(1 - ctx.n('darkMatter', 0.3) * 0.2 * f, 0.5, 1.2);
      ctx.overlay({ kind: 'starfield', alpha: clamp(0.42 * f, 0.08, 0.75), params: { scale: ctx.n('scale', 0.3), brightness: clamp(ctx.n('brightness', 0.015) * 40, 0.25, 2), dark: ctx.n('darkMatter', 0.3), offsetX: off[0], offsetY: off[1], drift: t } });
      return true;
    }
    case 'simplestarfield': {
      const pos = ctx.pt('position', [0, 0]);
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      ctx.overlay({ kind: 'starfield', color: ctx.s('color', '#ffffff'), alpha: clamp(alpha * 0.68 * f, 0.06, 0.82), params: { scale: ctx.n('scale', 1), size: ctx.n('starSize', 0.5), amount: ctx.n('amount', 25), brightness: clamp(ctx.n('brightness', 1), 0, 5), feather: ctx.n('feather', 0), blocky: ctx.choice('style', 0) === 1 ? 1 : 0, depth: ctx.n('depth', 0), offsetX: pos[0], offsetY: pos[1], drift: t, blend: ctx.choice('blend', 2) } });
      return true;
    }
    case 'particles': {
      const emission = ctx.choice('emission', 0);
      const amount = emission === 0 ? clamp(ctx.n('rate', 40) * 0.7, 4, 260) : clamp(ctx.n('count', 100) * 0.7, 4, 260);
      ctx.overlay({ kind: 'particles', color: ctx.s('color', '#ffffff'), color2: ctx.s('color2', '#8fd3ff'), alpha: clamp(0.68 * f, 0.08, 0.9), angle: ctx.n('direction', 90), params: { kind: ctx.choice('kind', 0), emitter: ctx.choice('emitter', 1), emission, rate: ctx.n('rate', 40), count: amount, lifetime: ctx.n('lifetime', 10), speed: ctx.n('speed', 30), direction: ctx.n('direction', 90), spread: ctx.n('spread', 40), gravity: ctx.n('gravity', 300), wind: ctx.n('wind', 0), swirl: ctx.n('swirl', 18), size: ctx.n('size', 1), tint: ctx.n('tint', 0), layer: ctx.choice('layer', 0), depth: ctx.b('depth', false) ? 1 : 0, start: ctx.n('start', 0), every: ctx.n('every', 0), beats: ctx.choice('beats', 0), bpm: ctx.n('bpm', 120), prewarm: ctx.b('prewarm', true) ? 1 : 0, lifeVariation: ctx.n('lifeVariation', 0.2), speedVariation: ctx.n('speedVariation', 0.5), sizeVariation: ctx.n('sizeVariation', 0.6), endSize: ctx.n('endSize', 1), drag: ctx.n('drag', 1.2), swirlSpeed: ctx.n('swirlSpeed', 0.25), spin: ctx.n('spin', 0), fadeIn: ctx.n('fadeIn', 0.05), fadeOut: ctx.n('fadeOut', 0.2), time: t } });
      return true;
    }
    case 'filmgrain': {
      const amt = ctx.n('amount', 0.5);
      st.grainAlpha = Math.max(st.grainAlpha, clamp((0.3 + amt * 0.5) * f, 0, 0.8));
      ctx.overlay({ kind: 'noise', alpha: clamp((0.2 + amt * 0.38) * f, 0.05, 0.68), params: { grainSize: ctx.n('grainSize', 4), phase: t * ctx.n('speed', 1), gray: 1, grain: 1, amount: amt } });
      return true;
    }
    case 'grunge': {
      const strength = ctx.n('strength', 1);
      const tint = ctx.n('tint', 0.15);
      st.contrastMul *= clamp(1 + 0.08 * strength * f, 0.5, 2.5);
      ctx.overlay({ kind: 'grunge', color: ctx.s('color', '#a8683a'), alpha: clamp((0.18 + strength * 0.36 + tint * 0.4) * f, 0.06, 0.7), params: { strength, grain: ctx.n('grain', 0.6), blotches: ctx.n('blotches', 0.6), scale: ctx.n('scale', 60), burn: ctx.n('burn', 0.6), tint, seed: ctx.n('seed', 0), evolution: t * 0.1 } });
      return true;
    }
    case 'turbulence': {
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      const inten = ctx.n('intensity', 1);
      const stretch = ctx.pt('stretch', [1, 1]);
      ctx.overlay({ kind: 'turbulence', color: ctx.s('color1', '#000000'), color2: ctx.s('color2', '#ffffff'), alpha: clamp(alpha * 0.5 * f * clamp(inten, 0.1, 1.5), 0.06, 0.7), params: { scale: ctx.n('scale', 1), evolution: ctx.n('evolution', 0) + t * 0.35, octaves: ctx.n('octaves', 6), bias: ctx.n('bias', 0), intensity: inten, stretchX: stretch[0], stretchY: stretch[1], blend: ctx.choice('blend', 0), seed: ctx.n('seed', 0) } });
      return true;
    }
    case 'clouds': {
      const stretch = ctx.pt('stretch', [1, 1]);
      const inten = ctx.n('intensity', 0.5);
      ctx.overlay({ kind: 'clouds', color: ctx.s('color1', '#000000'), color2: ctx.s('color2', '#ffffff'), alpha: clamp((0.24 + inten * 0.6) * f, 0.08, 0.75), params: { scale: ctx.n('scale', 1), octaves: ctx.n('octaves', 6), contrast: ctx.n('contrast', 2.6), gain: ctx.n('gain', 0.5), seed: ctx.n('seed', 0), stretchX: stretch[0], stretchY: stretch[1], evolution: t * 0.12 + ctx.pt('parallax', [0, 0])[0] * 0 } });
      return true;
    }
    case 'fractalridges': {
      const alpha = clamp(ctx.n('alpha', 1), 0, 1);
      const stretch = ctx.pt('stretch', [1, 1]);
      st.contrastMul *= clamp(1 + ctx.n('intensity', 1) * 0.12 * f, 0.5, 3);
      ctx.overlay({ kind: 'clouds', color: ctx.s('color1', '#000000'), color2: ctx.s('color2', '#ffffff'), alpha: clamp(alpha * 0.52 * f, 0.06, 0.75), params: { scale: ctx.n('scale', 1), octaves: ctx.n('octaves', 6), ridges: 1, intensity: ctx.n('intensity', 1), seed: ctx.n('seed', 0), stretchX: stretch[0], stretchY: stretch[1], evolution: ctx.n('evolution', 0) + t * 0.2 } });
      return true;
    }
    case 'blocknoise': {
      const strength = ctx.n('strength', 0.25);
      const off = ctx.pt('offset', [0, 0]);
      const freeze = ctx.b('freeze', false);
      const bs = ctx.n('blockSize', 20);
      st.pixelateBlock = Math.max(st.pixelateBlock, Math.round(bs * clamp(strength * 1.4, 0, 1) * Math.min(1, f)));
      ctx.overlay({ kind: 'blocknoise', alpha: clamp(strength * 1.7 * f, 0.06, 0.75), params: { blockSize: bs, strength, mono: ctx.b('mono', false) ? 1 : 0, extremes: ctx.b('extremes', false) ? 1 : 0, overshoot: ctx.n('overshoot', 2), blend: ctx.choice('blending', 1), seed: ctx.n('seed', 0), offsetX: off[0], offsetY: off[1], evolution: freeze ? 0 : t, speed: 1 } });
      return true;
    }
    case 'noise': {
      const amt = ctx.n('amount', 0.25);
      const off = ctx.pt('offset', [0, 0]);
      const freeze = ctx.b('freeze', false);
      st.grainAlpha = Math.max(st.grainAlpha, clamp(amt * 0.9 * f, 0, 0.7));
      ctx.overlay({ kind: 'noise', alpha: clamp(amt * 1.7 * f, 0.06, 0.8), params: { amount: amt, mono: ctx.b('mono', false) ? 1 : 0, extremes: ctx.b('extremes', false) ? 1 : 0, overshoot: ctx.n('overshoot', 2), offsetX: off[0], offsetY: off[1], phase: freeze ? 0 : t * 8 } });
      return true;
    }
    case 'static': {
      const amt = ctx.n('amount', 0.4);
      const grain = ctx.n('grain', 2);
      st.grainAlpha = Math.max(st.grainAlpha, clamp(amt * 0.95 * f, 0, 0.78));
      st.scanlinesAlpha = Math.max(st.scanlinesAlpha, clamp(amt * 0.3 * f, 0, 0.4));
      ctx.overlay({ kind: 'noise', alpha: clamp(amt * 1.25 * f, 0.08, 0.8), params: { grainSize: grain * 2, static: 1, phase: t * 16, amount: amt, mono: 1 } });
      return true;
    }
    case 'volumetricclouds': {
      const cov = clamp(ctx.n('coverage', 0.55), 0, 1);
      const sky = ctx.b('sky', true);
      const ev = ctx.n('evolution', 0) + t * 0.12;
      st.brightnessMul *= 1 + 0.05 * f;
      ctx.overlay({ kind: 'clouds', color: ctx.s('skyTop', '#2457a6'), color2: ctx.s('skyHorizon', '#a8cdf0'), color3: ctx.s('shadowColor', '#556b8c'), alpha: clamp((0.38 + cov * 0.36) * f, 0.2, 0.8), params: { coverage: cov, density: ctx.n('density', 1.2), height: ctx.n('height', 1.2), thickness: ctx.n('thickness', 1.6), scale: ctx.n('scale', 1), evolution: ev, sunAngle: ctx.n('sunAngle', 30), sunElevation: ctx.n('sunElevation', 28), sky: sky ? 1 : 0, vol: 1 } });
      return true;
    }
    default:
      return false;
  }
}
