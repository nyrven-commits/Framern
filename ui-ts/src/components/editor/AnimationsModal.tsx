import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Clock, Play, Sparkles, X } from 'lucide-react';
import {
  ANIMATIONS,
  ANIM_CATEGORIES,
  ANIM_DURATION_RANGE,
  ANIM_PHASE_LABELS,
  TRANSITIONS,
  TRANSITION_CATEGORIES,
  TRANSITION_DURATION_RANGE,
  animationsForPhase,
  getTransitionDef,
  type AnimCategory,
  type AnimPhase,
  type TransitionCategory,
} from '../../engine/animations';
import type { Layer } from '../../types/project';

const PREVIEW_EMOJI: Record<string, string> = {
  fade: '🌫️', 'slide-left': '⬅️', 'slide-right': '➡️', 'slide-up': '⬆️', 'slide-down': '⬇️',
  'zoom-in': '🔍', 'zoom-out': '🔎', pop: '🎈', bounce: '🏀', spin: '🌀', 'blur-in': '💧',
  pulse: '💓', wobble: '〰️', float: '🪶', rotate: '🔄', shake: '📳', slam: '💥', glitch: '📺',
  flicker: '💡', 'flip-3d': '🪙', 'tilt-3d': '🧊', flash: '⚡', swing: '🎯', stretch: '🧵',
};

function animPreview(animId: string): string {
  return PREVIEW_EMOJI[animId] ?? '✨';
}

const TRANSITION_ICONS: Record<TransitionCategory, string> = {
  Basic: '◇',
  Slide: '⇄',
  Wipe: '▤',
  'Zoom & Spin': '◎',
  Blur: '◌',
  'Light & Colour': '✦',
  'Shake and Glitch': '⚡',
};

export interface AnimationsModalProps {
  open: boolean;
  mode: 'animation' | 'transition';
  layer: Layer | null;
  layers: Layer[];
  initialOutId?: string | null;
  initialInId?: string | null;
  onClose: () => void;
  /** phase + animId (null = None) + duration in seconds */
  onApplyAnimation: (phase: AnimPhase, animId: string | null, durationSec: number) => void;
  /** outLayerId, inLayerId, transitionId (null = None), durationSec */
  onApplyTransition: (outLayerId: string, inLayerId: string, transitionId: string | null, durationSec: number) => void;
  onToast?: (message: string, tone?: 'info' | 'success' | 'warning') => void;
}

export function AnimationsModal({
  open,
  mode,
  layer,
  layers,
  initialOutId,
  initialInId,
  onClose,
  onApplyAnimation,
  onApplyTransition,
  onToast,
}: AnimationsModalProps) {
  // ---- Animation state ----
  const [phase, setPhase] = useState<AnimPhase>('in');
  const [category, setCategory] = useState<'All' | AnimCategory>('All');
  const [selectedAnim, setSelectedAnim] = useState<string | null>(null);
  const [duration, setDuration] = useState<number>(ANIM_DURATION_RANGE.in.default);

  // ---- Transition state ----
  const [outId, setOutId] = useState<string>('');
  const [inId, setInId] = useState<string>('');
  const [tCategory, setTCategory] = useState<'All' | TransitionCategory>('All');
  const [selectedTransition, setSelectedTransition] = useState<string | null>(null);
  const [tDuration, setTDuration] = useState<number>(TRANSITION_DURATION_RANGE.default);

  const visualLayers = useMemo(
    () => layers.filter((l) => l.kind !== 'audio' && l.kind !== 'camera' && l.kind !== 'null'),
    [layers],
  );

  // Initialize whenever the modal opens.
  useEffect(() => {
    if (!open) return;
    if (mode === 'animation' && layer) {
      const initialPhase: AnimPhase = layer.animationMeta?.out && !layer.animationMeta?.in ? 'out' : 'in';
      setPhase(initialPhase);
      setCategory('All');
      const slot = layer.animationMeta?.[initialPhase];
      setSelectedAnim(slot?.animId ?? null);
      setDuration(slot?.durationSec ?? ANIM_DURATION_RANGE[initialPhase].default);
    }
    if (mode === 'transition') {
      setOutId(initialOutId ?? '');
      setInId(initialInId ?? '');
      setTCategory('All');
      const outLayer = layers.find((l) => l.id === (initialOutId ?? ''));
      const existing = outLayer?.transitionOut;
      setSelectedTransition(existing?.id ?? null);
      setTDuration(existing?.durationSec ?? TRANSITION_DURATION_RANGE.default);
      if (!initialOutId || !initialInId) {
        // Auto-guess the closest cut pair around the playhead when caller did not pass one.
        const outs = visualLayers.filter((l) => l.visible);
        if (outs.length >= 2) {
          const sorted = [...outs].sort((a, b) => a.startSec - b.startSec);
          const a = initialOutId ? outs.find((l) => l.id === initialOutId) : sorted[0];
          if (a) {
            const b = initialInId
              ? outs.find((l) => l.id === initialInId)
              : sorted.find((l) => l.id !== a.id && l.startSec >= a.startSec) ?? sorted.find((l) => l.id !== a.id);
            setOutId(a.id);
            if (b) setInId(b.id);
          }
        }
      }
    }
  }, [open, mode, layer, initialOutId, initialInId, layers, visualLayers]);

  // Esc to close.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {mode === 'animation' && layer ? (
        <AnimationSheet
          layer={layer}
          phase={phase}
          setPhase={(p) => {
            setPhase(p);
            const slot = layer.animationMeta?.[p];
            setSelectedAnim(slot?.animId ?? null);
            setDuration(slot?.durationSec ?? ANIM_DURATION_RANGE[p].default);
            const valid = animationsForPhase(p, category);
            if (selectedAnim && !valid.some((a) => a.id === selectedAnim)) setCategory('All');
          }}
          category={category}
          setCategory={setCategory}
          selectedAnim={selectedAnim}
          setSelectedAnim={setSelectedAnim}
          duration={duration}
          setDuration={setDuration}
          onClose={onClose}
          onApply={() => {
            onApplyAnimation(phase, selectedAnim, duration);
            onClose();
          }}
        />
      ) : mode === 'transition' ? (
        <TransitionSheet
          visualLayers={visualLayers}
          outId={outId}
          inId={inId}
          setOutId={(id) => {
            setOutId(id);
            const prev = visualLayers.find((l) => l.id === id)?.transitionOut;
            setSelectedTransition(prev?.id ?? null);
            setTDuration(prev?.durationSec ?? TRANSITION_DURATION_RANGE.default);
          }}
          setInId={setInId}
          category={tCategory}
          setCategory={setTCategory}
          selected={selectedTransition}
          setSelected={setSelectedTransition}
          duration={tDuration}
          setDuration={setTDuration}
          onClose={onClose}
          onApply={() => {
            if (!outId || !inId) {
              onToast?.('Choose both clips for the transition.', 'warning');
              return;
            }
            if (outId === inId) {
              onToast?.('Choose two different clips.', 'warning');
              return;
            }
            onApplyTransition(outId, inId, selectedTransition, tDuration);
            onClose();
          }}
        />
      ) : (
        <div className="rounded-2xl bg-surface-card border border-border-strong p-6 text-[13px] text-on-surface">
          Select a visual layer first to animate it.
          <button type="button" onClick={onClose} className="ml-3 text-accent cursor-pointer">Close</button>
        </div>
      )}
    </div>
  );
}

function AnimationSheet({
  layer,
  phase,
  setPhase,
  category,
  setCategory,
  selectedAnim,
  setSelectedAnim,
  duration,
  setDuration,
  onClose,
  onApply,
}: {
  layer: Layer;
  phase: AnimPhase;
  setPhase: (p: AnimPhase) => void;
  category: 'All' | AnimCategory;
  setCategory: (c: 'All' | AnimCategory) => void;
  selectedAnim: string | null;
  setSelectedAnim: (id: string | null) => void;
  duration: number;
  setDuration: (d: number) => void;
  onClose: () => void;
  onApply: () => void;
}) {
  const range = ANIM_DURATION_RANGE[phase];
  const list = useMemo(() => animationsForPhase(phase, category), [phase, category]);
  const current = selectedAnim ? ANIMATIONS.find((a) => a.id === selectedAnim) : null;
  const previewPos = Math.sin((duration / range.max) * Math.PI) * 18;

  return (
    <div className="w-full max-w-[760px] max-h-[88vh] flex flex-col rounded-2xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-border-hairline flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="text-[14px] font-semibold text-on-surface flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-accent" />
            Animate
          </div>
          <div className="text-[11px] text-on-surface-subtle truncate">
            {layer.name} · rounds a clip in, out, or in a continuous loop
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* In / Out / Loop tabs */}
      <div className="px-4 pt-3 flex items-center gap-1.5 shrink-0">
        {(['in', 'out', 'loop'] as AnimPhase[]).map((p) => {
          const active = phase === p;
          return (
            <button
              key={p}
              type="button"
              onClick={() => setPhase(p)}
              className={`px-4 py-1.5 rounded-lg text-[12px] font-semibold cursor-pointer transition-colors ${
                active ? 'bg-accent text-accent-ink' : 'bg-canvas text-on-surface-muted hover:text-on-surface border border-border-hairline'
              }`}
            >
              {ANIM_PHASE_LABELS[p]}
            </button>
          );
        })}
        <span className="ml-auto text-[10px] font-mono text-on-surface-subtle uppercase">
          {phase === 'in' ? 'Starts the clip' : phase === 'out' ? 'Ends the clip' : 'Plays during the clip'}
        </span>
      </div>

      {/* Category chips */}
      <div className="px-4 pt-2.5 pb-2 flex items-center gap-1.5 overflow-x-auto shrink-0">
        {(['All', ...ANIM_CATEGORIES] as Array<'All' | AnimCategory>).map((c) => {
          const active = category === c;
          const has = c === 'All' || ANIMATIONS.some((a) => a.phases.includes(phase) && a.category === c);
          if (!has) return null;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap cursor-pointer border transition-colors ${
                active
                  ? 'bg-accent/15 border-accent text-accent font-semibold'
                  : 'bg-canvas border-border-hairline text-on-surface-muted hover:text-on-surface hover:border-border-strong'
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>

      {/* Animation grid */}
      <div className="flex-1 min-h-0 overflow-y-auto framern-scroll px-4 pb-3">
        <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
          <button
            type="button"
            onClick={() => setSelectedAnim(null)}
            className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
              selectedAnim === null
                ? 'bg-accent/15 border-accent'
                : 'bg-canvas border-border-hairline hover:border-border-strong'
            }`}
          >
            <div className="h-11 rounded-lg bg-surface-elevated flex items-center justify-center text-[18px] opacity-60">
              ∅
            </div>
            <div className="mt-1.5 text-[11px] font-semibold text-on-surface">None</div>
            <div className="text-[9px] text-on-surface-subtle truncate">No animation</div>
          </button>
          {list.map((a) => {
            const active = selectedAnim === a.id;
            return (
              <button
                key={a.id}
                type="button"
                onClick={() => setSelectedAnim(a.id)}
                title={a.description}
                className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                  active
                    ? 'bg-accent/15 border-accent'
                    : 'bg-canvas border-border-hairline hover:border-border-strong'
                }`}
              >
                <div className="h-11 rounded-lg bg-surface-elevated flex items-center justify-center text-[20px]">
                  {animPreview(a.id)}
                </div>
                <div className="mt-1.5 text-[11px] font-semibold text-on-surface truncate">{a.name}</div>
                <div className="text-[9px] text-on-surface-subtle truncate">
                  {typeof a.category === 'string' ? a.category : a.category[phase] ?? ''}
                </div>
              </button>
            );
          })}
          {list.length === 0 && (
            <div className="col-span-4 sm:col-span-5 py-8 text-center text-[12px] text-on-surface-subtle">
              No animations in this category for {ANIM_PHASE_LABELS[phase]}.
            </div>
          )}
        </div>
      </div>

      {/* Footer with duration and preview */}
      <div className="px-4 py-3 border-t border-border-hairline flex items-center gap-4 shrink-0 bg-canvas/40">
        <div className="w-24 h-14 rounded-lg bg-canvas border border-border-hairline flex items-center justify-center overflow-hidden shrink-0">
          <div
            className="w-10 h-7 rounded bg-accent/70 text-accent-ink text-[9px] font-bold flex items-center justify-center transition-transform"
            style={{
              transform: selectedAnim
                ? phase === 'loop'
                  ? `rotate(${(previewPos * 3).toFixed(1)}deg) scale(${(1 + Math.abs(previewPos) * 0.008).toFixed(3)})`
                  : `translateY(${(phase === 'out' ? -previewPos : previewPos) * 0.4}px) scale(${(1 - Math.abs(previewPos) * 0.004).toFixed(3)})`
                : 'none',
              opacity: current ? 0.7 + Math.abs(previewPos) * 0.015 : 0.4,
            }}
          >
            {current ? animPreview(current.id) : 'Aa'}
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-on-surface-muted flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Duration
            </span>
            <span className="font-mono text-on-surface tabular-nums">{duration.toFixed(2)} s</span>
          </div>
          <input
            type="range"
            min={range.min}
            max={range.max}
            step={0.05}
            value={duration}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="w-full framern-range"
          />
          <div className="text-[10px] text-on-surface-subtle truncate mt-0.5">
            {current ? `${current.name} — ${current.description}` : `No ${ANIM_PHASE_LABELS[phase].toLowerCase()} animation on this clip.`}
          </div>
        </div>
        <button
          type="button"
          onClick={onApply}
          disabled={phase === 'loop' && selectedAnim !== null && !current?.phases.includes('loop')}
          className="h-9 px-5 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90 disabled:opacity-40 cursor-pointer shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          Apply
        </button>
      </div>
    </div>
  );
}

function TransitionSheet({
  visualLayers,
  outId,
  inId,
  setOutId,
  setInId,
  category,
  setCategory,
  selected,
  setSelected,
  duration,
  setDuration,
  onClose,
  onApply,
}: {
  visualLayers: Layer[];
  outId: string;
  inId: string;
  setOutId: (id: string) => void;
  setInId: (id: string) => void;
  category: 'All' | TransitionCategory;
  setCategory: (c: 'All' | TransitionCategory) => void;
  selected: string | null;
  setSelected: (id: string | null) => void;
  duration: number;
  setDuration: (d: number) => void;
  onClose: () => void;
  onApply: () => void;
}) {
  const list = useMemo(
    () => TRANSITIONS.filter((t) => category === 'All' || t.category === category),
    [category],
  );
  const selectedDef = selected ? getTransitionDef(selected) ?? null : null;

  return (
    <div className="w-full max-w-[760px] max-h-[88vh] flex flex-col rounded-2xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden">
      <div className="px-4 py-3 border-b border-border-hairline flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="text-[14px] font-semibold text-on-surface flex items-center gap-2">
            <ArrowRight className="w-4 h-4 text-accent" />
            Transition
          </div>
          <div className="text-[11px] text-on-surface-subtle truncate">
            Blends Clip A into Clip B at their cut. Clips are overlapped automatically.
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Clip A -> Clip B selectors */}
      <div className="px-4 pt-3 flex items-center gap-2 shrink-0">
        <div className="flex-1 min-w-0">
          <label className="text-[9px] font-mono uppercase text-on-surface-subtle block mb-1">Clip A · Outgoing</label>
          <select
            value={outId}
            onChange={(e) => setOutId(e.target.value)}
            className="w-full h-8 px-2 rounded-lg bg-canvas border border-border-strong text-[12px] text-on-surface focus:outline-none focus:border-accent"
          >
            <option value="">Choose a clip…</option>
            {visualLayers.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.startSec.toFixed(1)}–{l.endSec.toFixed(1)}s)
              </option>
            ))}
          </select>
        </div>
        <ArrowRight className="w-4 h-4 text-accent mt-4 shrink-0" />
        <div className="flex-1 min-w-0">
          <label className="text-[9px] font-mono uppercase text-on-surface-subtle block mb-1">Clip B · Incoming</label>
          <select
            value={inId}
            onChange={(e) => setInId(e.target.value)}
            className="w-full h-8 px-2 rounded-lg bg-canvas border border-border-strong text-[12px] text-on-surface focus:outline-none focus:border-accent"
          >
            <option value="">Choose a clip…</option>
            {visualLayers
              .filter((l) => l.id !== outId)
              .map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.startSec.toFixed(1)}–{l.endSec.toFixed(1)}s)
                </option>
              ))}
          </select>
        </div>
      </div>

      {/* Categories */}
      <div className="px-4 pt-2.5 pb-2 flex items-center gap-1.5 overflow-x-auto shrink-0">
        {(['All', ...TRANSITION_CATEGORIES] as Array<'All' | TransitionCategory>).map((c) => {
          const active = category === c;
          return (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`px-2.5 py-1 rounded-full text-[11px] whitespace-nowrap cursor-pointer border transition-colors ${
                active
                  ? 'bg-accent/15 border-accent text-accent font-semibold'
                  : 'bg-canvas border-border-hairline text-on-surface-muted hover:text-on-surface hover:border-border-strong'
              }`}
            >
              {c}
            </button>
          );
        })}
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto framern-scroll px-4 pb-3">
        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => setSelected(null)}
            className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
              selected === null ? 'bg-accent/15 border-accent' : 'bg-canvas border-border-hairline hover:border-border-strong'
            }`}
          >
            <div className="h-9 rounded-lg bg-surface-elevated flex items-center justify-center text-[18px] opacity-60">∅</div>
            <div className="mt-1.5 text-[11px] font-semibold text-on-surface">None</div>
            <div className="text-[9px] text-on-surface-subtle truncate">Hard cut</div>
          </button>
          {list.map((t) => {
            const active = selected === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSelected(t.id)}
                className={`p-2.5 rounded-xl border text-left cursor-pointer transition-colors ${
                  active ? 'bg-accent/15 border-accent' : 'bg-canvas border-border-hairline hover:border-border-strong'
                }`}
              >
                <div className="h-9 rounded-lg bg-surface-elevated flex items-center justify-between px-2 text-[13px]">
                  <span className="w-3.5 h-3.5 rounded-sm bg-accent/70" />
                  <span className="text-on-surface-muted text-[12px]">{TRANSITION_ICONS[t.category]}</span>
                  <span className="w-3.5 h-3.5 rounded-sm bg-accent/35" />
                </div>
                <div className="mt-1.5 text-[11px] font-semibold text-on-surface truncate">{t.name}</div>
                <div className="text-[9px] text-on-surface-subtle truncate">
                  {t.category}{t.motionBlur ? ' · motion blur' : ''}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-4 py-3 border-t border-border-hairline flex items-center gap-4 shrink-0 bg-canvas/40">
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between text-[11px] mb-1">
            <span className="text-on-surface-muted flex items-center gap-1">
              <Clock className="w-3 h-3" />
              Duration
            </span>
            <span className="font-mono text-on-surface tabular-nums">{duration.toFixed(2)} s</span>
          </div>
          <input
            type="range"
            min={TRANSITION_DURATION_RANGE.min}
            max={TRANSITION_DURATION_RANGE.max}
            step={0.05}
            value={duration}
            disabled={selected === null}
            onChange={(e) => setDuration(Number(e.target.value))}
            className="w-full framern-range disabled:opacity-40"
          />
          <div className="text-[10px] text-on-surface-subtle truncate mt-0.5">
            {selectedDef
              ? `${selectedDef.name} · ${selectedDef.category}${selectedDef.motionBlur ? ' · motion blur' : ''}`
              : 'No transition — a plain cut between the two clips.'}
          </div>
        </div>
        <button
          type="button"
          onClick={onApply}
          className="h-9 px-5 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90 cursor-pointer shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          Apply
        </button>
      </div>
    </div>
  );
}
