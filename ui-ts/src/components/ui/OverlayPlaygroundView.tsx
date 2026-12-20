import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Clock,
  Layers,
  Moon,
  Pipette,
  SlidersHorizontal,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';
import { useApp } from '../../context/AppContext';
import {
  StudioAlert,
  StudioColorPicker,
  StudioDatePicker,
  StudioDateTimePicker,
  StudioDialog,
  StudioDropdown,
  StudioModal,
  StudioPopup,
  StudioTimePicker,
} from './StudioOverlays';

export function OverlayPlaygroundView({ onBack }: { onBack: () => void }) {
  const { settings, toggleTheme } = useTheme();
  const { toast } = useApp();

  const [dropdownVal, setDropdownVal] = useState('nvenc');
  const [dateVal, setDateVal] = useState<Date | null>(new Date(2026, 11, 19));
  const [timeVal, setTimeVal] = useState('14:30');
  const [dateTimeVal, setDateTimeVal] = useState<Date>(new Date(2026, 11, 19, 14, 30));
  const [colorVal, setColorVal] = useState('#06B6D4');
  const [colorAlpha, setColorAlpha] = useState(90);

  const [showAlertInfo, setShowAlertInfo] = useState(true);
  const [showAlertWarn, setShowAlertWarn] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogTone, setDialogTone] = useState<'default' | 'warning' | 'danger'>('danger');
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-canvas text-on-surface select-none">
      {/* Header */}
      <header className="h-[60px] shrink-0 bg-sidebar border-b border-border-hairline px-6 sm:px-8 lg:px-10 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="h-8 px-2.5 rounded-md flex items-center gap-1.5 text-[12px] font-medium text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <div className="w-px h-5 bg-border-hairline" />
          <div>
            <h1 className="text-[14px] font-semibold text-on-surface">
              Custom Overlay, Picker &amp; Dialog Kit
            </h1>
            <p className="text-[11px] font-mono text-on-surface-subtle">
              Portaled z-layering · Zero clipping · 1200ms theme crossfade
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className="h-9 px-3.5 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90 whitespace-nowrap"
        >
          {settings.themeMode === 'light' ? (
            <>
              <Moon className="w-3.5 h-3.5" />
              Switch to Dark (1200ms)
            </>
          ) : (
            <>
              <Sun className="w-3.5 h-3.5" />
              Switch to Light (1200ms)
            </>
          )}
        </button>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-h-0 overflow-y-auto framern-scroll p-6 sm:p-8 lg:p-10">
        <div className="w-full space-y-8">
          {/* Row 1: Floating Popups & Pickers (inside overflow-hidden cards to prove portal safety!) */}
          <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {/* Popup Card */}
            <div className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-4 overflow-hidden">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
                <Layers className="w-4 h-4 text-accent" />
                Popup (Portaled)
              </div>
              <p className="text-[12px] text-on-surface-muted leading-relaxed">
                Card ini memakai <span className="font-mono text-on-surface">overflow-hidden</span>, tetapi popup tetap tampil di atas semua elemen tanpa terpotong.
              </p>
              <StudioPopup
                title="Render Node Info"
                trigger={
                  <button
                    type="button"
                    className="h-9 px-3.5 rounded-lg bg-surface-elevated border border-border-strong text-[12px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
                  >
                    Trigger Popup
                  </button>
                }
              >
                {(close) => (
                  <div className="space-y-3 text-[12px]">
                    <div className="space-y-1">
                      <div className="flex justify-between">
                        <span className="text-on-surface-subtle">Pipeline</span>
                        <span className="font-mono text-on-surface">Direct3D 11</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-on-surface-subtle">Cache</span>
                        <span className="font-mono text-on-surface tabular-nums">4.2 GB</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-on-surface-subtle">Z-Layer</span>
                        <span className="font-mono text-accent">portal z-120</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        toast('Popup action triggered');
                        close();
                      }}
                      className="w-full h-8 rounded-md bg-accent text-accent-ink font-semibold cursor-pointer"
                    >
                      Apply Quick Action
                    </button>
                  </div>
                )}
              </StudioPopup>
            </div>

            {/* Dropdown Card */}
            <div className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-4 overflow-hidden">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
                <SlidersHorizontal className="w-4 h-4 text-accent" />
                Custom Dropdown
              </div>
              <p className="text-[12px] text-on-surface-muted leading-relaxed">
                Mendukung pencarian, badge, deskripsi, navigasi keyboard, dan auto-flip posisi.
              </p>
              <StudioDropdown
                value={dropdownVal}
                searchable
                ariaLabel="Encoder selection"
                options={[
                  { value: 'nvenc', label: 'NVIDIA NVENC', description: 'Hardware H.264 / HEVC / AV1', badge: 'RTX' },
                  { value: 'amf', label: 'AMD AMF', description: 'Radeon Media Engine acceleration', badge: 'GPU' },
                  { value: 'qsv', label: 'Intel Quick Sync', description: 'Low-power integrated encode', badge: 'QSV' },
                  { value: 'cpu', label: 'CPU Software', description: 'Lossless reference encoding', badge: 'x264' },
                ]}
                onChange={(v) => {
                  setDropdownVal(v);
                  toast(`Selected encoder: ${v.toUpperCase()}`, 'info');
                }}
              />
            </div>

            {/* Color Picker Card */}
            <div className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-4 overflow-hidden">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
                <Pipette className="w-4 h-4 text-accent" />
                Colour Picker
              </div>
              <p className="text-[12px] text-on-surface-muted leading-relaxed">
                Kanvas HSV 2D, slider Hue &amp; Alpha checkerboard, input HEX, dan pratinjau kontras AA.
              </p>
              <StudioColorPicker
                value={colorVal}
                onChange={setColorVal}
                alpha={colorAlpha}
                onAlphaChange={setColorAlpha}
              />
            </div>

            {/* Date Picker Card */}
            <div className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-4 overflow-hidden">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
                <Calendar className="w-4 h-4 text-accent" />
                Date Picker
              </div>
              <p className="text-[12px] text-on-surface-muted leading-relaxed">
                Kalender kustom monokrom dengan navigasi bulan dan tombol cepat Today / Clear.
              </p>
              <StudioDatePicker value={dateVal} onChange={setDateVal} />
            </div>

            {/* Time Picker Card */}
            <div className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-4 overflow-hidden">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
                <Clock className="w-4 h-4 text-accent" />
                Time Picker
              </div>
              <p className="text-[12px] text-on-surface-muted leading-relaxed">
                Pemilih jam &amp; menit dua kolom kustom dengan tombol cepat Now.
              </p>
              <StudioTimePicker value={timeVal} onChange={setTimeVal} />
            </div>

            {/* DateTime Picker Card */}
            <div className="rounded-xl bg-surface-card border border-border-hairline p-6 space-y-4 overflow-hidden">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-on-surface">
                <Sparkles className="w-4 h-4 text-accent" />
                DateTime Picker
              </div>
              <p className="text-[12px] text-on-surface-muted leading-relaxed">
                Gabungan kalender dan pemilih jam dalam satu panel portaled dengan tombol Apply.
              </p>
              <StudioDateTimePicker value={dateTimeVal} onChange={setDateTimeVal} />
            </div>
          </section>

          {/* Row 2: Custom Alerts */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-[14px] font-semibold text-on-surface">Custom Alerts</h2>
              {(!showAlertInfo || !showAlertWarn) && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAlertInfo(true);
                    setShowAlertWarn(true);
                  }}
                  className="text-[12px] text-accent hover:underline cursor-pointer"
                >
                  Restore dismissed alerts
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {showAlertInfo && (
                <StudioAlert
                  tone="info"
                  title="Portal Layer Isolation Active"
                  message="Seluruh dropdown, popup, dan picker dirender langsung ke document.body agar tidak pernah tertimpa kartu atau terpotong scroll."
                  onClose={() => setShowAlertInfo(false)}
                />
              )}
              {showAlertWarn && (
                <StudioAlert
                  tone="warning"
                  title="High VRAM Usage Detected"
                  message="Disarankan mengaktifkan Performance Mode saat scrubbing timeline 4K multi-layer."
                  onClose={() => setShowAlertWarn(false)}
                />
              )}
              <StudioAlert
                tone="success"
                title="1200ms Theme Crossfade Ready"
                message="Klik tombol Switch to Light / Dark di kanan atas untuk mencoba transisi warna 1200ms secara halus."
              />
              <StudioAlert
                tone="error"
                title="Missing External Font"
                message="Inter-SemiBold.ttf belum ditemukan di direktori asset proyek."
              />
            </div>
          </section>

          {/* Row 3: Custom Dialogs & Modals */}
          <section className="rounded-xl bg-surface-card border border-border-hairline p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-[14px] font-semibold text-on-surface">
                Dialogs &amp; Modals (z-140 / z-160)
              </h2>
              <p className="text-[12px] text-on-surface-muted mt-0.5">
                Pengganti kustom untuk window.alert dan window.confirm tanpa tampilan bawaan browser.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDialogTone('warning');
                  setDialogOpen(true);
                }}
                className="h-9 px-3.5 rounded-lg bg-surface-elevated border border-border-strong text-[12px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-warning" />
                Warning Dialog
              </button>
              <button
                type="button"
                onClick={() => {
                  setDialogTone('danger');
                  setDialogOpen(true);
                }}
                className="h-9 px-3.5 rounded-lg bg-error/15 border border-error/40 text-[12px] font-medium text-error hover:bg-error/25 cursor-pointer"
              >
                Delete Dialog
              </button>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="h-9 px-4 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold hover:opacity-90 cursor-pointer"
              >
                Open Studio Modal
              </button>
            </div>
          </section>
        </div>
      </main>

      {/* Dialog Preview */}
      <StudioDialog
        open={dialogOpen}
        tone={dialogTone}
        title={dialogTone === 'danger' ? 'Delete Project Permanently?' : 'Switch to Draft Render?'}
        description={
          dialogTone === 'danger'
            ? 'Tindakan ini akan menghapus project beserta seluruh cache keyframe dari workspace lokal.'
            : 'Mode draft menurunkan resolusi preview ke 1/2 untuk menjaga timeline tetap responsif.'
        }
        confirmLabel={dialogTone === 'danger' ? 'Delete Project' : 'Switch Mode'}
        onCancel={() => setDialogOpen(false)}
        onConfirm={() => {
          setDialogOpen(false);
          toast('Dialog confirmed cleanly');
        }}
      />

      {/* Modal Preview */}
      <StudioModal
        open={modalOpen}
        title="Schedule Render Job"
        subtitle="Semua picker di dalam modal ini juga memakai portal sehingga tidak terpotong."
        icon={<Calendar className="w-4 h-4" />}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="h-9 px-4 rounded-lg border border-border-strong bg-surface-card text-[12px] text-on-surface hover:bg-surface-elevated cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setModalOpen(false);
                toast('Render job scheduled');
              }}
              className="h-9 px-4 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold cursor-pointer hover:opacity-90"
            >
              Schedule Render
            </button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <span className="text-[12px] text-on-surface-muted block">Output Preset</span>
            <StudioDropdown
              value={dropdownVal}
              ariaLabel="Output preset"
              options={[
                { value: 'nvenc', label: 'YouTube 1080p60 (NVENC)' },
                { value: 'amf', label: 'Client Review 4K (AMF)' },
                { value: 'cpu', label: 'Lossless Master (CPU)' },
              ]}
              onChange={setDropdownVal}
            />
          </div>
          <div className="space-y-1.5">
            <span className="text-[12px] text-on-surface-muted block">Start Schedule</span>
            <StudioDateTimePicker value={dateTimeVal} onChange={setDateTimeVal} />
          </div>
          <div className="space-y-1.5">
            <span className="text-[12px] text-on-surface-muted block">Accent Marker Color</span>
            <StudioColorPicker
              value={colorVal}
              onChange={setColorVal}
              alpha={colorAlpha}
              onAlphaChange={setColorAlpha}
            />
          </div>
        </div>
      </StudioModal>
    </div>
  );
}
