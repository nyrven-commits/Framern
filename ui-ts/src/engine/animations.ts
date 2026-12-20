import type {
  AnimatableValue,
  EasingSpec,
  EffectItem,
  EffectParamValue,
  Layer,
  LayerAnimationMeta,
  PropertyKeyframe,
  PropertyTrack,
} from '../types/project';
import {
  effectIntensityPath,
  PROP_PATHS,
  syncLegacyKeyframesFromTracks,
} from '../utils/keyframes';

// ============================================================================
// EASINGS
// ============================================================================

const EASE_OUT: EasingSpec = {
  mode: 'bezier', p1x: 0.16, p1y: 1, p2x: 0.3, p2y: 1,
  overshoot: false, stepsCount: 4, stiffness: 220, damping: 18,
};
const EASE_IN: EasingSpec = {
  mode: 'bezier', p1x: 0.7, p1y: 0, p2x: 0.84, p2y: 0,
  overshoot: false, stepsCount: 4, stiffness: 220, damping: 18,
};
const EASE_IN_OUT: EasingSpec = {
  mode: 'bezier', p1x: 0.65, p1y: 0, p2x: 0.35, p2y: 1,
  overshoot: false, stepsCount: 4, stiffness: 220, damping: 18,
};
const EASE_POP: EasingSpec = {
  mode: 'bezier', p1x: 0.34, p1y: 1.56, p2x: 0.64, p2y: 1,
  overshoot: true, stepsCount: 4, stiffness: 220, damping: 18,
};
const EASE_LINEAR: EasingSpec = {
  mode: 'linear', p1x: 0.33, p1y: 0.33, p2x: 0.67, p2y: 0.67,
  overshoot: false, stepsCount: 4, stiffness: 220, damping: 18,
};
const EASE_HOLD: EasingSpec = {
  mode: 'hold', p1x: 0, p1y: 0, p2x: 1, p2y: 1,
  overshoot: false, stepsCount: 2, stiffness: 220, damping: 18,
};

// ============================================================================
// DEFINITIONS
// ============================================================================

export type AnimPhase = 'in' | 'out' | 'loop';
export type AnimCategory =
  | 'Basic'
  | 'Bounce'
  | 'Shake'
  | 'Aggressive'
  | 'Glitch'
  | '3D'
  | 'Blur'
  | 'Light & Colour'
  | 'Warp';

export const ANIM_CATEGORIES: AnimCategory[] = [
  'Basic',
  'Bounce',
  'Shake',
  'Aggressive',
  'Glitch',
  '3D',
  'Blur',
  'Light & Colour',
  'Warp',
];

export const ANIM_PHASE_LABELS: Record<AnimPhase, string> = { in: 'In', out: 'Out', loop: 'Loop' };
export const ANIM_DURATION_RANGE: Record<AnimPhase, { min: number; max: number; default: number }> = {
  in: { min: 0.1, max: 2, default: 0.5 },
  out: { min: 0.1, max: 2, default: 0.5 },
  loop: { min: 0.2, max: 4, default: 1 },
};

export interface AnimationDef {
  id: string;
  name: string;
  phases: AnimPhase[];
  /** Category per phase (loops are mostly Bounce / Basic). */
  category: AnimCategory | Partial<Record<AnimPhase, AnimCategory>>;
  description: string;
}

interface BaseP {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  exposure: number;
}

interface KeySeed {
  t: number;
  v: number;
  ease?: EasingSpec;
}

interface AnimBuild {
  tracks: Partial<Record<string, KeySeed[]>>;
  blurKeys?: { t: number; v: number }[];
}

type Builder = (p: BaseP, dur: number, layerDur: number, start: number, phase: AnimPhase) => AnimBuild;

const P = PROP_PATHS;

// Builders receive `start` only for Out (layerDur - dur), In always starts at 0.
const BUILDERS: Record<string, Builder> = {
  fade: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? { tracks: { [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }] } }
      : { tracks: { [P.opacity]: [{ t: s, v: p.opacity, ease: EASE_IN }, { t: s + d, v: 0 }] } },

  'slide-left': (p, d, _ld, s, ph) => {
    const off = 280;
    const op = ph === 'in'
      ? [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }]
      : [{ t: s, v: p.opacity, ease: EASE_OUT }, { t: s + d, v: 0 }];
    const x = ph === 'in'
      ? [{ t: 0, v: p.x + off, ease: EASE_OUT }, { t: d, v: p.x }]
      : [{ t: s, v: p.x, ease: EASE_IN }, { t: s + d, v: p.x - off }];
    return { tracks: { [P.x]: x, [P.opacity]: op } };
  },
  'slide-right': (p, d, _ld, s, ph) => {
    const off = 280;
    const op = ph === 'in'
      ? [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }]
      : [{ t: s, v: p.opacity, ease: EASE_OUT }, { t: s + d, v: 0 }];
    const x = ph === 'in'
      ? [{ t: 0, v: p.x - off, ease: EASE_OUT }, { t: d, v: p.x }]
      : [{ t: s, v: p.x, ease: EASE_IN }, { t: s + d, v: p.x + off }];
    return { tracks: { [P.x]: x, [P.opacity]: op } };
  },
  'slide-up': (p, d, _ld, s, ph) => {
    const off = 190;
    const op = ph === 'in'
      ? [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }]
      : [{ t: s, v: p.opacity, ease: EASE_OUT }, { t: s + d, v: 0 }];
    const y = ph === 'in'
      ? [{ t: 0, v: p.y + off, ease: EASE_OUT }, { t: d, v: p.y }]
      : [{ t: s, v: p.y, ease: EASE_IN }, { t: s + d, v: p.y - off }];
    return { tracks: { [P.y]: y, [P.opacity]: op } };
  },
  'slide-down': (p, d, _ld, s, ph) => {
    const off = 190;
    const op = ph === 'in'
      ? [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }]
      : [{ t: s, v: p.opacity, ease: EASE_OUT }, { t: s + d, v: 0 }];
    const y = ph === 'in'
      ? [{ t: 0, v: p.y - off, ease: EASE_OUT }, { t: d, v: p.y }]
      : [{ t: s, v: p.y, ease: EASE_IN }, { t: s + d, v: p.y + off }];
    return { tracks: { [P.y]: y, [P.opacity]: op } };
  },
  'zoom-in': (p, d, _ld, s, ph) => {
    const op = ph === 'in'
      ? [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }]
      : [{ t: s, v: p.opacity, ease: EASE_OUT }, { t: s + d, v: 0 }];
    const sc = ph === 'in'
      ? [{ t: 0, v: p.scale * 0.55, ease: EASE_OUT }, { t: d, v: p.scale }]
      : [{ t: s, v: p.scale, ease: EASE_IN }, { t: s + d, v: p.scale * 1.5 }];
    return { tracks: { [P.scale]: sc, [P.opacity]: op } };
  },
  'zoom-out': (p, d, _ld, s, ph) => {
    const op = ph === 'in'
      ? [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }]
      : [{ t: s, v: p.opacity, ease: EASE_OUT }, { t: s + d, v: 0 }];
    const sc = ph === 'in'
      ? [{ t: 0, v: p.scale * 1.62, ease: EASE_OUT }, { t: d, v: p.scale }]
      : [{ t: s, v: p.scale, ease: EASE_IN }, { t: s + d, v: p.scale * 0.48 }];
    return { tracks: { [P.scale]: sc, [P.opacity]: op } };
  },
  pop: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? {
          tracks: {
            [P.scale]: [{ t: 0, v: p.scale * 0.32, ease: EASE_POP }, { t: d, v: p.scale }],
            [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: Math.min(d, Math.max(0.08, d * 0.35)), v: p.opacity }],
          },
        }
      : {
          tracks: {
            [P.scale]: [
              { t: s, v: p.scale, ease: EASE_OUT },
              { t: s + d * 0.35, v: p.scale * 1.1, ease: EASE_IN },
              { t: s + d, v: p.scale * 0.2 },
            ],
            [P.opacity]: [
              { t: s, v: p.opacity, ease: EASE_HOLD },
              { t: s + d * 0.4, v: p.opacity, ease: EASE_IN },
              { t: s + d, v: 0 },
            ],
          },
        },

  bounce: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? {
          tracks: {
            [P.y]: [
              { t: 0, v: p.y + 230, ease: EASE_OUT },
              { t: d * 0.62, v: p.y - 26, ease: EASE_IN_OUT },
              { t: d, v: p.y },
            ],
            [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: Math.min(d, 0.18), v: p.opacity }],
          },
        }
      : {
          tracks: {
            [P.y]: [
              { t: s, v: p.y, ease: EASE_OUT },
              { t: s + d * 0.32, v: p.y - 26, ease: EASE_IN },
              { t: s + d, v: p.y + 240 },
            ],
            [P.opacity]: [
              { t: s, v: p.opacity, ease: EASE_HOLD },
              { t: s + d * 0.72, v: p.opacity, ease: EASE_IN },
              { t: s + d, v: 0 },
            ],
          },
        },

  spin: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? {
          tracks: {
            [P.rotation]: [{ t: 0, v: p.rotation - 180, ease: EASE_OUT }, { t: d, v: p.rotation }],
            [P.scale]: [{ t: 0, v: p.scale * 0.55, ease: EASE_OUT }, { t: d, v: p.scale }],
            [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }],
          },
        }
      : {
          tracks: {
            [P.rotation]: [{ t: s, v: p.rotation, ease: EASE_IN }, { t: s + d, v: p.rotation + 180 }],
            [P.scale]: [{ t: s, v: p.scale, ease: EASE_IN }, { t: s + d, v: p.scale * 0.55 }],
            [P.opacity]: [{ t: s, v: p.opacity, ease: EASE_IN }, { t: s + d, v: 0 }],
          },
        },

  blur: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? {
          tracks: { [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }] },
          blurKeys: [{ t: 0, v: 100 }, { t: d, v: 0 }],
        }
      : {
          tracks: { [P.opacity]: [{ t: s, v: p.opacity, ease: EASE_IN }, { t: s + d, v: 0 }] },
          blurKeys: [{ t: s, v: 0 }, { t: s + d, v: 100 }],
        },

  shake: (p, d, _ld, s, ph) => {
    const seq = [-26, 22, -15, 11, -6, 0];
    const x: KeySeed[] = [];
    if (ph === 'in') {
      seq.forEach((off, i) => x.push({ t: (i / (seq.length - 1)) * d, v: p.x + off, ease: EASE_LINEAR }));
      return {
        tracks: {
          [P.x]: x,
          [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: Math.min(d, 0.14), v: p.opacity }],
        },
      };
    }
    seq.forEach((off, i) => x.push({ t: s + (i / (seq.length - 1)) * d, v: p.x + off, ease: EASE_LINEAR }));
    return {
      tracks: {
        [P.x]: x,
        [P.opacity]: [{ t: s, v: p.opacity, ease: EASE_HOLD }, { t: s + Math.max(0.02, d - 0.14), v: p.opacity, ease: EASE_IN }, { t: s + d, v: 0 }],
      },
    };
  },

  slam: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? {
          tracks: {
            [P.scale]: [{ t: 0, v: p.scale * 1.9, ease: EASE_OUT }, { t: d, v: p.scale }],
            [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: Math.min(d, d * 0.3), v: p.opacity }],
            [P.y]: [{ t: 0, v: p.y - 40, ease: EASE_OUT }, { t: d, v: p.y }],
          },
        }
      : {
          tracks: {
            [P.scale]: [{ t: s, v: p.scale, ease: EASE_IN }, { t: s + d, v: p.scale * 1.55 }],
            [P.opacity]: [{ t: s, v: p.opacity, ease: EASE_HOLD }, { t: s + d * 0.55, v: p.opacity, ease: EASE_IN }, { t: s + d, v: 0 }],
          },
        },

  glitch: (p, d, _ld, s, ph) => {
    const offsets = [-34, 26, -14, 30, -20, 0];
    const ops = [0, 1, 0.25, 1, 0.5, 1];
    const xs: KeySeed[] = [];
    const op: KeySeed[] = [];
    const span = d * 0.75;
    offsets.forEach((off, i) => {
      const t = ph === 'in' ? (i / (offsets.length - 1)) * span : s + d - span + (i / (offsets.length - 1)) * span;
      xs.push({ t, v: p.x + (ph === 'in' ? off : -off), ease: EASE_HOLD });
      op.push({ t, v: p.opacity * ops[i], ease: EASE_HOLD });
    });
    if (ph === 'in') {
      xs.push({ t: d, v: p.x, ease: EASE_LINEAR });
      op.push({ t: d, v: p.opacity });
    } else {
      xs.unshift({ t: s, v: p.x, ease: EASE_HOLD });
      op.unshift({ t: s, v: p.opacity, ease: EASE_HOLD });
      op[op.length - 1] = { t: s + d, v: 0, ease: EASE_LINEAR };
      xs[xs.length - 1].t = s + d;
    }
    return { tracks: { [P.x]: xs, [P.opacity]: op } };
  },

  flicker: (p, d, _ld, s, ph) => {
    const ops = [0, 0.7, 0.15, 1, 0.35, 1];
    const op: KeySeed[] = [];
    const n = ops.length - 1;
    if (ph === 'in') {
      ops.forEach((v, i) => op.push({ t: (i / n) * d, v: p.opacity * v, ease: EASE_HOLD }));
    } else {
      ops.forEach((v, i) => op.push({ t: s + (i / n) * d, v: p.opacity * v, ease: EASE_HOLD }));
      op[op.length - 1] = { t: s + d, v: 0 };
    }
    return { tracks: { [P.opacity]: op } };
  },

  flash: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? {
          tracks: {
            [P.exposure]: [{ t: 0, v: p.exposure + 65, ease: EASE_OUT }, { t: d, v: p.exposure }],
            [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: Math.min(d, 0.12), v: p.opacity }],
          },
        }
      : {
          tracks: {
            [P.exposure]: [
              { t: s, v: p.exposure, ease: EASE_OUT },
              { t: s + d * 0.35, v: p.exposure + 65, ease: EASE_IN },
              { t: s + d, v: p.exposure },
            ],
            [P.opacity]: [{ t: s, v: p.opacity, ease: EASE_HOLD }, { t: s + d * 0.4, v: p.opacity, ease: EASE_IN }, { t: s + d, v: 0 }],
          },
        },

  flip: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? {
          tracks: {
            [P.scale]: [{ t: 0, v: Math.max(2, p.scale * 0.04), ease: EASE_OUT }, { t: d, v: p.scale }],
            [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: Math.min(d, 0.2), v: p.opacity }],
            [P.rotation]: [{ t: 0, v: p.rotation - 18, ease: EASE_OUT }, { t: d, v: p.rotation }],
          },
        }
      : {
          tracks: {
            [P.scale]: [{ t: s, v: p.scale, ease: EASE_IN }, { t: s + d, v: Math.max(2, p.scale * 0.04) }],
            [P.opacity]: [{ t: s, v: p.opacity, ease: EASE_HOLD }, { t: s + d * 0.7, v: p.opacity, ease: EASE_IN }, { t: s + d, v: 0 }],
            [P.rotation]: [{ t: s, v: p.rotation, ease: EASE_IN }, { t: s + d, v: p.rotation + 18 }],
          },
        },

  tilt: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? {
          tracks: {
            [P.y]: [{ t: 0, v: p.y + 90, ease: EASE_OUT }, { t: d, v: p.y }],
            [P.scale]: [{ t: 0, v: p.scale * 0.78, ease: EASE_OUT }, { t: d, v: p.scale }],
            [P.rotation]: [{ t: 0, v: p.rotation - 14, ease: EASE_OUT }, { t: d, v: p.rotation }],
            [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }],
          },
        }
      : {
          tracks: {
            [P.y]: [{ t: s, v: p.y, ease: EASE_IN }, { t: s + d, v: p.y - 90 }],
            [P.scale]: [{ t: s, v: p.scale, ease: EASE_IN }, { t: s + d, v: p.scale * 0.78 }],
            [P.rotation]: [{ t: s, v: p.rotation, ease: EASE_IN }, { t: s + d, v: p.rotation + 14 }],
            [P.opacity]: [{ t: s, v: p.opacity, ease: EASE_IN }, { t: s + d, v: 0 }],
          },
        },

  swing: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? {
          tracks: {
            [P.rotation]: [
              { t: 0, v: p.rotation - 22, ease: EASE_OUT },
              { t: d * 0.6, v: p.rotation + 7, ease: EASE_IN_OUT },
              { t: d, v: p.rotation },
            ],
            [P.x]: [{ t: 0, v: p.x - 52, ease: EASE_OUT }, { t: d, v: p.x }],
            [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: d, v: p.opacity }],
          },
        }
      : {
          tracks: {
            [P.rotation]: [
              { t: s, v: p.rotation, ease: EASE_IN_OUT },
              { t: s + d * 0.45, v: p.rotation - 8, ease: EASE_IN },
              { t: s + d, v: p.rotation + 24 },
            ],
            [P.x]: [{ t: s, v: p.x, ease: EASE_IN }, { t: s + d, v: p.x + 52 }],
            [P.opacity]: [{ t: s, v: p.opacity, ease: EASE_IN }, { t: s + d, v: 0 }],
          },
        },

  stretch: (p, d, _ld, s, ph) =>
    ph === 'in'
      ? {
          tracks: {
            [P.scale]: [
              { t: 0, v: p.scale * 0.55, ease: EASE_OUT },
              { t: d * 0.62, v: p.scale * 1.13, ease: EASE_IN_OUT },
              { t: d, v: p.scale },
            ],
            [P.opacity]: [{ t: 0, v: 0, ease: EASE_OUT }, { t: d * 0.5, v: p.opacity }],
          },
        }
      : {
          tracks: {
            [P.scale]: [
              { t: s, v: p.scale, ease: EASE_OUT },
              { t: s + d * 0.35, v: p.scale * 1.13, ease: EASE_IN },
              { t: s + d, v: p.scale * 0.55 },
            ],
            [P.opacity]: [{ t: s, v: p.opacity, ease: EASE_HOLD }, { t: s + d * 0.5, v: p.opacity, ease: EASE_IN }, { t: s + d, v: 0 }],
          },
        },

  // ---- Loops ---------------------------------------------------------------
  pulse: (p, d, ld) => {
    const cycles = Math.max(1, Math.round((ld - 0.001) / d));
    const period = ld / cycles;
    const keys: KeySeed[] = [];
    for (let c = 0; c <= cycles; c++) {
      const t0 = Math.max(0, c * period - (c === cycles ? 0.001 : 0));
      keys.push({ t: c === 0 ? 0 : t0, v: p.scale, ease: EASE_IN_OUT });
      if (c < cycles) keys.push({ t: c * period + period * 0.5, v: p.scale * 1.12, ease: EASE_IN_OUT });
    }
    return { tracks: { [P.scale]: keys } };
  },
  wobble: (p, d, ld) => {
    const cycles = Math.max(1, Math.round((ld - 0.001) / d));
    const period = ld / cycles;
    const keys: KeySeed[] = [];
    for (let c = 0; c <= cycles; c++) {
      keys.push({ t: c === 0 ? 0 : c * period - 0.001, v: p.rotation, ease: EASE_IN_OUT });
      if (c < cycles) {
        keys.push({ t: c * period + period * 0.25, v: p.rotation + 7, ease: EASE_IN_OUT });
        keys.push({ t: c * period + period * 0.75, v: p.rotation - 7, ease: EASE_IN_OUT });
      }
    }
    return { tracks: { [P.rotation]: keys } };
  },
  float: (p, d, ld) => {
    const cycles = Math.max(1, Math.round((ld - 0.001) / d));
    const period = ld / cycles;
    const keys: KeySeed[] = [];
    for (let c = 0; c <= cycles; c++) {
      keys.push({ t: c === 0 ? 0 : c * period - 0.001, v: p.y, ease: EASE_IN_OUT });
      if (c < cycles) keys.push({ t: c * period + period * 0.5, v: p.y - 16, ease: EASE_IN_OUT });
    }
    return { tracks: { [P.y]: keys } };
  },
  rotate: (p, d, ld) => {
    const cycles = Math.max(1, Math.round((ld - 0.001) / d));
    const keys: KeySeed[] = [];
    for (let c = 0; c <= cycles; c++) {
      keys.push({ t: c === 0 ? 0 : c * (ld / cycles) - (c === cycles ? 0.001 : 0), v: p.rotation + (360 * c) / cycles, ease: EASE_LINEAR });
    }
    return { tracks: { [P.rotation]: keys } };
  },
};

const IN_OUT_DEFS: Array<{ id: string; name: string; category: AnimCategory; desc: string }> = [
  { id: 'fade', name: 'Fade', category: 'Basic', desc: 'Fades the layer in or out.' },
  { id: 'slide-left', name: 'Slide left', category: 'Basic', desc: 'Slides horizontally to the left.' },
  { id: 'slide-right', name: 'Slide right', category: 'Basic', desc: 'Slides horizontally to the right.' },
  { id: 'slide-up', name: 'Slide up', category: 'Basic', desc: 'Slides vertically upward.' },
  { id: 'slide-down', name: 'Slide down', category: 'Basic', desc: 'Slides vertically downward.' },
  { id: 'zoom-in', name: 'Zoom in', category: 'Basic', desc: 'Scales up into place.' },
  { id: 'zoom-out', name: 'Zoom out', category: 'Basic', desc: 'Scales down into place.' },
  { id: 'spin', name: 'Spin', category: 'Basic', desc: 'Spins the layer in with a scale.' },
  { id: 'pop', name: 'Pop', category: 'Bounce', desc: 'Pops up with an overshoot.' },
  { id: 'bounce', name: 'Bounce', category: 'Bounce', desc: 'Springs in or drops away.' },
  { id: 'shake', name: 'Shake', category: 'Shake', desc: 'Shakes side to side.' },
  { id: 'slam', name: 'Slam', category: 'Aggressive', desc: 'Slams in from a big scale.' },
  { id: 'glitch', name: 'Glitch', category: 'Glitch', desc: 'Jumps sideways with flicker.' },
  { id: 'flicker', name: 'Flicker', category: 'Glitch', desc: 'Flickers the opacity on and off.' },
  { id: 'flip', name: 'Flip 3D', category: '3D', desc: 'Flips the layer away with rotation.' },
  { id: 'tilt', name: 'Tilt 3D', category: '3D', desc: 'Tilts up with a soft scale.' },
  { id: 'blur', name: 'Blur', category: 'Blur', desc: 'Blurs the layer into focus or out.' },
  { id: 'flash', name: 'Flash', category: 'Light & Colour', desc: 'Flashes bright with exposure.' },
  { id: 'swing', name: 'Swing', category: 'Warp', desc: 'Swings in with a soft arc.' },
  { id: 'stretch', name: 'Stretch', category: 'Warp', desc: 'Stretches the layer into place.' },
];

const LOOP_DEFS: Array<{ id: string; name: string; category: AnimCategory; desc: string }> = [
  { id: 'pulse', name: 'Pulse', category: 'Bounce', desc: 'Pulses the scale continuously.' },
  { id: 'wobble', name: 'Wobble', category: 'Bounce', desc: 'Wobbles rotation back and forth.' },
  { id: 'float', name: 'Float', category: 'Basic', desc: 'Floats gently up and down.' },
  { id: 'rotate', name: 'Rotate', category: 'Basic', desc: 'Rotates continuously.' },
];

export const ANIMATIONS: AnimationDef[] = [
  ...IN_OUT_DEFS.map((d) => ({ id: d.id, name: d.name, phases: ['in', 'out'] as AnimPhase[], category: d.category, description: d.desc })),
  ...LOOP_DEFS.map((d) => ({ id: d.id, name: d.name, phases: ['loop'] as AnimPhase[], category: d.category, description: d.desc })),
];

export function getAnimationDef(id: string): AnimationDef | undefined {
  return ANIMATIONS.find((a) => a.id === id);
}

export function animationsForPhase(phase: AnimPhase, category: 'All' | AnimCategory): AnimationDef[] {
  return ANIMATIONS.filter(
    (a) => a.phases.includes(phase) && (category === 'All' || a.category === category),
  );
}

// ============================================================================
// LAYER ANIMATION APPLICATION
// ============================================================================

function baseValues(layer: Layer): BaseP {
  const p = layer.properties;
  return {
    x: p.x,
    y: p.y,
    scale: p.scale,
    rotation: p.rotation,
    opacity: p.opacity,
    exposure: p.exposure,
  };
}

function makeBlurEffect(intensityKeys: { t: number; v: number }[]): { effect: EffectItem; keys: KeySeed[] } {
  const effectId = 'com.alightcreative.effects.gaussianblur';
  const inst = {
    instanceId: `fx-anim-blur-${Math.random().toString(36).slice(2, 7)}`,
    effectId,
  };
  const params: Record<string, EffectParamValue> = { strength: 0.15, scale: 196 };
  const effect: EffectItem = {
    ...inst,
    name: 'Gaussian Blur (Animation)',
    category: 'Blur',
    status: 'implemented',
    enabled: true,
    intensity: 100,
    params,
  };
  const keys = intensityKeys.map((k) => ({ t: k.t, v: k.v, ease: EASE_IN_OUT }));
  return { effect, keys };
}

/**
 * Rebuilds all animation-owned keyframes from the layer's base tracks and the
 * In / Out / Loop slots stored in `animationMeta`. The layer's original
 * keyframes are preserved through `animationMeta.baseTracks`.
 */
export function rebuildAnimationTracks(layer: Layer): Layer {
  const meta: LayerAnimationMeta = { ...(layer.animationMeta ?? {}) };
  const slots: Array<{ phase: AnimPhase; slot: { animId: string; durationSec: number } }> = [];
  if (meta.in) slots.push({ phase: 'in', slot: meta.in });
  if (meta.out) slots.push({ phase: 'out', slot: meta.out });
  if (meta.loop) slots.push({ phase: 'loop', slot: meta.loop });

  const layerDur = Math.max(0.25, layer.endSec - layer.startSec);
  const p = baseValues(layer);

  // Strip previously generated blur effects and their tracks first.
  const effects = layer.effects.filter((fx) => !fx.instanceId.startsWith('fx-anim-blur-'));
  const tracks: Record<string, PropertyTrack<AnimatableValue>> = { ...(layer.propertyTracks ?? {}) };
  for (const key of Object.keys(tracks)) {
    if (key.startsWith('effects.fx-anim-blur-')) delete tracks[key];
  }

  // Build all keyframes and blur effects from the slots.
  const generated: Record<string, KeySeed[]> = {};
  const baseTracks: Record<string, PropertyTrack<AnimatableValue> | null> = { ...(meta.baseTracks ?? {}) };

  for (const { phase, slot } of slots) {
    const builder = BUILDERS[slot.animId];
    if (!builder) continue;
    const dur = Math.min(layerDur, Math.max(0.05, slot.durationSec));
    const start = phase === 'out' ? Math.max(0, layerDur - dur) : 0;
    const build = builder(p, dur, layerDur, start, phase);
    for (const [path, keys] of Object.entries(build.tracks)) {
      if (!keys || keys.length === 0) continue;
      generated[path] = [...(generated[path] ?? []), ...keys];
    }
    if (build.blurKeys && build.blurKeys.length > 0) {
      const { effect, keys } = makeBlurEffect(build.blurKeys);
      effects.push(effect);
      const path = effectIntensityPath(effect.instanceId);
      generated[path] = [...(generated[path] ?? []), ...keys];
    }
  }

  // Ensure every generated path has its original base recorded (only once).
  for (const path of Object.keys(generated)) {
    if (!(path in baseTracks)) {
      const existing = tracks[path];
      baseTracks[path] = existing
        ? { value: existing.value, keyframes: existing.keyframes.map((k) => ({ ...k, easing: { ...k.easing } })) }
        : null;
    }
  }

  // Restore base track state for every tracked path, then apply generated keys.
  for (const [path, base] of Object.entries(baseTracks)) {
    const hasGen = Boolean(generated[path]?.length);
    if (!hasGen && base === null) {
      delete tracks[path];
      delete baseTracks[path];
      continue;
    }
    if (base) {
      tracks[path] = { value: base.value, keyframes: base.keyframes.map((k) => ({ ...k, easing: { ...k.easing } })) };
    } else {
      delete tracks[path];
    }
  }

  for (const [path, seedKeys] of Object.entries(generated)) {
    const isEffect = path.startsWith('effects.');
    const staticVal: AnimatableValue = isEffect
      ? 100
      : path === P.x ? p.x
      : path === P.y ? p.y
      : path === P.scale ? p.scale
      : path === P.rotation ? p.rotation
      : path === P.opacity ? p.opacity
      : path === P.exposure ? p.exposure
      : 0;
    const base = tracks[path];
    const existing: PropertyKeyframe[] = base ? base.keyframes : [];
    const baseVal: AnimatableValue = base ? base.value : staticVal;

    const merged: PropertyKeyframe[] = existing.map((k) => ({ ...k, easing: { ...k.easing } }));
    const seeds = [...seedKeys].sort((a, b) => a.t - b.t);
    for (const seed of seeds) {
      const t = Math.max(0, Math.min(layerDur, Number(seed.t.toFixed(3))));
      // Replace existing keyframe at (nearly) the same time.
      const hitIdx = merged.findIndex((k) => Math.abs(k.timeSec - t) <= 0.012);
      const kf: PropertyKeyframe = {
        id: hitIdx >= 0 ? merged[hitIdx].id : `kf-anim-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timeSec: t,
        value: seed.v,
        easing: { ...(seed.ease ?? EASE_IN_OUT) },
      };
      if (hitIdx >= 0) merged[hitIdx] = kf;
      else merged.push(kf);
    }
    merged.sort((a, b) => a.timeSec - b.timeSec);
    tracks[path] = { value: baseVal, keyframes: merged };
  }

  const next: Layer = {
    ...layer,
    effects,
    propertyTracks: tracks,
    animationMeta: { ...meta, baseTracks },
  };
  // Initialize missing base props on the layer so the static middle matches.
  next.keyframes = syncLegacyKeyframesFromTracks(next);
  return next;
}

export function applyAnimationToLayer(
  layer: Layer,
  phase: AnimPhase,
  animId: string | null,
  durationSec?: number,
): Layer {
  const range = ANIM_DURATION_RANGE[phase];
  const meta: LayerAnimationMeta = { ...(layer.animationMeta ?? {}) };
  if (!animId || animId === 'none') {
    delete meta[phase];
  } else {
    const def = getAnimationDef(animId);
    if (!def || !def.phases.includes(phase)) return layer;
    const dur = Math.max(range.min, Math.min(range.max, durationSec ?? range.default));
    meta[phase] = { animId, durationSec: Number(dur.toFixed(2)) };
  }
  return rebuildAnimationTracks({ ...layer, animationMeta: meta });
}

export function getAnimationSlot(layer: Layer, phase: AnimPhase): { animId: string; durationSec: number } | undefined {
  return layer.animationMeta?.[phase];
}

// ============================================================================
// TRANSITIONS
// ============================================================================

export type TransitionCategory =
  | 'Basic'
  | 'Slide'
  | 'Wipe'
  | 'Zoom & Spin'
  | 'Blur'
  | 'Light & Colour'
  | 'Shake and Glitch';

export const TRANSITION_CATEGORIES: TransitionCategory[] = [
  'Basic',
  'Slide',
  'Wipe',
  'Zoom & Spin',
  'Blur',
  'Light & Colour',
  'Shake and Glitch',
];

export interface TransitionDef {
  id: string;
  name: string;
  category: TransitionCategory;
  /** Push, Zoom in, Zoom out and Spin have motion blur. */
  motionBlur?: boolean;
}

export const TRANSITIONS: TransitionDef[] = [
  { id: 'cross-dissolve', name: 'Cross dissolve', category: 'Basic' },
  { id: 'dip-black', name: 'Dip to black', category: 'Basic' },
  { id: 'dip-white', name: 'Dip to white', category: 'Light & Colour' },
  { id: 'slide-left', name: 'Slide left', category: 'Slide' },
  { id: 'slide-right', name: 'Slide right', category: 'Slide' },
  { id: 'slide-up', name: 'Slide up', category: 'Slide' },
  { id: 'slide-down', name: 'Slide down', category: 'Slide' },
  { id: 'push-left', name: 'Push left', category: 'Slide', motionBlur: true },
  { id: 'push-right', name: 'Push right', category: 'Slide', motionBlur: true },
  { id: 'push-up', name: 'Push up', category: 'Slide', motionBlur: true },
  { id: 'push-down', name: 'Push down', category: 'Slide', motionBlur: true },
  { id: 'wipe-right', name: 'Wipe right', category: 'Wipe' },
  { id: 'wipe-left', name: 'Wipe left', category: 'Wipe' },
  { id: 'wipe-up', name: 'Wipe up', category: 'Wipe' },
  { id: 'wipe-down', name: 'Wipe down', category: 'Wipe' },
  { id: 'clock-wipe', name: 'Clock wipe', category: 'Wipe' },
  { id: 'zoom-in', name: 'Zoom in', category: 'Zoom & Spin', motionBlur: true },
  { id: 'zoom-out', name: 'Zoom out', category: 'Zoom & Spin', motionBlur: true },
  { id: 'spin', name: 'Spin', category: 'Zoom & Spin', motionBlur: true },
  { id: 'swirl', name: 'Swirl', category: 'Zoom & Spin' },
  { id: 'blur', name: 'Blur', category: 'Blur' },
  { id: 'whip-pan', name: 'Whip pan', category: 'Blur' },
  { id: 'glow', name: 'Glow', category: 'Light & Colour' },
  { id: 'flash', name: 'Flash', category: 'Light & Colour' },
  { id: 'shake', name: 'Shake', category: 'Shake and Glitch' },
  { id: 'glitch', name: 'Glitch', category: 'Shake and Glitch' },
  { id: 'pixelate', name: 'Pixelate', category: 'Shake and Glitch' },
  { id: 'noise-dissolve', name: 'Noise dissolve', category: 'Wipe' },
];

export function getTransitionDef(id: string): TransitionDef | undefined {
  return TRANSITIONS.find((t) => t.id === id);
}

export interface TransitionEval {
  progress: number;
  opacityMul: number;
  dx: number;
  dy: number;
  scaleMul: number;
  rotDelta: number;
  clipPath?: string;
  maskImage?: string;
  blurPx?: number;
  brightnessMul: number;
  contrastMul?: number;
  flashColor?: string;
  flashAlpha?: number;
}

const NOOP_EVAL: Omit<TransitionEval, 'progress'> = {
  opacityMul: 1, dx: 0, dy: 0, scaleMul: 1, rotDelta: 0, brightnessMul: 1,
};

function hash(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Evaluates the transition effect for one layer at a scene time.
 * Outgoing layers use [end - d, end]; incoming layers use [start, start + d].
 */
export function evaluateTransition(
  layer: Layer,
  sceneTimeSec: number,
  frame: { width: number; height: number },
): TransitionEval | null {
  const spec = layer.transitionIn ?? layer.transitionOut;
  if (!spec) return null;
  const role: 'in' | 'out' = layer.transitionIn ? 'in' : 'out';
  const dur = Math.max(0.05, spec.durationSec);
  const t0 = role === 'in' ? layer.startSec : layer.endSec - dur;
  const t1 = t0 + dur;
  if (sceneTimeSec < t0 - 0.001 || sceneTimeSec > t1 + 0.001) return null;
  const u = Math.max(0, Math.min(1, (sceneTimeSec - t0) / dur));
  const W = frame.width || 620;
  const H = frame.height || 360;
  const id = spec.id;
  const isIn = role === 'in';
  const out = (patch: Partial<TransitionEval>): TransitionEval => ({ ...NOOP_EVAL, progress: u, ...patch });

  switch (id) {
    case 'cross-dissolve':
      return out({ opacityMul: isIn ? u : 1 - u });

    case 'dip-black':
    case 'dip-white': {
      // First half: outgoing fades out; second half: incoming fades in.
      if (isIn) return out({ opacityMul: Math.max(0, u * 2 - 1) });
      return out({ opacityMul: Math.max(0, 1 - u * 2) });
    }

    case 'slide-left':
      return isIn ? out({}) : out({ dx: -W * u });
    case 'slide-right':
      return isIn ? out({}) : out({ dx: W * u });
    case 'slide-up':
      return isIn ? out({}) : out({ dy: -H * u });
    case 'slide-down':
      return isIn ? out({}) : out({ dy: H * u });

    case 'push-left':
      return out({ dx: isIn ? W * (1 - u) : -W * u, blurPx: Math.sin(Math.PI * u) * 8 });
    case 'push-right':
      return out({ dx: isIn ? -W * (1 - u) : W * u, blurPx: Math.sin(Math.PI * u) * 8 });
    case 'push-up':
      return out({ dy: isIn ? H * (1 - u) : -H * u, blurPx: Math.sin(Math.PI * u) * 8 });
    case 'push-down':
      return out({ dy: isIn ? -H * (1 - u) : H * u, blurPx: Math.sin(Math.PI * u) * 8 });

    case 'wipe-right':
      return isIn ? out({ clipPath: `inset(0 0 0 ${((1 - u) * 100).toFixed(2)}%)` }) : out({});
    case 'wipe-left':
      return isIn ? out({ clipPath: `inset(0 ${((1 - u) * 100).toFixed(2)}% 0 0)` }) : out({});
    case 'wipe-up':
      return isIn ? out({ clipPath: `inset(${((1 - u) * 100).toFixed(2)}% 0 0 0)` }) : out({});
    case 'wipe-down':
      return isIn ? out({ clipPath: `inset(0 0 ${((1 - u) * 100).toFixed(2)}% 0)` }) : out({});
    case 'clock-wipe':
      return isIn
        ? out({
            maskImage: `conic-gradient(from 0deg, #000 0deg, #000 ${(u * 360).toFixed(1)}deg, transparent ${(u * 360).toFixed(1)}deg, transparent 360deg)`,
          })
        : out({});

    case 'zoom-in':
      return isIn
        ? out({ scaleMul: 0.55 + 0.45 * u, opacityMul: Math.min(1, u * 1.6), blurPx: (1 - u) * 10 })
        : out({ scaleMul: 1 + 0.7 * u, opacityMul: 1 - u, blurPx: u * 10 });
    case 'zoom-out':
      return isIn
        ? out({ scaleMul: 1.65 - 0.65 * u, opacityMul: Math.min(1, u * 1.6), blurPx: (1 - u) * 10 })
        : out({ scaleMul: 1 - 0.55 * u, opacityMul: 1 - u, blurPx: u * 10 });
    case 'spin':
      return isIn
        ? out({ scaleMul: 0.55 + 0.45 * u, rotDelta: -100 * (1 - u), opacityMul: Math.min(1, u * 1.6), blurPx: (1 - u) * 9 })
        : out({ scaleMul: 1 + 0.55 * u, rotDelta: 100 * u, opacityMul: 1 - u, blurPx: u * 9 });
    case 'swirl':
      return isIn
        ? out({ scaleMul: 0.45 + 0.55 * u, rotDelta: -200 * (1 - u), opacityMul: Math.min(1, u * 1.5) })
        : out({ scaleMul: 1 + 0.6 * u, rotDelta: 200 * u, opacityMul: 1 - u });
    case 'blur':
      return isIn
        ? out({ opacityMul: Math.min(1, u * 1.4), blurPx: (1 - u) * 18 })
        : out({ opacityMul: 1 - u, blurPx: u * 18 });
    case 'whip-pan':
      return isIn
        ? out({ dx: W * 0.9 * (1 - u), blurPx: Math.min(1, (1 - u) * 2.2) * 20 })
        : out({ dx: -W * 0.9 * u, blurPx: Math.min(1, u * 2.2) * 20 });
    case 'glow':
      return isIn
        ? out({ opacityMul: Math.min(1, u * 1.4), brightnessMul: 1 + (1 - u) * 1.4, flashColor: '#fff7d6', flashAlpha: Math.sin(Math.PI * u) * 0.22 })
        : out({ opacityMul: 1 - u, brightnessMul: 1 + u * 0.8, flashColor: '#fff7d6', flashAlpha: Math.sin(Math.PI * u) * 0.22 });
    case 'flash':
      return isIn
        ? out({ opacityMul: Math.min(1, u * 1.8), brightnessMul: 1 + (1 - u) * 1.2, flashColor: '#ffffff', flashAlpha: Math.pow(Math.sin(Math.PI * u), 2) * 0.6 })
        : out({ opacityMul: Math.max(0, 1 - u * 1.2), flashColor: '#ffffff', flashAlpha: Math.pow(Math.sin(Math.PI * u), 2) * 0.6 });
    case 'shake': {
      const jitter = Math.sin(u * Math.PI * 12) * (1 - u) * 18;
      return isIn
        ? out({ dx: jitter, opacityMul: Math.min(1, u * 1.6) })
        : out({ dx: jitter, opacityMul: 1 - u });
    }
    case 'glitch': {
      const step = Math.floor(u * 8);
      const jx = (hash(step * 3.1 + 7) - 0.5) * 70 * (step % 2 === 0 ? 1 : 0);
      const flick = hash(step * 1.7 + 2) > 0.35 ? 1 : 0.25;
      return isIn
        ? out({ dx: jx, opacityMul: Math.min(1, u * 2) * flick })
        : out({ dx: -jx, opacityMul: flick });
    }
    case 'pixelate': {
      const blocks = Math.sin(Math.PI * u) * 14;
      return isIn
        ? out({ opacityMul: Math.min(1, u * 1.5), blurPx: blocks * 0.55, contrastMul: 1 + blocks * 0.02 })
        : out({ opacityMul: 1 - u, blurPx: blocks * 0.55, contrastMul: 1 + blocks * 0.02 });
    }
    case 'noise-dissolve': {
      const p = u * 135 - 12;
      const mask = `linear-gradient(to bottom right, #000 0%, #000 ${p.toFixed(1)}%, transparent ${(p + 16).toFixed(1)}%, transparent 100%)`;
      return isIn
        ? out({ maskImage: mask, opacityMul: Math.min(1, u * 3) })
        : out({ opacityMul: Math.max(0, 1 - u * 1.3) });
    }
    default:
      return out({ opacityMul: isIn ? u : 1 - u });
  }
}

export const TRANSITION_DURATION_RANGE = { min: 0.1, max: 2, default: 0.5 };

export function layerCanAnimate(layer: Layer): boolean {
  return layer.kind !== 'audio' && layer.kind !== 'camera' && layer.kind !== 'null';
}

export function layerCanTransition(layer: Layer): boolean {
  return layerCanAnimate(layer);
}

export interface ApplyTransitionResult {
  layers: Layer[];
  ok: boolean;
  durationSec: number;
  messages: string[];
}

/**
 * Applies (or removes, when transitionId is null) a transition between outgoing
 * clip A and incoming clip B. When the clips do not overlap enough, B is moved
 * earlier and/or the duration is shortened, matching the app's messages.
 */
export function applyTransition(
  layers: Layer[],
  outLayerId: string,
  inLayerId: string,
  transitionId: string | null,
  durationSec: number,
): ApplyTransitionResult {
  const messages: string[] = [];
  const aIdx = layers.findIndex((l) => l.id === outLayerId);
  const bIdx = layers.findIndex((l) => l.id === inLayerId);
  if (aIdx < 0 || bIdx < 0) return { layers, ok: false, durationSec, messages: ['Select two visual clips.'] };
  const A = layers[aIdx];
  const B = layers[bIdx];
  if (!layerCanTransition(A) || !layerCanTransition(B)) {
    return { layers, ok: false, durationSec, messages: ['Sound, camera and null layers cannot have transitions.'] };
  }
  const cleanA: Layer = { ...A };
  const cleanB: Layer = { ...B };
  delete cleanA.transitionOut;
  delete cleanB.transitionIn;

  if (!transitionId || transitionId === 'none') {
    const next = [...layers];
    next[aIdx] = cleanA;
    next[bIdx] = cleanB;
    return { layers: next, ok: true, durationSec, messages: ['Removed transition.'] };
  }
  const def = getTransitionDef(transitionId);
  if (!def) return { layers, ok: false, durationSec, messages: ['Unknown transition.'] };

  let d = Math.max(TRANSITION_DURATION_RANGE.min, Math.min(TRANSITION_DURATION_RANGE.max, durationSec));
  const aDur = Math.max(0.25, A.endSec - A.startSec);
  const bDur = Math.max(0.25, B.endSec - B.startSec);
  if (d > aDur - 0.05) d = Math.max(0.1, aDur);
  if (d > bDur - 0.05) d = Math.max(0.1, bDur);

  // Move the incoming clip so it starts d seconds before the outgoing clip ends.
  let newBStart = Number(Math.max(0, B.endSec - bDur).toFixed(2));
  const desiredStart = Math.max(0, cleanA.endSec - d);
  if (Math.abs(B.startSec - desiredStart) > 0.011) {
    const len = B.endSec - B.startSec;
    newBStart = desiredStart;
    const newBEnd = Number((newBStart + len).toFixed(2));
    cleanB.startSec = newBStart;
    cleanB.endSec = newBEnd;
    if (newBStart < B.startSec - 0.011) {
      messages.push(`Moved "${B.name}" earlier so the clips overlap.`);
    }
  }
  // If A ends before d, the transition must be shortened.
  if (cleanA.endSec - 0.1 < d) {
    d = Math.max(0.1, Number(cleanA.endSec.toFixed(2)));
    const desired2 = Math.max(0, cleanA.endSec - d);
    if (Math.abs(cleanB.startSec - desired2) > 0.011) {
      const len = cleanB.endSec - cleanB.startSec;
      cleanB.startSec = desired2;
      cleanB.endSec = Number((desired2 + len).toFixed(2));
    }
    messages.push(`Shortened to ${d.toFixed(1)} s to fit the clips.`);
  }
  d = Number(Math.max(0.1, Math.min(2, d)).toFixed(2));

  cleanA.transitionOut = { id: def.id, name: def.name, durationSec: d, role: 'out', pairedLayerId: B.id };
  cleanB.transitionIn = { id: def.id, name: def.name, durationSec: d, role: 'in', pairedLayerId: A.id };
  const next = [...layers];
  next[aIdx] = cleanA;
  next[bIdx] = cleanB;
  return { layers: next, ok: true, durationSec: d, messages };
}

/** Finds the cut pair around the playhead: an outgoing clip ending and an incoming clip starting. */
export function findCutPairAtTime(layers: Layer[], t: number): { outLayer: Layer; inLayer: Layer } | null {
  const visuals = layers.filter((l) => layerCanTransition(l) && l.visible);
  const outCandidates = visuals.filter((l) => Math.abs(l.endSec - t) <= 0.35);
  const inCandidates = visuals.filter(
    (l) => Math.abs(l.startSec - l.endSec) > 0.1 && Math.abs(l.startSec - t) <= 0.6,
  );
  for (const a of outCandidates) {
    for (const b of inCandidates) {
      if (a.id === b.id) continue;
      if (b.startSec >= a.startSec + 0.1 && b.startSec <= a.endSec + 0.6) {
        // Prefer clips that actually sit on the cut.
        return { outLayer: a, inLayer: b };
      }
    }
  }
  return null;
}

/** Finds an existing transition pair near the playhead for editing. */
export function findTransitionAtTime(layers: Layer[], t: number): { outLayer: Layer; inLayer: Layer } | null {
  for (const a of layers) {
    if (!a.transitionOut) continue;
    const d = a.transitionOut.durationSec;
    if (t >= a.endSec - d - 0.15 && t <= a.endSec + 0.15) {
      const b = layers.find((l) => l.id === a.transitionOut?.pairedLayerId && l.transitionIn);
      if (b) return { outLayer: a, inLayer: b };
    }
  }
  return null;
}
