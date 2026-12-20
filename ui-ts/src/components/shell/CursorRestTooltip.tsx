import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'framer-motion';

const DWELL_MS = 3000;
const REST_TOLERANCE_PX = 5;
const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface TooltipInfo {
  target: HTMLElement;
  x: number;
  y: number;
  title: string;
  description?: string;
  shortcut?: string;
  category: string;
}

const INSPECTABLE_SELECTOR = [
  '[data-tip]',
  '[data-tip-title]',
  '[data-orig-title]',
  '[title]',
  'button',
  '[role="button"]',
  '[role="tab"]',
  '[role="switch"]',
  '[role="slider"]',
  '[role="option"]',
  '[role="radio"]',
  'a[href]',
  'input[type="range"]',
  'input[type="text"]',
  'input[type="search"]',
  'select',
  'textarea',
].join(', ');

function findInspectableTarget(raw: EventTarget | null): HTMLElement | null {
  if (!(raw instanceof Element)) return null;
  const el = raw.closest(INSPECTABLE_SELECTOR);
  if (!(el instanceof HTMLElement)) return null;
  if (el.getAttribute('data-tip-disabled') === 'true') return null;
  return el;
}

function splitTitleAndShortcut(raw: string): { text: string; shortcut?: string } {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  const match = trimmed.match(/^(.*?)\s*\(([^()]{1,20})\)\s*$/);
  if (match && match[1]) {
    const candidate = match[2].trim();
    const looksLikeShortcut =
      /^(Ctrl|Cmd|Alt|Shift|Space|Enter|Esc|Tab|Del|Backspace|[A-Z0-9]{1,2}|[A-Za-z]+\+[A-Za-z0-9+]+)$/i.test(
        candidate,
      );
    if (looksLikeShortcut) {
      return { text: match[1].trim(), shortcut: candidate };
    }
  }
  return { text: trimmed };
}

function inferCategory(el: HTMLElement): string {
  const explicit = el.getAttribute('data-tip-cat');
  if (explicit) return explicit;

  const dialog = el.closest('[role="dialog"]');
  if (dialog) return 'Dialog';

  const landmark = el.closest('aside, header, footer, nav, section[aria-label]');
  if (landmark) {
    const aria = landmark.getAttribute('aria-label');
    if (aria) return aria;
    if (landmark.tagName === 'ASIDE') return 'Sidebar';
    if (landmark.tagName === 'HEADER') return 'Toolbar';
    if (landmark.tagName === 'FOOTER') return 'Footer';
    if (landmark.tagName === 'NAV') return 'Navigation';
  }

  const role = el.getAttribute('role');
  if (role === 'switch') return 'Toggle';
  if (role === 'tab') return 'Tab';
  if (role === 'slider' || (el instanceof HTMLInputElement && el.type === 'range')) {
    return 'Parameter';
  }
  if (role === 'radio') return 'Option';
  if (el.tagName === 'A') return 'Link';
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
    return 'Input';
  }
  return 'Control';
}

function inferDescription(el: HTMLElement, titleText: string): string | undefined {
  const explicitTip = el.getAttribute('data-tip');
  if (explicitTip) return explicitTip;

  if (el instanceof HTMLInputElement) {
    if (el.type === 'range') {
      const min = el.min || '0';
      const max = el.max || '100';
      return `Range slider (${min} to ${max}). Current value: ${el.value}.`;
    }
    if (el.placeholder) {
      return el.placeholder;
    }
  }
  if (el instanceof HTMLTextAreaElement && el.placeholder) {
    return el.placeholder;
  }

  const role = el.getAttribute('role');
  if (role === 'switch') {
    const checked = el.getAttribute('aria-checked') === 'true';
    return `Switch is currently ${checked ? 'enabled' : 'disabled'}. Click to toggle.`;
  }
  if (role === 'tab') {
    const selected = el.getAttribute('aria-selected') === 'true';
    return selected ? 'Currently active section tab.' : `Switch view to ${titleText}.`;
  }

  const orig = el.getAttribute('data-orig-title') || el.getAttribute('title');
  const aria = el.getAttribute('aria-label');
  if (orig && aria && orig !== aria) {
    return splitTitleAndShortcut(orig).text;
  }

  if (titleText.length > 44) {
    return undefined;
  }

  return undefined;
}

function extractCleanText(el: HTMLElement): string {
  const clone = el.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('[aria-hidden="true"], kbd, svg').forEach((n) => n.remove());
  return (clone.textContent || '').replace(/\s+/g, ' ').trim();
}

function resolveElementInfo(
  el: HTMLElement,
  x: number,
  y: number,
): TooltipInfo | null {
  const explicitTitle = el.getAttribute('data-tip-title');
  const explicitTip = el.getAttribute('data-tip');
  const explicitShortcut = el.getAttribute('data-tip-shortcut') || undefined;
  const origTitle = el.getAttribute('data-orig-title') || el.getAttribute('title') || '';
  const ariaLabel = el.getAttribute('aria-label') || '';

  let rawLabel = explicitTitle || ariaLabel || origTitle;
  let shortcut = explicitShortcut;
  let description = explicitTip || undefined;

  if (!rawLabel) {
    const visibleText = extractCleanText(el);
    if (visibleText && visibleText.length <= 64) {
      rawLabel = visibleText;
    } else if (visibleText) {
      const heading = el.querySelector('h1, h2, h3, h4, strong');
      rawLabel = heading?.textContent?.trim() || `${visibleText.slice(0, 48)}…`;
    }
  }

  if (!rawLabel && el instanceof HTMLInputElement && el.placeholder) {
    rawLabel = el.placeholder;
  }

  if (!rawLabel) return null;

  const parsed = splitTitleAndShortcut(rawLabel);
  let title = parsed.text;
  if (!shortcut && parsed.shortcut) {
    shortcut = parsed.shortcut;
  }

  // If title came from a long descriptive native title attribute and there's no separate description,
  // elevate a short label if available or split cleanly at punctuation.
  if (!description && title.length > 50) {
    const visible = extractCleanText(el);
    if (visible && visible.length >= 2 && visible.length <= 36 && visible !== title) {
      description = title;
      title = visible;
    }
  }

  if (!description) {
    description = inferDescription(el, title);
  }

  if (description && description.trim() === title.trim()) {
    description = undefined;
  }

  return {
    target: el,
    x,
    y,
    title,
    description,
    shortcut,
    category: inferCategory(el),
  };
}

export function CursorRestTooltip({ disabled = false }: { disabled?: boolean }) {
  const [tooltip, setTooltip] = useState<TooltipInfo | null>(null);
  const [coords, setCoords] = useState<{ left: number; top: number; above: boolean }>({
    left: -9999,
    top: -9999,
    above: false,
  });

  const panelRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const targetRef = useRef<HTMLElement | null>(null);
  const restOriginRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastCoordsRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const stashedTitleElRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (disabled) {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      setTooltip(null);
      return;
    }

    const clearTimer = () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };

    const restoreTitle = (el: HTMLElement | null) => {
      if (!el) return;
      const orig = el.getAttribute('data-orig-title');
      if (orig !== null && !el.hasAttribute('title')) {
        el.setAttribute('title', orig);
      }
      el.removeAttribute('data-orig-title');
    };

    const suppressNativeTitle = (el: HTMLElement | null) => {
      if (stashedTitleElRef.current && stashedTitleElRef.current !== el) {
        restoreTitle(stashedTitleElRef.current);
        stashedTitleElRef.current = null;
      }
      if (!el) return;
      const titleOwner = el.closest('[title]') as HTMLElement | null;
      const targetWithTitle = el.hasAttribute('title') ? el : titleOwner;
      if (targetWithTitle && targetWithTitle.hasAttribute('title')) {
        const currentTitle = targetWithTitle.getAttribute('title');
        if (currentTitle) {
          targetWithTitle.setAttribute('data-orig-title', currentTitle);
          targetWithTitle.removeAttribute('title');
          stashedTitleElRef.current = targetWithTitle;
        }
      }
    };

    const scheduleDwell = (el: HTMLElement, x: number, y: number) => {
      clearTimer();
      timerRef.current = window.setTimeout(() => {
        if (!el.isConnected) return;
        const resolved = resolveElementInfo(el, x, y);
        if (resolved) {
          setTooltip(resolved);
        }
      }, DWELL_MS);
    };

    const dismiss = () => {
      clearTimer();
      setTooltip(null);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
      if (e.buttons !== 0) {
        dismiss();
        return;
      }

      lastCoordsRef.current = { x: e.clientX, y: e.clientY };
      const el = findInspectableTarget(e.target);
      suppressNativeTitle(el);

      if (!el) {
        targetRef.current = null;
        dismiss();
        return;
      }

      const dx = e.clientX - restOriginRef.current.x;
      const dy = e.clientY - restOriginRef.current.y;
      const movedFar = dx * dx + dy * dy > REST_TOLERANCE_PX * REST_TOLERANCE_PX;

      if (el !== targetRef.current || movedFar) {
        targetRef.current = el;
        restOriginRef.current = { x: e.clientX, y: e.clientY };
        setTooltip(null);
        scheduleDwell(el, e.clientX, e.clientY);
      }
    };

    const onPointerOut = (e: PointerEvent) => {
      if (!e.relatedTarget) {
        restoreTitle(stashedTitleElRef.current);
        stashedTitleElRef.current = null;
        targetRef.current = null;
        dismiss();
      }
    };

    const onInterrupt = () => {
      dismiss();
      if (targetRef.current) {
        const { x, y } = lastCoordsRef.current;
        restOriginRef.current = { x, y };
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true, capture: true });
    window.addEventListener('pointerout', onPointerOut, { passive: true, capture: true });
    window.addEventListener('pointerdown', onInterrupt, { passive: true, capture: true });
    window.addEventListener('wheel', onInterrupt, { passive: true, capture: true });
    window.addEventListener('scroll', onInterrupt, { passive: true, capture: true });
    window.addEventListener('keydown', onInterrupt, { passive: true, capture: true });
    window.addEventListener('blur', dismiss);

    return () => {
      clearTimer();
      restoreTitle(stashedTitleElRef.current);
      stashedTitleElRef.current = null;
      window.removeEventListener('pointermove', onPointerMove, { capture: true });
      window.removeEventListener('pointerout', onPointerOut, { capture: true });
      window.removeEventListener('pointerdown', onInterrupt, { capture: true });
      window.removeEventListener('wheel', onInterrupt, { capture: true });
      window.removeEventListener('scroll', onInterrupt, { capture: true });
      window.removeEventListener('keydown', onInterrupt, { capture: true });
      window.removeEventListener('blur', dismiss);
    };
  }, [disabled]);

  useLayoutEffect(() => {
    if (!tooltip) return;
    const margin = 12;
    const offsetX = 14;
    const offsetY = 18;
    const panelEl = panelRef.current;
    const width = panelEl?.offsetWidth || 260;
    const height = panelEl?.offsetHeight || 72;

    const vw = window.innerWidth;
    const vh = window.innerHeight;

    let left = tooltip.x + offsetX;
    if (left + width + margin > vw) {
      left = Math.max(margin, tooltip.x - width - 12);
    }

    let top = tooltip.y + offsetY;
    let above = false;
    if (top + height + margin > vh) {
      top = Math.max(margin, tooltip.y - height - 14);
      above = true;
    }

    setCoords({ left, top, above });
  }, [tooltip]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {tooltip && (
        <motion.div
          ref={panelRef}
          key={`${tooltip.title}-${tooltip.x}-${tooltip.y}`}
          role="tooltip"
          initial={{
            opacity: 0,
            y: coords.above ? 6 : -6,
            scale: 0.96,
          }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{
            opacity: 0,
            y: coords.above ? 4 : -4,
            scale: 0.97,
            transition: { duration: 0.12 },
          }}
          transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
          style={{
            position: 'fixed',
            top: coords.top,
            left: coords.left,
            zIndex: 260,
          }}
          className="pointer-events-none max-w-[296px] min-w-[184px] rounded-xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden select-none"
        >
          {/* Crisp top accent hairline */}
          <div
            aria-hidden="true"
            className="h-[2px] w-full"
            style={{
              background:
                'linear-gradient(90deg, var(--accent) 0%, color-mix(in srgb, var(--accent) 45%, transparent) 65%, transparent 100%)',
            }}
          />

          <div className="px-3.5 py-2.5 flex flex-col gap-1">
            {/* Category + Shortcut header */}
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-on-surface-subtle">
                <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" />
                {tooltip.category}
              </span>
              {tooltip.shortcut && (
                <kbd className="px-1.5 py-0.5 rounded bg-surface-elevated border border-border-strong font-mono text-[10px] text-on-surface leading-none shrink-0">
                  {tooltip.shortcut}
                </kbd>
              )}
            </div>

            {/* Element name */}
            <div className="text-[12.5px] font-semibold text-on-surface leading-snug">
              {tooltip.title}
            </div>

            {/* Description */}
            {tooltip.description && (
              <p className="text-[11.5px] text-on-surface-muted leading-relaxed">
                {tooltip.description}
              </p>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
