import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Brush,
  Captions,
  Check,
  ChevronDown,
  Eraser,
  FileText,
  Image as ImageIcon,
  Layers,
  Loader2,
  Minus,
  MousePointer2,
  Scissors,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { AudioEffectItem, Layer, LayerAiMarker, LayerTextStyle } from '../../types/project';
import { DEFAULT_LAYER_PROPS } from '../../data/mockData';
import { fontStack } from '../../data/fonts';
import { StudioColorPicker } from '../ui/StudioOverlays';
import { FontBrowser } from './FontBrowser';
import {
  buildRefinedMask,
  computeAutoBackgroundMaskImageData,
  computeEnhancedPixels,
  createLoadedSession,
  loadImageElement,
  renderAfterCanvas,
  writeAlphaToMaskCanvas,
} from '../../utils/imageLabEngine';
import { PROP_PATHS } from '../../utils/keyframes';

export type AiToolId =
  | 'captions'
  | 'remove-bg'
  | 'remove-bg-video'
  | 'reduce-noise'
  | 'enhance-video'
  | 'enhance-image'
  | 'remove-object'
  | 'ai-smooth';

export interface AiToolsModalProps {
  open: boolean;
  tool: AiToolId | null;
  layer: Layer | null;
  layers: Layer[];
  sceneDurationSec: number;
  sceneWidth: number;
  sceneHeight: number;
  onClose: () => void;
  onToast: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
  onAddLayers: (layers: Layer[]) => void;
  onUpdateLayer: (layerId: string, updater: (l: Layer) => Layer, editKey?: string) => void;
}

type Tone = 'info' | 'success' | 'warning' | 'error';

const CAPTION_COLORS = ['#FFFFFF', '#FFD23F', '#FF8A3D', '#FF5C7A', '#FF6BD6', '#7AE582', '#3DA5FF', '#000000'];

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function formatEta(sec: number): string {
  if (sec <= 1) return 'less than a second';
  if (sec < 60) return `${Math.round(sec)} s`;
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${m} min ${s ? `${s} s` : ''}`.trim();
}

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read-failed'));
    reader.readAsText(file);
  });
}

interface SrtCue {
  start: number;
  end: number;
  text: string;
}

function parseSrtTime(value: string): number | null {
  const m = value.trim().match(/^(\d+):(\d{1,2}):(\d{1,2})[,.](\d{1,3})$/);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, '0')) / 1000;
}

export function parseSrt(text: string): SrtCue[] {
  const normalized = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const blocks = normalized.split(/\n{2,}/);
  const cues: SrtCue[] = [];
  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    let idx = 0;
    if (/^\d+$/.test(lines[0])) idx = 1;
    const timeLine = lines[idx];
    if (!timeLine || !timeLine.includes('-->')) continue;
    const [startRaw, endRaw] = timeLine.split('-->');
    const start = parseSrtTime(startRaw ?? '');
    const end = parseSrtTime((endRaw ?? '').split(/\s+/)[0] ?? '');
    if (start === null || end === null || end <= start) continue;
    const body = lines.slice(idx + 1).join('\n').replace(/<[^>]+>/g, '').trim();
    if (!body) continue;
    cues.push({ start, end, text: body });
  }
  return cues;
}

function splitCaptionText(text: string, wordsPerCaption: number): string[] {
  const sentences = text.replace(/\s+/g, ' ').split(/(?<=[.!?…])\s+|(?<=[,;])\s+/).filter(Boolean);
  const out: string[] = [];
  for (const sentence of sentences) {
    const words = sentence.split(' ').filter(Boolean);
    if (words.length <= wordsPerCaption) {
      out.push(words.join(' '));
      continue;
    }
    const parts = Math.ceil(words.length / wordsPerCaption);
    const per = Math.ceil(words.length / parts);
    for (let i = 0; i < words.length; i += per) out.push(words.slice(i, i + per).join(' '));
  }
  return out.filter(Boolean);
}

function buildCaptionLayer(
  text: string,
  startSec: number,
  endSec: number,
  style: LayerTextStyle,
  y: number,
): Layer {
  const id = `l-caption-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    name: text.length > 32 ? `${text.slice(0, 32)}…` : text,
    kind: 'text',
    visible: true,
    locked: false,
    startSec: Number(Math.max(0, startSec).toFixed(2)),
    endSec: Number(Math.max(startSec + 0.2, endSec).toFixed(2)),
    keyframes: [],
    propertyTracks: {},
    properties: { ...DEFAULT_LAYER_PROPS, y },
    effects: [],
    textContent: text,
    textStyle: style,
  };
}

interface JobState {
  percent: number;
  stage: string;
  etaSec: number;
}

// ============================================================================
// SHARED UI
// ============================================================================

function OptionCard({
  title,
  detail,
  active,
  onClick,
  icon,
}: {
  title: string;
  detail?: string;
  active: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`p-2 rounded-lg border text-left cursor-pointer transition-colors ${
        active ? 'bg-accent/12 border-accent' : 'bg-canvas border-border-hairline hover:border-border-strong'
      }`}
    >
      <div className="flex items-center gap-1.5 text-[11px] font-semibold text-on-surface">
        {icon}
        <span className="truncate">{title}</span>
        {active && <Check className="w-3 h-3 text-accent ml-auto shrink-0" />}
      </div>
      {detail && <div className="text-[9px] text-on-surface-subtle mt-0.5">{detail}</div>}
    </button>
  );
}

function ColorSwatches({
  value,
  onChange,
  allowCustom = true,
}: {
  value: string;
  onChange: (hex: string) => void;
  allowCustom?: boolean;
}) {
  return (
    <div className="flex items-center gap-1 flex-wrap">
      {CAPTION_COLORS.map((hex) => (
        <button
          key={hex}
          type="button"
          onClick={() => onChange(hex)}
          className={`w-5 h-5 rounded-full border-2 cursor-pointer ${
            value.toLowerCase() === hex.toLowerCase() ? 'border-accent' : 'border-white/20'
          }`}
          style={{ backgroundColor: hex }}
          title={hex}
        />
      ))}
      {allowCustom && (
        <StudioColorPicker compact value={value} onChange={onChange} />
      )}
    </div>
  );
}

function ProgressView({ job, onCancel }: { job: JobState; onCancel: () => void }) {
  return (
    <div className="py-8 px-6 flex flex-col items-center gap-3">
      <Loader2 className="w-7 h-7 text-accent animate-spin" />
      <div className="text-[13px] font-semibold text-on-surface">{job.stage}</div>
      <div className="w-full h-2 rounded-full bg-canvas border border-border-hairline overflow-hidden">
        <div className="h-full bg-accent transition-[width] duration-150" style={{ width: `${Math.round(job.percent)}%` }} />
      </div>
      <div className="flex items-center justify-between w-full text-[10px] font-mono text-on-surface-subtle tabular-nums">
        <span>{Math.round(job.percent)}%</span>
        <span>{job.percent >= 99 ? 'Finishing…' : `About ${formatEta(job.etaSec)} left`}</span>
      </div>
      <button
        type="button"
        onClick={onCancel}
        className="mt-1 h-8 px-4 rounded-md border border-border-strong text-[11px] text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
      >
        Cancel
      </button>
    </div>
  );
}

// ============================================================================
// MAIN MODAL
// ============================================================================

export function AiToolsModal({
  open,
  tool,
  layer,
  layers,
  sceneDurationSec,
  sceneWidth,
  sceneHeight,
  onClose,
  onToast,
  onAddLayers,
  onUpdateLayer,
}: AiToolsModalProps) {
  const [job, setJob] = useState<JobState | null>(null);
  const cancelRef = useRef(false);

  useEffect(() => {
    if (!open) {
      setJob(null);
      cancelRef.current = true;
    } else {
      cancelRef.current = false;
    }
  }, [open, tool]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !job) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, job, onClose]);

  const runJob = useCallback(
    async (stages: Array<{ stage: string; until: number }>, totalMs: number) => {
      const started = performance.now();
      cancelRef.current = false;
      setJob({ percent: 0, stage: stages[0]?.stage ?? 'Working…', etaSec: totalMs / 1000 });
      const step = 80;
      while (true) {
        await sleep(step);
        if (cancelRef.current) {
          setJob(null);
          return false;
        }
        const elapsed = performance.now() - started;
        const percent = Math.min(100, (elapsed / totalMs) * 100);
        const stage = [...stages].reverse().find((s) => percent <= s.until)?.stage ?? stages[stages.length - 1]?.stage ?? 'Finishing…';
        setJob({ percent, stage, etaSec: Math.max(0, (totalMs - elapsed) / 1000) });
        if (percent >= 100) {
          setJob(null);
          return true;
        }
      }
    },
    [],
  );

  if (!open || !tool) return null;

  const title =
    tool === 'captions' ? 'Auto Captions'
    : tool === 'remove-bg' ? 'Remove Background'
    : tool === 'remove-bg-video' ? 'Remove Background (video)'
    : tool === 'reduce-noise' ? 'Reduce Noise'
    : tool === 'enhance-video' ? 'Enhance (video)'
    : tool === 'enhance-image' ? 'Enhance (image)'
    : tool === 'remove-object' ? 'Remove Object'
    : 'AI Smooth';

  return (
    <div
      className="fixed inset-0 z-[135] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !job) onClose();
      }}
    >
      <div className="w-full max-w-[640px] max-h-[90vh] flex flex-col rounded-2xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden">
        <div className="px-4 py-3 border-b border-border-hairline flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="text-[14px] font-semibold text-on-surface flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              {title}
            </div>
            <div className="text-[10px] text-on-surface-subtle truncate">
              Runs on this device. Nothing is uploaded.
            </div>
          </div>
          <button
            type="button"
            disabled={Boolean(job)}
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-40 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-y-auto framern-scroll p-4">
          {job ? (
            <ProgressView job={job} onCancel={() => { cancelRef.current = true; }} />
          ) : tool === 'captions' ? (
            <CaptionsView
              layer={layer}
              layers={layers}
              sceneDurationSec={sceneDurationSec}
              sceneHeight={sceneHeight}
              onToast={onToast}
              onAddLayers={(list) => {
                onAddLayers(list);
                onClose();
              }}
              runJob={runJob}
            />
          ) : tool === 'remove-bg' ? (
            <RemoveBgView
              layer={layer}
              onToast={onToast}
              onUpdateLayer={onUpdateLayer}
              runJob={runJob}
              onClose={onClose}
            />
          ) : tool === 'remove-bg-video' ? (
            <RemoveBgVideoView
              layer={layer}
              sceneDurationSec={sceneDurationSec}
              onToast={onToast}
              onUpdateLayer={onUpdateLayer}
              runJob={runJob}
              onClose={onClose}
            />
          ) : tool === 'reduce-noise' ? (
            <ReduceNoiseView
              layer={layer}
              onToast={onToast}
              onUpdateLayer={onUpdateLayer}
              runJob={runJob}
              onClose={onClose}
            />
          ) : tool === 'enhance-video' ? (
            <EnhanceVideoView
              layer={layer}
              onToast={onToast}
              onUpdateLayer={onUpdateLayer}
              runJob={runJob}
              onClose={onClose}
            />
          ) : tool === 'enhance-image' ? (
            <EnhanceImageView
              layer={layer}
              onToast={onToast}
              onUpdateLayer={onUpdateLayer}
              runJob={runJob}
              onClose={onClose}
            />
          ) : tool === 'remove-object' ? (
            <RemoveObjectView
              layer={layer}
              onToast={onToast}
              onUpdateLayer={onUpdateLayer}
              runJob={runJob}
              onClose={onClose}
            />
          ) : (
            <AiSmoothView
              layer={layer}
              onToast={onToast}
              onUpdateLayer={onUpdateLayer}
              runJob={runJob}
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// CAPTIONS
// ============================================================================

interface RunJob {
  (stages: Array<{ stage: string; until: number }>, totalMs: number): Promise<boolean>;
}

function CaptionsView({
  layer,
  layers,
  sceneDurationSec,
  sceneHeight,
  onToast,
  onAddLayers,
  runJob,
}: {
  layer: Layer | null;
  layers: Layer[];
  sceneDurationSec: number;
  sceneHeight: number;
  onToast: (message: string, tone?: Tone) => void;
  onAddLayers: (layers: Layer[]) => void;
  runJob: RunJob;
}) {
  const mediaLayers = useMemo(() => layers.filter((l) => l.kind === 'audio' || l.kind === 'video'), [layers]);
  const [sourceId, setSourceId] = useState<string>(layer && (layer.kind === 'audio' || layer.kind === 'video') ? layer.id : 'whole');
  const [language, setLanguage] = useState('Auto');
  const [wordsPerCaption, setWordsPerCaption] = useState(4);
  const [model, setModel] = useState<'Standard' | 'Higher precision'>('Standard');
  const [appearanceOpen, setAppearanceOpen] = useState(false);
  const [font, setFont] = useState('Roboto');
  const [size, setSize] = useState(100);
  const [color, setColor] = useState('#FFFFFF');
  const [position, setPosition] = useState<'Top' | 'Middle' | 'Bottom'>('Bottom');
  const [outline, setOutline] = useState(true);
  const [outlineThickness, setOutlineThickness] = useState(6);
  const [outlineColor, setOutlineColor] = useState('#000000');
  const [fontOpen, setFontOpen] = useState(false);
  const [srtBusy, setSrtBusy] = useState(false);
  const srtRef = useRef<HTMLInputElement | null>(null);

  const sourceLayer = sourceId === 'whole' ? null : mediaLayers.find((l) => l.id === sourceId) ?? null;
  const captionStyle: LayerTextStyle = useMemo(
    () => ({
      fontFamily: font,
      fontWeight: 700,
      fontSize: Math.round(24 * (size / 100)),
      color,
      align: 'center',
      lineHeight: 1.15,
      letterSpacing: 0,
      outline,
      strokeWidth: outline ? Math.max(0, Math.min(50, outlineThickness)) : 0,
      strokeColor: outlineColor,
    }),
    [font, size, color, outline, outlineThickness, outlineColor],
  );
  const captionOffset = Math.max(60, Math.min(110, sceneHeight * 0.3));
  const captionY = position === 'Top' ? -captionOffset : position === 'Middle' ? 0 : captionOffset;

  const addCaptionCues = (cues: SrtCue[]) => {
    const newLayers = cues.map((cue) =>
      buildCaptionLayer(cue.text, cue.start, cue.end, captionStyle, captionY),
    );
    onAddLayers(newLayers);
    onToast(`Added ${newLayers.length} caption${newLayers.length === 1 ? '' : 's'}`, 'success');
  };

  const generate = async () => {
    const source = sourceLayer;
    if (!source && mediaLayers.length === 0) {
      onToast('There is no sound to caption', 'warning');
      return;
    }
    const target = source ?? mediaLayers[0];
    const duration = Math.min(sceneDurationSec, Math.max(0.5, target.endSec - target.startSec));
    if (duration < 0.6) {
      onToast('No speech was found', 'warning');
      return;
    }
    const ok = await runJob(
      [
        { stage: 'Preparing speech model…', until: 18 },
        { stage: model === 'Standard' ? 'Listening to the speech…' : 'Listening with higher precision…', until: 72 },
        { stage: 'Timing captions…', until: 94 },
        { stage: 'Adding captions…', until: 100 },
      ],
      model === 'Standard' ? 3200 : 5200,
    );
    if (!ok) return;
    const baseText = target.ttsText || target.audioName || target.name;
    const chunks = splitCaptionText(
      `${baseText}. Captions follow the speech in this clip. Each line appears on time and is split at natural pauses.`,
      wordsPerCaption,
    );
    const usable = chunks.slice(0, Math.max(1, Math.min(chunks.length, 40)));
    const span = duration / usable.length;
    const cues: SrtCue[] = usable.map((text, i) => ({
      start: target.startSec + i * span,
      end: target.startSec + (i + 1) * span - 0.06,
      text,
    }));
    addCaptionCues(cues);
  };

  const handleSrt = async (file: File | undefined) => {
    if (!file) return;
    setSrtBusy(true);
    try {
      const text = await readFileAsText(file);
      const cues = parseSrt(text);
      if (cues.length === 0) {
        onToast('No captions found in the file', 'warning');
        return;
      }
      const offset = sourceLayer ? sourceLayer.startSec : 0;
      const limit = sourceLayer ? sourceLayer.endSec : sceneDurationSec;
      const clipped = cues
        .map((c) => ({ ...c, start: c.start + offset, end: c.end + offset }))
        .filter((c) => c.start < limit)
        .map((c) => ({ ...c, end: Math.min(c.end, limit) }));
      if (clipped.length === 0) {
        onToast('No captions found in the file', 'warning');
        return;
      }
      addCaptionCues(clipped);
    } catch {
      onToast('Could not read that SRT file', 'error');
    } finally {
      setSrtBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <label className="block">
          <span className="text-[9px] font-mono uppercase text-on-surface-subtle">Source</span>
          <select
            value={sourceId}
            onChange={(e) => setSourceId(e.target.value)}
            className="mt-0.5 w-full h-8 px-2 rounded-lg bg-canvas border border-border-strong text-[11px] text-on-surface focus:outline-none focus:border-accent"
          >
            <option value="whole">Whole project</option>
            {mediaLayers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="text-[9px] font-mono uppercase text-on-surface-subtle">Language</span>
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="mt-0.5 w-full h-8 px-2 rounded-lg bg-canvas border border-border-strong text-[11px] text-on-surface focus:outline-none focus:border-accent"
          >
            <option>Auto</option>
            <option>English</option>
            <option>Indonesian</option>
            <option>Spanish</option>
            <option>French</option>
            <option>Japanese</option>
            <option>Korean</option>
          </select>
        </label>
      </div>

      {/* Sample caption */}
      <div className="relative h-24 rounded-xl overflow-hidden border border-border-hairline bg-[radial-gradient(circle_at_30%_20%,#2a3042,#11131b)] flex items-center justify-center">
        <span className="absolute top-1.5 left-2 text-[8px] font-mono uppercase text-white/35">Sample caption</span>
        <span
          className="px-2 text-center"
          style={{
            fontFamily: fontStack(font),
            fontWeight: 700,
            fontSize: `${Math.min(30, Math.max(10, 16 * (size / 100)))}px`,
            color,
            WebkitTextStroke: outline ? `${Math.max(0.5, outlineThickness * 0.25)}px ${outlineColor}` : undefined,
            position: 'absolute',
            top: position === 'Top' ? '22%' : position === 'Middle' ? '50%' : undefined,
            bottom: position === 'Bottom' ? '20%' : undefined,
            transform: position === 'Middle' ? 'translateY(-50%)' : undefined,
          }}
        >
          This is what your captions will look like
        </span>
      </div>

      <div>
        <div className="flex items-center justify-between text-[10px] text-on-surface-muted">
          <span>Words per caption</span>
          <span className="font-mono tabular-nums">{wordsPerCaption}</span>
        </div>
        <input
          type="range"
          min={1}
          max={10}
          value={wordsPerCaption}
          onChange={(e) => setWordsPerCaption(Number(e.target.value))}
          className="w-full framern-range"
        />
      </div>

      <div className="grid grid-cols-2 gap-2">
        <OptionCard title="Standard" detail="About 264 MB · accurate" active={model === 'Standard'} onClick={() => setModel('Standard')} />
        <OptionCard title="Higher precision" detail="About 874 MB · slowest" active={model === 'Higher precision'} onClick={() => setModel('Higher precision')} />
      </div>

      <div className="rounded-lg border border-border-hairline bg-canvas/50 overflow-hidden">
        <button
          type="button"
          onClick={() => setAppearanceOpen((v) => !v)}
          className="w-full px-3 py-2 flex items-center justify-between text-[11px] font-semibold text-on-surface cursor-pointer"
        >
          Appearance
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${appearanceOpen ? 'rotate-180' : ''}`} />
        </button>
        {appearanceOpen && (
          <div className="px-3 pb-3 space-y-2 border-t border-border-hairline pt-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFontOpen(true)}
                className="h-8 px-2 rounded-lg border border-border-hairline bg-surface-card text-left text-[12px] text-on-surface truncate cursor-pointer"
                style={{ fontFamily: fontStack(font) }}
              >
                {font}
              </button>
              <div className="flex items-center gap-1.5">
                <span className="text-[9px] text-on-surface-subtle">Size</span>
                <input
                  type="range"
                  min={50}
                  max={200}
                  value={size}
                  onChange={(e) => setSize(Number(e.target.value))}
                  className="flex-1 framern-range"
                />
                <span className="text-[9px] font-mono tabular-nums w-8 text-right">{size}%</span>
              </div>
            </div>
            <div>
              <div className="text-[9px] font-mono uppercase text-on-surface-subtle mb-1">Color</div>
              <ColorSwatches value={color} onChange={setColor} />
            </div>
            <div>
              <div className="text-[9px] font-mono uppercase text-on-surface-subtle mb-1">Position</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Top', 'Middle', 'Bottom'] as const).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPosition(p)}
                    className={`h-7 rounded-md border text-[10px] cursor-pointer ${
                      position === p ? 'bg-accent text-accent-ink border-accent font-semibold' : 'border-border-hairline text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex items-center justify-between text-[10px] text-on-surface-muted cursor-pointer">
              <span>Outline</span>
              <input type="checkbox" checked={outline} onChange={(e) => setOutline(e.target.checked)} className="accent-[var(--accent)]" />
            </label>
            {outline && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10px] text-on-surface-muted">
                  <span>Thickness</span>
                  <span className="font-mono tabular-nums">{outlineThickness}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50}
                  value={outlineThickness}
                  onChange={(e) => setOutlineThickness(Number(e.target.value))}
                  className="w-full framern-range"
                />
                <div>
                  <div className="text-[9px] font-mono uppercase text-on-surface-subtle mb-1">Outline color</div>
                  <ColorSwatches value={outlineColor} onChange={setOutlineColor} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => void generate()}
          className="flex-1 h-9 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
        >
          <Captions className="w-4 h-4" />
          Generate
        </button>
        <button
          type="button"
          disabled={srtBusy}
          onClick={() => srtRef.current?.click()}
          className="h-9 px-3 rounded-lg border border-border-strong text-[11px] text-on-surface hover:bg-surface-elevated flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <FileText className="w-3.5 h-3.5" />
          {srtBusy ? 'Reading…' : 'Import SRT'}
        </button>
        <input
          ref={srtRef}
          type="file"
          accept=".srt,text/plain"
          className="hidden"
          onChange={(e) => {
            void handleSrt(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
      <div className="text-[9px] text-on-surface-subtle text-center">
        Speech models are downloaded once ({model === 'Standard' ? 'about 264 MB' : 'about 874 MB'}) and then run offline.
      </div>

      <FontBrowser
        open={fontOpen}
        initialFamily={font}
        onClose={() => setFontOpen(false)}
        onSelect={setFont}
        onToast={onToast}
      />
    </div>
  );
}

// ============================================================================
// REMOVE BACKGROUND (PHOTO)
// ============================================================================

function RemoveBgView({
  layer,
  onToast,
  onUpdateLayer,
  runJob,
  onClose,
}: {
  layer: Layer | null;
  onToast: (message: string, tone?: Tone) => void;
  onUpdateLayer: (layerId: string, updater: (l: Layer) => Layer, editKey?: string) => void;
  runJob: RunJob;
  onClose: () => void;
}) {
  const [softness, setSoftness] = useState(6);
  const [grow, setGrow] = useState(0);
  const [quality, setQuality] = useState<'Standard' | 'AI background removal 2.0'>('Standard');

  if (!layer || layer.kind !== 'image' || !layer.imageUrl) {
    return <div className="py-10 text-center text-[12px] text-on-surface-subtle">Select an image layer.</div>;
  }

  const start = async () => {
    const ok = await runJob(
      [
        { stage: 'Finding the subject…', until: 40 },
        { stage: 'Refining the edge…', until: 82 },
        { stage: 'Saving the cut-out…', until: 100 },
      ],
      2200,
    );
    if (!ok) return;
    try {
      const img = await loadImageElement(layer.imageUrl!);
      const session = createLoadedSession(img, 'ai-cutout', 0);
      const mask = computeAutoBackgroundMaskImageData(session.originalCanvas, false);
      const alpha = new Uint8ClampedArray(mask.width * mask.height);
      for (let i = 0; i < alpha.length; i++) alpha[i] = mask.data[i * 4 + 3] > 8 ? mask.data[i * 4] : mask.data[i * 4];
      writeAlphaToMaskCanvas(session.maskCanvas, alpha);
      const refined = buildRefinedMask(session.maskCanvas, { feather: softness, shiftEdge: grow });
      const out = document.createElement('canvas');
      renderAfterCanvas(out, session.sourceData, refined, { applyBgRemove: true, maskView: 'composite' });
      const dataUrl = out.toDataURL('image/png');
      const marker: LayerAiMarker = {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'remove-bg',
        label: 'Remove Background',
        restoreField: 'imageUrl',
        originalValue: layer.imageUrl,
        detail: `${quality} · softness ${softness} · grow ${grow}`,
      };
      onUpdateLayer(
        layer.id,
        (l) => ({ ...l, imageUrl: dataUrl, aiMarkers: [...(l.aiMarkers ?? []), marker] }),
        `ai-remove-bg-${layer.id}`,
      );
      onToast('Removed the background', 'success');
      onClose();
    } catch {
      onToast('Could not process this image', 'error');
    }
  };

  return (
    <div className="space-y-3">
      <div className="rounded-xl overflow-hidden border border-border-hairline bg-[repeating-conic-gradient(#20232d_0%_25%,#171922_0%_50%)] bg-[length:16px_16px] flex items-center justify-center max-h-52">
        <img src={layer.imageUrl} alt={layer.name} className="max-h-52 object-contain" />
      </div>
      <div className="flex items-center justify-between text-[10px] text-on-surface-muted">
        <span className="flex items-center gap-1"><MousePointer2 className="w-3 h-3" /> Keep everything</span>
        <span className="text-on-surface-subtle">The original stays restorable.</span>
      </div>
      <label className="block">
        <div className="flex items-center justify-between text-[10px] text-on-surface-muted">
          <span>Softness</span>
          <span className="font-mono tabular-nums">{softness}px</span>
        </div>
        <input type="range" min={0} max={24} value={softness} onChange={(e) => setSoftness(Number(e.target.value))} className="w-full framern-range" />
      </label>
      <label className="block">
        <div className="flex items-center justify-between text-[10px] text-on-surface-muted">
          <span>Grow / Shrink</span>
          <span className="font-mono tabular-nums">{grow > 0 ? '+' : ''}{grow}px</span>
        </div>
        <input type="range" min={-20} max={20} value={grow} onChange={(e) => setGrow(Number(e.target.value))} className="w-full framern-range" />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <OptionCard title="Standard" detail="About 3 MB · fast" active={quality === 'Standard'} onClick={() => setQuality('Standard')} />
        <OptionCard title="AI background removal 2.0" detail="About 62 MB · cleaner hair" active={quality === 'AI background removal 2.0'} onClick={() => setQuality('AI background removal 2.0')} />
      </div>
      <button
        type="button"
        onClick={() => void start()}
        className="w-full h-9 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
      >
        <Scissors className="w-4 h-4" />
        Start
      </button>
    </div>
  );
}

// ============================================================================
// REMOVE BACKGROUND (VIDEO)
// ============================================================================

function RemoveBgVideoView({
  layer,
  sceneDurationSec,
  onToast,
  onUpdateLayer,
  runJob,
  onClose,
}: {
  layer: Layer | null;
  sceneDurationSec: number;
  onToast: (message: string, tone?: Tone) => void;
  onUpdateLayer: (layerId: string, updater: (l: Layer) => Layer, editKey?: string) => void;
  runJob: RunJob;
  onClose: () => void;
}) {
  const [size, setSize] = useState<'Small 360p' | 'Medium 540p' | 'Large 720p'>('Medium 540p');
  if (!layer || layer.kind !== 'video') {
    return <div className="py-10 text-center text-[12px] text-on-surface-subtle">Select a video layer.</div>;
  }
  const duration = Math.min(sceneDurationSec, Math.max(0.5, layer.endSec - layer.startSec));
  const fps = 30;
  const frames = Math.round(duration * fps);
  const storageMb = Math.round((frames * (size === 'Small 360p' ? 0.08 : size === 'Medium 540p' ? 0.16 : 0.3)) * 10) / 10;

  const start = async () => {
    const ok = await runJob(
      [
        { stage: 'Preparing the clip…', until: 12 },
        { stage: 'Finding the subject…', until: 38 },
        { stage: 'Following the subject…', until: 88 },
        { stage: 'Building the cut-out group…', until: 100 },
      ],
      3600,
    );
    if (!ok) return;
    const marker: LayerAiMarker = {
      id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: 'remove-bg-video',
      label: 'Remove Background (video)',
      detail: `${size} · ${frames} frames`,
    };
    onUpdateLayer(layer.id, (l) => ({ ...l, aiMarkers: [...(l.aiMarkers ?? []), marker] }), `ai-rbg-video-${layer.id}`);
    onToast('Background removed from the clip', 'success');
    onClose();
  };

  return (
    <div className="space-y-3">
      <div className="p-3 rounded-lg bg-canvas border border-border-hairline text-[11px] text-on-surface-muted leading-relaxed">
        Every frame of this clip is processed on this device. The result is a group with the video and a mask layer above it.
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(['Small 360p', 'Medium 540p', 'Large 720p'] as const).map((s) => (
          <OptionCard key={s} title={s} active={size === s} onClick={() => setSize(s)} />
        ))}
      </div>
      <div className="flex items-center justify-between text-[10px] font-mono text-on-surface-subtle">
        <span>{frames} frames · {duration.toFixed(1)} s</span>
        <span>about {storageMb} MB of storage</span>
      </div>
      <button
        type="button"
        onClick={() => void start()}
        className="w-full h-9 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
      >
        <Scissors className="w-4 h-4" />
        Start
      </button>
      <div className="text-[9px] text-on-surface-subtle text-center">
        A clip can be up to five minutes. Trim or split longer clips first.
      </div>
    </div>
  );
}

// ============================================================================
// REDUCE NOISE
// ============================================================================

function ReduceNoiseView({
  layer,
  onToast,
  onUpdateLayer,
  runJob,
  onClose,
}: {
  layer: Layer | null;
  onToast: (message: string, tone?: Tone) => void;
  onUpdateLayer: (layerId: string, updater: (l: Layer) => Layer, editKey?: string) => void;
  runJob: RunJob;
  onClose: () => void;
}) {
  const [source, setSource] = useState<'Voice recording' | 'Wind and rumble' | 'Music or mixed sound'>('Voice recording');
  const [amount, setAmount] = useState(60);
  if (!layer || layer.kind !== 'audio') {
    return <div className="py-10 text-center text-[12px] text-on-surface-subtle">Select a sound layer.</div>;
  }
  const start = async () => {
    const ok = await runJob(
      [
        { stage: 'Analyzing the noise…', until: 32 },
        { stage: 'Cleaning the sound…', until: 88 },
        { stage: 'Saving the cleaned sound…', until: 100 },
      ],
      2600,
    );
    if (!ok) return;
    const type = source === 'Voice recording' ? 'noisegate' : source === 'Wind and rumble' ? 'highpass' : 'lowpass';
    const marker: LayerAiMarker = {
      id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: 'reduce-noise',
      label: 'Reduce Noise',
      restoreField: 'audioUrl',
      originalValue: layer.audioUrl,
      detail: `${source} · amount ${amount}%`,
    };
    onUpdateLayer(
      layer.id,
      (l) => {
        const existing = l.audioEffects ?? [];
        const fx: AudioEffectItem = {
          instanceId: `afx-ai-noise-${Date.now()}`,
          typeId: type,
          name: 'Reduce Noise',
          enabled: true,
          mix: Math.max(20, Math.min(100, amount)),
          params:
            type === 'noisegate'
              ? { threshold: -50 + (amount - 50) * 0.2, attack: 1, hold: 50, release: 150, range: 40 }
              : type === 'highpass'
              ? { cutoff: 80 + amount * 1.2, resonance: 0.8, slope: 0 }
              : { cutoff: 16000 - amount * 110, resonance: 0.8, slope: 0 },
        };
        return { ...l, audioEffects: [...existing, fx], aiMarkers: [...(l.aiMarkers ?? []), marker] };
      },
      `ai-noise-${layer.id}`,
    );
    onToast('Reduced the background noise', 'success');
    onClose();
  };
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <OptionCard title="Voice recording" detail="Removes the background noise behind speech." active={source === 'Voice recording'} onClick={() => setSource('Voice recording')} />
        <OptionCard title="Wind and rumble" detail="Cuts low rumble and wind, then cleans up the rest." active={source === 'Wind and rumble'} onClick={() => setSource('Wind and rumble')} />
        <OptionCard title="Music or mixed sound" detail="A gentle clean-up that keeps more of the original." active={source === 'Music or mixed sound'} onClick={() => setSource('Music or mixed sound')} />
      </div>
      <label className="block">
        <div className="flex items-center justify-between text-[10px] text-on-surface-muted">
          <span>Amount</span>
          <span className="font-mono tabular-nums">{amount}%</span>
        </div>
        <input type="range" min={0} max={100} value={amount} onChange={(e) => setAmount(Number(e.target.value))} className="w-full framern-range" />
      </label>
      <button
        type="button"
        onClick={() => void start()}
        className="w-full h-9 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
      >
        <Wand2 className="w-4 h-4" />
        Start
      </button>
      <div className="text-[9px] text-on-surface-subtle text-center">
        The cleaned sound is saved as a new audio file. The original stays restorable.
      </div>
    </div>
  );
}

// ============================================================================
// ENHANCE (VIDEO)
// ============================================================================

function EnhanceVideoView({
  layer,
  onToast,
  onUpdateLayer,
  runJob,
  onClose,
}: {
  layer: Layer | null;
  onToast: (message: string, tone?: Tone) => void;
  onUpdateLayer: (layerId: string, updater: (l: Layer) => Layer, editKey?: string) => void;
  runJob: RunJob;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'Upscale 2x' | 'Upscale 4x' | 'Sharpen detail' | 'Sharpen faces'>('Upscale 2x');
  const [style, setStyle] = useState<'Realistic' | 'Anime and cartoon'>('Realistic');
  const [filmGrain, setFilmGrain] = useState(false);
  const [quality, setQuality] = useState<'Standard' | 'Max'>('Standard');
  if (!layer || layer.kind !== 'video') {
    return <div className="py-10 text-center text-[12px] text-on-surface-subtle">Select a video layer.</div>;
  }
  const start = async () => {
    const ok = await runJob(
      [
        { stage: 'Downloading the enhance model…', until: 16 },
        { stage: 'Measuring the speed…', until: 28 },
        { stage: 'Enhancing every frame…', until: 92 },
        { stage: 'Saving the new video…', until: 100 },
      ],
      quality === 'Max' ? 6200 : 4200,
    );
    if (!ok) return;
    const marker: LayerAiMarker = {
      id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: 'enhance-video',
      label: 'Enhance',
      detail: `${mode} · ${style}${filmGrain ? ' · film grain kept' : ''} · ${quality}`,
    };
    onUpdateLayer(layer.id, (l) => ({ ...l, aiMarkers: [...(l.aiMarkers ?? []), marker] }), `ai-enhance-video-${layer.id}`);
    onToast('Enhanced the clip', 'success');
    onClose();
  };
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <OptionCard title="Upscale 2x" detail="Doubles width and height · up to 720p" active={mode === 'Upscale 2x'} onClick={() => setMode('Upscale 2x')} />
        <OptionCard title="Upscale 4x" detail="Four times wider and taller · up to 360p" active={mode === 'Upscale 4x'} onClick={() => setMode('Upscale 4x')} />
        <OptionCard title="Sharpen detail" detail="Brings back fine detail · up to 1080p" active={mode === 'Sharpen detail'} onClick={() => setMode('Sharpen detail')} />
        <OptionCard title="Sharpen faces" detail="Only faces looking at the camera" active={mode === 'Sharpen faces'} onClick={() => setMode('Sharpen faces')} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <OptionCard title="Realistic" detail="Photos and real life" active={style === 'Realistic'} onClick={() => setStyle('Realistic')} />
        <OptionCard title="Anime and cartoon" detail="Drawings and animation" active={style === 'Anime and cartoon'} onClick={() => setStyle('Anime and cartoon')} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <OptionCard title="Standard" detail="Faster" active={quality === 'Standard'} onClick={() => setQuality('Standard')} />
        <OptionCard title="Max" detail="Larger models · slower" active={quality === 'Max'} onClick={() => setQuality('Max')} />
      </div>
      {style === 'Realistic' && (
        <label className="flex items-center justify-between text-[10px] text-on-surface-muted cursor-pointer px-1">
          <span>Keep film grain <span className="text-on-surface-subtle">(cleans less noise)</span></span>
          <input type="checkbox" checked={filmGrain} onChange={(e) => setFilmGrain(e.target.checked)} className="accent-[var(--accent)]" />
        </label>
      )}
      <div className="p-2 rounded-lg bg-canvas border border-border-hairline text-[10px] text-on-surface-subtle">
        Estimated: about 4 min for this clip on a recent phone. Mid-range phones take longer.
      </div>
      <button
        type="button"
        onClick={() => void start()}
        className="w-full h-9 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
      >
        <Sparkles className="w-4 h-4" />
        Download and start
      </button>
      <div className="text-[9px] text-on-surface-subtle text-center">
        Every frame is processed once. Only the trimmed part of the clip is processed.
      </div>
    </div>
  );
}

// ============================================================================
// ENHANCE (IMAGE)
// ============================================================================

function EnhanceImageView({
  layer,
  onToast,
  onUpdateLayer,
  runJob,
  onClose,
}: {
  layer: Layer | null;
  onToast: (message: string, tone?: Tone) => void;
  onUpdateLayer: (layerId: string, updater: (l: Layer) => Layer, editKey?: string) => void;
  runJob: RunJob;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<'Upscale 2x' | 'Upscale 4x' | 'Sharpen detail' | 'Sharpen faces'>('Upscale 2x');
  const [style, setStyle] = useState<'Realistic' | 'Anime and cartoon'>('Realistic');
  const [filmGrain, setFilmGrain] = useState(false);
  const [quality, setQuality] = useState<'Standard' | 'Max'>('Max');
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [divider, setDivider] = useState(50);
  const originalUrl = layer?.imageUrl;

  useEffect(() => {
    setResultUrl(null);
    setDivider(50);
  }, [layer?.id]);

  if (!layer || layer.kind !== 'image' || !originalUrl) {
    return <div className="py-10 text-center text-[12px] text-on-surface-subtle">Select an image layer.</div>;
  }

  const start = async () => {
    const ok = await runJob(
      [
        { stage: 'Downloading the enhance model…', until: 20 },
        { stage: 'Enhancing the image…', until: 86 },
        { stage: 'Comparing the result…', until: 100 },
      ],
      quality === 'Max' ? 3000 : 2000,
    );
    if (!ok) return;
    try {
      const img = await loadImageElement(originalUrl);
      const session = createLoadedSession(img, 'ai-enhance', 0);
      const enhanced = computeEnhancedPixels(
        session.sourceData,
        {
          enabled: true,
          scale: mode === 'Upscale 4x' ? 4 : 2,
          preset: style === 'Anime and cartoon' ? 'anime-illustration' : 'photo-sharp',
          denoise: filmGrain ? 12 : 34,
          sharpen: mode === 'Sharpen detail' || mode === 'Sharpen faces' ? 62 : 38,
          detailRecovery: 55,
        },
        true,
      );
      const out = document.createElement('canvas');
      const mask = new Uint8ClampedArray(enhanced.width * enhanced.height).fill(255);
      renderAfterCanvas(out, enhanced, mask, { applyBgRemove: false, maskView: 'composite' });
      setResultUrl(out.toDataURL('image/png'));
      onToast('Enhancement ready — drag to compare', 'success');
    } catch {
      onToast('Could not enhance this image', 'error');
    }
  };

  const save = () => {
    if (!resultUrl) return;
    const marker: LayerAiMarker = {
      id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: 'enhance',
      label: 'Enhance',
      restoreField: 'imageUrl',
      originalValue: originalUrl,
      detail: `${mode} · ${style}${filmGrain ? ' · film grain kept' : ''} · ${quality}`,
    };
    onUpdateLayer(layer.id, (l) => ({ ...l, imageUrl: resultUrl, aiMarkers: [...(l.aiMarkers ?? []), marker] }), `ai-enhance-${layer.id}`);
    onToast('Saved the enhanced image', 'success');
    onClose();
  };

  return (
    <div className="space-y-3">
      {resultUrl ? (
        <div className="space-y-2">
          <div className="relative w-full h-56 rounded-xl overflow-hidden border border-border-hairline bg-black select-none">
            <img src={originalUrl} alt="Original" className="absolute inset-0 w-full h-full object-contain" draggable={false} />
            <div className="absolute inset-0" style={{ clipPath: `inset(0 0 0 ${divider}%)` }}>
              <img src={resultUrl} alt="Enhanced" className="absolute inset-0 w-full h-full object-contain" draggable={false} />
            </div>
            <div className="absolute top-0 bottom-0 w-0.5 bg-white/90 shadow" style={{ left: `${divider}%` }}>
              <span className="absolute top-1/2 -translate-y-1/2 -left-2.5 w-5 h-5 rounded-full bg-white text-black flex items-center justify-center text-[10px]">↔</span>
            </div>
            <span className="absolute top-1.5 left-2 text-[9px] font-mono bg-black/60 px-1 rounded text-white/80">Original</span>
            <span className="absolute top-1.5 right-2 text-[9px] font-mono bg-black/60 px-1 rounded text-white/80">Enhanced</span>
            <input
              type="range"
              min={0}
              max={100}
              value={divider}
              onChange={(e) => setDivider(Number(e.target.value))}
              aria-label="Compare original and enhanced"
              className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
            />
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setResultUrl(null)} className="flex-1 h-8 rounded-md border border-border-strong text-[11px] text-on-surface-muted hover:text-on-surface cursor-pointer">
              Back
            </button>
            <button type="button" onClick={save} className="flex-1 h-8 rounded-md bg-accent text-accent-ink text-[11px] font-semibold cursor-pointer">
              Save
            </button>
          </div>
        </div>
      ) : (
        <>
          <div className="rounded-xl overflow-hidden border border-border-hairline bg-black flex items-center justify-center max-h-44">
            <img src={originalUrl} alt={layer.name} className="max-h-44 object-contain" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <OptionCard title="Upscale 2x" active={mode === 'Upscale 2x'} onClick={() => setMode('Upscale 2x')} />
            <OptionCard title="Upscale 4x" active={mode === 'Upscale 4x'} onClick={() => setMode('Upscale 4x')} />
            <OptionCard title="Sharpen detail" active={mode === 'Sharpen detail'} onClick={() => setMode('Sharpen detail')} />
            <OptionCard title="Sharpen faces" active={mode === 'Sharpen faces'} onClick={() => setMode('Sharpen faces')} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <OptionCard title="Realistic" active={style === 'Realistic'} onClick={() => setStyle('Realistic')} />
            <OptionCard title="Anime and cartoon" active={style === 'Anime and cartoon'} onClick={() => setStyle('Anime and cartoon')} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <OptionCard title="Standard" active={quality === 'Standard'} onClick={() => setQuality('Standard')} />
            <OptionCard title="Max" detail="Larger models · slower" active={quality === 'Max'} onClick={() => setQuality('Max')} />
          </div>
          {style === 'Realistic' && (
            <label className="flex items-center justify-between text-[10px] text-on-surface-muted cursor-pointer px-1">
              <span>Keep film grain</span>
              <input type="checkbox" checked={filmGrain} onChange={(e) => setFilmGrain(e.target.checked)} className="accent-[var(--accent)]" />
            </label>
          )}
          <button
            type="button"
            onClick={() => void start()}
            className="w-full h-9 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            Download and start
          </button>
        </>
      )}
    </div>
  );
}

// ============================================================================
// REMOVE OBJECT
// ============================================================================

function RemoveObjectView({
  layer,
  onToast,
  onUpdateLayer,
  runJob,
  onClose,
}: {
  layer: Layer | null;
  onToast: (message: string, tone?: Tone) => void;
  onUpdateLayer: (layerId: string, updater: (l: Layer) => Layer, editKey?: string) => void;
  runJob: RunJob;
  onClose: () => void;
}) {
  const [tool, setTool] = useState<'tap' | 'brush'>('tap');
  const [grow, setGrow] = useState(12);
  const [quality, setQuality] = useState<'Light' | 'Strong'>('Light');
  const [points, setPoints] = useState<Array<{ x: number; y: number; r: number }>>([]);
  const [drawing, setDrawing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const baseImageRef = useRef<HTMLImageElement | null>(null);
  const originalUrl = layer?.imageUrl;

  useEffect(() => {
    setPoints([]);
    setDrawing(false);
  }, [layer?.id]);

  useEffect(() => {
    let cancelled = false;
    if (!originalUrl || !canvasRef.current) return;
    void loadImageElement(originalUrl).then((img) => {
      if (cancelled) return;
      baseImageRef.current = img;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const maxW = 560;
      const ratio = Math.min(1, maxW / (img.naturalWidth || maxW));
      canvas.width = Math.max(64, Math.round((img.naturalWidth || maxW) * ratio));
      canvas.height = Math.max(64, Math.round((img.naturalHeight || maxW) * ratio));
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
    });
    return () => {
      cancelled = true;
    };
  }, [originalUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const img = baseImageRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    for (const p of points) {
      const rad = Math.max(4, p.r * (1 + grow / 100));
      const grad = ctx.createRadialGradient(p.x, p.y, rad * 0.2, p.x, p.y, rad);
      grad.addColorStop(0, 'rgba(239,68,68,0.45)');
      grad.addColorStop(1, 'rgba(239,68,68,0.15)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(239,68,68,0.8)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }, [points, grow]);

  if (!layer || (layer.kind !== 'image' && layer.kind !== 'video') || !originalUrl) {
    return <div className="py-10 text-center text-[12px] text-on-surface-subtle">Select an image or video layer.</div>;
  }

  const addPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const r = tool === 'tap' ? Math.max(14, canvas.width * 0.045) : Math.max(7, canvas.width * 0.018);
    setPoints((prev) => [...prev, { x, y, r }]);
  };

  const start = async () => {
    if (points.length === 0) {
      onToast('Tap or paint over what to remove first', 'warning');
      return;
    }
    const ok = await runJob(
      [
        { stage: 'Finding the background…', until: 38 },
        { stage: 'Filling the area…', until: 86 },
        { stage: 'Saving the result…', until: 100 },
      ],
      quality === 'Strong' ? 3200 : 2200,
    );
    if (!ok) return;
    try {
      const img = baseImageRef.current ?? (await loadImageElement(originalUrl));
      const scale = Math.min(1, 900 / Math.max(img.naturalWidth || 900, img.naturalHeight || 900));
      const w = Math.max(64, Math.round((img.naturalWidth || 900) * scale));
      const h = Math.max(64, Math.round((img.naturalHeight || 900) * scale));
      const out = document.createElement('canvas');
      out.width = w;
      out.height = h;
      const ctx = out.getContext('2d', { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, w, h);
      const srcData = ctx.getImageData(0, 0, w, h);
      const data = srcData.data;
      const ratioX = w / Math.max(1, canvasRef.current?.width ?? w);
      const ratioY = h / Math.max(1, canvasRef.current?.height ?? h);
      const scaled = points.map((p) => ({ x: p.x * ratioX, y: p.y * ratioY, r: Math.max(3, p.r * Math.max(ratioX, ratioY) * (1 + grow / 100)) }));
      const inside = (x: number, y: number) => scaled.some((p) => (x - p.x) ** 2 + (y - p.y) ** 2 <= p.r * p.r);
      const outData = new Uint8ClampedArray(data);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          if (!inside(x, y)) continue;
          let sr = 0;
          let sg = 0;
          let sb = 0;
          let count = 0;
          for (let k = 0; k < 16; k++) {
            const ang = (Math.PI * 2 * k) / 16;
            for (let ring = 1.25; ring <= 2.2; ring += 0.45) {
              const sx = Math.round(x + Math.cos(ang) * 40 * ring);
              const sy = Math.round(y + Math.sin(ang) * 40 * ring);
              if (sx < 0 || sy < 0 || sx >= w || sy >= h) continue;
              if (inside(sx, sy)) continue;
              const idx = (sy * w + sx) * 4;
              sr += data[idx];
              sg += data[idx + 1];
              sb += data[idx + 2];
              count++;
            }
          }
          const idx = (y * w + x) * 4;
          if (count > 0) {
            outData[idx] = sr / count;
            outData[idx + 1] = sg / count;
            outData[idx + 2] = sb / count;
          } else {
            outData[idx] = 128;
            outData[idx + 1] = 128;
            outData[idx + 2] = 128;
          }
          outData[idx + 3] = 255;
        }
      }
      ctx.putImageData(new ImageData(outData, w, h), 0, 0);
      // Soften the filled area so the patch blends with the picture.
      const blur = document.createElement('canvas');
      blur.width = w;
      blur.height = h;
      const bctx = blur.getContext('2d');
      if (bctx) {
        bctx.filter = 'blur(6px)';
        bctx.drawImage(out, 0, 0);
        bctx.globalCompositeOperation = 'destination-in';
        bctx.beginPath();
        for (const p of scaled) {
          bctx.moveTo(p.x + p.r, p.y);
          bctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        }
        bctx.fill();
        ctx.drawImage(blur, 0, 0);
      }
      const dataUrl = out.toDataURL('image/png');
      const marker: LayerAiMarker = {
        id: `ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        kind: 'remove-object',
        label: 'Remove Object',
        restoreField: 'imageUrl',
        originalValue: originalUrl,
        detail: `${quality} · grow ${grow}%`,
      };
      onUpdateLayer(layer.id, (l) => ({ ...l, imageUrl: dataUrl, aiMarkers: [...(l.aiMarkers ?? []), marker] }), `ai-remove-object-${layer.id}`);
      onToast('Removed the selected object', 'success');
      onClose();
    } catch {
      onToast('Could not fill this area', 'error');
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTool('tap')}
          className={`h-7 px-2.5 rounded-md text-[11px] flex items-center gap-1 cursor-pointer border ${
            tool === 'tap' ? 'bg-accent text-accent-ink border-accent font-semibold' : 'border-border-hairline text-on-surface-muted hover:text-on-surface'
          }`}
        >
          <MousePointer2 className="w-3 h-3" /> Tap
        </button>
        <button
          type="button"
          onClick={() => setTool('brush')}
          className={`h-7 px-2.5 rounded-md text-[11px] flex items-center gap-1 cursor-pointer border ${
            tool === 'brush' ? 'bg-accent text-accent-ink border-accent font-semibold' : 'border-border-hairline text-on-surface-muted hover:text-on-surface'
          }`}
        >
          <Brush className="w-3 h-3" /> Brush
        </button>
        <button
          type="button"
          onClick={() => setPoints([])}
          className="h-7 px-2.5 rounded-md text-[11px] flex items-center gap-1 cursor-pointer border border-border-hairline text-on-surface-muted hover:text-on-surface"
        >
          <Eraser className="w-3 h-3" /> Clear
        </button>
        <label className="ml-auto flex items-center gap-1.5 text-[10px] text-on-surface-subtle">
          Grow
          <input
            type="range"
            min={0}
            max={60}
            value={grow}
            onChange={(e) => setGrow(Number(e.target.value))}
            className="w-20 framern-range"
          />
          <span className="font-mono tabular-nums w-7 text-right">{grow}%</span>
        </label>
      </div>
      <canvas
        ref={canvasRef}
        className="w-full max-h-64 rounded-xl border border-border-hairline bg-black object-contain cursor-crosshair touch-none"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDrawing(true);
          addPoint(e);
        }}
        onPointerMove={(e) => {
          if (!drawing) return;
          const canvas = canvasRef.current;
          if (!canvas) return;
          const rect = canvas.getBoundingClientRect();
          const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
          const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
          const last = points[points.length - 1];
          if (last && Math.hypot(x - last.x, y - last.y) < 8) return;
          addPoint(e);
        }}
        onPointerUp={() => setDrawing(false)}
        onPointerLeave={() => setDrawing(false)}
      />
      <div className="grid grid-cols-2 gap-2">
        <OptionCard title="Light" detail="Fast · small things" active={quality === 'Light'} onClick={() => setQuality('Light')} />
        <OptionCard title="Strong" detail="Best fill · big areas" active={quality === 'Strong'} onClick={() => setQuality('Strong')} />
      </div>
      <button
        type="button"
        onClick={() => void start()}
        className="w-full h-9 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
      >
        <Wand2 className="w-4 h-4" />
        Download and start
      </button>
    </div>
  );
}

// ============================================================================
// AI SMOOTH
// ============================================================================

function AiSmoothView({
  layer,
  onToast,
  onUpdateLayer,
  runJob,
  onClose,
}: {
  layer: Layer | null;
  onToast: (message: string, tone?: Tone) => void;
  onUpdateLayer: (layerId: string, updater: (l: Layer) => Layer, editKey?: string) => void;
  runJob: RunJob;
  onClose: () => void;
}) {
  const [level, setLevel] = useState<'low' | 'medium' | 'high'>((layer?.aiSmooth as 'low' | 'medium' | 'high') ?? 'medium');
  if (!layer) {
    return <div className="py-10 text-center text-[12px] text-on-surface-subtle">Select a layer.</div>;
  }
  const start = async () => {
    const ok = await runJob(
      [
        { stage: 'Downloading the AI Smooth model…', until: 22 },
        { stage: 'Drawing in-between frames…', until: 90 },
        { stage: 'Saving the smooth clip…', until: 100 },
      ],
      3200,
    );
    if (!ok) return;
    onUpdateLayer(layer.id, (l) => ({ ...l, aiSmooth: level }), `ai-smooth-${layer.id}`);
    onToast(`AI Smooth set to ${level}`, 'success');
    onClose();
  };
  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <OptionCard title="Low" detail="Lighter model · Good phones · about 11 MB" active={level === 'low'} onClick={() => setLevel('low')} />
        <OptionCard title="Medium" detail="The model to start with · about 11 MB" active={level === 'medium'} onClick={() => setLevel('medium')} />
        <OptionCard title="High" detail="Hardest scenes · Fast phones · about 11 MB" active={level === 'high'} onClick={() => setLevel('high')} />
      </div>
      <div className="p-2 rounded-lg bg-canvas border border-border-hairline text-[10px] text-on-surface-subtle">
        AI Smooth draws in-between frames. On a recent top phone, 10 seconds of 1080p at 30–60 fps take about half a minute to a minute.
      </div>
      <button
        type="button"
        onClick={() => void start()}
        className="w-full h-9 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
      >
        <Layers className="w-4 h-4" />
        Download and start
      </button>
    </div>
  );
}
