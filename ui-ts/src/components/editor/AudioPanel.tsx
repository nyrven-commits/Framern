import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AudioLines,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Circle,
  Mic,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  AudioEffectItem,
  EffectParamSchema,
  EffectParamValue,
  Layer,
} from '../../types/project';
import {
  AUDIO_EFFECTS,
  AUDIO_PRESET_NAMES,
  AUDIO_VOLUME_MAX,
  AUDIO_VOLUME_MIN,
  MAX_AUDIO_UNITS,
  VOICE_FILTERS,
  applyAudioPreset,
  applyVoiceFilter,
  audioChainCost,
  canAddAudioEffect,
  createAudioEffectItem,
  getAudioEffectDef,
  type AudioEffectDef,
} from '../../engine/audioEffects';
import { PROP_PATHS } from '../../utils/keyframes';
import { InspectorParamRow } from './InspectorParamRow';
import {
  SAMPLE_MUSIC,
  blobToDataUrl,
  estimateTtsDuration,
  probeAudioDuration,
  synthesizeSampleMusic,
  type SampleMusicId,
} from '../../utils/audioPreview';

export interface AudioLevels {
  leftNorm: number;
  rightNorm: number;
  leftDb: number;
  rightDb: number;
}

// ============================================================================
// LEVEL METER
// ============================================================================

export function MasterLevelMeter({ levels, compact = false }: { levels: AudioLevels; compact?: boolean }) {
  const bars: Array<{ key: 'left' | 'right'; label: string; norm: number; db: number }> = [
    { key: 'left', label: 'L', norm: levels.leftNorm, db: levels.leftDb },
    { key: 'right', label: 'R', norm: levels.rightNorm, db: levels.rightDb },
  ];
  return (
    <div className={`flex items-center gap-2 ${compact ? '' : 'w-full'}`}>
      {bars.map((b) => {
        const pct = Math.max(0, Math.min(100, b.norm * 100));
        const hot = b.norm > 0.82;
        return (
          <div key={b.key} className="flex items-center gap-1 flex-1 min-w-0">
            <span className="text-[9px] font-mono text-on-surface-subtle w-2">{b.label}</span>
            <div className="relative h-2 flex-1 rounded-sm bg-canvas overflow-hidden border border-border-hairline">
              <div
                className="absolute inset-y-0 left-0 rounded-sm transition-[width] duration-75"
                style={{
                  width: `${pct}%`,
                  background: hot
                    ? 'linear-gradient(90deg, #2ED3B7 0%, #FFD23F 62%, #FF5C7A 100%)'
                    : 'linear-gradient(90deg, #2ED3B7 0%, #7AE582 70%, #FFD23F 100%)',
                }}
              />
              <div className="absolute inset-y-0 left-[82%] w-px bg-white/20" />
            </div>
            {!compact && (
              <span className="text-[9px] font-mono text-on-surface-subtle tabular-nums w-9 text-right">
                {b.db <= -59 ? '-∞' : b.db.toFixed(0)} dB
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ============================================================================
// AUDIO INSPECTOR TAB
// ============================================================================

interface AudioPanelProps {
  layer: Layer;
  sceneTimeSec: number;
  localTime: number;
  volumeValue: number;
  activePropPath: string | null;
  locked: boolean;
  levels: AudioLevels;
  playing: boolean;
  onSelectProp: (propPath: string) => void;
  onTogglePropKeyframe: (propPath: string) => void;
  onJumpLocalTime: (localTime: number) => void;
  onSetVolume: (value: number, editKey?: string) => void;
  onMutate: (updater: (layer: Layer) => Layer, editKey?: string) => void;
  onMarkBeats: () => void;
  onOpenCaptions: () => void;
  onOpenReduceNoise: () => void;
  onToast: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

function formatRecTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const cs = Math.floor((sec * 10) % 10);
  return `${m}:${String(s).padStart(2, '0')}.${cs}`;
}

function formatParamValue(schema: EffectParamSchema, value: EffectParamValue): string {
  if (typeof value === 'number') {
    if (schema.percent) return `${Math.round(value)}%`;
    const num = Math.abs(value) >= 10 || (schema.step ?? 1) >= 1 ? Math.round(value * 10) / 10 : Number(value.toFixed(2));
    return `${num}${schema.unit ? ` ${schema.unit}` : ''}`;
  }
  if (schema.type === 'enum' && typeof value === 'number') return schema.options?.[value] ?? String(value);
  return String(value);
}

export function AudioInspectorPanel({
  layer,
  localTime,
  volumeValue,
  activePropPath,
  locked,
  levels,
  onSelectProp,
  onTogglePropKeyframe,
  onJumpLocalTime,
  onSetVolume,
  onMutate,
  onMarkBeats,
  onOpenCaptions,
  onOpenReduceNoise,
  onToast,
}: AudioPanelProps) {
  const effects = layer.audioEffects ?? [];
  const cost = audioChainCost(effects);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(effects[0]?.instanceId ?? null);
  const volumeTrack = useMemo(() => {
    const tr = layer.propertyTracks?.[PROP_PATHS.volume];
    return tr ?? { value: layer.volume ?? 100, keyframes: [] };
  }, [layer.propertyTracks, layer.volume]);

  const addEffect = (typeId: string) => {
    if (!canAddAudioEffect(layer, typeId)) {
      onToast(`Audio effect limit reached (${MAX_AUDIO_UNITS} units)`, 'warning');
      return;
    }
    const item = createAudioEffectItem(typeId);
    if (!item) return;
    onMutate(
      (l) => ({ ...l, audioEffects: [...(l.audioEffects ?? []), item], audioPreset: undefined }),
      `audio-add-${item.instanceId}`,
    );
    setExpandedId(item.instanceId);
    setPickerOpen(false);
    onToast(`Added ${item.name}`, 'success');
  };

  const updateEffect = (instanceId: string, updater: (fx: AudioEffectItem) => AudioEffectItem, key: string) => {
    onMutate(
      (l) => ({
        ...l,
        audioPreset: undefined,
        audioEffects: (l.audioEffects ?? []).map((fx) => (fx.instanceId === instanceId ? updater(fx) : fx)),
      }),
      key,
    );
  };

  const moveEffect = (instanceId: string, dir: -1 | 1) => {
    onMutate((l) => {
      const list = [...(l.audioEffects ?? [])];
      const idx = list.findIndex((fx) => fx.instanceId === instanceId);
      const next = idx + dir;
      if (idx < 0 || next < 0 || next >= list.length) return l;
      [list[idx], list[next]] = [list[next], list[idx]];
      return { ...l, audioEffects: list, audioPreset: undefined };
    }, `audio-move-${instanceId}`);
  };

  const removeEffect = (instanceId: string) => {
    onMutate(
      (l) => ({ ...l, audioEffects: (l.audioEffects ?? []).filter((fx) => fx.instanceId !== instanceId), audioPreset: undefined }),
      `audio-del-${instanceId}`,
    );
  };

  return (
    <div className="space-y-2.5">
      {/* Master level meter */}
      <div className="p-2 rounded-lg bg-surface-card border border-border-hairline space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase text-on-surface-subtle flex items-center gap-1">
            <Activity className="w-3 h-3 text-accent" />
            Master Level
          </span>
          <span className="text-[9px] font-mono text-on-surface-subtle">peaks −6 dBFS</span>
        </div>
        <MasterLevelMeter levels={levels} />
      </div>

      {/* Volume */}
      <InspectorParamRow
        label="Volume"
        propPath={PROP_PATHS.volume}
        track={volumeTrack}
        localTime={localTime}
        active={activePropPath === PROP_PATHS.volume}
        locked={locked}
        valueLabel={`${Math.round(volumeValue)}%`}
        onSelect={() => onSelectProp(PROP_PATHS.volume)}
        onToggleKeyframe={() => onTogglePropKeyframe(PROP_PATHS.volume)}
        onJumpToLocalTime={onJumpLocalTime}
      >
        <div className="flex items-center gap-2">
          <Volume2 className="w-3.5 h-3.5 text-on-surface-subtle shrink-0" />
          <input
            type="range"
            min={AUDIO_VOLUME_MIN}
            max={AUDIO_VOLUME_MAX}
            step={1}
            value={Math.round(volumeValue)}
            disabled={locked}
            onChange={(e) => {
              onSelectProp(PROP_PATHS.volume);
              onSetVolume(Number(e.target.value), `audio-vol-${layer.id}`);
            }}
            className="flex-1 framern-range"
          />
          <button
            type="button"
            disabled={locked}
            onClick={() => onSetVolume(100, `audio-vol-reset-${layer.id}`)}
            title="Reset volume to 100%"
            className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-border-strong text-on-surface-muted hover:text-on-surface cursor-pointer disabled:opacity-40"
          >
            100
          </button>
        </div>
      </InspectorParamRow>

      {/* Audio Effects header */}
      <div className="flex items-center justify-between pt-1">
        <span className="text-[10px] font-mono uppercase text-on-surface-subtle">Audio Effects</span>
        <span className="text-[9px] font-mono text-on-surface-subtle tabular-nums">
          {cost} / {MAX_AUDIO_UNITS} units
        </span>
      </div>
      <button
        type="button"
        onClick={() => setPickerOpen((v) => !v)}
        className="w-full h-8 rounded-md bg-accent text-accent-ink text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
      >
        <Plus className="w-3.5 h-3.5" />
        Audio Effects
      </button>

      {pickerOpen && (
        <div className="p-2 rounded-lg bg-canvas border border-border-strong space-y-1.5">
          <div className="text-[10px] text-on-surface-subtle">Add an effect to the chain ({MAX_AUDIO_UNITS - cost} units left)</div>
          <div className="grid grid-cols-2 gap-1">
            {AUDIO_EFFECTS.map((def: AudioEffectDef) => {
              const allowed = canAddAudioEffect(layer, def.id);
              return (
                <button
                  key={def.id}
                  type="button"
                  disabled={!allowed}
                  onClick={() => addEffect(def.id)}
                  title={def.description}
                  className="px-2 py-1.5 rounded-md bg-surface-card border border-border-hairline text-left text-[11px] text-on-surface hover:border-accent disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate font-medium">{def.name}</span>
                    <span className="text-[9px] font-mono text-on-surface-subtle">{def.cost}u</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Chain presets */}
      <div>
        <div className="text-[10px] font-mono uppercase text-on-surface-subtle mb-1">Presets</div>
        <div className="flex flex-wrap gap-1">
          {AUDIO_PRESET_NAMES.map((name) => {
            const active = layer.audioPreset === name;
            return (
              <button
                key={name}
                type="button"
                onClick={() => {
                  onMutate((l) => applyAudioPreset(l, name), `audio-preset-${name}`);
                  onToast(`Applied "${name}" audio preset`, 'success');
                }}
                className={`px-2 py-0.5 rounded-full text-[10px] border cursor-pointer transition-colors ${
                  active
                    ? 'bg-accent/15 border-accent text-accent font-semibold'
                    : 'bg-surface-card border-border-hairline text-on-surface-muted hover:text-on-surface hover:border-border-strong'
                }`}
              >
                {name}
              </button>
            );
          })}
        </div>
      </div>

      {/* Effects chain */}
      {effects.length === 0 ? (
        <div className="p-3 rounded-lg border border-dashed border-border-strong text-center text-[11px] text-on-surface-subtle">
          No audio effects yet. Add effects or pick a preset above.
        </div>
      ) : (
        <div className="space-y-1.5">
          {effects.map((fx, idx) => {
            const def = getAudioEffectDef(fx.typeId);
            const expanded = expandedId === fx.instanceId;
            return (
              <div key={fx.instanceId} className="rounded-lg bg-surface-card border border-border-hairline overflow-hidden">
                <div className="flex items-center gap-1 px-1.5 py-1.5">
                  <button
                    type="button"
                    onClick={() => updateEffect(fx.instanceId, (f) => ({ ...f, enabled: !f.enabled }), `audio-en-${fx.instanceId}`)}
                    title={fx.enabled ? 'Bypass effect' : 'Enable effect'}
                    className={`w-4 h-4 rounded border flex items-center justify-center text-[9px] cursor-pointer ${
                      fx.enabled ? 'bg-accent border-accent text-accent-ink' : 'border-border-strong text-transparent'
                    }`}
                  >
                    ✓
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedId(expanded ? null : fx.instanceId)}
                    className="flex-1 min-w-0 text-left flex items-center gap-1 cursor-pointer"
                  >
                    <span className={`text-[11px] truncate ${fx.enabled ? 'text-on-surface font-medium' : 'text-on-surface-subtle line-through'}`}>
                      {fx.name}
                    </span>
                    <span className="text-[9px] font-mono text-on-surface-subtle">{def?.cost ?? 1}u</span>
                    <ChevronDown className={`w-3 h-3 text-on-surface-subtle transition-transform ${expanded ? 'rotate-180' : ''}`} />
                  </button>
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveEffect(fx.instanceId, -1)}
                    className="w-5 h-5 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface disabled:opacity-25 cursor-pointer"
                    title="Move earlier"
                  >
                    <ChevronLeft className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === effects.length - 1}
                    onClick={() => moveEffect(fx.instanceId, 1)}
                    className="w-5 h-5 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface disabled:opacity-25 cursor-pointer"
                    title="Move later"
                  >
                    <ChevronRight className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeEffect(fx.instanceId)}
                    className="w-5 h-5 rounded flex items-center justify-center text-on-surface-subtle hover:text-error cursor-pointer"
                    title="Remove effect"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                {expanded && (
                  <div className="px-2 pb-2 pt-1 border-t border-border-hairline space-y-1.5">
                    <div className="text-[10px] text-on-surface-subtle">{def?.description}</div>
                    <label className="block">
                      <div className="flex items-center justify-between text-[10px] text-on-surface-muted">
                        <span>Mix</span>
                        <span className="font-mono tabular-nums">{Math.round(fx.mix)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={fx.mix}
                        onChange={(e) =>
                          updateEffect(fx.instanceId, (f) => ({ ...f, mix: Number(e.target.value) }), `audio-mix-${fx.instanceId}`)
                        }
                        className="w-full framern-range"
                      />
                    </label>
                    {(def?.params ?? []).map((schema) => {
                      const value = fx.params[schema.key] ?? schema.defaultValue;
                      if (schema.type === 'boolean') {
                        return (
                          <label key={schema.key} className="flex items-center justify-between text-[10px] text-on-surface-muted py-0.5 cursor-pointer">
                            <span>{schema.label}</span>
                            <input
                              type="checkbox"
                              checked={Boolean(value)}
                              onChange={(e) =>
                                updateEffect(
                                  fx.instanceId,
                                  (f) => ({ ...f, params: { ...f.params, [schema.key]: e.target.checked } }),
                                  `audio-p-${fx.instanceId}-${schema.key}`,
                                )
                              }
                              className="accent-[var(--accent)] cursor-pointer"
                            />
                          </label>
                        );
                      }
                      if (schema.type === 'enum') {
                        return (
                          <label key={schema.key} className="block text-[10px] text-on-surface-muted">
                            <span>{schema.label}</span>
                            <select
                              value={Number(value)}
                              onChange={(e) =>
                                updateEffect(
                                  fx.instanceId,
                                  (f) => ({ ...f, params: { ...f.params, [schema.key]: Number(e.target.value) } }),
                                  `audio-p-${fx.instanceId}-${schema.key}`,
                                )
                              }
                              className="mt-0.5 w-full h-6 px-1.5 rounded bg-canvas border border-border-strong text-[10px] text-on-surface focus:outline-none focus:border-accent"
                            >
                              {(schema.options ?? []).map((opt, i) => (
                                <option key={opt} value={i}>
                                  {opt}
                                </option>
                              ))}
                            </select>
                          </label>
                        );
                      }
                      return (
                        <label key={schema.key} className="block">
                          <div className="flex items-center justify-between text-[10px] text-on-surface-muted">
                            <span>{schema.label}</span>
                            <span className="font-mono tabular-nums text-on-surface">{formatParamValue(schema, value)}</span>
                          </div>
                          <input
                            type="range"
                            min={schema.min ?? 0}
                            max={schema.max ?? 100}
                            step={schema.step ?? 1}
                            value={Number(value)}
                            onChange={(e) =>
                              updateEffect(
                                fx.instanceId,
                                (f) => ({ ...f, params: { ...f.params, [schema.key]: Number(e.target.value) } }),
                                `audio-p-${fx.instanceId}-${schema.key}`,
                              )
                            }
                            className="w-full framern-range"
                          />
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Voice filters */}
      <div>
        <div className="text-[10px] font-mono uppercase text-on-surface-subtle mb-1">Voice Filters</div>
        <div className="grid grid-cols-2 gap-1">
          {VOICE_FILTERS.map((v) => {
            const voiceFx = effects.find((fx) => fx.typeId === 'voicefilter');
            const active =
              Boolean(voiceFx) &&
              Math.abs(Number(voiceFx?.params?.pitch ?? 0) - Number(v.params.pitch ?? 0)) < 0.05 &&
              Math.abs(Number(voiceFx?.params?.echo ?? 0) - Number(v.params.echo ?? 0)) < 0.5 &&
              Math.abs(Number(voiceFx?.params?.muffle ?? 0) - Number(v.params.muffle ?? 0)) < 0.5 &&
              Math.abs(Number(voiceFx?.params?.fullness ?? 0) - Number(v.params.fullness ?? 0)) < 0.5 &&
              Math.abs(Number(voiceFx?.params?.thin ?? 0) - Number(v.params.thin ?? 0)) < 0.5 &&
              Math.abs(Number(voiceFx?.params?.bass ?? 0) - Number(v.params.bass ?? 0)) < 0.5 &&
              Math.abs(Number(voiceFx?.params?.treble ?? 0) - Number(v.params.treble ?? 0)) < 0.5 &&
              Math.abs(Number(voiceFx?.params?.reverb ?? 0) - Number(v.params.reverb ?? 0)) < 0.5;
            return (
              <button
                key={v.name}
                type="button"
                title={v.description}
                onClick={() => {
                  const next = applyVoiceFilter(layer, v.name);
                  if (next === layer) {
                    onToast(`Audio effect limit reached (${MAX_AUDIO_UNITS} units)`, 'warning');
                    return;
                  }
                  onMutate(() => next, `audio-voice-${v.name}`);
                  onToast(`Voice filter: ${v.name}`, 'success');
                }}
                className={`px-2 py-1 rounded-md border text-[10px] text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-accent/15 border-accent text-accent font-semibold'
                    : 'bg-surface-card border-border-hairline text-on-surface-muted hover:text-on-surface hover:border-border-strong'
                }`}
              >
                <span className="block truncate">{v.name}</span>
                <span className="block text-[9px] text-on-surface-subtle truncate">{v.description}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Beat marking & AI */}
      <div className="space-y-1.5 pt-1">
        <button
          type="button"
          onClick={onMarkBeats}
          className="w-full h-8 rounded-md border border-border-strong bg-surface-card text-[11px] text-on-surface hover:bg-surface-elevated flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <AudioLines className="w-3.5 h-3.5 text-accent" />
          Mark Beats
        </button>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onOpenReduceNoise}
            className="h-8 rounded-md border border-border-strong bg-surface-card text-[11px] text-on-surface hover:bg-surface-elevated flex items-center justify-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
            Reduce Noise
          </button>
          <button
            type="button"
            onClick={onOpenCaptions}
            className="h-8 rounded-md border border-border-strong bg-surface-card text-[11px] text-on-surface hover:bg-surface-elevated flex items-center justify-center gap-1 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-accent" />
            Auto Captions
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// ADD > AUDIO TAB (sample music, upload, record, text to speech)
// ============================================================================

export interface NewAudioLayerPayload {
  name: string;
  audioUrl?: string;
  audioName?: string;
  audioDurationSec?: number;
  ttsText?: string;
}

interface AddAudioTabProps {
  onAddAudio: (payload: NewAudioLayerPayload) => void;
  onToast: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

type AddAudioMode = 'music' | 'record' | 'tts';

export function AddAudioTab({ onAddAudio, onToast }: AddAudioTabProps) {
  const [mode, setMode] = useState<AddAudioMode>('music');
  const [generating, setGenerating] = useState<string | null>(null);

  // ---- Recording ----
  const [recState, setRecState] = useState<'idle' | 'recording' | 'review'>('idle');
  const [recSeconds, setRecSeconds] = useState(0);
  const [recUrl, setRecUrl] = useState<string | null>(null);
  const [recName, setRecName] = useState('Voice Recording');
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recStartRef = useRef(0);

  // ---- TTS ----
  const [ttsText, setTtsText] = useState('');
  const [ttsVoice, setTtsVoice] = useState('');
  const [ttsSpeed, setTtsSpeed] = useState(1);
  const [ttsPitch, setTtsPitch] = useState(1);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const load = () => {
      const list = window.speechSynthesis.getVoices();
      if (list.length > 0) {
        setVoices(list);
        setTtsVoice((v) => v || list[0].name);
      }
    };
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', load);
  }, []);

  const stopRecordingStream = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => () => stopRecordingStream(), [stopRecordingStream]);

  const startRecording = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      onToast('Microphone is not available in this browser', 'warning');
      return;
    }
    if (typeof MediaRecorder === 'undefined') {
      onToast('Recording is not supported in this browser', 'warning');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const rec = new MediaRecorder(stream);
      recorderRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        stopRecordingStream();
        try {
          const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
          const dataUrl = await blobToDataUrl(blob);
          setRecUrl(dataUrl);
          setRecState('review');
        } catch {
          onToast('Could not save the recording', 'error');
          setRecState('idle');
        }
      };
      recStartRef.current = performance.now();
      rec.start(250);
      setRecSeconds(0);
      setRecState('recording');
      timerRef.current = window.setInterval(() => {
        setRecSeconds((performance.now() - recStartRef.current) / 1000);
      }, 100);
    } catch {
      onToast('Microphone permission was denied', 'warning');
    }
  };

  const stopRecording = () => {
    try {
      recorderRef.current?.stop();
    } catch {
      stopRecordingStream();
      setRecState('idle');
    }
  };

  const useRecording = async () => {
    if (!recUrl) return;
    const dur = await probeAudioDuration(recUrl, Math.max(1, recSeconds));
    onAddAudio({
      name: recName.trim() || 'Voice Recording',
      audioUrl: recUrl,
      audioName: `${recName.trim() || 'Voice Recording'}.webm`,
      audioDurationSec: dur,
    });
    setRecState('idle');
    setRecUrl(null);
    setRecSeconds(0);
  };

  const previewTts = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast('Text to speech is not supported in this browser', 'warning');
      return;
    }
    const text = ttsText.trim();
    if (!text) {
      onToast('Type some words to speak first', 'warning');
      return;
    }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const voice = voices.find((v) => v.name === ttsVoice);
    if (voice) u.voice = voice;
    u.rate = ttsSpeed;
    u.pitch = ttsPitch;
    window.speechSynthesis.speak(u);
  };

  const addTts = () => {
    const text = ttsText.trim();
    if (!text) {
      onToast('Type some words for the voice track', 'warning');
      return;
    }
    const dur = estimateTtsDuration(text, ttsSpeed);
    const short = text.length > 26 ? `${text.slice(0, 26)}…` : text;
    onAddAudio({
      name: `TTS · ${short}`,
      audioName: `speech-${Date.now()}.wav`,
      audioDurationSec: dur,
      ttsText: text,
    });
    onToast('Added text-to-speech track', 'success');
  };

  const makeSample = async (id: SampleMusicId) => {
    const meta = SAMPLE_MUSIC.find((m) => m.id === id)!;
    setGenerating(id);
    try {
      const result = synthesizeSampleMusic(id);
      onAddAudio({
        name: meta.name,
        audioUrl: result.dataUrl,
        audioName: `${meta.name}.wav`,
        audioDurationSec: result.seconds,
      });
    } finally {
      setGenerating(null);
    }
  };

  return (
    <div className="col-span-2 space-y-2">
      <div className="flex items-center gap-1 rounded-lg bg-canvas border border-border-hairline p-0.5">
        {(
          [
            ['music', 'Music'],
            ['record', 'Record'],
            ['tts', 'Text to Speech'],
          ] as [AddAudioMode, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            className={`flex-1 px-2 py-1 rounded-md text-[11px] cursor-pointer ${
              mode === id ? 'bg-accent text-accent-ink font-semibold' : 'text-on-surface-muted hover:text-on-surface'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'music' && (
        <div className="space-y-1.5">
          <label className="flex items-center justify-center gap-2 p-2 rounded-md bg-sidebar border border-dashed border-border-strong hover:border-accent text-[11px] text-on-surface-muted hover:text-on-surface cursor-pointer">
            <Upload className="w-3.5 h-3.5 text-accent" />
            Upload Audio File…
            <input
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                if (file.size > 40 * 1024 * 1024) {
                  onToast('Audio file is too large (max 40 MB)', 'warning');
                  return;
                }
                try {
                  const dataUrl = await blobToDataUrl(file);
                  const dur = await probeAudioDuration(dataUrl, 4);
                  onAddAudio({
                    name: file.name.replace(/\.[^.]+$/, '') || 'Audio',
                    audioUrl: dataUrl,
                    audioName: file.name,
                    audioDurationSec: dur,
                  });
                } catch {
                  onToast('Could not read that audio file', 'error');
                }
              }}
            />
          </label>
          {SAMPLE_MUSIC.map((m) => (
            <button
              key={m.id}
              type="button"
              disabled={generating !== null}
              onClick={() => void makeSample(m.id)}
              className="w-full p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-left flex items-center gap-2 cursor-pointer disabled:opacity-50"
            >
              <span className="w-7 h-7 rounded-md bg-accent/15 text-accent flex items-center justify-center shrink-0">
                {generating === m.id ? <Circle className="w-3.5 h-3.5 animate-pulse" /> : <Play className="w-3.5 h-3.5" />}
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] font-medium text-on-surface truncate">{m.name}</span>
                <span className="block text-[9px] text-on-surface-subtle truncate">
                  {generating === m.id ? 'Rendering loop…' : `${m.subtitle} · ${m.seconds}s`}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}

      {mode === 'record' && (
        <div className="space-y-2 p-2 rounded-md bg-sidebar border border-border-hairline">
          {recState === 'idle' && (
            <div className="text-center space-y-1.5 py-1">
              <button
                type="button"
                onClick={() => void startRecording()}
                className="w-11 h-11 mx-auto rounded-full bg-error/15 border border-error/50 text-error flex items-center justify-center hover:bg-error/25 cursor-pointer"
                title="Start recording"
              >
                <Mic className="w-5 h-5" />
              </button>
              <div className="text-[10px] text-on-surface-subtle">Uses your microphone. Nothing leaves this device.</div>
            </div>
          )}
          {recState === 'recording' && (
            <div className="space-y-2 text-center">
              <div className="flex items-center justify-center gap-2 text-[12px] font-mono text-error tabular-nums">
                <span className="w-2 h-2 rounded-full bg-error animate-pulse" />
                {formatRecTime(recSeconds)}
              </div>
              <div className="flex items-center justify-center gap-1 h-7">
                {Array.from({ length: 18 }).map((_, i) => (
                  <span
                    key={i}
                    className="w-1 rounded-full bg-error/70"
                    style={{ height: `${6 + Math.abs(Math.sin(recSeconds * 6 + i * 0.7)) * 20}px` }}
                  />
                ))}
              </div>
              <button
                type="button"
                onClick={stopRecording}
                className="h-8 px-4 rounded-md bg-error text-white text-[11px] font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
              >
                <Square className="w-3 h-3" /> Stop
              </button>
            </div>
          )}
          {recState === 'review' && recUrl && (
            <div className="space-y-2">
              <audio src={recUrl} controls className="w-full h-8" />
              <input
                type="text"
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
                placeholder="Recording name"
                className="w-full h-7 px-2 rounded bg-canvas border border-border-strong text-[11px] text-on-surface focus:outline-none focus:border-accent"
              />
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setRecUrl(null);
                    setRecState('idle');
                  }}
                  className="flex-1 h-7 rounded-md border border-border-strong text-[11px] text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  Retake
                </button>
                <button
                  type="button"
                  onClick={() => void useRecording()}
                  className="flex-1 h-7 rounded-md bg-accent text-accent-ink text-[11px] font-semibold cursor-pointer"
                >
                  Use Recording
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'tts' && (
        <div className="space-y-1.5 p-2 rounded-md bg-sidebar border border-border-hairline">
          <textarea
            value={ttsText}
            onChange={(e) => setTtsText(e.target.value)}
            rows={2}
            placeholder="Type words to turn into a voice track…"
            className="w-full px-2 py-1.5 rounded bg-canvas border border-border-strong text-[11px] text-on-surface resize-none focus:outline-none focus:border-accent"
          />
          <select
            value={ttsVoice}
            onChange={(e) => setTtsVoice(e.target.value)}
            className="w-full h-7 px-1.5 rounded bg-canvas border border-border-strong text-[10px] text-on-surface focus:outline-none focus:border-accent"
          >
            {voices.length === 0 && <option value="">System default voice</option>}
            {voices.map((v) => (
              <option key={v.name} value={v.name}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-[9px] text-on-surface-subtle">
              Speed {ttsSpeed.toFixed(2)}×
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={ttsSpeed}
                onChange={(e) => setTtsSpeed(Number(e.target.value))}
                className="w-full framern-range"
              />
            </label>
            <label className="block text-[9px] text-on-surface-subtle">
              Pitch {ttsPitch.toFixed(2)}
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.05}
                value={ttsPitch}
                onChange={(e) => setTtsPitch(Number(e.target.value))}
                className="w-full framern-range"
              />
            </label>
          </div>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={previewTts}
              className="flex-1 h-7 rounded-md border border-border-strong text-[11px] text-on-surface-muted hover:text-on-surface flex items-center justify-center gap-1 cursor-pointer"
            >
              <Wand2 className="w-3 h-3" /> Preview
            </button>
            <button
              type="button"
              onClick={addTts}
              className="flex-1 h-7 rounded-md bg-accent text-accent-ink text-[11px] font-semibold cursor-pointer"
            >
              Add to Timeline
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
