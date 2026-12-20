import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  HardDrive,
  Moon,
  RotateCcw,
  Save,
  Sun,
} from 'lucide-react';
import type { ExportConfig } from '../types/project';
import { calculateEstimatedExportSizeMb, mockBridge } from '../engine/bridge';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { ProjectThumbnail } from '../components/BrandLogo';
import { ModalShell, ToggleSwitch } from '../components/OverlayKit';
import { StudioDropdown } from '../components/ui/StudioOverlays';

export function AdvanceExportPage() {
  const {
    activeProject,
    navigate,
    exportConfig,
    updateExportConfig,
    presets,
    saveExportPreset,
    resetExportDefaults,
    toast,
  } = useApp();
  const { settings, toggleTheme } = useTheme();

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState('');

  const diagnostics = useMemo(() => mockBridge.getDiagnostics(true), []);
  const estimatedSizeMb = useMemo(
    () => calculateEstimatedExportSizeMb(activeProject, exportConfig),
    [activeProject, exportConfig],
  );

  const handleApplyPreset = (presetId: string) => {
    const found = presets.find((p) => p.id === presetId);
    if (!found) return;
    updateExportConfig({ ...found.config, presetName: found.name });
    toast(`Applied preset "${found.name}"`, 'info');
  };

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetNameInput.trim()) return;
    saveExportPreset(presetNameInput);
    setPresetNameInput('');
    setSaveModalOpen(false);
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-canvas text-on-surface select-none">
      {/* Breadcrumb Top Bar (56px) */}
      <header className="h-[60px] shrink-0 bg-sidebar border-b border-border-hairline px-6 sm:px-8 lg:px-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => navigate('export')}
            className="h-8 px-2.5 rounded-md flex items-center gap-1.5 text-[12px] font-medium text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Export &amp; Share
          </button>
          <span className="text-on-surface-subtle">/</span>
          <h1 className="text-[14px] font-semibold text-on-surface truncate">
            Advance Export Settings
          </h1>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden md:flex items-center gap-1.5 text-[11px] font-mono text-on-surface-subtle tabular-nums">
            <HardDrive className="w-3.5 h-3.5" />
            {diagnostics.availableDiskGb} GB free
          </div>
          <StudioDropdown
            value={presets.find((p) => p.name === exportConfig.presetName)?.id ?? ''}
            ariaLabel="Export preset"
            placeholder="Select Preset"
            size="sm"
            align="end"
            className="w-[196px]"
            options={presets.map((p) => ({ value: p.id, label: p.name }))}
            onChange={handleApplyPreset}
          />
          <button
            type="button"
            onClick={toggleTheme}
            title="Toggle theme"
            className="w-8 h-8 rounded-md flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            {settings.themeMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Split Body */}
      <div className="flex-1 min-h-0 overflow-hidden flex flex-col lg:flex-row">
        {/* Left Summary Column (34%) */}
        <aside className="lg:w-[34%] shrink-0 border-b lg:border-b-0 lg:border-r border-border-hairline bg-sidebar p-6 lg:p-7 overflow-y-auto framern-scroll space-y-5">
          <div className="rounded-xl overflow-hidden border border-border-hairline bg-black aspect-video">
            <ProjectThumbnail
              project={activeProject}
              className="w-full h-full object-cover"
            />
          </div>

          <div className="rounded-xl bg-surface-card border border-border-hairline p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-[13px] font-semibold text-on-surface">Output Summary</h2>
              <span className="text-[10px] font-mono text-on-surface-subtle uppercase">Live</span>
            </div>

            <div className="pb-3 border-b border-border-hairline">
              <div className="text-[11px] text-on-surface-subtle mb-0.5">Estimated File Size</div>
              <motion.div
                key={estimatedSizeMb}
                initial={{ opacity: 0.65, y: 2 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16 }}
                className="text-[28px] font-bold text-on-surface tabular-nums leading-tight"
              >
                {estimatedSizeMb} MB
              </motion.div>
              <div className="text-[11px] font-mono text-on-surface-subtle mt-1 tabular-nums">
                {activeProject.scene.durationSec}s · {exportConfig.targetBitrate} Mbps video ·{' '}
                {exportConfig.audioBitrate} audio
              </div>
            </div>

            <dl className="space-y-2 text-[12px]">
              {[
                ['Container', exportConfig.container],
                ['Video Codec', exportConfig.codec],
                ['Resolution', exportConfig.resolutionLabel],
                ['Frame Rate', `${exportConfig.fps} FPS`],
                ['Rate Control', exportConfig.rateControl],
                ['Bit Depth', exportConfig.bitDepth],
                ['Color Space', exportConfig.colorSpace],
                ['Audio', `${exportConfig.audioCodec} · ${exportConfig.sampleRate} · ${exportConfig.channels}`],
              ].map(([k, v]) => (
                <div key={k} className="flex items-center justify-between gap-2">
                  <dt className="text-on-surface-subtle">{k}</dt>
                  <dd className="font-mono text-on-surface tabular-nums text-right truncate">{v}</dd>
                </div>
              ))}
            </dl>
          </div>
        </aside>

        {/* Right Scrollable Config Cards (66%) */}
        <main className="flex-1 min-h-0 overflow-y-auto framern-scroll p-6 sm:p-8 lg:p-10">
          <div className="w-full space-y-6">
            {/* 1. Video & Hardware Encoder */}
            <section className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-5">
              <h2 className="text-[14px] font-semibold text-on-surface">Video &amp; Hardware Encoder</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Container Format</span>
                  <StudioDropdown
                    value={exportConfig.container}
                    ariaLabel="Container Format"
                    options={['MP4', 'MOV', 'MKV']}
                    onChange={(v) => updateExportConfig({ container: v as ExportConfig['container'] })}
                  />
                </div>

                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Video Codec</span>
                  <StudioDropdown
                    value={exportConfig.codec}
                    ariaLabel="Video Codec"
                    options={['H.264 / AVC', 'H.265 / HEVC', 'AV1']}
                    onChange={(v) => updateExportConfig({ codec: v as ExportConfig['codec'] })}
                  />
                </div>

                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Hardware Encoder</span>
                  <StudioDropdown
                    value={exportConfig.hwEncoder}
                    ariaLabel="Hardware Encoder"
                    options={[
                      'Auto (AMD AMF / NVENC / QSV)',
                      'NVIDIA NVENC (RTX Hardware)',
                      'AMD AMF (Radeon Hardware)',
                      'Intel Quick Sync (QSV)',
                      'CPU Software (x264 / x265)',
                    ]}
                    onChange={(v) => updateExportConfig({ hwEncoder: v })}
                  />
                </div>

                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Frame Rate (FPS)</span>
                  <StudioDropdown
                    value={String(exportConfig.fps)}
                    ariaLabel="Frame Rate"
                    options={[
                      { value: '24', label: '24 FPS', mono: true },
                      { value: '30', label: '30 FPS', mono: true },
                      { value: '60', label: '60 FPS', mono: true },
                      { value: '120', label: '120 FPS', mono: true },
                    ]}
                    onChange={(v) => updateExportConfig({ fps: Number(v) as ExportConfig['fps'] })}
                  />
                </div>

                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Encoding Profile</span>
                  <StudioDropdown
                    value={exportConfig.profile}
                    ariaLabel="Encoding Profile"
                    options={['High 4.2', 'High 5.1 (4K)', 'Main 10']}
                    onChange={(v) => updateExportConfig({ profile: v })}
                  />
                </div>

                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Output Resolution</span>
                  <StudioDropdown
                    value={exportConfig.resolutionLabel}
                    ariaLabel="Output Resolution"
                    options={['720p (HD)', '1080p (FHD)', '4K (2160p UHD)']}
                    onChange={(v) =>
                      updateExportConfig({
                        resolutionLabel: v as ExportConfig['resolutionLabel'],
                      })
                    }
                  />
                </div>
              </div>
            </section>

            {/* 2. Bitrate & Quality */}
            <section className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-5">
              <h2 className="text-[14px] font-semibold text-on-surface">Bitrate &amp; Quality</h2>
              <div className="flex flex-wrap gap-2">
                {(['CBR', 'VBR 2-Pass', 'CRF'] as ExportConfig['rateControl'][]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updateExportConfig({ rateControl: mode })}
                    className={`h-8 px-3.5 rounded-md border text-[12px] font-medium cursor-pointer transition-colors ${
                      exportConfig.rateControl === mode
                        ? 'bg-accent text-accent-ink border-transparent font-semibold'
                        : 'bg-sidebar border-border-strong text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-on-surface-muted">Target Bitrate</span>
                    <span className="font-mono font-semibold text-on-surface tabular-nums">
                      {exportConfig.targetBitrate} Mbps
                    </span>
                  </div>
                  <input
                    type="range"
                    min={4}
                    max={80}
                    value={exportConfig.targetBitrate}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateExportConfig({
                        targetBitrate: val,
                        maxBitrate: Math.max(val, exportConfig.maxBitrate),
                      });
                    }}
                    className="w-full framern-range"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-on-surface-muted">Maximum Bitrate</span>
                    <span className="font-mono font-semibold text-on-surface tabular-nums">
                      {exportConfig.maxBitrate} Mbps
                    </span>
                  </div>
                  <input
                    type="range"
                    min={exportConfig.targetBitrate}
                    max={120}
                    value={exportConfig.maxBitrate}
                    onChange={(e) => updateExportConfig({ maxBitrate: Number(e.target.value) })}
                    className="w-full framern-range"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="text-on-surface-muted">Keyframe Interval</span>
                    <span className="font-mono text-on-surface tabular-nums">
                      Every {exportConfig.keyframeInterval} frames
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={240}
                    step={15}
                    value={exportConfig.keyframeInterval}
                    onChange={(e) => updateExportConfig({ keyframeInterval: Number(e.target.value) })}
                    className="w-full framern-range"
                  />
                </div>
              </div>
            </section>

            {/* 3. Color & Render Engine */}
            <section className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-5">
              <h2 className="text-[14px] font-semibold text-on-surface">Color &amp; Render Engine</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Bit Depth</span>
                  <StudioDropdown
                    value={exportConfig.bitDepth}
                    ariaLabel="Bit Depth"
                    options={['8-bit', '10-bit', '16-bit Linear']}
                    onChange={(v) => updateExportConfig({ bitDepth: v as ExportConfig['bitDepth'] })}
                  />
                </div>

                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Color Space</span>
                  <StudioDropdown
                    value={exportConfig.colorSpace}
                    ariaLabel="Color Space"
                    options={['Rec.709', 'Display P3', 'Rec.2020 (HDR)']}
                    onChange={(v) => updateExportConfig({ colorSpace: v })}
                  />
                </div>

                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Chroma Subsampling</span>
                  <StudioDropdown
                    value={exportConfig.chromaSubsampling}
                    ariaLabel="Chroma Subsampling"
                    options={['4:2:0', '4:2:2', '4:4:4']}
                    onChange={(v) => updateExportConfig({ chromaSubsampling: v })}
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-border-hairline space-y-3">
                {[
                  ['motionBlur', 'High-Quality Motion Blur', 'Render multi-sample shutter blur across keyframes'],
                  ['fullResolution', 'Render at Full Composition Scale', 'Disable draft proxy downscaling during export'],
                  ['alphaChannel', 'Include Alpha Channel', 'Requires MOV container or PNG sequence'],
                ].map(([key, title, desc]) => (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[13px] font-medium text-on-surface">{title}</div>
                      <div className="text-[11px] text-on-surface-subtle">{desc}</div>
                    </div>
                    <ToggleSwitch
                      checked={Boolean(exportConfig[key as keyof ExportConfig])}
                      label={title}
                      onChange={(next) => updateExportConfig({ [key]: next } as Partial<ExportConfig>)}
                    />
                  </div>
                ))}
              </div>
            </section>

            {/* 4. Audio Export */}
            <section className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-5">
              <h2 className="text-[14px] font-semibold text-on-surface">Audio Export</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Audio Codec</span>
                  <StudioDropdown
                    value={exportConfig.audioCodec}
                    ariaLabel="Audio Codec"
                    options={['AAC', 'PCM (Uncompressed)', 'FLAC']}
                    onChange={(v) => updateExportConfig({ audioCodec: v })}
                  />
                </div>
                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Sample Rate</span>
                  <StudioDropdown
                    value={exportConfig.sampleRate}
                    ariaLabel="Sample Rate"
                    options={['44.1 kHz', '48 kHz', '96 kHz']}
                    onChange={(v) => updateExportConfig({ sampleRate: v })}
                  />
                </div>
                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Audio Bitrate</span>
                  <StudioDropdown
                    value={exportConfig.audioBitrate}
                    ariaLabel="Audio Bitrate"
                    options={['128 kbps', '192 kbps', '256 kbps', '320 kbps']}
                    onChange={(v) => updateExportConfig({ audioBitrate: v })}
                  />
                </div>
                <div className="space-y-1.5 text-[12px]">
                  <span className="text-on-surface-muted block">Channels</span>
                  <StudioDropdown
                    value={exportConfig.channels}
                    ariaLabel="Channels"
                    options={['Stereo', 'Mono', '5.1 Surround']}
                    onChange={(v) => updateExportConfig({ channels: v })}
                  />
                </div>
              </div>
              <div className="pt-2 border-t border-border-hairline flex items-center justify-between gap-3">
                <div>
                  <div className="text-[13px] font-medium text-on-surface">Normalize Loudness (-14 LUFS)</div>
                  <div className="text-[11px] text-on-surface-subtle">Consistent level across web streaming platforms</div>
                </div>
                <ToggleSwitch
                  checked={exportConfig.normalizeLoudness}
                  label="Normalize Loudness"
                  onChange={(next) => updateExportConfig({ normalizeLoudness: next })}
                />
              </div>
            </section>
          </div>
        </main>
      </div>

      {/* Sticky Footer */}
      <footer className="h-[60px] shrink-0 bg-sidebar border-t border-border-hairline px-6 sm:px-8 lg:px-10 flex items-center justify-between gap-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.97 }}
          onClick={resetExportDefaults}
          className="h-9 px-3.5 rounded-md border border-border-strong bg-surface-card text-[12px] font-medium text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Defaults
        </motion.button>
        <div className="flex items-center gap-2.5">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => setSaveModalOpen(true)}
            className="h-9 px-3.5 rounded-md border border-border-strong bg-surface-card text-[12px] font-medium text-on-surface hover:bg-surface-elevated flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            Save as Preset
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              toast('Export configuration applied');
              navigate('export');
            }}
            className="h-9 px-4 rounded-md bg-accent text-accent-ink text-[12px] font-semibold hover:opacity-90 cursor-pointer whitespace-nowrap"
          >
            Apply &amp; Back to Export
          </motion.button>
        </div>
      </footer>

      <ModalShell
        open={saveModalOpen}
        title="Save Export Preset"
        onClose={() => setSaveModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setSaveModalOpen(false)}
              className="h-8 px-3 rounded-md border border-border-strong text-[12px] text-on-surface-muted hover:text-on-surface cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="save-preset-form"
              className="h-8 px-4 rounded-md bg-accent text-accent-ink text-[12px] font-semibold cursor-pointer"
            >
              Save Preset
            </button>
          </>
        }
      >
        <form id="save-preset-form" onSubmit={handleSavePreset} className="space-y-2">
          <label className="block text-[12px] text-on-surface-muted">Preset Name</label>
          <input
            type="text"
            autoFocus
            value={presetNameInput}
            onChange={(e) => setPresetNameInput(e.target.value)}
            placeholder="e.g. Client Review 1080p60"
            className="w-full h-9 px-3 rounded-lg bg-sidebar border border-border-strong text-[13px] text-on-surface focus:outline-none focus:border-accent"
          />
        </form>
      </ModalShell>
    </div>
  );
}
