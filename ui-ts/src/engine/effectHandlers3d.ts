import { clamp, type FxContext } from './effectState';

function prim3d(ctx: FxContext, shape: number, defRotX: number, defRotY: number, extras: Record<string, number> = {}, color?: string): void {
  const f = ctx.factor;
  const rotX = ctx.n('rotX', defRotX);
  const rotY = ctx.n('rotY', defRotY);
  const rotZ = ctx.n('rotZ', 0);
  ctx.state.rotX += clamp(rotX, -360, 360) * 0.1 * f;
  ctx.state.rotY += clamp(rotY, -360, 360) * 0.16 * f;
  ctx.state.dRotation += clamp(rotZ, -360, 360) * 0.1 * f;
  const pos = ctx.pt('position', [0, 0]);
  ctx.overlay({
    kind: 'prim3d',
    color,
    alpha: clamp(0.3 * f + 0.14, 0.12, 0.62),
    x: pos[0],
    y: pos[1],
    params: {
      shape,
      rotX,
      rotY,
      rotZ,
      scale: ctx.n('scale', 1),
      perspective: ctx.n('perspective', 0.5),
      shading: ctx.n('shading', 0.6),
      shine: ctx.n('shine', 0.3),
      light: ctx.n('light', 135),
      lighting: ctx.choice('lighting', 0),
      ...extras,
    },
    style: ctx.choice('style', 0),
  });
}

/** 3D handlers (21 AbsentMotion effects). */
export function apply3DHandlers(ctx: FxContext): boolean {
  const st = ctx.state;
  const f = ctx.factor;
  const t = ctx.t;

  switch (ctx.slug) {
    case 'pagecurl': {
      const pr = clamp(ctx.n('progress', 0.5), 0, 1);
      st.rotY += pr * 34 * f;
      st.dx += pr * 26 * f;
      st.skewY += pr * 6 * f;
      st.skewX -= pr * 4 * f;
      ctx.overlay({ kind: 'prim3d', color: ctx.s('backColor', '#888888'), alpha: clamp(0.16 + pr * 0.46, 0.1, 0.66) * Math.min(1, f), params: { shape: 0, curl: 1, progress: pr, radius: ctx.n('radius', 0.1), angle: ctx.n('angle', 38), shine: ctx.n('shine', 1), shadow: ctx.n('shadow', 0.8), backAlpha: ctx.n('backAlpha', 1), roll: ctx.choice('roll', 0), frontShadow: ctx.n('frontShadow', 1) }, style: ctx.choice('style', 0) });
      return true;
    }
    case 'scatter3d': {
      const rotX = ctx.n('rotX', 0);
      const rotY = ctx.n('rotY', 0);
      const rotZ = ctx.n('rotZ', 0);
      const spin = ctx.n('spin', 0);
      const twist = ctx.n('twist', 0);
      st.rotY += clamp(rotY, -360, 360) * 0.14 * f;
      st.rotX += clamp(rotX, -360, 360) * 0.1 * f;
      ctx.overlay({ kind: 'scatter3d', alpha: clamp(0.32 * f + 0.12, 0.1, 0.62), params: { shape: ctx.choice('shape', 0), spacing: ctx.n('spacing', 24), size: ctx.n('size', 0.8), depth: ctx.n('depth', 1), depthSpacing: ctx.n('depthSpacing', 24), scatter: ctx.n('scatter', 0), seed: ctx.n('seed', 0), spin, rotX, rotY, rotZ, axis: ctx.choice('axis', 1), twist, perspective: ctx.n('perspective', 0.5), light: ctx.n('light', 135), intensity: ctx.n('intensity', 1), shading: ctx.n('shading', 0.6) } });
      return true;
    }
    case 'fracture3d': {
      const pr = clamp(ctx.n('progress', 0), 0, 1);
      const imp = ctx.pt('impact', [0, 0]);
      st.rotY += pr * 22 * f;
      st.dRotation += pr * 8 * f;
      ctx.overlay({ kind: 'fracture', alpha: clamp(0.26 + pr * 0.42, 0.1, 0.68) * Math.min(1, f), x: imp[0], y: imp[1], params: { progress: pr, pieces: ctx.n('pieces', 40), seed: ctx.n('seed', 0), force: ctx.n('force', 300), spread: ctx.n('spread', 1), direction: ctx.n('direction', 0), gravity: ctx.n('gravity', 100), spin: ctx.n('spin', 180), depthPush: ctx.n('depthPush', 150), thickness: ctx.n('thickness', 4), light: ctx.n('light', 135), intensity: ctx.n('intensity', 1), fade: ctx.n('fade', 1) } });
      return true;
    }
    case 'cube':
      prim3d(ctx, 3, 0, 0, { edge: ctx.n('edge', 1), alight: ctx.choice('alight', 1), alZ: ctx.n('alZ', 600) });
      return true;
    case 'box':
      prim3d(ctx, 4, -20, -35, { width: ctx.n('width', 0.75), height: ctx.n('height', 0.75), depth: ctx.n('depth', 0.4), smoothing: ctx.n('smoothing', 0.15), ambient: ctx.n('ambient', 0.03), lightHeight: ctx.n('lightHeight', 3), glossiness: ctx.n('glossiness', 15) });
      return true;
    case 'hollowbox':
      prim3d(ctx, 5, -28, -35, { width: ctx.n('width', 0.7), height: ctx.n('height', 0.7), depth: ctx.n('depth', 0.7), thickness: ctx.n('thickness', 0.06), smoothing: ctx.n('smoothing', 0.15), hollow: 1 }, ctx.s('interior', '#3d4152'));
      return true;
    case 'cylinder':
      prim3d(ctx, 6, -20, -35, { radius: ctx.n('radius', 0.6), height: ctx.n('height', 0.85), smoothing: ctx.n('smoothing', 0.15) });
      return true;
    case 'ellipsoid':
      prim3d(ctx, 7, -15, 0, { radius: ctx.n('radius', 0.8), squeezeRatio: ctx.n('squeezeRatio', 1), flattenRatio: ctx.n('flattenRatio', 1) });
      return true;
    case 'torus':
      prim3d(ctx, 8, -35, -20, { radius: ctx.n('radius', 0.62), thickness: ctx.n('thickness', 0.28) });
      return true;
    case 'ring':
      prim3d(ctx, 9, 0, 0, { radius: ctx.n('radius', 100) / 100, thickness: ctx.n('thickness', 10) / 100, height: ctx.n('height', 50) / 100, smoothing: ctx.n('smoothing', 0), intensity: ctx.n('intensity', 1), spec: ctx.n('spec', 30), ambient: ctx.n('ambient', 0.1), alZ: ctx.n('alZ', 600) });
      return true;
    case 'pyramid':
      prim3d(ctx, 10, -15, -35, { base: ctx.n('base', 0.75), height: ctx.n('height', 1.3) });
      return true;
    case 'octahedron':
      prim3d(ctx, 11, -15, -35, { radius: ctx.n('radius', 0.95) });
      return true;
    case 'hexprism':
      prim3d(ctx, 12, -20, -35, { radius: ctx.n('radius', 0.75), depth: ctx.n('depth', 0.35), smoothing: ctx.n('smoothing', 0.15) });
      return true;
    case 'starprism':
      prim3d(ctx, 13, -20, -35, { points: ctx.n('points', 5), radius: ctx.n('radius', 0.95), inner: ctx.n('inner', 0.45), depth: ctx.n('depth', 0.25), smoothing: ctx.n('smoothing', 0.15), starStyle: ctx.choice('starStyle', 0) });
      return true;
    case 'starpolyhedron':
      prim3d(ctx, 14, 0, 0, { points: ctx.n('points', 5), radius: ctx.n('radius', 0.95), starSize: ctx.n('starSize', 50), starDepth: ctx.n('starDepth', 50), pointLength: ctx.n('pointLength', 100), smoothing: ctx.n('smoothing', 0), intensity: ctx.n('intensity', 1), spec: ctx.n('spec', 30), ambient: ctx.n('alAmbient', 0.1), alZ: ctx.n('alZ', 500) }, ctx.s('alColor', '#ffffff'));
      return true;
    case 'heart':
      prim3d(ctx, 15, -20, -30, { heartSize: ctx.n('heartSize', 1.3), depth: ctx.n('depth', 0.3), smoothing: ctx.n('smoothing', 0.7) });
      return true;
    case 'cross':
      prim3d(ctx, 16, -25, -35, { reach: ctx.n('reach', 0.9), thickness: ctx.n('thickness', 0.22), smoothing: ctx.n('smoothing', 0.15), keep: ctx.b('keep', false) ? 1 : 0 });
      return true;
    case 'rasterextrude':
      prim3d(ctx, 17, -20, -35, { depth: ctx.n('depth', 0.25), extrude: 1 }, ctx.s('interior', '#3d4152'));
      return true;
    case 'flip': {
      const rotX = ctx.n('rotX', 0);
      const rotY = ctx.n('rotY', 35);
      const rotZ = ctx.n('rotZ', 0);
      const axis = ctx.n('axis', 0);
      const pivot = ctx.pt('pivot', [0, 0]);
      st.rotY += clamp(rotY, -360, 360) * 0.55 * f;
      st.rotX += clamp(rotX, -360, 360) * 0.55 * f;
      st.dRotation += clamp(rotZ, -360, 360) * 0.2 * f;
      prim3d(ctx, 18, 0, 35, { back: ctx.choice('back', 0), axis, pivotX: pivot[0], pivotY: pivot[1], pivotDepth: ctx.n('pivotDepth', 0), depthTravel: ctx.n('depthTravel', 0), layerFlip: 1 });
      return true;
    }
    case 'spherize': {
      prim3d(ctx, 19, 0, 0, { radius: ctx.n('radius', 0.9), coverage: ctx.n('coverage', 0.5), projection: ctx.choice('projection', 0) });
      ctx.overlay({ kind: 'bulge', x: 0.5, y: 0.5, alpha: clamp(0.16 * f, 0.05, 0.4), params: { amount: 0.8, radius: ctx.n('radius', 0.9), feather: 0.4, sphere: 1 } });
      return true;
    }
    case 'tunnel': {
      const rotX = ctx.n('rotX', 0);
      const rotY = ctx.n('rotY', 0);
      const rotZ = ctx.n('rotZ', 0);
      st.rotX += clamp(rotX, -360, 360) * 0.14 * f;
      st.rotY += clamp(rotY, -360, 360) * 0.14 * f;
      st.dRotation += clamp(rotZ, -360, 360) * 0.12 * f;
      ctx.overlay({ kind: 'tunnel', color: ctx.s('fogColor', '#000000'), alpha: clamp(0.36 * f + 0.1, 0.1, 0.68), params: { rotX, rotY, rotZ, phase: ctx.n('phase', 0) + t * ctx.n('speed', 1), twist: ctx.n('twist', 0), repeat: ctx.n('repeat', 3), fog: ctx.n('fog', 0.4), depth: ctx.n('depth', 0.3), scale: ctx.n('scale', 1), wrapStyle: ctx.choice('wrapStyle', 0) } });
      return true;
    }
    default:
      return false;
  }
}
