import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, ChevronDown, X } from 'lucide-react';
import type { Project } from '../../types/project';
import { ModalShell } from '../OverlayKit';
import { StudioDropdown } from '../ui/StudioOverlays';

const ASPECT_PRESETS = [
  { id: '16:9', w: 1920, h: 1080 },
  { id: '9:16', w: 1080, h: 1920 },
  { id: '4:5', w: 1080, h: 1350 },
  { id: '1:1', w: 1080, h: 1080 },
  { id: '4:3', w: 1440, h: 1080 },
  { id: 'Custom', w: 1920, h: 1080 },
] as const;

const BG_OPTIONS = [
  { label: 'Black', value: '#050505' },
  { label: 'Charcoal', value: '#111114' },
  { label: 'White', value: '#FFFFFF' },
  { label: 'Transparent', value: 'transparent' },
];

function detectAspect(w: number, h: number): (typeof ASPECT_PRESETS)[number]['id'] {
  const ratio = w / Math.max(1, h);
  for (const p of ASPECT_PRESETS) {
    if (p.id === 'Custom') continue;
    if (Math.abs(ratio - p.w / p.h) < 0.02) return p.id;
  }
  return 'Custom';
}

function detectResolution(w: number, h: number): string {
  const maxSide = Math.max(w, h);
  if (maxSide >= 3000) return '2160p (4K UHD)';
  if (maxSide <= 1300) return '720p (HD)';
  return '1080p (FHD)';
}

interface ProjectSettingsModalProps {
  open: boolean;
  project: Project;
  onClose: () => void;
  onApply: (patch: {
    title: string;
    aspect: string;
    width: number;
    height: number;
    fps: number;
    durationSec: number;
    background: string;
    colorDepth: '8-bit' | '16-bit Linear';
  }) => void;
}

export function ProjectSettingsModal({
  open,
  project,
  onClose,
  onApply,
}: ProjectSettingsModalProps) {
  const [name, setName] = useState(project.title);
  const [width, setWidth] = useState(project.scene.width);
  const [height, setHeight] = useState(project.scene.height);
  const [aspect, setAspect] = useState<(typeof ASPECT_PRESETS)[number]['id']>(
    detectAspect(project.scene.width, project.scene.height),
  );
  const [resolution, setResolution] = useState(
    detectResolution(project.scene.width, project.scene.height),
  );
  const [fps, setFps] = useState(project.scene.fps);
  const [durationSec, setDurationSec] = useState(project.scene.durationSec);
  const [bgOpen, setBgOpen] = useState(false);
  const [bg, setBg] = useState(
    BG_OPTIONS.find((o) => o.value.toLowerCase() === project.scene.background.toLowerCase()) ??
      BG_OPTIONS[0],
  );
  const [colorDepth, setColorDepth] = useState<'8-bit' | '16-bit Linear'>(
    project.scene.colorDepth,
  );

  // Sync draft whenever modal opens or project switches
  useEffect(() => {
    if (!open) return;
    setName(project.title);
    setWidth(project.scene.width);
    setHeight(project.scene.height);
    setAspect(detectAspect(project.scene.width, project.scene.height));
    setResolution(detectResolution(project.scene.width, project.scene.height));
    setFps(project.scene.fps);
    setDurationSec(project.scene.durationSec);
    setBg(
      BG_OPTIONS.find((o) => o.value.toLowerCase() === project.scene.background.toLowerCase()) ??
        BG_OPTIONS[0],
    );
    setColorDepth(project.scene.colorDepth);
    setBgOpen(false);
  }, [open, project]);

  const applyAspect = (id: (typeof ASPECT_PRESETS)[number]['id']) => {
    setAspect(id);
    const preset = ASPECT_PRESETS.find((item) => item.id === id);
    if (preset && id !== 'Custom') {
      setWidth(preset.w);
      setHeight(preset.h);
      setResolution(detectResolution(preset.w, preset.h));
    }
  };

  const ratioStyle = {
    aspectRatio: `${Math.max(0.45, Math.min(2.3, width / Math.max(1, height)))}`,
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const safeW = Math.max(100, Math.min(7680, Math.round(width) || 1920));
    const safeH = Math.max(100, Math.min(7680, Math.round(height) || 1080));
    const safeDur = Math.max(2, Math.min(120, Number(durationSec) || 10));
    onApply({
      title: name.trim() || project.title,
      aspect,
      width: safeW,
      height: safeH,
      fps,
      durationSec: safeDur,
      background: bg.value,
      colorDepth,
    });
    onClose();
  };

  return (
    <ModalShell
      open={open}
      title="Project Settings"
      onClose={onClose}
      maxWidth="max-w-[780px]"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded-md border border-border-strong bg-surface-card text-[12px] font-medium text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="editor-project-settings-form"
            className="h-9 px-5 rounded-md bg-accent text-accent-ink text-[12px] font-semibold hover:opacity-90 cursor-pointer"
          >
            Save Project Settings
          </button>
        </>
      }
    >
      <form
        id="editor-project-settings-form"
        onSubmit={handleSave}
        className="grid grid-cols-1 md:grid-cols-[0.95fr_1.15fr] gap-5 items-start"
      >
        {/* Left: Live Wireframe Preview */}
        <div className="rounded-lg bg-canvas border border-border-hairline p-6 flex items-center justify-center relative overflow-hidden h-[240px] md:h-full md:min-h-[300px]">
          <div
            className="absolute inset-x-0 top-1/2 border-t border-border-hairline pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute inset-y-0 left-1/2 border-l border-border-hairline pointer-events-none"
            aria-hidden="true"
          />
          <div
            style={ratioStyle}
            className={`relative max-w-full max-h-[210px] h-full min-h-[120px] min-w-[120px] rounded border border-dashed border-border-strong flex items-center justify-center transition-all duration-200 ${
              bg.value === 'transparent' ? 'checkerboard-sm' : ''
            }`}
          >
            {bg.value !== 'transparent' && (
              <div
                className="absolute inset-0 rounded opacity-45 pointer-events-none"
                style={{ backgroundColor: bg.value }}
              />
            )}
            <div className="relative z-10 flex flex-col items-center gap-1 text-center px-3">
              <span className="text-[15px] font-semibold text-on-surface tabular-nums font-mono">
                {width} × {height} px
              </span>
              <span className="text-[11px] text-on-surface-muted tabular-nums font-mono">
                {fps} FPS · {durationSec}s · {colorDepth}
              </span>
              <span className="text-[11px] text-on-surface-subtle">
                {bg.label} Background
              </span>
            </div>
          </div>
        </div>

        {/* Right: Project Configuration Controls (mirrors New Project) */}
        <div className="flex flex-col gap-3.5">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-on-surface">Project Name</span>
            <div className="relative flex items-center">
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-9 rounded bg-surface-elevated border border-border-hairline px-3 pr-9 text-[13px] text-on-surface focus:border-accent focus:outline-none select-text"
              />
              {name && (
                <button
                  type="button"
                  aria-label="Clear project name"
                  onClick={() => setName('')}
                  className="absolute right-2.5 text-on-surface-subtle hover:text-on-surface cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </label>

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-on-surface">Aspect Ratio</span>
            <div className="grid grid-cols-6 gap-1.5">
              {ASPECT_PRESETS.map((p) => {
                const active = aspect === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyAspect(p.id)}
                    className={`py-1.5 rounded text-[11px] font-mono tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'bg-accent text-accent-ink font-semibold'
                        : 'bg-surface-elevated border border-border-hairline text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    {p.id}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <input
              type="number"
              aria-label="Canvas width"
              value={width}
              min={100}
              max={7680}
              onChange={(e) => {
                setWidth(Number(e.target.value) || 1920);
                setAspect('Custom');
              }}
              className="w-full h-9 rounded bg-surface-elevated border border-border-hairline px-3 font-mono text-[12px] text-on-surface tabular-nums focus:border-accent focus:outline-none select-text"
            />
            <button
              type="button"
              aria-label="Swap width and height"
              onClick={() => {
                const prevW = width;
                setWidth(height);
                setHeight(prevW);
                setAspect(detectAspect(height, prevW));
              }}
              className="w-8 h-8 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>
            <input
              type="number"
              aria-label="Canvas height"
              value={height}
              min={100}
              max={7680}
              onChange={(e) => {
                setHeight(Number(e.target.value) || 1080);
                setAspect('Custom');
              }}
              className="w-full h-9 rounded bg-surface-elevated border border-border-hairline px-3 font-mono text-[12px] text-on-surface tabular-nums focus:border-accent focus:outline-none select-text"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-on-surface">Resolution</span>
              <StudioDropdown
                value={resolution}
                ariaLabel="Resolution"
                size="sm"
                options={['1080p (FHD)', '2160p (4K UHD)', '720p (HD)']}
                onChange={(v) => {
                  setResolution(v);
                  if (v.startsWith('2160p')) {
                    setWidth(aspect === '9:16' ? 2160 : 3840);
                    setHeight(aspect === '9:16' ? 3840 : 2160);
                  } else if (v.startsWith('720p')) {
                    setWidth(aspect === '9:16' ? 720 : 1280);
                    setHeight(aspect === '9:16' ? 1280 : 720);
                  } else {
                    setWidth(aspect === '9:16' ? 1080 : 1920);
                    setHeight(aspect === '9:16' ? 1920 : 1080);
                  }
                }}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-on-surface">Frame Rate</span>
              <StudioDropdown
                value={String(fps)}
                ariaLabel="Frame Rate"
                size="sm"
                options={[
                  { value: '60', label: '60 fps', mono: true },
                  { value: '120', label: '120 fps', mono: true },
                  { value: '30', label: '30 fps', mono: true },
                  { value: '24', label: '24 fps', mono: true },
                ]}
                onChange={(v) => setFps(Number(v))}
              />
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-on-surface">Duration (s)</span>
              <input
                type="number"
                min={2}
                max={120}
                step={0.5}
                value={durationSec}
                onChange={(e) => setDurationSec(Number(e.target.value) || 2)}
                className="w-full h-8 rounded bg-surface-elevated border border-border-hairline px-2.5 font-mono text-[12px] text-on-surface tabular-nums focus:border-accent focus:outline-none select-text"
              />
            </label>
          </div>

          <div className="flex flex-col gap-1.5 relative">
            <span className="text-[12px] font-medium text-on-surface">Background</span>
            <button
              type="button"
              onClick={() => setBgOpen((v) => !v)}
              className="w-full h-9 rounded bg-surface-elevated border border-border-hairline px-3 flex items-center justify-between text-on-surface hover:border-border-strong cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <span
                  className={`w-4 h-4 rounded-xs border border-border-strong ${
                    bg.value === 'transparent' ? 'checkerboard-sm' : ''
                  }`}
                  style={bg.value === 'transparent' ? undefined : { backgroundColor: bg.value }}
                />
                <span className="text-[12px]">{bg.label}</span>
              </span>
              <ChevronDown className="w-4 h-4 text-on-surface-muted" />
            </button>
            {bgOpen && (
              <div className="absolute top-full mt-1 left-0 right-0 rounded-md bg-surface-elevated border border-border-strong py-1 z-30">
                {BG_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => {
                      setBg(opt);
                      setBgOpen(false);
                    }}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-[12px] text-on-surface hover:bg-surface-hover cursor-pointer"
                  >
                    <span
                      className={`w-4 h-4 rounded-xs border border-border-strong ${
                        opt.value === 'transparent' ? 'checkerboard-sm' : ''
                      }`}
                      style={opt.value === 'transparent' ? undefined : { backgroundColor: opt.value }}
                    />
                    <span>{opt.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-on-surface">Color Depth</span>
            <div
              className="grid grid-cols-2 p-1 rounded bg-canvas border border-border-hairline"
              role="radiogroup"
              aria-label="Color depth"
            >
              {(['8-bit', '16-bit Linear'] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={colorDepth === d}
                  onClick={() => setColorDepth(d)}
                  className={`py-1.5 rounded-xs font-mono text-[12px] transition-colors cursor-pointer ${
                    colorDepth === d
                      ? 'bg-surface-hover text-on-surface font-medium'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </div>
      </form>
    </ModalShell>
  );
}
