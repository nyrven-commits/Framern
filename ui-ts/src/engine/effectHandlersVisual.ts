import type { FxContext } from './effectState';
import { applyColorBlurHandlers } from './effectHandlersColor';
import { applyWarpHandlers } from './effectHandlersWarp';
import { applyDrawingHandlers } from './effectHandlersDrawing';

/** Visual effect categories: Color & Light, Blur, Distortion / Warp, Drawing & Edge. */
export function applyVisualEffectHandlers(ctx: FxContext): boolean {
  return applyColorBlurHandlers(ctx) || applyWarpHandlers(ctx) || applyDrawingHandlers(ctx);
}
