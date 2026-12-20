import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  Clock,
  Code2,
  FileUp,
  FolderOpen,
  Home,
  Palette,
  PlayCircle,
  PlusSquare,
  Search,
  Settings,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import type { FaqItem, ProjectItem, ScreenId, TutorialItem } from '../types';
import { BrandLockup } from './BrandMark';

export function ToggleSwitch({
  checked,
  onChange,
  label,
  size = 'md',
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  size?: 'sm' | 'md';
}) {
  const track = size === 'sm' ? 'w-9 h-5' : 'w-11 h-6';
  const knob = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const translateX = checked ? (size === 'sm' ? 14 : 18) : 0;

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`${track} rounded-full p-0.5 flex items-center justify-start shrink-0 transition-colors duration-150 cursor-pointer border ${
        checked
          ? 'bg-accent border-transparent'
          : 'bg-surface-elevated border-border-strong'
      }`}
    >
      <motion.span
        initial={false}
        animate={{ x: translateX }}
        transition={{ type: 'spring', stiffness: 560, damping: 34 }}
        className={`${knob} rounded-full transition-colors duration-150 ${
          checked ? 'bg-on-accent' : 'bg-on-surface-muted'
        }`}
      />
    </button>
  );
}

export function ModalShell({
  open,
  title,
  onClose,
  children,
  footer,
  maxWidth = 'max-w-[460px]',
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  if (typeof document === 'undefined') return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[140] bg-black/75 flex items-center justify-center p-6 sm:p-8"
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
            className={`w-full ${maxWidth} max-h-[88vh] rounded-xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden flex flex-col`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-border-hairline bg-sidebar flex items-center justify-between gap-4 shrink-0">
              <h2 className="text-[15px] font-semibold text-on-surface">{title}</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto framern-scroll flex-1 min-h-0">{children}</div>
            {footer && (
              <div className="px-6 py-4 bg-sidebar border-t border-border-hairline flex items-center justify-end gap-2.5 shrink-0">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

export function CommandPalette({
  open,
  onClose,
  projects,
  tutorials,
  faqs,
  onNavigate,
  onOpenProject,
}: {
  open: boolean;
  onClose: () => void;
  projects: ProjectItem[];
  tutorials: TutorialItem[];
  faqs: FaqItem[];
  onNavigate: (s: ScreenId) => void;
  onOpenProject: (id: string) => void;
}) {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages: { label: string; meta: string; icon: React.ReactNode; action: () => void }[] = [
      { label: 'Home', meta: 'Studio overview', icon: <Home className="w-4 h-4" />, action: () => onNavigate('home') },
      { label: 'New Project', meta: 'Create canvas or prefab', icon: <PlusSquare className="w-4 h-4" />, action: () => onNavigate('new-project') },
      { label: 'Projects', meta: 'Library & templates', icon: <FolderOpen className="w-4 h-4" />, action: () => onNavigate('projects') },
      { label: 'Tutorials', meta: 'Lessons & guides', icon: <PlayCircle className="w-4 h-4" />, action: () => onNavigate('tutorial') },
      { label: 'Settings', meta: 'Theme, accent, GPU', icon: <Settings className="w-4 h-4" />, action: () => onNavigate('settings') },
      { label: 'UI Component Kit', meta: 'Overlays, pickers & dialogs', icon: <SlidersHorizontal className="w-4 h-4" />, action: () => onNavigate('ui-kit') },
    ];
    const pItems = projects.map((p) => ({
      label: p.title,
      meta: `Project · ${p.badge}`,
      icon: <FolderOpen className="w-4 h-4" />,
      action: () => onOpenProject(p.id),
    }));
    const tItems = tutorials.map((t) => ({
      label: t.title,
      meta: `Tutorial · ${t.duration}`,
      icon: <PlayCircle className="w-4 h-4" />,
      action: () => onNavigate('tutorial'),
    }));
    const fItems = faqs.map((f) => ({
      label: f.question,
      meta: `FAQ · ${f.category}`,
      icon: <Search className="w-4 h-4" />,
      action: () => onNavigate('faq'),
    }));
    const all = [...pItems, ...pages, ...tItems, ...fItems];
    if (!q) return all.slice(0, 10);
    return all.filter((i) => i.label.toLowerCase().includes(q) || i.meta.toLowerCase().includes(q)).slice(0, 12);
  }, [query, projects, tutorials, faqs, onNavigate, onOpenProject]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-start justify-center pt-[12vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global Search"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[540px] rounded-xl bg-surface-card border border-border-strong overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 h-12 border-b border-border-hairline">
          <Search className="w-4 h-4 text-on-surface-subtle shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search projects, templates, tutorials, or pages..."
            className="w-full bg-transparent text-[13px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="px-1.5 py-0.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[11px] text-on-surface-subtle hover:text-on-surface cursor-pointer"
          >
            Esc
          </button>
        </div>
        <div className="max-h-[340px] overflow-y-auto p-2 flex flex-col gap-0.5 framern-scroll">
          {results.length === 0 ? (
            <div className="py-10 text-center text-[13px] text-on-surface-subtle">
              No matches found for &ldquo;{query}&rdquo;
            </div>
          ) : (
            results.map((item, idx) => (
              <button
                key={`${item.label}-${idx}`}
                type="button"
                onClick={() => {
                  item.action();
                  setQuery('');
                  onClose();
                }}
                className="w-full px-3 py-2.5 rounded-lg flex items-center justify-between gap-3 text-left text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <span className="text-on-surface-subtle shrink-0">{item.icon}</span>
                  <span className="text-[13px] font-medium text-on-surface truncate">{item.label}</span>
                </span>
                <span className="font-mono text-[11px] text-on-surface-subtle whitespace-nowrap shrink-0">
                  {item.meta}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function ImportXmlModal({
  open,
  onClose,
  onImport,
}: {
  open: boolean;
  onClose: () => void;
  onImport: (name: string) => void;
}) {
  const [selectedFile, setSelectedFile] = useState<string>('kinetic_transition_v2.xml');
  const [customName, setCustomName] = useState<string>('Imported AM Project');

  return (
    <ModalShell
      open={open}
      title="Import Alight Motion XML / Package"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-4 rounded bg-surface-elevated border border-border-strong text-[13px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onImport(customName.trim() || 'Imported AM Project');
              onClose();
            }}
            className="h-9 px-4 rounded bg-accent text-on-accent text-[13px] font-medium hover:opacity-90 cursor-pointer"
          >
            Import to Studio
          </button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="text-[12px] font-medium text-on-surface-muted">Project Name</span>
          <input
            type="text"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[13px] text-on-surface focus:outline-none"
          />
        </label>

        <label className="rounded-lg border border-dashed border-border-strong bg-canvas/50 p-6 flex flex-col items-center justify-center gap-2 text-center hover:border-on-surface-muted transition-colors cursor-pointer">
          <FileUp className="w-5 h-5 text-on-surface-muted" />
          <span className="text-[13px] font-medium text-on-surface">
            {selectedFile || 'Choose an .xml or .fmpkg file'}
          </span>
          <span className="text-[12px] text-on-surface-subtle">
            Preserves keyframes, cubic bezier easing, and parent-child groups
          </span>
          <input
            type="file"
            accept=".xml,.fmpkg,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setSelectedFile(f.name);
                setCustomName(f.name.replace(/\.(xml|fmpkg|json)$/i, ''));
              }
            }}
          />
        </label>

        <div className="flex items-center gap-2 text-[12px] font-mono text-on-surface-subtle">
          <Code2 className="w-3.5 h-3.5" />
          <span>Parser: Alight Motion XML v5.0 · Native Keyframe Mapping</span>
        </div>
      </div>
    </ModalShell>
  );
}

/**
 * Full interactive showcase of Overlay__Picker___Dialog_Kit___Framern.html
 */
export function OverlayKitView({
  onBack,
  onToggleTheme,
}: {
  onBack: () => void;
  onToggleTheme: () => void;
}) {
  const [opacity, setOpacity] = useState(84);
  const [blend, setBlend] = useState<'Normal' | 'Screen' | 'Overlay'>('Screen');
  const [dropdownOpen, setDropdownOpen] = useState(true);
  const [selectedCodec, setSelectedCodec] = useState('H.264 / AVC (Hardware)');
  const [selectedDay, setSelectedDay] = useState(19);
  const [timecode, setTimecode] = useState({ hh: 0, mm: 1, ss: 24, ff: 18 });
  const [selectedSlotDay, setSelectedSlotDay] = useState(19);
  const [selectedSlotTime, setSelectedSlotTime] = useState('14:30');
  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);
  const [dontAsk, setDontAsk] = useState(false);
  const [presetName, setPresetName] = useState('YouTube 1080p60 Master');
  const [overlayMode, setOverlayMode] = useState<'dialog' | 'modal' | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const stepTc = (unit: keyof typeof timecode, delta: number) => {
    const maxMap = { hh: 23, mm: 59, ss: 59, ff: 59 };
    setTimecode((prev) => ({
      ...prev,
      [unit]: (prev[unit] + delta + maxMap[unit] + 1) % (maxMap[unit] + 1),
    }));
  };
  const pad = (n: number) => String(n).padStart(2, '0');

  return (
    <div className="min-h-screen bg-canvas text-on-surface p-6 overflow-y-auto">
      <div className="max-w-[1360px] mx-auto flex flex-col gap-6">
        <header className="flex items-center justify-between gap-4 pb-5 border-b border-border-hairline flex-wrap">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBack}
              className="h-9 px-3 rounded bg-surface-card border border-border-strong text-[13px] text-on-surface hover:bg-surface-elevated inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
            <BrandLockup compact />
            <div className="h-6 w-px bg-border-hairline hidden sm:block" />
            <div>
              <h1 className="text-[20px] font-semibold tracking-tight text-on-surface">
                Overlay, Picker &amp; Dialog Kit
              </h1>
              <p className="text-[12px] text-on-surface-muted">
                Matte monochrome triggered UI components with hairline borders and tabular monospace readouts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleTheme}
              className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline text-[12px] font-medium text-on-surface-muted hover:text-on-surface cursor-pointer"
            >
              Toggle Theme
            </button>
            <button
              type="button"
              onClick={() => setOverlayMode('dialog')}
              className="h-9 px-3.5 rounded bg-surface-card border border-border-strong hover:bg-surface-elevated text-[12px] font-medium text-on-surface cursor-pointer"
            >
              Preview Live Dialog
            </button>
            <button
              type="button"
              onClick={() => setOverlayMode('modal')}
              className="h-9 px-3.5 rounded bg-accent text-on-accent text-[12px] font-medium hover:opacity-90 cursor-pointer"
            >
              Preview Live Modal
            </button>
          </div>
        </header>

        {savedNote && (
          <div className="px-4 py-2.5 rounded-lg bg-surface-card border border-border-strong flex items-center justify-between text-[12px] text-on-surface">
            <span>{savedNote}</span>
            <button type="button" onClick={() => setSavedNote(null)} className="text-on-surface-subtle hover:text-on-surface cursor-pointer">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 items-start">
          {/* 1. Popover */}
          <section className="rounded-lg bg-sidebar border border-border-hairline p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-on-surface-subtle">01. Popup / Popover</span>
              <span className="font-mono text-on-surface-subtle">Click trigger</span>
            </div>
            <div className="inline-flex items-center gap-2 self-start h-9 px-3 rounded bg-surface-elevated border border-border-strong text-[12px] font-medium">
              <SlidersHorizontal className="w-3.5 h-3.5 text-on-surface-muted" />
              <span>Blend: {blend} · {opacity}%</span>
              <ChevronDown className="w-3.5 h-3.5 text-on-surface-muted" />
            </div>
            <div className="relative rounded-lg bg-surface-card border border-border-strong p-3.5 flex flex-col gap-3">
              <span className="absolute -top-1.5 left-6 w-3 h-3 bg-surface-card border-l border-t border-border-strong rotate-45" aria-hidden="true" />
              <div className="flex items-center justify-between">
                <span className="text-[14px] font-semibold text-on-surface">Layer Compositing</span>
                <button
                  type="button"
                  onClick={() => {
                    setOpacity(100);
                    setBlend('Normal');
                  }}
                  className="font-mono text-[12px] text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  Reset
                </button>
              </div>
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="text-on-surface-subtle">Opacity</span>
                  <span className="font-mono tabular-nums text-on-surface">{opacity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={opacity}
                  onChange={(e) => setOpacity(Number(e.target.value))}
                  className="framern-range w-full"
                />
              </div>
              <div className="grid grid-cols-3 gap-1 p-1 rounded bg-canvas border border-border-hairline">
                {(['Normal', 'Screen', 'Overlay'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setBlend(m)}
                    className={`py-1 rounded-xs text-[12px] font-medium cursor-pointer transition-colors ${
                      blend === m ? 'bg-accent text-on-accent' : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 2. Custom Dropdown */}
          <section className="rounded-lg bg-sidebar border border-border-hairline p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-on-surface-subtle">02. Custom Dropdown</span>
              <span className="font-mono text-on-surface-subtle">Selectable</span>
            </div>
            <button
              type="button"
              onClick={() => setDropdownOpen((v) => !v)}
              className="w-full h-9 px-3 rounded bg-surface-elevated border border-border-strong flex items-center justify-between text-[12px] text-on-surface cursor-pointer"
            >
              <span>{selectedCodec}</span>
              <ChevronsUpDown className="w-4 h-4 text-on-surface-muted" />
            </button>
            {dropdownOpen && (
              <div role="listbox" className="w-full rounded-lg bg-surface-card border border-border-strong py-1.5 flex flex-col">
                <div className="px-3 py-1 font-mono text-[11px] text-on-surface-subtle">GPU Accelerated</div>
                {[
                  { val: 'H.264 / AVC (Hardware)', label: 'H.264 / AVC', tag: 'NVENC' },
                  { val: 'H.265 / HEVC (10-bit)', label: 'H.265 / HEVC (10-bit)', tag: 'AMF' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => setSelectedCodec(opt.val)}
                    className={`w-full px-3 py-2 flex items-center justify-between text-[12px] cursor-pointer ${
                      selectedCodec === opt.val
                        ? 'bg-surface-elevated text-on-surface'
                        : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {selectedCodec === opt.val ? <Check className="w-3.5 h-3.5" /> : <span className="w-3.5" />}
                      {opt.label}
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-subtle">{opt.tag}</span>
                  </button>
                ))}
                <div className="my-1 border-t border-border-hairline" />
                <div className="px-3 py-1 font-mono text-[11px] text-on-surface-subtle">Master / Lossless</div>
                <button
                  type="button"
                  onClick={() => setSelectedCodec('AV1 (High Efficiency)')}
                  className={`w-full px-3 py-2 flex items-center justify-between text-[12px] cursor-pointer ${
                    selectedCodec === 'AV1 (High Efficiency)'
                      ? 'bg-surface-elevated text-on-surface'
                      : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {selectedCodec === 'AV1 (High Efficiency)' ? <Check className="w-3.5 h-3.5" /> : <span className="w-3.5" />}
                    AV1 (High Efficiency)
                  </span>
                  <span className="font-mono text-[11px] text-on-surface-subtle">QSV</span>
                </button>
              </div>
            )}
          </section>

          {/* 3. Datepicker */}
          <section className="rounded-lg bg-sidebar border border-border-hairline p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-on-surface-subtle">03. Datepicker</span>
              <span className="font-mono text-on-surface-subtle">Tabular Grid</span>
            </div>
            <div className="w-full h-9 px-3 rounded bg-surface-elevated border border-border-strong flex items-center justify-between text-[12px] font-mono tabular-nums">
              <span>{selectedDay} Dec 2026</span>
              <Calendar className="w-4 h-4 text-on-surface-muted" />
            </div>
            <div className="rounded-lg bg-surface-card border border-border-strong p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <button type="button" className="w-7 h-7 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer">
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-[13px] font-medium">December 2026</span>
                <button type="button" className="w-7 h-7 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer">
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-7 gap-1 text-center font-mono text-[11px] text-on-surface-subtle">
                {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
                  <span key={i}>{d}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 text-center font-mono text-[12px] tabular-nums">
                <span className="py-1 text-on-surface-subtle">30</span>
                {[1, 2, 3, 4, 5, 6, 14, 15, 16, 17, 18, 19, 20].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDay(d)}
                    className={`py-1 rounded cursor-pointer ${
                      selectedDay === d
                        ? 'bg-accent text-on-accent font-medium'
                        : 'text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface'
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 4. SMPTE Timepicker */}
          <section className="rounded-lg bg-sidebar border border-border-hairline p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-on-surface-subtle">04. Timepicker</span>
              <span className="font-mono text-on-surface-subtle">60 FPS SMPTE</span>
            </div>
            <div className="w-full h-9 px-3 rounded bg-surface-elevated border border-border-strong flex items-center justify-between font-mono text-[13px] tabular-nums">
              <span>{`${pad(timecode.hh)} : ${pad(timecode.mm)} : ${pad(timecode.ss)} : ${pad(timecode.ff)}`}</span>
              <Clock className="w-4 h-4 text-on-surface-muted" />
            </div>
            <div className="rounded-lg bg-surface-card border border-border-strong p-3 grid grid-cols-4 gap-2 text-center">
              {([
                ['hh', 'HR'],
                ['mm', 'MIN'],
                ['ss', 'SEC'],
                ['ff', 'FRM'],
              ] as const).map(([u, label]) => (
                <div key={u} className="flex flex-col items-center gap-1">
                  <button
                    type="button"
                    onClick={() => stepTc(u, 1)}
                    className="w-full h-6 rounded bg-surface-elevated hover:bg-surface-hover flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                  >
                    <ChevronUp className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-[18px] font-semibold tabular-nums">{pad(timecode[u])}</span>
                  <button
                    type="button"
                    onClick={() => stepTc(u, -1)}
                    className="w-full h-6 rounded bg-surface-elevated hover:bg-surface-hover flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-[11px] text-on-surface-subtle">{label}</span>
                </div>
              ))}
            </div>
          </section>

          {/* 5. Datetime Picker */}
          <section className="rounded-lg bg-sidebar border border-border-hairline p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-on-surface-subtle">05. Datetime Picker</span>
              <span className="font-mono text-on-surface-subtle">Cloud Queue</span>
            </div>
            <div className="w-full h-9 px-3 rounded bg-surface-elevated border border-border-strong flex items-center justify-between font-mono text-[12px] tabular-nums">
              <span>{selectedSlotDay} Dec 2026 · {selectedSlotTime} WIB</span>
              <Calendar className="w-4 h-4 text-on-surface-muted" />
            </div>
            <div className="rounded-lg bg-surface-card border border-border-strong overflow-hidden grid grid-cols-12">
              <div className="col-span-7 p-3 border-r border-border-hairline flex flex-col gap-2">
                <span className="text-[12px] font-medium">Dec 2026</span>
                <div className="grid grid-cols-5 gap-1 text-center font-mono text-[12px] tabular-nums">
                  {[16, 17, 18, 19, 20, 21, 22, 23, 24, 25].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setSelectedSlotDay(d)}
                      className={`py-1 rounded cursor-pointer ${
                        selectedSlotDay === d
                          ? 'bg-accent text-on-accent font-medium'
                          : 'text-on-surface-muted hover:bg-surface-elevated'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div className="col-span-5 p-2 flex flex-col gap-1 bg-canvas/40">
                {['14:00', '14:30', '15:00', '15:30'].map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedSlotTime(slot)}
                    className={`py-1 px-2 rounded font-mono text-[12px] text-left cursor-pointer ${
                      selectedSlotTime === slot
                        ? 'bg-accent text-on-accent font-medium'
                        : 'text-on-surface-muted hover:bg-surface-elevated'
                    }`}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* 6. Colour Picker Preview */}
          <section className="rounded-lg bg-sidebar border border-border-hairline p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-on-surface-subtle">06. Colour Picker</span>
              <span className="font-mono text-on-surface-subtle">HSB + Alpha</span>
            </div>
            <div className="w-full h-9 px-3 rounded bg-surface-elevated border border-border-strong flex items-center justify-between">
              <span className="flex items-center gap-2 font-mono text-[12px]">
                <span className="w-4 h-4 rounded-xs border border-border-strong bg-accent" />
                Active Accent · 100%
              </span>
              <Palette className="w-4 h-4 text-on-surface-muted" />
            </div>
            <div className="rounded-lg bg-surface-card border border-border-strong p-3 flex flex-col gap-2.5">
              <div
                className="relative w-full h-24 rounded border border-border-strong overflow-hidden"
                style={{
                  backgroundColor: '#FF0000',
                  backgroundImage:
                    'linear-gradient(to top, #000000, transparent), linear-gradient(to right, #FFFFFF, transparent)',
                }}
              >
                <span
                  className="absolute w-3.5 h-3.5 rounded-full border-2 border-white -translate-x-1/2 -translate-y-1/2"
                  style={{ left: '12%', top: '14%' }}
                />
              </div>
              <div
                className="w-full h-2.5 rounded-full border border-border-hairline"
                style={{
                  background:
                    'linear-gradient(to right, #FF0000, #FFFF00, #00FF00, #00FFFF, #0000FF, #FF00FF, #FF0000)',
                }}
              />
              <div className="w-full h-2.5 rounded-full border border-border-hairline checkerboard-sm relative overflow-hidden">
                <div className="absolute inset-0" style={{ background: 'linear-gradient(to right, transparent, var(--accent))' }} />
              </div>
            </div>
          </section>

          {/* 7. Status Alerts */}
          <section className="rounded-lg bg-sidebar border border-border-hairline p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-on-surface-subtle">07. Status Alerts</span>
              {dismissedAlerts.length > 0 ? (
                <button
                  type="button"
                  onClick={() => setDismissedAlerts([])}
                  className="font-mono text-on-surface-muted hover:text-on-surface cursor-pointer"
                >
                  Restore
                </button>
              ) : (
                <span className="font-mono text-on-surface-subtle">Dismissible</span>
              )}
            </div>
            <div className="flex flex-col gap-2">
              {[
                { id: 'ok', icon: <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />, title: 'Export Complete', detail: '42.8 MB · NVENC 18s' },
                { id: 'warn', icon: <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />, title: 'High VRAM Usage (88%)', detail: 'Performance Mode recommended.' },
                { id: 'err', icon: <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />, title: 'Missing Font Asset', detail: 'Inter-SemiBold.ttf' },
              ]
                .filter((a) => !dismissedAlerts.includes(a.id))
                .map((a) => (
                  <div
                    key={a.id}
                    className="rounded-md bg-surface-card border border-border-hairline p-3 flex items-start justify-between gap-2"
                  >
                    <div className="flex items-start gap-2.5">
                      {a.icon}
                      <div className="flex flex-col">
                        <span className="text-[12px] font-medium text-on-surface">{a.title}</span>
                        <span className="font-mono text-[11px] text-on-surface-muted tabular-nums">{a.detail}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDismissedAlerts((prev) => [...prev, a.id])}
                      className="text-on-surface-subtle hover:text-on-surface cursor-pointer"
                      aria-label={`Dismiss ${a.title}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
            </div>
          </section>

          {/* 8. Confirmation Dialog */}
          <section className="rounded-lg bg-sidebar border border-border-hairline p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-on-surface-subtle">08. Confirmation Dialog</span>
              <span className="font-mono text-on-surface-subtle">Focused Action</span>
            </div>
            <div className="rounded-lg bg-surface-card border border-border-strong p-4 flex flex-col gap-3.5">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-md bg-surface-elevated border border-border-strong flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4 text-error" />
                </div>
                <div className="flex flex-col gap-1">
                  <h2 className="text-[14px] font-semibold text-on-surface">Discard Keyframes?</h2>
                  <p className="text-[12px] text-on-surface-muted leading-relaxed">
                    Removing 12 keyframes from Title Text — Kinetic cannot be undone after closing.
                  </p>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={dontAsk}
                  onChange={(e) => setDontAsk(e.target.checked)}
                  className="w-3.5 h-3.5 rounded-xs accent-white"
                />
                <span className="text-[12px] text-on-surface-subtle">Don&apos;t ask again for this session</span>
              </label>
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-hairline">
                <button
                  type="button"
                  onClick={() => setSavedNote('Dialog canceled — keyframes preserved.')}
                  className="h-8 px-3 rounded bg-surface-elevated border border-border-strong text-[12px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setSavedNote('Confirmed discard action (preview only).')}
                  className="h-8 px-3 rounded bg-error text-[#050505] text-[12px] font-medium hover:opacity-90 cursor-pointer"
                >
                  Discard Changes
                </button>
              </div>
            </div>
          </section>

          {/* 9. Interactive Modal Card */}
          <section className="rounded-lg bg-sidebar border border-border-hairline p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-medium text-on-surface-subtle">09. Interactive Modal</span>
              <span className="font-mono text-on-surface-subtle">Rich Form</span>
            </div>
            <div className="rounded-lg bg-surface-card border border-border-strong overflow-hidden flex flex-col">
              <div className="px-4 py-3 border-b border-border-hairline flex items-center justify-between">
                <h2 className="text-[14px] font-semibold">Save Export Preset</h2>
                <X className="w-4 h-4 text-on-surface-muted" />
              </div>
              <div className="p-4 flex flex-col gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] text-on-surface-muted">Preset Name</span>
                  <input
                    type="text"
                    value={presetName}
                    onChange={(e) => setPresetName(e.target.value)}
                    className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[12px] text-on-surface focus:outline-none"
                  />
                </label>
                <div className="flex items-center gap-2 font-mono text-[11px] text-on-surface-muted">
                  <span>H.264</span>
                  <span aria-hidden="true">·</span>
                  <span>20 Mbps VBR</span>
                  <span aria-hidden="true">·</span>
                  <span>60 FPS</span>
                </div>
              </div>
              <div className="px-4 py-3 bg-sidebar border-t border-border-hairline flex items-center justify-end gap-2">
                <button type="button" className="h-8 px-3 rounded bg-surface-elevated border border-border-strong text-[12px] font-medium cursor-pointer">
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setSavedNote(`Preset "${presetName}" saved (preview).`)}
                  className="h-8 px-3.5 rounded bg-accent text-on-accent text-[12px] font-medium hover:opacity-90 cursor-pointer"
                >
                  Save Preset
                </button>
              </div>
            </div>
          </section>
        </div>
      </div>

      <ModalShell
        open={overlayMode !== null}
        title={overlayMode === 'dialog' ? 'Discard Unsaved Keyframes?' : 'Save Custom Export Preset'}
        onClose={() => setOverlayMode(null)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setOverlayMode(null)}
              className="h-8 px-3 rounded bg-surface-elevated border border-border-strong text-[12px] font-medium cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setSavedNote(overlayMode === 'dialog' ? 'Live dialog confirmed.' : 'Live modal saved.');
                setOverlayMode(null);
              }}
              className="h-8 px-3.5 rounded bg-accent text-on-accent text-[12px] font-medium cursor-pointer"
            >
              Confirm
            </button>
          </>
        }
      >
        <p className="text-[13px] text-on-surface-muted leading-relaxed">
          {overlayMode === 'dialog'
            ? 'Removing 12 keyframes from Title Text — Kinetic cannot be undone after closing.'
            : 'Save H.264 / 20 Mbps VBR / 60 FPS configuration to your local workspace & NyrCircle cloud.'}
        </p>
      </ModalShell>
    </div>
  );
}
