import React, { useEffect, useLayoutEffect, useRef } from 'react';
import type { PageId } from '../../types/project';
import { useTheme } from '../../context/ThemeContext';

const CURSOR_FLOW_PAGES: ReadonlySet<PageId> = new Set([
  'editor',
  'export',
  'advance-export',
]);

export function isCursorTransitionRoute(from: PageId, to: PageId): boolean {
  return from !== to && CURSOR_FLOW_PAGES.has(from) && CURSOR_FLOW_PAGES.has(to);
}

export interface PageTransitionState {
  id: number;
  from: PageId;
  to: PageId;
}

const TOTAL_DURATION_MS = 1500;
const CLEAR_START_MS = 30;
const CLEAR_END_MS = 690;
const SWAP_AT_MS = 715;
const ASSEMBLE_START_MS = 750;
const ASSEMBLE_END_MS = 1410;

const CURSOR_COUNT = 5;
const CURSOR_COLORS_DARK = [
  '#38bdf8',
  '#a78bfa',
  '#34d399',
  '#fbbf24',
  '#fb7185',
];
const CURSOR_COLORS_LIGHT = [
  '#0284c7',
  '#7c3aed',
  '#059669',
  '#d97706',
  '#e11d48',
];

interface ElementSnapshot {
  el: HTMLElement;
  rect: DOMRect;
  cx: number;
  cy: number;
  parentChrome: HTMLElement | null;
}

interface ChromeSpan {
  el: HTMLElement;
  firstStartMs: number;
  lastEndMs: number;
}

interface CursorTask {
  el: HTMLElement;
  rect: DOMRect;
  grabX: number;
  grabY: number;
  offX: number;
  offY: number;
  startMs: number;
  endMs: number;
  arcSign: number;
  arcAmp: number;
  orderIndex: number;
}

interface CursorPlan {
  cursorIndex: number;
  entryX: number;
  entryY: number;
  tasks: CursorTask[];
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function easeOutCubic(t: number): number {
  const k = 1 - t;
  return 1 - k * k * k;
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeOutQuint(t: number): number {
  const k = 1 - t;
  return 1 - k * k * k * k * k;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function quadBezier(
  p0x: number,
  p0y: number,
  p1x: number,
  p1y: number,
  p2x: number,
  p2y: number,
  t: number,
): [number, number] {
  const mt = 1 - t;
  return [
    mt * mt * p0x + 2 * mt * t * p1x + t * t * p2x,
    mt * mt * p0y + 2 * mt * t * p1y + t * t * p2y,
  ];
}

function isVisibleBox(el: HTMLElement, vw: number, vh: number): DOMRect | null {
  const style = window.getComputedStyle(el);
  if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return null;
  }
  const rect = el.getBoundingClientRect();
  if (rect.width < 28 || rect.height < 22) return null;
  if (rect.right <= 4 || rect.left >= vw - 4 || rect.bottom <= 4 || rect.top >= vh - 4) {
    return null;
  }
  return rect;
}

function collectTransitionElements(stage: HTMLElement): {
  items: ElementSnapshot[];
  chromeContainers: HTMLElement[];
} {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const viewportArea = vw * vh;
  const root = stage.firstElementChild as HTMLElement | null;
  if (!root) return { items: [], chromeContainers: [] };

  const collected: ElementSnapshot[] = [];
  const chromeSet = new Set<HTMLElement>();

  const isAtomic = (el: HTMLElement) => {
    const tag = el.tagName;
    return tag === 'BUTTON' || tag === 'INPUT' || tag === 'SELECT' || tag === 'CANVAS' || tag === 'SVG';
  };

  const walk = (node: HTMLElement, depth: number, nearestChrome: HTMLElement | null) => {
    const rect = isVisibleBox(node, vw, vh);
    if (!rect) return;

    const tag = node.tagName;
    const areaRatio = (rect.width * rect.height) / viewportArea;

    // Never grab the root viewport wrapper itself
    if (depth === 0) {
      Array.from(node.children).forEach((child) => {
        if (child instanceof HTMLElement) walk(child, depth + 1, null);
      });
      return;
    }

    const validChildren = Array.from(node.children).filter(
      (c): c is HTMLElement => c instanceof HTMLElement && isVisibleBox(c, vw, vh) !== null,
    );

    const isSurfaceContainer =
      tag === 'HEADER' ||
      tag === 'FOOTER' ||
      tag === 'ASIDE' ||
      tag === 'MAIN' ||
      tag === 'SECTION';

    const isCard =
      node.classList.contains('rounded-xl') ||
      node.classList.contains('aspect-video');

    // Recurse cleanly into large layout shells so each panel/card/control group moves individually
    const shouldRecurse =
      validChildren.length >= 1 &&
      !isAtomic(node) &&
      depth < 3 &&
      (areaRatio > 0.24 ||
        (depth === 1 && (tag === 'HEADER' || tag === 'FOOTER' || tag === 'MAIN')) ||
        (tag === 'MAIN' && validChildren.length >= 1));

    if (shouldRecurse && !(isCard && areaRatio <= 0.28)) {
      const nextChrome = isSurfaceContainer || isCard ? node : nearestChrome;
      if (isSurfaceContainer || isCard) {
        chromeSet.add(node);
      }
      validChildren.forEach((child) => walk(child, depth + 1, nextChrome));
      return;
    }

    // Keep individual pieces reasonably sized so every page yields ~8-14 distinct blocks
    collected.push({
      el: node,
      rect,
      cx: rect.left + rect.width * 0.5,
      cy: rect.top + rect.height * 0.45,
      parentChrome: nearestChrome,
    });
  };

  walk(root, 0, null);

  // If a very dense layout yields > 15 leaf elements, merge nothing and keep crisp visible priority order
  const items = collected.length > 15 ? collected.slice(0, 15) : collected;

  if (items.length === 0) {
    Array.from(root.children).forEach((child) => {
      if (child instanceof HTMLElement) {
        const rect = isVisibleBox(child, vw, vh);
        if (rect) {
          items.push({
            el: child,
            rect,
            cx: rect.left + rect.width * 0.5,
            cy: rect.top + rect.height * 0.5,
            parentChrome: null,
          });
        }
      }
    });
  }

  return { items, chromeContainers: Array.from(chromeSet) };
}

function getEdgeOrigin(index: number, vw: number, vh: number): [number, number] {
  const anchors: [number, number][] = [
    [-36, vh * 0.16],
    [vw + 36, vh * 0.22],
    [-36, vh * 0.68],
    [vw + 36, vh * 0.62],
    [vw * 0.48, vh + 36],
  ];
  return anchors[index % anchors.length];
}

function computeSweepOffset(rect: DOMRect, vw: number, vh: number, index: number): [number, number] {
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const distLeft = cx;
  const distRight = vw - cx;
  const distTop = cy;
  const distBottom = vh - cy;
  const minDist = Math.min(distLeft, distRight, distTop, distBottom);
  const drift = ((index % 3) - 1) * 26;

  if (minDist === distTop) return [drift, -(rect.height + 56)];
  if (minDist === distBottom) return [drift, rect.height + 56];
  if (minDist === distLeft) return [-(rect.width + 64), drift];
  return [rect.width + 64, drift];
}

function computeAssembleOffset(rect: DOMRect, vw: number, vh: number, index: number): [number, number] {
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const dx = cx - vw * 0.5;
  const dy = cy - vh * 0.5;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const pull = 38 + (index % 3) * 14;
  return [(dx / dist) * pull, (dy / dist) * pull + (rect.top < 120 ? -24 : 18)];
}

/**
 * Strictly sequential element-by-element scheduler:
 * Every element gets its OWN unique start timestamp staggered cleanly in order,
 * handed off smoothly across the multiplayer cursors like a relay — never all at once!
 */
function buildSequentialPlans(
  items: ElementSnapshot[],
  chromeContainers: HTMLElement[],
  phase: 'clear' | 'assemble',
  vw: number,
  vh: number,
): { plans: CursorPlan[]; chromeSpans: ChromeSpan[] } {
  const sorted = [...items].sort((a, b) => {
    const rowA = Math.round(a.rect.top / 52);
    const rowB = Math.round(b.rect.top / 52);
    if (phase === 'clear') {
      // Clear bottom-right back toward top-left smoothly (reverse reading order)
      if (rowA !== rowB) return rowB - rowA;
      return b.rect.left - a.rect.left;
    }
    // Assemble top-left down to bottom-right cleanly (reading order)
    if (rowA !== rowB) return rowA - rowB;
    return a.rect.left - b.rect.left;
  });

  const n = Math.max(1, sorted.length);
  const windowStart = phase === 'clear' ? CLEAR_START_MS : ASSEMBLE_START_MS;
  const windowEnd = phase === 'clear' ? CLEAR_END_MS : ASSEMBLE_END_MS;
  const totalWindow = windowEnd - windowStart;

  // Individual element glide stays lush and smooth while starts step one-by-one
  const itemDuration = clamp(
    phase === 'clear' ? Math.min(200, totalWindow * 0.34) : Math.min(230, totalWindow * 0.36),
    120,
    240,
  );
  const maxStaggerSpan = Math.max(0, totalWindow - itemDuration);
  const stepMs = n > 1 ? maxStaggerSpan / (n - 1) : 0;

  const plans: CursorPlan[] = Array.from({ length: CURSOR_COUNT }, (_, i) => {
    const [entryX, entryY] = getEdgeOrigin(i, vw, vh);
    return {
      cursorIndex: i,
      entryX,
      entryY,
      tasks: [],
    };
  });

  const chromeMap = new Map<HTMLElement, ChromeSpan>();
  chromeContainers.forEach((el) => {
    chromeMap.set(el, {
      el,
      firstStartMs: windowEnd,
      lastEndMs: windowStart,
    });
  });

  // Track when each cursor finishes its previous task so we always hand off to the freest cursor
  const cursorFreeAt = new Array<number>(CURSOR_COUNT).fill(0);

  sorted.forEach((item, idx) => {
    const startMs = windowStart + idx * stepMs;
    const endMs = Math.min(windowEnd, startMs + itemDuration);

    // Pick the cursor that has been idle longest (ensures smooth baton-passing with zero teleporting)
    let chosenIdx = idx % CURSOR_COUNT;
    let bestFree = Infinity;
    for (let c = 0; c < CURSOR_COUNT; c++) {
      if (cursorFreeAt[c] < bestFree) {
        bestFree = cursorFreeAt[c];
        chosenIdx = c;
      }
    }
    cursorFreeAt[chosenIdx] = endMs;

    const [offX, offY] =
      phase === 'clear'
        ? computeSweepOffset(item.rect, vw, vh, idx)
        : computeAssembleOffset(item.rect, vw, vh, idx);

    plans[chosenIdx].tasks.push({
      el: item.el,
      rect: item.rect,
      grabX: clamp(item.rect.left + Math.min(item.rect.width * 0.5, item.rect.width - 14), 16, vw - 16),
      grabY: clamp(item.rect.top + Math.min(item.rect.height * 0.42, item.rect.height - 14), 16, vh - 16),
      offX,
      offY,
      startMs,
      endMs,
      arcSign: idx % 2 === 0 ? 1 : -1,
      arcAmp: 22 + (idx % 3) * 14,
      orderIndex: idx,
    });

    // Propagate timing bounds up to enclosing structural container chrome
    let curr: HTMLElement | null = item.parentChrome;
    while (curr) {
      const span = chromeMap.get(curr);
      if (span) {
        span.firstStartMs = Math.min(span.firstStartMs, startMs);
        span.lastEndMs = Math.max(span.lastEndMs, endMs);
      }
      const parent = curr.parentElement;
      curr = parent && chromeMap.has(parent) ? parent : null;
    }
  });

  const chromeSpans = Array.from(chromeMap.values()).map((span) => {
    if (span.firstStartMs > span.lastEndMs) {
      return {
        ...span,
        firstStartMs: windowStart + totalWindow * 0.35,
        lastEndMs: windowEnd,
      };
    }
    return span;
  });

  return { plans, chromeSpans };
}

interface MultiplayerCursorTransitionProps {
  transition: PageTransitionState | null;
  activePage: PageId;
  onCommitPage: (page: PageId) => void;
  onComplete: () => void;
  children: React.ReactNode;
}

export function MultiplayerCursorTransition({
  transition,
  activePage,
  onCommitPage,
  onComplete,
  children,
}: MultiplayerCursorTransitionProps) {
  const { settings } = useTheme();
  const isLight = settings.themeMode === 'light';
  const cursorColors = isLight ? CURSOR_COLORS_LIGHT : CURSOR_COLORS_DARK;
  const strokeColor = isLight ? '#ffffff' : '#09090b';

  const stageRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const cursorRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frameRefs = useRef<(HTMLDivElement | null)[]>([]);

  const phaseRef = useRef<'idle' | 'clear' | 'swapping' | 'assemble'>('idle');
  const startTimeRef = useRef(0);
  const activeTransitionIdRef = useRef<number | null>(null);
  const committedRef = useRef(false);
  const rafRef = useRef<number>(0);
  const runningAnimsRef = useRef<Animation[]>([]);
  const touchedElsRef = useRef<HTMLElement[]>([]);
  const clearPlansRef = useRef<CursorPlan[]>([]);
  const assemblePlansRef = useRef<CursorPlan[]>([]);
  const lastCursorPosRef = useRef<[number, number][]>([]);
  const timeShiftRef = useRef(0);

  const onCommitPageRef = useRef(onCommitPage);
  const onCompleteRef = useRef(onComplete);
  onCommitPageRef.current = onCommitPage;
  onCompleteRef.current = onComplete;

  const cleanupTouchedElements = () => {
    runningAnimsRef.current.forEach((anim) => {
      try {
        anim.cancel();
      } catch {
        // Ignore already finished animations
      }
    });
    runningAnimsRef.current = [];
    touchedElsRef.current.forEach((el) => {
      el.style.removeProperty('opacity');
      el.style.removeProperty('transform');
      el.style.removeProperty('will-change');
      el.style.removeProperty('pointer-events');
      el.style.removeProperty('background-color');
      el.style.removeProperty('border-color');
    });
    touchedElsRef.current = [];
    if (stageRef.current) {
      stageRef.current.style.removeProperty('opacity');
    }
  };

  const resetOverlayNodes = () => {
    cursorRefs.current.forEach((node) => {
      if (!node) return;
      node.style.opacity = '0';
      node.style.transform = 'translate3d(-100px, -100px, 0)';
    });
    frameRefs.current.forEach((node) => {
      if (!node) return;
      node.style.opacity = '0';
    });
    if (gridRef.current) {
      gridRef.current.style.opacity = '0';
    }
  };

  const stopAll = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    cleanupTouchedElements();
    resetOverlayNodes();
    phaseRef.current = 'idle';
    activeTransitionIdRef.current = null;
    committedRef.current = false;
    timeShiftRef.current = 0;
  };

  const beginAssemblePhase = () => {
    const stage = stageRef.current;
    if (!stage) return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const elapsedNow = performance.now() - startTimeRef.current;

    const { items, chromeContainers } = collectTransitionElements(stage);
    const { plans, chromeSpans } = buildSequentialPlans(
      items,
      chromeContainers,
      'assemble',
      vw,
      vh,
    );
    assemblePlansRef.current = plans;

    runningAnimsRef.current.forEach((a) => {
      try {
        a.cancel();
      } catch {
        // Ignore
      }
    });
    runningAnimsRef.current = [];
    touchedElsRef.current = [];

    const timeShift = Math.max(0, elapsedNow + 10 - ASSEMBLE_START_MS);
    timeShiftRef.current = timeShift;

    // Bring each parent container's border/bg in right as its own first element lands
    chromeSpans.forEach((span) => {
      const cs = window.getComputedStyle(span.el);
      const bg = cs.backgroundColor;
      const border = cs.borderColor;
      touchedElsRef.current.push(span.el);
      span.el.style.backgroundColor = 'transparent';
      span.el.style.borderColor = 'transparent';
      const anim = span.el.animate(
        [
          { backgroundColor: 'transparent', borderColor: 'transparent' },
          { backgroundColor: bg, borderColor: border },
        ],
        {
          delay: Math.max(0, span.firstStartMs + timeShift - elapsedNow + 35),
          duration: 240,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          fill: 'forwards',
        },
      );
      runningAnimsRef.current.push(anim);
    });

    // Stage all destination elements hidden first, then animate each strictly one-by-one
    plans.forEach((plan) => {
      plan.tasks.forEach((task) => {
        if (timeShift > 0) {
          task.startMs += timeShift;
          task.endMs += timeShift;
        }
        const el = task.el;
        touchedElsRef.current.push(el);
        el.style.willChange = 'transform, opacity';
        el.style.opacity = '0';
        el.style.transform = `translate3d(${task.offX.toFixed(1)}px, ${task.offY.toFixed(1)}px, 0) scale(0.94)`;

        const delay = Math.max(0, task.startMs - elapsedNow);
        const duration = Math.max(120, task.endMs - task.startMs);

        const anim = el.animate(
          [
            {
              opacity: 0,
              transform: `translate3d(${task.offX.toFixed(1)}px, ${task.offY.toFixed(1)}px, 0) scale(0.94)`,
            },
            {
              opacity: 1,
              transform: 'translate3d(0px, 0px, 0) scale(1)',
            },
          ],
          {
            delay,
            duration,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'forwards',
          },
        );
        runningAnimsRef.current.push(anim);
      });
    });

    stage.style.opacity = '1';
    phaseRef.current = 'assemble';
  };

  useLayoutEffect(() => {
    if (!transition) return;
    if (phaseRef.current === 'swapping' && activePage === transition.to) {
      beginAssemblePhase();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activePage, transition]);

  useEffect(() => {
    if (!transition) {
      if (phaseRef.current !== 'idle') stopAll();
      return;
    }

    if (activeTransitionIdRef.current === transition.id) return;
    activeTransitionIdRef.current = transition.id;
    committedRef.current = false;
    phaseRef.current = 'clear';

    const stage = stageRef.current;
    if (!stage) {
      onCommitPageRef.current(transition.to);
      onCompleteRef.current();
      return;
    }

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    startTimeRef.current = performance.now();

    const { items: sourceItems, chromeContainers: sourceChrome } = collectTransitionElements(stage);
    const { plans: clearPlans, chromeSpans } = buildSequentialPlans(
      sourceItems,
      sourceChrome,
      'clear',
      vw,
      vh,
    );
    clearPlansRef.current = clearPlans;

    lastCursorPosRef.current = Array.from({ length: CURSOR_COUNT }, (_, i) =>
      getEdgeOrigin(i, vw, vh),
    );

    touchedElsRef.current = [];
    runningAnimsRef.current = [];

    // Dissolve each parent container's chrome only as its OWN last child leaves
    chromeSpans.forEach((span) => {
      const cs = window.getComputedStyle(span.el);
      touchedElsRef.current.push(span.el);
      const fadeStart = Math.max(CLEAR_START_MS, span.lastEndMs - 140);
      const fadeDur = Math.max(120, Math.min(200, CLEAR_END_MS - fadeStart));
      const anim = span.el.animate(
        [
          { backgroundColor: cs.backgroundColor, borderColor: cs.borderColor },
          { backgroundColor: 'transparent', borderColor: 'transparent' },
        ],
        {
          delay: fadeStart,
          duration: fadeDur,
          easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
          fill: 'forwards',
        },
      );
      runningAnimsRef.current.push(anim);
    });

    // Clear each real source element cleanly one-by-one
    clearPlans.forEach((plan) => {
      plan.tasks.forEach((task) => {
        const el = task.el;
        touchedElsRef.current.push(el);
        el.style.willChange = 'transform, opacity';
        el.style.pointerEvents = 'none';

        const delay = Math.max(0, task.startMs);
        const duration = Math.max(120, task.endMs - task.startMs);

        const anim = el.animate(
          [
            {
              opacity: 1,
              transform: 'translate3d(0px, 0px, 0) scale(1)',
            },
            {
              opacity: 0.94,
              transform: 'translate3d(0px, 0px, 0) scale(0.95)',
              offset: 0.22,
            },
            {
              opacity: 0,
              transform: `translate3d(${task.offX.toFixed(1)}px, ${task.offY.toFixed(1)}px, 0) scale(0.88)`,
            },
          ],
          {
            delay,
            duration,
            easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
            fill: 'forwards',
          },
        );
        runningAnimsRef.current.push(anim);
      });
    });

    const tick = (now: number) => {
      const elapsed = now - startTimeRef.current;

      // Subtle architectural dot grid visible across the clean empty artboard moment
      if (gridRef.current) {
        let gridAlpha = 0;
        if (elapsed < CLEAR_END_MS) {
          gridAlpha = easeInOutCubic(clamp(elapsed / CLEAR_END_MS, 0, 1)) * 0.6;
        } else if (elapsed < ASSEMBLE_START_MS + 180) {
          gridAlpha = 0.6;
        } else {
          const outT = clamp((elapsed - (ASSEMBLE_START_MS + 180)) / 520, 0, 1);
          gridAlpha = (1 - easeOutCubic(outT)) * 0.6;
        }
        gridRef.current.style.opacity = gridAlpha.toFixed(3);
      }

      if (elapsed >= CLEAR_END_MS && !committedRef.current) {
        committedRef.current = true;
        phaseRef.current = 'swapping';
        if (stageRef.current) {
          stageRef.current.style.opacity = '0';
        }
        onCommitPageRef.current(transition.to);
      }

      const isClearing = phaseRef.current === 'clear' || (phaseRef.current === 'swapping' && elapsed < SWAP_AT_MS);
      const isSwappingWait = phaseRef.current === 'swapping';
      const activePlans = phaseRef.current === 'assemble' ? assemblePlansRef.current : clearPlansRef.current;

      for (let i = 0; i < CURSOR_COUNT; i++) {
        const cursorEl = cursorRefs.current[i];
        const frameEl = frameRefs.current[i];
        const plan = activePlans[i];
        if (!cursorEl) continue;

        if (isSwappingWait) {
          const prev = lastCursorPosRef.current[i] ?? getEdgeOrigin(i, vw, vh);
          cursorEl.style.opacity = '1';
          cursorEl.style.transform = `translate3d(${prev[0].toFixed(1)}px, ${prev[1].toFixed(1)}px, 0) scale(1)`;
          if (frameEl) frameEl.style.opacity = '0';
          continue;
        }

        if (!plan || plan.tasks.length === 0) {
          cursorEl.style.opacity = '0';
          if (frameEl) frameEl.style.opacity = '0';
          continue;
        }

        const [entryX, entryY] = getEdgeOrigin(i, vw, vh);
        let x = lastCursorPosRef.current[i]?.[0] ?? entryX;
        let y = lastCursorPosRef.current[i]?.[1] ?? entryY;
        let scale = 1;
        let rotate = 0;
        let opacity = 1;

        let frameVisible = false;
        let frameX = 0;
        let frameY = 0;
        let frameW = 0;
        let frameH = 0;
        let frameOpacity = 0;
        let frameDashed = false;

        const tasks = plan.tasks;
        const first = tasks[0];
        const last = tasks[tasks.length - 1];

        if (isClearing) {
          opacity = clamp(elapsed / 80, 0, 1);

          if (elapsed < first.startMs) {
            const t = easeOutQuint(clamp(elapsed / Math.max(40, first.startMs), 0, 1));
            const mx = (entryX + first.grabX) * 0.5;
            const my = (entryY + first.grabY) * 0.5 - first.arcAmp * first.arcSign;
            [x, y] = quadBezier(entryX, entryY, mx, my, first.grabX, first.grabY, t);
            rotate = lerp(first.arcSign * -8, 0, t);
          } else if (elapsed > last.endMs) {
            const restX = clamp(last.grabX * 0.72 + vw * 0.14, 48, vw - 48);
            const restY = clamp(last.grabY * 0.72 + vh * 0.14, 48, vh - 48);
            const t = easeOutCubic(clamp((elapsed - last.endMs) / 140, 0, 1));
            x = lerp(last.grabX + last.offX * 0.2, restX, t);
            y = lerp(last.grabY + last.offY * 0.2, restY, t);
            scale = lerp(0.92, 1, t);
          } else {
            for (let k = 0; k < tasks.length; k++) {
              const task = tasks[k];
              if (elapsed >= task.startMs && elapsed <= task.endMs) {
                const localT = clamp((elapsed - task.startMs) / (task.endMs - task.startMs), 0, 1);
                const sweepT = easeInCubic(clamp((localT - 0.12) / 0.88, 0, 1));
                x = task.grabX + task.offX * sweepT * 0.24;
                y = task.grabY + task.offY * sweepT * 0.24;
                scale = localT < 0.22 ? lerp(1, 0.84, localT / 0.22) : lerp(0.84, 0.96, (localT - 0.22) / 0.78);
                rotate = sweepT * task.arcSign * 6;

                frameVisible = true;
                frameDashed = false;
                frameX = task.rect.left + task.offX * sweepT * 0.3;
                frameY = task.rect.top + task.offY * sweepT * 0.3;
                frameW = task.rect.width;
                frameH = task.rect.height;
                frameOpacity = localT < 0.18 ? (localT / 0.18) * 0.65 : (1 - localT) * 0.65;
                break;
              }
              const nextTask = tasks[k + 1];
              if (nextTask && elapsed > task.endMs && elapsed < nextTask.startMs) {
                const t = easeInOutCubic(
                  clamp((elapsed - task.endMs) / Math.max(16, nextTask.startMs - task.endMs), 0, 1),
                );
                const sx = task.grabX + task.offX * 0.24;
                const sy = task.grabY + task.offY * 0.24;
                const mx = (sx + nextTask.grabX) * 0.5;
                const my = (sy + nextTask.grabY) * 0.5 + task.arcSign * task.arcAmp;
                [x, y] = quadBezier(sx, sy, mx, my, nextTask.grabX, nextTask.grabY, t);
                break;
              }
            }
          }
          lastCursorPosRef.current[i] = [x, y];
        } else {
          const prevPos = lastCursorPosRef.current[i] ?? [entryX, entryY];

          const shiftedAssembleEnd = ASSEMBLE_END_MS + timeShiftRef.current;
          const shiftedTotalEnd = TOTAL_DURATION_MS + timeShiftRef.current;
          if (elapsed >= shiftedAssembleEnd) {
            const exitT = easeInCubic(
              clamp((elapsed - shiftedAssembleEnd) / Math.max(40, shiftedTotalEnd - shiftedAssembleEnd), 0, 1),
            );
            x = lerp(last.grabX, entryX, exitT);
            y = lerp(last.grabY, entryY, exitT);
            opacity = 1 - exitT;
          } else if (elapsed < first.startMs) {
            const t = easeOutCubic(clamp((elapsed - SWAP_AT_MS) / Math.max(30, first.startMs - SWAP_AT_MS), 0, 1));
            const targetX = first.grabX + first.offX * 0.65;
            const targetY = first.grabY + first.offY * 0.65;
            const mx = (prevPos[0] + targetX) * 0.5;
            const my = (prevPos[1] + targetY) * 0.5 - first.arcAmp * first.arcSign * 0.5;
            [x, y] = quadBezier(prevPos[0], prevPos[1], mx, my, targetX, targetY, t);
          } else {
            for (let k = 0; k < tasks.length; k++) {
              const task = tasks[k];
              if (elapsed >= task.startMs && elapsed <= task.endMs) {
                const localT = clamp((elapsed - task.startMs) / (task.endMs - task.startMs), 0, 1);
                const dropT = easeOutQuint(localT);
                x = task.grabX + task.offX * (1 - dropT) * 0.65;
                y = task.grabY + task.offY * (1 - dropT) * 0.65;
                if (localT > 0.72) {
                  const tap = (localT - 0.72) / 0.28;
                  scale = tap < 0.45 ? lerp(1, 0.85, tap / 0.45) : lerp(0.85, 1, (tap - 0.45) / 0.55);
                } else {
                  scale = 0.96;
                }
                rotate = (1 - dropT) * task.arcSign * -5;

                frameVisible = true;
                frameDashed = true;
                frameX = task.rect.left;
                frameY = task.rect.top;
                frameW = task.rect.width;
                frameH = task.rect.height;
                frameOpacity = localT < 0.18 ? (localT / 0.18) * 0.55 : (1 - localT) * 0.55;
                break;
              }
              const nextTask = tasks[k + 1];
              if (nextTask && elapsed > task.endMs && elapsed < nextTask.startMs) {
                const t = easeInOutCubic(
                  clamp((elapsed - task.endMs) / Math.max(16, nextTask.startMs - task.endMs), 0, 1),
                );
                const targetX = nextTask.grabX + nextTask.offX * 0.65;
                const targetY = nextTask.grabY + nextTask.offY * 0.65;
                const mx = (task.grabX + targetX) * 0.5;
                const my = (task.grabY + targetY) * 0.5 - task.arcSign * task.arcAmp * 0.7;
                [x, y] = quadBezier(task.grabX, task.grabY, mx, my, targetX, targetY, t);
                break;
              }
            }
          }
        }

        cursorEl.style.opacity = opacity.toFixed(3);
        cursorEl.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)}) rotate(${rotate.toFixed(2)}deg)`;

        if (frameEl) {
          if (frameVisible && frameOpacity > 0.01) {
            frameEl.style.opacity = frameOpacity.toFixed(3);
            frameEl.style.transform = `translate3d(${frameX.toFixed(1)}px, ${frameY.toFixed(1)}px, 0)`;
            frameEl.style.width = `${Math.max(0, frameW).toFixed(1)}px`;
            frameEl.style.height = `${Math.max(0, frameH).toFixed(1)}px`;
            frameEl.style.borderStyle = frameDashed ? 'dashed' : 'solid';
          } else {
            frameEl.style.opacity = '0';
          }
        }
      }

      if (elapsed >= TOTAL_DURATION_MS + timeShiftRef.current) {
        stopAll();
        onCompleteRef.current();
        return;
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      stopAll();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transition?.id]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-canvas">
      <div
        ref={stageRef}
        className={`h-full w-full ${transition ? 'pointer-events-none' : ''}`}
      >
        {children}
      </div>

      <div
        className="fixed inset-0 z-[260] pointer-events-none overflow-hidden"
        aria-hidden="true"
        style={{ display: transition ? 'block' : 'none' }}
      >
        <div
          ref={gridRef}
          className="absolute inset-0 opacity-0"
          style={{
            backgroundImage: isLight
              ? 'radial-gradient(rgba(9, 9, 11, 0.16) 1px, transparent 1px)'
              : 'radial-gradient(rgba(255, 255, 255, 0.12) 1px, transparent 1px)',
            backgroundSize: '28px 28px',
          }}
        />

        {Array.from({ length: CURSOR_COUNT }).map((_, i) => (
          <div
            key={`frame-${i}`}
            ref={(el) => {
              frameRefs.current[i] = el;
            }}
            className="absolute top-0 left-0 rounded-lg border opacity-0 will-change-[transform,opacity]"
            style={{
              borderColor: cursorColors[i],
            }}
          >
            <span
              className="absolute -top-[2.5px] -left-[2.5px] w-[5px] h-[5px]"
              style={{ backgroundColor: cursorColors[i] }}
            />
            <span
              className="absolute -top-[2.5px] -right-[2.5px] w-[5px] h-[5px]"
              style={{ backgroundColor: cursorColors[i] }}
            />
            <span
              className="absolute -bottom-[2.5px] -left-[2.5px] w-[5px] h-[5px]"
              style={{ backgroundColor: cursorColors[i] }}
            />
            <span
              className="absolute -bottom-[2.5px] -right-[2.5px] w-[5px] h-[5px]"
              style={{ backgroundColor: cursorColors[i] }}
            />
          </div>
        ))}

        {Array.from({ length: CURSOR_COUNT }).map((_, i) => (
          <div
            key={`cursor-${i}`}
            ref={(el) => {
              cursorRefs.current[i] = el;
            }}
            className="absolute top-0 left-0 opacity-0 origin-[4px_3px] will-change-[transform,opacity]"
          >
            <svg
              width="22"
              height="24"
              viewBox="0 0 22 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M3.2 2.4L19.1 10.6C19.8 10.95 19.68 11.98 18.92 12.16L11.75 13.86C11.4 13.94 11.12 14.2 11.01 14.54L8.72 21.45C8.48 22.19 7.45 22.24 7.14 21.52L2.12 3.38C1.92 2.66 2.54 2.06 3.2 2.4Z"
                fill={cursorColors[i]}
                stroke={strokeColor}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        ))}
      </div>
    </div>
  );
}
