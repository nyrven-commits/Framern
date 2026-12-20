import React, {
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Eye,
  EyeOff,
  Film,
  Filter,
  Folder,
  GripVertical,
  Image as ImageIcon,
  Lock,
  Magnet,
  MoveHorizontal,
  Music,
  Pause,
  Play,
  Plus,
  Scissors,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Type,
  Unlock,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { ActivePropertyId, Layer, LayerKind } from '../../types/project';
import { formatSmpteTimecode } from '../../engine/bridge';
import {
  getLayerAnimatedPropertyTracks,
  getPrevNextKeyframe,
  localToSceneTime,
  sceneToLocalTime,
} from '../../utils/keyframes';

export type PlayheadZone = 'inside' | 'left' | 'right';

export interface TimelineImperativeHandle {
  updatePlayhead: (timeSec: number, isPlaying: boolean) => void;
}

const LAYER_ICONS: Record<LayerKind, React.ComponentType<{ className?: string }>> = {
  camera: Camera,
  text: Type,
  group: Folder,
  shape: Square,
  video: Film,
  image: ImageIcon,
  audio: Music,
  null: Crosshair,
};

const LAYER_THEME: Record<
  LayerKind,
  {
    dotClass: string;
    iconClass: string;
    idleClipClass: string;
    selectedClipClass: string;
    spanGuideClass: string;
  }
> = {
  camera: {
    dotClass: 'bg-sky-400',
    iconClass: 'text-sky-400',
    idleClipClass: 'bg-sky-500/15 border-sky-400/50 text-on-surface',
    selectedClipClass: 'bg-sky-500/28 border-sky-400 ring-1 ring-accent text-on-surface',
    spanGuideClass: 'border-sky-400/45 bg-sky-500/12',
  },
  text: {
    dotClass: 'bg-amber-400',
    iconClass: 'text-amber-400',
    idleClipClass: 'bg-amber-500/15 border-amber-400/50 text-on-surface',
    selectedClipClass: 'bg-amber-500/28 border-amber-400 ring-1 ring-accent text-on-surface',
    spanGuideClass: 'border-amber-400/45 bg-amber-500/12',
  },
  shape: {
    dotClass: 'bg-rose-400',
    iconClass: 'text-rose-400',
    idleClipClass: 'bg-rose-500/15 border-rose-400/50 text-on-surface',
    selectedClipClass: 'bg-rose-500/28 border-rose-400 ring-1 ring-accent text-on-surface',
    spanGuideClass: 'border-rose-400/45 bg-rose-500/12',
  },
  video: {
    dotClass: 'bg-indigo-400',
    iconClass: 'text-indigo-400',
    idleClipClass: 'bg-indigo-500/15 border-indigo-400/50 text-on-surface',
    selectedClipClass: 'bg-indigo-500/28 border-indigo-400 ring-1 ring-accent text-on-surface',
    spanGuideClass: 'border-indigo-400/45 bg-indigo-500/12',
  },
  image: {
    dotClass: 'bg-teal-400',
    iconClass: 'text-teal-400',
    idleClipClass: 'bg-teal-500/20 border-teal-400/60 text-white',
    selectedClipClass: 'bg-teal-500/30 border-teal-300 ring-1 ring-accent text-white',
    spanGuideClass: 'border-teal-400/45 bg-teal-500/12',
  },
  audio: {
    dotClass: 'bg-emerald-400',
    iconClass: 'text-emerald-400',
    idleClipClass: 'bg-emerald-500/15 border-emerald-400/50 text-on-surface',
    selectedClipClass: 'bg-emerald-500/28 border-emerald-400 ring-1 ring-accent text-on-surface',
    spanGuideClass: 'border-emerald-400/45 bg-emerald-500/12',
  },
  group: {
    dotClass: 'bg-purple-400',
    iconClass: 'text-purple-400',
    idleClipClass: 'bg-purple-500/15 border-purple-400/50 text-on-surface',
    selectedClipClass: 'bg-purple-500/28 border-purple-400 ring-1 ring-accent text-on-surface',
    spanGuideClass: 'border-purple-400/45 bg-purple-500/12',
  },
  null: {
    dotClass: 'bg-slate-400',
    iconClass: 'text-slate-400',
    idleClipClass: 'bg-slate-500/15 border-slate-400/50 text-on-surface',
    selectedClipClass: 'bg-slate-500/28 border-slate-300 ring-1 ring-accent text-on-surface',
    spanGuideClass: 'border-slate-400/45 bg-slate-500/12',
  },
};

const RULER_STEPS = [5, 2, 1, 0.5, 0.25, 0.1, 0.05, 0.02, 0.01];
const MAX_TIMELINE_ZOOM = 160;
const MIN_TIMELINE_ZOOM = 1;

function computeRulerScale(pxPerSec: number): { majorStep: number; minorDivisions: number } {
  const minMajorPx = 68;
  for (const step of RULER_STEPS) {
    if (step * pxPerSec >= minMajorPx) {
      let minorDivisions = 2;
      if (step === 5) minorDivisions = 5;
      else if (step === 2) minorDivisions = 4;
      else if (step === 1) minorDivisions = pxPerSec >= 120 ? 10 : 4;
      else if (step === 0.5) minorDivisions = pxPerSec >= 240 ? 10 : 5;
      else if (step === 0.25) minorDivisions = 5;
      else if (step === 0.1) minorDivisions = pxPerSec >= 1200 ? 10 : 2;
      else if (step === 0.05) minorDivisions = 5;
      else if (step === 0.02) minorDivisions = 2;
      else minorDivisions = 1;
      return { majorStep: step, minorDivisions };
    }
  }
  return { majorStep: 0.01, minorDivisions: 1 };
}

function formatRulerLabel(sec: number, majorStep: number): string {
  const clean = Math.abs(sec) < 0.0005 ? 0 : sec;
  if (majorStep >= 1) return `${clean.toFixed(0)}s`;
  if (majorStep >= 0.1) return `${clean.toFixed(1)}s`;
  return `${clean.toFixed(2)}s`;
}

function drawVuFrame(
  canvas: HTMLCanvasElement | null,
  timeSec: number,
  playing: boolean,
  audioAudible: boolean,
) {
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const segments = 18;
  const gap = 2;
  const segW = (w - gap * (segments - 1)) / segments;

  const levelL = !audioAudible
    ? 0
    : playing
    ? 0.52 + Math.abs(Math.sin(timeSec * 9.4)) * 0.44
    : 0.08;
  const levelR = !audioAudible
    ? 0
    : playing
    ? 0.48 + Math.abs(Math.cos(timeSec * 8.1 + 0.7)) * 0.46
    : 0.06;

  const drawBar = (y: number, bh: number, level: number) => {
    const lit = Math.round(level * segments);
    for (let i = 0; i < segments; i++) {
      const x = i * (segW + gap);
      if (i < lit) {
        if (i >= 15) ctx.fillStyle = '#f87171';
        else if (i >= 12) ctx.fillStyle = '#fbbf24';
        else ctx.fillStyle = '#34d399';
      } else {
        ctx.fillStyle = '#232329';
      }
      ctx.fillRect(x, y, segW, bh);
    }
  };

  drawBar(1, 5, levelL);
  drawBar(9, 5, levelR);
}

interface TimelinePanelProps {
  layers: Layer[];
  selectedLayer: Layer | undefined;
  activePropertyId: ActivePropertyId | null;
  selectedKeyframeId: string | null;
  expandedLayerIds: Record<string, boolean>;
  focusActiveOnly: boolean;
  durationSec: number;
  fps: number;
  playing: boolean;
  beatSnap: boolean;
  bookmarks?: number[];
  bpm?: number;
  playheadZone: PlayheadZone | null;
  initialPlayheadSec: number;
  uiPlayheadSec: number;
  rulerRef: React.RefObject<HTMLDivElement | null>;
  trackAreaRef: React.RefObject<HTMLDivElement | null>;
  isPropLocked: (layerId: string, propPath: string) => boolean;
  onJumpStart: () => void;
  onJumpEnd: () => void;
  onJumpToSceneTime: (timeSec: number) => void;
  onTogglePlay: () => void;
  onToggleBeatSnap: () => void;
  onToggleBookmark?: () => void;
  onRemoveBookmark?: (timeSec: number) => void;
  onToggleFocusActiveOnly: () => void;
  onToggleExpandLayer: (layerId: string) => void;
  onSelectProperty: (layerId: string, propPath: string) => void;
  onToggleLockProp: (layerId: string, propPath: string) => void;
  onTrimLeft: () => void;
  onTrimRight: () => void;
  onSplit: () => void;
  onExtendRight: () => void;
  onMoveLayerToPlayhead: () => void;
  onMoveStartToPlayhead: () => void;
  onExtendLeft: () => void;
  onToggleKeyframeActiveProp: () => void;
  onAddShapeLayer: () => void;
  onSelectLayer: (id: string | null) => void;
  onToggleVisible: (layer: Layer) => void;
  onToggleMute: (layer: Layer) => void;
  onToggleLocked: (layer: Layer) => void;
  onMoveLayerOrder: (layerId: string, dir: -1 | 1) => void;
  onDeleteLayer: (layerId: string) => void;
  onStartRulerScrub: (e: React.PointerEvent) => void;
  onStartClipDrag: (e: React.PointerEvent, layer: Layer, mode: 'move' | 'left' | 'right') => void;
  onStartKeyframeDrag: (e: React.PointerEvent, layer: Layer, propPath: string, kfId: string, origLocalTime: number) => void;
  onSelectKeyframe: (layerId: string, propPath: string, kfId: string, sceneTimeSec: number) => void;
  onDeleteKeyframe: (layerId: string, propPath: string, kfId: string) => void;
}

export const TimelinePanel = React.forwardRef<TimelineImperativeHandle, TimelinePanelProps>(
  function TimelinePanel(
    {
      layers,
      selectedLayer,
      activePropertyId,
      selectedKeyframeId,
      expandedLayerIds,
      focusActiveOnly,
      durationSec,
      fps,
      playing,
      beatSnap,
      bookmarks = [],
      bpm,
      playheadZone,
      initialPlayheadSec,
      uiPlayheadSec,
      rulerRef,
      trackAreaRef,
      isPropLocked,
      onJumpStart,
      onJumpEnd,
      onJumpToSceneTime,
      onTogglePlay,
      onToggleBeatSnap,
      onToggleBookmark,
      onRemoveBookmark,
      onToggleFocusActiveOnly,
      onToggleExpandLayer,
      onSelectProperty,
      onToggleLockProp,
      onTrimLeft,
      onTrimRight,
      onSplit,
      onExtendRight,
      onMoveLayerToPlayhead,
      onMoveStartToPlayhead,
      onExtendLeft,
      onToggleKeyframeActiveProp,
      onAddShapeLayer,
      onSelectLayer,
      onToggleVisible,
      onToggleMute,
      onToggleLocked,
      onMoveLayerOrder,
      onDeleteLayer,
      onStartRulerScrub,
      onStartClipDrag,
      onStartKeyframeDrag,
      onSelectKeyframe,
      onDeleteKeyframe,
    },
    ref,
  ) {
    const timecodeRef = useRef<HTMLDivElement | null>(null);
    const secReadoutRef = useRef<HTMLSpanElement | null>(null);
    const playheadLineRef = useRef<HTMLDivElement | null>(null);
    const rulerCapRef = useRef<HTMLDivElement | null>(null);
    const vuCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const hScrollRef = useRef<HTMLDivElement | null>(null);
    const headerScrollRef = useRef<HTMLDivElement | null>(null);
    const lastPlayheadRef = useRef(initialPlayheadSec);
    const headerRowRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const laneRowRefs = useRef<Record<string, HTMLDivElement | null>>({});
    const prevTopsRef = useRef<Record<string, number>>({});
    const prevLayerOrderRef = useRef<string>('');
    const movedTimerRef = useRef<number | null>(null);
    const layersRef = useRef<Layer[]>(layers);
    layersRef.current = layers;

    const dragMetaRef = useRef<{
      layerId: string;
      kind: LayerKind;
      grabOffsetY: number;
      clientY: number;
      offsetY: number;
      lastSwapAt: number;
      dropEdge: 'top' | 'bottom' | null;
    } | null>(null);

    const [timelineZoom, setTimelineZoom] = useState(1);
    const [viewport, setViewport] = useState<{ scrollLeft: number; width: number }>({
      scrollLeft: 0,
      width: 900,
    });
    const [movedLayerId, setMovedLayerId] = useState<string | null>(null);
    const [dragUi, setDragUi] = useState<{
      layerId: string;
      offsetY: number;
      dropEdge: 'top' | 'bottom' | null;
    } | null>(null);
    const [reorderPreview, setReorderPreview] = useState<{
      layerId: string;
      dir: -1 | 1;
      targetLayerId: string;
      targetName: string;
    } | null>(null);

    const lanePointerDownRef = useRef<{ x: number; y: number } | null>(null);
    const wasLaneDrag = (e: React.MouseEvent) => {
      const start = lanePointerDownRef.current;
      if (!start) return false;
      return Math.hypot(e.clientX - start.x, e.clientY - start.y) > 4;
    };

    const flashMovedLayer = useCallback((layerId: string) => {
      if (movedTimerRef.current !== null) {
        window.clearTimeout(movedTimerRef.current);
      }
      setMovedLayerId(layerId);
      movedTimerRef.current = window.setTimeout(() => {
        setMovedLayerId((cur) => (cur === layerId ? null : cur));
      }, 520);
    }, []);

    const triggerMoveReorder = useCallback(
      (layerId: string, dir: -1 | 1) => {
        flashMovedLayer(layerId);
        setReorderPreview(null);
        onMoveLayerOrder(layerId, dir);
      },
      [flashMovedLayer, onMoveLayerOrder],
    );

    const startLayerVerticalDrag = useCallback(
      (e: React.PointerEvent, layer: Layer, immediate: boolean) => {
        if (e.button !== 0) return;
        const startX = e.clientX;
        const startY = e.clientY;
        let started = immediate;

        const initDrag = (clientY: number) => {
          const rowEl = headerRowRefs.current[`layer:${layer.id}`];
          const scrollEl = headerScrollRef.current;
          if (!rowEl || !scrollEl) return false;
          const scrollRect = scrollEl.getBoundingClientRect();
          const naturalTop = scrollRect.top + rowEl.offsetTop - scrollEl.scrollTop;
          const grabOffsetY = Math.max(4, Math.min(rowEl.offsetHeight - 4, clientY - naturalTop));
          dragMetaRef.current = {
            layerId: layer.id,
            kind: layer.kind,
            grabOffsetY,
            clientY,
            offsetY: 0,
            lastSwapAt: 0,
            dropEdge: null,
          };
          onSelectLayer(layer.id);
          setReorderPreview(null);
          setDragUi({ layerId: layer.id, offsetY: 0, dropEdge: null });
          return true;
        };

        if (started) {
          e.preventDefault();
          e.stopPropagation();
          if (!initDrag(e.clientY)) return;
        }

        const onMove = (ev: PointerEvent) => {
          if (!started) {
            if (Math.abs(ev.clientY - startY) < 5 || Math.abs(ev.clientX - startX) > 16) {
              return;
            }
            started = initDrag(ev.clientY);
            if (!started) return;
          }

          const meta = dragMetaRef.current;
          const scrollEl = headerScrollRef.current;
          const rowEl = headerRowRefs.current[`layer:${layer.id}`];
          if (!meta || !scrollEl || !rowEl) return;

          meta.clientY = ev.clientY;
          const scrollRect = scrollEl.getBoundingClientRect();

          // Gentle edge auto-scroll when dragging near top/bottom of layer viewport
          if (ev.clientY < scrollRect.top + 18 && scrollEl.scrollTop > 0) {
            scrollEl.scrollTop = Math.max(0, scrollEl.scrollTop - 4);
          } else if (ev.clientY > scrollRect.bottom - 18) {
            scrollEl.scrollTop = Math.min(
              scrollEl.scrollHeight - scrollEl.clientHeight,
              scrollEl.scrollTop + 4,
            );
          }

          const sameSection = layersRef.current.filter((l) =>
            meta.kind === 'audio' ? l.kind === 'audio' : l.kind !== 'audio',
          );
          const curIdx = sameSection.findIndex((l) => l.id === meta.layerId);
          const prevNeighbor = curIdx > 0 ? sameSection[curIdx - 1] : null;
          const nextNeighbor =
            curIdx >= 0 && curIdx < sameSection.length - 1 ? sameSection[curIdx + 1] : null;

          const now = performance.now();
          let swapped = false;
          if (prevNeighbor && now - meta.lastSwapAt > 85) {
            const prevEl = headerRowRefs.current[`layer:${prevNeighbor.id}`];
            if (prevEl) {
              const prevRect = prevEl.getBoundingClientRect();
              if (ev.clientY < prevRect.top + prevRect.height * 0.55) {
                meta.lastSwapAt = now;
                meta.dropEdge = 'top';
                onMoveLayerOrder(meta.layerId, -1);
                swapped = true;
              }
            }
          }
          if (!swapped && nextNeighbor && now - meta.lastSwapAt > 85) {
            const nextEl = headerRowRefs.current[`layer:${nextNeighbor.id}`];
            if (nextEl) {
              const nextRect = nextEl.getBoundingClientRect();
              if (ev.clientY > nextRect.top + nextRect.height * 0.45) {
                meta.lastSwapAt = now;
                meta.dropEdge = 'bottom';
                onMoveLayerOrder(meta.layerId, 1);
                swapped = true;
              }
            }
          }

          const naturalTop = scrollRect.top + rowEl.offsetTop - scrollEl.scrollTop;
          const rawOffset = ev.clientY - meta.grabOffsetY - naturalTop;
          const offsetY = Math.max(-160, Math.min(160, rawOffset));
          meta.offsetY = offsetY;
          setDragUi({ layerId: meta.layerId, offsetY, dropEdge: meta.dropEdge });
        };

        const onUp = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          const meta = dragMetaRef.current;
          if (!started || !meta) return;

          const lastOffset = meta.offsetY;
          const rowEl = headerRowRefs.current[`layer:${layer.id}`];
          const laneEl = laneRowRefs.current[`layer:${layer.id}`];
          dragMetaRef.current = null;
          setDragUi(null);
          flashMovedLayer(layer.id);

          if (Math.abs(lastOffset) > 1) {
            const settleOpts: KeyframeAnimationOptions = {
              duration: 170,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            };
            rowEl?.animate(
              [{ transform: `translateY(${lastOffset}px)` }, { transform: 'translateY(0px)' }],
              settleOpts,
            );
            laneEl?.animate(
              [{ transform: `translateY(${lastOffset * 0.35}px)` }, { transform: 'translateY(0px)' }],
              settleOpts,
            );
          }
        };

        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
      },
      [flashMovedLayer, onMoveLayerOrder, onSelectLayer],
    );

    useEffect(() => {
      return () => {
        if (movedTimerRef.current !== null) window.clearTimeout(movedTimerRef.current);
      };
    }, []);

    // Track visible width of horizontal timeline scroll viewport
    useEffect(() => {
      const el = hScrollRef.current;
      if (!el) return;
      const sync = () => {
        setViewport((prev) =>
          prev.width === el.clientWidth && prev.scrollLeft === el.scrollLeft
            ? prev
            : { width: Math.max(100, el.clientWidth), scrollLeft: el.scrollLeft },
        );
      };
      sync();
      const ro = new ResizeObserver(sync);
      ro.observe(el);
      return () => ro.disconnect();
    }, []);

    // Anchor zoom smoothly around a given scene timestamp (defaults to playhead)
    const setZoomAnchored = useCallback(
      (nextZoomRaw: number, anchorTimeSec?: number, anchorViewportX?: number) => {
        const clamped = Math.max(
          MIN_TIMELINE_ZOOM,
          Math.min(MAX_TIMELINE_ZOOM, Number(nextZoomRaw.toFixed(2))),
        );
        const scroller = hScrollRef.current;
        if (!scroller) {
          setTimelineZoom(clamped);
          return;
        }
        const viewW = Math.max(100, scroller.clientWidth);
        const anchorT =
          anchorTimeSec !== undefined
            ? Math.max(0, Math.min(durationSec, anchorTimeSec))
            : Math.max(0, Math.min(durationSec, lastPlayheadRef.current));
        const anchorRatio = anchorT / durationSec;
        const targetScreenX =
          anchorViewportX !== undefined ? anchorViewportX : viewW * 0.5;

        setTimelineZoom(clamped);
        requestAnimationFrame(() => {
          const totalW = viewW * clamped;
          const nextScrollLeft = Math.max(
            0,
            Math.min(Math.max(0, totalW - viewW), anchorRatio * totalW - targetScreenX),
          );
          scroller.scrollLeft = nextScrollLeft;
          setViewport({ width: viewW, scrollLeft: nextScrollLeft });
        });
      },
      [durationSec],
    );

    const handleZoomIn = useCallback(() => {
      const stepFactor = timelineZoom >= 16 ? 2 : 1.75;
      setZoomAnchored(timelineZoom * stepFactor);
    }, [timelineZoom, setZoomAnchored]);

    const handleZoomOut = useCallback(() => {
      const stepFactor = timelineZoom > 16 ? 2 : 1.75;
      const next = timelineZoom / stepFactor;
      setZoomAnchored(next < 1.12 ? 1 : next);
    }, [timelineZoom, setZoomAnchored]);

    const handleTimelineWheel = useCallback(
      (e: React.WheelEvent<HTMLDivElement>) => {
        // Ctrl/Meta/Alt + wheel zooms timeline around cursor down to 0.01s precision
        if (!(e.ctrlKey || e.metaKey || e.altKey)) return;
        e.preventDefault();
        const scroller = hScrollRef.current;
        if (!scroller) return;
        const rect = scroller.getBoundingClientRect();
        const localX = e.clientX - rect.left;
        const totalW = Math.max(1, scroller.clientWidth * timelineZoom);
        const anchorTime = ((scroller.scrollLeft + localX) / totalW) * durationSec;
        const factor = e.deltaY < 0 ? 1.35 : 1 / 1.35;
        setZoomAnchored(timelineZoom * factor, anchorTime, localX);
      },
      [timelineZoom, durationSec, setZoomAnchored],
    );

    const isAudioAudibleAtTime = useCallback((t: number) => {
      return layersRef.current.some(
        (l) => l.kind === 'audio' && !l.muted && t >= l.startSec && t <= l.endSec,
      );
    }, []);

    useEffect(() => {
      drawVuFrame(
        vuCanvasRef.current,
        lastPlayheadRef.current,
        playing,
        isAudioAudibleAtTime(lastPlayheadRef.current),
      );
    }, [layers, playing, isAudioAudibleAtTime]);

    useImperativeHandle(
      ref,
      () => ({
        updatePlayhead(timeSec: number, isPlaying: boolean) {
          const clampedT = Math.max(0, Math.min(durationSec, timeSec));
          lastPlayheadRef.current = clampedT;
          const pct = `${(clampedT / durationSec) * 100}%`;
          if (playheadLineRef.current) {
            playheadLineRef.current.style.left = pct;
          }
          if (rulerCapRef.current) {
            rulerCapRef.current.style.left = pct;
          }
          if (timecodeRef.current) {
            timecodeRef.current.textContent = formatSmpteTimecode(clampedT, fps);
          }
          if (secReadoutRef.current) {
            secReadoutRef.current.textContent = `${clampedT.toFixed(2)}s`;
          }
          // Gently keep playhead inside horizontal viewport while playing at high zoom
          if (isPlaying && timelineZoom > 1.05 && hScrollRef.current) {
            const scroller = hScrollRef.current;
            const totalW = scroller.clientWidth * timelineZoom;
            const px = (clampedT / durationSec) * totalW;
            const margin = 48;
            if (px > scroller.scrollLeft + scroller.clientWidth - margin || px < scroller.scrollLeft + margin) {
              scroller.scrollLeft = Math.max(0, px - scroller.clientWidth * 0.25);
            }
          }
          drawVuFrame(
            vuCanvasRef.current,
            clampedT,
            isPlaying,
            isAudioAudibleAtTime(clampedT),
          );
        },
      }),
      [durationSec, fps, timelineZoom, isAudioAudibleAtTime],
    );

    const initPct = `${(Math.max(0, Math.min(durationSec, initialPlayheadSec)) / durationSec) * 100}%`;

    // Virtualized adaptive ruler ticks (scales smoothly down to 0.01s intervals)
    const rulerTicks = useMemo(() => {
      const totalW = Math.max(100, viewport.width * timelineZoom);
      const pxPerSec = totalW / durationSec;
      const { majorStep, minorDivisions } = computeRulerScale(pxPerSec);
      const minorStep = majorStep / minorDivisions;

      const visStart = Math.max(0, (viewport.scrollLeft / totalW) * durationSec - majorStep);
      const visEnd = Math.min(
        durationSec,
        ((viewport.scrollLeft + viewport.width) / totalW) * durationSec + majorStep,
      );

      const firstMinorIdx = Math.max(0, Math.floor(visStart / minorStep));
      const lastMinorIdx = Math.min(Math.ceil(durationSec / minorStep), Math.ceil(visEnd / minorStep));

      const out: { key: string; pct: number; isMajor: boolean; label?: string }[] = [];
      for (let i = firstMinorIdx; i <= lastMinorIdx; i++) {
        const sec = Number((i * minorStep).toFixed(4));
        if (sec > durationSec + 0.0001) break;
        const isMajor = i % minorDivisions === 0;
        out.push({
          key: `${majorStep}-${i}`,
          pct: (Math.min(durationSec, sec) / durationSec) * 100,
          isMajor,
          label: isMajor ? formatRulerLabel(sec, majorStep) : undefined,
        });
      }
      return { ticks: out, majorStep };
    }, [viewport, timelineZoom, durationSec]);

    const zoomBadgeLabel =
      timelineZoom < 1.05
        ? '1×'
        : timelineZoom < 10
        ? `${timelineZoom.toFixed(1)}×`
        : `${Math.round(timelineZoom)}×`;

    // Unified Visual (Text + Media + Overlays) on top + Audio below (no track numbering)
    const rows = React.useMemo(() => {
      const visualLayers = layers.filter((l) => l.kind !== 'audio');
      const audioLayers = layers.filter((l) => l.kind === 'audio');

      type TimelineRow =
        | {
            kind: 'divider';
            rowKey: string;
            id: string;
            label: string;
            dotClass: string;
          }
        | {
            kind: 'layer';
            rowKey: string;
            layer: Layer;
            layerIndex: number;
            tierIndex: number;
            tierCount: number;
            sectionList: Layer[];
            animatedCount: number;
            expanded: boolean;
          }
        | {
            kind: 'prop';
            rowKey: string;
            layer: Layer;
            propPath: string;
            label: string;
            track: ReturnType<typeof getLayerAnimatedPropertyTracks>[number]['track'];
          };

      const out: TimelineRow[] = [];

      const pushLayerWithProps = (
        layer: Layer,
        tierIndex: number,
        tierCount: number,
        sectionList: Layer[],
      ) => {
        const animatedTracks = getLayerAnimatedPropertyTracks(layer);
        const expanded = Boolean(expandedLayerIds[layer.id]) && animatedTracks.length > 0;
        out.push({
          kind: 'layer',
          rowKey: `layer:${layer.id}`,
          layer,
          layerIndex: layers.findIndex((x) => x.id === layer.id),
          tierIndex,
          tierCount,
          sectionList,
          animatedCount: animatedTracks.length,
          expanded,
        });
        if (expanded) {
          for (const item of animatedTracks) {
            out.push({
              kind: 'prop',
              rowKey: `prop:${layer.id}::${item.propPath}`,
              layer,
              propPath: item.propPath,
              label: item.meta.label,
              track: item.track,
            });
          }
        }
      };

      visualLayers.forEach((layer, idx) => {
        pushLayerWithProps(layer, idx, visualLayers.length, visualLayers);
      });

      if (visualLayers.length > 0 && audioLayers.length > 0) {
        out.push({
          kind: 'divider',
          rowKey: 'div:div-va-split',
          id: 'div-va-split',
          label: 'AUDIO TRACKS',
          dotClass: 'bg-emerald-400',
        });
      }

      audioLayers.forEach((layer, idx) => {
        pushLayerWithProps(layer, idx, audioLayers.length, audioLayers);
      });

      return out;
    }, [layers, expandedLayerIds]);

    // Synchronized FLIP glide & live drag cursor compensation when layers reorder up/down
    useLayoutEffect(() => {
      const orderSig = layers.map((l) => l.id).join('|');
      const didReorder =
        prevLayerOrderRef.current !== '' && prevLayerOrderRef.current !== orderSig;
      prevLayerOrderRef.current = orderSig;

      const activeDrag = dragMetaRef.current;
      const scrollEl = headerScrollRef.current;
      const scrollRectTop = scrollEl ? scrollEl.getBoundingClientRect().top - scrollEl.scrollTop : 0;

      const nextTops: Record<string, number> = {};
      for (const row of rows) {
        const key = row.rowKey;
        const hEl = headerRowRefs.current[key];
        const lEl = laneRowRefs.current[key];
        const curTop = hEl?.offsetTop ?? lEl?.offsetTop;
        if (curTop === undefined) continue;
        nextTops[key] = curTop;

        const isDraggedLayerRow =
          Boolean(activeDrag) && row.kind === 'layer' && row.layer.id === activeDrag?.layerId;

        if (isDraggedLayerRow && activeDrag && scrollEl && hEl) {
          const naturalTop = scrollRectTop + hEl.offsetTop;
          const nextOffsetY = Math.max(
            -160,
            Math.min(160, activeDrag.clientY - activeDrag.grabOffsetY - naturalTop),
          );
          activeDrag.offsetY = nextOffsetY;
          setDragUi((prev) =>
            prev && prev.layerId === activeDrag.layerId && Math.abs(prev.offsetY - nextOffsetY) < 0.5
              ? prev
              : { layerId: activeDrag.layerId, offsetY: nextOffsetY, dropEdge: activeDrag.dropEdge },
          );
        }

        if (didReorder) {
          const prevTop = prevTopsRef.current[key];
          if (prevTop !== undefined) {
            const dy = prevTop - curTop;
            if (Math.abs(dy) > 1) {
              const animOpts: KeyframeAnimationOptions = {
                duration: 240,
                easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              };
              if (!isDraggedLayerRow) {
                hEl?.animate(
                  [{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0px)' }],
                  animOpts,
                );
              }
              lEl?.animate(
                [{ transform: `translateY(${dy}px)` }, { transform: 'translateY(0px)' }],
                animOpts,
              );
            }
          }
        }
      }
      prevTopsRef.current = nextTops;
    }, [rows, layers]);

    return (
      <section className="h-[280px] shrink-0 bg-sidebar border-t border-border-hairline flex flex-col">
        {/* Timeline Transport & Contextual Actions */}
        <div className="h-10 shrink-0 px-3 border-b border-border-hairline flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onJumpStart}
                title="Jump to Start"
                className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onTogglePlay}
                title="Play / Pause (Space)"
                className="w-7 h-7 rounded bg-accent text-accent-ink flex items-center justify-center hover:opacity-90 cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={onJumpEnd}
                title="Jump to End"
                className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex items-center gap-1.5 bg-canvas px-2.5 py-0.5 rounded border border-border-hairline">
              <div
                ref={timecodeRef}
                className="font-mono text-[13px] font-semibold text-on-surface tabular-nums"
              >
                {formatSmpteTimecode(initialPlayheadSec, fps)}
              </div>
              <span
                ref={secReadoutRef}
                className="font-mono text-[10px] text-on-surface-subtle tabular-nums border-l border-border-hairline pl-1.5"
                title="Exact seconds (0.01s precision)"
              >
                {initialPlayheadSec.toFixed(2)}s
              </span>
            </div>
            <span className="text-[11px] font-mono text-on-surface-subtle tabular-nums hidden xl:inline">
              / {durationSec.toFixed(2)}s
            </span>

            <button
              type="button"
              onClick={onToggleBeatSnap}
              data-tip-title="Beat & Marker Snap"
              data-tip="Snaps playhead scrubbing, clip edges, and keyframes to rhythmic beat markers."
              data-tip-cat="Timeline"
              className={`h-7 px-2 rounded text-[11px] flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                beatSnap
                  ? 'bg-accent-muted text-on-surface border-accent-border'
                  : 'border-border-hairline text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <Magnet className="w-3 h-3" />
              Snap
            </button>

            {onToggleBookmark && (
              <button
                type="button"
                onClick={onToggleBookmark}
                title={`Toggle Beat Marker at Playhead (M)${bpm ? ` · ${bpm} BPM` : ''}`}
                data-tip-title="Beat Bookmark Marker"
                data-tip="Places or removes a Beat Marker at the playhead (M) to trigger Beat Reactive effects and snap edits."
                data-tip-shortcut="M"
                data-tip-cat="Timeline"
                className={`h-7 px-2 rounded text-[11px] flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                  bookmarks.some((bm) => Math.abs(bm - uiPlayheadSec) <= 0.06)
                    ? 'bg-amber-500/20 text-amber-300 border-amber-400/60'
                    : 'border-border-hairline text-on-surface-muted hover:text-on-surface'
                }`}
              >
                <Bookmark className="w-3 h-3" />
                Beat
                {bookmarks.length > 0 && (
                  <span className="text-[9px] font-mono opacity-80 tabular-nums">
                    {bookmarks.length}
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onToggleFocusActiveOnly}
              data-tip-title="Focus Active Property"
              data-tip="Dims non-active property keyframes into faint ghost markers on collapsed layer bars."
              data-tip-cat="Timeline"
              className={`h-7 px-2 rounded text-[11px] flex items-center gap-1 border cursor-pointer whitespace-nowrap ${
                focusActiveOnly
                  ? 'bg-accent-muted text-on-surface border-accent-border'
                  : 'border-border-hairline text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <Filter className="w-3 h-3" />
              Focus Active
            </button>

            {/* Timeline Zoom Controls (1x - 160x down to 0.01s ticks) */}
            <div
              className="flex items-center rounded border border-border-hairline bg-canvas overflow-hidden h-7 shrink-0"
              data-tip-title="Timeline Zoom"
              data-tip="Zoom timeline scale from 1× up to 160× for 0.01s sub-frame precision. Also supports Ctrl/Alt + Scroll."
              data-tip-cat="Timeline"
            >
              <button
                type="button"
                onClick={handleZoomOut}
                disabled={timelineZoom <= MIN_TIMELINE_ZOOM}
                aria-label="Zoom out timeline"
                data-tip="Zoom out timeline to view more composition duration."
                data-tip-cat="Timeline"
                className="w-6 h-full flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ZoomOut className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => setZoomAnchored(1)}
                title="Reset timeline zoom to fit (1×)"
                data-tip="Fits the entire timeline duration cleanly into view."
                data-tip-cat="Timeline"
                className="px-1.5 h-full text-[10px] font-mono tabular-nums text-on-surface hover:bg-surface-elevated border-x border-border-hairline cursor-pointer min-w-[38px]"
              >
                {zoomBadgeLabel}
              </button>
              <button
                type="button"
                onClick={handleZoomIn}
                disabled={timelineZoom >= MAX_TIMELINE_ZOOM}
                aria-label="Zoom in timeline"
                data-tip="Zoom in timeline up to 160× for 0.01s ruler precision."
                data-tip-cat="Timeline"
                className="w-6 h-full flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
              >
                <ZoomIn className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Contextual Clip Actions based on Playhead vs Selected Layer Start/End */}
          <div className="flex items-center gap-1.5">
            {selectedLayer && playheadZone === 'inside' && (
              <>
                <button
                  type="button"
                  onClick={onTrimLeft}
                  data-tip-title="Trim Clip In-Point"
                  data-tip="Cuts the beginning of the selected layer up to the current playhead."
                  data-tip-cat="Timeline"
                  className="h-7 px-2 rounded border border-border-strong bg-surface-card text-[11px] text-on-surface hover:bg-surface-elevated cursor-pointer whitespace-nowrap"
                >
                  Trim Left
                </button>
                <button
                  type="button"
                  onClick={onSplit}
                  title="Split at Playhead (Ctrl+B)"
                  data-tip="Slices the selected layer into two independent clips at the current playhead."
                  data-tip-cat="Timeline"
                  className="h-7 px-2 rounded border border-border-strong bg-surface-card text-[11px] text-on-surface hover:bg-surface-elevated flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Scissors className="w-3 h-3" />
                  Split
                </button>
                <button
                  type="button"
                  onClick={onTrimRight}
                  data-tip-title="Trim Clip Out-Point"
                  data-tip="Cuts the tail of the selected layer down to the current playhead."
                  data-tip-cat="Timeline"
                  className="h-7 px-2 rounded border border-border-strong bg-surface-card text-[11px] text-on-surface hover:bg-surface-elevated cursor-pointer whitespace-nowrap"
                >
                  Trim Right
                </button>
              </>
            )}

            {selectedLayer && playheadZone === 'right' && (
              <>
                <button
                  type="button"
                  onClick={onExtendRight}
                  className="h-7 px-2 rounded border border-border-strong bg-surface-card text-[11px] text-on-surface hover:bg-surface-elevated cursor-pointer whitespace-nowrap"
                >
                  Extend Right to Playhead
                </button>
                <button
                  type="button"
                  onClick={onMoveLayerToPlayhead}
                  className="h-7 px-2 rounded border border-border-strong bg-surface-card text-[11px] text-on-surface hover:bg-surface-elevated flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <MoveHorizontal className="w-3 h-3" />
                  Move Layer to Playhead
                </button>
              </>
            )}

            {selectedLayer && playheadZone === 'left' && (
              <>
                <button
                  type="button"
                  onClick={onMoveStartToPlayhead}
                  className="h-7 px-2 rounded border border-border-strong bg-surface-card text-[11px] text-on-surface hover:bg-surface-elevated flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <MoveHorizontal className="w-3 h-3" />
                  Move Start to Playhead
                </button>
                <button
                  type="button"
                  onClick={onExtendLeft}
                  className="h-7 px-2 rounded border border-border-strong bg-surface-card text-[11px] text-on-surface hover:bg-surface-elevated cursor-pointer whitespace-nowrap"
                >
                  Extend Left to Playhead
                </button>
              </>
            )}

            <div className="w-px h-4 bg-border-hairline mx-0.5 hidden md:block" />

            <button
              type="button"
              onClick={onToggleKeyframeActiveProp}
              disabled={!selectedLayer || !activePropertyId}
              data-tip-title="Toggle Keyframe"
              data-tip="Adds or removes a keyframe on the currently selected property track at the playhead."
              data-tip-shortcut="K"
              data-tip-cat="Keyframes"
              className="h-7 px-2.5 rounded border border-accent-border bg-accent-muted text-[11px] font-medium text-on-surface hover:opacity-90 disabled:opacity-35 cursor-pointer whitespace-nowrap"
            >
              ◆ KF
            </button>

            <div
              className="hidden lg:flex items-center gap-2 pl-2 border-l border-border-hairline shrink-0"
              data-tip-title="Stereo Output Meter (L/R)"
              data-tip="Real-time audio output level monitor across active audio stems."
              data-tip-cat="Audio"
            >
              <div className="flex flex-col text-[8px] font-mono leading-[7px] text-on-surface-subtle">
                <span>L</span>
                <span>R</span>
              </div>
              <canvas
                ref={vuCanvasRef}
                width={84}
                height={15}
                className="block rounded-[2px]"
              />
            </div>
          </div>
        </div>

        {/* Ruler + Synchronized Two-Mode Track Rows */}
        <div className="flex-1 min-h-0 flex overflow-hidden">
          {/* Layer & Property Headers (236px) */}
          <div className="w-[236px] shrink-0 border-r border-border-hairline flex flex-col">
            <div className="h-7 px-3 border-b border-border-hairline flex items-center justify-between text-[10px] font-mono text-on-surface-subtle uppercase shrink-0">
              <span>Layers · U</span>
              <button
                type="button"
                onClick={onAddShapeLayer}
                className="text-on-surface-muted hover:text-on-surface cursor-pointer flex items-center gap-0.5"
              >
                <Plus className="w-3 h-3" />
                Add
              </button>
            </div>
            <div
              ref={headerScrollRef}
              className="flex-1 min-h-0 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden flex flex-col"
              id="timeline-headers-scroll"
              onScroll={(e) => {
                const trackEl = trackAreaRef.current;
                if (trackEl && Math.abs(trackEl.scrollTop - e.currentTarget.scrollTop) > 0.5) {
                  trackEl.scrollTop = e.currentTarget.scrollTop;
                }
              }}
              onClick={(e) => {
                if (e.target === e.currentTarget) onSelectLayer(null);
              }}
            >
              {rows.map((row) => {
                if (row.kind === 'divider') {
                  return (
                    <div
                      key={row.id}
                      ref={(el) => {
                        headerRowRefs.current[row.rowKey] = el;
                      }}
                      onClick={() => onSelectLayer(null)}
                      className="h-5 shrink-0 px-2.5 flex items-center justify-between text-[9px] font-mono uppercase tracking-[0.14em] select-none bg-surface-card border-y border-border-strong text-on-surface-muted cursor-default"
                    >
                      <span className="flex items-center gap-1.5">
                        <span className={`w-1.5 h-1.5 rounded-full ${row.dotClass}`} />
                        <span>{row.label}</span>
                      </span>
                      <span className="text-[8px] font-mono text-emerald-400/80">MUTE</span>
                    </div>
                  );
                }

                if (row.kind === 'layer') {
                  const { layer, tierIndex, tierCount, sectionList, animatedCount, expanded } = row;
                  const Icon = LAYER_ICONS[layer.kind];
                  const theme = LAYER_THEME[layer.kind];
                  const active = layer.id === selectedLayer?.id;
                  const justMoved = movedLayerId === layer.id;
                  const isDragging = dragUi?.layerId === layer.id;
                  const isPreviewSource = reorderPreview?.layerId === layer.id;
                  const isPreviewTarget = reorderPreview?.targetLayerId === layer.id;

                  const getSwapTarget = (dir: -1 | 1) => {
                    const targetIdx = tierIndex + dir;
                    const target = sectionList[targetIdx];
                    if (!target) return null;
                    return {
                      layerId: layer.id,
                      dir,
                      targetLayerId: target.id,
                      targetName: target.name,
                    };
                  };

                  return (
                    <div
                      key={layer.id}
                      ref={(el) => {
                        headerRowRefs.current[row.rowKey] = el;
                      }}
                      onPointerDown={(e) => {
                        const targetEl = e.target as HTMLElement | null;
                        if (targetEl?.closest('button')) return;
                        startLayerVerticalDrag(e, layer, false);
                      }}
                      onClick={() => {
                        if (!dragMetaRef.current) onSelectLayer(layer.id);
                      }}
                      style={
                        isDragging && dragUi
                          ? { transform: `translateY(${dragUi.offsetY}px)` }
                          : undefined
                      }
                      className={`h-8 shrink-0 px-1.5 border-b border-border-hairline flex items-center gap-1 text-[12px] group relative ${
                        isDragging
                          ? 'bg-accent/25 ring-1 ring-inset ring-accent text-on-surface z-30 cursor-grabbing'
                          : justMoved
                          ? 'bg-accent/20 ring-1 ring-inset ring-accent text-on-surface z-[5] cursor-pointer'
                          : isPreviewTarget
                          ? 'bg-accent/14 text-on-surface cursor-pointer'
                          : isPreviewSource
                          ? 'bg-surface-elevated/80 text-on-surface cursor-pointer'
                          : active
                          ? 'bg-accent-muted text-on-surface cursor-pointer'
                          : 'text-on-surface-muted hover:bg-surface-elevated/60 hover:text-on-surface cursor-pointer'
                      }`}
                    >
                      {isPreviewTarget && reorderPreview && (
                        <span
                          aria-hidden="true"
                          className={`absolute left-0 right-0 h-[2px] bg-accent z-20 pointer-events-none ${
                            reorderPreview.dir === -1 ? 'top-0' : 'bottom-0'
                          }`}
                        />
                      )}

                      <span
                        className={`w-[3px] h-4 rounded-full shrink-0 ${theme.dotClass}`}
                        aria-hidden="true"
                      />

                      <span
                        onPointerDown={(e) => startLayerVerticalDrag(e, layer, true)}
                        title="Drag up or down to reorder layer"
                        className="w-3.5 h-5 flex items-center justify-center text-on-surface-subtle/60 hover:text-on-surface cursor-grab active:cursor-grabbing shrink-0"
                      >
                        <GripVertical className="w-3 h-3" />
                      </span>

                      <button
                        type="button"
                        disabled={animatedCount === 0}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectLayer(layer.id);
                          onToggleExpandLayer(layer.id);
                        }}
                        title={
                          animatedCount === 0
                            ? 'No animated properties yet'
                            : expanded
                            ? 'Collapse animated properties (U)'
                            : `Expand animated properties (U)`
                        }
                        className="w-4 h-4 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface disabled:opacity-25 disabled:cursor-default cursor-pointer shrink-0"
                      >
                        {expanded ? (
                          <ChevronDown className="w-3 h-3" />
                        ) : (
                          <ChevronRight className="w-3 h-3" />
                        )}
                      </button>

                      <Icon className={`w-3.5 h-3.5 shrink-0 ${theme.iconClass}`} />
                      {layer.kind === 'image' && layer.imageUrl && (
                        <img
                          src={layer.imageUrl}
                          alt=""
                          draggable={false}
                          className="w-5 h-4 rounded-[2px] object-cover border border-teal-400/60 shrink-0"
                        />
                      )}
                      <span
                        className={`truncate flex-1 font-medium text-[11px] ${
                          layer.kind === 'audio' && layer.muted ? 'line-through opacity-55' : ''
                        }`}
                      >
                        {layer.name}
                      </span>

                      {animatedCount > 0 && (
                        <span
                          className="w-1.5 h-1.5 rotate-45 bg-accent shrink-0"
                          title="Contains keyframed properties (press U to expand)"
                        />
                      )}

                      <div className="hidden group-hover:flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          disabled={tierIndex === 0}
                          onMouseEnter={() => setReorderPreview(getSwapTarget(-1))}
                          onMouseLeave={() =>
                            setReorderPreview((cur) => (cur?.layerId === layer.id ? null : cur))
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerMoveReorder(layer.id, -1);
                          }}
                          className="w-3.5 h-4 rounded flex items-center justify-center text-on-surface-subtle hover:text-accent disabled:opacity-20 cursor-pointer"
                          title="Move Layer Up (or drag)"
                        >
                          <ArrowUp className="w-2.5 h-2.5" />
                        </button>
                        <button
                          type="button"
                          disabled={tierIndex >= tierCount - 1}
                          onMouseEnter={() => setReorderPreview(getSwapTarget(1))}
                          onMouseLeave={() =>
                            setReorderPreview((cur) => (cur?.layerId === layer.id ? null : cur))
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            triggerMoveReorder(layer.id, 1);
                          }}
                          className="w-3.5 h-4 rounded flex items-center justify-center text-on-surface-subtle hover:text-accent disabled:opacity-20 cursor-pointer"
                          title="Move Layer Down (or drag)"
                        >
                          <ArrowDown className="w-2.5 h-2.5" />
                        </button>
                      </div>

                      {layer.kind === 'audio' ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleMute(layer);
                          }}
                          title={layer.muted ? 'Unmute Audio Track' : 'Mute Audio Track (Premiere)'}
                          className={`h-4 min-w-[18px] px-1 rounded text-[9px] font-mono font-bold border flex items-center justify-center gap-0.5 cursor-pointer shrink-0 transition-colors ${
                            layer.muted
                              ? 'bg-error text-white border-error'
                              : 'bg-surface-card border-border-strong text-on-surface-muted hover:text-on-surface hover:border-emerald-400/60'
                          }`}
                        >
                          M
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleVisible(layer);
                          }}
                          title={layer.visible ? 'Hide layer' : 'Show layer'}
                          className="text-on-surface-subtle hover:text-on-surface cursor-pointer"
                        >
                          {layer.visible ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3 opacity-50" />}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleLocked(layer);
                        }}
                        title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                        className="text-on-surface-subtle hover:text-on-surface cursor-pointer"
                      >
                        {layer.locked ? <Lock className="w-3 h-3 text-warning" /> : <Unlock className="w-3 h-3 opacity-50" />}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteLayer(layer.id);
                        }}
                        className="hidden group-hover:inline-flex text-on-surface-subtle hover:text-error cursor-pointer"
                        title="Delete Layer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  );
                }

                // Sub-row: expanded animated property track (AE mode)
                const { layer, propPath, label, track, rowKey } = row;
                const theme = LAYER_THEME[layer.kind];
                const isActiveTrack =
                  activePropertyId?.layerId === layer.id && activePropertyId?.propPath === propPath;
                const locked = isPropLocked(layer.id, propPath);
                const localTime = sceneToLocalTime(uiPlayheadSec, layer);
                const { prev, next } = getPrevNextKeyframe(track, localTime);

                return (
                  <div
                    key={`${layer.id}::${propPath}`}
                    ref={(el) => {
                      headerRowRefs.current[rowKey] = el;
                    }}
                    onClick={() => {
                      onSelectLayer(layer.id);
                      onSelectProperty(layer.id, propPath);
                    }}
                    className={`h-7 shrink-0 pl-5 pr-1.5 border-b border-border-hairline/70 flex items-center gap-1.5 text-[10px] cursor-pointer transition-colors ${
                      isActiveTrack
                        ? 'bg-accent-muted/55 text-on-surface border-l-2 border-l-accent'
                        : 'bg-canvas/40 text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated/40'
                    }`}
                  >
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${theme.dotClass}`} />
                    <span className="truncate flex-1 font-mono">{label}</span>

                    {/* Prev / Next KF jump buttons */}
                    <button
                      type="button"
                      disabled={!prev}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectLayer(layer.id);
                        onSelectProperty(layer.id, propPath);
                        if (prev) onJumpToSceneTime(localToSceneTime(prev.timeSec, layer));
                      }}
                      title="Jump to previous keyframe"
                      className="w-3.5 h-3.5 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface disabled:opacity-25 cursor-pointer"
                    >
                      <ChevronLeft className="w-2.5 h-2.5" />
                    </button>
                    <button
                      type="button"
                      disabled={!next}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectLayer(layer.id);
                        onSelectProperty(layer.id, propPath);
                        if (next) onJumpToSceneTime(localToSceneTime(next.timeSec, layer));
                      }}
                      title="Jump to next keyframe"
                      className="w-3.5 h-3.5 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface disabled:opacity-25 cursor-pointer"
                    >
                      <ChevronRight className="w-2.5 h-2.5" />
                    </button>

                    {/* Per-property track lock */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleLockProp(layer.id, propPath);
                      }}
                      title={locked ? 'Unlock property track' : 'Lock property track'}
                      className="w-4 h-4 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface cursor-pointer"
                    >
                      {locked ? (
                        <Lock className="w-2.5 h-2.5 text-warning" />
                      ) : (
                        <Unlock className="w-2.5 h-2.5 opacity-45" />
                      )}
                    </button>
                  </div>
                );
              })}
              <div
                onClick={() => onSelectLayer(null)}
                className="flex-1 min-h-[20px] pb-3"
                title="Click empty area to unselect element"
              />
            </div>
          </div>

          {/* Scrubbable Ruler & Track Lanes (horizontally scrollable when zoomed in) */}
          <div
            ref={hScrollRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              setViewport((prev) =>
                prev.scrollLeft === el.scrollLeft && prev.width === el.clientWidth
                  ? prev
                  : { scrollLeft: el.scrollLeft, width: Math.max(100, el.clientWidth) },
              );
            }}
            onWheel={handleTimelineWheel}
            className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden framern-scroll bg-canvas relative"
          >
            <div
              className="h-full flex flex-col relative"
              style={{ width: `${timelineZoom * 100}%`, minWidth: '100%' }}
            >
              {/* Time Ruler (adaptive ticks down to 0.01s) */}
              <div
                ref={rulerRef}
                onPointerDown={onStartRulerScrub}
                className="h-7 shrink-0 border-b border-border-hairline bg-surface-card relative cursor-ew-resize"
              >
                {rulerTicks.ticks.map((tick) => (
                  <div
                    key={tick.key}
                    className="absolute top-0 bottom-0 flex flex-col justify-end pointer-events-none"
                    style={{ left: `${tick.pct}%` }}
                  >
                    {tick.isMajor ? (
                      <>
                        <span className="text-[9px] font-mono text-on-surface-muted pl-1 tabular-nums leading-none mb-1 whitespace-nowrap">
                          {tick.label}
                        </span>
                        <span className="w-px h-2.5 bg-border-strong" />
                      </>
                    ) : (
                      <span className="w-px h-1.5 bg-border-hairline" />
                    )}
                  </div>
                ))}
                {bookmarks.map((bm) => {
                  const bmPct = (bm / durationSec) * 100;
                  return (
                    <button
                      key={`bm-${bm}`}
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        onJumpToSceneTime(bm);
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onRemoveBookmark?.(bm);
                      }}
                      title={`Beat Marker @ ${bm.toFixed(2)}s (click to jump, dbl-click to remove)`}
                      style={{ left: `${bmPct}%` }}
                      className="absolute top-0.5 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-amber-400 border border-canvas hover:scale-125 transition-transform z-20 cursor-pointer"
                    />
                  );
                })}
                <div
                  ref={rulerCapRef}
                  className="absolute bottom-0 w-3 h-3 bg-accent border-2 border-canvas -translate-x-1/2 rotate-45 translate-y-1/2 pointer-events-none z-30 will-change-[left]"
                  style={{ left: initPct }}
                />
              </div>

              {/* Track Lanes (synced vertical scroll with headers) */}
              <div
                ref={trackAreaRef}
                onPointerDownCapture={(e) => {
                  lanePointerDownRef.current = { x: e.clientX, y: e.clientY };
                }}
                onScroll={(e) => {
                  const headerEl = headerScrollRef.current;
                  if (headerEl && Math.abs(headerEl.scrollTop - e.currentTarget.scrollTop) > 0.5) {
                    headerEl.scrollTop = e.currentTarget.scrollTop;
                  }
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget && !wasLaneDrag(e)) onSelectLayer(null);
                }}
                className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden relative flex flex-col framern-scroll"
              >
                {rows.map((row) => {
                if (row.kind === 'divider') {
                  return (
                    <div
                      key={row.id}
                      ref={(el) => {
                        laneRowRefs.current[row.rowKey] = el;
                      }}
                      aria-hidden="true"
                      onClick={(e) => {
                        if (!wasLaneDrag(e)) onSelectLayer(null);
                      }}
                      className="h-5 shrink-0 bg-surface-card/75 border-y border-border-strong"
                    />
                  );
                }

                if (row.kind === 'layer') {
                  const { layer, rowKey } = row;
                  const theme = LAYER_THEME[layer.kind];
                  const leftPct = (layer.startSec / durationSec) * 100;
                  const widthPct = Math.max(2, ((layer.endSec - layer.startSec) / durationSec) * 100);
                  const isSelectedLayer = layer.id === selectedLayer?.id;
                  const animatedTracks = getLayerAnimatedPropertyTracks(layer);
                  const activePathForLayer =
                    activePropertyId?.layerId === layer.id ? activePropertyId.propPath : null;
                  const hasImagePreview = layer.kind === 'image' && Boolean(layer.imageUrl);
                  const justMoved = movedLayerId === layer.id;
                  const isDraggingLane = dragUi?.layerId === layer.id;
                  const isPreviewTarget = reorderPreview?.targetLayerId === layer.id;
                  const isMutedAudio = layer.kind === 'audio' && Boolean(layer.muted);

                  return (
                    <div
                      key={layer.id}
                      ref={(el) => {
                        laneRowRefs.current[rowKey] = el;
                      }}
                      onClick={(e) => {
                        if (e.target === e.currentTarget && !wasLaneDrag(e)) onSelectLayer(null);
                      }}
                      className={`h-8 shrink-0 border-b border-border-hairline relative ${
                        isDraggingLane
                          ? 'bg-accent/20 ring-1 ring-inset ring-accent z-10'
                          : justMoved
                          ? 'bg-accent/18 ring-1 ring-inset ring-accent/80 z-[5]'
                          : isPreviewTarget
                          ? 'bg-accent/12'
                          : isSelectedLayer
                          ? 'bg-surface-elevated/35'
                          : ''
                      }`}
                    >
                      {isDraggingLane && dragUi?.dropEdge && (
                        <span
                          aria-hidden="true"
                          className={`absolute left-0 right-0 h-[2px] bg-accent z-20 pointer-events-none ${
                            dragUi.dropEdge === 'top' ? 'top-0' : 'bottom-0'
                          }`}
                        />
                      )}
                      {isPreviewTarget && reorderPreview && (
                        <span
                          aria-hidden="true"
                          className={`absolute left-0 right-0 h-[2px] bg-accent z-20 pointer-events-none ${
                            reorderPreview.dir === -1 ? 'top-0' : 'bottom-0'
                          }`}
                        />
                      )}
                      {/* Draggable Clip Bar with signature object color, live image preview & Premiere audio mute state */}
                      <div
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectLayer(layer.id);
                        }}
                        onPointerDown={(e) => onStartClipDrag(e, layer, 'move')}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-1 bottom-1 rounded-[4px] border flex items-center px-2 cursor-grab active:cursor-grabbing overflow-hidden ${
                          isSelectedLayer ? theme.selectedClipClass : theme.idleClipClass
                        } ${!layer.visible || isMutedAudio ? 'opacity-40 grayscale' : ''}`}
                      >
                        {hasImagePreview && layer.imageUrl && (
                          <>
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 opacity-90 pointer-events-none"
                              style={{
                                backgroundImage: `url("${layer.imageUrl}")`,
                                backgroundRepeat: 'repeat-x',
                                backgroundSize: 'auto 100%',
                                backgroundPosition: 'left center',
                              }}
                            />
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-black/50 pointer-events-none"
                            />
                          </>
                        )}

                        {layer.kind === 'audio' && (
                          <div
                            aria-hidden="true"
                            className={`absolute inset-x-1 bottom-0.5 h-2.5 flex items-end gap-[2px] pointer-events-none overflow-hidden ${
                              isMutedAudio ? 'opacity-20' : 'opacity-40'
                            }`}
                          >
                            {[35, 65, 90, 50, 80, 40, 95, 70, 45, 85, 60, 30, 75, 90, 55, 40, 80, 65, 45, 70, 50, 85, 60, 35].map(
                              (pct, wi) => (
                                <span
                                  key={wi}
                                  className={`w-[2px] flex-1 rounded-t-full ${
                                    isMutedAudio ? 'bg-on-surface-subtle' : 'bg-emerald-400'
                                  }`}
                                  style={{ height: isMutedAudio ? '18%' : `${pct}%` }}
                                />
                              ),
                            )}
                          </div>
                        )}

                        <span
                          aria-hidden="true"
                          className={`absolute left-0 top-0 bottom-0 w-1 ${
                            isMutedAudio ? 'bg-error' : theme.dotClass
                          } pointer-events-none z-[1]`}
                        />

                        <div
                          onPointerDown={(e) => onStartClipDrag(e, layer, 'left')}
                          className="absolute left-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-accent/60 z-[3]"
                        />
                        <span
                          className={`relative z-[2] text-[10px] font-mono truncate pointer-events-none flex items-center gap-1.5 ${
                            hasImagePreview
                              ? 'px-1.5 py-0.5 rounded bg-black/75 text-white border border-white/15'
                              : 'pl-1'
                          }`}
                        >
                          {isMutedAudio && (
                            <VolumeX className="w-3 h-3 text-error shrink-0" />
                          )}
                          <span className="truncate">{layer.name}</span>
                          {isMutedAudio && (
                            <span className="text-[8px] px-1 rounded bg-error/85 text-white font-semibold uppercase tracking-wider shrink-0">
                              Muted
                            </span>
                          )}
                        </span>
                        <div
                          onPointerDown={(e) => onStartClipDrag(e, layer, 'right')}
                          className="absolute right-0 top-0 bottom-0 w-1.5 cursor-col-resize hover:bg-accent/60 z-[3]"
                        />
                      </div>

                      {/* Ghosted non-interactive keyframes for other properties (never fully hidden, dimmed more when Focus Active is ON) */}
                      {animatedTracks.map(({ propPath, track }) => {
                        if (isSelectedLayer && propPath === activePathForLayer) return null;
                        return track.keyframes.map((kf) => {
                          const sceneT = localToSceneTime(kf.timeSec, layer);
                          const kPct = (sceneT / durationSec) * 100;
                          return (
                            <span
                              key={`ghost-${layer.id}-${propPath}-${kf.id}`}
                              style={{ left: `${kPct}%` }}
                              className={`w-2 h-2 rotate-45 -translate-x-1/2 top-1/2 -translate-y-1/2 absolute z-[1] border border-on-surface/50 bg-on-surface/15 pointer-events-none transition-opacity duration-150 ${
                                focusActiveOnly
                                  ? 'opacity-25'
                                  : isSelectedLayer
                                  ? 'opacity-55'
                                  : 'opacity-40'
                              }`}
                              aria-hidden="true"
                            />
                          );
                        });
                      })}

                      {/* Interactive draggable diamonds ONLY for activePropertyId on selected layer */}
                      {isSelectedLayer &&
                        activePathForLayer &&
                        animatedTracks
                          .filter((item) => item.propPath === activePathForLayer)
                          .map(({ propPath, meta, track }) => {
                            const propLocked = layer.locked || isPropLocked(layer.id, propPath);
                            return track.keyframes.map((kf) => {
                              const sceneT = localToSceneTime(kf.timeSec, layer);
                              const kPct = (sceneT / durationSec) * 100;
                              const isSelectedKf = selectedKeyframeId === kf.id;
                              return (
                                <button
                                  key={kf.id}
                                  type="button"
                                  onPointerDown={(e) => {
                                    e.stopPropagation();
                                    onSelectKeyframe(layer.id, propPath, kf.id, sceneT);
                                    if (!propLocked) {
                                      onStartKeyframeDrag(e, layer, propPath, kf.id, kf.timeSec);
                                    }
                                  }}
                                  onDoubleClick={(e) => {
                                    e.stopPropagation();
                                    if (!propLocked) onDeleteKeyframe(layer.id, propPath, kf.id);
                                  }}
                                  title={`${meta.label} = ${kf.value} @ +${kf.timeSec.toFixed(2)}s (drag to move, dbl-click to remove)`}
                                  style={{ left: `${kPct}%` }}
                                  className={`w-2.5 h-2.5 rotate-45 -translate-x-1/2 top-1/2 -translate-y-1/2 absolute z-10 border transition-transform ${
                                    propLocked
                                      ? 'bg-on-surface-subtle border-canvas cursor-not-allowed'
                                      : isSelectedKf
                                      ? 'bg-accent border-on-surface scale-125 cursor-ew-resize'
                                      : 'bg-accent border-canvas hover:scale-125 cursor-ew-resize'
                                  }`}
                                />
                              );
                            });
                          })}
                    </div>
                  );
                }

                // Expanded AE property sub-row lane (isolated track)
                const { layer, propPath, label, track, rowKey } = row;
                const theme = LAYER_THEME[layer.kind];
                const isActiveTrack =
                  activePropertyId?.layerId === layer.id && activePropertyId?.propPath === propPath;
                const propLocked = layer.locked || isPropLocked(layer.id, propPath);
                const leftPct = (layer.startSec / durationSec) * 100;
                const widthPct = Math.max(2, ((layer.endSec - layer.startSec) / durationSec) * 100);

                return (
                  <div
                    key={`${layer.id}::${propPath}`}
                    ref={(el) => {
                      laneRowRefs.current[rowKey] = el;
                    }}
                    onClick={() => {
                      onSelectLayer(layer.id);
                      onSelectProperty(layer.id, propPath);
                    }}
                    className={`h-7 shrink-0 border-b border-border-hairline/70 relative cursor-pointer ${
                      isActiveTrack ? 'bg-accent-muted/30' : 'bg-canvas/45'
                    }`}
                  >
                    {/* Subtle layer span guide so KF clamping bounds stay clear */}
                    <div
                      style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      className={`absolute top-1.5 bottom-1.5 rounded-[2px] border pointer-events-none ${
                        isActiveTrack
                          ? 'border-accent-border bg-accent/10'
                          : theme.spanGuideClass
                      }`}
                    />

                    {/* Keyframe diamonds isolated strictly to this property track */}
                    {track.keyframes.map((kf) => {
                      const sceneT = localToSceneTime(kf.timeSec, layer);
                      const kPct = (sceneT / durationSec) * 100;
                      const isSelectedKf = isActiveTrack && selectedKeyframeId === kf.id;
                      return (
                        <button
                          key={kf.id}
                          type="button"
                          onPointerDown={(e) => {
                            e.stopPropagation();
                            // Enforce explicit selection before editing/dragging
                            if (!isActiveTrack) {
                              onSelectLayer(layer.id);
                              onSelectProperty(layer.id, propPath);
                              return;
                            }
                            onSelectKeyframe(layer.id, propPath, kf.id, sceneT);
                            if (!propLocked) {
                              onStartKeyframeDrag(e, layer, propPath, kf.id, kf.timeSec);
                            }
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            if (isActiveTrack && !propLocked) {
                              onDeleteKeyframe(layer.id, propPath, kf.id);
                            }
                          }}
                          title={
                            !isActiveTrack
                              ? `${label} (click row to activate & edit)`
                              : propLocked
                              ? `${label} (locked)`
                              : `${label} = ${kf.value} @ +${kf.timeSec.toFixed(2)}s (drag to move, dbl-click to remove)`
                          }
                          style={{ left: `${kPct}%` }}
                          className={`w-2.5 h-2.5 rotate-45 -translate-x-1/2 top-1/2 -translate-y-1/2 absolute z-10 border transition-transform ${
                            !isActiveTrack
                              ? 'bg-on-surface/15 border-on-surface/45 opacity-55 cursor-pointer hover:opacity-90'
                              : propLocked
                              ? 'bg-on-surface-subtle border-canvas cursor-not-allowed'
                              : isSelectedKf
                              ? 'bg-accent border-on-surface scale-125 cursor-ew-resize'
                              : 'bg-accent border-canvas hover:scale-125 cursor-ew-resize'
                          }`}
                        />
                      );
                    })}
                  </div>
                );
              })}
                <div
                  onClick={(e) => {
                    if (!wasLaneDrag(e)) onSelectLayer(null);
                  }}
                  className="flex-1 min-h-[20px] pb-3"
                  title="Click empty area to unselect element"
                />
              </div>

              {/* Beat Marker vertical guidelines */}
              {bookmarks.map((bm) => (
                <div
                  key={`bm-line-${bm}`}
                  aria-hidden="true"
                  style={{ left: `${(bm / durationSec) * 100}%` }}
                  className="absolute top-7 bottom-0 w-px border-l border-dashed border-amber-400/35 pointer-events-none z-[15]"
                />
              ))}

              {/* Playhead Hairline pinned full-height inside zoomed coordinate space */}
              <div
                ref={playheadLineRef}
                className="absolute top-7 bottom-0 w-[4px] -translate-x-1/2 bg-canvas/90 flex justify-center pointer-events-none z-30 will-change-[left]"
                style={{ left: initPct }}
              >
                <span className="w-[2px] h-full bg-accent block" />
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  },
);
