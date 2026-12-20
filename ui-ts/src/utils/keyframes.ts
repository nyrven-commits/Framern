import type {
  AnimatableValue,
  BlendMode,
  CameraOptions,
  EasingSpec,
  EffectItem,
  InspectorTab,
  Keyframe,
  Layer,
  LayerProperties,
  PropertyKeyframe,
  PropertyTrack,
  PropertyValueType,
} from '../types/project';

export const KF_EPSILON = 0.045;

export const FALLBACK_EASING: EasingSpec = {
  mode: 'bezier',
  p1x: 0.22,
  p1y: 1,
  p2x: 0.36,
  p2y: 1,
  overshoot: false,
  stepsCount: 4,
  stiffness: 220,
  damping: 18,
};

export const LINEAR_EASING: EasingSpec = {
  mode: 'linear',
  p1x: 0.33,
  p1y: 0.33,
  p2x: 0.67,
  p2y: 0.67,
  overshoot: false,
  stepsCount: 4,
  stiffness: 220,
  damping: 18,
};

export const HOLD_EASING: EasingSpec = {
  mode: 'hold',
  p1x: 0,
  p1y: 0,
  p2x: 1,
  p2y: 1,
  overshoot: false,
  stepsCount: 2,
  stiffness: 220,
  damping: 18,
};

export const DEFAULT_CAM_OPTS: CameraOptions = {
  zoomDistance: 1200,
  viewAngle: 48.5,
  focusDistance: 1200,
  depthOfField: true,
  blurStrength: 28,
  fogNear: 900,
  fogFar: 2600,
  fogColor: '#050505',
};

export const PROP_PATHS = {
  x: 'transform.location.x',
  y: 'transform.location.y',
  scale: 'transform.scale',
  rotation: 'transform.rotation',
  opacity: 'style.opacity',
  volume: 'audio.volume',
  exposure: 'color.exposure',
  contrast: 'color.contrast',
  saturation: 'color.saturation',
  borderWidth: 'border.width',
  borderRadius: 'border.radius',
  borderColor: 'style.borderColor',
  blendMode: 'blend.mode',
  camZoom: 'camera.zoomDistance',
  camAngle: 'camera.viewAngle',
  camFocus: 'camera.focusDistance',
  camDof: 'camera.depthOfField',
  camBlur: 'camera.blurStrength',
  camFogNear: 'camera.fogNear',
  camFogFar: 'camera.fogFar',
  camFogColor: 'camera.fogColor',
} as const;

export function effectIntensityPath(instanceId: string): string {
  return `effects.${instanceId}.intensity`;
}

export function effectEnabledPath(instanceId: string): string {
  return `effects.${instanceId}.enabled`;
}

export function effectParamPath(instanceId: string, paramKey: string): string {
  return `effects.${instanceId}.${paramKey}`;
}

export function makePropLockKey(layerId: string, propPath: string): string {
  return `${layerId}::${propPath}`;
}

export interface PropertyMeta {
  propPath: string;
  label: string;
  shortLabel: string;
  tab: InspectorTab;
  valueType: PropertyValueType;
  unit?: string;
}

const STATIC_PROP_META: Record<string, PropertyMeta> = {
  [PROP_PATHS.x]: { propPath: PROP_PATHS.x, label: 'Position X', shortLabel: 'Pos X', tab: 'transform', valueType: 'number', unit: 'px' },
  [PROP_PATHS.y]: { propPath: PROP_PATHS.y, label: 'Position Y', shortLabel: 'Pos Y', tab: 'transform', valueType: 'number', unit: 'px' },
  [PROP_PATHS.scale]: { propPath: PROP_PATHS.scale, label: 'Scale', shortLabel: 'Scale', tab: 'transform', valueType: 'number', unit: '%' },
  [PROP_PATHS.rotation]: { propPath: PROP_PATHS.rotation, label: 'Rotation', shortLabel: 'Rot', tab: 'transform', valueType: 'number', unit: '°' },
  [PROP_PATHS.opacity]: { propPath: PROP_PATHS.opacity, label: 'Opacity', shortLabel: 'Opacity', tab: 'transform', valueType: 'number', unit: '%' },
  [PROP_PATHS.volume]: { propPath: PROP_PATHS.volume, label: 'Volume', shortLabel: 'Volume', tab: 'audio', valueType: 'number', unit: '%' },
  [PROP_PATHS.exposure]: { propPath: PROP_PATHS.exposure, label: 'Exposure', shortLabel: 'Exp', tab: 'color', valueType: 'number', unit: '' },
  [PROP_PATHS.contrast]: { propPath: PROP_PATHS.contrast, label: 'Contrast', shortLabel: 'Contrast', tab: 'color', valueType: 'number', unit: '%' },
  [PROP_PATHS.saturation]: { propPath: PROP_PATHS.saturation, label: 'Saturation', shortLabel: 'Sat', tab: 'color', valueType: 'number', unit: '%' },
  [PROP_PATHS.borderWidth]: { propPath: PROP_PATHS.borderWidth, label: 'Border Width', shortLabel: 'Stroke W', tab: 'border', valueType: 'number', unit: 'px' },
  [PROP_PATHS.borderRadius]: { propPath: PROP_PATHS.borderRadius, label: 'Corner Radius', shortLabel: 'Radius', tab: 'border', valueType: 'number', unit: 'px' },
  [PROP_PATHS.borderColor]: { propPath: PROP_PATHS.borderColor, label: 'Stroke Color', shortLabel: 'Stroke Col', tab: 'border', valueType: 'color' },
  [PROP_PATHS.blendMode]: { propPath: PROP_PATHS.blendMode, label: 'Blend Mode', shortLabel: 'Blend', tab: 'blend', valueType: 'enum' },
  [PROP_PATHS.camZoom]: { propPath: PROP_PATHS.camZoom, label: 'Zoom Distance', shortLabel: 'Cam Zoom', tab: 'camera', valueType: 'number', unit: 'px' },
  [PROP_PATHS.camAngle]: { propPath: PROP_PATHS.camAngle, label: 'View Angle (FOV)', shortLabel: 'FOV', tab: 'camera', valueType: 'number', unit: '°' },
  [PROP_PATHS.camFocus]: { propPath: PROP_PATHS.camFocus, label: 'Focus Distance', shortLabel: 'Focus', tab: 'camera', valueType: 'number', unit: 'px' },
  [PROP_PATHS.camDof]: { propPath: PROP_PATHS.camDof, label: 'Depth of Field', shortLabel: 'DoF', tab: 'camera', valueType: 'boolean' },
  [PROP_PATHS.camBlur]: { propPath: PROP_PATHS.camBlur, label: 'Blur Strength', shortLabel: 'DoF Blur', tab: 'camera', valueType: 'number', unit: '%' },
  [PROP_PATHS.camFogNear]: { propPath: PROP_PATHS.camFogNear, label: 'Fog Near', shortLabel: 'Fog Near', tab: 'camera', valueType: 'number', unit: 'px' },
  [PROP_PATHS.camFogFar]: { propPath: PROP_PATHS.camFogFar, label: 'Fog Far', shortLabel: 'Fog Far', tab: 'camera', valueType: 'number', unit: 'px' },
  [PROP_PATHS.camFogColor]: { propPath: PROP_PATHS.camFogColor, label: 'Fog Color', shortLabel: 'Fog Col', tab: 'camera', valueType: 'color' },
};

export function getPropertyMeta(propPath: string, layer?: Layer): PropertyMeta {
  const known = STATIC_PROP_META[propPath];
  if (known) return known;

  if (propPath.startsWith('effects.')) {
    const [, instanceId, param] = propPath.split('.');
    const fx = layer?.effects.find((e) => e.instanceId === instanceId);
    const fxName = fx ? fx.name : instanceId;
    if (param === 'enabled') {
      return {
        propPath,
        label: `${fxName} Enabled`,
        shortLabel: `${fxName} On`,
        tab: 'effects',
        valueType: 'boolean',
      };
    }
    if (param && param !== 'intensity') {
      const prettyParam = param.replace(/([A-Z])/g, ' $1').replace(/^./, (s) => s.toUpperCase());
      return {
        propPath,
        label: `${fxName} · ${prettyParam}`,
        shortLabel: `${fxName} ${prettyParam}`,
        tab: 'effects',
        valueType: param.toLowerCase().includes('color') ? 'color' : 'number',
      };
    }
    return {
      propPath,
      label: `${fxName} Intensity`,
      shortLabel: fxName,
      tab: 'effects',
      valueType: 'number',
      unit: '%',
    };
  }

  return {
    propPath,
    label: propPath,
    shortLabel: propPath.split('.').pop() ?? propPath,
    tab: 'transform',
    valueType: 'number',
  };
}

export function getPropertyValueType(propPath: string): PropertyValueType {
  const known = STATIC_PROP_META[propPath];
  if (known) return known.valueType;
  if (propPath.endsWith('.enabled')) return 'boolean';
  if (propPath.toLowerCase().includes('color')) return 'color';
  return 'number';
}

export function isDiscreteValueType(valueType: PropertyValueType): boolean {
  return valueType === 'boolean' || valueType === 'enum' || valueType === 'text';
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function getLayerDuration(layer: Layer): number {
  return Math.max(0.25, layer.endSec - layer.startSec);
}

export function sceneToLocalTime(sceneTimeSec: number, layer: Layer): number {
  return clamp(Number((sceneTimeSec - layer.startSec).toFixed(3)), 0, getLayerDuration(layer));
}

export function localToSceneTime(localTimeSec: number, layer: Layer): number {
  return Number((layer.startSec + clamp(localTimeSec, 0, getLayerDuration(layer))).toFixed(3));
}

// ============================================================================
// EASING & COLOR INTERPOLATION
// ============================================================================

function cubicBezierAxis(t: number, p1: number, p2: number): number {
  const u = 1 - t;
  return 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t;
}

function cubicBezierDerivative(t: number, p1: number, p2: number): number {
  const u = 1 - t;
  return 3 * u * u * p1 + 6 * u * t * (p2 - p1) + 3 * t * t * (1 - p2);
}

export function evaluateEasingScalar(xInput: number, easing: EasingSpec): number {
  const x = clamp(xInput, 0, 1);

  if (easing.mode === 'hold') {
    return x >= 1 ? 1 : 0;
  }

  if (easing.mode === 'linear') {
    return x;
  }

  if (easing.mode === 'steps') {
    const n = Math.max(2, easing.stepsCount);
    const step = Math.min(n - 1, Math.floor(x * n));
    return step / (n - 1);
  }

  if (easing.mode === 'spring') {
    const omega = Math.sqrt(easing.stiffness) * 0.85;
    const zeta = clamp(easing.damping / (2 * Math.sqrt(easing.stiffness)), 0.12, 0.95);
    const env = Math.exp(-zeta * omega * x * 1.15);
    return 1 - env * Math.cos(omega * x * 1.1);
  }

  // Cubic Bezier solve for parameter t where B_x(t) = x
  const { p1x, p1y, p2x, p2y } = easing;
  let t = x;
  for (let i = 0; i < 6; i++) {
    const err = cubicBezierAxis(t, p1x, p2x) - x;
    if (Math.abs(err) < 1e-4) break;
    const d = cubicBezierDerivative(t, p1x, p2x);
    if (Math.abs(d) < 1e-5) break;
    t = clamp(t - err / d, 0, 1);
  }
  if (Math.abs(cubicBezierAxis(t, p1x, p2x) - x) > 1e-3) {
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 12; i++) {
      const bx = cubicBezierAxis(t, p1x, p2x);
      if (bx < x) lo = t;
      else hi = t;
      t = (lo + hi) * 0.5;
    }
  }
  return cubicBezierAxis(t, p1y, p2y);
}

function parseHexToRgba(hex: string): [number, number, number, number] {
  const clean = (hex || '#FFFFFF').trim().replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return [r, g, b, 255];
  }
  if (clean.length === 6 || clean.length === 8) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) : 255;
    if ([r, g, b, a].some((n) => Number.isNaN(n))) return [255, 255, 255, 255];
    return [r, g, b, a];
  }
  return [255, 255, 255, 255];
}

function toHexByte(n: number): string {
  return clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
}

export function interpolateColorHex(hexA: string, hexB: string, tInput: number): string {
  const t = clamp(tInput, 0, 1);
  const [r1, g1, b1, a1] = parseHexToRgba(hexA);
  const [r2, g2, b2, a2] = parseHexToRgba(hexB);
  const r = r1 + (r2 - r1) * t;
  const g = g1 + (g2 - g1) * t;
  const b = b1 + (b2 - b1) * t;
  const a = a1 + (a2 - a1) * t;
  if (Math.round(a) < 255) {
    return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}${toHexByte(a)}`.toUpperCase();
  }
  return `#${toHexByte(r)}${toHexByte(g)}${toHexByte(b)}`.toUpperCase();
}

// ============================================================================
// TRACK ACCESSORS & MIGRATION
// ============================================================================

export function getDefaultStaticValue(layer: Layer, propPath: string): AnimatableValue {
  const p = layer.properties;
  const c = { ...DEFAULT_CAM_OPTS, ...(layer.cameraOptions ?? {}) };
  switch (propPath) {
    case PROP_PATHS.x: return p.x;
    case PROP_PATHS.y: return p.y;
    case PROP_PATHS.scale: return p.scale;
    case PROP_PATHS.rotation: return p.rotation;
    case PROP_PATHS.opacity: return p.opacity;
    case PROP_PATHS.volume: return layer.volume ?? 100;
    case PROP_PATHS.exposure: return p.exposure;
    case PROP_PATHS.contrast: return p.contrast;
    case PROP_PATHS.saturation: return p.saturation;
    case PROP_PATHS.borderWidth: return p.borderWidth;
    case PROP_PATHS.borderRadius: return p.borderRadius;
    case PROP_PATHS.borderColor: return p.borderColor;
    case PROP_PATHS.blendMode: return p.blendMode;
    case PROP_PATHS.camZoom: return c.zoomDistance;
    case PROP_PATHS.camAngle: return c.viewAngle;
    case PROP_PATHS.camFocus: return c.focusDistance;
    case PROP_PATHS.camDof: return c.depthOfField;
    case PROP_PATHS.camBlur: return c.blurStrength;
    case PROP_PATHS.camFogNear: return c.fogNear;
    case PROP_PATHS.camFogFar: return c.fogFar;
    case PROP_PATHS.camFogColor: return c.fogColor;
    default: {
      if (propPath.startsWith('effects.')) {
        const [, instanceId, param] = propPath.split('.');
        const fx = layer.effects.find((e) => e.instanceId === instanceId);
        if (param === 'enabled') return fx?.enabled ?? true;
        if (param && param !== 'intensity' && fx?.params && param in fx.params) {
          const raw = fx.params[param];
          if (Array.isArray(raw)) return `${raw[0]},${raw[1]}`;
          return raw;
        }
        return fx?.intensity ?? 0;
      }
      return 0;
    }
  }
}

export function getPropertyTrack(layer: Layer, propPath: string): PropertyTrack<AnimatableValue> {
  const existing = layer.propertyTracks?.[propPath];
  if (existing) return existing;
  return {
    value: getDefaultStaticValue(layer, propPath),
    keyframes: [],
  };
}

function legacyKeyToPath(key: Keyframe['property']): string {
  switch (key) {
    case 'x': return PROP_PATHS.x;
    case 'y': return PROP_PATHS.y;
    case 'scale': return PROP_PATHS.scale;
    case 'rotation': return PROP_PATHS.rotation;
    case 'opacity': return PROP_PATHS.opacity;
  }
}

/**
 * Ensures a layer has migrated `propertyTracks` (layer-local timestamps).
 */
export function ensureLayerPropertyTracks(layer: Layer): Layer {
  if (layer.propertyTracks && Object.keys(layer.propertyTracks).length > 0) {
    return layer;
  }
  const tracks: Record<string, PropertyTrack<AnimatableValue>> = {};
  const dur = getLayerDuration(layer);

  for (const kf of layer.keyframes ?? []) {
    const path = legacyKeyToPath(kf.property);
    if (!tracks[path]) {
      tracks[path] = {
        value: getDefaultStaticValue(layer, path),
        keyframes: [],
      };
    }
    const localTime = clamp(Number((kf.timeSec - layer.startSec).toFixed(2)), 0, dur);
    tracks[path].keyframes.push({
      id: kf.id,
      timeSec: localTime,
      value: kf.value,
      easing: { ...kf.easing },
    });
  }

  for (const track of Object.values(tracks)) {
    track.keyframes.sort((a, b) => a.timeSec - b.timeSec);
  }

  return {
    ...layer,
    propertyTracks: tracks,
  };
}

export function syncLegacyKeyframesFromTracks(layer: Layer): Keyframe[] {
  const out: Keyframe[] = [];
  const tracks = layer.propertyTracks ?? {};
  const mapping: [string, Keyframe['property']][] = [
    [PROP_PATHS.x, 'x'],
    [PROP_PATHS.y, 'y'],
    [PROP_PATHS.scale, 'scale'],
    [PROP_PATHS.rotation, 'rotation'],
    [PROP_PATHS.opacity, 'opacity'],
  ];
  for (const [path, prop] of mapping) {
    const tr = tracks[path];
    if (!tr) continue;
    for (const kf of tr.keyframes) {
      out.push({
        id: kf.id,
        timeSec: localToSceneTime(kf.timeSec, layer),
        property: prop,
        value: Number(kf.value) || 0,
        easing: { ...kf.easing },
      });
    }
  }
  out.sort((a, b) => a.timeSec - b.timeSec);
  return out;
}

// ============================================================================
// INTERPOLATION & SEGMENT LOOKUPS
// ============================================================================

export function findKeyframeAt(
  track: PropertyTrack<AnimatableValue>,
  localTime: number,
  epsilon = KF_EPSILON,
): PropertyKeyframe<AnimatableValue> | undefined {
  return track.keyframes.find((k) => Math.abs(k.timeSec - localTime) <= epsilon);
}

export interface ActiveSegment {
  prev: PropertyKeyframe<AnimatableValue>;
  next: PropertyKeyframe<AnimatableValue>;
  prevIndex: number;
  nextIndex: number;
  progress: number;
  /** True when the playhead is strictly within [firstKf, lastKf]. */
  inBounds: boolean;
}

export function getActiveSegment(
  track: PropertyTrack<AnimatableValue>,
  localTime: number,
): ActiveSegment | null {
  const kfs = track.keyframes;
  if (kfs.length < 2) return null;

  if (localTime < kfs[0].timeSec - KF_EPSILON) {
    return {
      prev: kfs[0],
      next: kfs[1],
      prevIndex: 0,
      nextIndex: 1,
      progress: 0,
      inBounds: false,
    };
  }

  const lastIdx = kfs.length - 1;
  if (localTime > kfs[lastIdx].timeSec + KF_EPSILON) {
    return {
      prev: kfs[lastIdx - 1],
      next: kfs[lastIdx],
      prevIndex: lastIdx - 1,
      nextIndex: lastIdx,
      progress: 1,
      inBounds: false,
    };
  }

  for (let i = 0; i < lastIdx; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (localTime >= a.timeSec - KF_EPSILON && localTime <= b.timeSec + KF_EPSILON) {
      // If exactly on a keyframe with a following segment, prefer that outgoing segment
      const span = Math.max(1e-4, b.timeSec - a.timeSec);
      const progress = clamp((localTime - a.timeSec) / span, 0, 1);
      return { prev: a, next: b, prevIndex: i, nextIndex: i + 1, progress, inBounds: true };
    }
  }

  return {
    prev: kfs[lastIdx - 1],
    next: kfs[lastIdx],
    prevIndex: lastIdx - 1,
    nextIndex: lastIdx,
    progress: 1,
    inBounds: true,
  };
}

export function evaluateTrackAtTime(
  track: PropertyTrack<AnimatableValue>,
  localTime: number,
  valueType: PropertyValueType,
): AnimatableValue {
  const kfs = track.keyframes;
  if (!kfs || kfs.length === 0) return track.value;
  if (kfs.length === 1) return kfs[0].value;
  if (localTime <= kfs[0].timeSec) return kfs[0].value;
  const last = kfs[kfs.length - 1];
  if (localTime >= last.timeSec) return last.value;

  for (let i = 0; i < kfs.length - 1; i++) {
    const a = kfs[i];
    const b = kfs[i + 1];
    if (localTime >= a.timeSec && localTime <= b.timeSec) {
      if (isDiscreteValueType(valueType) || a.easing.mode === 'hold') {
        return a.value;
      }
      const span = Math.max(1e-4, b.timeSec - a.timeSec);
      const u = clamp((localTime - a.timeSec) / span, 0, 1);
      const e = evaluateEasingScalar(u, a.easing);
      if (valueType === 'color') {
        return interpolateColorHex(String(a.value), String(b.value), e);
      }
      const vA = Number(a.value);
      const vB = Number(b.value);
      if (Number.isNaN(vA) || Number.isNaN(vB)) return a.value;
      return vA + (vB - vA) * e;
    }
  }

  return last.value;
}

export function evaluateLayerProperty(
  layer: Layer,
  propPath: string,
  sceneTimeSec: number,
): AnimatableValue {
  const track = getPropertyTrack(layer, propPath);
  const localTime = sceneToLocalTime(sceneTimeSec, layer);
  return evaluateTrackAtTime(track, localTime, getPropertyValueType(propPath));
}

export interface EvaluatedLayerSnapshot {
  properties: LayerProperties;
  cameraOptions: CameraOptions;
  effects: EffectItem[];
}

export function getLayerAnimatedSnapshot(
  layer: Layer,
  sceneTimeSec: number,
): EvaluatedLayerSnapshot {
  const localTime = sceneToLocalTime(sceneTimeSec, layer);
  const evalNum = (path: string, fallback: number): number => {
    const tr = layer.propertyTracks?.[path];
    if (!tr || tr.keyframes.length === 0) return fallback;
    return Number(evaluateTrackAtTime(tr, localTime, 'number'));
  };
  const evalStr = (path: string, fallback: string, type: PropertyValueType): string => {
    const tr = layer.propertyTracks?.[path];
    if (!tr || tr.keyframes.length === 0) return fallback;
    return String(evaluateTrackAtTime(tr, localTime, type));
  };
  const evalBool = (path: string, fallback: boolean): boolean => {
    const tr = layer.propertyTracks?.[path];
    if (!tr || tr.keyframes.length === 0) return fallback;
    return Boolean(evaluateTrackAtTime(tr, localTime, 'boolean'));
  };

  const baseP = layer.properties;
  const properties: LayerProperties = {
    x: evalNum(PROP_PATHS.x, baseP.x),
    y: evalNum(PROP_PATHS.y, baseP.y),
    scale: evalNum(PROP_PATHS.scale, baseP.scale),
    rotation: evalNum(PROP_PATHS.rotation, baseP.rotation),
    opacity: clamp(evalNum(PROP_PATHS.opacity, baseP.opacity), 0, 100),
    exposure: evalNum(PROP_PATHS.exposure, baseP.exposure),
    contrast: evalNum(PROP_PATHS.contrast, baseP.contrast),
    saturation: evalNum(PROP_PATHS.saturation, baseP.saturation),
    borderWidth: Math.max(0, evalNum(PROP_PATHS.borderWidth, baseP.borderWidth)),
    borderRadius: Math.max(0, evalNum(PROP_PATHS.borderRadius, baseP.borderRadius)),
    borderColor: evalStr(PROP_PATHS.borderColor, baseP.borderColor, 'color'),
    blendMode: evalStr(PROP_PATHS.blendMode, baseP.blendMode, 'enum') as BlendMode,
  };

  const baseC: CameraOptions = { ...DEFAULT_CAM_OPTS, ...(layer.cameraOptions ?? {}) };
  const cameraOptions: CameraOptions = {
    zoomDistance: evalNum(PROP_PATHS.camZoom, baseC.zoomDistance),
    viewAngle: evalNum(PROP_PATHS.camAngle, baseC.viewAngle),
    focusDistance: evalNum(PROP_PATHS.camFocus, baseC.focusDistance),
    depthOfField: evalBool(PROP_PATHS.camDof, baseC.depthOfField),
    blurStrength: clamp(evalNum(PROP_PATHS.camBlur, baseC.blurStrength), 0, 100),
    fogNear: evalNum(PROP_PATHS.camFogNear, baseC.fogNear),
    fogFar: evalNum(PROP_PATHS.camFogFar, baseC.fogFar),
    fogColor: evalStr(PROP_PATHS.camFogColor, baseC.fogColor, 'color'),
  };

  const effects: EffectItem[] = layer.effects.map((fx) => {
    let evaluatedParams = fx.params ? { ...fx.params } : undefined;
    if (evaluatedParams) {
      for (const [key, val] of Object.entries(evaluatedParams)) {
        const path = effectParamPath(fx.instanceId, key);
        const tr = layer.propertyTracks?.[path];
        if (tr && tr.keyframes.length > 0) {
          const valType = typeof val === 'boolean' ? 'boolean' : typeof val === 'string' && val.startsWith('#') ? 'color' : 'number';
          evaluatedParams[key] = evaluateTrackAtTime(tr, localTime, valType);
        }
      }
    }
    return {
      ...fx,
      intensity: clamp(Math.round(evalNum(effectIntensityPath(fx.instanceId), fx.intensity)), 0, 100),
      enabled: evalBool(effectEnabledPath(fx.instanceId), fx.enabled),
      params: evaluatedParams,
    };
  });

  return { properties, cameraOptions, effects };
}

/**
 * Resolves inherited transform delta from recursive parent layers (AbsentMotion / Alight Motion parenting).
 */
export function resolveParentTransformDelta(
  layer: Layer,
  allLayers: Layer[],
  sceneTimeSec: number,
): { dx: number; dy: number; dRot: number; scaleMul: number } {
  let dx = 0;
  let dy = 0;
  let dRot = 0;
  let scaleMul = 1;
  const visited = new Set<string>([layer.id]);
  let curParentId = layer.parentId;

  while (curParentId && !visited.has(curParentId)) {
    visited.add(curParentId);
    const parent = allLayers.find((l) => l.id === curParentId);
    if (!parent) break;
    const snap = getLayerAnimatedSnapshot(ensureLayerPropertyTracks(parent), sceneTimeSec);
    dx += snap.properties.x;
    dy += snap.properties.y;
    dRot += snap.properties.rotation;
    scaleMul *= snap.properties.scale / 100;
    curParentId = parent.parentId;
  }

  return { dx, dy, dRot, scaleMul };
}

// ============================================================================
// INDICATOR QUERIES
// ============================================================================

export function getLayerAnimatedPropertyTracks(
  layer: Layer,
): Array<{ propPath: string; meta: PropertyMeta; track: PropertyTrack<AnimatableValue> }> {
  const tracks = layer.propertyTracks ?? {};
  const list: Array<{ propPath: string; meta: PropertyMeta; track: PropertyTrack<AnimatableValue> }> = [];
  for (const [propPath, track] of Object.entries(tracks)) {
    if (track && track.keyframes.length > 0) {
      list.push({ propPath, meta: getPropertyMeta(propPath, layer), track });
    }
  }
  return list;
}

export function tabHasKeyframes(layer: Layer | undefined, tab: InspectorTab): boolean {
  if (!layer || !layer.propertyTracks) return false;
  for (const [propPath, track] of Object.entries(layer.propertyTracks)) {
    if (!track || track.keyframes.length === 0) continue;
    const meta = getPropertyMeta(propPath, layer);
    if (meta.tab === tab) return true;
  }
  return false;
}

export function effectHasKeyframes(layer: Layer | undefined, instanceId: string): boolean {
  if (!layer || !layer.propertyTracks) return false;
  const prefix = `effects.${instanceId}.`;
  return Object.entries(layer.propertyTracks).some(
    ([path, track]) => path.startsWith(prefix) && track.keyframes.length > 0,
  );
}

export function getPrevNextKeyframe(
  track: PropertyTrack<AnimatableValue>,
  localTime: number,
): { prev: PropertyKeyframe<AnimatableValue> | null; next: PropertyKeyframe<AnimatableValue> | null } {
  const kfs = track.keyframes;
  let prev: PropertyKeyframe<AnimatableValue> | null = null;
  let next: PropertyKeyframe<AnimatableValue> | null = null;
  for (const k of kfs) {
    if (k.timeSec < localTime - KF_EPSILON) prev = k;
    else if (k.timeSec > localTime + KF_EPSILON && !next) next = k;
  }
  return { prev, next };
}

// ============================================================================
// IMMUTABLE MUTATION HELPERS (STRICT PER-TRACK ISOLATION)
// ============================================================================

function applyStaticMirror(layer: Layer, propPath: string, value: AnimatableValue): Layer {
  switch (propPath) {
    case PROP_PATHS.x: return { ...layer, properties: { ...layer.properties, x: Number(value) } };
    case PROP_PATHS.y: return { ...layer, properties: { ...layer.properties, y: Number(value) } };
    case PROP_PATHS.scale: return { ...layer, properties: { ...layer.properties, scale: Number(value) } };
    case PROP_PATHS.rotation: return { ...layer, properties: { ...layer.properties, rotation: Number(value) } };
    case PROP_PATHS.opacity: return { ...layer, properties: { ...layer.properties, opacity: Number(value) } };
    case PROP_PATHS.volume: return { ...layer, volume: Number(value) };
    case PROP_PATHS.exposure: return { ...layer, properties: { ...layer.properties, exposure: Number(value) } };
    case PROP_PATHS.contrast: return { ...layer, properties: { ...layer.properties, contrast: Number(value) } };
    case PROP_PATHS.saturation: return { ...layer, properties: { ...layer.properties, saturation: Number(value) } };
    case PROP_PATHS.borderWidth: return { ...layer, properties: { ...layer.properties, borderWidth: Number(value) } };
    case PROP_PATHS.borderRadius: return { ...layer, properties: { ...layer.properties, borderRadius: Number(value) } };
    case PROP_PATHS.borderColor: return { ...layer, properties: { ...layer.properties, borderColor: String(value) } };
    case PROP_PATHS.blendMode: return { ...layer, properties: { ...layer.properties, blendMode: String(value) as BlendMode } };
    case PROP_PATHS.camZoom:
      return { ...layer, cameraOptions: { ...DEFAULT_CAM_OPTS, ...(layer.cameraOptions ?? {}), zoomDistance: Number(value) } };
    case PROP_PATHS.camAngle:
      return { ...layer, cameraOptions: { ...DEFAULT_CAM_OPTS, ...(layer.cameraOptions ?? {}), viewAngle: Number(value) } };
    case PROP_PATHS.camFocus:
      return { ...layer, cameraOptions: { ...DEFAULT_CAM_OPTS, ...(layer.cameraOptions ?? {}), focusDistance: Number(value) } };
    case PROP_PATHS.camDof:
      return { ...layer, cameraOptions: { ...DEFAULT_CAM_OPTS, ...(layer.cameraOptions ?? {}), depthOfField: Boolean(value) } };
    case PROP_PATHS.camBlur:
      return { ...layer, cameraOptions: { ...DEFAULT_CAM_OPTS, ...(layer.cameraOptions ?? {}), blurStrength: Number(value) } };
    case PROP_PATHS.camFogNear:
      return { ...layer, cameraOptions: { ...DEFAULT_CAM_OPTS, ...(layer.cameraOptions ?? {}), fogNear: Number(value) } };
    case PROP_PATHS.camFogFar:
      return { ...layer, cameraOptions: { ...DEFAULT_CAM_OPTS, ...(layer.cameraOptions ?? {}), fogFar: Number(value) } };
    case PROP_PATHS.camFogColor:
      return { ...layer, cameraOptions: { ...DEFAULT_CAM_OPTS, ...(layer.cameraOptions ?? {}), fogColor: String(value) } };
    default: {
      if (propPath.startsWith('effects.')) {
        const [, instanceId, param] = propPath.split('.');
        return {
          ...layer,
          effects: layer.effects.map((fx) => {
            if (fx.instanceId !== instanceId) return fx;
            if (param === 'enabled') return { ...fx, enabled: Boolean(value) };
            if (param && param !== 'intensity') {
              return { ...fx, params: { ...(fx.params ?? {}), [param]: value } };
            }
            return { ...fx, intensity: Number(value) };
          }),
        };
      }
      return layer;
    }
  }
}

function normalizeEasingForPath(propPath: string, easing?: EasingSpec): EasingSpec {
  const type = getPropertyValueType(propPath);
  if (isDiscreteValueType(type)) return { ...HOLD_EASING };
  return easing ? { ...easing } : { ...FALLBACK_EASING };
}

/**
 * Updates a parameter following exact AM/AE semantics:
 * - 0 keyframes -> updates ONLY static `value` (no auto-keyframe).
 * - >= 1 keyframes -> updates static `value` AND auto-inserts/updates a KF ONLY on that track.
 */
export function setTrackValueAtTime(
  layer: Layer,
  propPath: string,
  localTimeRaw: number,
  value: AnimatableValue,
  defaultEasing?: EasingSpec,
): Layer {
  const ensured = ensureLayerPropertyTracks(layer);
  const existing = getPropertyTrack(ensured, propPath);
  const dur = getLayerDuration(ensured);
  const localTime = clamp(Number(localTimeRaw.toFixed(2)), 0, dur);

  let nextTrack: PropertyTrack<AnimatableValue>;
  if (existing.keyframes.length === 0) {
    nextTrack = { value, keyframes: [] };
  } else {
    const hit = findKeyframeAt(existing, localTime);
    let nextKfs: PropertyKeyframe<AnimatableValue>[];
    if (hit) {
      nextKfs = existing.keyframes.map((k) => (k.id === hit.id ? { ...k, value } : k));
    } else {
      nextKfs = [
        ...existing.keyframes,
        {
          id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timeSec: localTime,
          value,
          easing: normalizeEasingForPath(propPath, defaultEasing),
        },
      ].sort((a, b) => a.timeSec - b.timeSec);
    }
    nextTrack = { value, keyframes: nextKfs };
  }

  const withTrack: Layer = applyStaticMirror(
    {
      ...ensured,
      propertyTracks: {
        ...(ensured.propertyTracks ?? {}),
        [propPath]: nextTrack,
      },
    },
    propPath,
    value,
  );

  return {
    ...withTrack,
    keyframes: syncLegacyKeyframesFromTracks(withTrack),
  };
}

/**
 * Toggles a keyframe on ONLY `propPath` at `localTime`.
 * If playhead sits on an existing KF, removes it; otherwise inserts one using the current evaluated value.
 */
export function toggleKeyframeAtTime(
  layer: Layer,
  propPath: string,
  localTimeRaw: number,
  defaultEasing?: EasingSpec,
): { layer: Layer; action: 'added' | 'removed'; keyframeId?: string } {
  const ensured = ensureLayerPropertyTracks(layer);
  const existing = getPropertyTrack(ensured, propPath);
  const dur = getLayerDuration(ensured);
  const localTime = clamp(Number(localTimeRaw.toFixed(2)), 0, dur);
  const hit = findKeyframeAt(existing, localTime);

  let nextKfs: PropertyKeyframe<AnimatableValue>[];
  let action: 'added' | 'removed';
  let keyframeId: string | undefined;

  if (hit) {
    nextKfs = existing.keyframes.filter((k) => k.id !== hit.id);
    action = 'removed';
  } else {
    const val = evaluateTrackAtTime(existing, localTime, getPropertyValueType(propPath));
    keyframeId = `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    nextKfs = [
      ...existing.keyframes,
      {
        id: keyframeId,
        timeSec: localTime,
        value: val,
        easing: normalizeEasingForPath(propPath, defaultEasing),
      },
    ].sort((a, b) => a.timeSec - b.timeSec);
    action = 'added';
  }

  const updated: Layer = {
    ...ensured,
    propertyTracks: {
      ...(ensured.propertyTracks ?? {}),
      [propPath]: {
        value: existing.value,
        keyframes: nextKfs,
      },
    },
  };

  return {
    layer: { ...updated, keyframes: syncLegacyKeyframesFromTracks(updated) },
    action,
    keyframeId,
  };
}

export function moveKeyframeInTrack(
  layer: Layer,
  propPath: string,
  kfId: string,
  newLocalTimeRaw: number,
): Layer {
  const ensured = ensureLayerPropertyTracks(layer);
  const existing = ensured.propertyTracks?.[propPath];
  if (!existing) return layer;

  const dur = getLayerDuration(ensured);
  const nextTime = clamp(Number(newLocalTimeRaw.toFixed(2)), 0, dur);

  const nextKfs = existing.keyframes
    .map((k) => (k.id === kfId ? { ...k, timeSec: nextTime } : k))
    .sort((a, b) => a.timeSec - b.timeSec);

  const updated: Layer = {
    ...ensured,
    propertyTracks: {
      ...(ensured.propertyTracks ?? {}),
      [propPath]: {
        ...existing,
        keyframes: nextKfs,
      },
    },
  };

  return { ...updated, keyframes: syncLegacyKeyframesFromTracks(updated) };
}

export function deleteKeyframeInTrack(layer: Layer, propPath: string, kfId: string): Layer {
  const ensured = ensureLayerPropertyTracks(layer);
  const existing = ensured.propertyTracks?.[propPath];
  if (!existing) return layer;

  const nextKfs = existing.keyframes.filter((k) => k.id !== kfId);
  const updated: Layer = {
    ...ensured,
    propertyTracks: {
      ...(ensured.propertyTracks ?? {}),
      [propPath]: {
        ...existing,
        keyframes: nextKfs,
      },
    },
  };

  return { ...updated, keyframes: syncLegacyKeyframesFromTracks(updated) };
}

export function updateKeyframeEasingInTrack(
  layer: Layer,
  propPath: string,
  kfId: string,
  nextEasing: EasingSpec,
): Layer {
  const ensured = ensureLayerPropertyTracks(layer);
  const existing = ensured.propertyTracks?.[propPath];
  if (!existing) return layer;

  const safeEasing = normalizeEasingForPath(propPath, nextEasing);
  const nextKfs = existing.keyframes.map((k) =>
    k.id === kfId ? { ...k, easing: safeEasing } : k,
  );

  const updated: Layer = {
    ...ensured,
    propertyTracks: {
      ...(ensured.propertyTracks ?? {}),
      [propPath]: {
        ...existing,
        keyframes: nextKfs,
      },
    },
  };

  return { ...updated, keyframes: syncLegacyKeyframesFromTracks(updated) };
}

/**
 * Splits a layer's per-property tracks cleanly at `splitSceneTime`.
 */
export function splitPropertyTracks(
  layer: Layer,
  splitSceneTime: number,
): {
  leftTracks: Record<string, PropertyTrack<AnimatableValue>>;
  rightTracks: Record<string, PropertyTrack<AnimatableValue>>;
} {
  const ensured = ensureLayerPropertyTracks(layer);
  const splitLocal = sceneToLocalTime(splitSceneTime, ensured);
  const leftTracks: Record<string, PropertyTrack<AnimatableValue>> = {};
  const rightTracks: Record<string, PropertyTrack<AnimatableValue>> = {};

  for (const [path, track] of Object.entries(ensured.propertyTracks ?? {})) {
    const valAtSplit = evaluateTrackAtTime(track, splitLocal, getPropertyValueType(path));
    leftTracks[path] = {
      value: track.value,
      keyframes: track.keyframes
        .filter((k) => k.timeSec <= splitLocal + 1e-4)
        .map((k) => ({ ...k, easing: { ...k.easing } })),
    };
    rightTracks[path] = {
      value: valAtSplit,
      keyframes: track.keyframes
        .filter((k) => k.timeSec >= splitLocal - 1e-4)
        .map((k) => ({
          ...k,
          id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          timeSec: Number(Math.max(0, k.timeSec - splitLocal).toFixed(2)),
          easing: { ...k.easing },
        })),
    };
  }

  return { leftTracks, rightTracks };
}
