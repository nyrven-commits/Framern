import type { ImageLabUpscalePreset } from '../engine/bridge';

export type ImageLabMode = 'upscale' | 'bg-remove' | 'upscale-bg';
export type UpscaleScale = 2 | 4 | 6 | 8 | 12 | 16;
export type ComparisonMode = 'split' | 'side-by-side' | 'peek-original';
export type BrushToolMode = 'restore' | 'erase' | 'pan';
export type MaskViewMode = 'composite' | 'red-overlay' | 'grayscale';
export type BgSwatchKind = 'checkerboard' | 'black' | 'white' | 'custom';

export interface ImageEnhanceParams {
  enabled: boolean;
  scale: UpscaleScale;
  preset: ImageLabUpscalePreset;
  denoise: number; // 0..100
  sharpen: number; // 0..100
  detailRecovery: number; // 0..100
}

export interface EdgeRefineParams {
  feather: number; // 0..24 px
  shiftEdge: number; // -20..+20 px
}

export interface LoadedImageSession {
  fileName: string;
  fileSizeBytes: number;
  naturalWidth: number;
  naturalHeight: number;
  workWidth: number;
  workHeight: number;
  isDefaultProductShot: boolean;
  /** Offscreen canvas storing untouched source pixels */
  originalCanvas: HTMLCanvasElement;
  /** Offscreen canvas storing editable grayscale alpha mask (255 = keep, 0 = remove) */
  maskCanvas: HTMLCanvasElement;
  sourceData: ImageData;
}

const DEFAULT_WORK_MAX_DIM = 720;

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

export function createLoadedSession(
  img: HTMLImageElement,
  fileName: string,
  fileSizeBytes: number,
  opts?: { displayWidth?: number; displayHeight?: number; isDefaultProductShot?: boolean },
): LoadedImageSession {
  const natW = img.naturalWidth || 1080;
  const natH = img.naturalHeight || 1080;
  const ratio = Math.min(1, DEFAULT_WORK_MAX_DIM / Math.max(natW, natH));
  const workWidth = Math.max(64, Math.round(natW * ratio));
  const workHeight = Math.max(64, Math.round(natH * ratio));

  const originalCanvas = document.createElement('canvas');
  originalCanvas.width = workWidth;
  originalCanvas.height = workHeight;
  const oCtx = originalCanvas.getContext('2d', { willReadFrequently: true });
  if (!oCtx) throw new Error('Could not acquire original canvas context');
  oCtx.imageSmoothingEnabled = true;
  oCtx.imageSmoothingQuality = 'high';
  oCtx.drawImage(img, 0, 0, workWidth, workHeight);
  const sourceData = oCtx.getImageData(0, 0, workWidth, workHeight);

  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = workWidth;
  maskCanvas.height = workHeight;

  return {
    fileName,
    fileSizeBytes,
    naturalWidth: opts?.displayWidth ?? natW,
    naturalHeight: opts?.displayHeight ?? natH,
    workWidth,
    workHeight,
    isDefaultProductShot: Boolean(opts?.isDefaultProductShot),
    originalCanvas,
    maskCanvas,
    sourceData,
  };
}

/** Write single-channel alpha array (0..255) into grayscale RGBA maskCanvas */
export function writeAlphaToMaskCanvas(
  maskCanvas: HTMLCanvasElement,
  alpha: Uint8ClampedArray,
): void {
  const w = maskCanvas.width;
  const h = maskCanvas.height;
  const ctx = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;
  const imgData = ctx.createImageData(w, h);
  const d = imgData.data;
  const len = w * h;
  for (let i = 0; i < len; i++) {
    const v = alpha[i];
    const p = i * 4;
    d[p] = v;
    d[p + 1] = v;
    d[p + 2] = v;
    d[p + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);
}

/** Read single-channel alpha array (0..255) from grayscale maskCanvas */
export function readAlphaFromMaskCanvas(maskCanvas: HTMLCanvasElement): Uint8ClampedArray {
  const w = maskCanvas.width;
  const h = maskCanvas.height;
  const ctx = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return new Uint8ClampedArray(w * h).fill(255);
  const d = ctx.getImageData(0, 0, w, h).data;
  const len = w * h;
  const alpha = new Uint8ClampedArray(len);
  for (let i = 0; i < len; i++) {
    alpha[i] = d[i * 4];
  }
  return alpha;
}

/**
 * Client-side mock segmentation helper (replaces native ONNX Runtime / DirectML matte model
 * during browser preview):
 * - For the bundled studio reference cube demo shot, isolates the cube silhouette cleanly
 *   from the dark studio room & tabletop.
 * - For user-uploaded images, runs a border palette + Sobel edge-barrier flood-threshold pass
 *   and returns a smooth grayscale RGBA mask ImageData.
 */
export function computeAutoBackgroundMaskImageData(
  sourceCanvas: HTMLCanvasElement,
  isDefaultProductShot = false,
): ImageData {
  const w = sourceCanvas.width;
  const h = sourceCanvas.height;
  const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
  const sourceData = ctx ? ctx.getImageData(0, 0, w, h) : new ImageData(w, h);
  const data = sourceData.data;
  const total = w * h;
  const rawAlpha = new Uint8ClampedArray(total);

  if (isDefaultProductShot) {
    const poly: [number, number][] = [
      [0.240, 0.338],
      [0.245, 0.325],
      [0.532, 0.302],
      [0.742, 0.336],
      [0.758, 0.355],
      [0.754, 0.672],
      [0.742, 0.686],
      [0.422, 0.731],
      [0.402, 0.728],
      [0.248, 0.654],
      [0.240, 0.638],
    ];
    const scaled = poly.map(([px, py]) => [px * w, py * h] as [number, number]);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let inside = false;
        for (let i = 0, j = scaled.length - 1; i < scaled.length; j = i++) {
          const xi = scaled[i][0];
          const yi = scaled[i][1];
          const xj = scaled[j][0];
          const yj = scaled[j][1];
          const intersect =
            yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
          if (intersect) inside = !inside;
        }
        rawAlpha[y * w + x] = inside ? 255 : 0;
      }
    }
  } else {
    const edgeMag = new Float32Array(total);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = y * w + x;
        const lum = (i: number) =>
          data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
        edgeMag[idx] =
          Math.abs(lum(idx + 1) - lum(idx - 1)) + Math.abs(lum(idx + w) - lum(idx - w));
      }
    }

    let sr = 0;
    let sg = 0;
    let sb = 0;
    let count = 0;
    const samplePixel = (x: number, y: number) => {
      const p = (y * w + x) * 4;
      sr += data[p];
      sg += data[p + 1];
      sb += data[p + 2];
      count++;
    };
    for (let x = 0; x < w; x += 2) {
      samplePixel(x, 0);
      samplePixel(x, h - 1);
    }
    for (let y = 0; y < h; y += 2) {
      samplePixel(0, y);
      samplePixel(w - 1, y);
    }
    const bgR = sr / Math.max(1, count);
    const bgG = sg / Math.max(1, count);
    const bgB = sb / Math.max(1, count);

    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    const pushSeed = (idx: number) => {
      if (!visited[idx]) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };
    for (let x = 0; x < w; x++) {
      pushSeed(x);
      pushSeed((h - 1) * w + x);
    }
    for (let y = 0; y < h; y++) {
      pushSeed(y * w);
      pushSeed(y * w + (w - 1));
    }

    rawAlpha.fill(255);
    while (head < tail) {
      const idx = queue[head++];
      rawAlpha[idx] = 0;

      const p = idx * 4;
      const dr = data[p] - bgR;
      const dg = data[p + 1] - bgG;
      const db = data[p + 2] - bgB;
      const dist = Math.sqrt(dr * dr + dg * dg + db * db);
      if (dist > 115 && edgeMag[idx] > 26) continue;

      const x = idx % w;
      const y = (idx / w) | 0;
      const neighbors = [
        x > 0 ? idx - 1 : -1,
        x < w - 1 ? idx + 1 : -1,
        y > 0 ? idx - w : -1,
        y < h - 1 ? idx + w : -1,
      ];
      for (let k = 0; k < 4; k++) {
        const nIdx = neighbors[k];
        if (nIdx < 0 || visited[nIdx]) continue;
        const np = nIdx * 4;
        const stepDiff =
          Math.abs(data[p] - data[np]) +
          Math.abs(data[p + 1] - data[np + 1]) +
          Math.abs(data[p + 2] - data[np + 2]);
        const ndr = data[np] - bgR;
        const ndg = data[np + 1] - bgG;
        const ndb = data[np + 2] - bgB;
        const nDist = Math.sqrt(ndr * ndr + ndg * ndg + ndb * ndb);
        if (edgeMag[nIdx] < 44 && stepDiff < 55 && nDist < 120) {
          visited[nIdx] = 1;
          queue[tail++] = nIdx;
        }
      }
    }
  }

  const smooth = featherMaskBuffer(rawAlpha, w, h, isDefaultProductShot ? 1 : 2);
  const out = new ImageData(w, h);
  for (let i = 0; i < total; i++) {
    const v = smooth[i];
    const p = i * 4;
    out.data[p] = v;
    out.data[p + 1] = v;
    out.data[p + 2] = v;
    out.data[p + 3] = 255;
  }
  return out;
}

export function morphMaskBuffer(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  shiftPx: number,
): Uint8ClampedArray {
  if (shiftPx === 0) return new Uint8ClampedArray(src);
  const r = Math.min(20, Math.abs(Math.round(shiftPx)));
  const isDilate = shiftPx > 0;
  const horiz = new Uint8ClampedArray(w * h);
  const out = new Uint8ClampedArray(w * h);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      let extreme = isDilate ? 0 : 255;
      const minX = Math.max(0, x - r);
      const maxX = Math.min(w - 1, x + r);
      for (let kx = minX; kx <= maxX; kx++) {
        const v = src[row + kx];
        if (isDilate ? v > extreme : v < extreme) extreme = v;
      }
      horiz[row + x] = extreme;
    }
  }

  for (let y = 0; y < h; y++) {
    const minY = Math.max(0, y - r);
    const maxY = Math.min(h - 1, y + r);
    for (let x = 0; x < w; x++) {
      let extreme = isDilate ? 0 : 255;
      for (let ky = minY; ky <= maxY; ky++) {
        const v = horiz[ky * w + x];
        if (isDilate ? v > extreme : v < extreme) extreme = v;
      }
      out[y * w + x] = extreme;
    }
  }
  return out;
}

export function featherMaskBuffer(
  src: Uint8ClampedArray,
  w: number,
  h: number,
  radius: number,
): Uint8ClampedArray {
  const r = Math.max(0, Math.min(24, Math.round(radius)));
  if (r === 0) return new Uint8ClampedArray(src);

  const horiz = new Float32Array(w * h);
  const out = new Uint8ClampedArray(w * h);

  for (let y = 0; y < h; y++) {
    const row = y * w;
    let sum = 0;
    let cnt = 0;
    for (let kx = 0; kx <= Math.min(w - 1, r); kx++) {
      sum += src[row + kx];
      cnt++;
    }
    for (let x = 0; x < w; x++) {
      if (x - r - 1 >= 0) {
        sum -= src[row + x - r - 1];
        cnt--;
      }
      if (x + r < w && x > 0) {
        sum += src[row + x + r];
        cnt++;
      }
      horiz[row + x] = sum / cnt;
    }
  }

  for (let x = 0; x < w; x++) {
    let sum = 0;
    let cnt = 0;
    for (let ky = 0; ky <= Math.min(h - 1, r); ky++) {
      sum += horiz[ky * w + x];
      cnt++;
    }
    for (let y = 0; y < h; y++) {
      if (y - r - 1 >= 0) {
        sum -= horiz[(y - r - 1) * w + x];
        cnt--;
      }
      if (y + r < h && y > 0) {
        sum += horiz[(y + r) * w + x];
        cnt++;
      }
      out[y * w + x] = Math.max(0, Math.min(255, Math.round(sum / cnt)));
    }
  }
  return out;
}

export function buildRefinedMask(
  maskCanvas: HTMLCanvasElement,
  edge: EdgeRefineParams,
): Uint8ClampedArray {
  const raw = readAlphaFromMaskCanvas(maskCanvas);
  const shifted = morphMaskBuffer(raw, maskCanvas.width, maskCanvas.height, edge.shiftEdge);
  return featherMaskBuffer(shifted, maskCanvas.width, maskCanvas.height, edge.feather);
}

export function computeEnhancedPixels(
  srcData: ImageData,
  enhance: ImageEnhanceParams,
  applyUpscale: boolean,
): ImageData {
  const w = srcData.width;
  const h = srcData.height;
  const src = srcData.data;
  const out = new ImageData(w, h);
  const dst = out.data;

  if (!applyUpscale || !enhance.enabled) {
    dst.set(src);
    return out;
  }

  let modelSharp = 1.0;
  let modelDetail = 1.0;
  let modelDenoise = 1.0;
  let microContrast = 1.05;

  switch (enhance.preset) {
    case 'photo-sharp':
      modelSharp = 1.25;
      modelDetail = 1.15;
      modelDenoise = 0.85;
      microContrast = 1.08;
      break;
    case 'anime-illustration':
      modelSharp = 1.38;
      modelDetail = 0.8;
      modelDenoise = 1.35;
      microContrast = 1.11;
      break;
    case 'text-ui':
      modelSharp = 1.5;
      modelDetail = 0.95;
      modelDenoise = 1.2;
      microContrast = 1.14;
      break;
    case 'portrait-smooth':
      modelSharp = 0.92;
      modelDetail = 1.18;
      modelDenoise = 1.28;
      microContrast = 1.04;
      break;
  }

  const scaleFactor = 0.85 + Math.log2(enhance.scale) * 0.22;
  const sharpAmt = (enhance.sharpen / 100) * 1.45 * modelSharp * scaleFactor;
  const detailAmt = (enhance.detailRecovery / 100) * 0.85 * modelDetail;
  const denoiseMix = Math.min(0.85, (enhance.denoise / 100) * 0.65 * modelDenoise);

  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - 1);
    const y2 = Math.min(h - 1, y + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - 1);
      const x2 = Math.min(w - 1, x + 1);

      const idx = (y * w + x) * 4;
      const top = (y0 * w + x) * 4;
      const bot = (y2 * w + x) * 4;
      const lft = (y * w + x0) * 4;
      const rgt = (y * w + x2) * 4;

      for (let c = 0; c < 3; c++) {
        const center = src[idx + c];
        const avg4 = (src[top + c] + src[bot + c] + src[lft + c] + src[rgt + c]) * 0.25;
        const diff = Math.abs(center - avg4);
        const edgeWeight = Math.exp(-(diff * diff) / 360);
        const base = center + (avg4 - center) * denoiseMix * edgeWeight;

        const highFreq = center - avg4;
        const clampedHF = Math.max(-68, Math.min(68, highFreq));
        let val = base + clampedHF * (sharpAmt + detailAmt);
        val = 128 + (val - 128) * microContrast;
        dst[idx + c] = Math.max(0, Math.min(255, Math.round(val)));
      }
      dst[idx + 3] = src[idx + 3];
    }
  }
  return out;
}

export function renderBeforeCanvas(
  target: HTMLCanvasElement,
  originalCanvas: HTMLCanvasElement,
  applySoftCompare: boolean,
): void {
  const w = originalCanvas.width;
  const h = originalCanvas.height;
  if (target.width !== w || target.height !== h) {
    target.width = w;
    target.height = h;
  }
  const ctx = target.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (applySoftCompare) {
    ctx.filter = 'blur(0.65px) contrast(0.96)';
  }
  ctx.drawImage(originalCanvas, 0, 0, w, h);
  ctx.restore();
}

export function renderAfterCanvas(
  target: HTMLCanvasElement,
  enhancedData: ImageData,
  refinedMask: Uint8ClampedArray,
  options: {
    applyBgRemove: boolean;
    maskView: MaskViewMode;
  },
): void {
  const w = enhancedData.width;
  const h = enhancedData.height;
  if (target.width !== w || target.height !== h) {
    target.width = w;
    target.height = h;
  }
  const ctx = target.getContext('2d');
  if (!ctx) return;

  const out = ctx.createImageData(w, h);
  const src = enhancedData.data;
  const dst = out.data;
  const len = w * h;

  if (options.maskView === 'grayscale') {
    for (let i = 0; i < len; i++) {
      const m = options.applyBgRemove ? refinedMask[i] : 255;
      const p = i * 4;
      dst[p] = m;
      dst[p + 1] = m;
      dst[p + 2] = m;
      dst[p + 3] = 255;
    }
  } else if (options.maskView === 'red-overlay') {
    for (let i = 0; i < len; i++) {
      const m = refinedMask[i];
      const p = i * 4;
      const inv = (255 - m) / 255;
      const blend = inv * 0.62;
      dst[p] = Math.round(src[p] * (1 - blend) + 239 * blend);
      dst[p + 1] = Math.round(src[p + 1] * (1 - blend) + 52 * blend);
      dst[p + 2] = Math.round(src[p + 2] * (1 - blend) + 60 * blend);
      dst[p + 3] = 255;
    }
  } else {
    for (let i = 0; i < len; i++) {
      const p = i * 4;
      dst[p] = src[p];
      dst[p + 1] = src[p + 1];
      dst[p + 2] = src[p + 2];
      dst[p + 3] = options.applyBgRemove ? refinedMask[i] : 255;
    }
  }
  ctx.putImageData(out, 0, 0);
}

/** Paint soft radial stroke directly onto maskCanvas */
export function paintMaskCanvasLine(
  maskCanvas: HTMLCanvasElement,
  strokeStartSnapshot: Uint8ClampedArray,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  brushRadiusPx: number,
  softnessPct: number,
  opacityPct: number,
  targetValue: 0 | 255,
): void {
  const w = maskCanvas.width;
  const h = maskCanvas.height;
  const ctx = maskCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return;

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const dist = Math.hypot(x1 - x0, y1 - y0);
  const step = Math.max(1, brushRadiusPx * 0.22);
  const steps = Math.max(1, Math.ceil(dist / step));
  const soft = Math.max(0.02, Math.min(1, softnessPct / 100));
  const opacity = Math.max(0.1, Math.min(1, opacityPct / 100));
  const innerR = brushRadiusPx * (1 - soft);

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 0 : s / steps;
    const cx = x0 + (x1 - x0) * t;
    const cy = y0 + (y1 - y0) * t;

    const minX = Math.max(0, Math.floor(cx - brushRadiusPx));
    const maxX = Math.min(w - 1, Math.ceil(cx + brushRadiusPx));
    const minY = Math.max(0, Math.floor(cy - brushRadiusPx));
    const maxY = Math.min(h - 1, Math.ceil(cy + brushRadiusPx));

    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d > brushRadiusPx) continue;
        let falloff = 1;
        if (d > innerR && brushRadiusPx > innerR) {
          const u = (d - innerR) / (brushRadiusPx - innerR);
          falloff = 0.5 * (1 + Math.cos(Math.PI * u));
        }
        const alpha = falloff * opacity;
        const idx = y * w + x;
        const base = strokeStartSnapshot[idx];
        const goal = Math.round(base + (targetValue - base) * alpha);
        const p = idx * 4;
        const cur = data[p];
        const nextVal = targetValue === 255 ? Math.max(cur, goal) : Math.min(cur, goal);
        data[p] = nextVal;
        data[p + 1] = nextVal;
        data[p + 2] = nextVal;
        data[p + 3] = 255;
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

export function formatBytesCompact(bytes: number): string {
  if (bytes >= 1_000_000_000) return `${(bytes / 1_000_000_000).toFixed(2)} GB`;
  if (bytes >= 1_000_000) return `${(bytes / 1_000_000).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

export function getUpscaleStrategy(
  scale: UpscaleScale,
): 'Single Pass' | 'Multi-Pass Tiled' | 'Tiled + Disk Stream' {
  if (scale <= 4) return 'Single Pass';
  if (scale <= 8) return 'Multi-Pass Tiled';
  return 'Tiled + Disk Stream';
}
