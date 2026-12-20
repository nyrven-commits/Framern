import { clamp, withAlpha, hsl, parsePalette, type FxContext } from './effectState';

/** Color & Light + Blur handlers (71 AbsentMotion effects). */
export function applyColorBlurHandlers(ctx: FxContext): boolean {
  const st = ctx.state;
  const f = ctx.factor;
  const t = ctx.t;
  const lt = ctx.lt;

  switch (ctx.slug) {
    // ======================= COLOR & LIGHT =======================
    case 'huesaturation': {
      const hue = ctx.n('hue', 60);
      const sat = ctx.n('saturation', 1.4);
      const vib = ctx.n('vibrance', 0);
      const light = ctx.n('lightness', 0);
      st.hueRotateDeg += hue * f;
      st.saturateMul *= clamp(1 + (sat - 1) * f + vib * 0.45 * f, 0, 4);
      st.brightnessMul *= clamp(1 + light * 0.5 * f, 0.2, 3);
      return true;
    }
    case 'hueshift': {
      if (ctx.legacy || ctx.has('degrees')) {
        st.hueRotateDeg += (ctx.n('degrees', 45) + ctx.n('autoCycle', 0) * t) * f;
      } else {
        st.hueRotateDeg += ctx.n('hue', 0) * f;
      }
      return true;
    }
    case 'saturationvibrance': {
      st.saturateMul *= clamp(1 + ctx.n('saturation', 0) * f + (ctx.n('vibrance', 1) - 1) * 0.5 * f, 0, 4);
      return true;
    }
    case 'hsl': {
      const ranges = ['red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'magenta'];
      const prefix = ranges[clamp(ctx.choice('range', 0), 0, 7)];
      st.hueRotateDeg += ctx.n(`${prefix}Hue`, 0) * 0.36 * f;
      st.saturateMul *= clamp(1 + (ctx.n(`${prefix}Saturation`, 0) / 100) * f, 0, 4);
      st.brightnessMul *= clamp(1 + (ctx.n(`${prefix}Lightness`, 0) / 100) * 0.5 * f, 0.2, 3);
      return true;
    }
    case 'brightnesscontrast': {
      st.brightnessMul *= clamp(1 + ctx.n('brightness', 0.1) * 0.85 * f, 0.05, 4);
      st.contrastMul *= clamp(1 + ctx.n('contrast', 0.3) * 0.55 * f, 0.1, 4);
      return true;
    }
    case 'coloradjust': {
      st.brightnessMul *= clamp(1 + ctx.n('brightness', 0) * 0.85 * f, 0.05, 4);
      st.contrastMul *= clamp(1 + ctx.n('contrast', 0) * 0.5 * f, 0.1, 4);
      st.saturateMul *= clamp((1 + (ctx.n('saturation', 1) - 1) * f) * (1 + ctx.n('vibrance', 0) * 0.25 * f), 0, 4);
      return true;
    }
    case 'solid': {
      const amt = clamp(ctx.n('amount', 1) * f, 0, 1);
      if (amt > 0.002) ctx.overlay({ kind: 'fill', color: ctx.s('color', '#2d1ef6'), alpha: amt, style: ctx.choice('blend', 0) });
      return true;
    }
    case 'gradientoverlay': {
      const off = ctx.pt('offset', [0, 0]);
      ctx.overlay({
        kind: 'gradient',
        color: ctx.s('color1', '#3a1c71'),
        color2: ctx.s('color2', '#ffaf7b'),
        alpha: clamp(ctx.n('opacity', 0.6) * f, 0, 1),
        angle: ctx.n('angle', 90),
        scale: ctx.n('scale', 1),
        style: ctx.choice('shape', 0),
        blend: ctx.choice('blend', 0),
        x: off[0],
        y: off[1],
      });
      return true;
    }
    case 'fourcolor': {
      const pts = [
        ctx.pt('point1', [-400, -400]),
        ctx.pt('point2', [400, -400]),
        ctx.pt('point3', [400, 400]),
        ctx.pt('point4', [-400, 400]),
      ];
      ctx.overlay({
        kind: 'fourcolor',
        colors: [ctx.s('color1', '#ff3c6e'), ctx.s('color2', '#ffc83c'), ctx.s('color3', '#3cc8ff'), ctx.s('color4', '#6e3cff')],
        alpha: clamp(ctx.n('opacity', 0.7) * f, 0, 1),
        params: {
          x1: pts[0][0], y1: pts[0][1], x2: pts[1][0], y2: pts[1][1],
          x3: pts[2][0], y3: pts[2][1], x4: pts[3][0], y4: pts[3][1],
          softness: ctx.n('softness', 1),
        },
        style: ctx.choice('blend', 0),
      });
      return true;
    }
    case 'colorbalance': {
      const amt = clamp(ctx.n('amount', 0.5) * f, 0, 1);
      ctx.overlay({ kind: 'fill', color: ctx.s('shadows', '#3060a0'), alpha: amt * 0.28 });
      ctx.overlay({ kind: 'fill', color: ctx.s('midtones', '#808080'), alpha: amt * 0.14 });
      ctx.overlay({ kind: 'fill', color: ctx.s('highlights', '#ffb070'), alpha: amt * 0.24 });
      return true;
    }
    case 'colorwheels': {
      const liftA = clamp(ctx.n('liftAmount', 0.3) * f, 0, 1);
      const gammaA = clamp(ctx.n('gammaAmount', 0) * f, 0, 1);
      const gainA = clamp(ctx.n('gainAmount', 0.3) * f, 0, 1);
      const offA = clamp(ctx.n('offsetAmount', 0) * f, 0, 1);
      if (liftA > 0.005) ctx.overlay({ kind: 'fill', color: hsl(ctx.n('liftHue', 210), 70, 55), alpha: liftA * 0.24 });
      if (gammaA > 0.005) ctx.overlay({ kind: 'fill', color: hsl(ctx.n('gammaHue', 0), 70, 55), alpha: gammaA * 0.24 });
      if (gainA > 0.005) ctx.overlay({ kind: 'fill', color: hsl(ctx.n('gainHue', 35), 75, 58), alpha: gainA * 0.24 });
      if (offA > 0.005) ctx.overlay({ kind: 'fill', color: hsl(ctx.n('offsetHue', 0), 70, 55), alpha: offA * 0.2 });
      st.brightnessMul *= clamp(1 + (ctx.n('liftLevel', 0) + ctx.n('gainLevel', 0) + ctx.n('gammaLevel', 0)) * 0.25 * f, 0.3, 2.5);
      return true;
    }
    case 'splittone': {
      const shA = clamp(ctx.n('shadowAmount', 0.6) * f, 0, 1);
      const hiA = clamp(ctx.n('highlightAmount', 0.6) * f, 0, 1);
      ctx.overlay({ kind: 'fill', color: hsl(ctx.n('shadowHue', 200), 75, 40), alpha: shA * 0.34 });
      ctx.overlay({ kind: 'fill', color: hsl(ctx.n('highlightHue', 35), 85, 58), alpha: hiA * 0.3 });
      st.brightnessMul *= clamp(1 + (ctx.n('shadowLevel', 0) + ctx.n('highlightLevel', 0)) * 0.3 * f, 0.3, 2.5);
      return true;
    }
    case 'temperature': {
      const k = clamp((ctx.n('kelvin', 3200) - 6500) / 6500, -1, 1);
      const str = clamp(ctx.n('strength', 1), 0, 1) * f;
      if (Math.abs(k) > 0.005) {
        ctx.overlay({ kind: 'fill', color: k < 0 ? '#ff9838' : '#6fb4ff', alpha: clamp(Math.abs(k) * 0.55 * str, 0, 0.65) });
      }
      return true;
    }
    case 'duotone': {
      const amt = clamp(ctx.n('amount', 1) * f, 0, 1);
      st.grayscalePct = Math.max(st.grayscalePct, amt * 100);
      st.contrastMul *= clamp(1 + (ctx.n('contrast', 1) - 1) * 0.4 * f, 0.3, 3);
      if (amt > 0.005) {
        ctx.overlay({ kind: 'fill', color: ctx.s('color1', '#000000'), alpha: amt * 0.2 });
        ctx.overlay({ kind: 'fill', color: ctx.s('color2', '#FFFFFF'), alpha: amt * 0.16 });
      }
      return true;
    }
    case 'gradientmap': {
      const op = clamp(ctx.n('opacity', 1) * f, 0, 1);
      st.saturateMul *= clamp(1 - 0.25 * f * op, 0.2, 2);
      ctx.overlay({
        kind: 'gradient',
        colors: [ctx.s('color1', '#1b1464'), ctx.s('color2', '#d4145a'), ctx.s('color3', '#fbb03b')],
        alpha: op * 0.55,
        angle: 90,
        style: 0,
        params: {
          repeat: ctx.n('repeat', 1),
          phase: ctx.n('phase', 0),
          reverse: ctx.b('reverse', false) ? 1 : 0,
          squeeze: ctx.n('squeeze', 0),
          map: 1,
        },
      });
      return true;
    }
    case 'spectralmap': {
      const colors = Array.from({ length: 7 }, (_, i) => hsl(i * 55 + ctx.n('phase', 0) * 60, 90, 55));
      ctx.overlay({
        kind: 'gradient',
        colors,
        alpha: clamp(ctx.n('alpha', 1) * f * 0.55, 0, 1),
        angle: 90,
        style: 0,
        params: { repeat: ctx.n('repeat', 1), phase: ctx.n('phase', 0), map: 1 },
      });
      if (ctx.b('reverse', false)) st.invertPct = Math.max(st.invertPct, 100 * f);
      return true;
    }
    case 'exposure': {
      if (ctx.legacy || ctx.has('exposure')) {
        const exp = ctx.n('exposure', 18);
        const gam = ctx.n('gamma', 105) / 100;
        st.brightnessMul *= Math.max(0.2, 1 + (exp / 100) * f);
        if (Math.abs(gam - 1) > 0.001) st.contrastMul *= clamp(1 + (gam - 1) * 0.6 * f, 0.4, 2.5);
      } else {
        const stops = ctx.n('stops', 0.7);
        const offset = ctx.n('offset', 0);
        const gamma = ctx.n('gamma', 1);
        st.brightnessMul *= clamp(Math.pow(2, stops * f) + offset * 0.5 * f, 0.05, 8);
        if (Math.abs(gamma - 1) > 0.001) {
          st.brightnessMul *= Math.pow(gamma, 0.25 * f);
          st.contrastMul *= Math.pow(gamma, 0.4 * f);
        }
      }
      return true;
    }
    case 'invert': {
      st.invertPct = Math.max(st.invertPct, clamp(ctx.n('amount', 1) * f, 0, 1) * 100);
      if (ctx.b('invert_alpha', false)) st.opacityMul *= 1 - 0.15 * f;
      return true;
    }
    case 'levels': {
      const inB = clamp(ctx.n('inBlack', 0.1), 0, 0.95);
      const inW = clamp(ctx.n('inWhite', 0.85), inB + 0.02, 1.2);
      const outB = clamp(ctx.n('outBlack', 0), 0, 1);
      const outW = clamp(ctx.n('outWhite', 1), 0, 1.5);
      const gamma = ctx.n('gamma', 1);
      const gain = (outW - outB) / Math.max(0.05, inW - inB);
      st.contrastMul *= clamp(1 + (gain - 1) * f * 0.7, 0.2, 4);
      st.brightnessMul *= clamp(1 + (outB - inB + (outW - outB - 1) * 0.4) * f * 0.8, 0.1, 3);
      if (Math.abs(gamma - 1) > 0.001) st.brightnessMul *= Math.pow(gamma, 0.35 * f);
      return true;
    }
    case 'posterize': {
      const levels = Math.max(2, ctx.n('levels', 10));
      const k = clamp(1 - levels / 24, 0, 0.7);
      st.contrastMul *= clamp(1 + k * 0.55 * f, 0.5, 3);
      st.saturateMul *= clamp(1 + k * 0.18 * f, 0.5, 2.5);
      return true;
    }
    case 'cartoon': {
      const strength = ctx.n('strength', 20);
      const col = ctx.s('color', '#000000');
      st.contrastMul *= clamp(1 + 0.18 * f + strength * 0.004 * f, 0.5, 3);
      st.saturateMul *= clamp(1 + 0.2 * f, 0.5, 2.5);
      ctx.overlay({ kind: 'outline', color: col, alpha: clamp(0.08 + strength * 0.006, 0.08, 0.5) * f });
      return true;
    }
    case 'sepia': {
      st.sepiaPct = Math.max(st.sepiaPct, clamp(ctx.n('amount', 1) * f, 0, 1) * 100);
      return true;
    }
    case 'threshold': {
      st.grayscalePct = Math.max(st.grayscalePct, clamp(f, 0, 1) * 100);
      st.contrastMul *= clamp(1 + 2.2 * f, 1, 6);
      if (ctx.b('invert', false)) st.invertPct = Math.max(st.invertPct, 100 * f);
      ctx.overlay({ kind: 'fill', color: ctx.n('level', 0.4) > 0.5 ? '#000000' : '#ffffff', alpha: clamp(0.12 * f, 0, 0.4) });
      return true;
    }
    case 'tint': {
      const amt = clamp(ctx.n('amount', 1) * f, 0, 1);
      ctx.overlay({ kind: 'fill', color: ctx.s('shadowColor', '#000000'), alpha: amt * 0.28 });
      ctx.overlay({ kind: 'fill', color: ctx.s('highlightColor', '#FFFFFF'), alpha: amt * 0.18 });
      return true;
    }
    case 'colorize': {
      const legacyEmpty = ctx.fx.effectId === 'com.absentmotion.effects.colorize' && (!ctx.fx.params || Object.keys(ctx.fx.params).length === 0);
      if (legacyEmpty) {
        st.sepiaPct = Math.max(st.sepiaPct, Math.round(clamp(f, 0, 1) * 100));
      } else {
        const amt = clamp(ctx.n('amount', 0.5) * f, 0, 1);
        st.hueRotateDeg += 0;
        if (amt > 0.005) ctx.overlay({ kind: 'fill', color: hsl(ctx.n('hue', 0), 85, 55), alpha: amt * 0.65 });
      }
      return true;
    }
    case 'palettemap': {
      const src = ctx.choice('source', 0);
      let colors: string[];
      if (src === 1) {
        colors = parsePalette(ctx.s('palette', '000000 1d2b53 7e2553 008751 ab5236 5f574f c2c3c7 fff1e8 ff004d ffa300 ffec27 00e436'));
      } else {
        const n = clamp(Math.round(ctx.n('colors', 5)), 2, 8);
        colors = Array.from({ length: n }, (_, i) => ctx.s(`color${i + 1}`, hsl(i * 45, 80, 55)));
      }
      const amt = clamp(ctx.n('alpha', 1) * f, 0, 1);
      st.contrastMul *= clamp(1 + 0.18 * f, 0.5, 3);
      ctx.overlay({ kind: 'gradient', colors, alpha: amt * 0.45, angle: 0, style: 0, params: { map: 1, posterize: 1 } });
      return true;
    }
    case 'retrodither': {
      const colors = parsePalette(ctx.s('palette', '000000 1d2b53 7e2553 008751 ab5236 5f574f c2c3c7 fff1e8'));
      const pixel = Math.max(1, ctx.n('pixel', 2));
      const amt = clamp(ctx.n('alpha', 1) * f, 0, 1);
      st.pixelateBlock = Math.max(st.pixelateBlock, Math.round(pixel * 2));
      ctx.overlay({ kind: 'pixeltiles', colors, alpha: amt * 0.42, params: { tile: Math.max(4, pixel * 4), levels: 8, pattern: ctx.choice('pattern', 5) } });
      return true;
    }
    case 'spotcolor': {
      const col = ctx.s('color', '#ff0000');
      const sat = clamp(ctx.n('sat', 0), 0, 1);
      st.grayscalePct = Math.max(st.grayscalePct, clamp((1 - sat) * 0.7 * f, 0, 0.9) * 100);
      ctx.overlay({ kind: 'fill', color: col, alpha: clamp(0.16 * f, 0, 0.5) });
      return true;
    }
    case 'replacecolor': {
      const amt = clamp(ctx.n('alpha', 1) * f, 0, 1);
      ctx.overlay({ kind: 'fill', color: ctx.s('target', '#0000ff'), alpha: amt * 0.45 });
      return true;
    }
    case 'channelmixer': {
      const gr = ctx.n('gammaRed', 1);
      const gg = ctx.n('gammaGreen', 1);
      const gb = ctx.n('gammaBlue', 1);
      const off = ctx.n('offset', 0);
      const avg = (gr + gg + gb) / 3;
      st.contrastMul *= clamp(1 + (avg - 1) * 0.6 * f, 0.3, 3);
      st.brightnessMul *= clamp(1 + off * 0.6 * f, 0.3, 3);
      return true;
    }
    case 'difference': {
      const amt = clamp(ctx.n('amount', 1) * f, 0, 1);
      st.contrastMul *= clamp(1 + 0.35 * amt, 0.5, 3);
      st.invertPct = Math.max(st.invertPct, amt * 22);
      return true;
    }
    case 'warmglow': {
      st.blurPx += 1.4 * f;
      st.brightnessMul *= 1 + 0.08 * f;
      ctx.overlay({ kind: 'fill', color: '#ffb36b', alpha: clamp(0.2 * f, 0, 0.6) });
      return true;
    }
    case 'lightglow': {
      const blur = ctx.n('blur', 90);
      const intensity = clamp(ctx.n('intensity', 1), 0, 10);
      const color = ctx.s('color', '#ffe0a0');
      const opacity = clamp(ctx.n('opacity', 1), 0, 1);
      st.brightnessMul *= 1 + 0.1 * clamp(intensity, 0, 3) * f;
      if (opacity * f > 0.01) {
        ctx.shadow(`drop-shadow(0 0 ${Math.round(clamp(blur * 0.35, 2, 60))}px ${withAlpha(color, clamp(opacity * f * 0.85, 0, 1))})`);
        ctx.overlay({ kind: 'fill', color, alpha: clamp(0.14 * opacity * Math.min(intensity, 3) * f, 0, 0.6) });
      }
      return true;
    }
    case 'softglow': {
      const diff = ctx.n('diffusion', 0.1);
      const op = clamp(ctx.n('opacity', 1), 0, 1);
      const blend = clamp(ctx.n('blend', 0.25), 0, 1);
      st.blurPx += clamp(diff * 4.5 * f, 0, 12);
      st.brightnessMul *= clamp(1 + (ctx.n('brightness', 1) - 1) * 0.35 * f, 0.3, 3);
      st.contrastMul *= clamp(1 + ctx.n('contrast', 0.2) * 0.2 * f, 0.4, 3);
      ctx.overlay({ kind: 'fill', color: ctx.s('color', '#ff5566'), alpha: clamp((blend * 0.6 + 0.1) * op * f * 0.5, 0, 0.6) });
      return true;
    }
    case 'deepglow': {
      if (ctx.legacy || ctx.has('radius') || ctx.has('glowColor')) {
        const rad = ctx.n('radius', 18);
        const col = ctx.s('glowColor', '#FFFFFF');
        st.brightnessMul *= 1 + f * 0.25;
        ctx.shadow(`drop-shadow(0 0 ${Math.round(rad * f)}px ${col})`);
      } else {
        const blur = ctx.n('blur', 60);
        const intensity = clamp(ctx.n('intensity', 1), 0, 10);
        const falloff = clamp(ctx.n('falloff', 0.5), 0, 1);
        const opacity = clamp(ctx.n('opacity', 1), 0, 1);
        const tint = ctx.s('tint', '#ff8a3d');
        const tintAmt = clamp(ctx.n('tintAmount', 0), 0, 1);
        st.brightnessMul *= 1 + clamp(intensity, 0, 4) * f * 0.12;
        const rpx = Math.round(clamp(blur * 0.4, 2, 56) * clamp(f, 0.2, 2) * clamp(0.5 + intensity * 0.3, 0.4, 2));
        const alpha = clamp((0.35 + 0.5 * opacity) * (1 - falloff * 0.45) * Math.min(1, f + 0.15), 0.05, 1);
        ctx.shadow(`drop-shadow(0 0 ${rpx}px ${withAlpha(tintAmt > 0.01 ? tint : '#ffffff', alpha)})`);
        if (tintAmt > 0.01) ctx.overlay({ kind: 'fill', color: tint, alpha: clamp(tintAmt * f * 0.5, 0, 0.6) });
      }
      return true;
    }
    case 'bumpmap': {
      const height = ctx.n('height', 4);
      st.contrastMul *= 1 + 0.14 * f;
      st.brightnessMul *= 1 + ctx.n('ambient', 0.4) * 0.08 * f;
      ctx.overlay({ kind: 'lighting', color: ctx.s('light', '#ffffff'), angle: ctx.n('angle', 135), alpha: clamp(0.14 + height * 0.02, 0.1, 0.5) * f });
      return true;
    }
    case 'bumpmap2': {
      const height = ctx.n('height', 0.1);
      const coloring = ctx.choice('coloring', 1);
      st.contrastMul *= 1 + 0.12 * f;
      ctx.overlay({
        kind: 'lighting',
        color: coloring === 2 ? ctx.s('textureColor', '#88ccee') : ctx.s('lightColor', '#ffffff'),
        angle: ctx.n('textureAngle', 0) + ctx.n('lightAngle', 135),
        alpha: clamp(0.14 + Math.abs(height) * 0.4, 0.1, 0.5) * f,
      });
      return true;
    }
    case 'longshadow': {
      ctx.overlay({
        kind: 'longshadow',
        color: ctx.s('color', '#000000'),
        angle: ctx.n('angle', 45),
        alpha: clamp(ctx.n('alpha', 0.6) * f, 0, 0.95),
        params: { reach: ctx.n('reach', 300), fade: ctx.n('fade', 0.5), solidity: ctx.n('solidity', 1), fill: ctx.n('fill', 1) },
      });
      return true;
    }
    case 'dropshadow': {
      const r = ctx.n('blur', 12);
      const opacity = clamp(ctx.n('opacity', 0.6) * f, 0, 1);
      if (opacity > 0.005) {
        ctx.shadow(`drop-shadow(${(ctx.n('x', 12) * f).toFixed(1)}px ${(ctx.n('y', 12) * f).toFixed(1)}px ${Math.round(clamp(r * 0.7, 0, 60) * f)}px ${withAlpha(ctx.s('color', '#000000'), opacity)})`);
      }
      return true;
    }
    case 'radialshadow': {
      const light = ctx.pt('light', [0.3, 0.2]);
      const reach = ctx.n('reach', 0.25);
      const alpha = clamp(ctx.n('alpha', 0.1) * f * 4, 0, 0.8);
      const sx = (0.5 - light[0]) * reach * 180 * (0.5 + f * 0.5);
      const sy = (0.5 - light[1]) * reach * 180 * (0.5 + f * 0.5);
      if (alpha > 0.005) ctx.shadow(`drop-shadow(${sx.toFixed(1)}px ${sy.toFixed(1)}px ${Math.round(8 + reach * 40)}px ${withAlpha(ctx.s('color', '#000000'), alpha)})`);
      return true;
    }
    case 'rgbsplit': {
      if (ctx.legacy || ctx.has('strength') && !ctx.has('center') && !ctx.has('style')) {
        st.rgbSplitPx += ctx.n('strength', 6) * f;
      } else {
        st.rgbSplitPx += ctx.n('strength', 0.15) * 60 * f;
        st.rgbSplitAngle = ctx.n('angle', 0);
      }
      return true;
    }
    case 'rays': {
      const c = ctx.pt('center', [0.5, 0.5]);
      const intensity = clamp(ctx.n('intensity', 1), 0, 5);
      ctx.overlay({
        kind: 'rays',
        x: c[0], y: c[1],
        color: ctx.s('color', '#2d1ef6'),
        alpha: clamp(0.28 * intensity * f, 0, 0.85),
        params: { reach: ctx.n('reach', 0.15), threshold: ctx.n('threshold', 0.6), count: 24, style: ctx.choice('style', 1) },
      });
      return true;
    }
    case 'highlightshadow': {
      const hi = ctx.n('highlights', 1);
      const sh = ctx.n('shadows', 1);
      st.brightnessMul *= clamp(1 + ((hi - 1) * 0.22 + (sh - 1) * 0.12) * f, 0.3, 3);
      st.contrastMul *= clamp(1 + (hi - sh) * 0.25 * f, 0.4, 3);
      return true;
    }
    case 'darkglow': {
      const blur = ctx.n('blur', 40);
      const alpha = clamp(ctx.n('alpha', 0.75) * clamp(ctx.n('blend', 0.25) * 4, 0.2, 1) * f, 0, 0.9);
      if (alpha > 0.005) ctx.shadow(`drop-shadow(0 0 ${Math.round(clamp(blur * 0.45, 2, 48))}px ${withAlpha(ctx.s('color', '#000000'), alpha)})`);
      st.brightnessMul *= 1 - 0.04 * f;
      return true;
    }
    case 'beatflash': {
      const b = ctx.beat(8.5);
      const strength = ctx.legacy ? 1 : ctx.n('strength', 0.8);
      st.brightnessMul *= 1 + b.impulse * f * strength * 1.4;
      const flash = clamp(b.impulse * f * strength * 0.7, 0, 1);
      if (flash > st.flashAlpha) {
        st.flashAlpha = flash;
        st.flashColor = ctx.s('color', '#ffffff');
      }
      return true;
    }
    case 'beatglow': {
      const b = ctx.beat(7.5);
      const strength = ctx.legacy ? 1 : ctx.n('strength', 1.5);
      const blur = ctx.legacy ? 28 : ctx.n('blur', 24);
      const col = ctx.legacy ? '#ffffff' : ctx.s('color', '#ffffff');
      const g = b.impulse * f * strength;
      st.brightnessMul *= 1 + g * 0.22;
      if (b.impulse > 0.01) {
        const rpx = Math.round(clamp(blur * Math.min(2.4, g * 1.6 + 0.2), 0, 70));
        ctx.shadow(`drop-shadow(0 0 ${rpx}px ${withAlpha(col, clamp(0.2 + g * 0.6, 0, 1))})`);
        ctx.overlay({ kind: 'fill', color: col, alpha: clamp(g * 0.12, 0, 0.5) });
      }
      return true;
    }
    case 'beatrgbsplit': {
      const b = ctx.beat(8.5);
      const strength = ctx.legacy ? 1 : ctx.n('strength', 0.03);
      st.rgbSplitPx += b.impulse * f * (ctx.legacy ? 14 : clamp(strength * 140, 0, 30));
      if (!ctx.legacy) st.rgbSplitAngle = ctx.n('angle', 0);
      return true;
    }
    case 'beatpulse': {
      const b = ctx.beat(8.5);
      const strength = ctx.legacy ? 1 : ctx.n('strength', 1);
      st.dScale += b.impulse * f * (ctx.legacy ? 28 : strength * 14);
      st.brightnessMul *= 1 + b.impulse * f * Math.max(0, strength) * 0.18;
      return true;
    }

    // ======================= BLUR =======================
    case 'blur': {
      st.blurPx += clamp(ctx.n('strength', 10) * 0.32 * f, 0, 40);
      return true;
    }
    case 'boxblur': {
      if (ctx.legacy || ctx.has('strength') && !ctx.has('scale') && !ctx.has('shape')) {
        st.blurPx += clamp(ctx.n('strength', 6) * 0.55 * f, 0, 40);
      } else {
        st.blurPx += clamp(ctx.n('strength', 0.15) * ctx.n('scale', 329) * 0.12 * f, 0, 40);
      }
      return true;
    }
    case 'gaussianblur': {
      if (ctx.legacy) {
        st.blurPx += clamp(ctx.n('strength', 6) * 0.65 * f, 0, 40);
      } else {
        st.blurPx += clamp(ctx.n('strength', 0.15) * ctx.n('scale', 196) * 0.2 * f, 0, 40);
      }
      return true;
    }
    case 'innerblur': {
      st.blurPx += clamp(ctx.n('blur', 20) * 0.2 * f, 0, 30);
      ctx.overlay({ kind: 'vignette', color: '#000000', alpha: clamp(0.12 * f, 0, 0.4), params: { feather: 0.7, extent: 1.1 } });
      return true;
    }
    case 'directionalblur': {
      const ang = (ctx.n('angle', 0) * Math.PI) / 180;
      if (ctx.legacy) {
        st.blurPx += clamp(4.5 * f, 0, 24);
      } else {
        const len = clamp(ctx.n('blurLength', 20), 0, 400);
        st.blurPx += clamp(len * 0.2 * f, 0, 22);
        st.dx += Math.cos(ang) * len * 0.05 * f;
        st.dy += Math.sin(ang) * len * 0.05 * f;
        ctx.overlay({ kind: 'streaks', angle: ctx.n('angle', 0), alpha: clamp(0.18 * f, 0, 0.5), params: { reach: len } });
      }
      return true;
    }
    case 'motionblur': {
      if (ctx.legacy) {
        st.blurPx += clamp(4 * f, 0, 20);
      } else {
        const flags = [ctx.b('position', true), ctx.b('scale', true), ctx.b('rotation', true)].filter(Boolean).length / 3;
        st.blurPx += clamp(ctx.n('tune', 1) * 3.2 * flags * f, 0, 22);
        ctx.overlay({ kind: 'smear', angle: 0, alpha: clamp(0.12 * ctx.n('tune', 1) * f, 0, 0.4), params: { length: 24 * ctx.n('tune', 1) } });
      }
      return true;
    }
    case 'smear': {
      const len = clamp(ctx.n('length', 40), 0, 600);
      st.blurPx += clamp(len * 0.05 * f, 0, 8);
      ctx.overlay({ kind: 'smear', angle: ctx.n('angle', 0), alpha: clamp(0.22 * f, 0, 0.6), params: { length: len } });
      return true;
    }
    case 'warpblur': {
      const s = ctx.n('strength', 0.25);
      st.blurPx += clamp(s * 8 * f, 0, 16);
      st.skewX += Math.sin(t * 2.1) * s * 4 * f;
      ctx.overlay({ kind: 'turbulence', alpha: clamp(s * 0.35 * f, 0, 0.5), params: { scale: ctx.n('scale', 1), evolution: ctx.n('evolution', 0) + lt } });
      return true;
    }
    case 'radialblur': {
      if (ctx.legacy || ctx.has('strength') && !ctx.has('zoom') && !ctx.has('center')) {
        st.blurPx += clamp(ctx.n('strength', 6) * 0.35 * f, 0, 24);
      } else {
        const zoom = clamp(ctx.n('zoom', 0.15), 0, 1);
        const c = ctx.pt('center', [0.5, 0.5]);
        st.blurPx += clamp(zoom * 45 * f, 0, 28);
        ctx.overlay({ kind: 'radialblur', x: c[0], y: c[1], alpha: clamp(zoom * 0.5 * f, 0, 0.6), params: { zoom } });
      }
      return true;
    }
    case 'chromaticzoomblur': {
      const amt = clamp(ctx.n('amount', 0.15), 0, 1.9);
      const c = ctx.pt('center', [0.5, 0.5]);
      st.rgbSplitPx += amt * 42 * f;
      st.blurPx += clamp(amt * 8 * f, 0, 14);
      ctx.overlay({ kind: 'zoomstreaks', x: c[0], y: c[1], alpha: clamp(amt * 0.35 * f, 0, 0.5), params: { zoom: amt } });
      return true;
    }
    case 'zoomstreaks': {
      const c = ctx.pt('center', [0.5, 0.5]);
      const zoom = clamp(ctx.n('zoom', 0.15), 0, 1);
      st.blurPx += clamp(zoom * 10 * f, 0, 12);
      ctx.overlay({ kind: 'zoomstreaks', x: c[0], y: c[1], alpha: clamp(ctx.n('alpha', 1) * 0.55 * f, 0, 0.75), params: { zoom } });
      return true;
    }
    case 'spinstreaks': {
      const c = ctx.pt('center', [0.5, 0.5]);
      ctx.overlay({ kind: 'spinstreaks', x: c[0], y: c[1], alpha: clamp(ctx.n('alpha', 1) * 0.55 * f, 0, 0.75), params: { sweep: ctx.n('sweep', 5) } });
      return true;
    }
    case 'linearstreaks': {
      ctx.overlay({ kind: 'streaks', angle: ctx.n('angle', 0), alpha: clamp(ctx.n('alpha', 1) * 0.45 * f, 0, 0.7), params: { reach: ctx.n('reach', 100) } });
      st.blurPx += clamp(1.4 * f, 0, 6);
      return true;
    }
    case 'streakstrips': {
      ctx.overlay({
        kind: 'streaks',
        angle: ctx.n('angle', 45),
        alpha: clamp(ctx.n('alpha', 1) * 0.45 * f, 0, 0.7),
        params: { reach: 260, count: ctx.n('count', 10), phase: ctx.n('phase', 0), strips: 1 },
      });
      st.blurPx += clamp(1.2 * f, 0, 6);
      return true;
    }
    case 'spinblur': {
      const sweep = ctx.n('sweep', 5);
      const c = ctx.pt('center', [0.5, 0.5]);
      st.blurPx += clamp(sweep * 0.08 * f, 0, 16);
      ctx.overlay({ kind: 'spinstreaks', x: c[0], y: c[1], alpha: clamp((sweep / 360) * 0.6 * f, 0.08, 0.6), params: { sweep } });
      return true;
    }
    case 'vortexblur': {
      const s = ctx.n('strength', 0.1);
      const c = ctx.pt('center', [0.5, 0.5]);
      st.blurPx += clamp(s * 14 * f, 0, 20);
      st.rgbSplitPx += clamp(ctx.n('aberration', 0) * 10 * f, 0, 14);
      ctx.overlay({ kind: 'vortex', x: c[0], y: c[1], alpha: clamp(s * 1.4 * f, 0.08, 0.6), params: { radius: ctx.n('radius', 0.3) } });
      return true;
    }
    case 'lensblur': {
      const sweep = ctx.n('sweep', 10);
      const radius = ctx.n('radius', 0.25);
      const c = ctx.pt('center', [0.5, 0.5]);
      st.blurPx += clamp(radius * 6 * f + sweep * 0.08 * f, 0, 18);
      ctx.overlay({ kind: 'vignette', color: '#ffffff', alpha: clamp(0.12 * f, 0, 0.3), params: { cx: c[0], cy: c[1], feather: 1 - clamp(ctx.n('feather', 0.25), 0, 1), extent: 1.1 } });
      return true;
    }
    case 'maskblur': {
      st.blurPx += clamp(ctx.n('strength', 30) * 0.15 * f, 0, 14);
      return true;
    }
    case 'mosaic': {
      const count = clamp(ctx.n('count', 20), 1, 500);
      st.pixelateBlock = Math.max(st.pixelateBlock, Math.round(count));
      st.blurPx += clamp(count * 0.12 * f, 0.5, 8);
      ctx.overlay({ kind: 'mosaic', alpha: clamp(0.16 * f, 0, 0.4), params: { cells: count } });
      return true;
    }
    case 'sharpen': {
      const sharp = ctx.n('sharpness', 1);
      st.contrastMul *= clamp(1 + sharp * 0.22 * f, 0.5, 3);
      st.saturateMul *= clamp(1 + sharp * 0.06 * f, 0.5, 2);
      return true;
    }
    case 'unsharpmask': {
      const amt = ctx.n('amount', 0.5);
      st.contrastMul *= clamp(1 + amt * 0.5 * f, 0.5, 3);
      st.saturateMul *= clamp(1 + amt * 0.12 * f, 0.5, 2);
      return true;
    }
    case 'denoise': {
      const s = ctx.n('strength', 0.5);
      st.blurPx += clamp(s * 1.4 * f, 0, 6);
      st.contrastMul *= clamp(1 - 0.06 * s * f, 0.6, 1);
      return true;
    }
    case 'shutterblur': {
      const shutter = clamp(ctx.n('shutter', 180), 0, 360);
      st.blurPx += clamp((shutter / 180) * 3.5 * f, 0, 20);
      return true;
    }
    case 'beatblur': {
      const b = ctx.beat(8.5);
      const strength = ctx.legacy ? 1 : ctx.n('strength', 0.12);
      st.blurPx += b.impulse * f * (ctx.legacy ? 11 : clamp(strength * 70, 0, 30));
      return true;
    }
    default:
      return false;
  }
}
