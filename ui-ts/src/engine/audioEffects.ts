import type {
  AudioEffectItem,
  EffectParamSchema,
  EffectParamValue,
  Layer,
} from '../types/project';
import { getPropertyTrack, evaluateTrackAtTime, sceneToLocalTime } from '../utils/keyframes';

export const MAX_AUDIO_UNITS = 16;
export const AUDIO_VOLUME_MIN = 0;
export const AUDIO_VOLUME_MAX = 150;

export interface AudioEffectDef {
  id: string;
  name: string;
  description: string;
  /** Units of the 16-unit budget this effect costs. */
  cost: number;
  params: EffectParamSchema[];
}

const num = (
  key: string,
  label: string,
  defaultValue: number,
  min: number,
  max: number,
  step = 1,
  unit?: string,
  percent = false,
): EffectParamSchema => ({ key, label, type: 'number', defaultValue, min, max, step, unit, percent });

const dB = (key: string, label: string, def: number, min: number, max: number) =>
  num(key, label, def, min, max, 0.5, 'dB');

const hz = (key: string, label: string, def: number, min: number, max: number, step = 1) =>
  num(key, label, def, min, max, step, 'Hz');

const pct = (key: string, label: string, def: number): EffectParamSchema =>
  ({ key, label, type: 'number', defaultValue: def, min: 0, max: 100, step: 1, percent: true });

const slopeParam = (def = 0): EffectParamSchema => ({
  key: 'slope', label: 'Slope', type: 'enum', defaultValue: def, options: ['12 dB/oct', '24 dB/oct'],
});

function delayMs(key: string, label: string, def: number, min: number, max: number): EffectParamSchema {
  return num(key, label, def, min, max, 1, 'ms');
}

export const AUDIO_EFFECTS: AudioEffectDef[] = [
  {
    id: 'equalizer',
    name: 'Equalizer',
    description: 'A low shelf, three middle bands and a high shelf.',
    cost: 1,
    params: [
      hz('lowFreq', 'Low Freq', 120, 20, 1000),
      dB('lowGain', 'Low Gain', 0, -24, 24),
      hz('mid1Freq', 'Mid 1 Freq', 400, 100, 8000),
      dB('mid1Gain', 'Mid 1 Gain', 0, -24, 24),
      num('mid1Q', 'Mid 1 Q', 1, 0.1, 10, 0.01),
      hz('mid2Freq', 'Mid 2 Freq', 1500, 100, 12000),
      dB('mid2Gain', 'Mid 2 Gain', 0, -24, 24),
      num('mid2Q', 'Mid 2 Q', 1, 0.1, 10, 0.01),
      hz('mid3Freq', 'Mid 3 Freq', 5000, 200, 16000),
      dB('mid3Gain', 'Mid 3 Gain', 0, -24, 24),
      num('mid3Q', 'Mid 3 Q', 1, 0.1, 10, 0.01),
      hz('highFreq', 'High Freq', 10000, 1000, 20000),
      dB('highGain', 'High Gain', 0, -24, 24),
    ],
  },
  {
    id: 'lowpass',
    name: 'Low-pass',
    description: 'Cuts frequencies above the cutoff.',
    cost: 1,
    params: [
      hz('cutoff', 'Cutoff', 5000, 20, 20000),
      num('resonance', 'Resonance', 0.71, 0.1, 10, 0.01),
      slopeParam(0),
    ],
  },
  {
    id: 'highpass',
    name: 'High-pass',
    description: 'Cuts frequencies below the cutoff.',
    cost: 1,
    params: [
      hz('cutoff', 'Cutoff', 200, 20, 20000),
      num('resonance', 'Resonance', 0.71, 0.1, 10, 0.01),
      slopeParam(0),
    ],
  },
  {
    id: 'reverb',
    name: 'Reverb',
    description: 'Places the sound in a room or hall. Keeps ringing after the clip ends.',
    cost: 1,
    params: [
      pct('roomSize', 'Room Size', 50),
      pct('damping', 'Damping', 50),
      pct('wet', 'Wet', 30),
      pct('dry', 'Dry', 100),
      pct('width', 'Width', 100),
      delayMs('preDelay', 'Pre-delay', 20, 0, 200),
    ],
  },
  {
    id: 'echo',
    name: 'Echo',
    description: 'Repeats the sound at a set interval. Keeps ringing after the clip ends.',
    cost: 1,
    params: [
      delayMs('time', 'Time', 250, 1, 2000),
      pct('feedback', 'Feedback', 35),
      pct('echoLevel', 'Echo Level', 50),
      { key: 'pingpong', label: 'Ping-pong', type: 'boolean', defaultValue: false },
      hz('lowCut', 'Low Cut', 200, 20, 2000),
    ],
  },
  {
    id: 'compressor',
    name: 'Compressor',
    description: 'Evens out the loudness.',
    cost: 1,
    params: [
      dB('threshold', 'Threshold', -18, -60, 0),
      num('ratio', 'Ratio', 4, 1, 20, 0.1),
      num('attack', 'Attack', 10, 0.1, 100, 0.1, 'ms'),
      num('release', 'Release', 120, 10, 1000, 1, 'ms'),
      dB('knee', 'Knee', 6, 0, 24),
      dB('makeup', 'Makeup', 0, 0, 24),
    ],
  },
  {
    id: 'noisegate',
    name: 'Noise Gate',
    description: 'Silences sound below the threshold.',
    cost: 1,
    params: [
      dB('threshold', 'Threshold', -50, -100, 0),
      num('attack', 'Attack', 1, 0.1, 50, 0.1, 'ms'),
      delayMs('hold', 'Hold', 50, 0, 500),
      num('release', 'Release', 150, 10, 2000, 1, 'ms'),
      dB('range', 'Range', 40, 0, 100),
    ],
  },
  {
    id: 'highpitch',
    name: 'High Pitch',
    description: 'Shifts the pitch up by semitones.',
    cost: 1,
    params: [num('amount', 'Amount', 5, 0, 12, 0.1, 'st')],
  },
  {
    id: 'lowpitch',
    name: 'Low Pitch',
    description: 'Shifts the pitch down by semitones.',
    cost: 1,
    params: [num('amount', 'Amount', 5, 0, 12, 0.1, 'st')],
  },
  {
    id: 'voicefilter',
    name: 'Voice Filter',
    description: 'Changes a voice with pitch, tone, echo and reverb.',
    cost: 7,
    params: [
      num('pitch', 'Pitch', 0, -12, 12, 0.1, 'st'),
      dB('bass', 'Bass', 0, -12, 12),
      dB('treble', 'Treble', 0, -12, 12),
      pct('muffle', 'Muffle', 0),
      pct('thin', 'Thin', 0),
      pct('fullness', 'Fullness', 0),
      pct('echo', 'Echo', 0),
      pct('reverb', 'Reverb', 0),
      { key: 'pingpong', label: 'Ping-pong', type: 'boolean', defaultValue: false },
    ],
  },
];

export function getAudioEffectDef(id: string): AudioEffectDef | undefined {
  return AUDIO_EFFECTS.find((e) => e.id === id);
}

export function buildDefaultAudioParams(def: AudioEffectDef | string): Record<string, EffectParamValue> {
  const d = typeof def === 'string' ? getAudioEffectDef(def) : def;
  const out: Record<string, EffectParamValue> = {};
  if (!d) return out;
  for (const p of d.params) out[p.key] = p.defaultValue;
  return out;
}

export function createAudioEffectItem(typeId: string): AudioEffectItem | null {
  const def = getAudioEffectDef(typeId);
  if (!def) return null;
  return {
    instanceId: `afx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    typeId: def.id,
    name: def.name,
    enabled: true,
    mix: 100,
    params: buildDefaultAudioParams(def),
  };
}

export function audioChainCost(effects: AudioEffectItem[] | undefined): number {
  return (effects ?? []).reduce((sum, fx) => sum + (getAudioEffectDef(fx.typeId)?.cost ?? 1), 0);
}

export function canAddAudioEffect(layer: Layer, typeId: string): boolean {
  const cost = getAudioEffectDef(typeId)?.cost ?? 1;
  return audioChainCost(layer.audioEffects) + cost <= MAX_AUDIO_UNITS;
}

export interface AudioChainPreset {
  name: string;
  effects: Array<{ typeId: string; params?: Record<string, EffectParamValue>; mix?: number }>;
}

function chainEffect(typeId: string, params: Record<string, EffectParamValue> = {}, mix = 100) {
  return { typeId, params, mix };
}

export const AUDIO_PRESETS: AudioChainPreset[] = [
  {
    name: 'Radio',
    effects: [
      chainEffect('highpass', { cutoff: 320, resonance: 0.9, slope: 0 }),
      chainEffect('lowpass', { cutoff: 3600, resonance: 1.1, slope: 0 }),
      chainEffect('compressor', { threshold: -22, ratio: 5, attack: 5, release: 90, knee: 8, makeup: 4 }),
    ],
  },
  {
    name: 'Telephone',
    effects: [
      chainEffect('highpass', { cutoff: 520, resonance: 1.2, slope: 1 }),
      chainEffect('lowpass', { cutoff: 2900, resonance: 1.3, slope: 1 }),
      chainEffect('compressor', { threshold: -20, ratio: 6, attack: 2, release: 70, knee: 6, makeup: 3 }),
    ],
  },
  {
    name: 'Small Room',
    effects: [
      chainEffect('reverb', { roomSize: 25, damping: 62, wet: 22, dry: 100, width: 85, preDelay: 8 }),
    ],
  },
  {
    name: 'Hall',
    effects: [
      chainEffect('reverb', { roomSize: 78, damping: 35, wet: 42, dry: 100, width: 100, preDelay: 28 }),
    ],
  },
  {
    name: 'Stadium',
    effects: [
      chainEffect('reverb', { roomSize: 96, damping: 24, wet: 55, dry: 100, width: 100, preDelay: 45 }),
      chainEffect('echo', { time: 190, feedback: 24, echoLevel: 24, pingpong: true, lowCut: 250 }, 70),
    ],
  },
  {
    name: 'Underwater',
    effects: [
      chainEffect('lowpass', { cutoff: 420, resonance: 1.5, slope: 1 }),
      chainEffect('reverb', { roomSize: 45, damping: 70, wet: 26, dry: 100, width: 70, preDelay: 12 }),
    ],
  },
  {
    name: 'Echo',
    effects: [
      chainEffect('echo', { time: 285, feedback: 48, echoLevel: 55, pingpong: true, lowCut: 250 }),
    ],
  },
  {
    name: 'Bass Boost',
    effects: [
      chainEffect('equalizer', {
        lowFreq: 100, lowGain: 8, mid1Freq: 260, mid1Gain: 2, mid1Q: 0.9,
        mid2Freq: 1500, mid2Gain: 0, mid2Q: 1, mid3Freq: 5000, mid3Gain: 0, mid3Q: 1,
        highFreq: 10000, highGain: 2,
      }),
      chainEffect('compressor', { threshold: -16, ratio: 3, attack: 12, release: 140, knee: 8, makeup: 2 }),
    ],
  },
  {
    name: 'Vocal Clarity',
    effects: [
      chainEffect('equalizer', {
        lowFreq: 120, lowGain: -3, mid1Freq: 350, mid1Gain: -2, mid1Q: 1.2,
        mid2Freq: 1800, mid2Gain: 2, mid2Q: 1, mid3Freq: 3200, mid3Gain: 5, mid3Q: 1.4,
        highFreq: 9000, highGain: 4,
      }),
      chainEffect('compressor', { threshold: -20, ratio: 3.5, attack: 8, release: 120, knee: 8, makeup: 3 }),
    ],
  },
  {
    name: 'Noise Gate',
    effects: [
      chainEffect('noisegate', { threshold: -45, attack: 1, hold: 60, release: 180, range: 45 }),
      chainEffect('compressor', { threshold: -18, ratio: 3, attack: 10, release: 120, knee: 8, makeup: 2 }),
    ],
  },
];

export const AUDIO_PRESET_NAMES = AUDIO_PRESETS.map((p) => p.name);

export function buildAudioPresetChain(name: string): AudioEffectItem[] {
  const preset = AUDIO_PRESETS.find((p) => p.name === name);
  if (!preset) return [];
  const out: AudioEffectItem[] = [];
  for (const step of preset.effects) {
    const item = createAudioEffectItem(step.typeId);
    if (!item) continue;
    item.params = { ...item.params, ...(step.params ?? {}) };
    item.mix = step.mix ?? 100;
    out.push(item);
  }
  return out;
}

export interface VoiceFilterPreset {
  name: string;
  description: string;
  params: Record<string, EffectParamValue>;
}

export const VOICE_FILTERS: VoiceFilterPreset[] = [
  { name: 'Helium', description: 'High squeaky voice', params: { pitch: 7, bass: 0, treble: 4, muffle: 0, thin: 35, fullness: 0, echo: 0, reverb: 0, pingpong: false } },
  { name: 'Deep', description: 'Low, heavy voice', params: { pitch: -5, bass: 6, treble: 0, muffle: 0, thin: 0, fullness: 30, echo: 0, reverb: 0, pingpong: false } },
  { name: 'Bass Boost', description: 'Rich low end', params: { pitch: -1, bass: 8, treble: 0, muffle: 0, thin: 0, fullness: 30, echo: 0, reverb: 0, pingpong: false } },
  { name: 'Full Voice', description: 'Warm and full', params: { pitch: 0, bass: 4, treble: 2, muffle: 0, thin: 0, fullness: 45, echo: 0, reverb: 0, pingpong: false } },
  { name: 'Vocal Clarity', description: 'Clear speech', params: { pitch: 0, bass: 1, treble: 5, muffle: 0, thin: 0, fullness: 10, echo: 0, reverb: 0, pingpong: false } },
  { name: 'Echoey', description: 'Bouncing echo', params: { pitch: 0, bass: 0, treble: 0, muffle: 0, thin: 0, fullness: 0, echo: 55, reverb: 25, pingpong: true } },
  { name: 'Ethereal', description: 'Airy and distant', params: { pitch: 2, bass: -1, treble: 4, muffle: 0, thin: 20, fullness: 0, echo: 25, reverb: 60, pingpong: true } },
  { name: 'Underwater', description: 'Muffled and deep', params: { pitch: 0, bass: 3, treble: -4, muffle: 75, thin: 0, fullness: 0, echo: 0, reverb: 20, pingpong: false } },
  { name: 'Cheap Mic', description: 'Thin and noisy', params: { pitch: 0, bass: -2, treble: 3, muffle: 30, thin: 45, fullness: 0, echo: 12, reverb: 0, pingpong: false } },
  { name: 'Telephone', description: 'Phone call voice', params: { pitch: 0, bass: -4, treble: 2, muffle: 40, thin: 60, fullness: 0, echo: 0, reverb: 0, pingpong: false } },
];

export function applyVoiceFilter(layer: Layer, voiceName: string): Layer {
  const voice = VOICE_FILTERS.find((v) => v.name === voiceName);
  if (!voice) return layer;
  const existing = layer.audioEffects ?? [];
  const voiceFx: AudioEffectItem = {
    instanceId:
      existing.find((fx) => fx.typeId === 'voicefilter')?.instanceId ??
      `afx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    typeId: 'voicefilter',
    name: 'Voice Filter',
    enabled: true,
    mix: 100,
    params: { ...buildDefaultAudioParams('voicefilter'), ...voice.params },
  };
  // Replace any previous Voice Filter in place, or append.
  const idx = existing.findIndex((fx) => fx.typeId === 'voicefilter');
  let next: AudioEffectItem[];
  if (idx >= 0) {
    next = existing.map((fx, i) => (i === idx ? voiceFx : fx));
  } else {
    if (audioChainCost(existing) + 7 > MAX_AUDIO_UNITS) return layer;
    next = [...existing, voiceFx];
  }
  return { ...layer, audioEffects: next, audioPreset: undefined };
}

export function applyAudioPreset(layer: Layer, presetName: string): Layer {
  const chain = buildAudioPresetChain(presetName);
  return { ...layer, audioEffects: chain, audioPreset: presetName };
}

export function getLayerVolume(layer: Layer, sceneTimeSec: number): number {
  const track = getPropertyTrack(layer, 'audio.volume');
  if (track.keyframes.length > 0) {
    const v = Number(evaluateTrackAtTime(track, sceneToLocalTime(sceneTimeSec, layer), 'number'));
    return Math.max(AUDIO_VOLUME_MIN, Math.min(AUDIO_VOLUME_MAX, Number.isFinite(v) ? v : 100));
  }
  const raw = layer.volume ?? 100;
  return Math.max(AUDIO_VOLUME_MIN, Math.min(AUDIO_VOLUME_MAX, raw));
}

export function hasAudio(layer: Layer): boolean {
  return layer.kind === 'audio' || layer.kind === 'video';
}

/** Estimated master output levels while playing, used by the level meter. */
export function estimateMasterLevels(
  layers: Layer[],
  sceneTimeSec: number,
  playing: boolean,
): { leftNorm: number; rightNorm: number; leftDb: number; rightDb: number } {
  let left = 0;
  let right = 0;
  for (const layer of layers) {
    if (!hasAudio(layer) || !layer.visible || layer.muted) continue;
    if (sceneTimeSec < layer.startSec - 0.001 || sceneTimeSec > layer.endSec + 0.001) continue;
    const vol = getLayerVolume(layer, sceneTimeSec) / 100;
    if (vol <= 0) continue;
    const t = sceneTimeSec + layer.startSec * 0.37;
    const env = 0.45 + 0.35 * Math.abs(Math.sin(t * 5.3 + layer.name.length)) + 0.2 * Math.abs(Math.sin(t * 11.7 + 1.3));
    const panL = 0.7 + 0.3 * Math.abs(Math.sin(t * 2.1));
    const panR = 0.7 + 0.3 * Math.abs(Math.cos(t * 2.7));
    left += vol * env * panL;
    right += vol * env * panR;
  }
  if (!playing) {
    const floor = 0.02;
    left = Math.min(left, floor);
    right = Math.min(right, floor);
  }
  const clampNorm = (v: number) => Math.max(0, Math.min(1.5, v / 2.2));
  const toDb = (v: number) => (v <= 0.001 ? -60 : 20 * Math.log10(v));
  const leftNorm = clampNorm(left);
  const rightNorm = clampNorm(right);
  return {
    leftNorm,
    rightNorm,
    leftDb: Math.max(-60, toDb(left)),
    rightDb: Math.max(-60, toDb(right)),
  };
}

// ============================================================================
// MARK BEATS
// ============================================================================

export interface BeatMarkResult {
  beats: number[];
  message: string;
  tone: 'success' | 'info' | 'warning';
}

async function detectBeatsFromAudioUrl(url: string): Promise<number[] | null> {
  try {
    const AC: typeof AudioContext | undefined =
      window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    const res = await fetch(url);
    const buf = await res.arrayBuffer();
    const ctx = new AC();
    let decoded: AudioBuffer;
    try {
      decoded = await ctx.decodeAudioData(buf.slice(0));
    } catch {
      void ctx.close();
      return null;
    }
    const ch = decoded.getChannelData(0);
    const sr = decoded.sampleRate;
    const win = Math.floor(sr * 0.02);
    const hop = Math.floor(sr * 0.01);
    const env: number[] = [];
    for (let i = 0; i + win < ch.length; i += hop) {
      let e = 0;
      for (let j = 0; j < win; j += 4) e += ch[i + j] * ch[i + j];
      env.push(Math.sqrt(e / (win / 4)));
    }
    void ctx.close();
    if (env.length < 20) return null;
    // Onset peaks above local mean.
    const peaks: number[] = [];
    const look = 20;
    for (let i = 2; i < env.length - 2; i++) {
      const lo = Math.max(0, i - look);
      const hi = Math.min(env.length, i + look);
      let mean = 0;
      for (let k = lo; k < hi; k++) mean += env[k];
      mean /= hi - lo;
      if (env[i] > mean * 1.35 && env[i] > env[i - 1] && env[i] >= env[i + 1]) {
        const t = (i * hop) / sr;
        if (peaks.length === 0 || t - peaks[peaks.length - 1] > 0.18) peaks.push(t);
      }
    }
    if (peaks.length >= 4) return peaks;
    return null;
  } catch {
    return null;
  }
}

/**
 * Marks beats for the chosen audio/video layer. Tries the real clip sound when
 * an audio URL exists, otherwise follows the scene BPM grid inside the clip.
 */
export async function markBeatsForLayer(
  layer: Layer,
  sceneBpm: number,
  existingBookmarks: number[],
): Promise<BeatMarkResult> {
  const start = Math.max(0, layer.startSec);
  const end = layer.endSec;
  if (end - start < 0.4) {
    return { beats: [], message: 'Beats could not be found', tone: 'warning' };
  }
  let relative: number[] | null = null;
  if (layer.audioUrl && layer.audioUrl.startsWith('data:audio')) {
    relative = await detectBeatsFromAudioUrl(layer.audioUrl);
  }
  if (!relative) {
    const safeBpm = Math.max(60, Math.min(180, sceneBpm || 120));
    const step = 60 / safeBpm;
    relative = [];
    for (let t = start; t <= end - 0.05; t += step) relative.push(Number(t.toFixed(3)));
  }
  const next = new Set<number>(existingBookmarks.map((b) => Number(b.toFixed(2))));
  let added = 0;
  for (const b of relative) {
    const rounded = Number(b.toFixed(2));
    if (rounded < 0) continue;
    if (existingBookmarks.some((bm) => Math.abs(bm - rounded) <= 0.03)) continue;
    if (next.has(rounded)) continue;
    next.add(rounded);
    added++;
  }
  if (added === 0) {
    return { beats: existingBookmarks, message: 'No new beats found', tone: 'info' };
  }
  const sorted = Array.from(next).sort((a, b) => a - b);
  return { beats: sorted, message: `${added} beat${added === 1 ? '' : 's'} marked`, tone: 'success' };
}
