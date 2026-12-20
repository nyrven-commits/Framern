import { clamp, hash01, lerp, type FxContext } from './effectState';

function charsetOf(choice: number, custom: string): string {
  switch (choice) {
    case 0: return 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
    case 1: return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    case 2: return 'abcdefghijklmnopqrstuvwxyz';
    case 3: return '0123456789';
    case 4: return 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    case 5: return '!@#$%^&*()-_=+[]{};:,.<>?/~`';
    default: return custom && custom.length > 0 ? custom : '01';
  }
}

/** Splits text into keep/drop indexes by unit and direction, keeping `p` fraction (0..1). */
function sliceByUnits(text: string, p: number, unit: number, direction: number, seed: number): string {
  if (p >= 0.999) return text;
  if (p <= 0.001) return '';
  const parts = unit === 1 ? text.split(/(\s+)/) : unit === 2 ? text.split(/(\n)/) : text.split('');
  const count = parts.length;
  if (count === 0) return '';
  const keep = new Array<boolean>(count).fill(false);
  const show = Math.round(count * p);
  const isBreak = (s: string) => /^\s+$|^\n$/.test(s);
  if (direction === 0) {
    for (let i = 0; i < show; i++) keep[i] = true;
  } else if (direction === 1) {
    for (let i = count - show; i < count; i++) if (i >= 0) keep[i] = true;
  } else if (direction === 2) {
    let left = Math.ceil(show / 2);
    let right = Math.floor(show / 2);
    let l = Math.floor((count - 1) / 2);
    let r = l + 1;
    while (left > 0 && l >= 0) { keep[l--] = true; left--; }
    while (right > 0 && r < count) { keep[r++] = true; right--; }
  } else {
    const order = Array.from({ length: count }, (_, i) => i).sort((a, b) => hash01(a * 7.13 + seed) - hash01(b * 7.13 + seed));
    for (let i = 0; i < show; i++) keep[order[i]] = true;
  }
  return parts.map((part, i) => (keep[i] || isBreak(part) ? part : '')).join('');
}

function formatCount(value: number, decimalsChoice: number, sep: number, asTyped: string): string {
  let decimals: number;
  if (decimalsChoice === 0) {
    const m = asTyped.match(/\.(\d+)/);
    decimals = m ? m[1].length : 0;
  } else decimals = decimalsChoice - 1;
  decimals = clamp(decimals, 0, 6);
  const neg = value < 0;
  const fixed = Math.abs(value).toFixed(decimals);
  const [intPart, fracPart] = fixed.split('.');
  let grouped = intPart;
  if (sep === 1) grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  else if (sep === 2) grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  else if (sep === 3) grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const decSep = sep === 2 ? ',' : '.';
  return `${neg ? '-' : ''}${grouped}${fracPart !== undefined ? decSep + fracPart : ''}`;
}

function pad2(n: number): string {
  return Math.floor(Math.abs(n)).toString().padStart(2, '0');
}

function formatTimecode(sec: number, fmt: number): string {
  const neg = sec < 0;
  const s = Math.abs(sec);
  const totalFrames = Math.floor(s * 30);
  const ff = totalFrames % 30;
  const totalSec = Math.floor(s);
  const hh = Math.floor(totalSec / 3600);
  const mm = Math.floor((totalSec % 3600) / 60);
  const ss = totalSec % 60;
  const hun = Math.floor((s - totalSec) * 100);
  const sign = neg ? '-' : '';
  switch (fmt) {
    case 1: return `${sign}${pad2(hh)}:${pad2(mm)}:${pad2(ss)}`;
    case 2: return `${sign}${pad2(Math.floor(totalSec / 60))}:${pad2(ss)}`;
    case 3: return `${sign}${pad2(Math.floor(totalSec / 60))}:${pad2(ss)}.${pad2(hun)}`;
    case 4: return `${sign}${pad2(ss)}.${pad2(hun)}`;
    case 5: return `${neg ? '-' : ''}${totalFrames}`;
    case 6: return `${sign}${pad2(Math.floor(totalSec / 60))}:${pad2(ss)}:${pad2(ff)}`;
    default: return `${sign}${pad2(hh)}:${pad2(mm)}:${pad2(ss)}:${pad2(ff)}`;
  }
}

/** Text handlers (10 AbsentMotion effects). */
export function applyTextHandlers(ctx: FxContext): boolean {
  const st = ctx.state;
  const f = ctx.factor;
  const t = ctx.t;
  const lt = ctx.lt;
  const dur = ctx.dur;
  const base = ctx.baseText;

  switch (ctx.slug) {
    case 'textprogress': {
      if (ctx.legacy) {
        const cursor = ctx.nAny(['cursor', 'progress', 'amount'], 100);
        const typeDur = Math.max(0.1, dur * 0.6);
        const p = clamp((cursor / 100) * clamp(lt / typeDur, 0, 1), 0, 1);
        st.displayTextOverride = sliceByUnits(base, p, 0, 0, 0);
      } else {
        const start = clamp(ctx.n('start', 0), 0, 1);
        const end = clamp(ctx.n('progress', 1), 0, 1);
        const p = clamp(lerp(start, end, ctx.progress), 0, 1);
        st.displayTextOverride = sliceByUnits(base, p, ctx.choice('unit', 0), ctx.choice('direction', 0), ctx.n('seed', 1));
      }
      return true;
    }
    case 'texttransform': {
      if (ctx.legacy || ctx.has('progress')) {
        const progParam = ctx.nAny(['progress', 'amount'], 100);
        const prog = Math.min(1, (progParam / 100) * (lt / Math.min(1.4, Math.max(0.05, dur * 0.6))));
        const len = Math.max(1, base.length);
        const chars = Math.max(1, Math.round(len * Math.min(1, prog * 1.4)));
        st.displayTextOverride = base.slice(0, chars);
        st.letterSpacingPx += (1 - prog) * 6 * f;
        st.dScale -= (1 - prog) * 8 * f;
      } else {
        const start = ctx.n('start', 0);
        const end = ctx.n('end', 1);
        const offset = ctx.n('offset', 0);
        const frac = clamp(lerp(start, end, ctx.progress) + offset, 0, 1);
        st.displayTextOverride = sliceByUnits(base, frac, Math.min(2, ctx.choice('unit', 0)), 0, ctx.n('seed', 1));
        const sz = ctx.n('scaleBy', 0);
        const stc = ctx.n('stretch', 0);
        const al = ctx.n('alpha', 0);
        st.dScale += (1 - frac) * sz * 10 * f;
        st.skewX += (1 - frac) * stc * 4 * f;
        st.opacityMul *= clamp(1 + (1 - frac) * al, 0, 1.5);
        const rot = ctx.n('rotation', 0);
        if (rot) st.dRotation += (1 - frac) * clamp(rot, -360, 360) * 0.08 * f;
      }
      return true;
    }
    case 'textrandomizer': {
      const decoyChars = charsetOf(ctx.choice('charset', 1), ctx.s('characters', '01'));
      const keepSpaces = ctx.b('keepSpaces', true);
      const progress = clamp(ctx.n('progress', 0), 0, 1);
      const amount = clamp(ctx.n('amount', 0), 0, 1);
      const start = clamp(ctx.n('start', 0), 0, 1);
      const end = clamp(ctx.n('end', 1), 0, 1);
      const speed = ctx.n('speed', 0);
      const seed = ctx.n('seed', 0);
      const evolution = ctx.n('evolution', 0) + t * (0.4 + speed * 0.25);
      const p = clamp(lerp(start, end, progress), 0, 1);
      const dir = ctx.choice('direction', 0);
      const len = base.length;
      const zone = Math.max(amount, p);
      const scrambleZone = (idx: number): boolean => {
        if (zone <= 0.001) return false;
        if (dir === 0) return idx < len * zone;
        if (dir === 1) return idx >= len * (1 - zone);
        if (dir === 2) return Math.abs(idx - (len - 1) / 2) <= (len * zone) / 2;
        return hash01(idx * 3.7 + 11 + seed) < zone;
      };
      const out = base.split('').map((ch, i) => {
        if (ch === ' ' && keepSpaces) return ch;
        if (!scrambleZone(i)) return ch;
        const step = Math.floor(evolution * 8);
        const pick = Math.floor(hash01(i * 13.7 + step * 3.1 + Math.floor(evolution) * 7.7 + seed) * decoyChars.length);
        return decoyChars[pick % decoyChars.length];
      }).join('');
      st.displayTextOverride = out;
      return true;
    }
    case 'textshake': {
      const style = ctx.choice('style', 1);
      const amount = ctx.n('amount', 4);
      const speed = ctx.n('speed', 24);
      const cycles = ctx.n('cycles', 1);
      const rot = ctx.n('rotation', 0);
      const seed = ctx.n('seed', 1);
      if (style === 0) {
        st.dx += Math.sin(t * speed) * amount * 0.3 * f;
        st.dy += Math.cos(t * speed * 1.3) * amount * 0.3 * f;
        st.dRotation += Math.sin(t * speed * 0.7) * rot * 0.15 * f;
      } else if (style === 1) {
        const step = Math.floor(t * Math.max(1, speed * 0.4));
        st.dx += (hash01(step * 3.1 + seed) - 0.5) * amount * 0.6 * f;
        st.dy += (hash01(step * 5.7 + seed + 3) - 0.5) * amount * 0.6 * f;
        st.dRotation += (hash01(step * 7.3 + seed + 9) - 0.5) * rot * 0.3 * f;
      } else if (style === 2) {
        st.dy += Math.sin(t * 2 * Math.PI * cycles + seed) * amount * 0.35 * f;
        st.dx += Math.sin(t * cycles * 2 + seed) * amount * 0.12 * f;
      } else if (style === 3) {
        st.dx += Math.cos(t * 2 * Math.PI * cycles + seed) * amount * 0.3 * f;
        st.dy += Math.sin(t * 2 * Math.PI * cycles + seed) * amount * 0.3 * f;
      } else {
        st.dRotation += Math.sin(t * 2 * Math.PI * cycles + seed) * ctx.n('tilt', 15) * 0.22 * f;
        st.dy += Math.sin(t * 2 * Math.PI * cycles * 1.5 + seed) * amount * 0.12 * f;
      }
      return true;
    }
    case 'fontweight': {
      if (ctx.legacy) {
        st.letterSpacingPx += 3.5 * f;
        st.dScale += 6 * f;
      } else {
        const w = clamp(ctx.n('weight', 400), 1, 1000);
        st.fontWeightOverride = Math.round(clamp(w * f + 400 * (1 - f), 50, 950));
      }
      return true;
    }
    case 'textspacing': {
      if (ctx.legacy || ctx.has('tracking')) {
        st.letterSpacingPx += ctx.nAny(['tracking', 'letterspacing'], 0) * f;
      } else {
        const ls = ctx.n('letterspacing', 0);
        const ln = ctx.n('linespacing', 1);
        st.letterSpacingPx += ls * 1.8 * f;
        st.lineHeightMul *= clamp(1 + (ln - 1) * f, 0.2, 6);
      }
      return true;
    }
    case 'textblips': {
      const speed = clamp(ctx.n('speed', 30), 1, 120);
      const delay = ctx.n('delay', 0);
      const every = clamp(ctx.n('every', 1), 1, 8);
      const pause = ctx.n('pause', 0.25);
      const reveal = ctx.b('reveal', true);
      const total = base.length;
      const elapsed = Math.max(0, lt - delay);
      const perChar = (every / speed) + (pause * 0.2);
      const revealed = clamp(Math.floor(elapsed / Math.max(0.005, perChar)), 0, total);
      if (reveal) st.displayTextOverride = base.slice(0, revealed);
      const voice = ctx.choice('voice', 0);
      const activeBlip = reveal && revealed > 0 && revealed < total;
      if (activeBlip) {
        const v = clamp(ctx.n('volume', 0.6), 0, 1);
        const pulse = clamp(1 - ((elapsed / Math.max(0.005, perChar)) % 1), 0, 1);
        st.letterSpacingPx += voice === 6 ? 0 : 0;
        st.textShadowExtra.push(`0 0 ${(4 + v * 8 * pulse).toFixed(1)}px rgba(255,255,255,${(0.25 * pulse * v * f).toFixed(3)})`);
      }
      return true;
    }
    case 'countupdown': {
      if (ctx.legacy || !ctx.has('add') && !ctx.has('multiply')) {
        const startVal = ctx.nAny(['startVal', 'start'], 0);
        const endVal = ctx.nAny(['endVal', 'end'], 100);
        const ratio = clamp(lt / Math.max(0.4, dur * 0.8), 0, 1);
        st.displayTextOverride = String(Math.round(lerp(startVal, endVal, ratio)));
      } else {
        const add = ctx.n('add', 0);
        const mul = ctx.n('multiply', 1);
        const trimmed = base.trim().replace(/,/g, '');
        const num = Number(trimmed);
        const numeric = trimmed.length > 0 && Number.isFinite(num);
        const neutral = Math.abs(add) < 1e-9 && Math.abs(mul - 1) < 1e-9;
        if (numeric || !neutral) {
          const baseNum = numeric ? num : 0;
          const value = baseNum * mul + add;
          st.displayTextOverride = formatCount(value, ctx.choice('decimals', 0), ctx.choice('separator', 0), numeric ? trimmed : '0');
        }
      }
      return true;
    }
    case 'timecode': {
      const src = ctx.choice('source', 0);
      const offset = ctx.n('offset', 0);
      const speed = ctx.n('speed', 1);
      const raw = (src === 0 ? lt : t) * speed + offset;
      st.displayTextOverride = formatTimecode(raw, ctx.choice('format', 0));
      return true;
    }
    case 'textpath': {
      const shape = ctx.choice('shape', 0);
      const start = ctx.pt('start', [-300, 80]);
      const c1 = ctx.pt('control1', [-200, -120]);
      const c2 = ctx.pt('control2', [200, -120]);
      const end = ctx.pt('end', [300, 80]);
      const center = ctx.pt('center', [0, 0]);
      const txt = base.length > 0 ? base : 'FRAMERN';
      st.displayTextOverride = '';
      ctx.overlay({ kind: 'textpath', text: txt, color: '#ffffff', params: { shape, position: ctx.n('position', 0.5), align: ctx.choice('align', 1), baseline: ctx.n('baseline', 0), rotate: ctx.b('rotate', true) ? 1 : 0, reverse: ctx.b('reverse', false) ? 1 : 0, sx: start[0], sy: start[1], c1x: c1[0], c1y: c1[1], c2x: c2[0], c2y: c2[1], ex: end[0], ey: end[1], cx: center[0], cy: center[1], radius: ctx.n('radius', 220), alpha: clamp(0.6 + 0.4 * f, 0.3, 1) } });
      return true;
    }
    default:
      return false;
  }
}
