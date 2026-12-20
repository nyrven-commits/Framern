import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CloudUpload,
  FileCode2,
  Film,
  FolderArchive,
  HardDrive,
  Images,
  Moon,
  Pause,
  Play,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import type { ExportConfig, ExportJobProgress } from '../types/project';
import { formatSmpteTimecode, mockBridge } from '../engine/bridge';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { BrandLockup, ProjectThumbnail } from '../components/BrandLogo';
import { ModalShell, ToggleSwitch } from '../components/OverlayKit';
import { StudioDropdown } from '../components/ui/StudioOverlays';

const FORMAT_OPTIONS: {
  id: ExportConfig['format'];
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'video',
    title: 'Video',
    subtitle: 'MP4, MOV, or MKV with hardware acceleration',
    icon: Film,
  },
  {
    id: 'cloud',
    title: 'Upload to Cloud',
    subtitle: 'Publish shareable review link to NyrCircle',
    icon: CloudUpload,
  },
  {
    id: 'package',
    title: 'Project Package',
    subtitle: 'Bundle timeline, assets, and fonts (.fmpkg)',
    icon: FolderArchive,
  },
  {
    id: 'sequence',
    title: 'Image Sequence',
    subtitle: 'Lossless PNG / EXR frame archive (.zip)',
    icon: Images,
  },
  {
    id: 'gif',
    title: 'Animated GIF',
    subtitle: 'Looping high-palette web clip',
    icon: Sparkles,
  },
  {
    id: 'xml',
    title: 'XML',
    subtitle: 'Alight Motion compatible keyframe schema',
    icon: FileCode2,
  },
];

const RESOLUTION_PRESETS: {
  value: ExportConfig['resolutionLabel'];
  label: string;
  bitrate: number;
  fullResolution: boolean;
}[] = [
  { value: '144p', label: '144p', bitrate: 1, fullResolution: false },
  { value: '240p', label: '240p', bitrate: 2, fullResolution: false },
  { value: '360p', label: '360p', bitrate: 4, fullResolution: false },
  { value: '480p', label: '480p', bitrate: 6, fullResolution: false },
  { value: '540p', label: '540p', bitrate: 8, fullResolution: false },
  { value: '720p (HD)', label: '720p (HD)', bitrate: 12, fullResolution: false },
  { value: '1080p (FHD)', label: '1080p (FHD)', bitrate: 20, fullResolution: false },
  { value: '4K (2160p UHD)', label: '4K (2160p UHD)', bitrate: 45, fullResolution: false },
  { value: 'Full Device Size', label: 'Full Device Size', bitrate: 35, fullResolution: true },
];

const FPS_OPTIONS: number[] = [15, 24, 25, 30, 48, 50, 60, 120];

function downloadTextFile(fileName: string, content: string, mime = 'application/xml') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}

export function ExportPage() {
  const {
    activeProject,
    navigate,
    exportConfig,
    updateExportConfig,
    pushNotification,
    toast,
  } = useApp();
  const { settings, toggleTheme } = useTheme();

  const [playing, setPlaying] = useState(false);
  const [scrubSec, setScrubSec] = useState(1.2);

  const [exportModalOpen, setExportModalOpen] = useState(false);
  const [progress, setProgress] = useState<ExportJobProgress | null>(null);
  const [completedFile, setCompletedFile] = useState<{
    fileName: string;
    sizeMb: number;
    elapsedSec: number;
  } | null>(null);
  const cancelRef = useRef<(() => void) | null>(null);

  const diagnostics = useMemo(() => mockBridge.getDiagnostics(true), []);
  const estimatedSizeMb = useMemo(
    () => mockBridge.calculateEstimatedSizeMb(activeProject, exportConfig),
    [activeProject, exportConfig],
  );

  const durationSec = Math.max(1, activeProject.scene.durationSec || 10);

  const deviceScreen = useMemo(
    () =>
      typeof window !== 'undefined'
        ? { width: window.screen.width, height: window.screen.height }
        : { width: 1920, height: 1080 },
    [],
  );

  const currentPreset = useMemo(
    () =>
      RESOLUTION_PRESETS.find((p) => p.value === exportConfig.resolutionLabel) ??
      RESOLUTION_PRESETS[6],
    [exportConfig.resolutionLabel],
  );

  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setScrubSec((prev) => (prev + dt >= durationSec ? 0 : prev + dt));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, durationSec]);

  useEffect(() => {
    return () => {
      cancelRef.current?.();
    };
  }, []);

  const handleStartExport = () => {
    setCompletedFile(null);
    setProgress({
      percent: 0,
      elapsedSec: 0,
      etaSec: 3.5,
      frame: 0,
      totalFrames: Math.round(durationSec * exportConfig.fps),
      stage: 'Preparing',
    });
    setExportModalOpen(true);

    cancelRef.current = mockBridge.startExport(
      activeProject,
      exportConfig,
      (p) => setProgress(p),
      (summary) => {
        setCompletedFile(summary);
        cancelRef.current = null;
        pushNotification({
          tone: 'success',
          title: 'Export Complete',
          detail: `${summary.fileName} · ${summary.sizeMb} MB`,
        });
        toast(`Exported ${summary.fileName} (${summary.sizeMb} MB)`);

        if (exportConfig.format === 'xml') {
          const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<framernProject title="${activeProject.title}" fps="${activeProject.scene.fps}" width="${activeProject.scene.width}" height="${activeProject.scene.height}" layers="${activeProject.scene.layers.length}" />\n`;
          downloadTextFile(summary.fileName, xml, 'application/xml');
        } else if (exportConfig.format === 'package') {
          const manifest = JSON.stringify(
            {
              project: activeProject.title,
              format: 'fmpkg',
              exportedAt: new Date().toISOString(),
              scene: {
                width: activeProject.scene.width,
                height: activeProject.scene.height,
                fps: activeProject.scene.fps,
                durationSec: activeProject.scene.durationSec,
                layerCount: activeProject.scene.layers.length,
              },
            },
            null,
            2,
          );
          downloadTextFile(summary.fileName, manifest, 'application/json');
        }
      },
    );
  };

  const handleCancelExport = () => {
    cancelRef.current?.();
    cancelRef.current = null;
    setExportModalOpen(false);
    setProgress(null);
    toast('Export cancelled', 'info');
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-canvas text-on-surface select-none">
      {/* Compact Top Bar (56px) */}
      <header className="h-[60px] shrink-0 bg-sidebar border-b border-border-hairline px-6 sm:px-8 lg:px-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <BrandLockup compact />
          <div className="w-px h-5 bg-border-hairline" />
          <button
            type="button"
            onClick={() => navigate('editor')}
            className="h-8 px-2.5 rounded-md flex items-center gap-1.5 text-[12px] font-medium text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Editor
          </button>
          <span className="text-[13px] font-semibold text-on-surface truncate hidden sm:inline">
            {activeProject.title}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 text-[11px] text-on-surface-muted pr-2">
            <span className="w-1.5 h-1.5 rounded-full bg-success" />
            Cloud Synced
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            title="Toggle theme"
            className="w-8 h-8 rounded-md flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            {settings.themeMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={() => navigate('settings')}
            title="Settings"
            className="w-8 h-8 rounded-md flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main 2-Column Body */}
      <main className="flex-1 min-h-0 overflow-y-auto framern-scroll p-6 sm:p-8 lg:p-10">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
          {/* Left Column (58% -> 7/12) */}
          <div className="lg:col-span-7 space-y-5">
            <div className="rounded-xl bg-surface-card border border-border-hairline overflow-hidden">
              <div className="aspect-video bg-black relative overflow-hidden">
                <ProjectThumbnail
                  project={activeProject}
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded bg-black/75 border border-white/15 text-[11px] font-mono text-white tabular-nums">
                  {exportConfig.resolutionLabel} · {exportConfig.fps} FPS · {exportConfig.container}
                </div>
              </div>

              <div className="px-4 py-3 bg-sidebar border-t border-border-hairline flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  className="w-8 h-8 rounded-md bg-accent text-accent-ink flex items-center justify-center shrink-0 cursor-pointer hover:opacity-90"
                  aria-label={playing ? 'Pause preview' : 'Play preview'}
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
                </button>
                <span className="font-mono text-[12px] text-on-surface tabular-nums w-16 shrink-0">
                  {formatSmpteTimecode(scrubSec, exportConfig.fps)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={durationSec}
                  step={0.05}
                  value={scrubSec}
                  onChange={(e) => {
                    setPlaying(false);
                    setScrubSec(Number(e.target.value));
                  }}
                  className="flex-1 framern-range"
                />
                <span className="font-mono text-[12px] text-on-surface-subtle tabular-nums w-16 text-right shrink-0">
                  {formatSmpteTimecode(durationSec, exportConfig.fps)}
                </span>
              </div>
            </div>

            {/* Metadata Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-5 rounded-xl bg-surface-card border border-border-hairline">
                <div className="flex items-center gap-1.5 text-[11px] text-on-surface-subtle mb-1">
                  <HardDrive className="w-3.5 h-3.5" />
                  Available Space
                </div>
                <div className="text-[18px] font-semibold text-on-surface tabular-nums">
                  {diagnostics.availableDiskGb} GB
                </div>
                <div className="text-[11px] text-on-surface-subtle mt-0.5">Local NVMe SSD</div>
              </div>

              <div className="p-5 rounded-xl bg-surface-card border border-border-hairline">
                <div className="text-[11px] text-on-surface-subtle mb-1">Estimated File Size</div>
                <div className="text-[18px] font-semibold text-on-surface tabular-nums">
                  {estimatedSizeMb} MB
                </div>
                <div className="text-[11px] font-mono text-on-surface-subtle mt-0.5">
                  {exportConfig.format === 'video' ? `${exportConfig.targetBitrate} Mbps avg` : exportConfig.format.toUpperCase()}
                </div>
              </div>

              <div className="p-5 rounded-xl bg-surface-card border border-border-hairline">
                <div className="text-[11px] text-on-surface-subtle mb-1">Resolution &amp; Format</div>
                <div className="text-[15px] font-semibold text-on-surface truncate">
                  {exportConfig.resolutionLabel}
                </div>
                <div className="text-[11px] font-mono text-on-surface-subtle mt-0.5 truncate">
                  {exportConfig.codec} · {exportConfig.bitDepth}
                </div>
              </div>
            </div>
          </div>

          {/* Right Column (42% -> 5/12) */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-[16px] font-semibold text-on-surface">Export &amp; Share</h1>
                <span className="text-[11px] font-mono text-on-surface-subtle">
                  {exportConfig.presetName}
                </span>
              </div>

              <div className="space-y-2.5">
                {FORMAT_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const active = exportConfig.format === opt.id;
                  return (
                    <motion.div
                      key={opt.id}
                      whileTap={{ scale: 0.992 }}
                      onClick={() => updateExportConfig({ format: opt.id })}
                      className={`p-3.5 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-accent-muted border-accent'
                          : 'bg-sidebar border-border-hairline hover:border-border-strong'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                            active ? 'border-accent' : 'border-border-strong'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="export-format-dot"
                              transition={{ type: 'spring', stiffness: 500, damping: 32 }}
                              className="w-2 h-2 rounded-full bg-accent"
                            />
                          )}
                        </div>
                        <Icon className="w-4 h-4 text-on-surface shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="text-[13px] font-semibold text-on-surface">{opt.title}</div>
                          <div className="text-[11px] text-on-surface-subtle truncate">
                            {opt.subtitle}
                          </div>
                        </div>
                      </div>

                      <AnimatePresence initial={false}>
                        {opt.id === 'video' && active && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                            className="overflow-hidden"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="mt-3 pt-3 border-t border-border-hairline space-y-3">
                              <div className="flex items-center justify-between gap-2">
                                <StudioDropdown
                                  value={currentPreset.label}
                                  ariaLabel="Export resolution &amp; quality"
                                  size="sm"
                                  className="w-[158px]"
                                  options={RESOLUTION_PRESETS.map((p) => p.label)}
                                  onChange={(v) => {
                                    const p = RESOLUTION_PRESETS.find((x) => x.label === v)!;
                                    updateExportConfig({
                                      resolutionLabel: p.value,
                                      targetBitrate: p.bitrate,
                                      rateControl: p.bitrate === 0 ? 'CRF' : 'VBR 2-Pass',
                                      fullResolution: p.fullResolution,
                                      presetName:
                                        p.bitrate === 0
                                          ? 'Lossless Master'
                                          : p.fullResolution
                                            ? 'Full Device Master'
                                            : 'Custom Quality',
                                    });
                                  }}
                                />
                                <span
                                  className={`text-[10px] font-mono ${
                                    exportConfig.resolutionLabel === 'Full Device Size'
                                      ? 'text-accent'
                                      : 'text-on-surface-subtle'
                                  }`}
                                >
                                  {exportConfig.resolutionLabel === 'Full Device Size'
                                    ? `${deviceScreen.width}×${deviceScreen.height} · fit device`
                                    : currentPreset.label}
                                </span>
                              </div>

                              <div className="flex items-center justify-between gap-2">
                                <StudioDropdown
                                  value={String(exportConfig.fps)}
                                  ariaLabel="Export frame rate"
                                  size="sm"
                                  className="w-[158px]"
                                  options={FPS_OPTIONS.map((f) => String(f))}
                                  onChange={(v) =>
                                    updateExportConfig({ fps: Number(v) as ExportConfig['fps'] })
                                  }
                                />
                                <span className="text-[10px] font-mono text-on-surface-subtle">
                                  {exportConfig.fps} FPS
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => navigate('advance-export')}
                                className="text-[12px] font-medium text-accent hover:underline flex items-center gap-1 whitespace-nowrap cursor-pointer"
                              >
                                Advance Settings
                                <ArrowRight className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </motion.div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-border-hairline flex items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-medium text-on-surface">
                    Export also as Template
                  </div>
                  <div className="text-[11px] text-on-surface-subtle">
                    Saves a reusable copy in your Projects library
                  </div>
                </div>
                <ToggleSwitch
                  checked={exportConfig.exportAsTemplate}
                  label="Export also as Template"
                  onChange={(next) => updateExportConfig({ exportAsTemplate: next })}
                />
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.985 }}
                onClick={handleStartExport}
                className="w-full h-11 rounded-lg bg-accent text-accent-ink text-[14px] font-semibold hover:opacity-90 transition-opacity cursor-pointer"
              >
                Export {exportConfig.format === 'video' ? exportConfig.container : exportConfig.format.toUpperCase()}
              </motion.button>
            </div>
          </div>
        </div>
      </main>

      {/* Export Progress Modal */}
      <ModalShell
        open={exportModalOpen}
        title={completedFile ? 'Export Complete' : 'Rendering & Encoding'}
        onClose={() => {
          if (completedFile) setExportModalOpen(false);
        }}
        maxWidth="max-w-[460px]"
        footer={
          completedFile ? (
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              className="h-9 px-4 rounded-md bg-accent text-accent-ink text-[13px] font-semibold cursor-pointer"
            >
              Done
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCancelExport}
              className="h-9 px-4 rounded-md border border-border-strong bg-surface-card text-[13px] text-on-surface hover:bg-surface-elevated cursor-pointer"
            >
              Cancel Export
            </button>
          )
        }
      >
        {completedFile ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
            className="flex flex-col items-center text-center py-3 gap-2"
          >
            <CheckCircle2 className="w-10 h-10 text-success" />
            <div className="text-[15px] font-semibold text-on-surface">
              {completedFile.fileName}
            </div>
            <p className="text-[12px] text-on-surface-muted tabular-nums">
              {completedFile.sizeMb} MB · Completed in {completedFile.elapsedSec}s via{' '}
              {exportConfig.hwEncoder.split('(')[0].trim()}
            </p>
          </motion.div>
        ) : progress ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-on-surface">{progress.stage}</span>
              <span className="font-mono font-semibold text-accent tabular-nums">
                {progress.percent}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-surface-elevated overflow-hidden">
              <motion.div
                className="h-full bg-accent"
                animate={{ width: `${progress.percent}%` }}
                transition={{ duration: 0.14, ease: 'easeOut' }}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 text-[11px] font-mono text-on-surface-subtle tabular-nums">
              <div>
                Frame {progress.frame}/{progress.totalFrames}
              </div>
              <div className="text-center">Elapsed {progress.elapsedSec}s</div>
              <div className="text-right">ETA {progress.etaSec}s</div>
            </div>
          </div>
        ) : null}
      </ModalShell>
    </div>
  );
}
