import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  Pipette,
  Search,
  X,
} from 'lucide-react';
import { ACCENT_SWATCHES } from '../../data/mockData';
import { computeAccentInk } from '../../context/ThemeContext';

/* ============================================================================
 * Shared floating position engine (Portal + Viewport Clamp + Auto Flip)
 * Ensures NO popup, dropdown, or picker is ever clipped or covered by siblings.
 * ============================================================================ */

interface FloatingCoords {
  top: number;
  left: number;
  width?: number;
  placement: 'bottom' | 'top';
}

function useFloatingPosition(
  open: boolean,
  anchorRef: React.RefObject<HTMLElement | null>,
  panelRef: React.RefObject<HTMLElement | null>,
  options?: { matchWidth?: boolean; offset?: number; align?: 'start' | 'end' },
) {
  const matchWidth = options?.matchWidth ?? false;
  const offset = options?.offset ?? 6;
  const align = options?.align ?? 'start';

  const [coords, setCoords] = useState<FloatingCoords>({
    top: -9999,
    left: -9999,
    placement: 'bottom',
  });

  const update = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const panelEl = panelRef.current;
    const panelW = matchWidth ? rect.width : panelEl?.offsetWidth || 260;
    const panelH = panelEl?.offsetHeight || 260;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const margin = 10;

    const spaceBelow = vh - rect.bottom - margin;
    const spaceAbove = rect.top - margin;
    const placement: 'bottom' | 'top' =
      spaceBelow < panelH && spaceAbove > spaceBelow ? 'top' : 'bottom';

    const rawTop =
      placement === 'bottom' ? rect.bottom + offset : rect.top - panelH - offset;
    const top = Math.max(margin, Math.min(rawTop, vh - panelH - margin));

    const rawLeft = align === 'end' ? rect.right - panelW : rect.left;
    const left = Math.max(margin, Math.min(rawLeft, vw - panelW - margin));

    setCoords({
      top,
      left,
      width: matchWidth ? rect.width : undefined,
      placement,
    });
  }, [anchorRef, panelRef, matchWidth, offset, align]);

  useLayoutEffect(() => {
    if (!open) return;
    update();
    const raf = requestAnimationFrame(update);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, update]);

  return coords;
}

function useDismissOnOutsideAndEscape(
  open: boolean,
  onClose: () => void,
  refs: React.RefObject<HTMLElement | null>[],
) {
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (refs.some((r) => r.current && r.current.contains(target))) return;
      onClose();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, onClose, refs]);
}

/* ============================================================================
 * 1. STUDIO POPUP (Portaled floating card triggered from any element)
 * ============================================================================ */

export function StudioPopup({
  trigger,
  children,
  title,
  align = 'start',
  className = 'w-[280px]',
  open: controlledOpen,
  onOpenChange,
}: {
  trigger: React.ReactNode;
  children: React.ReactNode | ((close: () => void) => React.ReactNode);
  title?: string;
  align?: 'start' | 'end';
  className?: string;
  open?: boolean;
  onOpenChange?: (next: boolean) => void;
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen ?? internalOpen;
  const setOpen = useCallback(
    (next: boolean) => {
      if (onOpenChange) onOpenChange(next);
      else setInternalOpen(next);
    },
    [onOpenChange],
  );

  const anchorRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const coords = useFloatingPosition(open, anchorRef, panelRef, { align, offset: 8 });
  useDismissOnOutsideAndEscape(open, () => setOpen(false), [anchorRef, panelRef]);

  return (
    <>
      <div
        ref={anchorRef}
        onClick={() => setOpen(!open)}
        className="inline-flex cursor-pointer"
      >
        {trigger}
      </div>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={panelRef}
                role="dialog"
                initial={{ opacity: 0, scale: 0.96, y: coords.placement === 'top' ? 6 : -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: coords.placement === 'top' ? 4 : -4 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  zIndex: 120,
                }}
                className={`${className} rounded-xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden origin-top`}
              >
                {title && (
                  <div className="px-3.5 py-2.5 bg-sidebar border-b border-border-hairline flex items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold tracking-wider uppercase text-on-surface-muted">
                      {title}
                    </span>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close popup"
                      className="w-5 h-5 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <div className="p-3.5">
                  {typeof children === 'function' ? children(() => setOpen(false)) : children}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </>
  );
}

/* ============================================================================
 * 2. STUDIO DROPDOWN (Non-default custom portaled select)
 * ============================================================================ */

export interface DropdownOption {
  value: string;
  label: string;
  description?: string;
  mono?: boolean;
  badge?: string;
}

export function StudioDropdown({
  value,
  onChange,
  options,
  placeholder = 'Select option...',
  searchable = false,
  disabled = false,
  ariaLabel,
  className = 'w-full',
  buttonClassName = '',
  align = 'start',
  size = 'md',
}: {
  value: string;
  onChange: (next: string) => void;
  options: (DropdownOption | string)[];
  placeholder?: string;
  searchable?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  className?: string;
  buttonClassName?: string;
  align?: 'start' | 'end';
  size?: 'sm' | 'md';
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);

  const normalized: DropdownOption[] = useMemo(
    () =>
      options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o)),
    [options],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return normalized;
    return normalized.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.description?.toLowerCase().includes(q),
    );
  }, [normalized, search]);

  const selected = normalized.find((o) => o.value === value);

  const anchorRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const coords = useFloatingPosition(open, anchorRef, panelRef, {
    matchWidth: true,
    offset: 5,
    align,
  });

  const close = useCallback(() => {
    setOpen(false);
    setSearch('');
  }, []);

  useDismissOnOutsideAndEscape(open, close, [anchorRef, panelRef]);

  useEffect(() => {
    if (!open) return;
    const idx = filtered.findIndex((o) => o.value === value);
    setActiveIdx(idx >= 0 ? idx : 0);
  }, [open, value, filtered]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => (i + 1) % Math.max(1, filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => (i - 1 + filtered.length) % Math.max(1, filtered.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const chosen = filtered[activeIdx];
      if (chosen) {
        onChange(chosen.value);
        close();
      }
    }
  };

  const heightCls = size === 'sm' ? 'h-8 px-2.5 text-[12px]' : 'h-9 px-3 text-[13px]';

  return (
    <div className={`relative ${className}`}>
      <button
        ref={anchorRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        disabled={disabled}
        onClick={() => !disabled && setOpen((v) => !v)}
        onKeyDown={handleKeyDown}
        className={`w-full ${heightCls} rounded-lg bg-sidebar border flex items-center justify-between gap-2 text-left transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
          open
            ? 'border-accent bg-surface-card'
            : 'border-border-strong hover:border-on-surface-subtle hover:bg-surface-card'
        } ${buttonClassName}`}
      >
        <span
          className={`truncate ${
            selected ? 'text-on-surface font-medium' : 'text-on-surface-subtle'
          } ${selected?.mono ? 'font-mono' : ''}`}
        >
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-on-surface-muted shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-on-surface' : ''
          }`}
        />
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                ref={panelRef}
                role="listbox"
                initial={{ opacity: 0, scale: 0.97, y: coords.placement === 'top' ? 5 : -5 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.97, y: coords.placement === 'top' ? 4 : -4 }}
                transition={{ duration: 0.14, ease: [0.22, 1, 0.36, 1] }}
                style={{
                  position: 'fixed',
                  top: coords.top,
                  left: coords.left,
                  minWidth: Math.max(coords.width ?? 160, 160),
                  zIndex: 120,
                }}
                className="rounded-xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden flex flex-col max-h-[300px]"
              >
                {(searchable || normalized.length > 7) && (
                  <div className="px-2.5 py-2 border-b border-border-hairline bg-sidebar flex items-center gap-2">
                    <Search className="w-3.5 h-3.5 text-on-surface-subtle shrink-0" />
                    <input
                      type="text"
                      autoFocus
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setActiveIdx(0);
                      }}
                      onKeyDown={handleKeyDown}
                      placeholder="Filter..."
                      className="w-full bg-transparent text-[12px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none"
                    />
                  </div>
                )}
                <div className="p-1.5 overflow-y-auto framern-scroll space-y-0.5">
                  {filtered.length === 0 ? (
                    <div className="py-5 text-center text-[12px] text-on-surface-subtle">
                      No options match
                    </div>
                  ) : (
                    filtered.map((opt, idx) => {
                      const isSelected = opt.value === value;
                      const isHighlighted = idx === activeIdx;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => setActiveIdx(idx)}
                          onClick={() => {
                            onChange(opt.value);
                            close();
                          }}
                          className={`w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-accent text-accent-ink font-semibold'
                              : isHighlighted
                              ? 'bg-surface-elevated text-on-surface'
                              : 'text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className={`text-[12px] truncate ${opt.mono ? 'font-mono' : ''}`}>
                              {opt.label}
                            </div>
                            {opt.description && (
                              <div
                                className={`text-[10px] truncate mt-0.5 ${
                                  isSelected ? 'opacity-80' : 'text-on-surface-subtle'
                                }`}
                              >
                                {opt.description}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {opt.badge && (
                              <span
                                className={`text-[9px] font-mono px-1.5 py-0.5 rounded border ${
                                  isSelected
                                    ? 'border-current/30 opacity-85'
                                    : 'border-border-hairline text-on-surface-subtle'
                                }`}
                              >
                                {opt.badge}
                              </span>
                            )}
                            {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}

/* ============================================================================
 * 3. STUDIO DATE PICKER (Custom monochrome calendar grid, portaled)
 * ============================================================================ */

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

function formatDateLabel(date: Date | null): string {
  if (!date) return 'Pick a date';
  return `${String(date.getDate()).padStart(2, '0')} ${MONTH_NAMES[date.getMonth()].slice(0, 3)} ${date.getFullYear()}`;
}

function CalendarPanel({
  value,
  onSelect,
  onClear,
}: {
  value: Date | null;
  onSelect: (date: Date) => void;
  onClear?: () => void;
}) {
  const initial = value ?? new Date();
  const [viewYear, setViewYear] = useState(initial.getFullYear());
  const [viewMonth, setViewMonth] = useState(initial.getMonth());

  const today = new Date();
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrev = new Date(viewYear, viewMonth, 0).getDate();

  const cells: { day: number; offset: -1 | 0 | 1 }[] = [];
  for (let i = firstDay - 1; i >= 0; i--) {
    cells.push({ day: daysInPrev - i, offset: -1 });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, offset: 0 });
  }
  while (cells.length < 42) {
    cells.push({ day: cells.length - firstDay - daysInMonth + 1, offset: 1 });
  }

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else setViewMonth((m) => m + 1);
  };

  return (
    <div className="w-[264px] select-none">
      <div className="flex items-center justify-between mb-3">
        <button
          type="button"
          onClick={prevMonth}
          aria-label="Previous month"
          className="w-7 h-7 rounded-md border border-border-hairline bg-sidebar hover:bg-surface-elevated flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <div className="text-[13px] font-semibold text-on-surface tracking-tight tabular-nums">
          {MONTH_NAMES[viewMonth]} {viewYear}
        </div>
        <button
          type="button"
          onClick={nextMonth}
          aria-label="Next month"
          className="w-7 h-7 rounded-md border border-border-hairline bg-sidebar hover:bg-surface-elevated flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-0.5 mb-1">
        {WEEKDAYS.map((w) => (
          <div
            key={w}
            className="h-6 flex items-center justify-center text-[10px] font-mono text-on-surface-subtle uppercase"
          >
            {w}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((cell, idx) => {
          const cellDate = new Date(viewYear, viewMonth + cell.offset, cell.day);
          const isSelected =
            value &&
            cellDate.getFullYear() === value.getFullYear() &&
            cellDate.getMonth() === value.getMonth() &&
            cellDate.getDate() === value.getDate();
          const isToday =
            cellDate.getFullYear() === today.getFullYear() &&
            cellDate.getMonth() === today.getMonth() &&
            cellDate.getDate() === today.getDate();
          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelect(cellDate)}
              className={`h-8 rounded-md text-[12px] font-mono tabular-nums flex items-center justify-center transition-colors cursor-pointer relative ${
                isSelected
                  ? 'bg-accent text-accent-ink font-semibold'
                  : cell.offset !== 0
                  ? 'text-on-surface-subtle/45 hover:bg-surface-elevated hover:text-on-surface-muted'
                  : isToday
                  ? 'bg-accent-muted text-on-surface border border-accent-border font-semibold'
                  : 'text-on-surface hover:bg-surface-elevated'
              }`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>

      <div className="mt-3 pt-2.5 border-t border-border-hairline flex items-center justify-between">
        <button
          type="button"
          onClick={() => onSelect(new Date())}
          className="text-[11px] font-medium text-accent hover:underline cursor-pointer"
        >
          Today
        </button>
        {onClear && (
          <button
            type="button"
            onClick={onClear}
            className="text-[11px] text-on-surface-subtle hover:text-on-surface cursor-pointer"
          >
            Clear
          </button>
        )}
      </div>
    </div>
  );
}

export function StudioDatePicker({
  value,
  onChange,
  placeholder = 'Select date...',
  className = 'w-full',
}: {
  value: Date | null;
  onChange: (next: Date | null) => void;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const coords = useFloatingPosition(open, anchorRef, panelRef, { offset: 6 });
  useDismissOnOutsideAndEscape(open, () => setOpen(false), [anchorRef, panelRef]);

  return (
    <div className={className}>
      <button
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full h-9 px-3 rounded-lg bg-sidebar border flex items-center justify-between gap-2 text-[13px] transition-colors cursor-pointer ${
          open ? 'border-accent bg-surface-card' : 'border-border-strong hover:border-on-surface-subtle'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calendar className="w-3.5 h-3.5 text-on-surface-muted shrink-0" />
          <span className={`font-mono text-[12px] truncate ${value ? 'text-on-surface' : 'text-on-surface-subtle'}`}>
            {value ? formatDateLabel(value) : placeholder}
          </span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-on-surface-subtle shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Date picker"
            style={{ position: 'fixed', top: coords.top, left: coords.left, zIndex: 120 }}
            className="p-3.5 rounded-xl bg-surface-card border border-border-strong shadow-2xl"
          >
            <CalendarPanel
              value={value}
              onSelect={(d) => {
                onChange(d);
                setOpen(false);
              }}
              onClear={() => {
                onChange(null);
                setOpen(false);
              }}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

/* ============================================================================
 * 4. STUDIO TIME PICKER (Dual-column custom selector, portaled)
 * ============================================================================ */

function TimeColumnsPanel({
  hour,
  minute,
  onChange,
}: {
  hour: number;
  minute: number;
  onChange: (h: number, m: number) => void;
}) {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = Array.from({ length: 12 }, (_, i) => i * 5);

  return (
    <div className="w-[186px] select-none">
      <div className="grid grid-cols-2 gap-1.5 mb-2 text-[10px] font-mono text-on-surface-subtle uppercase text-center">
        <span>Hour</span>
        <span>Minute</span>
      </div>
      <div className="grid grid-cols-2 gap-1.5 h-[196px]">
        <div className="overflow-y-auto framern-scroll pr-0.5 space-y-0.5 border border-border-hairline rounded-lg p-1 bg-sidebar">
          {hours.map((h) => {
            const active = h === hour;
            return (
              <button
                key={h}
                type="button"
                onClick={() => onChange(h, minute)}
                className={`w-full h-7 rounded text-[12px] font-mono tabular-nums flex items-center justify-center cursor-pointer transition-colors ${
                  active
                    ? 'bg-accent text-accent-ink font-semibold'
                    : 'text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface'
                }`}
              >
                {String(h).padStart(2, '0')}
              </button>
            );
          })}
        </div>
        <div className="overflow-y-auto framern-scroll pr-0.5 space-y-0.5 border border-border-hairline rounded-lg p-1 bg-sidebar">
          {minutes.map((m) => {
            const active = Math.abs(m - minute) < 3;
            return (
              <button
                key={m}
                type="button"
                onClick={() => onChange(hour, m)}
                className={`w-full h-7 rounded text-[12px] font-mono tabular-nums flex items-center justify-center cursor-pointer transition-colors ${
                  active
                    ? 'bg-accent text-accent-ink font-semibold'
                    : 'text-on-surface-muted hover:bg-surface-elevated hover:text-on-surface'
                }`}
              >
                {String(m).padStart(2, '0')}
              </button>
            );
          })}
        </div>
      </div>
      <div className="mt-2.5 pt-2 border-t border-border-hairline flex items-center justify-between">
        <button
          type="button"
          onClick={() => {
            const now = new Date();
            onChange(now.getHours(), Math.round(now.getMinutes() / 5) * 5 % 60);
          }}
          className="text-[11px] font-medium text-accent hover:underline cursor-pointer"
        >
          Now
        </button>
        <span className="font-mono text-[11px] text-on-surface tabular-nums">
          {String(hour).padStart(2, '0')}:{String(minute).padStart(2, '0')}
        </span>
      </div>
    </div>
  );
}

export function StudioTimePicker({
  value,
  onChange,
  className = 'w-full',
}: {
  value: string; // "HH:mm"
  onChange: (next: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [hh, mm] = value.split(':').map((n) => Number(n) || 0);
  const anchorRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const coords = useFloatingPosition(open, anchorRef, panelRef, { offset: 6 });
  useDismissOnOutsideAndEscape(open, () => setOpen(false), [anchorRef, panelRef]);

  return (
    <div className={className}>
      <button
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full h-9 px-3 rounded-lg bg-sidebar border flex items-center justify-between gap-2 text-[13px] transition-colors cursor-pointer ${
          open ? 'border-accent bg-surface-card' : 'border-border-strong hover:border-on-surface-subtle'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Clock className="w-3.5 h-3.5 text-on-surface-muted shrink-0" />
          <span className="font-mono text-[12px] text-on-surface tabular-nums">
            {String(hh).padStart(2, '0')}:{String(mm).padStart(2, '0')}
          </span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-on-surface-subtle shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Time picker"
            style={{ position: 'fixed', top: coords.top, left: coords.left, zIndex: 120 }}
            className="p-3 rounded-xl bg-surface-card border border-border-strong shadow-2xl"
          >
            <TimeColumnsPanel
              hour={hh}
              minute={mm}
              onChange={(h, m) =>
                onChange(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`)
              }
            />
          </div>,
          document.body,
        )}
    </div>
  );
}

/* ============================================================================
 * 5. STUDIO DATETIME PICKER (Unified Calendar + Time Columns, portaled)
 * ============================================================================ */

export function StudioDateTimePicker({
  value,
  onChange,
  className = 'w-full',
}: {
  value: Date;
  onChange: (next: Date) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const coords = useFloatingPosition(open, anchorRef, panelRef, { offset: 6 });
  useDismissOnOutsideAndEscape(open, () => setOpen(false), [anchorRef, panelRef]);

  const formatted = `${formatDateLabel(value)} · ${String(value.getHours()).padStart(2, '0')}:${String(value.getMinutes()).padStart(2, '0')}`;

  return (
    <div className={className}>
      <button
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full h-9 px-3 rounded-lg bg-sidebar border flex items-center justify-between gap-2 text-[13px] transition-colors cursor-pointer ${
          open ? 'border-accent bg-surface-card' : 'border-border-strong hover:border-on-surface-subtle'
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <Calendar className="w-3.5 h-3.5 text-on-surface-muted shrink-0" />
          <span className="font-mono text-[12px] text-on-surface tabular-nums truncate">
            {formatted}
          </span>
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-on-surface-subtle shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Date and time picker"
            style={{ position: 'fixed', top: coords.top, left: coords.left, zIndex: 120 }}
            className="rounded-xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="p-3.5 flex flex-col sm:flex-row gap-4">
              <CalendarPanel
                value={value}
                onSelect={(d) => {
                  const next = new Date(d);
                  next.setHours(value.getHours(), value.getMinutes(), 0, 0);
                  onChange(next);
                }}
              />
              <div className="w-px bg-border-hairline hidden sm:block" />
              <TimeColumnsPanel
                hour={value.getHours()}
                minute={value.getMinutes()}
                onChange={(h, m) => {
                  const next = new Date(value);
                  next.setHours(h, m, 0, 0);
                  onChange(next);
                }}
              />
            </div>
            <div className="px-3.5 py-2.5 bg-sidebar border-t border-border-hairline flex items-center justify-between gap-2">
              <span className="font-mono text-[11px] text-on-surface-muted tabular-nums">
                {formatted}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="h-7 px-3 rounded-md bg-accent text-accent-ink text-[11px] font-semibold cursor-pointer hover:opacity-90"
              >
                Apply
              </button>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}

/* ============================================================================
 * 6. STUDIO COLOR PICKER (Custom 2D HSV + Hue + Alpha + HEX + Swatches, portaled)
 * ============================================================================ */

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const clean = hex.replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return { h: 0, s: 0, v: 1 };
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let r = 0, g = 0, b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  const toHex = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function StudioColorPicker({
  value,
  onChange,
  alpha = 100,
  onAlphaChange,
  align = 'start',
  compact = false,
}: {
  value: string;
  onChange: (hex: string) => void;
  alpha?: number;
  onAlphaChange?: (alpha: number) => void;
  align?: 'start' | 'end';
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [hexDraft, setHexDraft] = useState(value.toUpperCase());

  const anchorRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const svRef = useRef<HTMLDivElement | null>(null);
  const coords = useFloatingPosition(open, anchorRef, panelRef, { align, offset: 6 });
  useDismissOnOutsideAndEscape(open, () => setOpen(false), [anchorRef, panelRef]);

  useEffect(() => {
    setHexDraft(value.toUpperCase());
    setHsv(hexToHsv(value));
  }, [value]);

  const updateFromSv = (clientX: number, clientY: number) => {
    const rect = svRef.current?.getBoundingClientRect();
    if (!rect) return;
    const s = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const v = Math.max(0, Math.min(1, 1 - (clientY - rect.top) / rect.height));
    const next = { ...hsv, s, v };
    setHsv(next);
    onChange(hsvToHex(next.h, next.s, next.v));
  };

  const handleSvPointerDown = (e: React.PointerEvent) => {
    updateFromSv(e.clientX, e.clientY);
    const onMove = (ev: PointerEvent) => updateFromSv(ev.clientX, ev.clientY);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const contrastInk = computeAccentInk(value);

  return (
    <>
      <button
        ref={anchorRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`h-8 ${compact ? 'px-2' : 'px-2.5'} rounded-lg bg-sidebar border flex items-center gap-2 cursor-pointer transition-colors ${
          open ? 'border-accent' : 'border-border-strong hover:border-on-surface-subtle'
        }`}
      >
        <span className="w-5 h-4 rounded-xs border border-border-strong checkerboard-sm overflow-hidden shrink-0 relative">
          <span
            className="absolute inset-0"
            style={{ backgroundColor: value, opacity: alpha / 100 }}
          />
        </span>
        <span className="font-mono text-[11px] text-on-surface uppercase tabular-nums">
          {value.toUpperCase()}
        </span>
        {onAlphaChange && !compact && (
          <span className="font-mono text-[10px] text-on-surface-subtle tabular-nums">
            {alpha}%
          </span>
        )}
      </button>

      {open &&
        createPortal(
          <div
            ref={panelRef}
            role="dialog"
            aria-label="Color picker"
            style={{ position: 'fixed', top: coords.top, left: coords.left, zIndex: 120 }}
            className="w-[264px] p-3.5 rounded-xl bg-surface-card border border-border-strong shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-wider uppercase text-on-surface-muted flex items-center gap-1.5">
                <Pipette className="w-3.5 h-3.5" />
                Colour Picker
              </span>
              <span
                className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-border-hairline"
                style={{ backgroundColor: value, color: contrastInk }}
              >
                AA Preview
              </span>
            </div>

            {/* 2D Saturation / Value Square */}
            <div
              ref={svRef}
              onPointerDown={handleSvPointerDown}
              className="w-full h-[140px] rounded-lg relative cursor-crosshair border border-border-strong overflow-hidden touch-none"
              style={{
                background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h}, 100%, 50%))`,
              }}
            >
              <span
                className="w-3.5 h-3.5 rounded-full border-2 border-white shadow absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
                style={{
                  left: `${hsv.s * 100}%`,
                  top: `${(1 - hsv.v) * 100}%`,
                  backgroundColor: value,
                }}
              />
            </div>

            {/* Hue Slider */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono text-on-surface-subtle">
                <span>HUE</span>
                <span className="tabular-nums">{Math.round(hsv.h)}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={hsv.h}
                onChange={(e) => {
                  const h = Number(e.target.value);
                  setHsv((prev) => ({ ...prev, h }));
                  onChange(hsvToHex(h, hsv.s, hsv.v));
                }}
                className="w-full h-3 rounded-full appearance-none cursor-pointer"
                style={{
                  background:
                    'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
                }}
              />
            </div>

            {/* Alpha Slider */}
            {onAlphaChange && (
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[10px] font-mono text-on-surface-subtle">
                  <span>ALPHA</span>
                  <span className="tabular-nums">{alpha}%</span>
                </div>
                <div className="relative h-3 rounded-full checkerboard-sm border border-border-hairline overflow-hidden">
                  <div
                    className="absolute inset-0 pointer-events-none"
                    style={{ background: `linear-gradient(to right, transparent, ${value})` }}
                  />
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={alpha}
                    onChange={(e) => onAlphaChange(Number(e.target.value))}
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* HEX Input */}
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono text-on-surface-subtle">HEX</span>
              <input
                type="text"
                value={hexDraft}
                onChange={(e) => {
                  const next = e.target.value.toUpperCase();
                  setHexDraft(next);
                  if (/^#[0-9A-F]{6}$/.test(next)) {
                    onChange(next);
                    setHsv(hexToHsv(next));
                  }
                }}
                className="flex-1 h-7 px-2 rounded bg-sidebar border border-border-strong font-mono text-[11px] text-on-surface focus:outline-none focus:border-accent"
              />
            </div>

            {/* Studio Swatches */}
            <div className="grid grid-cols-8 gap-1.5 pt-1 border-t border-border-hairline">
              {ACCENT_SWATCHES.map((sw) => {
                const active = sw.hex.toUpperCase() === value.toUpperCase();
                return (
                  <button
                    key={sw.hex}
                    type="button"
                    title={sw.label}
                    onClick={() => {
                      onChange(sw.hex);
                      setHsv(hexToHsv(sw.hex));
                    }}
                    className={`w-6 h-6 rounded-md border cursor-pointer transition-transform hover:scale-110 ${
                      active ? 'border-accent ring-1 ring-accent' : 'border-border-strong'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}

/* ============================================================================
 * 7. STUDIO ALERT (Bespoke inline alert banner)
 * ============================================================================ */

export function StudioAlert({
  tone = 'info',
  title,
  message,
  onClose,
  action,
}: {
  tone?: 'info' | 'success' | 'warning' | 'error';
  title: string;
  message?: string;
  onClose?: () => void;
  action?: React.ReactNode;
}) {
  const toneConfig = {
    info: {
      border: 'border-l-accent border-border-hairline',
      icon: <Info className="w-4 h-4 text-on-surface shrink-0 mt-0.5" />,
    },
    success: {
      border: 'border-l-success border-success/30',
      icon: <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />,
    },
    warning: {
      border: 'border-l-warning border-warning/30',
      icon: <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />,
    },
    error: {
      border: 'border-l-error border-error/30',
      icon: <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />,
    },
  }[tone];

  return (
    <div
      role="alert"
      className={`rounded-lg bg-surface-card border border-l-[3px] ${toneConfig.border} px-4 py-3 flex items-start justify-between gap-3`}
    >
      <div className="flex items-start gap-2.5 min-w-0">
        {toneConfig.icon}
        <div className="min-w-0">
          <div className="text-[13px] font-semibold text-on-surface">{title}</div>
          {message && (
            <p className="text-[12px] text-on-surface-muted mt-0.5 leading-relaxed">{message}</p>
          )}
          {action && <div className="mt-2">{action}</div>}
        </div>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Dismiss alert"
          className="text-on-surface-subtle hover:text-on-surface cursor-pointer shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

/* ============================================================================
 * 8. STUDIO MODAL (Portaled z-[140] modal shell)
 * ============================================================================ */

export function StudioModal({
  open,
  title,
  subtitle,
  icon,
  onClose,
  children,
  footer,
  maxWidth = 'max-w-[520px]',
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div
      className="fixed inset-0 z-[140] bg-black/75 flex items-center justify-center p-6 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} max-h-[88vh] rounded-xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden flex flex-col`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-sidebar border-b border-border-hairline flex items-start justify-between gap-4 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            {icon && (
              <div className="w-8 h-8 rounded-lg bg-surface-elevated border border-border-strong flex items-center justify-center shrink-0 text-on-surface">
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-on-surface leading-tight">{title}</h2>
              {subtitle && (
                <p className="text-[12px] text-on-surface-subtle mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-7 h-7 rounded-md flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer shrink-0"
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
      </div>
    </div>,
    document.body,
  );
}

/* ============================================================================
 * 9. STUDIO DIALOG (Portaled z-[160] confirmation dialog — replaces window.confirm)
 * ============================================================================ */

export function StudioDialog({
  open,
  title,
  description,
  tone = 'default',
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  tone?: 'default' | 'warning' | 'danger';
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const confirmClass =
    tone === 'danger'
      ? 'bg-error text-white hover:opacity-90'
      : tone === 'warning'
      ? 'bg-warning text-[#050505] hover:opacity-90'
      : 'bg-accent text-accent-ink hover:opacity-90';

  const icon =
    tone === 'danger' ? (
      <AlertCircle className="w-5 h-5 text-error" />
    ) : tone === 'warning' ? (
      <AlertTriangle className="w-5 h-5 text-warning" />
    ) : (
      <Info className="w-5 h-5 text-accent" />
    );

  return createPortal(
    <div
      className="fixed inset-0 z-[160] bg-black/80 flex items-center justify-center p-6 sm:p-8"
      role="alertdialog"
      aria-modal="true"
      aria-label={title}
      onClick={onCancel}
    >
      <div
        className="w-full max-w-[420px] rounded-xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 flex items-start gap-4">
          <div className="w-10 h-10 rounded-lg bg-sidebar border border-border-hairline flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-on-surface">{title}</h2>
            <p className="text-[12px] text-on-surface-muted mt-1.5 leading-relaxed">
              {description}
            </p>
          </div>
        </div>
        <div className="px-6 py-4 bg-sidebar border-t border-border-hairline flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="h-9 px-4 rounded-lg border border-border-strong bg-surface-card text-[12px] font-medium text-on-surface hover:bg-surface-elevated cursor-pointer"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`h-9 px-4 rounded-lg text-[12px] font-semibold cursor-pointer transition-opacity ${confirmClass}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
