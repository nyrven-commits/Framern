import React, { useState } from 'react';
import { ArrowLeft, HardDrive, Moon, Sun, Zap } from 'lucide-react';
import type { ExportConfig, ExportPreset, ProjectItem, ScreenId, ThemeMode } from '../types';
import { DEFAULT_EXPORT_CONFIG, STUDIO_ASSETS } from '../data/studioData';
import { BrandLockup } from '../components/BrandMark';
import { ModalShell, ToggleSwitch } from '../components/OverlayKit';

interface AdvanceExportViewProps {
  project: ProjectItem;
  exportConfig: ExportConfig;
  presets: ExportPreset[];
  themeMode: ThemeMode;
  onUpdateConfig: (patch: Partial<ExportConfig>) => void;
  onSavePreset: (name: string) => void;
  onToggleTheme: () => void;
  onNavigate: (screen: ScreenId) => void;
  onToast: (msg: string) => void;
}

export function AdvanceExportView({
  project,
  exportConfig,
  presets,
  themeMode,
  onUpdateConfig,
  onSavePreset,
  onToggleTheme,
  onNavigate,
  onToast,
}: AdvanceExportViewProps) {
  const [presetModalOpen, setPresetModalOpen] = useState(false);
  const [newPresetName, setNewPresetName] = useState('YouTube 1080p60 Master');

  const resDims =
    exportConfig.resolutionLabel.startsWith('4K')
      ? '3840 × 2160'
      : exportConfig.resolutionLabel.startsWith('720p')
      ? '1280 × 720'
      : '1920 × 1080';

  const estFileSize = (
    ((exportConfig.targetBitrate * 16) / 8) *
    (exportConfig.resolutionLabel.startsWith('4K') ? 1.8 : 1) *
    (exportConfig.fps / 60)
  ).toFixed(1);

  const estSeconds = Math.max(
    8,
    Math.round(
      14 *
        (exportConfig.rateControl === 'VBR 2-Pass' ? 1.3 : 1) *
        (exportConfig.motionBlur ? 1.15 : 0.85) *
        (exportConfig.fps / 60),
    ),
  );

  return (
    <div className="h-screen w-full flex flex-col bg-canvas text-on-surface overflow-hidden">
      {/* Header (56px) */}
      <header className="h-[56px] shrink-0 bg-sidebar border-b border-border-hairline px-5 lg:px-7 flex items-center justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <BrandLockup compact />
          <div className="h-6 w-px bg-border-hairline hidden sm:block" />
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[13px] min-w-0">
            <button
              type="button"
              onClick={() => onNavigate('export')}
              className="inline-flex items-center gap-1.5 font-medium text-on-surface-muted hover:text-on-surface whitespace-nowrap cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Export &amp; Share</span>
            </button>
            <span className="text-on-surface-subtle">/</span>
            <h1 className="text-[14px] font-semibold text-on-surface truncate">Advance Export Settings</h1>
          </nav>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 font-mono text-[12px] text-on-surface-muted tabular-nums">
            <HardDrive className="w-3.5 h-3.5 text-on-surface-subtle" />
            <span>Available: 39.2 GB</span>
          </div>

          <select
            value={exportConfig.presetName}
            onChange={(e) => {
              const found = presets.find((p) => p.name === e.target.value);
              if (found) onUpdateConfig({ ...found.config, presetName: found.name });
            }}
            aria-label="Export preset"
            className="h-8 pl-3 pr-7 rounded bg-surface-card border border-border-hairline text-[12px] font-medium text-on-surface focus:outline-none"
          >
            {presets.map((p) => (
              <option key={p.id} value={p.name}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="w-8 h-8 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
          >
            {themeMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Body */}
      <main className="flex-1 min-h-0 flex flex-col lg:flex-row gap-6 px-5 lg:px-7 py-5 overflow-y-auto lg:overflow-hidden">
        {/* Left Compact Column (34%) */}
        <section aria-label="Preview and output summary" className="lg:w-[34%] shrink-0 flex flex-col gap-4">
          <div className="relative aspect-video w-full rounded-lg bg-canvas border border-border-hairline overflow-hidden">
            <img
              src={STUDIO_ASSETS.heroLightStreaks}
              alt={`${project.title} export frame preview`}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-canvas/85 border border-border-hairline font-mono text-[11px] text-on-surface tabular-nums">
              PREVIEW · {exportConfig.resolutionLabel.split(' ')[0]} · 00:01:28
            </span>
            <div className="absolute inset-x-3 bottom-3 h-1 rounded-full bg-surface-elevated overflow-hidden">
              <div className="w-[18%] h-full bg-on-surface rounded-full" />
            </div>
          </div>

          <div className="rounded-lg bg-surface-card border border-border-hairline p-4 flex flex-col gap-3">
            <h2 className="text-[14px] font-semibold text-on-surface">Output Summary</h2>
            <dl className="flex flex-col gap-2 font-mono text-[12px]">
              {[
                ['Format', `${exportConfig.container} (${exportConfig.codec.split(' ')[0]})`],
                ['Resolution', resDims],
                ['Frame Rate', `${exportConfig.fps} FPS`],
                ['Bitrate', `${exportConfig.targetBitrate} Mbps ${exportConfig.rateControl.split(' ')[0]}`],
                ['Color', `${exportConfig.bitDepth} · ${exportConfig.colorSpace}`],
                ['Est. File Size', `${estFileSize} MB`],
                ['Est. Render', `~${estSeconds} sec`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-2">
                  <dt className="text-on-surface-subtle">{k}:</dt>
                  <dd className="text-on-surface tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="pt-3 border-t border-border-hairline flex items-center justify-between gap-2">
              <span className="text-[12px] text-on-surface-subtle">Encoder Backend:</span>
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded bg-surface-elevated border border-border-hairline text-[11px] font-medium text-on-surface">
                <Zap className="w-3 h-3" />
                <span>Hardware Accelerated</span>
              </span>
            </div>
          </div>
        </section>

        {/* Right Scrollable Column (66%) */}
        <section
          aria-label="Advanced encoder configuration"
          className="flex-1 min-w-0 flex flex-col gap-4 lg:overflow-y-auto pr-1 framern-scroll"
        >
          {/* 1. Video & Hardware Encoder */}
          <div className="rounded-lg bg-surface-card border border-border-hairline p-4 flex flex-col gap-3">
            <h2 className="text-[14px] font-semibold text-on-surface">Video &amp; Hardware Encoder</h2>
            <div className="grid grid-cols-2 sm:grid-cols-12 gap-3">
              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Container</span>
                <select
                  value={exportConfig.container}
                  onChange={(e) => onUpdateConfig({ container: e.target.value as ExportConfig['container'] })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline text-[12px] text-on-surface focus:outline-none"
                >
                  <option>MP4</option>
                  <option>MOV</option>
                  <option>MKV</option>
                </select>
              </label>

              <label className="sm:col-span-3 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Codec</span>
                <select
                  value={exportConfig.codec}
                  onChange={(e) => onUpdateConfig({ codec: e.target.value as ExportConfig['codec'] })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline text-[12px] text-on-surface focus:outline-none"
                >
                  <option>H.264 / AVC</option>
                  <option>H.265 / HEVC</option>
                  <option>AV1</option>
                </select>
              </label>

              <label className="sm:col-span-3 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Hardware Encoder</span>
                <select
                  value={exportConfig.hwEncoder}
                  onChange={(e) => onUpdateConfig({ hwEncoder: e.target.value })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline text-[12px] text-on-surface focus:outline-none"
                >
                  <option>Auto (AMD AMF / NVENC / QSV)</option>
                  <option>NVIDIA NVENC</option>
                  <option>AMD AMF</option>
                  <option>Software x264</option>
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Profile</span>
                <select
                  value={exportConfig.profile}
                  onChange={(e) => onUpdateConfig({ profile: e.target.value })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline text-[12px] text-on-surface focus:outline-none"
                >
                  <option>High 4.2</option>
                  <option>Main 4.1</option>
                  <option>High 5.1</option>
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Frame Rate</span>
                <select
                  value={exportConfig.fps}
                  onChange={(e) => onUpdateConfig({ fps: Number(e.target.value) as ExportConfig['fps'] })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[12px] text-on-surface focus:outline-none"
                >
                  <option value={60}>60 fps</option>
                  <option value={30}>30 fps</option>
                  <option value={120}>120 fps</option>
                  <option value={24}>24 fps</option>
                </select>
              </label>
            </div>
          </div>

          {/* 2. Bitrate & Quality */}
          <div className="rounded-lg bg-surface-card border border-border-hairline p-4 flex flex-col gap-3">
            <h2 className="text-[14px] font-semibold text-on-surface">Bitrate &amp; Quality</h2>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              <div className="sm:col-span-4 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Rate Control</span>
                <div className="grid grid-cols-3 h-9 p-1 rounded bg-surface-elevated border border-border-hairline gap-1">
                  {(['CBR', 'VBR 2-Pass', 'CRF'] as ExportConfig['rateControl'][]).map((rc) => (
                    <button
                      key={rc}
                      type="button"
                      onClick={() => onUpdateConfig({ rateControl: rc })}
                      className={`rounded-xs text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        exportConfig.rateControl === rc
                          ? 'bg-accent text-on-accent'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      {rc}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-3 flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-on-surface-subtle">Target Bitrate</span>
                  <span className="font-mono tabular-nums text-on-surface">{exportConfig.targetBitrate} Mbps</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={60}
                  value={exportConfig.targetBitrate}
                  onChange={(e) => onUpdateConfig({ targetBitrate: Number(e.target.value) })}
                  className="framern-range w-full h-9"
                />
              </div>

              <div className="sm:col-span-3 flex flex-col gap-1.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-on-surface-subtle">Max Bitrate</span>
                  <span className="font-mono tabular-nums text-on-surface">{exportConfig.maxBitrate} Mbps</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={80}
                  value={exportConfig.maxBitrate}
                  onChange={(e) => onUpdateConfig({ maxBitrate: Number(e.target.value) })}
                  className="framern-range w-full h-9"
                />
              </div>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Keyframe Interval</span>
                <input
                  type="number"
                  value={exportConfig.keyframeInterval}
                  min={15}
                  max={240}
                  onChange={(e) => onUpdateConfig({ keyframeInterval: Number(e.target.value) || 60 })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[12px] text-on-surface tabular-nums focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* 3. Color & Render Engine */}
          <div className="rounded-lg bg-surface-card border border-border-hairline p-4 flex flex-col gap-4">
            <h2 className="text-[14px] font-semibold text-on-surface">Color &amp; Render Engine</h2>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div className="sm:col-span-4 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Bit Depth</span>
                <div className="grid grid-cols-3 h-9 p-1 rounded bg-surface-elevated border border-border-hairline gap-1">
                  {(['8-bit', '10-bit', '16-bit Linear'] as ExportConfig['bitDepth'][]).map((bd) => (
                    <button
                      key={bd}
                      type="button"
                      onClick={() => onUpdateConfig({ bitDepth: bd })}
                      className={`rounded-xs text-[11px] font-medium whitespace-nowrap cursor-pointer transition-colors ${
                        exportConfig.bitDepth === bd
                          ? 'bg-accent text-on-accent'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      {bd === '16-bit Linear' ? '16-bit' : bd}
                    </button>
                  ))}
                </div>
              </div>

              <label className="sm:col-span-4 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Color Space</span>
                <select
                  value={exportConfig.colorSpace}
                  onChange={(e) => onUpdateConfig({ colorSpace: e.target.value })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline text-[12px] text-on-surface focus:outline-none"
                >
                  <option>Rec.709</option>
                  <option>sRGB IEC61966-2.1</option>
                  <option>Display P3</option>
                </select>
              </label>

              <label className="sm:col-span-4 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Chroma Subsampling</span>
                <select
                  value={exportConfig.chromaSubsampling}
                  onChange={(e) => onUpdateConfig({ chromaSubsampling: e.target.value })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[12px] text-on-surface focus:outline-none"
                >
                  <option>4:2:0</option>
                  <option>4:2:2</option>
                  <option>4:4:4</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div className="flex items-center gap-2.5">
                <ToggleSwitch
                  checked={exportConfig.motionBlur}
                  onChange={(v) => onUpdateConfig({ motionBlur: v })}
                  label="Motion Blur (16-tap)"
                  size="sm"
                />
                <span className="text-[12px] font-medium text-on-surface">Motion Blur (16-tap)</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ToggleSwitch
                  checked={exportConfig.fullResolution}
                  onChange={(v) => onUpdateConfig({ fullResolution: v })}
                  label="Export Full Resolution 100%"
                  size="sm"
                />
                <span className="text-[12px] font-medium text-on-surface">Export Full Resolution 100%</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ToggleSwitch
                  checked={exportConfig.alphaChannel}
                  onChange={(v) => onUpdateConfig({ alphaChannel: v })}
                  label="Alpha Channel"
                  size="sm"
                />
                <span className="text-[12px] font-medium text-on-surface-muted">Alpha Channel</span>
              </div>
            </div>
          </div>

          {/* 4. Audio Export */}
          <div className="rounded-lg bg-surface-card border border-border-hairline p-4 flex flex-col gap-3">
            <h2 className="text-[14px] font-semibold text-on-surface">Audio Export</h2>
            <div className="grid grid-cols-2 sm:grid-cols-12 gap-3 items-end">
              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Codec</span>
                <select
                  value={exportConfig.audioCodec}
                  onChange={(e) => onUpdateConfig({ audioCodec: e.target.value })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline text-[12px] text-on-surface focus:outline-none"
                >
                  <option>AAC</option>
                  <option>PCM (WAV)</option>
                  <option>FLAC</option>
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Sample Rate</span>
                <select
                  value={exportConfig.sampleRate}
                  onChange={(e) => onUpdateConfig({ sampleRate: e.target.value })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[12px] text-on-surface focus:outline-none"
                >
                  <option>48 kHz</option>
                  <option>44.1 kHz</option>
                  <option>96 kHz</option>
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Bitrate</span>
                <select
                  value={exportConfig.audioBitrate}
                  onChange={(e) => onUpdateConfig({ audioBitrate: e.target.value })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[12px] text-on-surface focus:outline-none"
                >
                  <option>320 kbps</option>
                  <option>256 kbps</option>
                  <option>192 kbps</option>
                </select>
              </label>

              <label className="sm:col-span-2 flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-on-surface-subtle">Channels</span>
                <select
                  value={exportConfig.channels}
                  onChange={(e) => onUpdateConfig({ channels: e.target.value })}
                  className="h-9 px-2.5 rounded bg-surface-elevated border border-border-hairline text-[12px] text-on-surface focus:outline-none"
                >
                  <option>Stereo</option>
                  <option>Mono</option>
                </select>
              </label>

              <div className="col-span-2 sm:col-span-4 flex items-center gap-2.5 h-9 sm:pl-2">
                <ToggleSwitch
                  checked={exportConfig.normalizeLoudness}
                  onChange={(v) => onUpdateConfig({ normalizeLoudness: v })}
                  label="Normalize Loudness"
                  size="sm"
                />
                <span className="text-[12px] font-medium text-on-surface">Normalize Loudness</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Sticky Bottom Footer Bar */}
      <footer className="h-16 shrink-0 bg-sidebar border-t border-border-hairline px-5 lg:px-7 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onUpdateConfig(DEFAULT_EXPORT_CONFIG);
              onToast('Export settings reset to defaults.');
            }}
            className="h-9 px-4 rounded bg-surface-card border border-border-strong hover:bg-surface-elevated text-[13px] font-medium text-on-surface cursor-pointer"
          >
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={() => setPresetModalOpen(true)}
            className="h-9 px-4 rounded bg-surface-card border border-border-strong hover:bg-surface-elevated text-[13px] font-medium text-on-surface cursor-pointer"
          >
            Save as Preset
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('export')}
          className="h-10 px-5 rounded bg-accent text-on-accent text-[13px] font-semibold hover:opacity-90 cursor-pointer"
        >
          Apply &amp; Back to Export
        </button>
      </footer>

      <ModalShell
        open={presetModalOpen}
        title="Save Export Preset"
        onClose={() => setPresetModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setPresetModalOpen(false)}
              className="h-8 px-3 rounded bg-surface-elevated border border-border-strong text-[12px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                if (newPresetName.trim()) onSavePreset(newPresetName.trim());
                setPresetModalOpen(false);
              }}
              className="h-8 px-4 rounded bg-accent text-on-accent text-[12px] font-medium cursor-pointer"
            >
              Save Preset
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] text-on-surface-muted">Preset Name</span>
            <input
              type="text"
              value={newPresetName}
              onChange={(e) => setNewPresetName(e.target.value)}
              className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-accent text-[13px] text-on-surface focus:outline-none"
            />
          </label>
          <div className="flex items-center gap-2 font-mono text-[11px] text-on-surface-muted">
            <span>{exportConfig.codec}</span>
            <span>·</span>
            <span>{exportConfig.targetBitrate} Mbps {exportConfig.rateControl}</span>
            <span>·</span>
            <span>{exportConfig.fps} FPS</span>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
