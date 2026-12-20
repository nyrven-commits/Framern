import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Pause, Play } from 'lucide-react';
import type { CurveMode, EasingSpec } from '../../types/project';
import { evaluateEasingScalar, HOLD_EASING } from '../../utils/keyframes';

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

/** Re-export for convenience / backward compatibility. */
export const evaluateEasing = evaluateEasingScalar;

const PRESETS: { id: string; label: string; patch: Partial<EasingSpec> }[] = [
  { id: 'linear', label: 'Linear', patch: { mode: 'linear', p1x: 0.33, p1y: 0.33, p2x: 0.67, p2y: 0.67, overshoot: false } },
  { id: 'ease', label: 'Ease Out', patch: { mode: 'bezier', p1x: 0.22, p1y: 1.0, p2x: 0.36, p2y: 1.0, overshoot: false } },
  { id: 'inout', label: 'In-Out', patch: { mode: 'bezier', p1x: 0.65, p1y: 0.0, p2x: 0.35, p2y: 1.0, overshoot: false } },
  { id: 'overshoot', label: 'Back', patch: { mode: 'bezier', p1x: 0.34, p1y: 1.38, p2x: 0.64, p2y: 1.0, overshoot: true } },
];

const CURVE_MODES: { id: CurveMode; label: string }[] = [
  { id: 'linear', label: 'Lin' },
  { id: 'bezier', label: 'Bez' },
  { id: 'spring', label: 'Spr' },
  { id: 'steps', label: 'Stp' },
  { id: 'hold', label: 'Hold' },
];

export interface GraphSegmentBinding {
  propLabel: string;
  propPath: string;
  keyframeCount: number;
  segmentLabel?: string;
  inBounds: boolean;
  isDiscrete: boolean;
  locked: boolean;
  easing: EasingSpec;
  onJumpToSegment?: () => void;
}

export function GraphEditorPanel({
  binding,
  onChange,
  onCopyXml,
}: {
  binding: GraphSegmentBinding | null;
  onChange: (next: EasingSpec, editKey?: string) => void;
  onCopyXml: (easing: EasingSpec) => void;
}) {
  const hasSegment = Boolean(binding && binding.keyframeCount >= 2);
  const easing: EasingSpec = binding?.isDiscrete
    ? HOLD_EASING
    : binding?.easing ?? HOLD_EASING;
  const editable = Boolean(
    hasSegment && binding && !binding.isDiscrete && !binding.locked && binding.inBounds,
  );

  const svgRef = useRef<SVGSVGElement | null>(null);
  const trackDotRef = useRef<HTMLDivElement | null>(null);
  const curveDotRef = useRef<SVGCircleElement | null>(null);
  const easingRef = useRef(easing);
  easingRef.current = easing;

  const [dragging, setDragging] = useState<'p1' | 'p2' | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(true);

  const W = 264;
  const H = 114;
  const PAD_X = 20;
  const PAD_Y = 15;
  const plotW = W - PAD_X * 2;
  const plotH = H - PAD_Y * 2;

  const yMin = easing.overshoot || easing.mode === 'spring' ? -0.42 : 0;
  const yMax = easing.overshoot || easing.mode === 'spring' ? 1.42 : 1;
  const ySpan = yMax - yMin;

  const toSvg = useCallback(
    (x: number, y: number) => ({
      sx: PAD_X + x * plotW,
      sy: PAD_Y + ((yMax - y) / ySpan) * plotH,
    }),
    [plotW, plotH, yMax, ySpan],
  );

  const toSvgRef = useRef(toSvg);
  toSvgRef.current = toSvg;

  const fromClient = useCallback(
    (clientX: number, clientY: number) => {
      const rect = svgRef.current?.getBoundingClientRect();
      if (!rect || rect.width === 0 || rect.height === 0) return { x: 0.5, y: 0.5 };
      const svgX = ((clientX - rect.left) / rect.width) * W;
      const svgY = ((clientY - rect.top) / rect.height) * H;
      const x = clamp((svgX - PAD_X) / plotW, 0, 1);
      const yRaw = yMax - ((svgY - PAD_Y) / plotH) * ySpan;
      const y = clamp(yRaw, easing.overshoot ? -0.42 : 0, easing.overshoot ? 1.42 : 1);
      return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
    },
    [easing.overshoot, plotW, plotH, yMax, ySpan],
  );

  useEffect(() => {
    if (!dragging || !editable) return;
    const onMove = (e: PointerEvent) => {
      const pt = fromClient(e.clientX, e.clientY);
      if (dragging === 'p1') {
        onChange({ ...easingRef.current, p1x: pt.x, p1y: pt.y }, 'graph-p1');
      } else {
        onChange({ ...easingRef.current, p2x: pt.x, p2y: pt.y }, 'graph-p2');
      }
    };
    const onUp = () => setDragging(null);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [dragging, editable, fromClient, onChange]);

  // Imperative rAF preview dot loop (zero React re-renders per frame)
  useEffect(() => {
    if (!previewPlaying || !hasSegment) return;
    let raf = 0;
    const cycleMs = 1750;
    const moveMs = 1150;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = (now - startTime) % cycleMs;
      const t = Math.min(1, elapsed / moveMs);
      const y = evaluateEasingScalar(t, easingRef.current);

      if (trackDotRef.current) {
        const pct = 12 + y * 76;
        trackDotRef.current.style.left = `${clamp(pct, 2, 98)}%`;
      }
      if (curveDotRef.current) {
        const pt = toSvgRef.current(t, y);
        curveDotRef.current.setAttribute('cx', pt.sx.toFixed(1));
        curveDotRef.current.setAttribute('cy', pt.sy.toFixed(1));
      }

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [previewPlaying, hasSegment]);

  const curvePath = useMemo(() => {
    if (easing.mode === 'hold') {
      const s = toSvg(0, 0);
      const corner = toSvg(1, 0);
      const e = toSvg(1, 1);
      return `M ${s.sx} ${s.sy} L ${corner.sx} ${corner.sy} L ${e.sx} ${e.sy}`;
    }
    if (easing.mode === 'linear') {
      const s = toSvg(0, 0);
      const e = toSvg(1, 1);
      return `M ${s.sx} ${s.sy} L ${e.sx} ${e.sy}`;
    }
    if (easing.mode === 'bezier') {
      const s = toSvg(0, 0);
      const p1 = toSvg(easing.p1x, easing.p1y);
      const p2 = toSvg(easing.p2x, easing.p2y);
      const e = toSvg(1, 1);
      return `M ${s.sx} ${s.sy} C ${p1.sx} ${p1.sy}, ${p2.sx} ${p2.sy}, ${e.sx} ${e.sy}`;
    }
    if (easing.mode === 'steps') {
      const n = Math.max(2, easing.stepsCount);
      const pts: string[] = [];
      for (let i = 0; i < n; i++) {
        const x0 = i / n;
        const x1 = (i + 1) / n;
        const y = i / (n - 1);
        const a = toSvg(x0, y);
        const b = toSvg(x1, y);
        pts.push(i === 0 ? `M ${a.sx} ${a.sy}` : `L ${a.sx} ${a.sy}`);
        pts.push(`L ${b.sx} ${b.sy}`);
      }
      return pts.join(' ');
    }
    const samples = 52;
    const pts: string[] = [];
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const y = evaluateEasingScalar(t, easing);
      const p = toSvg(t, clamp(y, yMin, yMax));
      pts.push(i === 0 ? `M ${p.sx} ${p.sy}` : `L ${p.sx} ${p.sy}`);
    }
    return pts.join(' ');
  }, [easing, toSvg, yMin, yMax]);

  const zeroLine = toSvg(0, 0);
  const oneLine = toSvg(1, 1);
  const p1Pt = toSvg(easing.p1x, easing.p1y);
  const p2Pt = toSvg(easing.p2x, easing.p2y);

  const readoutText =
    easing.mode === 'bezier'
      ? `${easing.p1x.toFixed(2)}, ${easing.p1y.toFixed(2)}, ${easing.p2x.toFixed(2)}, ${easing.p2y.toFixed(2)}`
      : easing.mode === 'spring'
      ? `K:${easing.stiffness} D:${easing.damping}`
      : easing.mode === 'steps'
      ? `${easing.stepsCount} steps`
      : easing.mode === 'linear'
      ? 'Linear'
      : 'Hold';

  return (
    <div className="border-t border-border-hairline bg-sidebar p-3 shrink-0">
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-[11px] font-semibold tracking-wide text-on-surface uppercase whitespace-nowrap">
            Graph Editor
          </span>
          {hasSegment && (
            <button
              type="button"
              onClick={() => setPreviewPlaying((p) => !p)}
              title={previewPlaying ? 'Pause easing preview' : 'Play easing preview'}
              data-tip="Loops a visual dot motion preview demonstrating the active easing curve."
              data-tip-cat="Graph Editor"
              className="w-4 h-4 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface cursor-pointer shrink-0"
            >
              {previewPlaying ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
            </button>
          )}
        </div>
        <div className="flex items-center rounded bg-surface-card border border-border-hairline p-0.5 shrink-0">
          {CURVE_MODES.map((mode) => (
            <button
              key={mode.id}
              type="button"
              disabled={!editable}
              onClick={() => onChange({ ...easing, mode: mode.id })}
              data-tip-title={`Easing Curve: ${mode.label}`}
              data-tip={`Applies ${mode.label} interpolation between the two keyframes surrounding the playhead.`}
              data-tip-cat="Graph Editor"
              className={`px-1.5 py-0.5 rounded text-[9px] font-mono cursor-pointer transition-colors disabled:opacity-35 disabled:cursor-not-allowed ${
                easing.mode === mode.id && hasSegment
                  ? 'bg-accent text-accent-ink font-semibold'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      {/* Active property & segment readout */}
      <div className="flex items-center justify-between gap-2 mb-2 text-[10px] font-mono">
        <span className="text-on-surface-muted truncate">
          {binding ? binding.propLabel : 'No property selected'}
        </span>
        {binding && hasSegment && (
          <span className="text-on-surface-subtle tabular-nums shrink-0 flex items-center gap-1">
            {binding.locked && <Lock className="w-2.5 h-2.5 text-warning" />}
            {binding.segmentLabel}
          </span>
        )}
      </div>

      {/* Empty / Muted Hint State when < 2 keyframes on active track */}
      {!hasSegment ? (
        <div className="h-[146px] rounded-md bg-canvas border border-dashed border-border-strong flex flex-col items-center justify-center text-center px-4 gap-1.5">
          <span className="text-[11px] font-medium text-on-surface-muted">
            {!binding
              ? 'Select an Inspector property'
              : binding.keyframeCount === 0
              ? `${binding.propLabel} is static`
              : `1 keyframe on ${binding.propLabel}`}
          </span>
          <span className="text-[10px] text-on-surface-subtle leading-relaxed">
            {!binding
              ? 'Click any parameter row in the Inspector to inspect and isolate its curve.'
              : 'Add at least 2 keyframes on this property track to shape its easing segment.'}
          </span>
        </div>
      ) : (
        <>
          {/* Interactive SVG Curve Canvas */}
          <div className="relative">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${W} ${H}`}
              className={`w-full h-[114px] rounded-md bg-canvas border border-border-hairline touch-none select-none ${
                editable ? '' : 'opacity-60'
              }`}
            >
              {(easing.overshoot || easing.mode === 'spring') && (
                <>
                  <rect
                    x={PAD_X}
                    y={0}
                    width={plotW}
                    height={Math.max(0, oneLine.sy)}
                    fill="var(--accent)"
                    opacity="0.06"
                  />
                  <rect
                    x={PAD_X}
                    y={zeroLine.sy}
                    width={plotW}
                    height={Math.max(0, H - zeroLine.sy)}
                    fill="var(--accent)"
                    opacity="0.06"
                  />
                  <text x={PAD_X + 3} y={Math.max(9, oneLine.sy - 4)} fontSize="7" fill="var(--on-surface-subtle)" fontFamily="monospace">
                    100%+
                  </text>
                  <text x={PAD_X + 3} y={Math.min(H - 3, zeroLine.sy + 9)} fontSize="7" fill="var(--on-surface-subtle)" fontFamily="monospace">
                    &lt;0%
                  </text>
                </>
              )}

              <rect
                x={PAD_X}
                y={oneLine.sy}
                width={plotW}
                height={Math.max(1, zeroLine.sy - oneLine.sy)}
                fill="none"
                stroke="var(--border-strong)"
                strokeDasharray="2 3"
                strokeWidth="0.9"
              />

              {[0.25, 0.5, 0.75].map((f) => {
                const vx = PAD_X + f * plotW;
                const hy = toSvg(0, f).sy;
                return (
                  <React.Fragment key={f}>
                    <line x1={vx} y1={oneLine.sy} x2={vx} y2={zeroLine.sy} stroke="var(--border-hairline)" strokeWidth="1" />
                    <line x1={PAD_X} y1={hy} x2={W - PAD_X} y2={hy} stroke="var(--border-hairline)" strokeWidth="1" />
                  </React.Fragment>
                );
              })}

              <line
                x1={zeroLine.sx}
                y1={zeroLine.sy}
                x2={oneLine.sx}
                y2={oneLine.sy}
                stroke="var(--border-strong)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />

              {easing.mode === 'bezier' && (
                <>
                  <line x1={zeroLine.sx} y1={zeroLine.sy} x2={p1Pt.sx} y2={p1Pt.sy} stroke="var(--on-surface-subtle)" strokeWidth="1.2" />
                  <line x1={oneLine.sx} y1={oneLine.sy} x2={p2Pt.sx} y2={p2Pt.sy} stroke="var(--on-surface-subtle)" strokeWidth="1.2" />
                </>
              )}

              <path d={curvePath} fill="none" stroke="var(--accent)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />

              <circle
                ref={curveDotRef}
                cx={zeroLine.sx}
                cy={zeroLine.sy}
                r="3.5"
                fill="var(--color-success, #34d399)"
                stroke="var(--canvas)"
                strokeWidth="1"
                className="pointer-events-none"
              />

              <circle cx={zeroLine.sx} cy={zeroLine.sy} r="3" fill="var(--on-surface)" />
              <circle cx={oneLine.sx} cy={oneLine.sy} r="3" fill="var(--on-surface)" />

              {easing.mode === 'bezier' && editable && (
                <>
                  <circle
                    cx={p1Pt.sx}
                    cy={p1Pt.sy}
                    r={dragging === 'p1' ? 6.5 : 5.5}
                    fill="var(--canvas)"
                    stroke="var(--accent)"
                    strokeWidth="2.2"
                    className="cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setDragging('p1');
                    }}
                  >
                    <title>P1 ({easing.p1x}, {easing.p1y})</title>
                  </circle>
                  <circle
                    cx={p2Pt.sx}
                    cy={p2Pt.sy}
                    r={dragging === 'p2' ? 6.5 : 5.5}
                    fill="var(--accent)"
                    stroke="var(--canvas)"
                    strokeWidth="1.6"
                    className="cursor-grab active:cursor-grabbing"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      setDragging('p2');
                    }}
                  >
                    <title>P2 ({easing.p2x}, {easing.p2y})</title>
                  </circle>
                </>
              )}
            </svg>

            {/* Out-of-bounds or discrete overlay hint */}
            {binding && !binding.inBounds && (
              <div className="absolute inset-0 rounded-md bg-canvas/75 flex flex-col items-center justify-center gap-1.5 text-center px-3">
                <span className="text-[10px] font-mono text-on-surface-muted">
                  Playhead outside keyframe segment
                </span>
                {binding.onJumpToSegment && (
                  <button
                    type="button"
                    onClick={binding.onJumpToSegment}
                    className="px-2 py-0.5 rounded bg-accent text-accent-ink text-[10px] font-semibold cursor-pointer hover:opacity-90"
                  >
                    Jump to Segment
                  </button>
                )}
              </div>
            )}
            {binding && binding.inBounds && binding.isDiscrete && (
              <div className="absolute bottom-1.5 left-1.5 right-1.5 rounded bg-sidebar/90 border border-border-strong px-2 py-0.5 text-[9px] font-mono text-on-surface-subtle text-center">
                Discrete property · Hold interpolation locked
              </div>
            )}
          </div>

          {/* Live Animated Ball Easing Preview Track */}
          <div className="mt-2 h-5 rounded bg-canvas border border-border-hairline relative flex items-center overflow-hidden" title="Live easing motion preview">
            <span className="absolute left-[12%] top-1 bottom-1 w-px bg-border-strong" />
            <span className="absolute left-[88%] top-1 bottom-1 w-px bg-border-strong" />
            <span className="absolute left-[12%] right-[12%] h-px bg-border-hairline" />
            <div
              ref={trackDotRef}
              className="w-2.5 h-2.5 rounded-full bg-accent border border-canvas absolute -translate-x-1/2 pointer-events-none"
              style={{ left: '12%' }}
            />
            <span className="absolute right-1.5 text-[9px] font-mono text-on-surface-subtle pointer-events-none tabular-nums">
              {readoutText}
            </span>
          </div>

          {/* Quick Presets */}
          <div className="mt-2 grid grid-cols-4 gap-1">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={!editable}
                onClick={() => onChange({ ...easing, ...p.patch })}
                className="py-1 rounded bg-surface-card border border-border-hairline hover:border-border-strong text-[10px] text-on-surface-muted hover:text-on-surface disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Controls & Copy XML Easing */}
          <div className="mt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              {easing.mode === 'bezier' && (
                <label className={`flex items-center gap-1.5 text-[11px] text-on-surface-muted whitespace-nowrap ${editable ? 'cursor-pointer' : 'opacity-40 cursor-not-allowed'}`}>
                  <input
                    type="checkbox"
                    disabled={!editable}
                    checked={easing.overshoot}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      onChange({
                        ...easing,
                        overshoot: checked,
                        p1y: checked && easing.p1y <= 1 ? 1.28 : clamp(easing.p1y, checked ? -0.42 : 0, checked ? 1.42 : 1),
                        p2y: clamp(easing.p2y, checked ? -0.42 : 0, checked ? 1.42 : 1),
                      });
                    }}
                    className="accent-[var(--accent)]"
                  />
                  Overshoot
                </label>
              )}
              {easing.mode === 'spring' && (
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-on-surface-subtle">
                  <span>K</span>
                  <input
                    type="range"
                    min={80}
                    max={420}
                    disabled={!editable}
                    value={easing.stiffness}
                    onChange={(e) => onChange({ ...easing, stiffness: Number(e.target.value) }, 'graph-k')}
                    className="w-12 framern-range"
                  />
                  <span>D</span>
                  <input
                    type="range"
                    min={6}
                    max={40}
                    disabled={!editable}
                    value={easing.damping}
                    onChange={(e) => onChange({ ...easing, damping: Number(e.target.value) }, 'graph-d')}
                    className="w-12 framern-range"
                  />
                </div>
              )}
              {easing.mode === 'steps' && (
                <div className="flex items-center gap-1.5 text-[10px] font-mono text-on-surface-subtle">
                  <span>Steps {easing.stepsCount}</span>
                  <input
                    type="range"
                    min={2}
                    max={12}
                    disabled={!editable}
                    value={easing.stepsCount}
                    onChange={(e) => onChange({ ...easing, stepsCount: Number(e.target.value) }, 'graph-steps')}
                    className="w-16 framern-range"
                  />
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => onCopyXml(easing)}
              className="text-[10px] font-mono text-on-surface-muted hover:text-on-surface border border-border-strong rounded px-1.5 py-0.5 whitespace-nowrap cursor-pointer hover:bg-surface-elevated transition-colors"
            >
              Copy XML Easing
            </button>
          </div>
        </>
      )}
    </div>
  );
}
