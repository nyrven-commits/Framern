import type {
  DiagnosticsSnapshot,
  ExportConfig,
  ExportJobProgress,
  Project,
  XmlImportReport,
} from '../types/project';
import {
  EFFECT_CATALOG,
  INITIAL_PROJECTS,
  STUDIO_ASSETS,
  createDefaultLayers,
} from '../data/mockData';
import {
  computeAutoBackgroundMaskImageData,
  getUpscaleStrategy,
} from '../utils/imageLabEngine';

export type ImageLabUpscalePreset =
  | 'photo-sharp'
  | 'anime-illustration'
  | 'text-ui'
  | 'portrait-smooth';

export type ImageLabProcessingStrategy =
  | 'Single Pass'
  | 'Multi-Pass Tiled'
  | 'Tiled + Disk Stream';

export interface ImageLabUpscaleRequest {
  width: number;
  height: number;
  scale: 2 | 4 | 6 | 8 | 12 | 16;
  preset: ImageLabUpscalePreset;
  denoise: number;
  sharpen: number;
  detailRecovery: number;
}

export interface ImageLabProgress {
  percent: number;
  stage: string;
  currentTile: number;
  totalTiles: number;
  strategy: ImageLabProcessingStrategy;
  elapsedSec: number;
}

export interface ImageLabUpscaleResult {
  outputWidth: number;
  outputHeight: number;
  strategy: ImageLabProcessingStrategy;
  elapsedSec: number;
}

export interface ImageLabExportOptions {
  format: 'png' | 'webp' | 'jpg';
  quality: number; // 0.1..1.0
  fileNameBase: string;
  targetWidth: number;
  targetHeight: number;
  flattenBgColor?: string;
}

export interface ImageLabExportResult {
  fileName: string;
  format: 'png' | 'webp' | 'jpg';
  sizeBytes: number;
  width: number;
  height: number;
  dataUrl: string;
}

/**
 * Clean engine bridge contract designed to swap from in-memory mockBridge
 * to Tauri WebView2 native IPC (C++20 / Direct3D 11 / ONNX Runtime / DirectML / Skia / FFmpeg) later.
 */
export interface FramernEngineBridge {
  listProjects(): Promise<Project[]>;
  createProject(project: Project): Promise<Project>;
  updateProject(project: Project): Promise<Project>;
  duplicateProject(project: Project): Promise<Project>;
  deleteProject(id: string): Promise<void>;
  importXml(fileName: string, titleOverride?: string): Promise<XmlImportReport>;
  getDiagnostics(perfMode: boolean): DiagnosticsSnapshot;
  tickPreviewFrame(sceneTimeSec: number, fps: number): {
    frameIndex: number;
    timecode: string;
    renderMs: number;
  };
  calculateEstimatedSizeMb(project: Project, config: ExportConfig): number;
  startExport(
    project: Project,
    config: ExportConfig,
    onProgress: (progress: ExportJobProgress) => void,
    onComplete: (summary: { fileName: string; sizeMb: number; elapsedSec: number }) => void,
  ): () => void;

  // Image Lab Engine Bridge (mock client-side fallbacks until C++20 / ONNX Runtime / DirectML plugs in)
  upscaleImage(
    request: ImageLabUpscaleRequest,
    onProgress: (progress: ImageLabProgress) => void,
    onComplete: (result: ImageLabUpscaleResult) => void,
  ): () => void;
  autoRemoveBackground(
    sourceCanvas: HTMLCanvasElement,
    options?: { isDefaultProductShot?: boolean },
  ): Promise<ImageData>;
  exportProcessedImage(
    compositedCanvas: HTMLCanvasElement,
    options: ImageLabExportOptions,
  ): Promise<ImageLabExportResult>;

  // ---- Tahap 1 native engine (C++20 / D3D11 via Tauri) ----
  /* engineInit diambil HWND langsung dari WebviewWindow Tauri di sisi Rust,
   * jadi frontend tidak perlu mengirim HWND. Dipanggil sekali saat preview
   * slot siap (hanya mode native). */
  engineInit(): Promise<{ ok: boolean; version?: string; error?: string }>;
  engineSetViewport(x: number, y: number, w: number, h: number, visible?: boolean): Promise<{
    ok: boolean;
    error?: string;
  }>;
  engineSetPerfMode(enabled: boolean): Promise<{ ok: boolean; error?: string }>;
  engineLoadScene(sceneJson: string): Promise<{ ok: boolean; error?: string }>;
  engineSetPlayhead(playhead: number): Promise<{ ok: boolean; error?: string }>;
  engineRender(): Promise<{ ok: boolean; error?: string }>;
  engineShutdown(): Promise<{ ok: boolean; error?: string }>;
}

const STORAGE_KEY = 'framern-v2-projects';

function loadProjects(): Project[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_PROJECTS;
    const parsed = JSON.parse(raw) as Project[];
    if (!Array.isArray(parsed) || parsed.length === 0) return INITIAL_PROJECTS;
    return parsed;
  } catch {
    return INITIAL_PROJECTS;
  }
}

function saveProjects(projects: Project[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(projects));
  } catch {
    // Ignore storage quota errors
  }
}

function parseAudioBitrateKbps(raw: string): number {
  const m = raw.match(/(\d+)/);
  return m ? Number(m[1]) : 320;
}

export function formatSmpteTimecode(seconds: number, fps = 60): string {
  const clamped = Math.max(0, seconds);
  const whole = Math.floor(clamped);
  const frames = Math.floor((clamped - whole) * fps);
  const mm = String(Math.floor(whole / 60)).padStart(2, '0');
  const ss = String(whole % 60).padStart(2, '0');
  const ff = String(frames % fps).padStart(2, '0');
  return `${mm}:${ss}:${ff}`;
}

export function calculateEstimatedExportSizeMb(
  project: Project,
  config: ExportConfig,
): number {
  const durationSec = Math.max(1, project.scene.durationSec || 10);
  if (config.format === 'xml') return Number((0.08 + project.scene.layers.length * 0.02).toFixed(2));
  if (config.format === 'package') return Number((project.sizeMb + 4.2).toFixed(1));
  if (config.format === 'sequence') {
    const frames = durationSec * config.fps;
    const perFrameMb = config.resolutionLabel.startsWith('4K')
      ? 3.2
      : config.resolutionLabel.startsWith('720p')
      ? 0.55
      : 1.15;
    return Number((frames * perFrameMb * 0.25).toFixed(1));
  }
  if (config.format === 'gif') {
    return Number((durationSec * 1.4).toFixed(1));
  }
  const videoBytes = (config.targetBitrate * 1_000_000 * durationSec) / 8;
  const audioKbps = parseAudioBitrateKbps(config.audioBitrate);
  const audioBytes = (audioKbps * 1_000 * durationSec) / 8;
  const resFactor = config.resolutionLabel.startsWith('4K')
    ? 1.18
    : config.resolutionLabel.startsWith('720p')
    ? 0.88
    : 1.0;
  const totalMb = ((videoBytes + audioBytes) / (1024 * 1024)) * resFactor;
  return Number(Math.max(0.2, totalMb).toFixed(1));
}

export const mockBridge: FramernEngineBridge = {
  async listProjects() {
    return loadProjects();
  },

  async createProject(project) {
    const next = [project, ...loadProjects()];
    saveProjects(next);
    return project;
  },

  async updateProject(project) {
    const next = loadProjects().map((p) => (p.id === project.id ? project : p));
    saveProjects(next);
    return project;
  },

  async duplicateProject(project) {
    const copy: Project = {
      ...project,
      id: `proj-${Date.now()}`,
      title: `${project.title} Copy`,
      editedLabel: 'Edited just now',
      editedAt: Date.now(),
      scene: {
        ...project.scene,
        id: `sc-${Date.now()}`,
        layers: project.scene.layers.map((l) => ({
          ...l,
          keyframes: l.keyframes.map((k) => ({ ...k })),
          propertyTracks: l.propertyTracks
            ? Object.fromEntries(
                Object.entries(l.propertyTracks).map(([k, tr]) => [
                  k,
                  { value: tr.value, keyframes: tr.keyframes.map((kf) => ({ ...kf, easing: { ...kf.easing } })) },
                ]),
              )
            : undefined,
          properties: { ...l.properties },
          cameraOptions: l.cameraOptions ? { ...l.cameraOptions } : undefined,
          effects: l.effects.map((e) => ({ ...e })),
        })),
      },
    };
    const next = [copy, ...loadProjects()];
    saveProjects(next);
    return copy;
  },

  async deleteProject(id) {
    const next = loadProjects().filter((p) => p.id !== id);
    saveProjects(next);
  },

  async importXml(fileName, titleOverride) {
    const cleanTitle =
      titleOverride?.trim() ||
      fileName.replace(/\.(xml|fmpkg|json)$/i, '').replace(/[_-]+/g, ' ').trim() ||
      'Imported AM Project';
    const id = `proj-xml-${Date.now()}`;
    const imported: Project = {
      id,
      title: cleanTitle,
      category: 'motion',
      kind: 'project',
      badge: 'XML • 60 FPS',
      editedLabel: 'Imported just now',
      editedAt: Date.now(),
      sizeMb: 18.6,
      thumbKind: 'image',
      imageUrl: STUDIO_ASSETS.thumb3dCamera,
      scene: {
        id: `sc-xml-${Date.now()}`,
        name: 'XML Root Comp',
        width: 1920,
        height: 1080,
        fps: 60,
        durationSec: 12,
        background: '#050505',
        colorDepth: '16-bit Linear',
        layers: createDefaultLayers(12),
      },
    };
    return {
      fileName,
      projectTitle: cleanTitle,
      parsedLayers: imported.scene.layers.length,
      parsedKeyframes: imported.scene.layers.reduce((sum, l) => {
        if (l.propertyTracks) {
          return (
            sum +
            Object.values(l.propertyTracks).reduce((s, tr) => s + tr.keyframes.length, 0)
          );
        }
        return sum + l.keyframes.length;
      }, 0),
      unknownEffects: ['com.alightcreative.effects.legacy_glow_v1'],
      missingFonts: ['Inter-SemiBold.ttf', 'SFProDisplay-Heavy.otf'],
      unsupportedNodes: ['embedScene.nestedMask (flattened to group)'],
      project: imported,
    };
  },

  getDiagnostics(perfMode) {
    const logText = `[2026-12-19 01:08:12.041] INFO  framern::core   Booting Framern Studio v1.0.0-alpha (x64)
[2026-12-19 01:08:12.118] INFO  framern::gpu    Adapter: Direct3D 11 / WebView2 (VRAM 8192 MB)
[2026-12-19 01:08:12.204] INFO  framern::fx     Catalog loaded (${EFFECT_CATALOG.length} active defs, 183 schema slots)
[2026-12-19 01:08:14.882] INFO  framern::mode   Render profile: ${perfMode ? 'Performance Mode (flat matte)' : 'Full Showcase Mode'}
[2026-12-19 01:09:41.310] WARN  framern::render Frame 84 (00:01:24) exceeded 16.6ms budget (82.4ms)
[2026-12-19 01:09:41.315] WARN  framern::fx     Motion Blur + 3D Camera DOF triggered fallback pass
[2026-12-19 01:10:02.104] INFO  framern::sync   NyrCircle cloud manifest synced cleanly`;

    return {
      appVersion: 'Framern v1.0.0-alpha',
      os: 'Windows 11 64-bit',
      graphicsApi: 'Direct3D 11 / WebView2',
      mode: perfMode ? 'Performance Mode Default' : 'Full Showcase Mode',
      engine: 'C++20 / Skia + FFmpeg',
      vramUsedMb: 4120,
      vramTotalMb: 8192,
      availableDiskGb: 39.2,
      shaderCount: 183,
      logText,
    };
  },

  tickPreviewFrame(sceneTimeSec, fps) {
    const frameIndex = Math.max(0, Math.floor(sceneTimeSec * fps));
    return {
      frameIndex,
      timecode: formatSmpteTimecode(sceneTimeSec, fps),
      renderMs: 4.2 + ((frameIndex % 7) * 0.4),
    };
  },

  calculateEstimatedSizeMb(project, config) {
    return calculateEstimatedExportSizeMb(project, config);
  },

  startExport(project, config, onProgress, onComplete) {
    const totalFrames = Math.max(60, Math.round(project.scene.durationSec * config.fps));
    const targetDurationMs = config.format === 'xml' ? 1400 : 3800;
    const startMs = performance.now();
    const estSize = calculateEstimatedExportSizeMb(project, config);
    const ext =
      config.format === 'xml'
        ? 'xml'
        : config.format === 'package'
        ? 'fmpkg'
        : config.format === 'gif'
        ? 'gif'
        : config.format === 'sequence'
        ? 'zip'
        : config.container.toLowerCase();
    const fileName = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.${ext}`;

    let cancelled = false;
    const interval = window.setInterval(() => {
      if (cancelled) {
        window.clearInterval(interval);
        return;
      }
      const elapsedMs = performance.now() - startMs;
      const ratio = Math.min(1, elapsedMs / targetDurationMs);
      const percent = Math.round(ratio * 100);
      const elapsedSec = Number((elapsedMs / 1000).toFixed(1));
      const etaSec = Number(Math.max(0, (targetDurationMs - elapsedMs) / 1000).toFixed(1));
      const frame = Math.min(totalFrames, Math.round(ratio * totalFrames));
      const stage: ExportJobProgress['stage'] =
        percent < 12
          ? 'Preparing'
          : percent < 76
          ? 'Encoding Video'
          : percent < 90
          ? 'Mixing Audio'
          : percent < 100
          ? 'Muxing Container'
          : 'Complete';

      onProgress({ percent, elapsedSec, etaSec, frame, totalFrames, stage });

      if (ratio >= 1) {
        window.clearInterval(interval);
        onComplete({ fileName, sizeMb: estSize, elapsedSec });
      }
    }, 90);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  },

  /**
   * Simulates ONNX Runtime / DirectML super-resolution tiling pass with cancellation support.
   */
  upscaleImage(request, onProgress, onComplete) {
    const strategy = getUpscaleStrategy(request.scale);
    const totalTiles = request.scale <= 4 ? 1 : request.scale <= 8 ? 16 : 64;
    const durationMs = request.scale <= 4 ? 950 : request.scale <= 8 ? 1550 : 2200;
    const startMs = performance.now();
    let cancelled = false;

    const interval = window.setInterval(() => {
      if (cancelled) {
        window.clearInterval(interval);
        return;
      }
      const elapsedMs = performance.now() - startMs;
      const ratio = Math.min(1, elapsedMs / durationMs);
      const percent = Math.round(ratio * 100);
      const currentTile = Math.max(1, Math.min(totalTiles, Math.ceil(ratio * totalTiles)));
      const stage =
        percent < 15
          ? 'Allocating DirectML Tensors'
          : percent < 82
          ? `${strategy} (${currentTile}/${totalTiles})`
          : percent < 100
          ? 'Detail & Denoise Pass'
          : 'Complete';

      const elapsedSec = Number((elapsedMs / 1000).toFixed(2));
      onProgress({ percent, stage, currentTile, totalTiles, strategy, elapsedSec });

      if (ratio >= 1) {
        window.clearInterval(interval);
        onComplete({
          outputWidth: request.width * request.scale,
          outputHeight: request.height * request.scale,
          strategy,
          elapsedSec,
        });
      }
    }, 65);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  },

  /**
   * Client-side mock background segmentation (smooth border flood-threshold + Sobel edge barrier)
   * until a native C++20 / ONNX Runtime / DirectML model plugs into the bridge.
   */
  async autoRemoveBackground(sourceCanvas, options) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, 140));
    return computeAutoBackgroundMaskImageData(
      sourceCanvas,
      Boolean(options?.isDefaultProductShot),
    );
  },

  /**
   * Exports composited canvas in PNG (RGBA transparency), WEBP, or JPG (with quality slider).
   */
  async exportProcessedImage(compositedCanvas, options) {
    const maxBrowserEdge = 4320;
    const ratio = Math.min(
      1,
      maxBrowserEdge / Math.max(1, Math.max(options.targetWidth, options.targetHeight)),
    );
    const width = Math.max(1, Math.round(options.targetWidth * ratio));
    const height = Math.max(1, Math.round(options.targetHeight * ratio));

    const outCanvas = document.createElement('canvas');
    outCanvas.width = width;
    outCanvas.height = height;
    const ctx = outCanvas.getContext('2d');
    if (ctx) {
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      if (options.format === 'jpg') {
        ctx.fillStyle = options.flattenBgColor || '#050505';
        ctx.fillRect(0, 0, width, height);
      }
      ctx.drawImage(compositedCanvas, 0, 0, width, height);
    }

    const mime =
      options.format === 'jpg'
        ? 'image/jpeg'
        : options.format === 'webp'
        ? 'image/webp'
        : 'image/png';
    const dataUrl = outCanvas.toDataURL(
      mime,
      options.format === 'png' ? undefined : Math.max(0.1, Math.min(1, options.quality)),
    );

    const b64 = dataUrl.split(',')[1] || '';
    const sizeBytes = Math.round((b64.length * 3) / 4);
    const cleanBase = options.fileNameBase.replace(/\.[^.]+$/, '') || 'framern_output';
    const fileName = `${cleanBase}.${options.format}`;

    return {
      fileName,
      format: options.format,
      sizeBytes,
      width,
      height,
      dataUrl,
    };
  },

  /* ---- Tahap 1 native engine: mock no-op implementations ---- */
  async engineInit() {
    return { ok: true, version: 'mock-engine/0.1.0', error: undefined };
  },
  async engineSetViewport(x: number, y: number, w: number, h: number, visible?: boolean) {
    return { ok: true, error: undefined };
  },
  async engineSetPerfMode() {
    return { ok: true, error: undefined };
  },
  async engineLoadScene() {
    return { ok: true, error: undefined };
  },
  async engineSetPlayhead() {
    return { ok: true, error: undefined };
  },
  async engineRender() {
    return { ok: true, error: undefined };
  },
  async engineShutdown() {
    return { ok: true, error: undefined };
  },
};

/*-----------------------------------------------------------------------------
  Tahap 1: native engine bridge via Tauri `invoke`.
  Hanya aktif ketika VITE_ENGINE_MODE=native. Default 'mock' agar
  `npm run dev` di browser tetap jalan tanpa dependensi Tauri.
-----------------------------------------------------------------------------*/
const ENGINE_MODE = (import.meta.env.VITE_ENGINE_MODE ?? 'mock') as
  | 'native'
  | 'mock';
export const isNativeEngine = ENGINE_MODE === 'native';

async function tauriInvoke<T = any>(cmd: string, args?: any): Promise<T> {
  const mod = await import('@tauri-apps/api/core');
  const invoke: (cmd: string, args?: any) => Promise<any> = mod.invoke;
  return invoke(cmd, args) as Promise<T>;
}

const nativeBridge: FramernEngineBridge = {
  ...mockBridge,
  async engineInit() {
    try {
      return await tauriInvoke<{ ok: boolean; version?: string; error?: string }>(
        'engine_init',
        {},
      );
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
  async engineSetViewport(x, y, w, h, visible) {
    try {
      return await tauriInvoke<{ ok: boolean; error?: string }>('engine_set_viewport', {
        x,
        y,
        w,
        h,
        visible: visible ?? true,
      });
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
  async engineSetPerfMode(enabled) {
    try {
      return await tauriInvoke<{ ok: boolean; error?: string }>('engine_set_perf_mode', {
        enabled,
      });
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
  async engineLoadScene(sceneJson) {
    try {
      return await tauriInvoke<{ ok: boolean; error?: string }>('engine_load_scene', {
        scene_json: sceneJson,
      });
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
  async engineSetPlayhead(playhead) {
    try {
      return await tauriInvoke<{ ok: boolean; error?: string }>('engine_set_playhead', {
        playhead,
      });
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
  async engineRender() {
    try {
      return await tauriInvoke<{ ok: boolean; error?: string }>('engine_render', {});
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
  async engineShutdown() {
    try {
      return await tauriInvoke<{ ok: boolean; error?: string }>('engine_shutdown', {});
    } catch (e) {
      return { ok: false, error: String(e) };
    }
  },
};

export const engineBridge: FramernEngineBridge = isNativeEngine
  ? (nativeBridge as FramernEngineBridge)
  : mockBridge;
