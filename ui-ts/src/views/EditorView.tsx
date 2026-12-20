import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  AudioLines,
  Brush,
  ChevronFirst,
  ChevronLast,
  Crosshair,
  Edit3,
  Eye,
  EyeOff,
  Film,
  GripVertical,
  Hand,
  Image as ImageIcon,
  Layers,
  Lock,
  Moon,
  MousePointer2,
  Pause,
  Play,
  Plus,
  PlusCircle,
  Redo2,
  RotateCw,
  Scissors,
  Settings,
  Shapes,
  SkipBack,
  SkipForward,
  Sun,
  Trash2,
  Type,
  Undo2,
  Unlock,
  Video,
  Volume2,
} from 'lucide-react';
import type {
  BlendMode,
  CurveMode,
  InspectorTab,
  LayerEffect,
  LayerProperties,
  ProjectItem,
  ScreenId,
  ThemeMode,
  TimelineTrack,
} from '../types';
import {
  DEFAULT_LAYER_PROPS,
  EFFECT_CATALOG,
  INITIAL_EFFECTS,
  INITIAL_TRACKS,
  STUDIO_ASSETS,
} from '../data/studioData';
import { BrandLockup, ProjectThumbnail } from '../components/BrandMark';
import { ModalShell, ToggleSwitch } from '../components/OverlayKit';

interface EditorViewProps {
  project: ProjectItem;
  themeMode: ThemeMode;
  defaultPerfMode: boolean;
  onToggleTheme: () => void;
  onNavigate: (screen: ScreenId) => void;
  onRenameProject: (id: string, title: string) => void;
  onToast: (msg: string) => void;
}

const TOOLS = [
  { id: 'select', label: 'Select tool', key: 'V', icon: MousePointer2 },
  { id: 'pen', label: 'Vector Pen tool', key: 'P', icon: Edit3 },
  { id: 'brush', label: 'Freehand Brush tool', key: 'B', icon: Brush },
  { id: 'text', label: 'Text tool', key: 'T', icon: Type },
  { id: 'anchor', label: 'Anchor Pivot tool', key: 'Y', icon: Crosshair },
  { id: 'hand', label: 'Hand pan tool', key: 'H', icon: Hand },
];

const LAYER_QUICK_TOOLS = [
  { kind: 'group' as const, label: 'Shape layer', icon: Shapes },
  { kind: 'camera' as const, label: '3D Camera layer', icon: Video },
  { kind: 'video' as const, label: 'Media layer', icon: ImageIcon },
  { kind: 'audio' as const, label: 'Audio layer', icon: Volume2 },
];

const TOTAL_DURATION_SEC = 10;

function formatTimecode(seconds: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_DURATION_SEC, seconds));
  const whole = Math.floor(clamped);
  const frames = Math.floor((clamped - whole) * 60);
  const mm = String(Math.floor(whole / 60)).padStart(2, '0');
  const ss = String(whole % 60).padStart(2, '0');
  const ff = String(frames).padStart(2, '0');
  return `${mm}:${ss}:${ff}`;
}

export function EditorView({
  project,
  themeMode,
  defaultPerfMode,
  onToggleTheme,
  onNavigate,
  onRenameProject,
  onToast,
}: EditorViewProps) {
  const [renderMode, setRenderMode] = useState<'perf' | 'full'>(defaultPerfMode ? 'perf' : 'full');
  const [activeTool, setActiveTool] = useState('select');
  const [zoom, setZoom] = useState(100);
  const [activeCam, setActiveCam] = useState<'Active Cam' | 'Ortho Front'>('Active Cam');
  const [fxDraft, setFxDraft] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('effects');
  const [curveMode, setCurveMode] = useState<CurveMode>('bezier');
  const [overshoot, setOvershoot] = useState(true);
  const [beatSnap, setBeatSnap] = useState(true);

  const [effects, setEffects] = useState<LayerEffect[]>(INITIAL_EFFECTS);
  const [effectPickerOpen, setEffectPickerOpen] = useState(false);
  const [expandedEffectId, setExpandedEffectId] = useState<string | null>(null);
  const [addElementOpen, setAddElementOpen] = useState(false);
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameDraft, setRenameDraft] = useState(project.title);

  const [tracks, setTracks] = useState<TimelineTrack[]>(INITIAL_TRACKS);
  const [selectedTrackId, setSelectedTrackId] = useState<string>('t-video');

  const [props, setProps] = useState<LayerProperties>(DEFAULT_LAYER_PROPS);
  const [history, setHistory] = useState<LayerProperties[]>([DEFAULT_LAYER_PROPS]);
  const [historyIdx, setHistoryIdx] = useState(0);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [playheadSec, setPlayheadSec] = useState(1.4); // 00:01:24
  const [vuTick, setVuTick] = useState(0);
  const timelineRef = useRef<HTMLDivElement | null>(null);
  const scrubbingRef = useRef(false);

  // Graph editor bezier control points (in 240x160 viewBox coords)
  const [p1, setP1] = useState({ x: 96, y: 132 });
  const [p2, setP2] = useState({ x: 144, y: 28 });
  const [draggingHandle, setDraggingHandle] = useState<'p1' | 'p2' | null>(null);
  const graphSvgRef = useRef<SVGSVGElement | null>(null);

  // Canvas drag state
  const dragStartRef = useRef<{ mx: number; my: number; ox: number; oy: number } | null>(null);

  const commitProps = (next: LayerProperties) => {
    setProps(next);
    const trimmed = history.slice(0, historyIdx + 1);
    setHistory([...trimmed, next]);
    setHistoryIdx(trimmed.length);
  };

  const updateProp = <K extends keyof LayerProperties>(key: K, val: LayerProperties[K]) => {
    commitProps({ ...props, [key]: val });
  };

  const canUndo = historyIdx > 0;
  const canRedo = historyIdx < history.length - 1;
  const handleUndo = () => {
    if (!canUndo) return;
    const idx = historyIdx - 1;
    setHistoryIdx(idx);
    setProps(history[idx]);
  };
  const handleRedo = () => {
    if (!canRedo) return;
    const idx = historyIdx + 1;
    setHistoryIdx(idx);
    setProps(history[idx]);
  };

  // Playback loop
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const step = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setPlayheadSec((prev) => {
        const next = prev + dt;
        return next >= TOTAL_DURATION_SEC ? 0 : next;
      });
      setVuTick(now);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        setIsPlaying((v) => !v);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else {
        const match = TOOLS.find((t) => t.key.toLowerCase() === e.key.toLowerCase());
        if (match) setActiveTool(match.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  // Live computed CSS filter from effects + Color tab
  const stageFilter = useMemo(() => {
    const parts: string[] = [];
    const brightness = 1 + props.exposure / 100;
    parts.push(`brightness(${brightness.toFixed(2)})`);
    parts.push(`contrast(${props.contrast}%)`);
    parts.push(`saturate(${props.saturation}%)`);

    if (fxDraft) {
      const blurFx = effects.find((f) => f.name === 'Motion Blur' && f.enabled);
      if (blurFx && blurFx.intensity > 0) {
        parts.push(`blur(${(blurFx.intensity / 45).toFixed(2)}px)`);
      }
      const glowFx = effects.find((f) => f.name === 'Deep Glow' && f.enabled);
      if (glowFx && glowFx.intensity > 0) {
        parts.push(`drop-shadow(0 0 ${(glowFx.intensity / 4).toFixed(1)}px rgba(255,255,255,0.45))`);
      }
    }
    return parts.join(' ');
  }, [props.exposure, props.contrast, props.saturation, effects, fxDraft]);

  const rgbActive = fxDraft && effects.some((f) => f.name.includes('RGB Split') && f.enabled);
  const videoTrackVisible = tracks.find((t) => t.kind === 'video')?.visible ?? true;
  const playheadPct = (playheadSec / TOTAL_DURATION_SEC) * 100;

  const scrubAtClientX = (clientX: number) => {
    if (!timelineRef.current) return;
    const rect = timelineRef.current.getBoundingClientRect();
    let ratio = (clientX - rect.left) / rect.width;
    ratio = Math.max(0, Math.min(1, ratio));
    if (beatSnap) {
      ratio = Math.round(ratio * 20) / 20;
    }
    setPlayheadSec(ratio * TOTAL_DURATION_SEC);
  };

  const handleGraphPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!draggingHandle || !graphSvgRef.current) return;
    const rect = graphSvgRef.current.getBoundingClientRect();
    const x = Math.max(12, Math.min(228, ((e.clientX - rect.left) / rect.width) * 240));
    const y = Math.max(8, Math.min(152, ((e.clientY - rect.top) / rect.height) * 160));
    if (draggingHandle === 'p1') setP1({ x, y });
    else setP2({ x, y });
  };

  const curvePath = useMemo(() => {
    if (curveMode === 'steps') {
      return 'M12 148 H66 V108 H120 V68 H174 V28 H228 V12';
    }
    if (curveMode === 'spring') {
      return overshoot
        ? 'M12 148 C 48 148, 62 4, 96 22 C 122 36, 138 10, 168 15 C 194 18, 210 12, 228 12'
        : 'M12 148 C 48 148, 72 28, 128 18 C 170 11, 200 12, 228 12';
    }
    const yPeak = overshoot ? Math.max(4, p2.y - 10) : p2.y;
    return `M12 148 C ${p1.x} ${p1.y}, ${p2.x} ${yPeak}, 228 12`;
  }, [curveMode, p1, p2, overshoot]);

  const applyEasingPreset = (preset: 'linear' | 'in' | 'out' | 'inout') => {
    setCurveMode('bezier');
    if (preset === 'linear') {
      setP1({ x: 84, y: 102 });
      setP2({ x: 156, y: 58 });
    } else if (preset === 'in') {
      setP1({ x: 118, y: 146 });
      setP2({ x: 176, y: 112 });
    } else if (preset === 'out') {
      setP1({ x: 64, y: 48 });
      setP2({ x: 122, y: 14 });
    } else {
      setP1({ x: 96, y: 132 });
      setP2({ x: 144, y: 28 });
    }
  };

  const addLayer = (kind: TimelineTrack['kind'], name: string) => {
    const newTrack: TimelineTrack = {
      id: `t-${Date.now()}`,
      name,
      kind,
      visible: true,
      locked: false,
      keyframes: [Math.round(playheadPct)],
      trimStart: 0,
      trimEnd: 100,
    };
    setTracks((prev) => [newTrack, ...prev]);
    setSelectedTrackId(newTrack.id);
    onToast(`Added ${name} to timeline.`);
  };

  const splitAtPlayhead = () => {
    setTracks((prev) =>
      prev.map((t) =>
        t.id === selectedTrackId
          ? { ...t, splitAt: [...(t.splitAt ?? []), Math.round(playheadPct)] }
          : t,
      ),
    );
    onToast(`Split clip at ${formatTimecode(playheadSec)}.`);
  };

  const trimSelected = (side: 'left' | 'right') => {
    setTracks((prev) =>
      prev.map((t) => {
        if (t.id !== selectedTrackId) return t;
        if (side === 'left') return { ...t, trimStart: Math.min(Math.round(playheadPct), t.trimEnd - 10) };
        return { ...t, trimEnd: Math.max(Math.round(playheadPct), t.trimStart + 10) };
      }),
    );
    onToast(`Trimmed ${side} edge to ${formatTimecode(playheadSec)}.`);
  };

  const activeVuL = isPlaying ? Math.floor(8 + Math.abs(Math.sin(vuTick / 120)) * 9) : 12;
  const activeVuR = isPlaying ? Math.floor(7 + Math.abs(Math.cos(vuTick / 145)) * 10) : 11;

  const trackIcon = (kind: TimelineTrack['kind']) => {
    if (kind === 'camera') return <Video className="w-3.5 h-3.5 text-on-surface-muted shrink-0" />;
    if (kind === 'text') return <Type className="w-3.5 h-3.5 text-on-surface-muted shrink-0" />;
    if (kind === 'group') return <Layers className="w-3.5 h-3.5 text-on-surface-muted shrink-0" />;
    if (kind === 'audio') return <AudioLines className="w-3.5 h-3.5 text-on-surface-muted shrink-0" />;
    return <Film className="w-3.5 h-3.5 text-on-surface-muted shrink-0" />;
  };

  const moveEffect = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= effects.length) return;
    const copy = [...effects];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    setEffects(copy);
  };

  return (
    <div className="h-screen w-full flex flex-col bg-canvas text-on-surface overflow-hidden">
      {/* Compact Top Bar (48px) */}
      <header className="h-12 shrink-0 bg-sidebar border-b border-border-hairline px-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            aria-label="Back to projects"
            className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          <button type="button" onClick={() => onNavigate('home')} className="cursor-pointer hidden sm:block">
            <BrandLockup compact />
          </button>

          <div className="h-5 w-px bg-border-hairline hidden sm:block" />

          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[13px] font-medium text-on-surface truncate">{project.title}</span>
            <span className="text-on-surface-subtle hidden md:inline">·</span>
            <span className="font-mono text-[11px] text-on-surface-muted tabular-nums whitespace-nowrap hidden md:inline">
              {project.height}p {project.fps} FPS
            </span>
            <button
              type="button"
              onClick={() => {
                setRenameDraft(project.title);
                setRenameOpen(true);
              }}
              aria-label="Edit project settings"
              className="w-6 h-6 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Center Perf / Full Mode Toggle */}
        <div
          className="hidden sm:flex items-center p-0.5 rounded bg-canvas border border-border-hairline gap-0.5"
          role="radiogroup"
          aria-label="Render mode"
        >
          {(['perf', 'full'] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="radio"
              aria-checked={renderMode === m}
              onClick={() => {
                setRenderMode(m);
                onToast(m === 'perf' ? 'Performance Mode enabled (60+ FPS priority).' : 'Full Quality shader preview enabled.');
              }}
              className={`px-3 py-1 rounded-xs text-[12px] font-medium cursor-pointer transition-colors ${
                renderMode === m ? 'bg-accent text-on-accent' : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              {m === 'perf' ? 'Perf' : 'Full'}
            </button>
          ))}
        </div>

        {/* Right Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-0.5">
            <button
              type="button"
              disabled={!canUndo}
              onClick={handleUndo}
              aria-label="Undo"
              className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-35 cursor-pointer"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={!canRedo}
              onClick={handleRedo}
              aria-label="Redo"
              className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-35 cursor-pointer"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-surface-card border border-border-hairline text-[11px] font-medium text-on-surface-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-success" />
            <span>Cloud Synced</span>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            {themeMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Editor settings"
            className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onNavigate('export')}
            className="h-7 px-3 rounded bg-accent text-on-accent text-[12px] font-medium hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            Export
          </button>
        </div>
      </header>

      {/* Main Studio Workspace */}
      <div className="flex-1 min-h-0 flex">
        {/* Left Tool Rail (56px) */}
        <aside
          aria-label="Editor tools"
          className="w-[56px] shrink-0 bg-sidebar border-r border-border-hairline flex flex-col items-center justify-between py-2 relative z-20"
        >
          <div className="flex flex-col items-center gap-1 w-full px-1.5">
            {TOOLS.map((tool) => {
              const Icon = tool.icon;
              const active = activeTool === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  title={`${tool.label} (${tool.key})`}
                  aria-label={`${tool.label} (${tool.key})`}
                  aria-pressed={active}
                  onClick={() => setActiveTool(tool.id)}
                  className={`relative w-10 h-9 rounded flex items-center justify-center transition-colors cursor-pointer ${
                    active
                      ? 'bg-surface-elevated border border-border-strong text-on-surface'
                      : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="absolute bottom-0.5 right-1 font-mono text-[9px] text-on-surface-subtle">
                    {tool.key}
                  </span>
                </button>
              );
            })}

            <div className="w-6 h-px bg-border-hairline my-1" />

            {LAYER_QUICK_TOOLS.map((lt) => {
              const Icon = lt.icon;
              return (
                <button
                  key={lt.label}
                  type="button"
                  title={`Add ${lt.label}`}
                  aria-label={`Add ${lt.label}`}
                  onClick={() => addLayer(lt.kind, lt.label)}
                  className="w-10 h-9 rounded text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Icon className="w-4 h-4" />
                </button>
              );
            })}
          </div>

          <div className="relative">
            <button
              type="button"
              onClick={() => setAddElementOpen((v) => !v)}
              className="w-11 py-1.5 rounded bg-surface-card border border-border-hairline hover:border-border-strong text-on-surface-muted hover:text-on-surface flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span className="text-[9px] leading-tight text-center font-medium">
                Add
                <br />
                Element
              </span>
            </button>

            {addElementOpen && (
              <div className="absolute left-12 bottom-0 w-48 rounded-lg bg-surface-card border border-border-strong p-1.5 flex flex-col gap-0.5 z-40">
                {[
                  { kind: 'text' as const, label: 'Kinetic Title Layer' },
                  { kind: 'group' as const, label: 'Vector Shape & Mask' },
                  { kind: 'camera' as const, label: '3D Camera Rig' },
                  { kind: 'audio' as const, label: 'Stereo Audio Stem' },
                ].map((el) => (
                  <button
                    key={el.label}
                    type="button"
                    onClick={() => {
                      addLayer(el.kind, el.label);
                      setAddElementOpen(false);
                    }}
                    className="w-full px-3 py-2 rounded text-left text-[12px] text-on-surface hover:bg-surface-elevated cursor-pointer"
                  >
                    {el.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Center Stage + Bottom Docked Timeline */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Center Stage Preview */}
          <div className="flex-1 min-h-0 checkerboard-viewport relative flex flex-col items-center justify-center p-4 overflow-hidden">
            {/* Compact Top Floating Strip */}
            <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 z-10">
              <button
                type="button"
                onClick={() => setZoom((z) => (z === 100 ? 125 : z === 125 ? 75 : 100))}
                className="h-7 px-2.5 rounded bg-sidebar border border-border-hairline font-mono text-[11px] text-on-surface tabular-nums hover:border-border-strong cursor-pointer"
              >
                {zoom}%
              </button>
              <button
                type="button"
                onClick={() => setActiveCam((c) => (c === 'Active Cam' ? 'Ortho Front' : 'Active Cam'))}
                className="h-7 px-2.5 rounded bg-sidebar border border-border-hairline text-[11px] font-medium text-on-surface-muted hover:text-on-surface hover:border-border-strong inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Video className="w-3.5 h-3.5" />
                <span>{activeCam}</span>
              </button>
              <button
                type="button"
                onClick={() => setFxDraft((v) => !v)}
                className={`h-7 px-2.5 rounded bg-sidebar border font-mono text-[11px] hover:border-border-strong cursor-pointer whitespace-nowrap ${
                  fxDraft ? 'border-border-strong text-on-surface' : 'border-border-hairline text-on-surface-subtle'
                }`}
              >
                FX Draft · {fxDraft ? 'ON' : 'OFF'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(100);
                  commitProps({ ...props, x: 0, y: 0, scale: 100, rotation: 0 });
                }}
                className="h-7 px-2.5 rounded bg-sidebar border border-border-hairline text-[11px] font-medium text-on-surface-muted hover:text-on-surface hover:border-border-strong cursor-pointer"
              >
                Fit
              </button>
            </div>

            {/* Centered 16:9 Composition Canvas with Bounding Box */}
            <div
              onPointerDown={(e) => {
                if (activeTool !== 'select' && activeTool !== 'hand') return;
                e.currentTarget.setPointerCapture(e.pointerId);
                dragStartRef.current = { mx: e.clientX, my: e.clientY, ox: props.x, oy: props.y };
              }}
              onPointerMove={(e) => {
                if (!dragStartRef.current) return;
                const dx = Math.round(e.clientX - dragStartRef.current.mx);
                const dy = Math.round(e.clientY - dragStartRef.current.my);
                setProps((prev) => ({
                  ...prev,
                  x: dragStartRef.current!.ox + dx,
                  y: dragStartRef.current!.oy + dy,
                }));
              }}
              onPointerUp={() => {
                if (dragStartRef.current) {
                  dragStartRef.current = null;
                  commitProps(props);
                }
              }}
              style={{
                transform: `translate(${props.x}px, ${props.y}px) scale(${(zoom / 100) * (props.scale / 100)}) rotate(${props.rotation}deg)`,
                borderColor: props.borderColor,
                borderWidth: `${props.borderWidth}px`,
                borderRadius: `${props.borderRadius}px`,
                mixBlendMode: props.blendMode,
                opacity: videoTrackVisible ? props.opacity / 100 : 0.15,
              }}
              className="relative w-full max-w-[540px] aspect-video bg-canvas border mt-4 select-none cursor-grab active:cursor-grabbing"
            >
              <div className="w-full h-full overflow-hidden relative" style={{ filter: stageFilter, borderRadius: `${Math.max(0, props.borderRadius - 1)}px` }}>
                <ProjectThumbnail project={project} className="w-full h-full" />
                {rgbActive && (
                  <>
                    <div
                      className="absolute inset-0 pointer-events-none opacity-25 mix-blend-screen"
                      style={{ transform: 'translateX(-4px)', filter: 'hue-rotate(180deg)' }}
                    >
                      <ProjectThumbnail project={project} className="w-full h-full" />
                    </div>
                    <div
                      className="absolute inset-0 pointer-events-none opacity-20 mix-blend-screen"
                      style={{ transform: 'translateX(4px)' }}
                    >
                      <ProjectThumbnail project={project} className="w-full h-full" />
                    </div>
                  </>
                )}
              </div>

              {/* Dashed Center Crosshair Snap Guide */}
              <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-white/50 pointer-events-none" />
              <div className="absolute inset-y-0 left-1/2 border-l border-dashed border-white/50 pointer-events-none" />

              {/* Top Rotation Handle */}
              <div className="absolute -top-6 left-1/2 -translate-x-1/2 flex flex-col items-center pointer-events-none">
                <RotateCw className="w-3 h-3 text-on-surface" />
                <span className="w-px h-2 bg-on-surface" />
              </div>

              {/* 8 Bounding Box Handles */}
              <span className="absolute -top-1 -left-1 w-2 h-2 bg-on-surface" />
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-on-surface" />
              <span className="absolute -top-1 -right-1 w-2 h-2 bg-on-surface" />
              <span className="absolute top-1/2 -translate-y-1/2 -left-1 w-2 h-2 bg-on-surface" />
              <span className="absolute top-1/2 -translate-y-1/2 -right-1 w-2 h-2 bg-on-surface" />
              <span className="absolute -bottom-1 -left-1 w-2 h-2 bg-on-surface" />
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-on-surface" />
              <span className="absolute -bottom-1 -right-1 w-2 h-2 bg-on-surface" />
            </div>
          </div>

          {/* Bottom Docked Multi-Layer Timeline */}
          <section
            aria-label="Multi-layer timeline"
            className="h-[246px] shrink-0 bg-sidebar border-t border-border-hairline flex flex-col"
          >
            {/* Transport Bar */}
            <div className="h-10 shrink-0 px-3 border-b border-border-hairline flex items-center justify-between gap-3">
              {/* 18-Segment Stereo Audio VU Meter */}
              <div className="hidden sm:flex flex-col gap-1" aria-label="Stereo audio VU meter">
                {[
                  { ch: 'L', level: activeVuL },
                  { ch: 'R', level: activeVuR },
                ].map((row) => (
                  <div key={row.ch} className="flex items-center gap-1.5">
                    <span className="font-mono text-[10px] text-on-surface-subtle w-2">{row.ch}</span>
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 18 }).map((_, i) => (
                        <span
                          key={i}
                          className={`w-1 h-2 transition-colors ${
                            i < row.level ? 'bg-on-surface' : 'bg-border-strong'
                          }`}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Center Transport Controls */}
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    aria-label="Previous frame"
                    onClick={() => setPlayheadSec((s) => Math.max(0, s - 1 / 60))}
                    className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    onClick={() => setIsPlaying((v) => !v)}
                    className="w-7 h-7 rounded flex items-center justify-center text-on-surface hover:bg-surface-elevated cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Next frame"
                    onClick={() => setPlayheadSec((s) => Math.min(TOTAL_DURATION_SEC, s + 1 / 60))}
                    className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
                <span className="font-mono text-[13px] text-on-surface tabular-nums whitespace-nowrap">
                  {formatTimecode(playheadSec)}{' '}
                  <span className="text-on-surface-subtle">/ 00:10:00</span>
                </span>
              </div>

              {/* Right Beat Snap & Trim/Split */}
              <div className="flex items-center gap-3">
                <div className="hidden md:flex items-center gap-2">
                  <span className="text-[11px] font-medium text-on-surface-muted whitespace-nowrap">Beat Snap</span>
                  <ToggleSwitch checked={beatSnap} onChange={setBeatSnap} label="Beat Snap" size="sm" />
                </div>

                <div className="hidden md:block h-4 w-px bg-border-hairline" />

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    title="Trim Left"
                    aria-label="Trim Left"
                    onClick={() => trimSelected('left')}
                    className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
                  >
                    <ChevronFirst className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    title="Split at playhead"
                    aria-label="Split at playhead"
                    onClick={splitAtPlayhead}
                    className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Trim Right"
                    aria-label="Trim Right"
                    onClick={() => trimSelected('right')}
                    className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
                  >
                    <ChevronLast className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Timeline Tracks Grid */}
            <div className="flex-1 min-h-0 flex overflow-y-auto framern-scroll">
              {/* Left Track Headers (220px) */}
              <div className="w-[200px] lg:w-[220px] shrink-0 border-r border-border-hairline flex flex-col bg-sidebar">
                <div className="h-6 border-b border-border-hairline shrink-0" />
                {tracks.map((track) => {
                  const selected = selectedTrackId === track.id;
                  return (
                    <div
                      key={track.id}
                      onClick={() => setSelectedTrackId(track.id)}
                      className={`h-9 shrink-0 px-2.5 border-b border-border-hairline flex items-center gap-2 cursor-pointer transition-colors ${
                        selected ? 'bg-surface-elevated' : 'hover:bg-surface-card'
                      }`}
                    >
                      <button
                        type="button"
                        aria-label={`Toggle ${track.name} visibility`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setTracks((prev) =>
                            prev.map((t) => (t.id === track.id ? { ...t, visible: !t.visible } : t)),
                          );
                        }}
                        className={`cursor-pointer ${track.visible ? 'text-on-surface-muted hover:text-on-surface' : 'text-on-surface-subtle/50'}`}
                      >
                        {track.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        aria-label={`Toggle ${track.name} lock`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setTracks((prev) =>
                            prev.map((t) => (t.id === track.id ? { ...t, locked: !t.locked } : t)),
                          );
                        }}
                        className={`cursor-pointer ${track.locked ? 'text-on-surface' : 'text-on-surface-subtle hover:text-on-surface'}`}
                      >
                        {track.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                      {trackIcon(track.kind)}
                      <span className="text-[12px] font-medium text-on-surface truncate">{track.name}</span>
                    </div>
                  );
                })}
              </div>

              {/* Right Timeline Lanes */}
              <div
                ref={timelineRef}
                onPointerDown={(e) => {
                  scrubbingRef.current = true;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  scrubAtClientX(e.clientX);
                }}
                onPointerMove={(e) => {
                  if (scrubbingRef.current) scrubAtClientX(e.clientX);
                }}
                onPointerUp={() => {
                  scrubbingRef.current = false;
                }}
                className="flex-1 min-w-0 relative flex flex-col bg-canvas select-none cursor-ew-resize"
              >
                {/* Ruler */}
                <div className="h-6 shrink-0 border-b border-border-hairline px-3 flex items-center justify-between font-mono text-[10px] text-on-surface-subtle tabular-nums">
                  {['00:00', '00:01', '00:02', '00:03', '00:04', '00:05', '00:06', '00:07', '00:08', '00:09'].map(
                    (t) => (
                      <span key={t}>{t}</span>
                    ),
                  )}
                </div>

                {/* Vertical Playhead Line */}
                <div
                  className="absolute top-1 bottom-0 w-px bg-on-surface z-20 pointer-events-none"
                  style={{ left: `${playheadPct}%` }}
                >
                  <span className="absolute -top-0.5 -left-1.5 w-3 h-3 bg-on-surface rounded-xs block" />
                </div>

                {/* Lanes */}
                {tracks.map((track) => (
                  <div
                    key={track.id}
                    className={`h-9 shrink-0 border-b border-border-hairline relative flex items-center ${
                      selectedTrackId === track.id ? 'bg-surface-card/40' : ''
                    }`}
                  >
                    {track.kind === 'video' ? (
                      <div
                        className="absolute h-7 rounded-xs border border-border-strong bg-surface-card overflow-hidden grid grid-cols-10 gap-px"
                        style={{ left: `${track.trimStart}%`, right: `${100 - track.trimEnd}%` }}
                      >
                        {Array.from({ length: 10 }).map((_, idx) => (
                          <img
                            key={idx}
                            src={idx % 2 === 0 ? STUDIO_ASSETS.thumbChromaticReel : STUDIO_ASSETS.thumbKineticOpener}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ))}
                      </div>
                    ) : track.kind === 'audio' ? (
                      <div
                        className="absolute h-7 rounded-xs border border-border-hairline bg-surface-card overflow-hidden flex items-center px-1.5 gap-[2px]"
                        style={{ left: `${track.trimStart}%`, right: `${100 - track.trimEnd}%` }}
                      >
                        {Array.from({ length: 92 }).map((_, i) => (
                          <span
                            key={i}
                            className="flex-1 bg-on-surface/55 rounded-full"
                            style={{ height: `${20 + Math.abs(Math.sin(i * 0.42) * Math.cos(i * 0.13)) * 75}%` }}
                          />
                        ))}
                      </div>
                    ) : (
                      <div
                        className="absolute h-1 rounded-full bg-border-strong/50"
                        style={{ left: `${track.trimStart}%`, right: `${100 - track.trimEnd}%` }}
                      />
                    )}

                    {/* Split markers */}
                    {track.splitAt?.map((sp, i) => (
                      <span
                        key={i}
                        className="absolute top-1 bottom-1 w-0.5 bg-warning z-10 pointer-events-none"
                        style={{ left: `${sp}%` }}
                      />
                    ))}

                    {/* Keyframe diamonds */}
                    {track.keyframes.map((kf, i) => (
                      <span
                        key={i}
                        style={{ left: `calc(${kf}% - 4px)` }}
                        className={`absolute w-2 h-2 rotate-45 z-10 pointer-events-none ${
                          i === 0 ? 'bg-on-surface' : 'bg-on-surface-muted'
                        }`}
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Right Full-Height Inspector (300px) */}
        <aside
          aria-label="Layer Inspector"
          className="w-[280px] lg:w-[300px] shrink-0 bg-sidebar border-l border-border-hairline hidden md:flex flex-col justify-between overflow-y-auto framern-scroll"
        >
          <div className="flex flex-col">
            {/* Top Inspector Tabs */}
            <div
              className="h-10 shrink-0 border-b border-border-hairline px-2 grid grid-cols-5 items-center"
              role="tablist"
              aria-label="Inspector properties"
            >
              {(['transform', 'color', 'border', 'blend', 'effects'] as InspectorTab[]).map((tab) => {
                const active = inspectorTab === tab;
                return (
                  <button
                    key={tab}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setInspectorTab(tab)}
                    className={`h-full text-[11px] font-medium capitalize transition-colors cursor-pointer ${
                      active
                        ? 'text-on-surface border-b-2 border-on-surface'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    {tab}
                  </button>
                );
              })}
            </div>

            {/* Active Inspector Body */}
            <div className="p-3.5 flex flex-col gap-3 border-b border-border-hairline">
              {inspectorTab === 'effects' && (
                <>
                  <div className="flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold text-on-surface">Effects Stack</h2>
                    <button
                      type="button"
                      onClick={() => setEffectPickerOpen((v) => !v)}
                      className="h-7 px-2.5 rounded bg-surface-card border border-border-strong text-[11px] font-medium text-on-surface hover:bg-surface-elevated cursor-pointer"
                    >
                      + Add Effect
                    </button>
                  </div>

                  {effectPickerOpen && (
                    <div className="rounded-md bg-surface-card border border-border-strong p-1.5 flex flex-col gap-0.5 max-h-40 overflow-y-auto framern-scroll">
                      {EFFECT_CATALOG.map((cat) => (
                        <button
                          key={cat.name}
                          type="button"
                          onClick={() => {
                            setEffects((prev) => [
                              ...prev,
                              { id: `fx-${Date.now()}`, ...cat, enabled: true },
                            ]);
                            setEffectPickerOpen(false);
                          }}
                          className="w-full px-2.5 py-1.5 rounded text-left flex items-center justify-between text-[12px] text-on-surface hover:bg-surface-elevated cursor-pointer"
                        >
                          <span>{cat.name}</span>
                          <span className="font-mono text-[10px] text-on-surface-subtle">{cat.category}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-col gap-1.5">
                    {effects.map((fx, idx) => {
                      const expanded = expandedEffectId === fx.id;
                      return (
                        <div
                          key={fx.id}
                          className="rounded bg-surface-card border border-border-hairline overflow-hidden"
                        >
                          <div className="h-9 px-2 flex items-center justify-between gap-1.5">
                            <div
                              onClick={() => setExpandedEffectId(expanded ? null : fx.id)}
                              className="flex items-center gap-1.5 min-w-0 flex-1 cursor-pointer"
                            >
                              <GripVertical className="w-3.5 h-3.5 text-on-surface-subtle shrink-0" />
                              <button
                                type="button"
                                aria-label={`Toggle ${fx.name} visibility`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEffects((prev) =>
                                    prev.map((item) =>
                                      item.id === fx.id ? { ...item, enabled: !item.enabled } : item,
                                    ),
                                  );
                                }}
                                className={`cursor-pointer ${fx.enabled ? 'text-on-surface-muted hover:text-on-surface' : 'text-on-surface-subtle/40'}`}
                              >
                                {fx.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                              </button>
                              <span className={`text-[12px] font-medium truncate ${fx.enabled ? 'text-on-surface' : 'text-on-surface-subtle'}`}>
                                {fx.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                aria-label="Move effect up"
                                onClick={() => moveEffect(idx, -1)}
                                className="w-5 h-5 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface cursor-pointer"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label="Move effect down"
                                onClick={() => moveEffect(idx, 1)}
                                className="w-5 h-5 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface cursor-pointer"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Remove ${fx.name}`}
                                onClick={() => setEffects((prev) => prev.filter((item) => item.id !== fx.id))}
                                className="w-5 h-5 rounded flex items-center justify-center text-on-surface-subtle hover:text-error cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                          {expanded && (
                            <div className="px-3 pb-2.5 pt-1 border-t border-border-hairline/70 flex flex-col gap-1">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-on-surface-subtle">Intensity</span>
                                <span className="font-mono tabular-nums text-on-surface">{fx.intensity}%</span>
                              </div>
                              <input
                                type="range"
                                min={0}
                                max={100}
                                value={fx.intensity}
                                onChange={(e) =>
                                  setEffects((prev) =>
                                    prev.map((item) =>
                                      item.id === fx.id ? { ...item, intensity: Number(e.target.value) } : item,
                                    ),
                                  )
                                }
                                className="framern-range w-full"
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => setEffectPickerOpen(true)}
                    className="h-8 w-full rounded bg-surface-card border border-border-hairline hover:border-border-strong text-[12px] font-medium text-on-surface-muted hover:text-on-surface flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Effect</span>
                  </button>
                </>
              )}

              {inspectorTab === 'transform' && (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold text-on-surface">Transform</h2>
                    <button
                      type="button"
                      onClick={() => commitProps({ ...props, x: 0, y: 0, scale: 100, rotation: 0, opacity: 100 })}
                      className="font-mono text-[11px] text-on-surface-muted hover:text-on-surface cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                  {[
                    { label: 'Position X', key: 'x' as const, min: -200, max: 200, unit: 'px' },
                    { label: 'Position Y', key: 'y' as const, min: -160, max: 160, unit: 'px' },
                    { label: 'Scale', key: 'scale' as const, min: 40, max: 180, unit: '%' },
                    { label: 'Rotation', key: 'rotation' as const, min: -180, max: 180, unit: '°' },
                    { label: 'Opacity', key: 'opacity' as const, min: 0, max: 100, unit: '%' },
                  ].map((item) => (
                    <div key={item.key} className="flex flex-col gap-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-on-surface-muted">{item.label}</span>
                        <span className="font-mono tabular-nums text-on-surface">
                          {props[item.key]}
                          {item.unit}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        value={props[item.key]}
                        onChange={(e) => updateProp(item.key, Number(e.target.value))}
                        className="framern-range w-full"
                      />
                    </div>
                  ))}
                </div>
              )}

              {inspectorTab === 'color' && (
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[14px] font-semibold text-on-surface">Color Grading</h2>
                    <button
                      type="button"
                      onClick={() => commitProps({ ...props, exposure: 0, contrast: 100, saturation: 100 })}
                      className="font-mono text-[11px] text-on-surface-muted hover:text-on-surface cursor-pointer"
                    >
                      Reset
                    </button>
                  </div>
                  {[
                    { label: 'Exposure', key: 'exposure' as const, min: -50, max: 50, unit: '' },
                    { label: 'Contrast', key: 'contrast' as const, min: 50, max: 200, unit: '%' },
                    { label: 'Saturation', key: 'saturation' as const, min: 0, max: 200, unit: '%' },
                  ].map((item) => (
                    <div key={item.key} className="flex flex-col gap-1">
                      <div className="flex justify-between text-[11px]">
                        <span className="text-on-surface-muted">{item.label}</span>
                        <span className="font-mono tabular-nums text-on-surface">
                          {props[item.key]}
                          {item.unit}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={item.min}
                        max={item.max}
                        value={props[item.key]}
                        onChange={(e) => updateProp(item.key, Number(e.target.value))}
                        className="framern-range w-full"
                      />
                    </div>
                  ))}
                </div>
              )}

              {inspectorTab === 'border' && (
                <div className="flex flex-col gap-3">
                  <h2 className="text-[14px] font-semibold text-on-surface">Stroke &amp; Radius</h2>
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-on-surface-muted">Border Width</span>
                      <span className="font-mono tabular-nums">{props.borderWidth}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={8}
                      value={props.borderWidth}
                      onChange={(e) => updateProp('borderWidth', Number(e.target.value))}
                      className="framern-range w-full"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex justify-between text-[11px]">
                      <span className="text-on-surface-muted">Corner Radius</span>
                      <span className="font-mono tabular-nums">{props.borderRadius}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={32}
                      value={props.borderRadius}
                      onChange={(e) => updateProp('borderRadius', Number(e.target.value))}
                      className="framern-range w-full"
                    />
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    {['#FFFFFF', '#A1A1AA', '#2E2E36', '#050505'].map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Set border color ${c}`}
                        onClick={() => updateProp('borderColor', c)}
                        className={`w-6 h-6 rounded border cursor-pointer ${
                          props.borderColor === c ? 'ring-2 ring-accent ring-offset-2 ring-offset-sidebar' : 'border-border-strong'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              )}

              {inspectorTab === 'blend' && (
                <div className="flex flex-col gap-2.5">
                  <h2 className="text-[14px] font-semibold text-on-surface">Blending Mode</h2>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['normal', 'screen', 'overlay', 'multiply', 'difference'] as BlendMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => updateProp('blendMode', mode)}
                        className={`h-8 rounded text-[12px] font-medium capitalize transition-colors cursor-pointer ${
                          props.blendMode === mode
                            ? 'bg-accent text-on-accent'
                            : 'bg-surface-card border border-border-hairline text-on-surface-muted hover:text-on-surface'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Lower Section: Interactive Graph Editor */}
          <div className="p-3.5 flex flex-col gap-3">
            <h2 className="text-[14px] font-semibold text-on-surface">Graph Editor</h2>

            <div
              className="grid grid-cols-3 p-0.5 rounded bg-canvas border border-border-hairline gap-0.5"
              role="tablist"
              aria-label="Curve mode"
            >
              {(['bezier', 'spring', 'steps'] as CurveMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={curveMode === mode}
                  onClick={() => setCurveMode(mode)}
                  className={`py-1 rounded-xs text-[11px] font-medium capitalize cursor-pointer transition-colors ${
                    curveMode === mode ? 'bg-accent text-on-accent' : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>

            <div className="w-full h-[170px] rounded bg-canvas border border-border-hairline p-2">
              <svg
                ref={graphSvgRef}
                viewBox="0 0 240 160"
                className="w-full h-full touch-none"
                aria-label="Interactive cubic bezier easing curve"
                onPointerMove={handleGraphPointerMove}
                onPointerUp={() => setDraggingHandle(null)}
                onPointerLeave={() => setDraggingHandle(null)}
              >
                <path
                  d="M0 40H240M0 80H240M0 120H240M60 0V160M120 0V160M180 0V160"
                  stroke="var(--border-hairline)"
                  strokeWidth="1"
                />
                {curveMode === 'bezier' && (
                  <>
                    <line x1="12" y1="148" x2={p1.x} y2={p1.y} stroke="var(--on-surface-subtle)" strokeWidth="1.25" />
                    <line x1="228" y1="12" x2={p2.x} y2={p2.y} stroke="var(--on-surface-subtle)" strokeWidth="1.25" />
                  </>
                )}
                <path
                  d={curvePath}
                  fill="none"
                  stroke="var(--on-surface)"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
                {curveMode === 'bezier' && (
                  <>
                    <circle
                      cx={p1.x}
                      cy={p1.y}
                      r="6"
                      fill="var(--on-surface-muted)"
                      className="cursor-grab active:cursor-grabbing"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDraggingHandle('p1');
                      }}
                    />
                    <circle
                      cx={p2.x}
                      cy={p2.y}
                      r="6"
                      fill="var(--on-surface-muted)"
                      className="cursor-grab active:cursor-grabbing"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDraggingHandle('p2');
                      }}
                    />
                  </>
                )}
                <circle cx="12" cy="148" r="4" fill="var(--on-surface)" />
                <circle cx="228" cy="12" r="4" fill="var(--on-surface)" />
              </svg>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {([
                { id: 'linear', label: 'Linear easing', d: 'M4 14L24 4' },
                { id: 'in', label: 'Ease In', d: 'M4 14C14 14 20 10 24 4' },
                { id: 'out', label: 'Ease Out', d: 'M4 14C8 8 14 4 24 4' },
                { id: 'inout', label: 'Ease In-Out', d: 'M4 14C12 14 16 4 24 4' },
              ] as const).map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  aria-label={preset.label}
                  onClick={() => applyEasingPreset(preset.id)}
                  className="h-8 rounded bg-surface-card border border-border-hairline hover:border-border-strong flex items-center justify-center cursor-pointer transition-colors"
                >
                  <svg viewBox="0 0 28 18" className="w-5 h-3.5" aria-hidden="true">
                    <path d={preset.d} stroke="var(--on-surface)" strokeWidth="1.5" fill="none" strokeLinecap="round" />
                  </svg>
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between pt-0.5">
              <span className="text-[12px] font-medium text-on-surface-muted">Overshoot</span>
              <ToggleSwitch checked={overshoot} onChange={setOvershoot} label="Overshoot" size="sm" />
            </div>
          </div>
        </aside>
      </div>

      {/* Rename Project Modal */}
      <ModalShell
        open={renameOpen}
        title="Rename Composition"
        onClose={() => setRenameOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setRenameOpen(false)}
              className="h-8 px-3 rounded bg-surface-elevated border border-border-strong text-[12px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (renameDraft.trim()) onRenameProject(project.id, renameDraft.trim());
                setRenameOpen(false);
              }}
              className="h-8 px-4 rounded bg-accent text-on-accent text-[12px] font-medium cursor-pointer"
            >
              Save
            </button>
          </>
        }
      >
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] text-on-surface-muted">Project Title</span>
          <input
            type="text"
            autoFocus
            value={renameDraft}
            onChange={(e) => setRenameDraft(e.target.value)}
            className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-accent text-[13px] text-on-surface focus:outline-none"
          />
        </label>
      </ModalShell>
    </div>
  );
}
