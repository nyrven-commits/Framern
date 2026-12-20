import React, { useState } from 'react';
import { ArrowLeftRight, ChevronDown, Code2, Play, Plus, X } from 'lucide-react';
import type { ProjectItem } from '../types';

interface NewProjectViewProps {
  onCreateProject: (project: Omit<ProjectItem, 'id' | 'editedLabel' | 'editedOrder' | 'sizeMb'>) => void;
  onOpenXmlModal: () => void;
}

const ASPECT_PRESETS = [
  { id: '16:9', w: 1920, h: 1080 },
  { id: '9:16', w: 1080, h: 1920 },
  { id: '4:5', w: 1080, h: 1350 },
  { id: '1:1', w: 1080, h: 1080 },
  { id: '4:3', w: 1440, h: 1080 },
  { id: 'Custom', w: 1920, h: 1080 },
];

const BG_OPTIONS = [
  { label: 'Black', value: '#050505' },
  { label: 'Charcoal', value: '#111114' },
  { label: 'White', value: '#FFFFFF' },
  { label: 'Transparent', value: 'transparent' },
];

export function NewProjectView({ onCreateProject, onOpenXmlModal }: NewProjectViewProps) {
  const [kind, setKind] = useState<'project' | 'element'>('project');
  const [name, setName] = useState('Untitled Project 01');
  const [aspect, setAspect] = useState('16:9');
  const [width, setWidth] = useState(1920);
  const [height, setHeight] = useState(1080);
  const [resolution, setResolution] = useState('1080p (FHD)');
  const [fps, setFps] = useState(60);
  const [bgOpen, setBgOpen] = useState(false);
  const [bg, setBg] = useState(BG_OPTIONS[0]);
  const [colorDepth, setColorDepth] = useState<'8-bit' | '16-bit Linear'>('8-bit');

  const applyAspect = (id: string) => {
    setAspect(id);
    const p = ASPECT_PRESETS.find((item) => item.id === id);
    if (p && id !== 'Custom') {
      setWidth(p.w);
      setHeight(p.h);
    }
  };

  const applyTemplate = (tpl: 'Intro' | 'Reels' | 'Poster' | 'Blank') => {
    if (tpl === 'Intro') {
      setName('Kinetic Intro 16:9');
      applyAspect('16:9');
      setFps(60);
      setResolution('1080p (FHD)');
      setBg(BG_OPTIONS[0]);
    } else if (tpl === 'Reels') {
      setName('Vertical Reel Cut');
      applyAspect('9:16');
      setFps(60);
      setResolution('1080p (FHD)');
      setBg(BG_OPTIONS[0]);
    } else if (tpl === 'Poster') {
      setName('Editorial Poster Frame');
      setAspect('Custom');
      setWidth(1080);
      setHeight(1440);
      setFps(30);
      setBg(BG_OPTIONS[1]);
    } else {
      setName('Blank Composition');
      applyAspect('16:9');
      setFps(60);
      setBg(BG_OPTIONS[3]);
    }
  };

  const ratioStyle = {
    aspectRatio: `${Math.max(0.4, Math.min(2.4, width / Math.max(1, height)))}`,
  };

  const handleCreate = () => {
    onCreateProject({
      title: name.trim() || 'Untitled Project 01',
      category: kind === 'element' ? 'elements' : width < height ? 'photo' : 'motion',
      badge: `${aspect === 'Custom' ? `${width}×${height}` : aspect} • ${fps} FPS`,
      width,
      height,
      fps,
      background: bg.value,
      colorDepth,
      thumbKind: kind === 'element' ? 'logo-reveal' : width < height ? 'photo-crop' : 'glass-ui',
    });
  };

  return (
    <div className="min-h-full flex flex-col gap-5 max-w-[1440px] mx-auto">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-[24px] font-semibold text-on-surface tracking-tight">Create New Project</h1>

        <div
          className="inline-flex items-center p-1 rounded-lg bg-surface-card border border-border-hairline"
          role="tablist"
          aria-label="Creation type"
        >
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'project'}
            onClick={() => setKind('project')}
            className={`px-5 py-1.5 rounded text-[13px] font-medium transition-colors cursor-pointer ${
              kind === 'project' ? 'bg-accent text-on-accent' : 'text-on-surface-muted hover:text-on-surface'
            }`}
          >
            Project
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={kind === 'element'}
            onClick={() => setKind('element')}
            className={`px-4 py-1.5 rounded text-[13px] font-medium transition-colors cursor-pointer ${
              kind === 'element' ? 'bg-accent text-on-accent' : 'text-on-surface-muted hover:text-on-surface'
            }`}
          >
            Element / Prefab
          </button>
        </div>
      </div>

      {/* Balanced 2-Column Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[1.4fr_1fr] gap-6 items-stretch min-h-0">
        {/* Left Column: Live Aspect Ratio Preview + Quick Templates */}
        <div className="flex flex-col gap-4 min-w-0">
          <section
            aria-label="Aspect ratio preview"
            className="flex-1 rounded-xl bg-surface-card border border-border-hairline p-6 flex items-center justify-center relative overflow-hidden min-h-[340px]"
          >
            <div className="absolute inset-x-0 top-1/2 border-t border-border-hairline pointer-events-none" aria-hidden="true" />
            <div className="absolute inset-y-0 left-1/2 border-l border-border-hairline pointer-events-none" aria-hidden="true" />

            <div
              style={ratioStyle}
              className={`relative max-w-full max-h-[320px] h-full min-h-[180px] min-w-[180px] rounded border border-dashed border-border-strong flex items-center justify-center transition-all duration-200 ${
                bg.value === 'transparent' ? 'checkerboard-sm' : ''
              }`}
            >
              {bg.value !== 'transparent' && (
                <div
                  className="absolute inset-0 rounded opacity-45 pointer-events-none"
                  style={{ backgroundColor: bg.value }}
                />
              )}
              <svg
                viewBox="0 0 400 225"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <line x1="200" y1="24" x2="200" y2="50" stroke="var(--border-strong)" strokeWidth="1" />
                <line x1="187" y1="37" x2="213" y2="37" stroke="var(--border-strong)" strokeWidth="1" />
                <line x1="200" y1="175" x2="200" y2="201" stroke="var(--border-strong)" strokeWidth="1" />
                <line x1="187" y1="188" x2="213" y2="188" stroke="var(--border-strong)" strokeWidth="1" />
                <line x1="56" y1="112.5" x2="82" y2="112.5" stroke="var(--border-strong)" strokeWidth="1" />
                <line x1="69" y1="99.5" x2="69" y2="125.5" stroke="var(--border-strong)" strokeWidth="1" />
                <line x1="318" y1="112.5" x2="344" y2="112.5" stroke="var(--border-strong)" strokeWidth="1" />
                <line x1="331" y1="99.5" x2="331" y2="125.5" stroke="var(--border-strong)" strokeWidth="1" />
              </svg>

              <div className="relative z-10 flex flex-col items-center gap-1 text-center px-4">
                <span className="text-[18px] font-semibold text-on-surface tabular-nums font-mono">
                  {width} × {height} px
                </span>
                <span className="text-[13px] text-on-surface-muted tabular-nums font-mono">{fps} FPS</span>
                <span className="text-[12px] text-on-surface-muted">{bg.label} Background</span>
              </div>
            </div>
          </section>

          <section
            aria-label="Quick Templates"
            className="rounded-xl bg-surface-card border border-border-hairline p-4 flex flex-col gap-3"
          >
            <h2 className="text-[14px] font-semibold text-on-surface">Quick Templates</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-stretch">
              <button
                type="button"
                onClick={() => applyTemplate('Intro')}
                className="rounded-lg bg-surface-elevated/60 border border-border-hairline p-3 flex flex-col items-center gap-2 hover:border-border-strong transition-colors cursor-pointer"
              >
                <div className="w-12 h-9 rounded-xs bg-surface-elevated border border-border-strong flex items-center justify-center">
                  <Play className="w-3.5 h-3.5 text-on-surface-muted fill-current" />
                </div>
                <span className="text-[12px] font-medium text-on-surface">Intro</span>
              </button>

              <button
                type="button"
                onClick={() => applyTemplate('Reels')}
                className="rounded-lg bg-surface-elevated/60 border border-border-hairline p-3 flex flex-col items-center gap-2 hover:border-border-strong transition-colors cursor-pointer"
              >
                <div className="w-6 h-9 rounded-xs bg-surface-elevated border border-border-strong flex items-center justify-center">
                  <Play className="w-3 h-3 text-on-surface-muted" />
                </div>
                <span className="text-[12px] font-medium text-on-surface">Reels</span>
              </button>

              <button
                type="button"
                onClick={() => applyTemplate('Poster')}
                className="rounded-lg bg-surface-elevated/60 border border-border-hairline p-3 flex flex-col items-center gap-2 hover:border-border-strong transition-colors cursor-pointer"
              >
                <div className="w-8 h-9 rounded-xs bg-surface-elevated border border-border-strong flex flex-col items-center justify-center gap-1 p-1.5">
                  <span className="w-full h-3 rounded-xs bg-border-strong" />
                  <span className="w-full h-1 bg-border-hairline" />
                </div>
                <span className="text-[12px] font-medium text-on-surface">Poster</span>
              </button>

              <button
                type="button"
                onClick={() => applyTemplate('Blank')}
                className="rounded-lg bg-surface-elevated/60 border border-border-hairline p-3 flex flex-col items-center gap-2 hover:border-border-strong transition-colors cursor-pointer"
              >
                <div className="w-12 h-9 rounded-xs bg-canvas border border-dashed border-border-strong flex items-center justify-center">
                  <Plus className="w-4 h-4 text-on-surface-muted" />
                </div>
                <span className="text-[12px] font-medium text-on-surface">Blank</span>
              </button>
            </div>
          </section>
        </div>

        {/* Right Column: Configuration Controls */}
        <section aria-label="Project Configuration" className="flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-3.5">
            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-on-surface">Project Name</span>
              <div className="relative flex items-center">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-10 rounded bg-surface-card border border-border-hairline px-3 pr-9 text-[13px] text-on-surface focus:border-accent focus:outline-none"
                />
                {name && (
                  <button
                    type="button"
                    aria-label="Clear project name"
                    onClick={() => setName('')}
                    className="absolute right-2.5 text-on-surface-subtle hover:text-on-surface cursor-pointer"
                  >
                    <X className="w-4 h-4" />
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
                      className={`py-1.5 rounded text-[12px] font-mono tabular-nums transition-colors cursor-pointer ${
                        active
                          ? 'bg-accent text-on-accent font-medium'
                          : 'bg-surface-card border border-border-hairline text-on-surface-muted hover:text-on-surface'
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
                className="w-full h-10 rounded bg-surface-card border border-border-hairline px-3 font-mono text-[13px] text-on-surface tabular-nums focus:border-accent focus:outline-none"
              />
              <button
                type="button"
                aria-label="Swap width and height"
                onClick={() => {
                  const prevW = width;
                  setWidth(height);
                  setHeight(prevW);
                  if (aspect === '16:9') setAspect('9:16');
                  else if (aspect === '9:16') setAspect('16:9');
                  else setAspect('Custom');
                }}
                className="w-8 h-8 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
              >
                <ArrowLeftRight className="w-4 h-4" />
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
                className="w-full h-10 rounded bg-surface-card border border-border-hairline px-3 font-mono text-[13px] text-on-surface tabular-nums focus:border-accent focus:outline-none"
              />
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-on-surface">Resolution</span>
              <select
                value={resolution}
                onChange={(e) => {
                  const v = e.target.value;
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
                className="w-full h-10 rounded bg-surface-card border border-border-hairline px-3 text-[13px] text-on-surface focus:border-accent focus:outline-none"
              >
                <option>1080p (FHD)</option>
                <option>2160p (4K UHD)</option>
                <option>720p (HD)</option>
              </select>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-on-surface">Frame Rate</span>
              <select
                value={fps}
                onChange={(e) => setFps(Number(e.target.value))}
                className="w-full h-10 rounded bg-surface-card border border-border-hairline px-3 font-mono text-[13px] text-on-surface tabular-nums focus:border-accent focus:outline-none"
              >
                <option value={60}>60 fps</option>
                <option value={120}>120 fps</option>
                <option value={30}>30 fps</option>
                <option value={24}>24 fps</option>
              </select>
            </label>

            <div className="flex flex-col gap-1.5 relative">
              <span className="text-[12px] font-medium text-on-surface">Background</span>
              <button
                type="button"
                onClick={() => setBgOpen((v) => !v)}
                className="w-full h-10 rounded bg-surface-card border border-border-hairline px-3 flex items-center justify-between text-on-surface hover:border-border-strong cursor-pointer"
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className={`w-4 h-4 rounded-xs border border-border-strong ${
                      bg.value === 'transparent' ? 'checkerboard-sm' : ''
                    }`}
                    style={bg.value === 'transparent' ? undefined : { backgroundColor: bg.value }}
                  />
                  <span className="text-[13px]">{bg.label}</span>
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
                      className="w-full px-3 py-2 flex items-center gap-2.5 text-[13px] text-on-surface hover:bg-surface-hover cursor-pointer"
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
                className="grid grid-cols-2 p-1 rounded bg-surface-card border border-border-hairline"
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

          <div className="grid grid-cols-2 gap-3 pt-2">
            <button
              type="button"
              onClick={onOpenXmlModal}
              className="inline-flex items-center justify-center gap-2 h-10 px-4 rounded-md bg-surface-card text-on-surface border border-border-hairline hover:bg-surface-elevated text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer"
            >
              <Code2 className="w-4 h-4" />
              <span>Import AM XML</span>
            </button>

            <button
              type="button"
              onClick={handleCreate}
              className="inline-flex items-center justify-center h-10 px-4 rounded-md bg-accent text-on-accent text-[13px] font-medium whitespace-nowrap hover:opacity-90 transition-opacity cursor-pointer"
            >
              <span>Create Project</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
