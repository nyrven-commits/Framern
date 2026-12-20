import { clamp, type FxContext } from './effectState';
import { applyProceduralHandlers } from './effectHandlersProcedural';
import { apply3DHandlers } from './effectHandlers3d';
import { applyTextHandlers } from './effectHandlersText';
import { applyMoveRepeatHandlers } from './effectHandlersMove';
import { applyMatteOtherHandlers } from './effectHandlersMatte';

/** Remaining categories: Procedural, 3D, Text, Move/Transform, Repeat, Matte/Key, Opacity, Other. */
export function applyMotionEffectHandlers(ctx: FxContext): boolean {
  return (
    applyProceduralHandlers(ctx) ||
    apply3DHandlers(ctx) ||
    applyTextHandlers(ctx) ||
    applyMoveRepeatHandlers(ctx) ||
    applyMatteOtherHandlers(ctx)
  );
}

/** Guarantees every catalog entry has a visible reaction even if a handler case is missing. */
export function applyCategoryFallback(ctx: FxContext): void {
  const st = ctx.state;
  const f = ctx.factor;
  const t = ctx.t;
  switch (ctx.category) {
    case 'Color & Light':
      st.brightnessMul *= clamp(1 + 0.1 * f, 0.2, 3);
      st.saturateMul *= clamp(1 + 0.12 * f, 0, 3);
      break;
    case 'Blur':
      st.blurPx += 2.5 * f;
      break;
    case 'Distortion / Warp':
      st.skewX += 4 * f;
      ctx.overlay({ kind: 'turbulence', alpha: clamp(0.3 * f, 0.05, 0.5) });
      break;
    case 'Drawing & Edge':
      st.contrastMul *= 1 + 0.1 * f;
      ctx.overlay({ kind: 'outline', color: '#000000', alpha: clamp(0.25 * f, 0.05, 0.45) });
      break;
    case 'Procedural':
      ctx.overlay({ kind: 'noise', alpha: clamp(0.25 * f, 0.05, 0.5) });
      break;
    case '3D':
      st.rotY += 12 * f;
      break;
    case 'Move / Transform':
      st.dx += Math.sin(t * 2) * 8 * f;
      st.dy += Math.cos(t * 2) * 6 * f;
      break;
    case 'Repeat':
      ctx.addCopy({ dx: 36 * f, dy: 0, rot: 0, opacity: 0.8 });
      ctx.addCopy({ dx: 72 * f, dy: 0, rot: 0, opacity: 0.6 });
      break;
    case 'Matte / Mask / Key':
      st.opacityMul *= clamp(1 - 0.1 * f, 0.1, 1);
      break;
    case 'Opacity / Visibility':
      st.opacityMul *= clamp(1 - 0.15 * f, 0.1, 1);
      break;
    case 'Text':
      st.letterSpacingPx += 2 * f;
      break;
    default:
      st.brightnessMul *= 1 + 0.06 * f;
      st.dx += Math.sin(t * 1.7) * 3 * f;
      break;
  }
}
