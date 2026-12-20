import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Brush,
  Box,
  Camera,
  Captions,
  Check,
  ClipboardPaste,
  Copy,
  Download,
  Eraser,
  Film,
  Folder,
  Hand,
  Image as ImageIcon,
  Layers,
  Maximize2,
  Minus,
  MousePointer2,
  Music,
  Paintbrush,
  PenTool,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Settings,
  Shapes,
  Sliders,
  Sparkles,
  Square,
  Trash2,
  Type,
  Undo2,
  Wand2,
  X,
  Zap,
  Crosshair,
} from 'lucide-react';
import type {
  AnimatableValue,
  BlendMode,
  CameraOptions,
  EasingSpec,
  EffectCatalogItem,
  EffectCategory,
  EffectItem,
  EffectParamSchema,
  EffectParamValue,
  ElementAddTab,
  FreehandStroke,
  InspectorTab,
  Layer,
  LayerAiMarker,
  LayerKind,
  LayerShapeData,
} from '../types/project';
import {
  applyAnimationToLayer,
  applyTransition,
  evaluateTransition,
  findCutPairAtTime,
  findTransitionAtTime,
  layerCanAnimate,
  type AnimPhase,
} from '../engine/animations';
import { estimateMasterLevels, getLayerVolume, markBeatsForLayer } from '../engine/audioEffects';
import {
  SHAPES,
  SHAPE_BY_ID,
  SHAPE_CATEGORIES,
  SHAPE_PALETTE,
  createShapeData,
  shapeInnerMarkup,
  strokePathD,
  vectorPathD,
  type ShapeCategory,
} from '../data/shapes';
import { fontStack } from '../data/fonts';
import { AnimationsModal } from '../components/editor/AnimationsModal';
import {
  AddAudioTab,
  AudioInspectorPanel,
  MasterLevelMeter,
  type NewAudioLayerPayload,
} from '../components/editor/AudioPanel';
import { AiToolsModal, type AiToolId } from '../components/editor/AiToolsModal';
import { TextEditorModal } from '../components/editor/TextEditorModal';
import {
  DEFAULT_EASING,
  DEFAULT_LAYER_PROPS,
  EFFECT_CATALOG,
  EFFECT_CATEGORIES,
  STUDIO_ASSETS,
} from '../data/mockData';
import { formatSmpteTimecode, mockBridge, engineBridge, isNativeEngine } from '../engine/bridge';
import {
  buildDefaultEffectParams,
  buildEffectParamsFromPreset,
  evaluateEffectsFrame,
  getCatalogItem,
  isParamVisible,
} from '../engine/effectsEngine';
import { renderEffectOverlays, type PlacedOverlay } from '../engine/fxCanvas';
import { useApp } from '../context/AppContext';
import { BrandLockup, ProjectThumbnail } from '../components/BrandLogo';
import { ToggleSwitch } from '../components/OverlayKit';
import { StudioColorPicker } from '../components/ui/StudioOverlays';
import {
  CameraInspectorPanel,
  DEFAULT_CAMERA_OPTIONS,
} from '../components/editor/CameraInspectorPanel';
import { ProjectSettingsModal } from '../components/editor/ProjectSettingsModal';
import {
  GraphEditorPanel,
  type GraphSegmentBinding,
} from '../components/editor/GraphEditorPanel';
import { InspectorParamRow } from '../components/editor/InspectorParamRow';
import {
  TimelinePanel,
  type PlayheadZone,
  type TimelineImperativeHandle,
} from '../components/editor/TimelinePanel';
import {
  PROP_PATHS,
  deleteKeyframeInTrack,
  effectEnabledPath,
  effectHasKeyframes,
  effectIntensityPath,
  effectParamPath,
  ensureLayerPropertyTracks,
  getActiveSegment,
  getLayerAnimatedPropertyTracks,
  getLayerAnimatedSnapshot,
  getLayerDuration,
  getPropertyMeta,
  getPropertyTrack,
  getPropertyValueType,
  isDiscreteValueType,
  localToSceneTime,
  moveKeyframeInTrack,
  resolveParentTransformDelta,
  sceneToLocalTime,
  setTrackValueAtTime,
  splitPropertyTracks,
  syncLegacyKeyframesFromTracks,
  tabHasKeyframes,
  toggleKeyframeAtTime,
  updateKeyframeEasingInTrack,
} from '../utils/keyframes';

type ToolId = 'select' | 'pen' | 'brush' | 'text' | 'anchor' | 'hand';

const TOOL_ITEMS: { id: ToolId; key: string; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'select', key: 'V', label: 'Select Tool', icon: MousePointer2 },
  { id: 'pen', key: 'P', label: 'Vector Pen', icon: PenTool },
  { id: 'brush', key: 'B', label: 'Freehand Brush', icon: Paintbrush },
  { id: 'text', key: 'T', label: 'Text Tool', icon: Type },
  { id: 'anchor', key: 'Y', label: 'Anchor Pivot', icon: Crosshair },
  { id: 'hand', key: 'H', label: 'Hand Pan', icon: Hand },
];

const BLEND_MODES: { value: BlendMode; label: string }[] = [
  { value: 'normal', label: 'Normal' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'difference', label: 'Difference' },
];

function clamp(v: number, min: number, max: number) {
  return Math.max(min, Math.min(max, v));
}

function hexToRgba(hex: string, alpha: number): string {
  const a = clamp(alpha, 0, 1).toFixed(2);
  let h = (hex || '#000000').trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (h.length === 8) h = h.slice(0, 6);
  const n = parseInt(h, 16);
  if (h.length !== 6 || !Number.isFinite(n)) return `rgba(0,0,0,${a})`;
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function sanitizeSvgInner(raw: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const match = raw.match(/<svg[^>]*>([\s\S]*?)<\/svg>/i);
  const inner = match ? match[1] : raw;
  const cleaned = inner
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
  return cleaned.trim() ? cleaned : null;
}

function ShapeLayerVisual({ layer }: { layer: Layer }) {
  const shape = layer.shape;
  const strokes = layer.strokes ?? [];
  const w = Math.max(8, Math.round(shape?.width ?? 220));
  const h = Math.max(8, Math.round(shape?.height ?? 140));
  const fill = shape?.fill ?? '#7B61FF';
  const stroke = shape?.stroke ?? '#FFFFFF';
  const sw = shape?.strokeWidth ?? 0;

  if (strokes.length > 0) {
    return (
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className="block select-none pointer-events-none overflow-visible"
      >
        {strokes.map((s, i) => {
          const d = strokePathD(s.points);
          if (s.tool === 'fill') {
            return <path key={i} d={`${d} Z`} fill={s.color} opacity={s.opacity} />;
          }
          const isEraser = s.tool === 'eraser';
          return (
            <path
              key={i}
              d={d}
              fill="none"
              stroke={isEraser ? '#10121a' : s.color}
              strokeWidth={s.size}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={isEraser ? Math.max(0.35, s.opacity) : s.opacity}
            />
          );
        })}
      </svg>
    );
  }

  if (!shape) return null;

  if (shape.type === 'svg') {
    return (
      <svg
        width={w}
        height={h}
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid meet"
        className="block select-none pointer-events-none"
        dangerouslySetInnerHTML={{ __html: shape.svgMarkup ?? '' }}
      />
    );
  }

  if (shape.type === 'vector') {
    const pts = shape.points ?? [];
    return (
      <svg
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className="block select-none pointer-events-none overflow-visible"
      >
        <path
          d={vectorPathD(pts, Boolean(shape.closed))}
          fill={shape.closed ? fill : 'none'}
          stroke={stroke}
          strokeWidth={Math.max(1, shape.strokeWidth ?? 3)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {pts.length > 0 && pts.length < 64 && (
          <>
            {pts.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={2.6} fill={stroke} opacity={0.85} />
            ))}
          </>
        )}
      </svg>
    );
  }

  let inner = shapeInnerMarkup(shape.type, shape.params ?? {}, w, h);
  const rc = Math.max(0, Math.min(shape.roundCorners ?? 0, Math.min(w, h) / 2));
  if (rc > 0 && shape.type === 'rect') {
    inner = inner.replace(/rx="[^"]*"/, `rx="${rc}"`);
  }
  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      className="block select-none pointer-events-none"
      style={{ borderRadius: rc > 0 ? `${rc}px` : undefined, overflow: rc > 0 ? 'hidden' : 'visible' }}
    >
      <g
        fill={fill}
        stroke={sw > 0 ? stroke : 'none'}
        strokeWidth={sw > 0 ? sw : undefined}
        strokeLinejoin="round"
        dangerouslySetInnerHTML={{ __html: inner }}
      />
    </svg>
  );
}

function computePlayheadZone(t: number, layer: Layer | undefined): PlayheadZone | null {
  if (!layer) return null;
  if (t < layer.startSec) return 'left';
  if (t > layer.endSec) return 'right';
  return 'inside';
}

function AddEffectModal({
  open,
  onClose,
  onAddEffect,
}: {
  open: boolean;
  onClose: () => void;
  onAddEffect: (item: EffectCatalogItem) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | 'Beat Reactive' | EffectCategory>('All');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EFFECT_CATALOG.filter((item) => {
      if (category === 'Beat Reactive') {
        if (!item.isBeatReactive) return false;
      } else if (category !== 'All' && item.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.slug ?? '').toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        Boolean(item.presets?.some((preset) => preset.name.toLowerCase().includes(q)))
      );
    });
  }, [query, category]);

  if (!open) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[140] bg-black/80 flex items-center justify-center p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Add Effect Browser"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[820px] max-h-[82vh] rounded-xl bg-surface-card border border-border-strong shadow-2xl editor-glass overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-border-hairline flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-accent" />
            <h2 className="text-[15px] font-semibold text-on-surface">Add Effect</h2>
            <span className="text-[11px] font-mono text-on-surface-subtle tabular-nums">
              {EFFECT_CATALOG.length} active · Beat-reactive & {EFFECT_CATEGORIES.length} categories
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close effect browser"
            className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-border-hairline flex items-center gap-3 shrink-0">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-on-surface-subtle absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search effects by name, slug, category, preset, or ID (e.g. beatshake, typewriter)..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-sidebar border border-border-strong text-[13px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none focus:border-accent"
            />
          </div>
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-[12px] text-on-surface-muted hover:text-on-surface cursor-pointer whitespace-nowrap"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex-1 min-h-0 flex overflow-hidden">
          <div className="w-[186px] shrink-0 border-r border-border-hairline bg-sidebar overflow-y-auto framern-scroll p-2 space-y-0.5">
            {(['All', 'Beat Reactive', ...EFFECT_CATEGORIES] as const).map((cat) => {
              const count =
                cat === 'All'
                  ? EFFECT_CATALOG.length
                  : cat === 'Beat Reactive'
                  ? EFFECT_CATALOG.filter((c) => Boolean(c.isBeatReactive)).length
                  : EFFECT_CATALOG.filter((c) => c.category === cat).length;
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`w-full px-2.5 py-1.5 rounded-md text-left text-[12px] flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    active
                      ? 'bg-accent text-accent-ink font-semibold'
                      : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
                  }`}
                >
                  <span className="truncate flex items-center gap-1.5">
                    {cat === 'Beat Reactive' && <Zap className="w-3 h-3 shrink-0" />}
                    <span className="truncate">{cat}</span>
                  </span>
                  <span className={`text-[10px] font-mono tabular-nums ${active ? 'opacity-80' : 'text-on-surface-subtle'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto framern-scroll p-4">
            {filtered.length === 0 ? (
              <div className="h-44 flex flex-col items-center justify-center text-center gap-2">
                <p className="text-[13px] font-medium text-on-surface">No matching effects</p>
                <p className="text-[12px] text-on-surface-subtle">Try another search term or category.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                {filtered.map((item) => {
                  const isHovered = hoveredId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setHoveredId(item.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => {
                        onAddEffect(item);
                        onClose();
                      }}
                      className="text-left p-3 rounded-lg bg-sidebar border border-border-hairline hover:border-border-strong hover:bg-surface-elevated transition-colors cursor-pointer flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-on-surface truncate">
                            {item.name}
                          </div>
                          <div className="text-[10px] font-mono text-on-surface-subtle truncate">
                            {item.category}
                            {item.since ? ` · ${item.since}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {item.isBeatReactive && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded border border-amber-400/45 text-amber-300 bg-amber-500/10 font-mono uppercase">
                              Beat
                            </span>
                          )}
                          {item.native && (
                            <span className="text-[9px] px-1.5 py-0.5 rounded border border-sky-400/40 text-sky-300 bg-sky-500/10 font-mono uppercase">
                              Native
                            </span>
                          )}
                          <span
                            className={`text-[10px] px-1.5 py-0.5 rounded border whitespace-nowrap shrink-0 font-mono ${
                              item.status === 'implemented'
                                ? 'border-success/40 text-success bg-success/10'
                                : 'border-border-strong text-on-surface-subtle bg-surface-card'
                            }`}
                          >
                            {item.status === 'implemented' ? 'Active' : 'Catalog'}
                          </span>
                        </div>
                      </div>

                      <div
                        className="h-10 rounded border border-border-hairline bg-canvas flex items-center justify-center overflow-hidden"
                        aria-hidden="true"
                      >
                        <div
                          className="w-6 h-6 rounded border border-on-surface/50 transition-transform duration-150"
                          style={{
                            transform: isHovered
                              ? item.category === '3D'
                                ? 'perspective(120px) rotateY(28deg) scale(1.06)'
                                : item.category === 'Distortion / Warp'
                                ? 'skewX(-12deg) scale(1.08)'
                                : 'scale(1.12)'
                              : 'none',
                            filter: isHovered && item.category === 'Blur' ? 'blur(1.5px)' : 'none',
                            background: isHovered ? 'var(--accent-muted)' : 'transparent',
                          }}
                        />
                      </div>

                      <p className="text-[11px] text-on-surface-muted line-clamp-2 leading-relaxed">
                        {item.description}
                      </p>
                      <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-on-surface-subtle">
                        <span className="truncate">{item.slug ?? item.id}</span>
                        <span className="shrink-0">
                          {item.paramSchemas?.length ?? 0} params
                          {item.presets && item.presets.length > 0 ? ` · ${item.presets.length} presets` : ''}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function EditorPage() {
  const {
    activeProject,
    previousWorkspacePage,
    navigate,
    updateActiveProject,
    undo,
    redo,
    canUndo,
    canRedo,
    copiedStyle,
    copyStyle,
    copyEffects,
    perfMode,
    setPerfMode,
    activePropertyId,
    setActivePropertyId,
    toggleLockedProp,
    isPropLocked,
    toast,
  } = useApp();

  const [tool, setTool] = useState<ToolId>('select');
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    activeProject.scene.layers[1]?.id ?? activeProject.scene.layers[0]?.id ?? null,
  );
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('transform');
  const [addElementOpen, setAddElementOpen] = useState(false);
  const [addElementTab, setAddElementTab] = useState<ElementAddTab>('shapes');
  const [effectModalOpen, setEffectModalOpen] = useState(false);
  const [projectSettingsOpen, setProjectSettingsOpen] = useState(false);
  const [animModal, setAnimModal] = useState<{ open: boolean; mode: 'animation' | 'transition' }>({
    open: false,
    mode: 'animation',
  });
  const [aiTool, setAiTool] = useState<AiToolId | null>(null);
  const [textEditorOpen, setTextEditorOpen] = useState(false);
  const [drawColor, setDrawColor] = useState('#FFD23F');
  const [drawSize, setDrawSize] = useState(5);
  const [shapeCat, setShapeCat] = useState<'All' | ShapeCategory>('All');

  const [playing, setPlaying] = useState(false);
  const [beatSnap, setBeatSnap] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [activeCamOnly, setActiveCamOnly] = useState(true);
  const [fxDraft, setFxDraft] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(activeProject.title);

  // Two-mode timeline & strict keyframe selection state
  const [expandedLayerIds, setExpandedLayerIds] = useState<Record<string, boolean>>({});
  const [focusActiveOnly, setFocusActiveOnly] = useState(false);
  const [selectedKeyframe, setSelectedKeyframe] = useState<{
    layerId: string;
    propPath: string;
    kfId: string;
  } | null>(null);
  const [uiPlayheadSec, setUiPlayheadSec] = useState(1.8);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const trackAreaRef = useRef<HTMLDivElement | null>(null);
  const timelineRef = useRef<TimelineImperativeHandle | null>(null);
  const frameHudRef = useRef<HTMLDivElement | null>(null);
  const stageFrameRef = useRef<HTMLDivElement | null>(null);
  const fxOverlayCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Imperative refs for 60fps interpolated canvas preview during playback/scrub
  const previewBgRef = useRef<HTMLDivElement | null>(null);
  const previewFogRef = useRef<HTMLDivElement | null>(null);
  const previewCamBadgeRef = useRef<HTMLSpanElement | null>(null);
  const stageLayerRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const previewTextRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const previewLayerBorderRef = useRef<HTMLDivElement | null>(null);
  const previewLayerCoordsRef = useRef<HTMLDivElement | null>(null);
  const previewRgbLeftRef = useRef<HTMLDivElement | null>(null);
  const previewRgbRightRef = useRef<HTMLDivElement | null>(null);
  const previewVignetteRef = useRef<HTMLDivElement | null>(null);
  const previewFlashOverlayRef = useRef<HTMLDivElement | null>(null);
  const previewScanlinesRef = useRef<HTMLDivElement | null>(null);
  const previewGrainRef = useRef<HTMLDivElement | null>(null);

  const playheadRef = useRef(1.8);
  const lastUiSyncRef = useRef(0);
  const prevZoneRef = useRef<PlayheadZone | null>(null);
  const playingRef = useRef(playing);
  playingRef.current = playing;
  const activeCamOnlyRef = useRef(activeCamOnly);
  activeCamOnlyRef.current = activeCamOnly;
  const fxDraftRef = useRef(fxDraft);
  fxDraftRef.current = fxDraft;
  const spaceHeldRef = useRef(false);

  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const frameSizeRef = useRef({ w: 0, h: 0 });

  // Tahap 1: keep native D3D11 viewport in sync with the preview slot,
  // scaled by devicePixelRatio so rendering matches physical pixels.
  useEffect(() => {
    if (!isNativeEngine) return undefined;
    const el = stageFrameRef.current;
    if (!el) return undefined;
    const dpr =
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;

    const updateViewport = () => {
      const rect = el.getBoundingClientRect();
      const x = Math.round(rect.left * dpr);
      const y = Math.round(rect.top * dpr);
      const w = Math.max(1, Math.round(rect.width * dpr));
      const h = Math.max(1, Math.round(rect.height * dpr));
      void engineBridge.engineSetViewport(x, y, w, h, true);
      void engineBridge.engineRender();
    };

    const observer = new ResizeObserver(() => {
      updateViewport();
    });
    observer.observe(el);
    // Inisialisasi awal.
    updateViewport();

    // Cleanup: saat keluar halaman Editor atau komponen unmount,
    // sembunyikan child HWND native (visible=false, ukuran 0).
    return () => {
      void engineBridge.engineSetViewport(0, 0, 0, 0, false);
      observer.disconnect();
    };
  }, [isNativeEngine]);

  // Tahap 1: sembunyikan child HWND saat ada modal yang menutupi area stage,
  // lalu tampilkan kembali saat modal tertutup.
  const stageCoveredByModal =
    effectModalOpen ||
    projectSettingsOpen ||
    animModal.open ||
    aiTool !== null ||
    textEditorOpen ||
    editingTitle;
  useEffect(() => {
    if (!isNativeEngine) return undefined;
    void engineBridge.engineSetViewport(0, 0, 0, 0, !stageCoveredByModal);
    // Jika stage tidak tertutup, render ulang agar gradient terlihat lagi.
    if (!stageCoveredByModal) {
      void engineBridge.engineRender();
    }
  }, [isNativeEngine, stageCoveredByModal]);

  // Tahap 1: render ulang native D3D11 saat playhead, perfMode, atau ukuran
  // viewport berubah (mis. saat scrub timeline atau ganti mode editing/showcase).
  const prevPlayheadRef = useRef<number>(playheadRef.current);
  const prevPerfModeRef = useRef<string>(perfMode);
  const prevViewportRef = useRef<{ w: number; h: number } | null>(null);

  // Tahap 1: inisialisasi engine native (D3D11) ke HWND webview Tauri.
  // HWND diambil langsung di sisi Rust (engine_init(window)), tidak melalui JS.
  // Hanya ketika VITE_ENGINE_MODE=native; di mode mock dilewati.
  useEffect(() => {
    if (!isNativeEngine) return undefined;
    let mounted = true;
    (async () => {
      if (!mounted) return;
      await engineBridge.engineInit();
    })();
    return () => {
      mounted = false;
    };
  }, [isNativeEngine]);

  const layers = activeProject.scene.layers;
  const bookmarks = activeProject.scene.bookmarks ?? [];
  const bpm = activeProject.scene.bpm ?? 128;
  const bookmarksRef = useRef<number[]>(bookmarks);
  bookmarksRef.current = bookmarks;
  const bpmRef = useRef<number>(bpm);
  bpmRef.current = bpm;
  const durationSec = Math.max(2, activeProject.scene.durationSec || 10);
  const fps = activeProject.scene.fps || 60;

  // Tahap 1: render ulang native D3D11 saat playhead, perfMode, atau ukuran
  // viewport berubah (mis. saat scrub timeline atau ganti mode editing/showcase).
  useEffect(() => {
    if (!isNativeEngine) return undefined;
    const curPlayhead = playheadRef.current;
    const curPerf = perfMode;
    const el = stageFrameRef.current;
    const dpr =
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const rect = el ? el.getBoundingClientRect() : null;
    const curViewport = rect
      ? { w: Math.round(rect.width * dpr), h: Math.round(rect.height * dpr) }
      : null;
    const changed =
      curPlayhead !== prevPlayheadRef.current ||
      curPerf !== prevPerfModeRef.current ||
      (curViewport && prevViewportRef.current
        ? curViewport.w !== prevViewportRef.current.w ||
          curViewport.h !== prevViewportRef.current.h
        : curViewport !== null && prevViewportRef.current === null);
    if (changed) {
      prevPlayheadRef.current = curPlayhead;
      prevPerfModeRef.current = curPerf;
      prevViewportRef.current = curViewport ?? null;
      void engineBridge.engineSetPlayhead(curPlayhead / durationSec);
      void engineBridge.engineSetPerfMode(curPerf === 'showcase');
      void engineBridge.engineRender();
    }
  }, [isNativeEngine, playheadRef.current, perfMode, durationSec]);

  // Keep selected layer null when unselected, or resolve active layer
  const selectedLayer: Layer | undefined = useMemo(() => {
    if (selectedLayerId === null) return undefined;
    const found = layers.find((l) => l.id === selectedLayerId);
    return found ? ensureLayerPropertyTracks(found) : undefined;
  }, [layers, selectedLayerId]);

  const clearSelection = useCallback(() => {
    setSelectedLayerId(null);
    setActivePropertyId(null);
    setSelectedKeyframe(null);
  }, [setActivePropertyId]);

  const selectedLayerRef = useRef<Layer | undefined>(selectedLayer);
  selectedLayerRef.current = selectedLayer;
  const layersRef = useRef<Layer[]>(layers);
  layersRef.current = layers;

  // Auto-select an informative default property on initial load / layer change
  useEffect(() => {
    if (!selectedLayer) return;
    if (!activePropertyId || activePropertyId.layerId !== selectedLayer.id) {
      const animated = getLayerAnimatedPropertyTracks(selectedLayer);
      const defaultPath =
        animated[0]?.propPath ??
        (selectedLayer.kind === 'camera' ? PROP_PATHS.camZoom : PROP_PATHS.x);
      setActivePropertyId({ layerId: selectedLayer.id, propPath: defaultPath });
      setSelectedKeyframe(null);
    }
  }, [selectedLayer?.id, activePropertyId?.layerId, setActivePropertyId, selectedLayer]);

  const [playheadZone, setPlayheadZone] = useState<PlayheadZone | null>(() =>
    computePlayheadZone(playheadRef.current, selectedLayer),
  );
  prevZoneRef.current = playheadZone;

  const syncZoneForTime = useCallback((t: number, layer: Layer | undefined) => {
    const nextZone = computePlayheadZone(t, layer);
    if (nextZone !== prevZoneRef.current) {
      prevZoneRef.current = nextZone;
      setPlayheadZone(nextZone);
    }
  }, []);

  const applyCanvasPreview = useCallback((sceneTimeSec: number) => {
    const layer = selectedLayerRef.current;
    const allLayers = layersRef.current;
    const camOnly = activeCamOnlyRef.current;
    const isFxDraft = fxDraftRef.current;

    // Camera live interpolated snapshot
    const camLayer =
      layer?.kind === 'camera'
        ? layer
        : allLayers.find((l) => l.kind === 'camera' && l.visible);
    if (camLayer) {
      const camSnap = getLayerAnimatedSnapshot(ensureLayerPropertyTracks(camLayer), sceneTimeSec);
      const opts = camSnap.cameraOptions;
      const zoomScale = clamp(1200 / Math.max(400, opts.zoomDistance), 0.72, 1.65);
      const dofDelta = Math.abs(opts.focusDistance - opts.zoomDistance);
      const dofBlurPx =
        camOnly && opts.depthOfField
          ? Math.min(6, (dofDelta / 600) * (opts.blurStrength / 28) * 2.2)
          : 0;
      const fogRange = Math.max(100, opts.fogFar - opts.fogNear);
      const fogOpacity = camOnly ? clamp((1 - fogRange / 3600) * 0.42, 0.04, 0.42) : 0;

      if (previewBgRef.current) {
        previewBgRef.current.style.transform = camOnly ? `scale(${zoomScale.toFixed(3)})` : 'scale(1)';
        previewBgRef.current.style.filter = dofBlurPx > 0.15 ? `blur(${dofBlurPx.toFixed(2)}px)` : '';
      }
      if (previewFogRef.current) {
        previewFogRef.current.style.background = `radial-gradient(circle at center, transparent 22%, ${opts.fogColor} 100%)`;
        previewFogRef.current.style.opacity = String(fogOpacity);
      }
      if (previewCamBadgeRef.current) {
        previewCamBadgeRef.current.textContent = camOnly
          ? `CAM · ${opts.viewAngle.toFixed(1)}° · ${Math.round(opts.zoomDistance)}px`
          : `DEFAULT VIEW · Camera Frustum (${opts.viewAngle.toFixed(1)}°)`;
      }
    }

    let maxVignette = 0;
    let vignetteColor = '#000000';
    let maxFlash = 0;
    let flashColor = '#ffffff';
    let maxScanlines = 0;
    let maxGrain = 0;
    const placedOverlays: PlacedOverlay[] = [];

    // Sync every visible visual layer on canvas with timeline [startSec, endSec] + keyframe + AbsentMotion effects at 60fps
    for (const item of allLayers) {
      if (!item.visible || item.kind === 'audio' || item.kind === 'camera' || item.kind === 'null') {
        continue;
      }
      const el = stageLayerRefs.current[item.id];
      if (!el) continue;

      const isSelected = layer?.id === item.id;
      const inClip = sceneTimeSec >= item.startSec - 0.001 && sceneTimeSec <= item.endSec + 0.001;
      const ensuredItem = ensureLayerPropertyTracks(item);
      const snap = getLayerAnimatedSnapshot(ensuredItem, sceneTimeSec);
      const p = snap.properties;
      const parentDelta = resolveParentTransformDelta(ensuredItem, allLayers, sceneTimeSec);
      const baseText =
        item.textContent ?? (item.kind === 'text' ? 'FRAMERN' : item.name.toUpperCase());

      const fxState = evaluateEffectsFrame(snap.effects, {
        sceneTimeSec,
        localTimeSec: sceneToLocalTime(sceneTimeSec, ensuredItem),
        clipDurationSec: getLayerDuration(ensuredItem),
        bookmarks: bookmarksRef.current,
        bpm: bpmRef.current,
        isFxDraft,
        baseText,
      });

      const trans = evaluateTransition(ensuredItem, sceneTimeSec, {
        width: frameSizeRef.current.w || 620,
        height: frameSizeRef.current.h || 360,
      });
      const opacityMul = fxState.opacityMul * (trans?.opacityMul ?? 1);
      const brightnessMul = fxState.brightnessMul * (trans?.brightnessMul ?? 1);
      const contrastMul = fxState.contrastMul * (trans?.contrastMul ?? 1);
      const blurTotalPx = fxState.blurPx + (trans?.blurPx ?? 0);
      const clipPathFinal = fxState.clipPath || trans?.clipPath || '';
      const maskImageFinal = fxState.maskImage || trans?.maskImage || '';

      const totalX = p.x + parentDelta.dx + fxState.dx + (trans?.dx ?? 0);
      const totalY = p.y + parentDelta.dy + fxState.dy + (trans?.dy ?? 0);
      const totalScale = Math.max(
        2,
        p.scale * parentDelta.scaleMul * (trans?.scaleMul ?? 1) + fxState.dScale,
      );
      const totalRot = p.rotation + parentDelta.dRot + fxState.dRotation + (trans?.rotDelta ?? 0);
      const ax = item.anchorX ?? 50;
      const ay = item.anchorY ?? 50;

      el.style.transformOrigin = `${ax}% ${ay}%`;
      el.style.transform = `translate(calc(-50% + ${totalX.toFixed(1)}px), calc(-50% + ${totalY.toFixed(1)}px)) perspective(900px) rotateX(${fxState.rotX.toFixed(1)}deg) rotateY(${fxState.rotY.toFixed(1)}deg) skewX(${fxState.skewX.toFixed(1)}deg) skewY(${fxState.skewY.toFixed(1)}deg) scale(${(totalScale / 100).toFixed(3)}) rotate(${totalRot.toFixed(1)}deg) rotateZ(${fxState.rotZ.toFixed(1)}deg)`;
      el.style.mixBlendMode = p.blendMode;

      const cssFilters = [
        `brightness(${((1 + p.exposure * 0.01) * brightnessMul).toFixed(3)})`,
        `contrast(${(p.contrast * contrastMul).toFixed(0)}%)`,
        `saturate(${(p.saturation * fxState.saturateMul).toFixed(0)}%)`,
      ];
      if (fxState.grayscalePct > 0.5) cssFilters.push(`grayscale(${fxState.grayscalePct.toFixed(0)}%)`);
      if (Math.abs(fxState.hueRotateDeg) > 0.5) cssFilters.push(`hue-rotate(${fxState.hueRotateDeg.toFixed(1)}deg)`);
      if (fxState.invertPct > 0.5) cssFilters.push(`invert(${fxState.invertPct}%)`);
      if (fxState.sepiaPct > 0.5) cssFilters.push(`sepia(${fxState.sepiaPct}%)`);
      if (blurTotalPx > 0.1) cssFilters.push(`blur(${blurTotalPx.toFixed(1)}px)`);
      if (fxState.dropShadowGlow) cssFilters.push(fxState.dropShadowGlow);
      el.style.filter = cssFilters.join(' ');

      // Mask / clip / feathered edges
      el.style.clipPath = clipPathFinal;
      if (maskImageFinal) {
        el.style.maskImage = maskImageFinal;
        el.style.webkitMaskImage = maskImageFinal;
        el.style.maskSize = '100% 100%';
        el.style.webkitMaskSize = '100% 100%';
        el.style.maskRepeat = 'no-repeat';
        el.style.webkitMaskRepeat = 'no-repeat';
      } else if (fxState.featherPx > 0.2) {
        const f = clamp(fxState.featherPx, 0.5, 60);
        const softMask = `linear-gradient(to right, transparent 0, #000 ${f.toFixed(1)}px, #000 calc(100% - ${f.toFixed(1)}px), transparent 100%), linear-gradient(to bottom, transparent 0, #000 ${f.toFixed(1)}px, #000 calc(100% - ${f.toFixed(1)}px), transparent 100%)`;
        el.style.maskImage = softMask;
        el.style.webkitMaskImage = softMask;
        el.style.maskSize = '100% 100%';
        el.style.webkitMaskSize = '100% 100%';
        el.style.maskRepeat = 'no-repeat';
        el.style.webkitMaskRepeat = 'no-repeat';
        el.style.maskComposite = 'intersect';
        el.style.setProperty('-webkit-mask-composite', 'source-in');
      } else {
        el.style.maskImage = '';
        el.style.webkitMaskImage = '';
        el.style.removeProperty('-webkit-mask-composite');
      }

      if (!inClip && !isSelected) {
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
        el.style.pointerEvents = 'none';
      } else {
        const finalOpacity = inClip
          ? (p.opacity / 100) * opacityMul
          : (p.opacity / 100) * opacityMul * 0.28;
        el.style.opacity = String(clamp(finalOpacity, 0, 1));
        el.style.visibility = 'visible';
        el.style.pointerEvents = 'auto';
      }

      if (inClip) {
        if (fxState.vignetteAlpha > maxVignette) {
          maxVignette = fxState.vignetteAlpha;
          vignetteColor = fxState.vignetteColor;
        }
        if (fxState.flashAlpha > maxFlash) {
          maxFlash = fxState.flashAlpha;
          flashColor = fxState.flashColor;
        }
        if (trans?.flashAlpha && trans.flashColor && trans.flashAlpha > maxFlash) {
          maxFlash = trans.flashAlpha;
          flashColor = trans.flashColor;
        }
        maxScanlines = Math.max(maxScanlines, fxState.scanlinesAlpha);
        maxGrain = Math.max(maxGrain, fxState.grainAlpha);
      }

      const textEl = previewTextRefs.current[item.id];
      if (textEl) {
        const displayLabel = fxState.displayTextOverride ?? baseText;
        if (textEl.textContent !== displayLabel) textEl.textContent = displayLabel;
        textEl.style.letterSpacing = fxState.letterSpacingPx
          ? `${fxState.letterSpacingPx.toFixed(1)}px`
          : item.textStyle?.letterSpacing
          ? `${item.textStyle.letterSpacing}px`
          : '';
        textEl.style.lineHeight =
          fxState.lineHeightMul !== 1
            ? String(fxState.lineHeightMul.toFixed(3))
            : item.textStyle?.lineHeight
            ? String(item.textStyle.lineHeight)
            : '';
        if (fxState.fontWeightOverride) {
          textEl.style.fontWeight = String(fxState.fontWeightOverride);
        } else if (item.textStyle) {
          textEl.style.fontWeight = String(item.textStyle.fontWeight);
        } else {
          textEl.style.fontWeight = '';
        }
        const shadowBase = item.textStyle?.shadow ? ['0 2px 8px rgba(0, 0, 0, 0.85)'] : [];
        textEl.style.textShadow = [...shadowBase, ...fxState.textShadowExtra].join(', ');
      }

      if (inClip && fxState.overlays.length > 0) {
        const frameEl = stageFrameRef.current;
        if (frameEl) {
          const fr = frameEl.getBoundingClientRect();
          const lr = el.getBoundingClientRect();
          const z = Math.max(0.05, zoomRef.current);
          const rect = {
            x: (lr.left - fr.left) / z,
            y: (lr.top - fr.top) / z,
            w: lr.width / z,
            h: lr.height / z,
          };
          for (const spec of fxState.overlays) {
            placedOverlays.push({ spec: { ...spec, layerId: item.id }, rect });
          }
        }
      }

      if (isSelected) {
        const rgbOffset = Math.min(18, fxState.rgbSplitPx);
        const displayLabel = fxState.displayTextOverride ?? baseText;

        if (previewLayerBorderRef.current) {
          previewLayerBorderRef.current.style.borderWidth = `${Math.max(1, p.borderWidth).toFixed(1)}px`;
          previewLayerBorderRef.current.style.borderStyle = inClip ? 'solid' : 'dashed';
          previewLayerBorderRef.current.style.borderColor = p.borderWidth === 0 ? 'var(--accent)' : p.borderColor;
          previewLayerBorderRef.current.style.borderRadius = `${p.borderRadius.toFixed(1)}px`;
        }
        if (previewLayerCoordsRef.current) {
          previewLayerCoordsRef.current.textContent = `${Math.round(totalX)}, ${Math.round(totalY)} · ${Math.round(totalScale)}%`;
        }
        if (previewRgbLeftRef.current && previewRgbRightRef.current) {
          const visible = rgbOffset > 0.3;
          const ang = (fxState.rgbSplitAngle * Math.PI) / 180;
          const ox = Math.cos(ang) * rgbOffset;
          const oy = Math.sin(ang) * rgbOffset;
          previewRgbLeftRef.current.style.opacity = visible ? '1' : '0';
          previewRgbRightRef.current.style.opacity = visible ? '1' : '0';
          previewRgbLeftRef.current.style.transform = `translate(${(-ox).toFixed(2)}px, ${(-oy).toFixed(2)}px)`;
          previewRgbRightRef.current.style.transform = `translate(${ox.toFixed(2)}px, ${oy.toFixed(2)}px)`;
          if (previewRgbLeftRef.current.textContent !== displayLabel) {
            previewRgbLeftRef.current.textContent = displayLabel;
          }
          if (previewRgbRightRef.current.textContent !== displayLabel) {
            previewRgbRightRef.current.textContent = displayLabel;
          }
        }
      }
    }

    const overlayCanvas = fxOverlayCanvasRef.current;
    if (overlayCanvas) {
      const size = frameSizeRef.current;
      const fw = size.w > 0 ? size.w : 620;
      const fh = size.h > 0 ? size.h : 360;
      renderEffectOverlays(
        overlayCanvas,
        placedOverlays,
        fw,
        fh,
        Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1),
        sceneTimeSec,
      );
    }

    if (previewVignetteRef.current) {
      previewVignetteRef.current.style.opacity = maxVignette > 0 ? '1' : '0';
      previewVignetteRef.current.style.background = `radial-gradient(circle at center, transparent 42%, ${hexToRgba(vignetteColor, maxVignette)} 100%)`;
    }
    if (previewFlashOverlayRef.current) {
      previewFlashOverlayRef.current.style.opacity = maxFlash.toFixed(3);
      previewFlashOverlayRef.current.style.backgroundColor = flashColor;
    }
    if (previewScanlinesRef.current) {
      previewScanlinesRef.current.style.opacity = maxScanlines.toFixed(3);
    }
    if (previewGrainRef.current) {
      previewGrainRef.current.style.opacity = maxGrain.toFixed(3);
    }
  }, []);

  const applyPlayhead = useCallback(
    (nextSec: number, isPlaying = playingRef.current, forceUiSync = false) => {
      const clamped = clamp(nextSec, 0, durationSec);
      playheadRef.current = clamped;
      timelineRef.current?.updatePlayhead(clamped, isPlaying);
      if (frameHudRef.current) {
        const meta = mockBridge.tickPreviewFrame(clamped, fps);
        frameHudRef.current.textContent = `Frame ${meta.frameIndex} · ${meta.renderMs.toFixed(1)} ms`;
      }
      applyCanvasPreview(clamped);
      syncZoneForTime(clamped, selectedLayerRef.current);

      const now = performance.now();
      if (forceUiSync || !isPlaying || now - lastUiSyncRef.current >= 110) {
        lastUiSyncRef.current = now;
        setUiPlayheadSec(clamped);
      }
    },
    [durationSec, fps, applyCanvasPreview, syncZoneForTime],
  );

  // Sync discrete timeline/HUD/preview readouts when layer, duration, fps, or playing changes
  useEffect(() => {
    const clamped = clamp(playheadRef.current, 0, durationSec);
    playheadRef.current = clamped;
    timelineRef.current?.updatePlayhead(clamped, playing);
    if (frameHudRef.current) {
      const meta = mockBridge.tickPreviewFrame(clamped, fps);
      frameHudRef.current.textContent = `Frame ${meta.frameIndex} · ${meta.renderMs.toFixed(1)} ms`;
    }
    applyCanvasPreview(clamped);
    syncZoneForTime(clamped, selectedLayer);
    if (!playing) setUiPlayheadSec(clamped);
  }, [selectedLayer, durationSec, fps, playing, layers, activeCamOnly, fxDraft, applyCanvasPreview, syncZoneForTime]);

  // Adapt inspector tab automatically when switching layer kinds
  useEffect(() => {
    if (!selectedLayer) return;
    const kind = selectedLayer.kind;
    if (kind === 'camera') {
      if (inspectorTab !== 'camera' && inspectorTab !== 'transform' && inspectorTab !== 'effects') {
        setInspectorTab('camera');
      }
    } else if (inspectorTab === 'camera') {
      setInspectorTab('transform');
    }
    if (inspectorTab === 'audio' && kind !== 'audio' && kind !== 'video') {
      setInspectorTab('transform');
    }
    if (inspectorTab === 'shape' && kind !== 'shape') {
      setInspectorTab('transform');
    }
  }, [selectedLayer?.id, selectedLayer?.kind, inspectorTab]);

  const prevProjectIdRef = useRef(activeProject.id);
  useEffect(() => {
    setTitleDraft(activeProject.title);
    if (prevProjectIdRef.current !== activeProject.id) {
      prevProjectIdRef.current = activeProject.id;
      setSelectedLayerId(
        activeProject.scene.layers[1]?.id ?? activeProject.scene.layers[0]?.id ?? null,
      );
      setSelectedKeyframe(null);
    } else if (
      selectedLayerId !== null &&
      !activeProject.scene.layers.some((l) => l.id === selectedLayerId)
    ) {
      clearSelection();
    }
  }, [activeProject.id, activeProject.title, activeProject.scene.layers, selectedLayerId, clearSelection]);

  // Smooth requestAnimationFrame playback loop
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const next = playheadRef.current + dt;
      applyPlayhead(next >= durationSec ? 0 : next, true, false);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, durationSec, applyPlayhead]);

  // Layer mutation helpers
  const mutateLayer = useCallback(
    (layerId: string, updater: (layer: Layer) => Layer, editKey?: string) => {
      updateActiveProject(
        (proj) => ({
          ...proj,
          scene: {
            ...proj.scene,
            layers: proj.scene.layers.map((l) => (l.id === layerId ? updater(l) : l)),
          },
        }),
        { editKey },
      );
    },
    [updateActiveProject],
  );

  // Strict per-property value update (0 KFs -> static value only; >=1 KFs -> auto-insert/update KF on THAT track only)
  const setLayerPropValue = useCallback(
    (layerId: string, propPath: string, value: AnimatableValue, editKey?: string) => {
      if (isPropLocked(layerId, propPath)) return;
      mutateLayer(
        layerId,
        (l) => {
          const localTime = sceneToLocalTime(playheadRef.current, l);
          return setTrackValueAtTime(l, propPath, localTime, value, DEFAULT_EASING);
        },
        editKey,
      );
    },
    [isPropLocked, mutateLayer],
  );

  // Toggle keyframe strictly on a single property path at layer-local time
  const handleToggleKeyframe = useCallback(
    (layerId: string, propPath: string) => {
      const layer = layersRef.current.find((l) => l.id === layerId);
      if (!layer || layer.locked || isPropLocked(layerId, propPath)) return;
      const localTime = sceneToLocalTime(playheadRef.current, layer);
      const meta = getPropertyMeta(propPath, layer);

      let resultAction: 'added' | 'removed' = 'added';
      let createdId: string | undefined;

      mutateLayer(layerId, (l) => {
        const res = toggleKeyframeAtTime(l, propPath, localTime, DEFAULT_EASING);
        resultAction = res.action;
        createdId = res.keyframeId;
        return res.layer;
      });

      setActivePropertyId({ layerId, propPath });
      if (resultAction === 'added' && createdId) {
        setSelectedKeyframe({ layerId, propPath, kfId: createdId });
        toast(`Added keyframe on ${meta.label} (+${localTime.toFixed(2)}s)`);
      } else {
        setSelectedKeyframe(null);
        toast(`Removed keyframe on ${meta.label}`, 'info');
      }
    },
    [isPropLocked, mutateLayer, setActivePropertyId, toast],
  );

  const SAMPLE_IMAGE_POOL = useMemo(
    () => [
      STUDIO_ASSETS.thumbPosterFrame,
      STUDIO_ASSETS.thumbKineticOpener,
      STUDIO_ASSETS.thumbChromaticReel,
      STUDIO_ASSETS.thumb3dCamera,
    ],
    [],
  );

  const getPremiereTier = (kind: LayerKind): 0 | 1 => {
    return kind === 'audio' ? 1 : 0; // Unified Visual/Text/Media (V) on top, Audio (A) below
  };

  const addLayer = useCallback(
    (name: string, kind: LayerKind, customImageUrl?: string) => {
      const start = Number(clamp(playheadRef.current, 0, Math.max(0, durationSec - 2)).toFixed(2));
      const end = Number(clamp(start + 4, start + 0.5, durationSec).toFixed(2));
      const existingImageCount = layers.filter((l) => l.kind === 'image').length;
      const resolvedImageUrl =
        kind === 'image'
          ? customImageUrl ?? SAMPLE_IMAGE_POOL[existingImageCount % SAMPLE_IMAGE_POOL.length]
          : customImageUrl;

      const newLayer: Layer = {
        id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name,
        kind,
        imageUrl: resolvedImageUrl,
        textContent: kind === 'text' ? 'FRAMERN' : undefined,
        visible: true,
        locked: false,
        startSec: start,
        endSec: end,
        keyframes: [],
        propertyTracks: {},
        properties: { ...DEFAULT_LAYER_PROPS },
        effects: [],
        cameraOptions: kind === 'camera' ? { ...DEFAULT_CAMERA_OPTIONS } : undefined,
      };
      const newTier = getPremiereTier(kind);
      updateActiveProject((proj) => {
        const list = [...proj.scene.layers];
        // Insert at the top of the matching Premiere tier (0: Text/Overlays, 1: Media, 2: Audio)
        let insertIdx = list.findIndex((l) => getPremiereTier(l.kind) >= newTier);
        if (insertIdx === -1) insertIdx = list.length;
        list.splice(insertIdx, 0, newLayer);
        return {
          ...proj,
          scene: {
            ...proj.scene,
            layers: list,
          },
        };
      });
      setSelectedLayerId(newLayer.id);
      setActivePropertyId({
        layerId: newLayer.id,
        propPath: kind === 'camera' ? PROP_PATHS.camZoom : PROP_PATHS.x,
      });
      if (kind === 'camera') setInspectorTab('camera');
      setAddElementOpen(false);
      toast(`Added layer "${name}"`);
    },
    [durationSec, layers, SAMPLE_IMAGE_POOL, updateActiveProject, setActivePropertyId, toast],
  );

  /** Inserts a prepared layer at the top of its timeline tier (visual/text on top, audio below). */
  const insertLayerAtTopTier = useCallback(
    (layer: Layer) => {
      updateActiveProject((proj) => {
        const list = [...proj.scene.layers];
        const tier = getPremiereTier(layer.kind);
        let insertIdx = list.findIndex((l) => getPremiereTier(l.kind) >= tier);
        if (insertIdx === -1) insertIdx = list.length;
        list.splice(insertIdx, 0, layer);
        return { ...proj, scene: { ...proj.scene, layers: list } };
      });
      setSelectedLayerId(layer.id);
      setActivePropertyId({ layerId: layer.id, propPath: PROP_PATHS.x });
      return layer;
    },
    [updateActiveProject, setActivePropertyId],
  );

  const handleAddLayers = useCallback(
    (newLayers: Layer[]) => {
      if (newLayers.length === 0) return;
      updateActiveProject((proj) => {
        const list = [...proj.scene.layers];
        let insertIdx = list.findIndex((l) => getPremiereTier(l.kind) >= 0);
        if (insertIdx === -1) insertIdx = list.length;
        list.splice(insertIdx, 0, ...newLayers);
        return { ...proj, scene: { ...proj.scene, layers: list } };
      });
      setSelectedLayerId(newLayers[0].id);
    },
    [updateActiveProject],
  );

  const addShapeLayer = useCallback(
    (type: string) => {
      const def = SHAPE_BY_ID[type];
      if (!def) return;
      const start = Number(clamp(playheadRef.current, 0, Math.max(0, durationSec - 2)).toFixed(2));
      const end = Number(clamp(start + 4, start + 0.5, durationSec).toFixed(2));
      const data = createShapeData(type) as LayerShapeData;
      const layer: Layer = {
        id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: def.name,
        kind: 'shape',
        visible: true,
        locked: false,
        startSec: start,
        endSec: Math.max(start + 0.5, end),
        keyframes: [],
        propertyTracks: {},
        properties: { ...DEFAULT_LAYER_PROPS },
        effects: [],
        shape: { ...data, fill: '#7B61FF', stroke: '#FFFFFF', strokeWidth: 2 },
      };
      insertLayerAtTopTier(layer);
      setInspectorTab('shape');
      setAddElementOpen(false);
      toast(`Added ${def.name}`);
    },
    [durationSec, insertLayerAtTopTier, toast],
  );

  const handleAddAudio = useCallback(
    (payload: NewAudioLayerPayload) => {
      const start = Number(clamp(playheadRef.current, 0, Math.max(0, durationSec - 0.5)).toFixed(2));
      const dur = Math.max(0.5, payload.audioDurationSec ?? 4);
      const end = Number(Math.min(durationSec, start + dur).toFixed(2));
      const layer: Layer = {
        id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: payload.name || 'Audio Clip',
        kind: 'audio',
        visible: true,
        locked: false,
        startSec: start,
        endSec: Math.max(start + 0.5, end),
        keyframes: [],
        propertyTracks: {},
        properties: { ...DEFAULT_LAYER_PROPS },
        effects: [],
        volume: 100,
        audioUrl: payload.audioUrl,
        audioName: payload.audioName,
        audioDurationSec: payload.audioDurationSec,
        ttsText: payload.ttsText,
      };
      insertLayerAtTopTier(layer);
      setInspectorTab('audio');
      setAddElementOpen(false);
      toast(`Added audio "${layer.name}"`);
    },
    [durationSec, insertLayerAtTopTier, toast],
  );

  const handleSvgImport = useCallback(
    (file: File | undefined) => {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const raw = typeof reader.result === 'string' ? reader.result : '';
        const inner = sanitizeSvgInner(raw);
        if (!inner) {
          toast('Could not read that SVG file', 'error');
          return;
        }
        const start = Number(clamp(playheadRef.current, 0, Math.max(0, durationSec - 2)).toFixed(2));
        const end = Number(clamp(start + 4, start + 0.5, durationSec).toFixed(2));
        const layer: Layer = {
          id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          name: file.name.replace(/\.svg$/i, '') || 'SVG Import',
          kind: 'shape',
          visible: true,
          locked: false,
          startSec: start,
          endSec: Math.max(start + 0.5, end),
          keyframes: [],
          propertyTracks: {},
          properties: { ...DEFAULT_LAYER_PROPS },
          effects: [],
          shape: {
            type: 'svg',
            width: 200,
            height: 140,
            roundCorners: 0,
            params: {},
            svgMarkup: inner,
            fill: '#FFFFFF',
            stroke: '#FFFFFF',
            strokeWidth: 0,
          },
        };
        insertLayerAtTopTier(layer);
        setInspectorTab('shape');
        setAddElementOpen(false);
        toast(`Imported ${file.name} as a shape`, 'success');
      };
      reader.onerror = () => toast('Could not read that SVG file', 'error');
      reader.readAsText(file);
    },
    [durationSec, insertLayerAtTopTier, toast],
  );

  const openAi = useCallback((tool: AiToolId) => {
    setAddElementOpen(false);
    setAiTool(tool);
  }, []);

  const handleRestoreAiMarker = useCallback(
    (layerId: string, marker: LayerAiMarker) => {
      if (!marker.restoreField || marker.originalValue === undefined) return;
      const field = marker.restoreField;
      mutateLayer(
        layerId,
        (l) => ({
          ...l,
          [field]: marker.originalValue,
          aiMarkers: (l.aiMarkers ?? []).filter((m) => m.id !== marker.id),
        }),
        `ai-restore-${marker.id}`,
      );
      toast('Restored the original', 'success');
    },
    [mutateLayer, toast],
  );

  const handleDismissAiMarker = useCallback(
    (layerId: string, markerId: string) => {
      mutateLayer(layerId, (l) => ({
        ...l,
        aiMarkers: (l.aiMarkers ?? []).filter((m) => m.id !== markerId),
      }));
    },
    [mutateLayer],
  );

  const runMarkBeats = useCallback(
    async (layer: Layer) => {
      const res = await markBeatsForLayer(layer, bpmRef.current, bookmarksRef.current);
      if (res.beats.length > 0) {
        updateActiveProject((proj) => {
          const set = new Set<number>((proj.scene.bookmarks ?? []).map((b) => Number(b.toFixed(2))));
          for (const b of res.beats) set.add(Number(b.toFixed(2)));
          const next = [...set].sort((a, b) => a - b);
          bookmarksRef.current = next;
          return { ...proj, scene: { ...proj.scene, bookmarks: next } };
        });
      }
      toast(res.message, res.tone);
    },
    [updateActiveProject, toast],
  );

  const deleteLayer = useCallback(
    (layerId: string) => {
      if (layers.length <= 1) {
        toast('Scene must contain at least one layer', 'warning');
        return;
      }
      updateActiveProject((proj) => ({
        ...proj,
        scene: {
          ...proj.scene,
          layers: proj.scene.layers.filter((l) => l.id !== layerId),
        },
      }));
      if (layerId === selectedLayerId) {
        clearSelection();
      }
      toast('Removed layer', 'info');
    },
    [layers.length, updateActiveProject, selectedLayerId, clearSelection, toast],
  );

  const moveLayerOrder = useCallback(
    (layerId: string, dir: -1 | 1) => {
      updateActiveProject((proj) => {
        const list = [...proj.scene.layers];
        const idx = list.findIndex((l) => l.id === layerId);
        if (idx < 0) return proj;
        const myTier = getPremiereTier(list[idx].kind);
        let nextIdx = idx + dir;
        while (
          nextIdx >= 0 &&
          nextIdx < list.length &&
          getPremiereTier(list[nextIdx].kind) !== myTier
        ) {
          nextIdx += dir;
        }
        if (nextIdx < 0 || nextIdx >= list.length) return proj;
        const [item] = list.splice(idx, 1);
        list.splice(nextIdx, 0, item);
        return { ...proj, scene: { ...proj.scene, layers: list } };
      });
    },
    [updateActiveProject],
  );

  const handleTrimLeft = useCallback(() => {
    if (!selectedLayer || selectedLayer.locked) return;
    const t = playheadRef.current;
    if (t >= selectedLayer.endSec - 0.25) {
      toast('Playhead is too close to the clip out-point', 'warning');
      return;
    }
    const nextStart = Number(clamp(t, 0, selectedLayer.endSec - 0.25).toFixed(2));
    mutateLayer(selectedLayer.id, (l) => ({ ...l, startSec: nextStart }));
    toast(`Trimmed left edge to ${formatSmpteTimecode(nextStart, fps)}`, 'info');
  }, [selectedLayer, mutateLayer, toast, fps]);

  const handleTrimRight = useCallback(() => {
    if (!selectedLayer || selectedLayer.locked) return;
    const t = playheadRef.current;
    if (t <= selectedLayer.startSec + 0.25) {
      toast('Playhead is too close to the clip in-point', 'warning');
      return;
    }
    const nextEnd = Number(clamp(t, selectedLayer.startSec + 0.25, durationSec).toFixed(2));
    mutateLayer(selectedLayer.id, (l) => ({ ...l, endSec: nextEnd }));
    toast(`Trimmed right edge to ${formatSmpteTimecode(nextEnd, fps)}`, 'info');
  }, [selectedLayer, durationSec, mutateLayer, toast, fps]);

  const handleSplitAtPlayhead = useCallback(() => {
    if (!selectedLayer || selectedLayer.locked) return;
    const t = playheadRef.current;
    if (t <= selectedLayer.startSec + 0.2 || t >= selectedLayer.endSec - 0.2) {
      toast('Move playhead inside the selected clip to split', 'warning');
      return;
    }
    const splitTime = Number(t.toFixed(2));
    const { leftTracks, rightTracks } = splitPropertyTracks(selectedLayer, splitTime);
    const fxIdMap = new Map<string, string>();
    const rightEffects = selectedLayer.effects.map((e) => {
      const nextId = `fx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      fxIdMap.set(e.instanceId, nextId);
      return { ...e, instanceId: nextId };
    });
    const remappedRightTracks: typeof rightTracks = {};
    for (const [path, tr] of Object.entries(rightTracks)) {
      if (path.startsWith('effects.')) {
        const [, oldId, param] = path.split('.');
        const mapped = fxIdMap.get(oldId) ?? oldId;
        remappedRightTracks[`effects.${mapped}.${param}`] = tr;
      } else {
        remappedRightTracks[path] = tr;
      }
    }

    const leftDraft: Layer = {
      ...selectedLayer,
      endSec: splitTime,
      propertyTracks: leftTracks,
    };
    leftDraft.keyframes = syncLegacyKeyframesFromTracks(leftDraft);

    const rightPart: Layer = {
      ...selectedLayer,
      id: `l-${Date.now()}`,
      name: `${selectedLayer.name} (2)`,
      startSec: splitTime,
      propertyTracks: remappedRightTracks,
      properties: { ...selectedLayer.properties },
      effects: rightEffects,
      cameraOptions: selectedLayer.cameraOptions ? { ...selectedLayer.cameraOptions } : undefined,
    };
    rightPart.keyframes = syncLegacyKeyframesFromTracks(rightPart);

    updateActiveProject((proj) => {
      const idx = proj.scene.layers.findIndex((l) => l.id === selectedLayer.id);
      if (idx < 0) return proj;
      const nextLayers = [...proj.scene.layers];
      nextLayers[idx] = leftDraft;
      nextLayers.splice(idx + 1, 0, rightPart);
      return { ...proj, scene: { ...proj.scene, layers: nextLayers } };
    });
    setSelectedLayerId(rightPart.id);
    toast(`Split "${selectedLayer.name}" at ${formatSmpteTimecode(splitTime, fps)}`);
  }, [selectedLayer, updateActiveProject, toast, fps]);

  const handleExtendRightToPlayhead = useCallback(() => {
    if (!selectedLayer || selectedLayer.locked) return;
    const targetEnd = Number(clamp(playheadRef.current, selectedLayer.startSec + 0.25, durationSec).toFixed(2));
    mutateLayer(selectedLayer.id, (l) => ({ ...l, endSec: targetEnd }));
    toast(`Extended right edge to ${formatSmpteTimecode(targetEnd, fps)}`, 'info');
  }, [selectedLayer, durationSec, mutateLayer, toast, fps]);

  const handleMoveLayerToPlayhead = useCallback(() => {
    if (!selectedLayer || selectedLayer.locked) return;
    const len = selectedLayer.endSec - selectedLayer.startSec;
    const targetEnd = Number(clamp(playheadRef.current, len, durationSec).toFixed(2));
    const nextStart = Number(Math.max(0, targetEnd - len).toFixed(2));
    mutateLayer(selectedLayer.id, (l) => ({
      ...l,
      startSec: nextStart,
      endSec: targetEnd,
    }));
    toast(`Aligned layer end to ${formatSmpteTimecode(targetEnd, fps)}`, 'info');
  }, [selectedLayer, durationSec, mutateLayer, toast, fps]);

  const handleMoveStartToPlayhead = useCallback(() => {
    if (!selectedLayer || selectedLayer.locked) return;
    const len = selectedLayer.endSec - selectedLayer.startSec;
    const nextStart = Number(clamp(playheadRef.current, 0, Math.max(0, durationSec - len)).toFixed(2));
    mutateLayer(selectedLayer.id, (l) => ({
      ...l,
      startSec: nextStart,
      endSec: Number((nextStart + len).toFixed(2)),
    }));
    toast(`Moved layer start to ${formatSmpteTimecode(nextStart, fps)}`, 'info');
  }, [selectedLayer, durationSec, mutateLayer, toast, fps]);

  const handleExtendLeftToPlayhead = useCallback(() => {
    if (!selectedLayer || selectedLayer.locked) return;
    const nextStart = Number(clamp(playheadRef.current, 0, Math.max(0, selectedLayer.endSec - 0.25)).toFixed(2));
    mutateLayer(selectedLayer.id, (l) => ({ ...l, startSec: nextStart }));
    toast(`Extended left edge to ${formatSmpteTimecode(nextStart, fps)}`, 'info');
  }, [selectedLayer, mutateLayer, toast, fps]);

  const handleToggleKeyframeActiveProp = useCallback(() => {
    if (!selectedLayer || !activePropertyId) return;
    handleToggleKeyframe(selectedLayer.id, activePropertyId.propPath);
  }, [selectedLayer, activePropertyId, handleToggleKeyframe]);

  const handleDeleteKeyframe = useCallback(
    (layerId: string, propPath: string, kfId: string) => {
      if (isPropLocked(layerId, propPath)) return;
      mutateLayer(layerId, (l) => deleteKeyframeInTrack(l, propPath, kfId));
      setSelectedKeyframe(null);
      toast('Removed keyframe', 'info');
    },
    [isPropLocked, mutateLayer, toast],
  );

  const handleDuplicateLayer = useCallback(() => {
    if (!selectedLayer) return;
    const fxIdMap = new Map<string, string>();
    const clonedEffects = selectedLayer.effects.map((e) => {
      const nextId = `fx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      fxIdMap.set(e.instanceId, nextId);
      return {
        ...e,
        instanceId: nextId,
        params: e.params ? { ...e.params } : undefined,
      };
    });
    const clonedTracks: typeof selectedLayer.propertyTracks = {};
    for (const [path, tr] of Object.entries(selectedLayer.propertyTracks ?? {})) {
      if (!tr) continue;
      let targetPath = path;
      if (path.startsWith('effects.')) {
        const [, oldId, param] = path.split('.');
        const mapped = fxIdMap.get(oldId) ?? oldId;
        targetPath = `effects.${mapped}.${param}`;
      }
      clonedTracks[targetPath] = {
        value: tr.value,
        keyframes: tr.keyframes.map((k) => ({
          ...k,
          id: `kf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          easing: { ...k.easing },
        })),
      };
    }

    const dupLayer: Layer = {
      ...selectedLayer,
      id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: `${selectedLayer.name} Copy`,
      propertyTracks: clonedTracks,
      properties: { ...selectedLayer.properties },
      effects: clonedEffects,
      cameraOptions: selectedLayer.cameraOptions ? { ...selectedLayer.cameraOptions } : undefined,
    };
    dupLayer.keyframes = syncLegacyKeyframesFromTracks(dupLayer);

    updateActiveProject((proj) => {
      const idx = proj.scene.layers.findIndex((l) => l.id === selectedLayer.id);
      const nextLayers = [...proj.scene.layers];
      nextLayers.splice(idx >= 0 ? idx : 0, 0, dupLayer);
      return { ...proj, scene: { ...proj.scene, layers: nextLayers } };
    });
    setSelectedLayerId(dupLayer.id);
    toast(`Duplicated "${selectedLayer.name}"`);
  }, [selectedLayer, updateActiveProject, toast]);

  const handleToggleBookmark = useCallback(() => {
    const t = Number(playheadRef.current.toFixed(2));
    let removed = false;
    updateActiveProject((proj) => {
      const current = proj.scene.bookmarks ?? [];
      const nearby = current.find((bm) => Math.abs(bm - t) <= 0.08);
      let next: number[];
      if (nearby !== undefined) {
        next = current.filter((bm) => bm !== nearby);
        removed = true;
      } else {
        next = [...current, t].sort((a, b) => a - b);
      }
      return { ...proj, scene: { ...proj.scene, bookmarks: next } };
    });
    toast(
      removed
        ? `Removed Beat Marker @ ${formatSmpteTimecode(t, fps)}`
        : `Added Beat Marker @ ${formatSmpteTimecode(t, fps)}`,
      'info',
    );
  }, [updateActiveProject, toast, fps]);

  const handleRemoveBookmark = useCallback(
    (timeSec: number) => {
      updateActiveProject((proj) => ({
        ...proj,
        scene: {
          ...proj.scene,
          bookmarks: (proj.scene.bookmarks ?? []).filter((bm) => bm !== timeSec),
        },
      }));
      toast(`Removed Beat Marker @ ${timeSec.toFixed(2)}s`, 'info');
    },
    [updateActiveProject, toast],
  );

  const handleApplyAnimation = useCallback(
    (phase: AnimPhase, animId: string | null, durationSec: number) => {
      const layerId = selectedLayerId;
      if (!layerId) return;
      const targetLayer = layersRef.current.find((l) => l.id === layerId);
      const hadTransition = Boolean(
        animId &&
          targetLayer &&
          ((phase === 'in' && targetLayer.transitionIn) ||
            (phase === 'out' && targetLayer.transitionOut)),
      );
      updateActiveProject((proj) => {
        const nextLayers = proj.scene.layers.map((l) => {
          if (l.id !== layerId) {
            if (animId) {
              if (phase === 'in' && l.transitionOut?.pairedLayerId === layerId) {
                return { ...l, transitionOut: undefined };
              }
              if (phase === 'out' && l.transitionIn?.pairedLayerId === layerId) {
                return { ...l, transitionIn: undefined };
              }
            }
            return l;
          }
          let next = applyAnimationToLayer(l, phase, animId, durationSec);
          if (animId) {
            if (phase === 'in' && next.transitionIn) {
              next = { ...next, transitionIn: undefined };
            }
            if (phase === 'out' && next.transitionOut) {
              next = { ...next, transitionOut: undefined };
            }
          }
          return next;
        });
        return { ...proj, scene: { ...proj.scene, layers: nextLayers } };
      });
      if (animId) {
        toast(
          hadTransition
            ? 'Applied animation. The transition at that end was replaced.'
            : `Applied ${phase === 'loop' ? 'loop' : phase} animation`,
          'success',
        );
      } else {
        toast('Removed animation', 'info');
      }
    },
    [selectedLayerId, updateActiveProject, toast],
  );

  const handleApplyTransition = useCallback(
    (outId: string, inId: string, transitionId: string | null, durationSec: number) => {
      const res = applyTransition(layersRef.current, outId, inId, transitionId, durationSec);
      if (!res.ok) {
        toast(res.messages[0] ?? 'Could not apply the transition', 'warning');
        return;
      }
      updateActiveProject(
        (proj) => ({ ...proj, scene: { ...proj.scene, layers: res.layers } }),
        { editKey: `transition-${outId}-${inId}` },
      );
      const msg = res.messages.join(' ');
      if (transitionId) {
        toast(msg || 'Applied transition', res.messages.length > 0 ? 'info' : 'success');
      } else {
        toast(msg || 'Removed transition', 'info');
      }
    },
    [updateActiveProject, toast],
  );

  const handleAddEffect = (item: EffectCatalogItem) => {
    if (!selectedLayer) return;
    const nextFx: EffectItem = {
      instanceId: `fx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      effectId: item.id,
      name: item.name,
      category: item.category,
      status: item.status,
      enabled: true,
      intensity: item.defaultIntensity,
      params: buildDefaultEffectParams(item),
    };
    mutateLayer(selectedLayer.id, (l) => ({
      ...l,
      effects: [...l.effects, nextFx],
    }));
    setInspectorTab('effects');
    toast(`Added ${item.name}`);
  };

  const handleSetEffectParam = useCallback(
    (layerId: string, instanceId: string, key: string, value: EffectParamValue) => {
      mutateLayer(layerId, (l) => ({
        ...l,
        effects: l.effects.map((fx) =>
          fx.instanceId === instanceId
            ? { ...fx, params: { ...(fx.params ?? {}), [key]: value } }
            : fx,
        ),
      }));
    },
    [mutateLayer],
  );

  const handleApplyEffectPreset = useCallback(
    (layerId: string, instanceId: string, effectId: string, presetName: string) => {
      const params = buildEffectParamsFromPreset(effectId, presetName);
      if (!params) return;
      mutateLayer(layerId, (l) => {
        const keep = new Set([effectIntensityPath(instanceId), effectEnabledPath(instanceId)]);
        const prefix = `effects.${instanceId}.`;
        const tracks: NonNullable<Layer['propertyTracks']> = { ...(l.propertyTracks ?? {}) };
        for (const key of Object.keys(tracks)) {
          if (key.startsWith(prefix) && !keep.has(key)) delete tracks[key];
        }
        return {
          ...l,
          propertyTracks: tracks,
          effects: l.effects.map((fx) =>
            fx.instanceId === instanceId ? { ...fx, params } : fx,
          ),
        };
      });
      toast(`Applied preset "${presetName}"`);
    },
    [mutateLayer, toast],
  );

  const handlePasteStyle = useCallback(() => {
    if (!selectedLayer || !copiedStyle) return;
    mutateLayer(selectedLayer.id, (l) => ({
      ...l,
      properties: copiedStyle.properties ? { ...l.properties, ...copiedStyle.properties } : l.properties,
      effects: copiedStyle.effects
        ? copiedStyle.effects.map((e) => ({
            ...e,
            instanceId: `fx-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            params: e.params ? { ...e.params } : undefined,
          }))
        : l.effects,
    }));
    toast('Pasted style & effects');
  }, [selectedLayer, copiedStyle, mutateLayer, toast]);

  const handleCopyXmlEasing = (spec: EasingSpec) => {
    const snippet =
      spec.mode === 'bezier'
        ? `<easing type="cubicBezier" c1="${spec.p1x.toFixed(2)}" c2="${spec.p1y.toFixed(2)}" c3="${spec.p2x.toFixed(2)}" c4="${spec.p2y.toFixed(2)}" overshoot="${spec.overshoot}" />`
        : spec.mode === 'spring'
        ? `<easing type="spring" stiffness="${spec.stiffness}" damping="${spec.damping}" />`
        : spec.mode === 'steps'
        ? `<easing type="steps" count="${spec.stepsCount}" />`
        : spec.mode === 'linear'
        ? `<easing type="linear" />`
        : `<easing type="hold" />`;

    const fallbackCopy = () => {
      try {
        const ta = document.createElement('textarea');
        ta.value = snippet;
        ta.style.position = 'fixed';
        ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      } catch {
        // ignore clipboard denial in sandboxed iframes
      }
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(snippet).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }
    toast(`Copied XML easing: ${snippet}`, 'success');
  };

  // Keyboard shortcuts scoped to Editor
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) setPlaying((p) => !p);
        spaceHeldRef.current = true;
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedKeyframe) {
        // Only allow deleting keyframes belonging to the activePropertyId
        if (
          activePropertyId &&
          activePropertyId.layerId === selectedKeyframe.layerId &&
          activePropertyId.propPath === selectedKeyframe.propPath
        ) {
          e.preventDefault();
          handleDeleteKeyframe(
            selectedKeyframe.layerId,
            selectedKeyframe.propPath,
            selectedKeyframe.kfId,
          );
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        handleSplitAtPlayhead();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        handleDuplicateLayer();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        if (selectedLayer) copyStyle(selectedLayer.properties, selectedLayer.effects);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        handlePasteStyle();
        return;
      }

      if (e.key === 'Escape') {
        if (
          !effectModalOpen &&
          !projectSettingsOpen &&
          !addElementOpen &&
          !animModal.open &&
          !aiTool &&
          !textEditorOpen
        ) {
          e.preventDefault();
          clearSelection();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        clearSelection();
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && selectedLayer) {
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          moveLayerOrder(selectedLayer.id, -1);
          return;
        }
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          moveLayerOrder(selectedLayer.id, 1);
          return;
        }
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          setPlaying(false);
          const stepFrames = e.shiftKey ? 10 : 1;
          const dir = e.key === 'ArrowRight' ? 1 : -1;
          applyPlayhead(playheadRef.current + (dir * stepFrames) / fps, false, true);
          return;
        }
        const k = e.key.toLowerCase();
        if (k === 'u' && selectedLayer) {
          setExpandedLayerIds((prev) => ({
            ...prev,
            [selectedLayer.id]: !prev[selectedLayer.id],
          }));
        } else if (k === 'm') {
          e.preventDefault();
          handleToggleBookmark();
        } else if (k === 's') {
          e.preventDefault();
          handleSplitAtPlayhead();
        } else if (k === '[') {
          e.preventDefault();
          handleTrimLeft();
        } else if (k === ']') {
          e.preventDefault();
          handleTrimRight();
        } else if (k === 'k') {
          e.preventDefault();
          handleToggleKeyframeActiveProp();
        } else if (k === 'j') {
          e.preventDefault();
          setPlaying(false);
          applyPlayhead(playheadRef.current - 1 / fps, false, true);
        } else if (k === 'l') {
          e.preventDefault();
          setPlaying(false);
          applyPlayhead(playheadRef.current + 1 / fps, false, true);
        } else if (k === 'v') setTool('select');
        else if (k === 'p') setTool('pen');
        else if (k === 'b') setTool('brush');
        else if (k === 't') setTool('text');
        else if (k === 'y') setTool('anchor');
        else if (k === 'h') setTool('hand');
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceHeldRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    undo,
    redo,
    fps,
    applyPlayhead,
    handleSplitAtPlayhead,
    handleDuplicateLayer,
    handleToggleBookmark,
    handleTrimLeft,
    handleTrimRight,
    handleToggleKeyframeActiveProp,
    moveLayerOrder,
    selectedLayer,
    selectedKeyframe,
    activePropertyId,
    handleDeleteKeyframe,
    copyStyle,
    handlePasteStyle,
    clearSelection,
    effectModalOpen,
    projectSettingsOpen,
    addElementOpen,
    animModal.open,
    aiTool,
    textEditorOpen,
  ]);

  // Dragging layer on stage (coalesced editKey)
  const startStageDrag = (e: React.PointerEvent, targetLayer?: Layer) => {
    if (tool === 'hand' || e.button === 1 || spaceHeldRef.current) {
      e.preventDefault();
      const startX = e.clientX;
      const startY = e.clientY;
      const orig = { ...pan };
      const onMove = (ev: PointerEvent) => {
        setPan({ x: orig.x + (ev.clientX - startX), y: orig.y + (ev.clientY - startY) });
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      return;
    }

    // Pen & freehand tools draw on the stage instead of dragging layers.
    if (tool === 'pen' || tool === 'brush') return;

    const activeTarget = targetLayer ?? selectedLayer;
    if (!activeTarget) return;
    e.stopPropagation();
    if (activeTarget.id !== selectedLayerId) {
      setSelectedLayerId(activeTarget.id);
    }
    if (activeTarget.locked) return;

    const startX = e.clientX;
    const startY = e.clientY;
    const snapNow = getLayerAnimatedSnapshot(activeTarget, playheadRef.current);
    const origX = snapNow.properties.x;
    const origY = snapNow.properties.y;
    const onMove = (ev: PointerEvent) => {
      const dx = (ev.clientX - startX) / zoom;
      const dy = (ev.clientY - startY) / zoom;
      setLayerPropValue(activeTarget.id, PROP_PATHS.x, Math.round(origX + dx), 'drag-layer-x');
      setLayerPropValue(activeTarget.id, PROP_PATHS.y, Math.round(origY + dy), 'drag-layer-y');
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Drawing with the Pen / Freehand Brush tools directly on the stage preview
  const startStageDraw = (e: React.PointerEvent) => {
    if ((tool !== 'pen' && tool !== 'brush') || e.button !== 0) return;
    const frameEl = stageFrameRef.current;
    if (!frameEl) return;
    e.preventDefault();
    e.stopPropagation();
    const rect = frameEl.getBoundingClientRect();
    const z = Math.max(0.05, zoomRef.current);
    const fw = frameSizeRef.current.w || 620;
    const fh = frameSizeRef.current.h || 360;
    const toSvg = (cx: number, cy: number): [number, number] => [
      Number(clamp((cx - rect.left) / z, 0, fw).toFixed(1)),
      Number(clamp((cy - rect.top) / z, 0, fh).toFixed(1)),
    ];
    const isPen = tool === 'pen';
    const first = toSvg(e.clientX, e.clientY);
    const start = Number(clamp(playheadRef.current, 0, Math.max(0, durationSec - 0.5)).toFixed(2));
    const end = Number(Math.min(durationSec, start + Math.max(1, Math.min(4, durationSec - start))).toFixed(2));
    const id = `l-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const baseShape: LayerShapeData = isPen
      ? {
          type: 'vector',
          width: fw,
          height: fh,
          roundCorners: 0,
          params: {},
          points: [{ x: first[0], y: first[1] }],
          closed: false,
          fill: '#7B61FF',
          stroke: drawColor,
          strokeWidth: Math.max(1, drawSize),
        }
      : {
          type: 'freehand',
          width: fw,
          height: fh,
          roundCorners: 0,
          params: {},
          fill: drawColor,
          stroke: drawColor,
          strokeWidth: drawSize,
        };
    const baseStroke: FreehandStroke = {
      tool: 'pen',
      color: drawColor,
      size: drawSize,
      opacity: 1,
      points: [first],
    };
    const layer: Layer = {
      id,
      name: isPen ? 'Pen Path' : 'Freehand Drawing',
      kind: 'shape',
      visible: true,
      locked: false,
      startSec: start,
      endSec: Math.max(start + 0.5, end),
      keyframes: [],
      propertyTracks: {},
      properties: { ...DEFAULT_LAYER_PROPS },
      effects: [],
      shape: baseShape,
      strokes: isPen ? undefined : [baseStroke],
    };
    insertLayerAtTopTier(layer);

    const pts: [number, number][] = [first];
    const onMove = (ev: PointerEvent) => {
      const p = toSvg(ev.clientX, ev.clientY);
      const last = pts[pts.length - 1];
      if (last && Math.hypot(p[0] - last[0], p[1] - last[1]) < 2.5) return;
      pts.push(p);
      const snapshot = [...pts];
      mutateLayer(
        id,
        (l) => {
          if (isPen) {
            return {
              ...l,
              shape: l.shape
                ? { ...l.shape, points: snapshot.map(([x, y]) => ({ x, y })) }
                : l.shape,
            };
          }
          const prev = l.strokes && l.strokes.length > 0 ? l.strokes[0] : baseStroke;
          return { ...l, strokes: [{ ...prev, points: snapshot }, ...(l.strokes ?? []).slice(1)] };
        },
        `draw-${id}`,
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (pts.length <= 1) {
        toast(isPen ? 'Drag to pull out the pen path' : 'Drag to draw with the brush', 'info');
      }
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Timeline ruler scrubbing (imperative — avoids React re-renders on every move)
  const scrubFromClientX = useCallback(
    (clientX: number) => {
      const rect = rulerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const ratio = clamp((clientX - rect.left) / rect.width, 0, 1);
      let next = ratio * durationSec;
      if (beatSnap) {
        const nearBm = bookmarksRef.current.find((bm) => Math.abs(bm - next) <= 0.12);
        if (nearBm !== undefined) {
          next = nearBm;
        } else {
          const beatStep = 0.25;
          next = Math.round(next / beatStep) * beatStep;
        }
      }
      applyPlayhead(clamp(Number(next.toFixed(2)), 0, durationSec), false, true);
    },
    [durationSec, beatSnap, applyPlayhead],
  );

  const startRulerScrub = (e: React.PointerEvent) => {
    setPlaying(false);
    scrubFromClientX(e.clientX);
    const onMove = (ev: PointerEvent) => scrubFromClientX(ev.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Dragging a single keyframe diamond strictly inside its own property track (clamped to layer bounds)
  const startKeyframeDrag = (
    e: React.PointerEvent,
    layer: Layer,
    propPath: string,
    kfId: string,
    origLocalTime: number,
  ) => {
    if (layer.locked || isPropLocked(layer.id, propPath)) return;
    const rect = rulerRef.current?.getBoundingClientRect() ?? trackAreaRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const startX = e.clientX;
    const layerDur = getLayerDuration(layer);

    const onMove = (ev: PointerEvent) => {
      const dt = ((ev.clientX - startX) / rect.width) * durationSec;
      let nextLocal = origLocalTime + dt;
      if (beatSnap) nextLocal = Math.round(nextLocal * 10) / 10;
      const clampedLocal = clamp(Number(nextLocal.toFixed(2)), 0, layerDur);
      mutateLayer(
        layer.id,
        (l) => moveKeyframeInTrack(l, propPath, kfId, clampedLocal),
        `kf-drag-${kfId}`,
      );
      applyPlayhead(localToSceneTime(clampedLocal, layer), false, true);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Timeline clip drag (move / trim)
  const startClipDrag = (
    e: React.PointerEvent,
    layer: Layer,
    mode: 'move' | 'left' | 'right',
  ) => {
    if (layer.locked) return;
    e.stopPropagation();
    setSelectedLayerId(layer.id);
    const rect = rulerRef.current?.getBoundingClientRect() ?? trackAreaRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const startX = e.clientX;
    const origStart = layer.startSec;
    const origEnd = layer.endSec;
    const len = origEnd - origStart;

    const onMove = (ev: PointerEvent) => {
      const dt = ((ev.clientX - startX) / rect.width) * durationSec;
      const snap = (v: number) => (beatSnap ? Math.round(v * 4) / 4 : v);
      mutateLayer(
        layer.id,
        (l) => {
          if (mode === 'move') {
            const ns = clamp(snap(origStart + dt), 0, durationSec - len);
            return { ...l, startSec: Number(ns.toFixed(2)), endSec: Number((ns + len).toFixed(2)) };
          }
          if (mode === 'left') {
            const ns = clamp(snap(origStart + dt), 0, origEnd - 0.3);
            return { ...l, startSec: Number(ns.toFixed(2)) };
          }
          const ne = clamp(snap(origEnd + dt), origStart + 0.3, durationSec);
          return { ...l, endSec: Number(ne.toFixed(2)) };
        },
        `clip-${mode}-${layer.id}`,
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Live evaluated snapshot for Inspector UI at uiPlayheadSec
  const evaluatedSelected = useMemo(() => {
    if (!selectedLayer) return null;
    return getLayerAnimatedSnapshot(selectedLayer, uiPlayheadSec);
  }, [selectedLayer, uiPlayheadSec]);

  // All visible visual layers stacked bottom-to-top to match Timeline order & [startSec, endSec]
  const stageVisualStack = useMemo(() => {
    const visuals = layers.filter(
      (l) => l.visible && l.kind !== 'audio' && l.kind !== 'camera' && l.kind !== 'null',
    );
    return [...visuals].reverse().map((l) => ensureLayerPropertyTracks(l));
  }, [layers]);

  const cutPair = useMemo(() => findCutPairAtTime(layers, uiPlayheadSec), [layers, uiPlayheadSec]);
  const transitionPair = useMemo(
    () => findTransitionAtTime(layers, uiPlayheadSec) ?? cutPair,
    [layers, uiPlayheadSec, cutPair],
  );
  const masterLevels = useMemo(
    () => estimateMasterLevels(layers, uiPlayheadSec, playing),
    [layers, uiPlayheadSec, playing],
  );

  const selectedLocalTime = useMemo(() => {
    if (!selectedLayer) return 0;
    return sceneToLocalTime(uiPlayheadSec, selectedLayer);
  }, [selectedLayer, uiPlayheadSec]);

  const aspectRatio = activeProject.scene.width / Math.max(1, activeProject.scene.height);
  const frameWidth = aspectRatio >= 1 ? Math.min(620, 360 * aspectRatio) : 340 * aspectRatio;
  const frameHeight = frameWidth / aspectRatio;
  frameSizeRef.current = { w: frameWidth, h: frameHeight };

  const commitTitle = () => {
    setEditingTitle(false);
    const clean = titleDraft.trim();
    if (clean && clean !== activeProject.title) {
      updateActiveProject((proj) => ({ ...proj, title: clean }));
    } else {
      setTitleDraft(activeProject.title);
    }
  };

  // Active 3D Camera layer for viewport lens/DoF/fog preview
  const activeCameraLayer = useMemo(() => {
    if (selectedLayer?.kind === 'camera') return selectedLayer;
    const found = layers.find((l) => l.kind === 'camera' && l.visible);
    return found ? ensureLayerPropertyTracks(found) : undefined;
  }, [selectedLayer, layers]);

  const cameraOpts: CameraOptions = useMemo(() => {
    if (!activeCameraLayer) return DEFAULT_CAMERA_OPTIONS;
    return getLayerAnimatedSnapshot(activeCameraLayer, uiPlayheadSec).cameraOptions;
  }, [activeCameraLayer, uiPlayheadSec]);

  const cameraPreview = useMemo(() => {
    const zoomScale = clamp(1200 / Math.max(400, cameraOpts.zoomDistance), 0.72, 1.65);
    const dofDelta = Math.abs(cameraOpts.focusDistance - cameraOpts.zoomDistance);
    const dofBlurPx =
      activeCamOnly && cameraOpts.depthOfField
        ? Math.min(6, (dofDelta / 600) * (cameraOpts.blurStrength / 28) * 2.2)
        : 0;
    const fogRange = Math.max(100, cameraOpts.fogFar - cameraOpts.fogNear);
    const fogOpacity =
      activeCamOnly && activeCameraLayer
        ? clamp((1 - fogRange / 3600) * 0.42, 0.04, 0.42)
        : 0;
    return { zoomScale, dofBlurPx, fogOpacity };
  }, [activeCamOnly, activeCameraLayer, cameraOpts]);

  // Strict Graph Editor binding to the active segment of `activePropertyId`
  const activeGraphMeta = useMemo(() => {
    if (!activePropertyId) return null;
    const layer = layers.find((l) => l.id === activePropertyId.layerId);
    if (!layer) return null;
    const ensured = ensureLayerPropertyTracks(layer);
    const track = getPropertyTrack(ensured, activePropertyId.propPath);
    const meta = getPropertyMeta(activePropertyId.propPath, ensured);
    const localTime = sceneToLocalTime(uiPlayheadSec, ensured);
    const seg = getActiveSegment(track, localTime);
    const isDiscrete = isDiscreteValueType(getPropertyValueType(activePropertyId.propPath));
    const locked = ensured.locked || isPropLocked(ensured.id, activePropertyId.propPath);

    const binding: GraphSegmentBinding = {
      propLabel: meta.label,
      propPath: activePropertyId.propPath,
      keyframeCount: track.keyframes.length,
      segmentLabel: seg ? `+${seg.prev.timeSec.toFixed(2)}s → +${seg.next.timeSec.toFixed(2)}s` : undefined,
      inBounds: seg ? seg.inBounds : false,
      isDiscrete,
      locked,
      easing: seg?.prev.easing ?? DEFAULT_EASING,
      onJumpToSegment: seg
        ? () => {
            const targetScene = localToSceneTime(
              seg.prev.timeSec + (seg.next.timeSec - seg.prev.timeSec) * 0.5,
              ensured,
            );
            applyPlayhead(targetScene, false, true);
          }
        : undefined,
    };

    return { layer: ensured, propPath: activePropertyId.propPath, segment: seg, binding };
  }, [activePropertyId, layers, uiPlayheadSec, isPropLocked, applyPlayhead]);

  const initialHudMeta = useMemo(
    () => mockBridge.tickPreviewFrame(playheadRef.current, fps),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fps],
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-canvas text-on-surface select-none">
      {/* Compact Top Bar (48px) */}
      <header className="h-12 shrink-0 bg-sidebar border-b border-border-hairline px-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate(previousWorkspacePage)}
            title="Back to Workspace"
            className="w-8 h-8 rounded-md flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <BrandLockup compact />
          <div className="w-px h-5 bg-border-hairline shrink-0" />
          <div className="flex items-center gap-2 min-w-0">
            {editingTitle ? (
              <input
                type="text"
                autoFocus
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitTitle();
                  if (e.key === 'Escape') {
                    setTitleDraft(activeProject.title);
                    setEditingTitle(false);
                  }
                }}
                className="h-7 px-2 rounded bg-canvas border border-accent text-[13px] font-semibold text-on-surface focus:outline-none w-48"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingTitle(true)}
                className="text-[13px] font-semibold text-on-surface hover:text-accent truncate max-w-[180px] cursor-text"
                title="Click to rename project"
              >
                {activeProject.title}
              </button>
            )}
            <span className="text-[11px] font-mono text-on-surface-subtle tabular-nums whitespace-nowrap hidden md:inline">
              {activeProject.scene.width}×{activeProject.scene.height} · {fps} FPS
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Perf | Full toggle */}
          <div
            className="flex items-center rounded-md bg-surface-card border border-border-strong p-0.5"
            role="group"
            aria-label="Render performance profile"
          >
            <button
              type="button"
              onClick={() => setPerfMode('editing')}
              data-tip-title="Performance Mode (Perf)"
              data-tip="Disables heavy glass blurs and UI transitions inside the Editor for low-latency scrubbing."
              data-tip-cat="Engine"
              className={`px-2.5 py-1 rounded text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                perfMode === 'editing'
                  ? 'bg-accent text-accent-ink font-semibold'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <Zap className="w-3 h-3" />
              Perf
            </button>
            <button
              type="button"
              onClick={() => setPerfMode('showcase')}
              data-tip-title="Full Visual Fidelity (Full)"
              data-tip="Enables full studio visual fidelity and glass layering during composition review."
              data-tip-cat="Engine"
              className={`px-2.5 py-1 rounded text-[11px] font-medium flex items-center gap-1 whitespace-nowrap cursor-pointer transition-colors ${
                perfMode === 'showcase'
                  ? 'bg-accent text-accent-ink font-semibold'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <Sparkles className="w-3 h-3" />
              Full
            </button>
          </div>

          <div className="flex items-center gap-0.5 border border-border-hairline rounded-md p-0.5 bg-surface-card">
            <button
              type="button"
              disabled={!canUndo}
              onClick={undo}
              title="Undo (Ctrl+Z)"
              data-tip="Step backward through timeline, layer, and keyframe edit history."
              className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={redo}
              title="Redo (Ctrl+Shift+Z)"
              data-tip="Re-apply the most recently undone timeline or property action."
              className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-1.5 text-[11px] text-on-surface-muted px-2">
            <span className="w-1.5 h-1.5 rounded-full bg-success" />
            <span className="whitespace-nowrap">NyrCircle</span>
          </div>

          <div className="hidden xl:flex items-center gap-1.5 px-1" title="Master level meter">
            <MasterLevelMeter levels={masterLevels} compact />
          </div>

          <button
            type="button"
            onClick={() => setAnimModal({ open: true, mode: 'transition' })}
            data-tip-title="Transitions"
            data-tip="Blend one clip into the next with a one-tap transition."
            data-tip-cat="Animate"
            className="h-8 px-2.5 rounded-md border border-border-strong bg-surface-card text-[11px] text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Layers className="w-3.5 h-3.5" />
            Transitions
          </button>

          <button
            type="button"
            onClick={() => setProjectSettingsOpen(true)}
            title="Project Settings"
            data-tip="Adjust project resolution, frame rate, duration, background color, and scene presets."
            data-tip-cat="Composition"
            className="w-8 h-8 rounded-md flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => navigate('export')}
            data-tip-title="Export & Share"
            data-tip="Render composition to Video, Image Sequence, GIF, Project Package, or Alight Motion XML."
            data-tip-cat="Pipeline"
            className="h-8 px-3.5 rounded-md bg-accent text-accent-ink text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>

          {/* Neutral Windows-style window controls */}
          <div className="hidden xl:flex items-center ml-1 pl-2 border-l border-border-hairline text-on-surface-subtle">
            <button type="button" aria-label="Minimize" className="w-8 h-8 flex items-center justify-center hover:bg-surface-elevated hover:text-on-surface cursor-pointer">
              <Minus className="w-3.5 h-3.5" />
            </button>
            <button type="button" aria-label="Maximize" className="w-8 h-8 flex items-center justify-center hover:bg-surface-elevated hover:text-on-surface cursor-pointer">
              <Square className="w-3 h-3" />
            </button>
            <button type="button" aria-label="Close" onClick={() => navigate('home')} className="w-8 h-8 flex items-center justify-center hover:bg-error/20 hover:text-error cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Split */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* Left Tool Rail (56px) */}
        <aside className="w-14 shrink-0 bg-sidebar border-r border-border-hairline py-2.5 flex flex-col items-center gap-1.5 relative">
          {TOOL_ITEMS.map(({ id, key, label, icon: Icon }) => {
            const active = tool === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setTool(id)}
                title={`${label} (${key})`}
                className={`w-9 h-9 rounded-md flex items-center justify-center transition-colors cursor-pointer relative ${
                  active
                    ? 'bg-accent text-accent-ink'
                    : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="absolute bottom-0.5 right-0.5 text-[7px] font-mono opacity-65">
                  {key}
                </span>
              </button>
            );
          })}

          <div className="w-7 h-px bg-border-hairline my-1" />

          <button
            type="button"
            onClick={() => addLayer('Shape Layer', 'shape')}
            title="Quick Add Shape"
            data-tip="Inserts a new vector shape layer at the center of the active composition."
            data-tip-cat="Tool Rail"
            className="w-9 h-9 rounded-md flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            <Square className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => addLayer('3D Camera', 'camera')}
            title="Quick Add 3D Camera"
            data-tip="Adds a 3D perspective camera rig for dolly, tilt, and depth-of-field parallax."
            data-tip-cat="Tool Rail"
            className="w-9 h-9 rounded-md flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            <Camera className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => addLayer('Still Image', 'image')}
            title="Quick Add Image"
            data-tip="Inserts an image layer with a live preview strip directly on the timeline."
            data-tip-cat="Tool Rail"
            className="w-9 h-9 rounded-md flex items-center justify-center text-teal-400 hover:text-teal-300 hover:bg-surface-elevated cursor-pointer"
          >
            <ImageIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => addLayer('Audio Stem', 'audio')}
            title="Quick Add Audio"
            data-tip="Inserts a synchronized audio stem track with waveform and beat snap alignment."
            data-tip-cat="Tool Rail"
            className="w-9 h-9 rounded-md flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            <Music className="w-4 h-4" />
          </button>

          <div className="mt-auto pt-2">
            <button
              type="button"
              onClick={() => setAddElementOpen((v) => !v)}
              title="Add Element"
              data-tip="Opens the categorized element browser (Shapes, Media, Audio, Camera, Effects)."
              data-tip-cat="Tool Rail"
              aria-expanded={addElementOpen}
              className={`w-9 h-9 rounded-md border flex items-center justify-center cursor-pointer transition-colors ${
                addElementOpen
                  ? 'bg-accent text-accent-ink border-transparent'
                  : 'bg-surface-card border-border-strong text-on-surface hover:bg-surface-elevated'
              }`}
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          {/* + Add Element Popover (5 tabs) */}
          {addElementOpen && (
            <div className="absolute left-16 bottom-3 z-40 w-[330px] rounded-xl bg-surface-card border border-border-strong editor-glass p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[12px] font-semibold text-on-surface">Add Element</span>
                <button
                  type="button"
                  onClick={() => setAddElementOpen(false)}
                  className="text-on-surface-subtle hover:text-on-surface cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex gap-1 mb-2.5 overflow-x-auto pb-0.5">
                {(
                  [
                    ['shapes', 'Shapes'],
                    ['media', 'Media'],
                    ['audio', 'Audio'],
                    ['object', 'Object'],
                    ['template', 'Template'],
                  ] as [ElementAddTab, string][]
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAddElementTab(id)}
                    className={`px-2 py-1 rounded text-[11px] whitespace-nowrap cursor-pointer ${
                      addElementTab === id
                        ? 'bg-accent text-accent-ink font-semibold'
                        : 'text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {addElementTab === 'shapes' && (
                  <div className="col-span-2 space-y-2">
                    <div className="grid grid-cols-3 gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setTool('pen');
                          setAddElementOpen(false);
                        }}
                        className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-accent text-[11px] text-left flex items-center gap-1.5 cursor-pointer"
                        title="Pen Tool — draw a vector path on the stage"
                      >
                        <PenTool className="w-3.5 h-3.5 text-accent shrink-0" />
                        Pen Tool
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTool('brush');
                          setAddElementOpen(false);
                        }}
                        className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-accent text-[11px] text-left flex items-center gap-1.5 cursor-pointer"
                        title="Freehand Brush — draw with your finger or mouse on the stage"
                      >
                        <Brush className="w-3.5 h-3.5 text-accent shrink-0" />
                        Freehand
                      </button>
                      <label
                        className="p-2 rounded-md bg-sidebar border border-dashed border-border-strong hover:border-accent text-[11px] text-left flex items-center gap-1.5 cursor-pointer text-on-surface-muted hover:text-on-surface"
                        title="Import an SVG file as a shape layer"
                      >
                        <Shapes className="w-3.5 h-3.5 text-accent shrink-0" />
                        Import SVG
                        <input
                          type="file"
                          accept=".svg,image/svg+xml"
                          className="hidden"
                          onChange={(e) => {
                            handleSvgImport(e.target.files?.[0]);
                            e.target.value = '';
                          }}
                        />
                      </label>
                    </div>
                    <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                      {(['All', ...SHAPE_CATEGORIES] as Array<'All' | ShapeCategory>).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setShapeCat(c)}
                          className={`px-2 py-0.5 rounded-full text-[9px] whitespace-nowrap cursor-pointer border ${
                            shapeCat === c
                              ? 'bg-accent/15 border-accent text-accent font-semibold'
                              : 'bg-canvas border-border-hairline text-on-surface-muted hover:text-on-surface'
                          }`}
                        >
                          {c}
                        </button>
                      ))}
                      <span className="ml-auto text-[9px] font-mono text-on-surface-subtle whitespace-nowrap">
                        {SHAPES.length} shapes
                      </span>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 max-h-[190px] overflow-y-auto framern-scroll pr-0.5">
                      {SHAPES.filter((s) => shapeCat === 'All' || s.category === shapeCat).map((s) => {
                        const previewW = 48;
                        const previewH = Math.max(22, Math.min(40, Math.round((previewW * s.height) / Math.max(1, s.width))));
                        return (
                          <button
                            key={s.id}
                            type="button"
                            title={s.name}
                            onClick={() => addShapeLayer(s.id)}
                            className="p-1.5 rounded-md bg-sidebar border border-border-hairline hover:border-accent flex flex-col items-center gap-1 cursor-pointer"
                          >
                            <svg
                              width={previewW}
                              height={previewH}
                              viewBox={`0 0 ${s.width} ${s.height}`}
                              className="text-on-surface-muted"
                            >
                              <g fill="currentColor" dangerouslySetInnerHTML={{ __html: shapeInnerMarkup(s.id, {}, s.width, s.height) }} />
                            </svg>
                            <span className="text-[8px] text-on-surface-muted truncate w-full text-center">{s.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {addElementTab === 'media' && (
                  <>
                    <button type="button" onClick={() => addLayer('Video Plate', 'video')} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer"><Film className="w-3.5 h-3.5 text-indigo-400" />Video</button>
                    <button type="button" onClick={() => addLayer('Still Image', 'image')} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer"><ImageIcon className="w-3.5 h-3.5 text-teal-400" />Image</button>
                    <label className="p-2 rounded-md bg-sidebar border border-dashed border-border-strong hover:border-teal-400/70 text-[12px] text-left flex items-center justify-center gap-2 cursor-pointer col-span-2 text-on-surface-muted hover:text-on-surface transition-colors">
                      <ImageIcon className="w-3.5 h-3.5 text-teal-400" />
                      <span>Upload Image File...</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          const reader = new FileReader();
                          reader.onload = () => {
                            if (typeof reader.result === 'string') {
                              const cleanName = file.name.replace(/\.[^.]+$/, '') || 'Custom Image';
                              addLayer(cleanName, 'image', reader.result);
                            }
                          };
                          reader.readAsDataURL(file);
                          e.target.value = '';
                        }}
                      />
                    </label>
                  </>
                )}
                {addElementTab === 'audio' && (
                  <AddAudioTab
                    onAddAudio={handleAddAudio}
                    onToast={(message, tone) => toast(message, tone)}
                  />
                )}
                {addElementTab === 'object' && (
                  <>
                    <button type="button" onClick={() => { addLayer('Text Layer', 'text'); setTextEditorOpen(true); }} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer"><Type className="w-3.5 h-3.5 text-accent" />Text</button>
                    <button type="button" onClick={() => openAi('captions')} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer"><Captions className="w-3.5 h-3.5 text-accent" />Captions</button>
                    <button type="button" onClick={() => setAddElementTab('audio')} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer"><Sparkles className="w-3.5 h-3.5 text-accent" />Text to Speech</button>
                    <button type="button" onClick={() => addLayer('Camera Rig', 'camera')} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer"><Camera className="w-3.5 h-3.5 text-accent" />Camera</button>
                    <button type="button" onClick={() => addLayer('Null Controller', 'null')} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer"><Crosshair className="w-3.5 h-3.5 text-accent" />Null</button>
                    <button type="button" onClick={() => addLayer('Empty Group', 'group')} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer"><Folder className="w-3.5 h-3.5 text-accent" />Group</button>
                    <button type="button" onClick={() => addLayer('Element Prefab', 'group')} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer"><Box className="w-3.5 h-3.5 text-accent" />Element</button>
                  </>
                )}
                {addElementTab === 'template' && (
                  <>
                    <button type="button" onClick={() => addLayer('Lower Third Card', 'group')} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer col-span-2"><Layers className="w-3.5 h-3.5 text-accent" />Lower Third</button>
                    <button type="button" onClick={() => addLayer('Kinetic Title Intro', 'text')} className="p-2 rounded-md bg-sidebar border border-border-hairline hover:border-border-strong text-[12px] text-left flex items-center gap-2 cursor-pointer col-span-2"><Type className="w-3.5 h-3.5 text-accent" />Kinetic Title Intro</button>
                  </>
                )}
              </div>
            </div>
          )}
        </aside>

        {/* Center Checkerboard Viewport */}
        <section
          ref={stageRef}
          onWheel={(e) => {
            if (e.ctrlKey || e.metaKey) {
              e.preventDefault();
              setZoom((z) => clamp(Number((z + (e.deltaY < 0 ? 0.1 : -0.1)).toFixed(2)), 0.4, 2.2));
            }
          }}
          onPointerDownCapture={(e) => {
            frameHudRef.current?.setAttribute('data-pdx', String(e.clientX));
            frameHudRef.current?.setAttribute('data-pdy', String(e.clientY));
          }}
          onPointerDown={(e) => {
            if (tool === 'hand' || e.button === 1 || spaceHeldRef.current) startStageDrag(e);
          }}
          onClick={(e) => {
            const pdx = Number(frameHudRef.current?.getAttribute('data-pdx') ?? e.clientX);
            const pdy = Number(frameHudRef.current?.getAttribute('data-pdy') ?? e.clientY);
            const moved = Math.hypot(e.clientX - pdx, e.clientY - pdy) > 4;
            if (!moved && tool === 'text') {
              addLayer('Text Layer', 'text');
              setTextEditorOpen(true);
              return;
            }
            if (!moved && tool !== 'hand' && !spaceHeldRef.current) {
              clearSelection();
            }
          }}
          className={`flex-1 min-w-0 relative checkerboard-viewport overflow-hidden flex items-center justify-center ${
            tool === 'hand'
              ? 'cursor-grab active:cursor-grabbing'
              : tool === 'pen' || tool === 'brush'
              ? 'cursor-crosshair'
              : 'cursor-default'
          }`}
        >
          {/* Showcase-only subtle ambient orbs (hidden strictly under data-perf="editing") */}
          <div
            className="perf-decorative editor-stage-orb absolute rounded-full pointer-events-none w-[340px] h-[340px] -top-24 -left-16"
            aria-hidden="true"
          />
          <div
            className="perf-decorative editor-stage-orb absolute rounded-full pointer-events-none w-[280px] h-[280px] -bottom-24 -right-12"
            aria-hidden="true"
          />

          {/* Floating Viewport Toolbar */}
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-3 left-3 z-20 flex items-center gap-1 rounded-md bg-surface-card border border-border-strong editor-glass px-2 py-1 text-[11px] font-mono"
          >
            <button
              type="button"
              onClick={() => setZoom((z) => clamp(Number((z - 0.15).toFixed(2)), 0.4, 2.2))}
              className="px-1.5 py-0.5 text-on-surface-muted hover:text-on-surface cursor-pointer"
              title="Zoom Out"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="px-1.5 py-0.5 text-on-surface tabular-nums cursor-pointer"
              title="Reset Zoom to 100%"
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => clamp(Number((z + 0.15).toFixed(2)), 0.4, 2.2))}
              className="px-1.5 py-0.5 text-on-surface-muted hover:text-on-surface cursor-pointer"
              title="Zoom In"
            >
              +
            </button>
            <div className="w-px h-3.5 bg-border-hairline mx-1" />
            {/* Segmented Active Cam | Default View Toggle */}
            <div
              className="flex items-center rounded bg-canvas/70 border border-border-hairline p-0.5"
              role="group"
              aria-label="Viewport camera mode"
            >
              <button
                type="button"
                onClick={() => setActiveCamOnly(true)}
                className={`px-2 py-0.5 rounded-sm cursor-pointer whitespace-nowrap transition-colors ${
                  activeCamOnly
                    ? 'bg-accent text-accent-ink font-semibold'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Active Cam
              </button>
              <button
                type="button"
                onClick={() => setActiveCamOnly(false)}
                className={`px-2 py-0.5 rounded-sm cursor-pointer whitespace-nowrap transition-colors ${
                  !activeCamOnly
                    ? 'bg-accent text-accent-ink font-semibold'
                    : 'text-on-surface-muted hover:text-on-surface'
                }`}
              >
                Default View
              </button>
            </div>
            <div className="w-px h-3.5 bg-border-hairline mx-1" />
            <button
              type="button"
              onClick={() => setFxDraft((v) => !v)}
              className={`px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
                fxDraft
                  ? 'bg-warning/20 text-warning border border-warning/40'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              FX Draft
            </button>
            {(tool === 'pen' || tool === 'brush') && (
              <>
                <div className="w-px h-3.5 bg-border-hairline mx-1" />
                <div className="flex items-center gap-1" title="Drawing color and size">
                  {SHAPE_PALETTE.slice(0, 8).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDrawColor(c)}
                      title={c}
                      className={`w-3.5 h-3.5 rounded-full cursor-pointer border ${
                        drawColor === c ? 'border-white ring-1 ring-accent' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <input
                    type="range"
                    min={1}
                    max={32}
                    value={drawSize}
                    onChange={(e) => setDrawSize(Number(e.target.value))}
                    aria-label="Brush size"
                    className="w-16 framern-range ml-1"
                  />
                  <span className="text-[9px] tabular-nums text-on-surface-subtle w-6 text-right">
                    {drawSize}px
                  </span>
                </div>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              title="Fit to Viewport"
              className="px-1.5 py-0.5 text-on-surface-muted hover:text-on-surface cursor-pointer flex items-center gap-1"
            >
              <Maximize2 className="w-3 h-3" />
              Fit
            </button>
          </div>

          <div
            ref={frameHudRef}
            onClick={(e) => e.stopPropagation()}
            className="absolute top-3 right-3 z-20 px-2 py-1 rounded bg-surface-card border border-border-hairline editor-glass text-[10px] font-mono text-on-surface-subtle tabular-nums"
          >
            Frame {initialHudMeta.frameIndex} · {initialHudMeta.renderMs.toFixed(1)} ms
          </div>

          {/* Active Scene Aspect Frame */}
          <div
            ref={stageFrameRef}
            onPointerDown={startStageDraw}
            onClick={(e) => {
              if (tool === 'pen' || tool === 'brush') e.stopPropagation();
            }}
            className="relative border border-border-strong editor-frame-shadow overflow-hidden shrink-0"
            style={{
              width: frameWidth,
              height: frameHeight,
              backgroundColor: activeProject.scene.background,
              transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
              transformOrigin: 'center center',
            }}
          >
            {/* Background scene artwork */}
            <div
              ref={previewBgRef}
              className="absolute inset-0 opacity-75 pointer-events-none"
              style={{
                transform:
                  activeCamOnly && activeCameraLayer
                    ? `scale(${cameraPreview.zoomScale.toFixed(3)})`
                    : 'scale(1)',
                filter:
                  cameraPreview.dofBlurPx > 0.15
                    ? `blur(${cameraPreview.dofBlurPx.toFixed(2)}px)`
                    : undefined,
              }}
            >
              <ProjectThumbnail
                project={activeProject}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Depth fog tint overlay in Active Cam view */}
            <div
              ref={previewFogRef}
              className="absolute inset-0 pointer-events-none"
              style={{
                background: `radial-gradient(circle at center, transparent 22%, ${cameraOpts.fogColor} 100%)`,
                opacity: activeCamOnly ? cameraPreview.fogOpacity : 0,
              }}
            />

            {/* Active Camera safe frame vs Default View frustum guide */}
            {activeCamOnly ? (
              <div className="absolute inset-4 border border-dashed border-white/20 pointer-events-none">
                {activeCameraLayer && (
                  <span
                    ref={previewCamBadgeRef}
                    className="absolute top-1 left-1.5 text-[9px] font-mono text-white/60 tabular-nums"
                  >
                    CAM · {cameraOpts.viewAngle.toFixed(1)}° · {Math.round(cameraOpts.zoomDistance)}px
                  </span>
                )}
              </div>
            ) : (
              <div className="absolute inset-7 border border-dashed border-accent/50 pointer-events-none">
                <span
                  ref={previewCamBadgeRef}
                  className="absolute -top-4 left-0 text-[9px] font-mono text-accent/85 whitespace-nowrap"
                >
                  DEFAULT VIEW · Camera Frustum ({cameraOpts.viewAngle.toFixed(1)}°)
                </span>
                <span className="w-2 h-2 border-t border-l border-accent/80 absolute -top-px -left-px" />
                <span className="w-2 h-2 border-t border-r border-accent/80 absolute -top-px -right-px" />
                <span className="w-2 h-2 border-b border-l border-accent/80 absolute -bottom-px -left-px" />
                <span className="w-2 h-2 border-b border-r border-accent/80 absolute -bottom-px -right-px" />
              </div>
            )}

            {/* Center crosshair */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-4 h-px bg-white/25" />
              <div className="h-4 w-px bg-white/25 absolute" />
            </div>

            {/* All visible visual layers synced 1:1 with Timeline Z-order, Parenting & AbsentMotion Effects */}
            {stageVisualStack.map((layerItem, stackIdx) => {
              const isSelected = selectedLayer?.id === layerItem.id;
              const inClip =
                uiPlayheadSec >= layerItem.startSec - 0.001 &&
                uiPlayheadSec <= layerItem.endSec + 0.001;
              const snap = getLayerAnimatedSnapshot(layerItem, uiPlayheadSec);
              const p = snap.properties;
              const parentDelta = resolveParentTransformDelta(layerItem, layers, uiPlayheadSec);
              const baseText =
                layerItem.textContent ??
                (layerItem.kind === 'text' ? 'FRAMERN' : layerItem.name.toUpperCase());

              const fxState = evaluateEffectsFrame(snap.effects, {
                sceneTimeSec: uiPlayheadSec,
                localTimeSec: sceneToLocalTime(uiPlayheadSec, layerItem),
                clipDurationSec: getLayerDuration(layerItem),
                bookmarks,
                bpm,
                isFxDraft: fxDraft,
                baseText,
              });

              const trans = evaluateTransition(layerItem, uiPlayheadSec, {
                width: frameWidth,
                height: frameHeight,
              });
              const opacityMul = fxState.opacityMul * (trans?.opacityMul ?? 1);
              const brightnessMul = fxState.brightnessMul * (trans?.brightnessMul ?? 1);
              const contrastMul = fxState.contrastMul * (trans?.contrastMul ?? 1);
              const blurTotalPx = fxState.blurPx + (trans?.blurPx ?? 0);
              const clipPathFinal = fxState.clipPath || trans?.clipPath;
              const maskImageFinal = fxState.maskImage || trans?.maskImage;

              const totalX = p.x + parentDelta.dx + fxState.dx + (trans?.dx ?? 0);
              const totalY = p.y + parentDelta.dy + fxState.dy + (trans?.dy ?? 0);
              const totalScale = Math.max(
                2,
                p.scale * parentDelta.scaleMul * (trans?.scaleMul ?? 1) + fxState.dScale,
              );
              const totalRot = p.rotation + parentDelta.dRot + fxState.dRotation + (trans?.rotDelta ?? 0);
              const ax = layerItem.anchorX ?? 50;
              const ay = layerItem.anchorY ?? 50;
              const layerLabel = fxState.displayTextOverride ?? baseText;
              const hasShapeData =
                layerItem.kind === 'shape' &&
                (Boolean(layerItem.shape) || (layerItem.strokes?.length ?? 0) > 0);
              const shapeW = hasShapeData ? Math.max(8, Math.round(layerItem.shape?.width ?? 220)) : 0;
              const shapeH = hasShapeData ? Math.max(8, Math.round(layerItem.shape?.height ?? 140)) : 0;
              const textStyle = layerItem.kind === 'text' ? layerItem.textStyle : undefined;

              const filterParts = [
                `brightness(${((1 + p.exposure * 0.01) * brightnessMul).toFixed(3)})`,
                `contrast(${(p.contrast * contrastMul).toFixed(0)}%)`,
                `saturate(${(p.saturation * fxState.saturateMul).toFixed(0)}%)`,
              ];
              if (fxState.grayscalePct > 0.5) filterParts.push(`grayscale(${fxState.grayscalePct.toFixed(0)}%)`);
              if (Math.abs(fxState.hueRotateDeg) > 0.5) {
                filterParts.push(`hue-rotate(${fxState.hueRotateDeg.toFixed(1)}deg)`);
              }
              if (fxState.invertPct > 0.5) filterParts.push(`invert(${fxState.invertPct}%)`);
              if (fxState.sepiaPct > 0.5) filterParts.push(`sepia(${fxState.sepiaPct}%)`);
              if (blurTotalPx > 0.1) filterParts.push(`blur(${blurTotalPx.toFixed(1)}px)`);
              if (fxState.dropShadowGlow) filterParts.push(fxState.dropShadowGlow);

              const boxSurfaceClass = hasShapeData
                ? ''
                : layerItem.kind === 'image' && layerItem.imageUrl
                ? 'w-[220px] h-[132px] bg-black/50 flex flex-col items-center justify-end p-2'
                : layerItem.kind === 'video'
                ? 'w-[248px] h-[140px] bg-indigo-950/35 flex flex-col items-center justify-center p-3'
                : layerItem.kind === 'group'
                ? 'w-[216px] h-[116px] bg-purple-500/10 flex flex-col items-center justify-center p-3'
                : layerItem.kind === 'shape'
                ? 'w-[172px] h-[100px] bg-rose-500/20 flex flex-col items-center justify-center p-3'
                : 'px-5 py-2.5 min-w-[160px]'; // text floats cleanly over media below

              return (
                <div
                  key={layerItem.id}
                  ref={(el) => {
                    stageLayerRefs.current[layerItem.id] = el;
                  }}
                  onPointerDown={(e) => startStageDrag(e, layerItem)}
                  onClick={(e) => e.stopPropagation()}
                  title={
                    isSelected
                      ? layerItem.name
                      : `Click to select "${layerItem.name}"`
                  }
                  className={`absolute left-1/2 top-1/2 ${
                    isSelected ? 'cursor-move' : 'cursor-pointer'
                  }`}
                  style={{
                    zIndex: stackIdx + 1,
                    transformOrigin: `${ax}% ${ay}%`,
                    transform: `translate(calc(-50% + ${totalX}px), calc(-50% + ${totalY}px)) perspective(900px) rotateX(${fxState.rotX}deg) rotateY(${fxState.rotY}deg) skewX(${fxState.skewX}deg) skewY(${fxState.skewY}deg) scale(${totalScale / 100}) rotate(${totalRot}deg) rotateZ(${fxState.rotZ}deg)`,
                    opacity: inClip
                      ? clamp((p.opacity / 100) * opacityMul, 0, 1)
                      : isSelected
                      ? clamp((p.opacity / 100) * opacityMul * 0.28, 0, 1)
                      : 0,
                    visibility: inClip || isSelected ? 'visible' : 'hidden',
                    pointerEvents: inClip || isSelected ? 'auto' : 'none',
                    mixBlendMode: p.blendMode,
                    filter: filterParts.join(' '),
                    clipPath: clipPathFinal || undefined,
                    maskImage: maskImageFinal || undefined,
                    WebkitMaskImage: maskImageFinal || undefined,
                    maskSize: maskImageFinal ? '100% 100%' : undefined,
                    WebkitMaskSize: maskImageFinal ? '100% 100%' : undefined,
                    maskRepeat: maskImageFinal ? 'no-repeat' : undefined,
                    WebkitMaskRepeat: maskImageFinal ? 'no-repeat' : undefined,
                  }}
                >
                  {/* Repeat / Echo ghost clones */}
                  {!hasShapeData && fxState.repeatCopies.map((copy, ci) => (
                    <div
                      key={`rep-${ci}`}
                      aria-hidden="true"
                      className={`absolute inset-0 pointer-events-none select-none flex items-center justify-center ${boxSurfaceClass}`}
                      style={{
                        transform: `translate(${copy.dx}px, ${copy.dy}px) rotate(${copy.rot}deg) scale(${copy.scale ?? 1})`,
                        opacity: copy.opacity,
                        borderWidth: `${p.borderWidth}px`,
                        borderStyle: 'solid',
                        borderColor: p.borderColor,
                        borderRadius: `${p.borderRadius}px`,
                        filter: copy.blur && copy.blur > 0.05 ? `blur(${copy.blur.toFixed(1)}px)` : undefined,
                      }}
                    >
                      <span className="font-bold tracking-wider text-white/70 text-[16px]">
                        {layerLabel}
                      </span>
                    </div>
                  ))}

                  <div
                    ref={isSelected ? previewLayerBorderRef : undefined}
                    className={`relative overflow-visible ${
                      hasShapeData
                        ? 'flex items-center justify-center'
                        : `text-center ${boxSurfaceClass}`
                    }`}
                    style={{
                      width: hasShapeData ? shapeW : undefined,
                      height: hasShapeData ? shapeH : undefined,
                      borderWidth: hasShapeData
                        ? 0
                        : isSelected
                        ? `${Math.max(1, p.borderWidth)}px`
                        : `${p.borderWidth}px`,
                      borderStyle: isSelected && !inClip ? 'dashed' : 'solid',
                      borderColor:
                        isSelected && p.borderWidth === 0 && !hasShapeData
                          ? 'var(--accent)'
                          : p.borderColor,
                      borderRadius: `${p.borderRadius}px`,
                      boxShadow: hasShapeData && isSelected ? '0 0 0 1px var(--accent)' : undefined,
                    }}
                  >
                    {layerItem.kind === 'image' && layerItem.imageUrl && (
                      <img
                        src={layerItem.imageUrl}
                        alt={layerItem.name}
                        draggable={false}
                        className="absolute inset-0 w-full h-full object-cover pointer-events-none select-none"
                        style={{
                          borderRadius: `${Math.max(0, p.borderRadius - p.borderWidth)}px`,
                        }}
                      />
                    )}

                    {hasShapeData && (
                      <div className="relative leading-none pointer-events-none select-none">
                        <ShapeLayerVisual layer={layerItem} />
                      </div>
                    )}

                    {isSelected && !hasShapeData && (
                      <>
                        <div
                          ref={previewRgbLeftRef}
                          className="absolute inset-0 flex items-center justify-center text-[18px] font-bold tracking-wider text-cyan-400/70 pointer-events-none select-none"
                          style={{
                            opacity: fxState.rgbSplitPx > 0.3 ? 1 : 0,
                            transform: `translate(${(-Math.cos((fxState.rgbSplitAngle * Math.PI) / 180) * fxState.rgbSplitPx).toFixed(2)}px, ${(-Math.sin((fxState.rgbSplitAngle * Math.PI) / 180) * fxState.rgbSplitPx).toFixed(2)}px)`,
                          }}
                        >
                          {layerLabel}
                        </div>
                        <div
                          ref={previewRgbRightRef}
                          className="absolute inset-0 flex items-center justify-center text-[18px] font-bold tracking-wider text-rose-400/70 pointer-events-none select-none"
                          style={{
                            opacity: fxState.rgbSplitPx > 0.3 ? 1 : 0,
                            transform: `translate(${(Math.cos((fxState.rgbSplitAngle * Math.PI) / 180) * fxState.rgbSplitPx).toFixed(2)}px, ${(Math.sin((fxState.rgbSplitAngle * Math.PI) / 180) * fxState.rgbSplitPx).toFixed(2)}px)`,
                          }}
                        >
                          {layerLabel}
                        </div>
                      </>
                    )}

                    {!hasShapeData && (
                      <div
                        ref={(el) => {
                          previewTextRefs.current[layerItem.id] = el;
                        }}
                        className={`relative font-bold tracking-wider text-white whitespace-pre-wrap ${
                          textStyle
                            ? ''
                            : 'drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]'
                        } ${
                          layerItem.kind === 'image' && layerItem.imageUrl
                            ? 'text-[10px] px-2 py-0.5 rounded bg-black/75'
                            : layerItem.kind === 'text'
                            ? textStyle
                              ? ''
                              : 'text-[22px]'
                            : 'text-[13px]'
                        }`}
                        style={{
                          fontFamily: textStyle ? fontStack(textStyle.fontFamily) : undefined,
                          fontSize: textStyle ? `${Math.max(6, textStyle.fontSize)}px` : undefined,
                          color: textStyle?.color,
                          textAlign: textStyle?.align,
                          width: textStyle?.width ? `${textStyle.width}px` : undefined,
                          maxWidth: textStyle?.width ? `${textStyle.width}px` : undefined,
                          overflowWrap: textStyle ? 'anywhere' : undefined,
                          letterSpacing: fxState.letterSpacingPx
                            ? `${fxState.letterSpacingPx}px`
                            : textStyle?.letterSpacing
                            ? `${textStyle.letterSpacing}px`
                            : undefined,
                          lineHeight:
                            fxState.lineHeightMul !== 1
                              ? fxState.lineHeightMul
                              : textStyle?.lineHeight ?? undefined,
                          fontWeight:
                            fxState.fontWeightOverride ??
                            (textStyle ? textStyle.fontWeight : undefined),
                          WebkitTextStroke:
                            textStyle?.outline && (textStyle.strokeWidth ?? 0) > 0
                              ? `${textStyle.strokeWidth}px ${textStyle.strokeColor ?? '#000000'}`
                              : undefined,
                          paintOrder: textStyle?.outline ? 'stroke fill' : undefined,
                          textShadow: (() => {
                            const base =
                              textStyle?.shadow === false
                                ? []
                                : textStyle
                                ? textStyle.shadow
                                  ? ['0 2px 8px rgba(0, 0, 0, 0.85)']
                                  : []
                                : layerItem.kind === 'text'
                                ? []
                                : ['0 2px 8px rgba(0, 0, 0, 0.85)'];
                            const all = [...base, ...fxState.textShadowExtra];
                            return all.length > 0 ? all.join(', ') : undefined;
                          })(),
                        }}
                      >
                        {layerLabel}
                      </div>
                    )}

                    {isSelected && !layerItem.locked && (
                      <>
                        {[
                          '-top-1 -left-1',
                          '-top-1 left-1/2 -translate-x-1/2',
                          '-top-1 -right-1',
                          'top-1/2 -right-1 -translate-y-1/2',
                          '-bottom-1 -right-1',
                          '-bottom-1 left-1/2 -translate-x-1/2',
                          '-bottom-1 -left-1',
                          'top-1/2 -left-1 -translate-y-1/2',
                        ].map((pos) => (
                          <span
                            key={pos}
                            className={`w-2 h-2 bg-accent border border-canvas absolute pointer-events-none ${pos}`}
                          />
                        ))}
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Scene-wide AbsentMotion FX overlays (Vignette, Beat Flash, Scanlines, Film Grain) */}
            <div
              ref={previewScanlinesRef}
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: 0,
                backgroundImage:
                  'repeating-linear-gradient(to bottom, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 1px, transparent 1px, transparent 3px)',
              }}
            />
            <div
              ref={previewGrainRef}
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: 0,
                backgroundImage:
                  'radial-gradient(rgba(255,255,255,0.22) 1px, transparent 0)',
                backgroundSize: '3px 3px',
              }}
            />
            <div
              ref={previewFlashOverlayRef}
              className="absolute inset-0 bg-white pointer-events-none"
              style={{ opacity: 0 }}
            />
            <div
              ref={previewVignetteRef}
              className="absolute inset-0 pointer-events-none"
              style={{
                opacity: 0,
                background: 'radial-gradient(circle at center, transparent 42%, rgba(0,0,0,0.4) 100%)',
              }}
            />

            {/* AbsentMotion FX overlay renderer (all procedural / 3D / particle / warp overlays) */}
            <canvas
              ref={fxOverlayCanvasRef}
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{ width: '100%', height: '100%', zIndex: 9000 }}
            />

            {/* Round Animate button at the bottom right of the preview */}
            {selectedLayer && layerCanAnimate(selectedLayer) && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  setAnimModal({ open: true, mode: 'animation' });
                }}
                title="Animate this layer (In, Out, Loop)"
                aria-label="Animate this layer"
                className="absolute bottom-3 right-3 z-[9100] w-11 h-11 rounded-full bg-accent text-accent-ink shadow-xl ring-4 ring-black/35 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
              </button>
            )}
          </div>
        </section>

        {/* Right Inspector (304px) */}
        <aside className="w-[304px] shrink-0 bg-sidebar border-l border-border-hairline flex flex-col min-h-0">
          {/* Inspector Header */}
          <div className="px-3 py-2.5 border-b border-border-hairline flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <div className="text-[12px] font-semibold text-on-surface truncate">
                {selectedLayer?.name ?? 'No Element Selected'}
              </div>
              <div className="text-[10px] font-mono text-on-surface-subtle uppercase">
                {selectedLayer ? `${selectedLayer.kind} inspector` : 'Click canvas or timeline'}
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {selectedLayer && (
                <button
                  type="button"
                  onClick={clearSelection}
                  title="Unselect Element (Esc)"
                  className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                disabled={!selectedLayer}
                onClick={() => selectedLayer && copyStyle(selectedLayer.properties, selectedLayer.effects)}
                title="Copy Style & Effects (Ctrl+Shift+C)"
                className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-35 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!selectedLayer || !copiedStyle}
                onClick={handlePasteStyle}
                title="Paste Style & Effects (Ctrl+Shift+V)"
                className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-35 cursor-pointer"
              >
                <ClipboardPaste className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Dynamic Inspector Tabs with subtle --accent keyframe indicator dots */}
          <div className="px-1.5 pt-2 border-b border-border-hairline flex items-center gap-0.5 shrink-0 overflow-x-auto framern-scroll">
            {(selectedLayer?.kind === 'camera'
              ? ([
                  ['transform', 'Transform'],
                  ['camera', 'Camera Options'],
                  ['effects', 'Effects'],
                ] as [InspectorTab, string][])
              : selectedLayer?.kind === 'audio' || selectedLayer?.kind === 'video'
              ? ([
                  ['transform', 'Transform'],
                  ['audio', 'Audio'],
                  ['effects', 'Effects'],
                ] as [InspectorTab, string][])
              : selectedLayer?.kind === 'shape'
              ? ([
                  ['transform', 'Transform'],
                  ['shape', 'Shape'],
                  ['color', 'Color'],
                  ['border', 'Border'],
                  ['blend', 'Blend'],
                  ['effects', 'Effects'],
                ] as [InspectorTab, string][])
              : ([
                  ['transform', 'Transform'],
                  ['color', 'Color'],
                  ['border', 'Border'],
                  ['blend', 'Blend'],
                  ['effects', 'Effects'],
                ] as [InspectorTab, string][])
            ).map(([id, label]) => {
              const hasKf = tabHasKeyframes(selectedLayer, id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setInspectorTab(id)}
                  className={`flex-1 shrink-0 px-2 py-1.5 text-[11px] font-medium border-b-2 transition-colors cursor-pointer whitespace-nowrap flex items-center justify-center gap-1 ${
                    inspectorTab === id
                      ? 'border-accent text-on-surface'
                      : 'border-transparent text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  <span>{label}</span>
                  {hasKf && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-accent shrink-0"
                      title={`Has animated keyframes inside ${label}`}
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Inspector Body */}
          <div className="flex-1 min-h-0 overflow-y-auto framern-scroll p-3 space-y-2.5">
            {!selectedLayer || !evaluatedSelected ? (
              <p className="text-[12px] text-on-surface-subtle text-center py-8">
                Select a layer in the timeline to edit properties.
              </p>
            ) : inspectorTab === 'camera' && selectedLayer.kind === 'camera' ? (
              <CameraInspectorPanel
                layer={selectedLayer}
                options={evaluatedSelected.cameraOptions}
                localTime={selectedLocalTime}
                activePropPath={
                  activePropertyId?.layerId === selectedLayer.id ? activePropertyId.propPath : null
                }
                isPropLocked={(path) => isPropLocked(selectedLayer.id, path)}
                onSelectProp={(path) => setActivePropertyId({ layerId: selectedLayer.id, propPath: path })}
                onToggleKeyframe={(path) => handleToggleKeyframe(selectedLayer.id, path)}
                onJumpToLocalTime={(lt) => applyPlayhead(localToSceneTime(lt, selectedLayer), false, true)}
                onSetValue={(path, val, editKey) => setLayerPropValue(selectedLayer.id, path, val, editKey)}
                onReset={() =>
                  mutateLayer(selectedLayer.id, (l) => ({
                    ...l,
                    cameraOptions: { ...DEFAULT_CAMERA_OPTIONS },
                  }))
                }
              />
            ) : inspectorTab === 'audio' &&
              (selectedLayer.kind === 'audio' || selectedLayer.kind === 'video') ? (
              <AudioInspectorPanel
                layer={selectedLayer}
                sceneTimeSec={uiPlayheadSec}
                localTime={selectedLocalTime}
                volumeValue={getLayerVolume(selectedLayer, uiPlayheadSec)}
                activePropPath={
                  activePropertyId?.layerId === selectedLayer.id ? activePropertyId.propPath : null
                }
                locked={selectedLayer.locked}
                levels={masterLevels}
                playing={playing}
                onSelectProp={(path) => setActivePropertyId({ layerId: selectedLayer.id, propPath: path })}
                onTogglePropKeyframe={(path) => handleToggleKeyframe(selectedLayer.id, path)}
                onJumpLocalTime={(lt) =>
                  applyPlayhead(localToSceneTime(lt, selectedLayer), false, true)
                }
                onSetVolume={(v, k) => setLayerPropValue(selectedLayer.id, PROP_PATHS.volume, v, k)}
                onMutate={(updater, editKey) => mutateLayer(selectedLayer.id, updater, editKey)}
                onMarkBeats={() => void runMarkBeats(selectedLayer)}
                onOpenCaptions={() => openAi('captions')}
                onOpenReduceNoise={() => openAi('reduce-noise')}
                onToast={(message, tone) => toast(message, tone)}
              />
            ) : inspectorTab === 'shape' && selectedLayer.kind === 'shape' ? (
              (() => {
                const sh = selectedLayer.shape;
                if (!sh) {
                  return (
                    <div className="p-3 rounded-lg bg-surface-card border border-border-hairline text-[11px] text-on-surface-muted space-y-1.5">
                      <div className="font-semibold text-on-surface">Shape Layer</div>
                      <p>
                        Add a built-in shape from Add → Shapes, or draw with the Pen Tool or Freehand
                        brush. Shape options appear here.
                      </p>
                    </div>
                  );
                }
                const def = SHAPE_BY_ID[sh.type];
                const opts = def?.options ?? [];
                const fallbackName =
                  sh.type === 'vector'
                    ? 'Vector Path'
                    : sh.type === 'freehand'
                    ? 'Freehand Drawing'
                    : sh.type === 'svg'
                    ? 'Imported SVG'
                    : 'Shape';
                const patchShape = (
                  patch: Partial<LayerShapeData>,
                  editKey?: string,
                ) =>
                  mutateLayer(
                    selectedLayer.id,
                    (l) => ({ ...l, shape: l.shape ? { ...l.shape, ...patch } : l.shape }),
                    editKey,
                  );
                const numField = (
                  label: string,
                  value: number,
                  min: number,
                  max: number,
                  step: number,
                  unit: string,
                  onValue: (n: number) => void,
                ) => (
                  <label key={label} className="block space-y-1">
                    <div className="flex justify-between text-[10px] text-on-surface-muted">
                      <span>{label}</span>
                      <span className="font-mono tabular-nums">
                        {Number.isInteger(step) ? Math.round(value) : Number(value.toFixed(1))}
                        {unit}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={min}
                      max={max}
                      step={step}
                      value={value}
                      disabled={selectedLayer.locked}
                      onChange={(e) => onValue(Number(e.target.value))}
                      className="w-full framern-range"
                    />
                  </label>
                );
                const mainOpts = opts.filter((o) => o.section !== 'Advanced');
                const advOpts = opts.filter((o) => o.section === 'Advanced');
                return (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 p-2 rounded-lg bg-surface-card border border-border-hairline">
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-on-surface truncate">
                          {def?.name ?? fallbackName}
                        </div>
                        <div className="text-[9px] font-mono uppercase text-on-surface-subtle">
                          {sh.type} · {Math.round(sh.width)}×{Math.round(sh.height)}
                        </div>
                      </div>
                      {sh.type === 'vector' && (
                        <button
                          type="button"
                          disabled={selectedLayer.locked}
                          onClick={() =>
                            patchShape(
                              { closed: !sh.closed },
                              `shape-closed-${selectedLayer.id}`,
                            )
                          }
                          className="h-7 px-2 rounded-md border border-border-strong bg-sidebar text-[10px] text-on-surface hover:border-accent cursor-pointer whitespace-nowrap disabled:opacity-40"
                        >
                          {sh.closed ? 'Open Path' : 'Close Path'}
                        </button>
                      )}
                    </div>

                    {sh.type !== 'freehand' && (
                      <div className="p-2 rounded-lg bg-surface-card border border-border-hairline space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase text-on-surface-subtle">
                            Fill
                          </span>
                          <StudioColorPicker
                            compact
                            align="end"
                            value={sh.fill ?? '#7B61FF'}
                            onChange={(hex) =>
                              patchShape({ fill: hex }, `shape-fill-${selectedLayer.id}`)
                            }
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] font-mono uppercase text-on-surface-subtle">
                            Stroke
                          </span>
                          <StudioColorPicker
                            compact
                            align="end"
                            value={sh.stroke ?? '#FFFFFF'}
                            onChange={(hex) =>
                              patchShape({ stroke: hex }, `shape-stroke-${selectedLayer.id}`)
                            }
                          />
                        </div>
                        {numField(
                          'Stroke Width',
                          sh.strokeWidth ?? 0,
                          0,
                          20,
                          0.5,
                          'px',
                          (n) => patchShape({ strokeWidth: n }, `shape-sw-${selectedLayer.id}`),
                        )}
                      </div>
                    )}

                    <div className="p-2 rounded-lg bg-surface-card border border-border-hairline space-y-2">
                      {numField(
                        'Round Corners',
                        sh.roundCorners ?? 0,
                        0,
                        60,
                        1,
                        'px',
                        (n) => patchShape({ roundCorners: n }, `shape-rc-${selectedLayer.id}`),
                      )}
                      {numField(
                        'Width',
                        sh.width ?? 140,
                        20,
                        900,
                        1,
                        'px',
                        (n) => patchShape({ width: n }, `shape-w-${selectedLayer.id}`),
                      )}
                      {numField(
                        'Height',
                        sh.height ?? 100,
                        20,
                        900,
                        1,
                        'px',
                        (n) => patchShape({ height: n }, `shape-h-${selectedLayer.id}`),
                      )}
                    </div>

                    {mainOpts.length > 0 && (
                      <div className="p-2 rounded-lg bg-surface-card border border-border-hairline space-y-2">
                        <div className="text-[10px] font-mono uppercase text-on-surface-subtle">
                          {def?.name ?? 'Shape'} Options
                        </div>
                        {mainOpts.map((o) => {
                          const val = sh.params?.[o.key] ?? o.defaultValue;
                          return numField(
                            o.label,
                            val,
                            o.min,
                            o.max,
                            o.count ? 1 : o.step,
                            '',
                            (n) =>
                              patchShape(
                                {
                                  params: {
                                    ...(sh.params ?? {}),
                                    [o.key]: o.count ? Math.round(n) : n,
                                  },
                                },
                                `shape-opt-${o.key}-${selectedLayer.id}`,
                              ),
                            );
                        })}
                      </div>
                    )}

                    {advOpts.length > 0 && (
                      <div className="p-2 rounded-lg bg-surface-card border border-border-hairline space-y-2">
                        <div className="text-[10px] font-mono uppercase text-on-surface-subtle">
                          Advanced
                        </div>
                        {advOpts.map((o) => {
                          const val = sh.params?.[o.key] ?? o.defaultValue;
                          return numField(
                            o.label,
                            val,
                            o.min,
                            o.max,
                            o.count ? 1 : o.step,
                            '',
                            (n) =>
                              patchShape(
                                {
                                  params: {
                                    ...(sh.params ?? {}),
                                    [o.key]: o.count ? Math.round(n) : n,
                                  },
                                },
                                `shape-opt-${o.key}-${selectedLayer.id}`,
                              ),
                            );
                        })}
                      </div>
                    )}

                    {sh.type === 'freehand' && (
                      <div className="p-2 rounded-lg bg-surface-card border border-border-hairline flex items-center justify-between gap-2">
                        <span className="text-[11px] text-on-surface-muted">
                          {(selectedLayer.strokes ?? []).length} stroke
                          {(selectedLayer.strokes ?? []).length === 1 ? '' : 's'}
                        </span>
                        <button
                          type="button"
                          disabled={selectedLayer.locked || (selectedLayer.strokes ?? []).length === 0}
                          onClick={() =>
                            mutateLayer(
                              selectedLayer.id,
                              (l) => ({ ...l, strokes: [] }),
                              `shape-clear-${selectedLayer.id}`,
                            )
                          }
                          className="h-7 px-2 rounded-md border border-border-strong bg-sidebar text-[10px] text-on-surface hover:border-accent cursor-pointer disabled:opacity-40"
                        >
                          Clear Strokes
                        </button>
                      </div>
                    )}

                    {sh.type === 'svg' && (
                      <p className="text-[10px] text-on-surface-subtle px-1">
                        Imported SVG artwork — fill, stroke, size and corners apply around it.
                      </p>
                    )}
                  </div>
                );
              })()
            ) : inspectorTab === 'transform' ? (
              <div className="space-y-2">
                {selectedLayer.kind === 'text' && (
                  <div className="p-2 rounded-lg bg-surface-card border border-border-hairline space-y-1">
                    <label className="text-[10px] font-mono uppercase text-on-surface-subtle block">
                      Text Content
                    </label>
                    <input
                      type="text"
                      value={selectedLayer.textContent ?? 'FRAMERN'}
                      disabled={selectedLayer.locked}
                      onChange={(e) =>
                        mutateLayer(
                          selectedLayer.id,
                          (l) => ({ ...l, textContent: e.target.value }),
                          `text-edit-${selectedLayer.id}`,
                        )
                      }
                      placeholder="Enter layer text..."
                      className="w-full h-7 px-2 rounded bg-canvas border border-border-strong text-[12px] text-on-surface focus:outline-none focus:border-accent"
                    />
                    <button
                      type="button"
                      onClick={() => setTextEditorOpen(true)}
                      className="w-full h-7 rounded-md border border-border-strong bg-sidebar text-[11px] text-on-surface-muted hover:text-on-surface hover:border-accent flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Type className="w-3 h-3" />
                      Edit Text & Font Style…
                    </button>
                  </div>
                )}

                {(
                  [
                    ['x', PROP_PATHS.x, 'Position X', -600, 600, 'px'],
                    ['y', PROP_PATHS.y, 'Position Y', -400, 400, 'px'],
                    ['scale', PROP_PATHS.scale, 'Scale', 10, 300, '%'],
                    ['rotation', PROP_PATHS.rotation, 'Rotation', -180, 180, '°'],
                    ['opacity', PROP_PATHS.opacity, 'Opacity', 0, 100, '%'],
                  ] as const
                ).map(([key, propPath, label, min, max, unit]) => {
                  const locked = selectedLayer.locked || isPropLocked(selectedLayer.id, propPath);
                  const liveVal = Math.round(evaluatedSelected.properties[key]);
                  return (
                    <InspectorParamRow
                      key={propPath}
                      label={label}
                      propPath={propPath}
                      track={getPropertyTrack(selectedLayer, propPath)}
                      localTime={selectedLocalTime}
                      active={
                        activePropertyId?.layerId === selectedLayer.id &&
                        activePropertyId?.propPath === propPath
                      }
                      locked={locked}
                      valueLabel={`${liveVal}${unit}`}
                      onSelect={() => setActivePropertyId({ layerId: selectedLayer.id, propPath })}
                      onToggleKeyframe={() => handleToggleKeyframe(selectedLayer.id, propPath)}
                      onJumpToLocalTime={(lt) =>
                        applyPlayhead(localToSceneTime(lt, selectedLayer), false, true)
                      }
                    >
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={liveVal}
                        disabled={locked}
                        onChange={(e) => {
                          setActivePropertyId({ layerId: selectedLayer.id, propPath });
                          setLayerPropValue(
                            selectedLayer.id,
                            propPath,
                            Number(e.target.value),
                            `prop-${key}-${selectedLayer.id}`,
                          );
                        }}
                        className="w-full framern-range"
                      />
                    </InspectorParamRow>
                  );
                })}

                {/* Anchor Pivot & Layer Parenting (AbsentMotion Windows flow) */}
                <div className="p-2 rounded-lg bg-surface-card border border-border-hairline space-y-2 mt-1">
                  <div className="flex items-center justify-between text-[10px] font-mono uppercase text-on-surface-subtle">
                    <span>Anchor / Pivot</span>
                    <span className="tabular-nums text-on-surface-muted">
                      {selectedLayer.anchorX ?? 50}% × {selectedLayer.anchorY ?? 50}%
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={selectedLayer.anchorX ?? 50}
                      disabled={selectedLayer.locked}
                      title="Anchor Origin X (%)"
                      onChange={(e) =>
                        mutateLayer(
                          selectedLayer.id,
                          (l) => ({ ...l, anchorX: Number(e.target.value) }),
                          `anchor-x-${selectedLayer.id}`,
                        )
                      }
                      className="w-full framern-range"
                    />
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={selectedLayer.anchorY ?? 50}
                      disabled={selectedLayer.locked}
                      title="Anchor Origin Y (%)"
                      onChange={(e) =>
                        mutateLayer(
                          selectedLayer.id,
                          (l) => ({ ...l, anchorY: Number(e.target.value) }),
                          `anchor-y-${selectedLayer.id}`,
                        )
                      }
                      className="w-full framern-range"
                    />
                  </div>

                  {selectedLayer.kind !== 'audio' && (
                    <div className="pt-1 border-t border-border-hairline space-y-1">
                      <label className="text-[10px] font-mono uppercase text-on-surface-subtle block">
                        Parent Layer
                      </label>
                      <select
                        value={selectedLayer.parentId ?? ''}
                        disabled={selectedLayer.locked}
                        onChange={(e) =>
                          mutateLayer(selectedLayer.id, (l) => ({
                            ...l,
                            parentId: e.target.value || undefined,
                          }))
                        }
                        className="w-full h-7 px-2 rounded bg-canvas border border-border-strong text-[11px] text-on-surface focus:outline-none focus:border-accent"
                      >
                        <option value="">None (World Space)</option>
                        {layers
                          .filter((l) => l.id !== selectedLayer.id && l.kind !== 'audio')
                          .map((l) => (
                            <option key={l.id} value={l.id}>
                              {l.name}
                            </option>
                          ))}
                      </select>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setLayerPropValue(selectedLayer.id, PROP_PATHS.x, 0);
                    setLayerPropValue(selectedLayer.id, PROP_PATHS.y, 0);
                    setLayerPropValue(selectedLayer.id, PROP_PATHS.scale, 100);
                    setLayerPropValue(selectedLayer.id, PROP_PATHS.rotation, 0);
                    setLayerPropValue(selectedLayer.id, PROP_PATHS.opacity, 100);
                    mutateLayer(selectedLayer.id, (l) => ({
                      ...l,
                      anchorX: 50,
                      anchorY: 50,
                    }));
                  }}
                  className="w-full h-7 rounded border border-border-strong text-[11px] text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer mt-1"
                >
                  Reset Transform
                </button>
              </div>
            ) : inspectorTab === 'color' ? (
              <div className="space-y-1.5">
                {(
                  [
                    ['exposure', PROP_PATHS.exposure, 'Exposure', -60, 60, ''],
                    ['contrast', PROP_PATHS.contrast, 'Contrast', 40, 200, '%'],
                    ['saturation', PROP_PATHS.saturation, 'Saturation', 0, 200, '%'],
                  ] as const
                ).map(([key, propPath, label, min, max, unit]) => {
                  const locked = selectedLayer.locked || isPropLocked(selectedLayer.id, propPath);
                  const liveVal = Math.round(evaluatedSelected.properties[key]);
                  return (
                    <InspectorParamRow
                      key={propPath}
                      label={label}
                      propPath={propPath}
                      track={getPropertyTrack(selectedLayer, propPath)}
                      localTime={selectedLocalTime}
                      active={
                        activePropertyId?.layerId === selectedLayer.id &&
                        activePropertyId?.propPath === propPath
                      }
                      locked={locked}
                      valueLabel={`${liveVal}${unit}`}
                      onSelect={() => setActivePropertyId({ layerId: selectedLayer.id, propPath })}
                      onToggleKeyframe={() => handleToggleKeyframe(selectedLayer.id, propPath)}
                      onJumpToLocalTime={(lt) =>
                        applyPlayhead(localToSceneTime(lt, selectedLayer), false, true)
                      }
                    >
                      <input
                        type="range"
                        min={min}
                        max={max}
                        value={liveVal}
                        disabled={locked}
                        onChange={(e) => {
                          setActivePropertyId({ layerId: selectedLayer.id, propPath });
                          setLayerPropValue(
                            selectedLayer.id,
                            propPath,
                            Number(e.target.value),
                            `color-${key}-${selectedLayer.id}`,
                          );
                        }}
                        className="w-full framern-range"
                      />
                    </InspectorParamRow>
                  );
                })}
              </div>
            ) : inspectorTab === 'border' ? (
              <div className="space-y-1.5">
                <InspectorParamRow
                  label="Border Width"
                  propPath={PROP_PATHS.borderWidth}
                  track={getPropertyTrack(selectedLayer, PROP_PATHS.borderWidth)}
                  localTime={selectedLocalTime}
                  active={
                    activePropertyId?.layerId === selectedLayer.id &&
                    activePropertyId?.propPath === PROP_PATHS.borderWidth
                  }
                  locked={selectedLayer.locked || isPropLocked(selectedLayer.id, PROP_PATHS.borderWidth)}
                  valueLabel={`${Math.round(evaluatedSelected.properties.borderWidth)}px`}
                  onSelect={() =>
                    setActivePropertyId({ layerId: selectedLayer.id, propPath: PROP_PATHS.borderWidth })
                  }
                  onToggleKeyframe={() => handleToggleKeyframe(selectedLayer.id, PROP_PATHS.borderWidth)}
                  onJumpToLocalTime={(lt) =>
                    applyPlayhead(localToSceneTime(lt, selectedLayer), false, true)
                  }
                >
                  <input
                    type="range"
                    min={0}
                    max={12}
                    value={Math.round(evaluatedSelected.properties.borderWidth)}
                    disabled={selectedLayer.locked || isPropLocked(selectedLayer.id, PROP_PATHS.borderWidth)}
                    onChange={(e) => {
                      setActivePropertyId({ layerId: selectedLayer.id, propPath: PROP_PATHS.borderWidth });
                      setLayerPropValue(
                        selectedLayer.id,
                        PROP_PATHS.borderWidth,
                        Number(e.target.value),
                        `border-w-${selectedLayer.id}`,
                      );
                    }}
                    className="w-full framern-range"
                  />
                </InspectorParamRow>

                <InspectorParamRow
                  label="Corner Radius"
                  propPath={PROP_PATHS.borderRadius}
                  track={getPropertyTrack(selectedLayer, PROP_PATHS.borderRadius)}
                  localTime={selectedLocalTime}
                  active={
                    activePropertyId?.layerId === selectedLayer.id &&
                    activePropertyId?.propPath === PROP_PATHS.borderRadius
                  }
                  locked={selectedLayer.locked || isPropLocked(selectedLayer.id, PROP_PATHS.borderRadius)}
                  valueLabel={`${Math.round(evaluatedSelected.properties.borderRadius)}px`}
                  onSelect={() =>
                    setActivePropertyId({ layerId: selectedLayer.id, propPath: PROP_PATHS.borderRadius })
                  }
                  onToggleKeyframe={() => handleToggleKeyframe(selectedLayer.id, PROP_PATHS.borderRadius)}
                  onJumpToLocalTime={(lt) =>
                    applyPlayhead(localToSceneTime(lt, selectedLayer), false, true)
                  }
                >
                  <input
                    type="range"
                    min={0}
                    max={48}
                    value={Math.round(evaluatedSelected.properties.borderRadius)}
                    disabled={selectedLayer.locked || isPropLocked(selectedLayer.id, PROP_PATHS.borderRadius)}
                    onChange={(e) => {
                      setActivePropertyId({ layerId: selectedLayer.id, propPath: PROP_PATHS.borderRadius });
                      setLayerPropValue(
                        selectedLayer.id,
                        PROP_PATHS.borderRadius,
                        Number(e.target.value),
                        `border-r-${selectedLayer.id}`,
                      );
                    }}
                    className="w-full framern-range"
                  />
                </InspectorParamRow>

                <InspectorParamRow
                  label="Stroke Color"
                  propPath={PROP_PATHS.borderColor}
                  track={getPropertyTrack(selectedLayer, PROP_PATHS.borderColor)}
                  localTime={selectedLocalTime}
                  active={
                    activePropertyId?.layerId === selectedLayer.id &&
                    activePropertyId?.propPath === PROP_PATHS.borderColor
                  }
                  locked={selectedLayer.locked || isPropLocked(selectedLayer.id, PROP_PATHS.borderColor)}
                  valueLabel={evaluatedSelected.properties.borderColor.toUpperCase()}
                  onSelect={() =>
                    setActivePropertyId({ layerId: selectedLayer.id, propPath: PROP_PATHS.borderColor })
                  }
                  onToggleKeyframe={() => handleToggleKeyframe(selectedLayer.id, PROP_PATHS.borderColor)}
                  onJumpToLocalTime={(lt) =>
                    applyPlayhead(localToSceneTime(lt, selectedLayer), false, true)
                  }
                >
                  <div className="flex justify-end pt-0.5">
                    <StudioColorPicker
                      compact
                      align="end"
                      value={evaluatedSelected.properties.borderColor}
                      onChange={(hex) => {
                        if (selectedLayer.locked || isPropLocked(selectedLayer.id, PROP_PATHS.borderColor)) return;
                        setActivePropertyId({ layerId: selectedLayer.id, propPath: PROP_PATHS.borderColor });
                        setLayerPropValue(
                          selectedLayer.id,
                          PROP_PATHS.borderColor,
                          hex,
                          `border-c-${selectedLayer.id}`,
                        );
                      }}
                    />
                  </div>
                </InspectorParamRow>
              </div>
            ) : inspectorTab === 'blend' ? (
              <InspectorParamRow
                label="Blend Mode"
                propPath={PROP_PATHS.blendMode}
                track={getPropertyTrack(selectedLayer, PROP_PATHS.blendMode)}
                localTime={selectedLocalTime}
                active={
                  activePropertyId?.layerId === selectedLayer.id &&
                  activePropertyId?.propPath === PROP_PATHS.blendMode
                }
                locked={selectedLayer.locked || isPropLocked(selectedLayer.id, PROP_PATHS.blendMode)}
                valueLabel={evaluatedSelected.properties.blendMode}
                onSelect={() =>
                  setActivePropertyId({ layerId: selectedLayer.id, propPath: PROP_PATHS.blendMode })
                }
                onToggleKeyframe={() => handleToggleKeyframe(selectedLayer.id, PROP_PATHS.blendMode)}
                onJumpToLocalTime={(lt) =>
                  applyPlayhead(localToSceneTime(lt, selectedLayer), false, true)
                }
              >
                <div className="space-y-1.5 pt-1">
                  {BLEND_MODES.map((m) => {
                    const active = evaluatedSelected.properties.blendMode === m.value;
                    return (
                      <button
                        key={m.value}
                        type="button"
                        disabled={selectedLayer.locked || isPropLocked(selectedLayer.id, PROP_PATHS.blendMode)}
                        onClick={(e) => {
                          e.stopPropagation();
                          setActivePropertyId({ layerId: selectedLayer.id, propPath: PROP_PATHS.blendMode });
                          setLayerPropValue(selectedLayer.id, PROP_PATHS.blendMode, m.value);
                        }}
                        className={`w-full px-3 py-1.5 rounded-md border text-[12px] flex items-center justify-between cursor-pointer disabled:opacity-45 ${
                          active
                            ? 'bg-accent text-accent-ink border-transparent font-semibold'
                            : 'bg-surface-card border-border-hairline text-on-surface-muted hover:text-on-surface hover:border-border-strong'
                        }`}
                      >
                        <span>{m.label}</span>
                        {active && <Check className="w-3.5 h-3.5" />}
                      </button>
                    );
                  })}
                </div>
              </InspectorParamRow>
            ) : (
              /* Effects Stack Tab */
              <div className="space-y-2.5">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEffectModalOpen(true)}
                    className="flex-1 h-8 rounded-md bg-accent text-accent-ink text-[12px] font-semibold flex items-center justify-center gap-1.5 hover:opacity-90 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Effect
                  </button>
                  <button
                    type="button"
                    onClick={() => copyEffects(selectedLayer.effects)}
                    disabled={selectedLayer.effects.length === 0}
                    title="Copy Effects Stack"
                    className="w-8 h-8 rounded-md border border-border-strong bg-surface-card flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-35 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={!copiedStyle?.effects?.length}
                    onClick={handlePasteStyle}
                    title="Paste Effects Stack"
                    className="w-8 h-8 rounded-md border border-border-strong bg-surface-card flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-35 cursor-pointer"
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" />
                  </button>
                </div>

                {(selectedLayer.kind === 'image' || selectedLayer.kind === 'video') && (
                  <div className="p-2 rounded-lg bg-surface-card border border-border-hairline space-y-1.5">
                    <div className="text-[10px] font-mono uppercase text-on-surface-subtle flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-accent" />
                      AI Tools
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      {selectedLayer.kind === 'image' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => openAi('remove-bg')}
                            className="h-7 px-2 rounded-md border border-border-strong bg-sidebar text-[10px] text-on-surface text-left hover:border-accent cursor-pointer truncate"
                          >
                            Remove Background
                          </button>
                          <button
                            type="button"
                            onClick={() => openAi('enhance-image')}
                            className="h-7 px-2 rounded-md border border-border-strong bg-sidebar text-[10px] text-on-surface text-left hover:border-accent cursor-pointer truncate"
                          >
                            Enhance
                          </button>
                          <button
                            type="button"
                            onClick={() => openAi('remove-object')}
                            className="h-7 px-2 rounded-md border border-border-strong bg-sidebar text-[10px] text-on-surface text-left hover:border-accent cursor-pointer truncate"
                          >
                            Remove Object
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => openAi('remove-bg-video')}
                            className="h-7 px-2 rounded-md border border-border-strong bg-sidebar text-[10px] text-on-surface text-left hover:border-accent cursor-pointer truncate"
                          >
                            Remove Background
                          </button>
                          <button
                            type="button"
                            onClick={() => openAi('enhance-video')}
                            className="h-7 px-2 rounded-md border border-border-strong bg-sidebar text-[10px] text-on-surface text-left hover:border-accent cursor-pointer truncate"
                          >
                            Enhance
                          </button>
                          <button
                            type="button"
                            onClick={() => openAi('remove-object')}
                            className="h-7 px-2 rounded-md border border-border-strong bg-sidebar text-[10px] text-on-surface text-left hover:border-accent cursor-pointer truncate"
                          >
                            Remove Object
                          </button>
                          <button
                            type="button"
                            onClick={() => openAi('ai-smooth')}
                            className="h-7 px-2 rounded-md border border-border-strong bg-sidebar text-[10px] text-on-surface text-left hover:border-accent cursor-pointer truncate"
                          >
                            AI Smooth
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {((selectedLayer.aiMarkers?.length ?? 0) > 0 || selectedLayer.aiSmooth) && (
                  <div className="space-y-1.5">
                    <div className="text-[10px] font-mono uppercase text-on-surface-subtle">
                      AI Results
                    </div>
                    {selectedLayer.aiSmooth && (
                      <div className="flex items-center gap-2 p-2 rounded-lg bg-accent/10 border border-accent/30">
                        <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-on-surface">AI Smooth</div>
                          <div className="text-[10px] text-on-surface-muted truncate">
                            Strength: {selectedLayer.aiSmooth}
                          </div>
                        </div>
                        <button
                          type="button"
                          title="Remove AI Smooth"
                          onClick={() =>
                            mutateLayer(
                              selectedLayer.id,
                              (l) => ({ ...l, aiSmooth: undefined }),
                              `ai-smooth-remove-${selectedLayer.id}`,
                            )
                          }
                          className="w-6 h-6 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer shrink-0"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    {(selectedLayer.aiMarkers ?? []).map((marker) => (
                      <div
                        key={marker.id}
                        className="flex items-center gap-2 p-2 rounded-lg bg-surface-card border border-border-hairline"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-on-surface truncate">
                            {marker.label}
                          </div>
                          {marker.detail && (
                            <div className="text-[10px] text-on-surface-muted truncate">
                              {marker.detail}
                            </div>
                          )}
                        </div>
                        {marker.restoreField && marker.originalValue !== undefined ? (
                          <button
                            type="button"
                            onClick={() => handleRestoreAiMarker(selectedLayer.id, marker)}
                            className="h-6 px-2 rounded border border-border-strong bg-sidebar text-[10px] text-on-surface hover:border-accent flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <RotateCcw className="w-3 h-3" />
                            Restore
                          </button>
                        ) : (
                          <button
                            type="button"
                            title="Dismiss"
                            onClick={() => handleDismissAiMarker(selectedLayer.id, marker.id)}
                            className="w-6 h-6 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer shrink-0"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {selectedLayer.effects.length === 0 ? (
                  <div className="p-4 rounded-lg border border-dashed border-border-strong text-center text-[11px] text-on-surface-subtle">
                    No effects on this layer yet. Click + Add Effect to browse {EFFECT_CATEGORIES.length} categories and {EFFECT_CATALOG.length} AbsentMotion effects.
                  </div>
                ) : (
                  evaluatedSelected.effects.map((fx, idx) => {
                    const hasFxKf = effectHasKeyframes(selectedLayer, fx.instanceId);
                    const intensityPath = effectIntensityPath(fx.instanceId);
                    const enabledPath = effectEnabledPath(fx.instanceId);
                    const intensityLocked =
                      selectedLayer.locked || isPropLocked(selectedLayer.id, intensityPath);
                    const catalogMeta = getCatalogItem(fx.effectId);
                    const paramSchemas = catalogMeta?.paramSchemas ?? [];
                    return (
                      <div
                        key={fx.instanceId}
                        className={`p-2.5 rounded-lg border bg-surface-card space-y-2 ${
                          fx.enabled ? 'border-border-strong' : 'border-border-hairline opacity-60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0 flex items-center gap-1.5">
                            <ToggleSwitch
                              size="sm"
                              checked={fx.enabled}
                              label={`Toggle ${fx.name}`}
                              onChange={(next) => {
                                setActivePropertyId({ layerId: selectedLayer.id, propPath: enabledPath });
                                setLayerPropValue(selectedLayer.id, enabledPath, next);
                              }}
                            />
                            <div className="min-w-0">
                              <div className="text-[12px] font-semibold text-on-surface truncate flex items-center gap-1.5">
                                <span className="truncate">{fx.name}</span>
                                {catalogMeta?.isBeatReactive && (
                                  <span className="text-[8px] px-1 py-px rounded border border-amber-400/45 text-amber-300 bg-amber-500/10 font-mono uppercase shrink-0">
                                    Beat
                                  </span>
                                )}
                                {hasFxKf && (
                                  <span
                                    className="w-1.5 h-1.5 rounded-full bg-accent shrink-0"
                                    title="Effect has animated keyframes"
                                  />
                                )}
                              </div>
                              <div className="text-[9px] font-mono text-on-surface-subtle truncate">
                                {fx.category}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() =>
                                mutateLayer(selectedLayer.id, (l) => {
                                  const list = [...l.effects];
                                  const [moved] = list.splice(idx, 1);
                                  list.splice(idx - 1, 0, moved);
                                  return { ...l, effects: list };
                                })
                              }
                              className="w-5 h-5 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface disabled:opacity-25 cursor-pointer"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === selectedLayer.effects.length - 1}
                              onClick={() =>
                                mutateLayer(selectedLayer.id, (l) => {
                                  const list = [...l.effects];
                                  const [moved] = list.splice(idx, 1);
                                  list.splice(idx + 1, 0, moved);
                                  return { ...l, effects: list };
                                })
                              }
                              className="w-5 h-5 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface disabled:opacity-25 cursor-pointer"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                mutateLayer(selectedLayer.id, (l) => ({
                                  ...l,
                                  effects: l.effects.filter((item) => item.instanceId !== fx.instanceId),
                                }))
                              }
                              className="w-5 h-5 rounded flex items-center justify-center text-on-surface-subtle hover:text-error cursor-pointer"
                              title="Remove Effect"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <InspectorParamRow
                          label="Intensity"
                          propPath={intensityPath}
                          track={getPropertyTrack(selectedLayer, intensityPath)}
                          localTime={selectedLocalTime}
                          active={
                            activePropertyId?.layerId === selectedLayer.id &&
                            activePropertyId?.propPath === intensityPath
                          }
                          locked={intensityLocked}
                          valueLabel={`${fx.intensity}%`}
                          onSelect={() =>
                            setActivePropertyId({ layerId: selectedLayer.id, propPath: intensityPath })
                          }
                          onToggleKeyframe={() =>
                            handleToggleKeyframe(selectedLayer.id, intensityPath)
                          }
                          onJumpToLocalTime={(lt) =>
                            applyPlayhead(localToSceneTime(lt, selectedLayer), false, true)
                          }
                        >
                          <div className="flex items-center gap-2">
                            <Sliders className="w-3 h-3 text-on-surface-subtle shrink-0" />
                            <input
                              type="range"
                              min={0}
                              max={100}
                              value={fx.intensity}
                              disabled={intensityLocked}
                              onChange={(e) => {
                                setActivePropertyId({ layerId: selectedLayer.id, propPath: intensityPath });
                                setLayerPropValue(
                                  selectedLayer.id,
                                  intensityPath,
                                  Number(e.target.value),
                                  `fx-${fx.instanceId}`,
                                );
                              }}
                              className="flex-1 framern-range"
                            />
                          </div>
                        </InspectorParamRow>

                        {/* AbsentMotion Presets */}
                        {catalogMeta?.presets && catalogMeta.presets.length > 0 && (
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] font-mono uppercase text-on-surface-subtle shrink-0">
                              Presets
                            </span>
                            <select
                              value=""
                              aria-label={`${fx.name} presets`}
                              onChange={(e) => {
                                const presetName = e.target.value;
                                if (presetName) {
                                  handleApplyEffectPreset(
                                    selectedLayer.id,
                                    fx.instanceId,
                                    fx.effectId,
                                    presetName,
                                  );
                                }
                              }}
                              className="flex-1 min-w-0 h-6 rounded bg-sidebar border border-border-strong px-1.5 text-[11px] text-on-surface focus:outline-none focus:border-accent cursor-pointer"
                            >
                              <option value="">Apply preset… ({catalogMeta.presets.length})</option>
                              {catalogMeta.presets.map((preset) => (
                                <option key={preset.name} value={preset.name}>
                                  {preset.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        )}

                        {/* Real-time Effect Sub-Parameters */}
                        {paramSchemas
                          .filter((schema) => isParamVisible(schema, catalogMeta, fx.params))
                          .map((schema: EffectParamSchema) => {
                          const pPath = effectParamPath(fx.instanceId, schema.key);
                          const pLocked =
                            selectedLayer.locked || isPropLocked(selectedLayer.id, pPath);
                          const curVal = fx.params?.[schema.key] ?? schema.defaultValue;
                          const step = schema.step ?? 1;
                          const digits = step < 0.01 ? 3 : step < 0.1 ? 2 : step < 1 ? 1 : 0;
                          const suffix = schema.percent ? '%' : schema.unit ?? '';
                          const displayLabel =
                            schema.type === 'color'
                              ? String(curVal).toUpperCase()
                              : schema.type === 'boolean'
                              ? curVal
                                ? 'On'
                                : 'Off'
                              : schema.type === 'enum'
                              ? schema.options?.[Math.round(Number(curVal))] ?? `Option ${curVal}`
                              : schema.type === 'point'
                              ? `${Array.isArray(curVal) ? curVal[0] : 0}, ${Array.isArray(curVal) ? curVal[1] : 0}${suffix}`
                              : schema.type === 'text'
                              ? String(curVal)
                              : `${Number(curVal).toFixed(digits)}${suffix}`;

                          if (schema.type === 'text') {
                            return (
                              <div
                                key={pPath}
                                className="rounded-md px-2 py-1.5 -mx-1 border border-transparent space-y-1.5"
                              >
                                <div className="text-[11px] text-on-surface-muted truncate">
                                  {schema.label}
                                </div>
                                <input
                                  type="text"
                                  value={String(curVal)}
                                  disabled={pLocked}
                                  onChange={(e) =>
                                    handleSetEffectParam(
                                      selectedLayer.id,
                                      fx.instanceId,
                                      schema.key,
                                      e.target.value,
                                    )
                                  }
                                  className="w-full h-7 rounded bg-sidebar border border-border-strong px-2 text-[11px] font-mono text-on-surface focus:outline-none focus:border-accent disabled:opacity-50"
                                />
                              </div>
                            );
                          }

                          if (schema.type === 'point') {
                            const pt: [number, number] = Array.isArray(curVal)
                              ? [Number(curVal[0]) || 0, Number(curVal[1]) || 0]
                              : [0, 0];
                            const min = schema.min ?? -4000;
                            const max = schema.max ?? 4000;
                            const pStep = schema.step ?? 1;
                            return (
                              <div
                                key={pPath}
                                className="rounded-md px-2 py-1.5 -mx-1 border border-transparent space-y-1.5"
                              >
                                <div className="flex items-center justify-between gap-1.5 text-[11px]">
                                  <span className="text-on-surface-muted truncate">{schema.label}</span>
                                  <span className="text-[10px] font-mono text-on-surface-subtle tabular-nums shrink-0">
                                    {displayLabel}
                                  </span>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  {[0, 1].map((axis) => (
                                    <input
                                      key={axis}
                                      type="number"
                                      min={min}
                                      max={max}
                                      step={pStep}
                                      value={pt[axis]}
                                      disabled={pLocked}
                                      aria-label={`${schema.label} ${axis === 0 ? 'X' : 'Y'}`}
                                      onChange={(e) => {
                                        const nextVal = Number(e.target.value);
                                        if (!Number.isFinite(nextVal)) return;
                                        const nextPt: [number, number] =
                                          axis === 0 ? [nextVal, pt[1]] : [pt[0], nextVal];
                                        handleSetEffectParam(
                                          selectedLayer.id,
                                          fx.instanceId,
                                          schema.key,
                                          nextPt,
                                        );
                                      }}
                                      className="flex-1 min-w-0 h-7 rounded bg-sidebar border border-border-strong px-1.5 text-[11px] font-mono text-on-surface tabular-nums focus:outline-none focus:border-accent disabled:opacity-50"
                                    />
                                  ))}
                                </div>
                              </div>
                            );
                          }

                          return (
                            <InspectorParamRow
                              key={pPath}
                              label={schema.label}
                              propPath={pPath}
                              track={getPropertyTrack(selectedLayer, pPath)}
                              localTime={selectedLocalTime}
                              active={
                                activePropertyId?.layerId === selectedLayer.id &&
                                activePropertyId?.propPath === pPath
                              }
                              locked={pLocked}
                              valueLabel={displayLabel}
                              onSelect={() =>
                                setActivePropertyId({ layerId: selectedLayer.id, propPath: pPath })
                              }
                              onToggleKeyframe={() => handleToggleKeyframe(selectedLayer.id, pPath)}
                              onJumpToLocalTime={(lt) =>
                                applyPlayhead(localToSceneTime(lt, selectedLayer), false, true)
                              }
                            >
                              {schema.type === 'number' ? (
                                <input
                                  type="range"
                                  min={schema.min ?? 0}
                                  max={schema.max ?? 100}
                                  step={schema.step ?? 1}
                                  value={Number(curVal)}
                                  disabled={pLocked}
                                  onChange={(e) => {
                                    setActivePropertyId({ layerId: selectedLayer.id, propPath: pPath });
                                    setLayerPropValue(
                                      selectedLayer.id,
                                      pPath,
                                      Number(e.target.value),
                                      `fxp-${fx.instanceId}-${schema.key}`,
                                    );
                                  }}
                                  className="w-full framern-range"
                                />
                              ) : schema.type === 'enum' ? (
                                <div className="pt-0.5">
                                  <select
                                    value={Math.round(Number(curVal))}
                                    disabled={pLocked}
                                    aria-label={schema.label}
                                    onChange={(e) => {
                                      if (pLocked) return;
                                      setActivePropertyId({ layerId: selectedLayer.id, propPath: pPath });
                                      setLayerPropValue(
                                        selectedLayer.id,
                                        pPath,
                                        Number(e.target.value),
                                        `fxp-${fx.instanceId}-${schema.key}`,
                                      );
                                    }}
                                    className="w-full h-7 rounded bg-sidebar border border-border-strong px-1.5 text-[11px] text-on-surface focus:outline-none focus:border-accent cursor-pointer disabled:opacity-50"
                                  >
                                    {(schema.options ?? []).map((opt, i) => (
                                      <option key={`${opt}-${i}`} value={i}>
                                        {opt}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              ) : schema.type === 'color' ? (
                                <div className="flex justify-end pt-0.5">
                                  <StudioColorPicker
                                    compact
                                    align="end"
                                    value={String(curVal)}
                                    onChange={(hex) => {
                                      if (pLocked) return;
                                      setActivePropertyId({ layerId: selectedLayer.id, propPath: pPath });
                                      setLayerPropValue(
                                        selectedLayer.id,
                                        pPath,
                                        hex,
                                        `fxp-${fx.instanceId}-${schema.key}`,
                                      );
                                    }}
                                  />
                                </div>
                              ) : (
                                <div className="flex justify-end pt-0.5">
                                  <ToggleSwitch
                                    size="sm"
                                    checked={Boolean(curVal)}
                                    label={schema.label}
                                    onChange={(next) => {
                                      if (pLocked) return;
                                      setActivePropertyId({ layerId: selectedLayer.id, propPath: pPath });
                                      setLayerPropValue(selectedLayer.id, pPath, next);
                                    }}
                                  />
                                </div>
                              )}
                            </InspectorParamRow>
                          );
                        })}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>

          {/* Graph Editor strictly bound to active segment of activePropertyId */}
          <GraphEditorPanel
            binding={activeGraphMeta?.binding ?? null}
            onChange={(next, editKey) => {
              if (!activeGraphMeta?.segment) return;
              const { layer, propPath, segment } = activeGraphMeta;
              mutateLayer(
                layer.id,
                (l) => updateKeyframeEasingInTrack(l, propPath, segment.prev.id, next),
                editKey,
              );
            }}
            onCopyXml={handleCopyXmlEasing}
          />
        </aside>
      </div>

      {/* Bottom Docked Two-Mode Timeline (AM Focus + Expandable AE Rows) */}
      <TimelinePanel
        ref={timelineRef}
        layers={layers}
        selectedLayer={selectedLayer}
        activePropertyId={activePropertyId}
        selectedKeyframeId={selectedKeyframe?.kfId ?? null}
        expandedLayerIds={expandedLayerIds}
        focusActiveOnly={focusActiveOnly}
        durationSec={durationSec}
        fps={fps}
        playing={playing}
        beatSnap={beatSnap}
        bookmarks={bookmarks}
        bpm={bpm}
        playheadZone={playheadZone}
        initialPlayheadSec={playheadRef.current}
        uiPlayheadSec={uiPlayheadSec}
        rulerRef={rulerRef}
        trackAreaRef={trackAreaRef}
        isPropLocked={isPropLocked}
        onJumpStart={() => applyPlayhead(0, false, true)}
        onJumpEnd={() => applyPlayhead(durationSec, false, true)}
        onJumpToSceneTime={(t) => applyPlayhead(t, false, true)}
        onTogglePlay={() => setPlaying((p) => !p)}
        onToggleBeatSnap={() => setBeatSnap((v) => !v)}
        onToggleBookmark={handleToggleBookmark}
        onRemoveBookmark={handleRemoveBookmark}
        onToggleFocusActiveOnly={() => setFocusActiveOnly((v) => !v)}
        onToggleExpandLayer={(layerId) =>
          setExpandedLayerIds((prev) => ({ ...prev, [layerId]: !prev[layerId] }))
        }
        onSelectProperty={(layerId, propPath) => {
          setActivePropertyId({ layerId, propPath });
          setSelectedKeyframe(null);
          const targetLayer = layers.find((l) => l.id === layerId);
          if (targetLayer) {
            const tab = getPropertyMeta(propPath, targetLayer).tab;
            setInspectorTab(tab);
          }
        }}
        onToggleLockProp={toggleLockedProp}
        onTrimLeft={handleTrimLeft}
        onTrimRight={handleTrimRight}
        onSplit={handleSplitAtPlayhead}
        onExtendRight={handleExtendRightToPlayhead}
        onMoveLayerToPlayhead={handleMoveLayerToPlayhead}
        onMoveStartToPlayhead={handleMoveStartToPlayhead}
        onExtendLeft={handleExtendLeftToPlayhead}
        onToggleKeyframeActiveProp={handleToggleKeyframeActiveProp}
        onAddShapeLayer={() => addShapeLayer('rect')}
        onSelectLayer={(id) => {
          if (id === null) {
            clearSelection();
          } else {
            setSelectedLayerId(id);
          }
        }}
        onToggleVisible={(layer) =>
          mutateLayer(layer.id, (l) => ({ ...l, visible: !l.visible }))
        }
        onToggleMute={(layer) => {
          const nextMuted = !layer.muted;
          mutateLayer(layer.id, (l) => ({ ...l, muted: nextMuted }));
          toast(nextMuted ? `Muted "${layer.name}"` : `Unmuted "${layer.name}"`, 'info');
        }}
        onToggleLocked={(layer) =>
          mutateLayer(layer.id, (l) => ({ ...l, locked: !l.locked }))
        }
        onMoveLayerOrder={moveLayerOrder}
        onDeleteLayer={deleteLayer}
        onStartRulerScrub={startRulerScrub}
        onStartClipDrag={startClipDrag}
        onStartKeyframeDrag={startKeyframeDrag}
        onSelectKeyframe={(layerId, propPath, kfId, sceneTimeSec) => {
          setSelectedLayerId(layerId);
          setActivePropertyId({ layerId, propPath });
          setSelectedKeyframe({ layerId, propPath, kfId });
          applyPlayhead(sceneTimeSec, false, true);
        }}
        onDeleteKeyframe={handleDeleteKeyframe}
      />

      {/* Unmount-on-close heavy Effect Browser Modal */}
      {effectModalOpen && (
        <AddEffectModal
          open={effectModalOpen}
          onClose={() => setEffectModalOpen(false)}
          onAddEffect={handleAddEffect}
        />
      )}

      {/* Project Settings Modal (New Project settings, not App settings) */}
      <ProjectSettingsModal
        open={projectSettingsOpen}
        project={activeProject}
        onClose={() => setProjectSettingsOpen(false)}
        onApply={(patch) => {
          updateActiveProject(
            (prev) => {
              const clampedLayers = prev.scene.layers.map((layer) => {
                const startSec = Math.min(layer.startSec, Math.max(0, patch.durationSec - 0.5));
                const endSec = Math.min(patch.durationSec, Math.max(startSec + 0.5, layer.endSec));
                return { ...layer, startSec, endSec };
              });
              return {
                ...prev,
                title: patch.title,
                badge: `${patch.aspect === 'Custom' ? `${patch.width}×${patch.height}` : patch.aspect} • ${patch.fps} FPS`,
                scene: {
                  ...prev.scene,
                  width: patch.width,
                  height: patch.height,
                  fps: patch.fps,
                  durationSec: patch.durationSec,
                  background: patch.background,
                  colorDepth: patch.colorDepth,
                  layers: clampedLayers,
                },
              };
            },
            { editKey: 'project-settings' },
          );
          if (playheadRef.current > patch.durationSec) {
            applyPlayhead(patch.durationSec, false, true);
          }
          toast('Updated project settings');
        }}
      />

      {/* Round Transition button above the timeline at a cut when nothing is selected */}
      {!selectedLayer && cutPair && (
        <button
          type="button"
          onClick={() => setAnimModal({ open: true, mode: 'transition' })}
          title="Add a transition at this cut"
          aria-label="Add a transition"
          className="fixed right-[316px] bottom-[292px] z-40 w-11 h-11 rounded-full bg-accent text-accent-ink shadow-xl ring-4 ring-black/35 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform cursor-pointer"
        >
          <Sparkles className="w-5 h-5" />
        </button>
      )}

      {/* Animations / Transitions sheet */}
      <AnimationsModal
        open={animModal.open}
        mode={animModal.mode}
        layer={selectedLayer ?? null}
        layers={layers}
        initialOutId={animModal.mode === 'transition' ? transitionPair?.outLayer.id : null}
        initialInId={animModal.mode === 'transition' ? transitionPair?.inLayer.id : null}
        onClose={() => setAnimModal((m) => ({ ...m, open: false }))}
        onApplyAnimation={handleApplyAnimation}
        onApplyTransition={handleApplyTransition}
        onToast={(message, tone) => toast(message, tone)}
      />

      {/* AI tools modal */}
      <AiToolsModal
        open={aiTool !== null}
        tool={aiTool}
        layer={selectedLayer ?? null}
        layers={layers}
        sceneDurationSec={durationSec}
        sceneWidth={activeProject.scene.width}
        sceneHeight={activeProject.scene.height}
        onClose={() => setAiTool(null)}
        onToast={(message, tone) => toast(message, tone)}
        onAddLayers={handleAddLayers}
        onUpdateLayer={mutateLayer}
      />

      {/* Text and font style editor */}
      <TextEditorModal
        open={textEditorOpen}
        layer={selectedLayer ?? null}
        onClose={() => setTextEditorOpen(false)}
        onApply={(text, style, editKey) => {
          if (!selectedLayer) return;
          mutateLayer(
            selectedLayer.id,
            (l) => ({ ...l, textContent: text, textStyle: style }),
            editKey,
          );
          toast('Updated text');
        }}
        onToast={(message, tone) => toast(message, tone)}
      />
    </div>
  );
}
