import type { EffectOverlayKind } from './effectState';
import { draw3dOverlay } from './fx3d';
import { drawColorOverlay } from './fxOverlaysColor';
import { drawMotionOverlay } from './fxOverlaysMotion';
import { drawNoiseOverlay } from './fxOverlaysNoise';
import { drawPatternOverlay } from './fxOverlaysPattern';
import { drawStrokeOverlay } from './fxOverlaysStroke';
import { makeOverlayEnv, type PlacedOverlay } from './fxUtils';

export type { PlacedOverlay } from './fxUtils';

/** Overlays that may legitimately paint outside the layer bounds (glows, bolts, 3D shapes). */
const GROW_KINDS = new Set<EffectOverlayKind>([
  'outline',
  'glow',
  'edgeglow',
  'lightning',
  'lightsweep',
  'rays',
  'lensflare',
  'star',
  'particles',
  'prim3d',
  'tunnel',
  'fracture',
  'cracks',
  'glass',
  'collider',
  'longshadow',
  'kaleidoscope',
  'twirl',
  'swirl',
  'vortex',
  'bulge',
  'ripple',
  'radialblur',
  'zoomstreaks',
  'spinstreaks',
]);

const GROW_PX = 180;

/**
 * Renders every evaluated FX overlay of a frame onto a transparent canvas laid
 * over the stage preview. `overlays` carry layer-local rects in stage CSS pixels.
 */
export function renderEffectOverlays(
  canvas: HTMLCanvasElement,
  overlays: PlacedOverlay[],
  cssW: number,
  cssH: number,
  dpr = 1,
  timeSec = 0,
): void {
  const wCss = Math.max(1, cssW);
  const hCss = Math.max(1, cssH);
  const pxW = Math.max(1, Math.round(wCss * dpr));
  const pxH = Math.max(1, Math.round(hCss * dpr));
  if (canvas.width !== pxW) canvas.width = pxW;
  if (canvas.height !== pxH) canvas.height = pxH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pxW, pxH);
  if (!overlays.length) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  for (const placed of overlays) {
    const spec = placed.spec;
    const rect = placed.rect;
    if (!spec || !rect || !Number.isFinite(rect.x) || !Number.isFinite(rect.y)) continue;
    if (!Number.isFinite(rect.w) || !Number.isFinite(rect.h) || rect.w < 1 || rect.h < 1) continue;
    const rawA = typeof spec.alpha === 'number' && Number.isFinite(spec.alpha) ? spec.alpha : 1;
    if (rawA <= 0.004) continue;
    const grow = GROW_KINDS.has(spec.kind) ? GROW_PX : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(rect.x - grow, rect.y - grow, rect.w + grow * 2, rect.h + grow * 2);
    ctx.clip();
    ctx.translate(rect.x, rect.y);
    const env = makeOverlayEnv(ctx, spec, rect.w, rect.h, timeSec);
    let handled = drawColorOverlay(env);
    if (!handled) handled = drawStrokeOverlay(env);
    if (!handled) handled = drawPatternOverlay(env);
    if (!handled) handled = drawNoiseOverlay(env);
    if (!handled) handled = drawMotionOverlay(env);
    if (!handled) handled = draw3dOverlay(env);
    void handled;
    ctx.restore();
  }
}

/** Counts overlay specs grouped by renderer family (used for diagnostics/badges). */
export function describeOverlays(overlays: PlacedOverlay[]): { total: number; byKind: Record<string, number> } {
  const byKind: Record<string, number> = {};
  for (const o of overlays) {
    const k = o.spec.kind;
    byKind[k] = (byKind[k] ?? 0) + 1;
  }
  return { total: overlays.length, byKind };
}
