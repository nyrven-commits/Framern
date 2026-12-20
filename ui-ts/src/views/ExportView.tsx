import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  ChevronRight,
  CloudUpload,
  Code2,
  Film,
  Image as ImageIcon,
  Info,
  Layers,
  Moon,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Sliders,
  Sun,
} from 'lucide-react';
import type { ExportConfig, ProjectItem, ScreenId, ThemeMode } from '../types';
import { BrandLockup, ProjectThumbnail } from '../components/BrandMark';
import { ModalShell, ToggleSwitch } from '../components/OverlayKit';

interface ExportViewProps {
  project: ProjectItem;
  exportConfig: ExportConfig;
  themeMode: ThemeMode;
  onUpdateConfig: (patch: Partial<ExportConfig>) => void;
  onToggleTheme: () => void;
  onNavigate: (screen: ScreenId) => void;
  onExportComplete: (summary: string) => void;
}

const FORMAT_OPTIONS: {
  id: ExportConfig['format'];
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  trailing?: 'info' | 'chevron';
}[] = [
  { id: 'video', title: 'Video', subtitle: 'MP4 • 1080p (FHD) • 60fps', icon: Film },
  { id: 'cloud', title: 'Upload to Cloud', subtitle: 'Secure your project on NyrCircle', icon: CloudUpload },
  { id: 'package', title: 'Project Package', subtitle: 'with Original Media', icon: Layers, trailing: 'info' },
  { id: 'sequence', title: 'Image Sequence', subtitle: 'PNG • 1080p • 60fps', icon: ImageIcon, trailing: 'chevron' },
  { id: 'gif', title: 'GIF', subtitle: '480×480 • 30fps', icon: Film, trailing: 'chevron' },
  { id: 'xml', title: 'XML', subtitle: 'for workflow integrations', icon: Code2 },
];

export function ExportView({
  project,
  exportConfig,
  themeMode,
  onUpdateConfig,
  onToggleTheme,
  onNavigate,
  onExportComplete,
}: ExportViewProps) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(14);
  const [rendering, setRendering] = useState(false);
  const [renderPct, setRenderPct] = useState(0);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setProgress((p) => (p >= 100 ? 0 : p + 1));
    }, 100);
    return () => window.clearInterval(id);
  }, [playing]);

  useEffect(() => {
    if (!rendering) return;
    const id = window.setInterval(() => {
      setRenderPct((p) => {
        if (p >= 100) {
          window.clearInterval(id);
          setRendering(false);
          const ext = exportConfig.format === 'xml' ? 'xml' : exportConfig.format === 'gif' ? 'gif' : exportConfig.container.toLowerCase();
          onExportComplete(`Exported ${project.title}.${ext} (${estimatedSizeMb} MB)`);
          return 100;
        }
        return p + 12;
      });
    }, 180);
    return () => window.clearInterval(id);
  }, [rendering]);

  const resDims =
    exportConfig.resolutionLabel.startsWith('4K')
      ? '3840 × 2160'
      : exportConfig.resolutionLabel.startsWith('720p')
      ? '1280 × 720'
      : '1920 × 1080';

  const resMult = exportConfig.resolutionLabel.startsWith('4K') ? 2.4 : exportConfig.resolutionLabel.startsWith('720p') ? 0.55 : 1;
  const estimatedSizeMb = ((exportConfig.targetBitrate * 10) / 8 * resMult * (exportConfig.format === 'gif' ? 0.65 : exportConfig.format === 'xml' ? 0.04 : 0.22)).toFixed(1);

  const timeSec = Math.round((progress / 100) * 10);
  const timeStr = `00:${String(timeSec).padStart(2, '0')}:${String(Math.floor(((progress * 6) % 60))).padStart(2, '0')}`;

  return (
    <div className="h-screen w-full flex flex-col bg-canvas text-on-surface overflow-hidden">
      {/* Top Bar (56px) */}
      <header className="h-[56px] shrink-0 bg-sidebar border-b border-border-hairline px-5 lg:px-7 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <BrandLockup compact />
          <div className="h-6 w-px bg-border-hairline hidden sm:block" />
          <button
            type="button"
            onClick={() => onNavigate('editor')}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded bg-surface-card border border-border-strong text-on-surface hover:bg-surface-elevated text-[12px] font-medium whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Editor</span>
          </button>
          <div className="hidden md:flex flex-col min-w-0">
            <h1 className="text-[14px] font-semibold text-on-surface leading-tight">Export &amp; Share</h1>
            <span className="text-[12px] text-on-surface-subtle leading-tight truncate">
              Project: {project.title}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-surface-card border border-border-hairline text-[12px] font-medium text-on-surface-muted">
            <span className="w-1.5 h-1.5 rounded-full bg-success" />
            <span>Cloud Synced</span>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="w-8 h-8 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
          >
            {themeMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            aria-label="Notifications"
            className="w-8 h-8 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
          >
            <Bell className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* 2-Column Layout */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-y-auto lg:overflow-hidden">
        {/* Left Preview Column (58%) */}
        <section
          aria-label="Export preview"
          className="lg:w-[58%] shrink-0 p-6 flex flex-col justify-between gap-5 lg:border-r border-border-hairline"
        >
          <div className="flex flex-col gap-3">
            <div className="w-full aspect-video rounded-lg bg-canvas border border-border-hairline overflow-hidden">
              <ProjectThumbnail project={project} />
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <input
                type="range"
                min={0}
                max={100}
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                aria-label="Export preview timeline"
                className="framern-range w-full"
              />
              <div className="flex items-center justify-between">
                <span className="font-mono text-[13px] text-on-surface tabular-nums">
                  {timeStr} <span className="text-on-surface-subtle">/ 00:10:00</span>
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous frame"
                    onClick={() => setProgress((p) => Math.max(0, p - 2))}
                    className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label={playing ? 'Pause' : 'Play'}
                    onClick={() => setPlaying((v) => !v)}
                    className="w-7 h-7 rounded flex items-center justify-center text-on-surface hover:bg-surface-elevated cursor-pointer"
                  >
                    {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                  </button>
                  <button
                    type="button"
                    aria-label="Next frame"
                    onClick={() => setProgress((p) => Math.min(100, p + 2))}
                    className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-lg bg-surface-card border border-border-hairline p-4 flex flex-col gap-3">
            <div className="grid grid-cols-3 gap-4 pb-3 border-b border-border-hairline">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-on-surface-subtle">Available Space</span>
                <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">39.2 GB</span>
              </div>
              <div className="flex flex-col gap-1 border-l border-border-hairline pl-4">
                <span className="text-[11px] font-medium text-on-surface-subtle">Estimated File Size</span>
                <span className="font-mono text-[15px] font-semibold text-on-surface tabular-nums">
                  {estimatedSizeMb} MB
                </span>
              </div>
              <div className="flex flex-col gap-1 border-l border-border-hairline pl-4">
                <span className="text-[11px] font-medium text-on-surface-subtle">Resolution &amp; Format</span>
                <span className="font-mono text-[12px] font-medium text-on-surface tabular-nums">
                  {resDims} · {exportConfig.fps} FPS · {exportConfig.container}
                </span>
              </div>
            </div>
            <p className="text-[12px] text-on-surface-subtle">Direct GPU Export · Performance Mode Active</p>
          </div>
        </section>

        {/* Right Export Options Column (42%) */}
        <aside
          aria-label="Export format and destination"
          className="lg:w-[42%] shrink-0 bg-sidebar flex flex-col justify-between min-h-0"
        >
          <div className="p-5 flex flex-col gap-3 overflow-y-auto framern-scroll">
            <h2 className="text-[12px] font-medium text-on-surface-subtle">Export format &amp; destination</h2>

            <div className="flex flex-col gap-2" role="radiogroup" aria-label="Export format">
              {FORMAT_OPTIONS.map((opt) => {
                const active = exportConfig.format === opt.id;
                const Icon = opt.icon;
                const subtitle =
                  opt.id === 'video'
                    ? `${exportConfig.container} · ${exportConfig.resolutionLabel} · ${exportConfig.fps}fps`
                    : opt.subtitle;
                return (
                  <div
                    key={opt.id}
                    className={`rounded-lg bg-surface-card border p-3.5 flex flex-col gap-3 transition-colors ${
                      active ? 'border-on-surface' : 'border-border-hairline hover:border-border-strong'
                    }`}
                  >
                    <button
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => onUpdateConfig({ format: opt.id })}
                      className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                            active ? 'border-2 border-on-surface' : 'border border-border-strong'
                          }`}
                        >
                          {active && <span className="w-2.5 h-2.5 rounded-full bg-on-surface" />}
                        </span>
                        <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-on-surface' : 'text-on-surface-muted'}`} />
                        <div className="flex flex-col">
                          <span className="text-[14px] font-semibold text-on-surface">{opt.title}</span>
                          <span className="font-mono text-[11px] text-on-surface-muted tabular-nums">
                            {subtitle}
                          </span>
                        </div>
                      </div>
                      {opt.trailing === 'info' && <Info className="w-4 h-4 text-on-surface-subtle shrink-0" />}
                      {opt.trailing === 'chevron' && <ChevronRight className="w-4 h-4 text-on-surface-subtle shrink-0" />}
                    </button>

                    {opt.id === 'video' && active && (
                      <div className="flex items-center gap-2 pt-3 border-t border-border-hairline">
                        <select
                          value={exportConfig.resolutionLabel}
                          onChange={(e) =>
                            onUpdateConfig({
                              resolutionLabel: e.target.value as ExportConfig['resolutionLabel'],
                            })
                          }
                          aria-label="Export resolution"
                          className="flex-1 h-9 px-3 rounded bg-surface-elevated border border-border-hairline text-[12px] text-on-surface focus:outline-none"
                        >
                          <option>1080p (FHD)</option>
                          <option>4K (2160p UHD)</option>
                          <option>720p (HD)</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => onNavigate('advance-export')}
                          className="h-9 px-3 rounded bg-surface-elevated border border-border-strong hover:bg-surface-hover text-on-surface inline-flex items-center gap-1.5 text-[12px] font-medium whitespace-nowrap cursor-pointer"
                        >
                          <Sliders className="w-3.5 h-3.5" />
                          <span>Advance Settings</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-5 border-t border-border-hairline bg-sidebar flex flex-col gap-3 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-[13px] font-medium text-on-surface">Export also as Template</span>
                <Info className="w-3.5 h-3.5 text-on-surface-subtle" />
              </div>
              <ToggleSwitch
                checked={exportConfig.exportAsTemplate}
                onChange={(v) => onUpdateConfig({ exportAsTemplate: v })}
                label="Export also as Template"
                size="sm"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setRenderPct(12);
                setRendering(true);
              }}
              className="w-full h-11 rounded-md bg-accent text-on-accent text-[13px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              Export
            </button>
          </div>
        </aside>
      </main>

      <ModalShell
        open={rendering}
        title="Rendering Output"
        onClose={() => setRendering(false)}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between text-[13px]">
            <span className="text-on-surface-muted">{project.title}</span>
            <span className="font-mono tabular-nums text-on-surface">{Math.min(100, renderPct)}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-surface-elevated overflow-hidden">
            <div
              className="h-full bg-accent transition-all duration-150"
              style={{ width: `${Math.min(100, renderPct)}%` }}
            />
          </div>
          <p className="font-mono text-[11px] text-on-surface-subtle tabular-nums">
            {exportConfig.codec} · {exportConfig.targetBitrate} Mbps {exportConfig.rateControl} · {exportConfig.fps} FPS
          </p>
        </div>
      </ModalShell>
    </div>
  );
}
