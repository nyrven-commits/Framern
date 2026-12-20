import type {
  EffectCatalogItem,
  EffectItem,
  EffectParamSchema,
  EffectParamValue,
  EffectPoint,
  EffectPreset,
} from '../types/project';
import {
  GENERATED_EFFECTS,
  GENERATED_LEGACY_ALIASES,
  GENERATED_EFFECT_COUNT,
} from './effectCatalog.generated';
import {
  clamp,
  createEmptyEffectState,
  type BeatSample,
  type EffectOverlaySpec,
  type EffectRepeatCopy,
  type EvaluatedEffectRenderState,
  type FxContext,
} from './effectState';
import { applyVisualEffectHandlers } from './effectHandlersVisual';
import { applyMotionEffectHandlers, applyCategoryFallback } from './effectHandlersMotion';

export type { EvaluatedEffectRenderState, EffectOverlaySpec, EffectRepeatCopy } from './effectState';
export { clamp } from './effectState';

/**
 * Full AbsentMotion-compatible real-time effects catalog (252 effects generated from
 * refs/shared/assets/effects/*.json) plus legacy ID resolution for older Framern projects.
 */
export const ABSENT_MOTION_EFFECTS: EffectCatalogItem[] = GENERATED_EFFECTS.map((e) => ({
  id: e.id,
  slug: e.slug,
  name: e.name,
  category: e.category,
  status: 'implemented',
  description: e.description,
  defaultIntensity: e.defaultIntensity,
  isBeatReactive: e.isBeatReactive,
  paramSchemas: e.params,
  presets: e.presets,
  since: e.since,
  native: e.native,
}));

export const EFFECT_CATALOG_COUNT = GENERATED_EFFECT_COUNT;

const BY_SLUG = new Map<string, EffectCatalogItem>();
const BY_ID = new Map<string, EffectCatalogItem>();
const SCHEMA_BY_SLUG = new Map<string, Map<string, EffectParamSchema>>();

for (const item of ABSENT_MOTION_EFFECTS) {
  if (item.slug) BY_SLUG.set(item.slug, item);
  BY_ID.set(item.id, item);
  const map = new Map<string, EffectParamSchema>();
  for (const p of item.paramSchemas ?? []) map.set(p.key, p);
  if (item.slug) SCHEMA_BY_SLUG.set(item.slug, map);
}

/** Additional legacy IDs not present in AbsentMotion's foreign.json. */
export const EXTRA_LEGACY_ALIASES: Record<string, string> = {
  'com.absentmotion.effects.fractalnoise': 'fractalridges',
  'com.absentmotion.effects.motionblur2': 'motionblur',
  'com.absentmotion.effects.dirblur': 'directionalblur',
  'com.absentmotion.effects.zoomblur': 'radialblur',
  'com.absentmotion.effects.hue_shift': 'hueshift',
  'com.absentmotion.effects.cube3d': 'cube',
  'com.absentmotion.effects.simplex': 'noise',
  'absorb.motionblur': 'motionblur',
  'motionblur2': 'motionblur',
  'flipl': 'flip',
  'cube3d': 'cube',
  'hue_shift': 'hueshift',
  'typewriter': 'textprogress',
  'halation': 'deepglow',
  'fractalnoise': 'fractalridges',
  'simplex': 'noise',
};

/** Resolves any stored effect ID (canonical, legacy Alight Motion ID, or bare slug) to a catalog slug. */
export function resolveEffectSlug(effectId: string): string {
  if (!effectId) return '';
  if (BY_SLUG.has(effectId)) return effectId;
  const direct = GENERATED_LEGACY_ALIASES[effectId] ?? EXTRA_LEGACY_ALIASES[effectId];
  if (direct) return direct;
  const byId = BY_ID.get(effectId);
  if (byId?.slug) return byId.slug;
  for (const prefix of ['com.alightcreative.effects.', 'com.absentmotion.effects.', 'com.alightcreative.', 'com.absentmotion.', 'absent.']) {
    if (effectId.startsWith(prefix)) {
      const rest = effectId.slice(prefix.length);
      if (BY_SLUG.has(rest)) return rest;
      const alias = GENERATED_LEGACY_ALIASES[`com.alightcreative.effects.${rest}`] ?? GENERATED_LEGACY_ALIASES[`com.absentmotion.effects.${rest}`];
      if (alias) return alias;
    }
  }
  return effectId;
}

export function getCatalogItem(effectId: string): EffectCatalogItem | undefined {
  if (!effectId) return undefined;
  const byId = BY_ID.get(effectId);
  if (byId) return byId;
  return BY_SLUG.get(resolveEffectSlug(effectId));
}

export function getCatalogBySlug(slug: string): EffectCatalogItem | undefined {
  return BY_SLUG.get(slug);
}

export function isKnownEffect(effectId: string): boolean {
  return BY_SLUG.has(resolveEffectSlug(effectId));
}

export function buildDefaultEffectParams(item: EffectCatalogItem): Record<string, EffectParamValue> | undefined {
  if (!item.paramSchemas || item.paramSchemas.length === 0) return undefined;
  const out: Record<string, EffectParamValue> = {};
  for (const s of item.paramSchemas) {
    out[s.key] = Array.isArray(s.defaultValue) ? ([s.defaultValue[0], s.defaultValue[1]] as EffectPoint) : s.defaultValue;
  }
  return out;
}

export function getEffectPresets(effectId: string): EffectPreset[] {
  return getCatalogItem(effectId)?.presets ?? [];
}

/** Merges a preset over the catalog defaults; returns undefined when the effect/preset is unknown. */
export function buildEffectParamsFromPreset(effectId: string, presetName: string): Record<string, EffectParamValue> | undefined {
  const item = getCatalogItem(effectId);
  if (!item) return undefined;
  const preset = item.presets?.find((p) => p.name === presetName);
  if (!preset) return undefined;
  const base = buildDefaultEffectParams(item) ?? {};
  for (const [k, v] of Object.entries(preset.params)) {
    base[k] = Array.isArray(v) ? ([v[0], v[1]] as EffectPoint) : v;
  }
  return base;
}

/** True when a param should be shown given `when` clauses against current (or default) values. */
export function isParamVisible(schema: EffectParamSchema, item: EffectCatalogItem | undefined, params: Record<string, EffectParamValue> | undefined): boolean {
  if (!schema.when) return true;
  const schemaMap = item?.slug ? SCHEMA_BY_SLUG.get(item.slug) : undefined;
  const readNumeric = (key: string): number => {
    const raw = params?.[key];
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
    if (typeof raw === 'boolean') return raw ? 1 : 0;
    const def = schemaMap?.get(key)?.defaultValue;
    if (typeof def === 'number') return def;
    if (typeof def === 'boolean') return def ? 1 : 0;
    return 0;
  };
  for (const [depKey, allowed] of Object.entries(schema.when)) {
    const val = Math.round(readNumeric(depKey));
    if (!allowed.includes(val)) return false;
  }
  return true;
}

/** True when all params of an effect are visible under their `when` clauses (used by category fallback etc.). */
export function visibleEffectParams(item: EffectCatalogItem | undefined, params: Record<string, EffectParamValue> | undefined): Record<string, EffectParamValue> {
  if (!item || !params) return params ?? {};
  const out: Record<string, EffectParamValue> = {};
  for (const s of item.paramSchemas ?? []) {
    if (isParamVisible(s, item, params) && params[s.key] !== undefined) out[s.key] = params[s.key];
  }
  return out;
}

/**
 * Effects whose new AbsentMotion schema differs from the legacy Framern v1 parameter
 * names. `markers` are keys that only exist in the new schema; when none of them are
 * present in stored params, the effect is evaluated with legacy semantics.
 */
const LEGACY_MARKERS: Record<string, string[]> = {
  motionblur: ['tune'],
  gaussianblur: ['scale'],
  directionalblur: ['blurLength'],
  radialblur: ['zoom'],
  vignette: ['extent'],
  exposure: ['stops'],
  deepglow: ['blur'],
  hueshift: ['hue'],
  electricedges: ['thickness'],
  chromakey: ['key'],
  lumakey: ['high'],
  fade: ['fadeIn'],
  blink: ['style'],
  flicker: ['intensity'],
  linearrepeat: ['position'],
  radialrepeat: ['orientation'],
  echo: ['seconds', 'count'],
  textspacing: ['letterspacing'],
  textprogress: ['start', 'progress'],
  texttransform: ['start', 'end'],
  countupdown: ['add'],
  swing: ['freq'],
  pulsesize: ['shrink'],
  spin: ['rpm'],
  offset: ['offset'],
  oscillate: ['direction'],
  autoshake: ['pattern'],
  beatzoom: ['strength'],
  beatshake: ['strength'],
  beatflash: ['strength'],
  beatblur: ['strength'],
  beatglow: ['strength'],
  beatrgbsplit: ['strength'],
  beatpulse: ['strength'],
  beatrotate: ['strength'],
  beatglitch: ['strength'],
  flip: ['rotX'],
  cube: ['rotX'],
  rgbsplit: ['center', 'style'],
  glitch: ['intensity', 'blockHeight', 'seed'],
  glowscan: ['blur', 'position', 'width', 'threshold'],
  wavewarp: ['magnitude'],
  noise: ['amount'],
  tiles: ['zoom'],
};

export function isLegacyEffectParams(slug: string, params: Record<string, EffectParamValue> | undefined | null): boolean {
  if (!params) return false;
  const keys = Object.keys(params);
  if (keys.length === 0) return false;
  const markers = LEGACY_MARKERS[slug];
  if (!markers) return false;
  return !markers.some((k) => k in params);
}

export interface BeatImpulseOptions {
  /** Only every Nth beat fires (1, 2 or 4). */
  beatsEvery?: number;
  /** Shift all beats by this many seconds. */
  offsetSec?: number;
  /** New-style decay in seconds (AbsentMotion `decay` parameter). Takes priority over decayRate. */
  decaySec?: number;
  /** Effect-specific BPM overriding the scene BPM for the fallback grid. */
  bpm?: number;
}

/**
 * Computes beat impulse (0..1) and beat index at `sceneTimeSec` using explicit Timeline
 * Bookmarks or a BPM grid fallback. `decayRate` is the exponential decay rate (1/s);
 * when `opts.decaySec` is given the AbsentMotion seconds-based decay is converted.
 */
export function computeBeatImpulse(
  sceneTimeSec: number,
  bookmarks: number[] | undefined,
  bpm = 128,
  decayRate = 8.5,
  opts?: BeatImpulseOptions,
): { impulse: number; beatIndex: number } {
  const beatsEvery = Math.max(1, Math.round(opts?.beatsEvery ?? 1));
  const offset = opts?.offsetSec ?? 0;
  const rate = opts?.decaySec !== undefined ? 2.2 / Math.max(0.03, opts.decaySec) : Math.max(0.1, decayRate);
  const effBpm = Math.max(20, opts?.bpm ?? bpm ?? 128);
  const stepSec = 60 / effBpm;
  const t = sceneTimeSec;

  let lastBeatTime = -9999;
  let beatIndex = 0;

  if (bookmarks && bookmarks.length > 0) {
    for (let i = 0; i < bookmarks.length; i++) {
      if (i % beatsEvery !== 0) continue;
      const bt = bookmarks[i] + offset;
      if (bt <= t + 0.015 && bt > lastBeatTime) {
        lastBeatTime = bt;
        beatIndex = Math.floor(i / beatsEvery);
      }
    }
  } else {
    const raw = Math.floor((t - offset) / stepSec + 1e-6);
    if (raw >= 0) {
      const activeRaw = raw - (raw % beatsEvery);
      lastBeatTime = activeRaw * stepSec + offset;
      beatIndex = Math.floor(activeRaw / beatsEvery);
    }
  }

  if (lastBeatTime < -9000) return { impulse: 0, beatIndex: 0 };
  const dt = Math.max(0, t - lastBeatTime);
  const maxLife = Math.max(1.2, rate > 0.1 ? 5 / rate : 1.2);
  const impulse = dt > maxLife ? 0 : Math.exp(-dt * rate);
  return { impulse, beatIndex };
}

function readPointValue(val: EffectParamValue | undefined, fallback: EffectPoint): EffectPoint {
  if (Array.isArray(val) && val.length >= 2) {
    const [x, y] = val;
    if (typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y)) return [x, y];
  }
  if (val && typeof val === 'object' && 'x' in (val as unknown as Record<string, unknown>)) {
    const obj = val as unknown as { x?: number; y?: number };
    if (typeof obj.x === 'number' && typeof obj.y === 'number') return [obj.x, obj.y];
  }
  if (typeof val === 'string') {
    const parts = val.split(/[,\s]+/).map((s) => parseFloat(s));
    if (parts.length >= 2 && Number.isFinite(parts[0]) && Number.isFinite(parts[1])) return [parts[0], parts[1]];
  }
  return [fallback[0], fallback[1]];
}

function createContext(
  fx: EffectItem,
  slug: string,
  category: EffectCatalogItem['category'],
  factor: number,
  legacy: boolean,
  timing: {
    t: number;
    lt: number;
    dur: number;
    progress: number;
    baseText: string;
    bookmarks?: number[];
    bpm: number;
  },
  state: EvaluatedEffectRenderState,
): FxContext {
  const params: Record<string, EffectParamValue> = fx.params ?? {};
  const schema = SCHEMA_BY_SLUG.get(slug);

  const has = (key: string): boolean => params[key] !== undefined;

  const n = (key: string, fallback = 0): number => {
    const v = params[key];
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'boolean') return v ? 1 : 0;
    if (Array.isArray(v)) return typeof v[0] === 'number' ? v[0] : fallback;
    if (typeof v === 'string') {
      const parsed = parseFloat(v);
      if (Number.isFinite(parsed)) return parsed;
    }
    const def = schema?.get(key)?.defaultValue;
    if (typeof def === 'number' && Number.isFinite(def)) return def;
    if (typeof def === 'boolean') return def ? 1 : 0;
    return fallback;
  };

  const nAny = (keys: string[], fallback: number): number => {
    for (const k of keys) {
      if (params[k] !== undefined) return n(k, fallback);
    }
    return fallback;
  };

  const s = (key: string, fallback: string): string => {
    const v = params[key];
    if (typeof v === 'string' && v.length > 0) return v;
    const def = schema?.get(key)?.defaultValue;
    if (typeof def === 'string' && def.length > 0) return def;
    return fallback;
  };

  const sAny = (keys: string[], fallback: string): string => {
    for (const k of keys) {
      if (params[k] !== undefined) return s(k, fallback);
    }
    return fallback;
  };

  const b = (key: string, fallback: boolean): boolean => {
    const v = params[key];
    if (typeof v === 'boolean') return v;
    if (typeof v === 'number') return v !== 0;
    if (typeof v === 'string') return v === 'true' || v === '1';
    const def = schema?.get(key)?.defaultValue;
    if (typeof def === 'boolean') return def;
    return fallback;
  };

  const choice = (key: string, fallback = 0): number => {
    const v = n(key, fallback);
    return Math.round(Number.isFinite(v) ? v : fallback);
  };

  const pt = (key: string, fallback: EffectPoint = [0, 0]): EffectPoint => {
    const v = params[key];
    if (v !== undefined) return readPointValue(v, fallback);
    const def = schema?.get(key)?.defaultValue;
    if (def !== undefined) return readPointValue(def, fallback);
    return [fallback[0], fallback[1]];
  };

  const ptAny = (keys: string[], fallback: EffectPoint): EffectPoint => {
    for (const k of keys) {
      if (params[k] !== undefined) return pt(k, fallback);
    }
    return [fallback[0], fallback[1]];
  };

  const overlay = (spec: EffectOverlaySpec): void => {
    state.overlays.push(spec);
  };

  const shadow = (spec: string): void => {
    if (!spec) return;
    if (state.dropShadowGlow.length + spec.length > 700) return;
    state.dropShadowGlow = state.dropShadowGlow ? `${state.dropShadowGlow} ${spec}` : spec;
  };

  const addCopy = (copy: EffectRepeatCopy): void => {
    if (state.repeatCopies.length < 28) state.repeatCopies.push(copy);
  };

  const beat = (legacyFallbackRate = 8.5): BeatSample => {
    const beatsEvery = 1 << Math.max(0, Math.min(2, choice('beats', 0)));
    const offsetSec = legacy ? 0 : n('offset', 0);
    const effectBpm = !legacy && has('bpm') ? n('bpm', timing.bpm) : timing.bpm;
    const decaySec = !legacy && has('decay') ? n('decay', 0.4) : undefined;
    const res = computeBeatImpulse(
      timing.t,
      timing.bookmarks,
      timing.bpm,
      legacy ? n('decay', legacyFallbackRate) : legacyFallbackRate,
      { beatsEvery, offsetSec, decaySec, bpm: effectBpm },
    );
    return {
      impulse: res.impulse,
      index: res.beatIndex,
      dir: res.beatIndex % 2 === 0 ? 1 : -1,
    };
  };

  return {
    fx,
    slug,
    category,
    params,
    factor,
    t: timing.t,
    lt: timing.lt,
    dur: timing.dur,
    progress: timing.progress,
    baseText: timing.baseText,
    legacy,
    state,
    has,
    n,
    nAny,
    s,
    sAny,
    b,
    choice,
    pt,
    ptAny,
    beat,
    overlay,
    shadow,
    addCopy,
  };
}

export interface EvaluateEffectsOptions {
  sceneTimeSec: number;
  localTimeSec: number;
  clipDurationSec: number;
  bookmarks?: number[];
  bpm?: number;
  isFxDraft: boolean;
  baseText: string;
}

export function evaluateEffectsFrame(effects: EffectItem[], opts: EvaluateEffectsOptions): EvaluatedEffectRenderState {
  const state = createEmptyEffectState();
  if (opts.isFxDraft || !effects || effects.length === 0) return state;

  const t = opts.sceneTimeSec;
  const lt = opts.localTimeSec;
  const dur = Math.max(0.25, opts.clipDurationSec);
  const progress = clamp(lt / dur, 0, 1);
  const bpm = opts.bpm ?? 128;

  for (const fx of effects) {
    if (!fx.enabled || fx.intensity <= 0) continue;
    const slug = resolveEffectSlug(fx.effectId);
    const item = BY_SLUG.get(slug);
    if (!item) continue;
    const factor = clamp(fx.intensity / 100, 0, 4);
    const legacy = isLegacyEffectParams(slug, fx.params);
    const ctx = createContext(fx, slug, item.category, factor, legacy, { t, lt, dur, progress, baseText: opts.baseText, bookmarks: opts.bookmarks, bpm }, state);
    const handledVisual = applyVisualEffectHandlers(ctx);
    if (handledVisual) continue;
    const handledMotion = applyMotionEffectHandlers(ctx);
    if (handledMotion) continue;
    applyCategoryFallback(ctx);
  }

  return state;
}
