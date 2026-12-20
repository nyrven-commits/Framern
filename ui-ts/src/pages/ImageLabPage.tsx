import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeftRight,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Hand,
  Maximize2,
  Paintbrush,
  Redo2,
  RotateCcw,
  Send,
  Sparkles,
  SquareCheck,
  SquareX,
  Undo2,
  Upload,
  X,
} from 'lucide-react';
import { STUDIO_ASSETS } from '../data/mockData';
import { useApp } from '../context/AppContext';
import { ModalShell } from '../components/OverlayKit';
import {
  mockBridge,
  type ImageLabProgress,
  type ImageLabUpscalePreset,
} from '../engine/bridge';
import {
  buildRefinedMask,
  computeEnhancedPixels,
  createLoadedSession,
  formatBytesCompact,
  getUpscaleStrategy,
  loadImageElement,
  paintMaskCanvasLine,
  readAlphaFromMaskCanvas,
  renderAfterCanvas,
  renderBeforeCanvas,
  writeAlphaToMaskCanvas,
  type BgSwatchKind,
  type BrushToolMode,
  type ComparisonMode,
  type ImageLabMode,
  type LoadedImageSession,
  type MaskViewMode,
  type UpscaleScale,
} from '../utils/imageLabEngine';

const UPSCALE_SCALES: UpscaleScale[] = [2, 4, 6, 8, 12, 16];
const MAX_MASK_HISTORY = 24;

const PRESET_OPTIONS: { value: ImageLabUpscalePreset; label: string }[] = [
  { value: 'photo-sharp', label: 'Photo / Sharp' },
  { value: 'anime-illustration', label: 'Anime / Illustration' },
  { value: 'text-ui', label: 'Text / UI Graphic' },
  { value: 'portrait-smooth', label: 'Portrait / Smooth' },
];

const MODE_LABELS: { id: ImageLabMode; label: string }[] = [
  { id: 'upscale', label: 'Upscale' },
  { id: 'bg-remove', label: 'BG Remover' },
  { id: 'upscale-bg', label: 'Upscale + BG' },
];

const COMPARE_LABELS: { id: ComparisonMode; label: string }[] = [
  { id: 'split', label: 'Split Slider' },
  { id: 'side-by-side', label: 'Side-by-Side' },
  { id: 'peek-original', label: 'Peek Original' },
];

export function ImageLabPage() {
  const { toast, sendImageToEditor } = useApp();

  // Workspace primary mode & comparison
  const [labMode, setLabMode] = useState<ImageLabMode>('upscale-bg');
  const [compareMode, setCompareMode] = useState<ComparisonMode>('split');
  const [spacePeekActive, setSpacePeekActive] = useState<boolean>(false);
  const [splitPct, setSplitPct] = useState<number>(50);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Card 1: Super-Resolution Upscale controls
  const [upscaleEnabled, setUpscaleEnabled] = useState<boolean>(true);
  const [upscaleApplied, setUpscaleApplied] = useState<boolean>(true);
  const [scale, setScale] = useState<UpscaleScale>(4);
  const [preset, setPreset] = useState<ImageLabUpscalePreset>('photo-sharp');
  const [denoise, setDenoise] = useState<number>(18);
  const [sharpen, setSharpen] = useState<number>(64);
  const [detailRecovery, setDetailRecovery] = useState<number>(52);
  const [upscaleProgress, setUpscaleProgress] = useState<ImageLabProgress | null>(null);
  const cancelUpscaleRef = useRef<(() => void) | null>(null);

  // Card 2: Background Remover & Custom Edit controls
  const [brushTool, setBrushTool] = useState<BrushToolMode>('restore');
  const [brushSize, setBrushSize] = useState<number>(42);
  const [brushSoftness, setBrushSoftness] = useState<number>(30);
  const [brushOpacity, setBrushOpacity] = useState<number>(100);
  const [featherEdge, setFeatherEdge] = useState<number>(1);
  const [shiftEdge, setShiftEdge] = useState<number>(-1);
  const [maskView, setMaskView] = useState<MaskViewMode>('composite');
  const [bgSwatch, setBgSwatch] = useState<BgSwatchKind>('checkerboard');
  const [customBgColor, setCustomBgColor] = useState<string>('#18181B');

  // Export Format Modal
  const [exportModalOpen, setExportModalOpen] = useState<boolean>(false);
  const [exportFormat, setExportFormat] = useState<'png' | 'webp' | 'jpg'>('png');
  const [exportQuality, setExportQuality] = useState<number>(92);
  const [exporting, setExporting] = useState<boolean>(false);

  // Offscreen image & mask session state
  const [session, setSession] = useState<LoadedImageSession | null>(null);
  const [loadingImage, setLoadingImage] = useState<boolean>(true);
  const [processingBg, setProcessingBg] = useState<boolean>(false);
  const [dragOver, setDragOver] = useState<boolean>(false);
  const [maskVersion, setMaskVersion] = useState<number>(0);

  // Dedicated Mask Undo/Redo stacks storing compressed single-channel alpha snapshots
  const undoStackRef = useRef<Uint8ClampedArray[]>([]);
  const redoStackRef = useRef<Uint8ClampedArray[]>([]);
  const initialAutoMaskRef = useRef<Uint8ClampedArray | null>(null);
  const [historyCounts, setHistoryCounts] = useState<{ undo: number; redo: number }>({
    undo: 0,
    redo: 0,
  });

  // Canvas & container refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const beforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const afterCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sideBeforeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sideAfterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Circular brush ring cursor overlay
  const [cursorInfo, setCursorInfo] = useState<{
    visible: boolean;
    x: number;
    y: number;
  }>({ visible: false, x: 0, y: 0 });

  // Active gesture refs
  const draggingSplitRef = useRef<boolean>(false);
  const paintingRef = useRef<{
    active: boolean;
    lastX: number;
    lastY: number;
    snapshot: Uint8ClampedArray | null;
    targetVal: 0 | 255;
  }>({ active: false, lastX: 0, lastY: 0, snapshot: null, targetVal: 255 });
  const panningRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  }>({ active: false, startX: 0, startY: 0, origPanX: 0, origPanY: 0 });

  const applyUpscale = labMode !== 'bg-remove' && upscaleEnabled && upscaleApplied;
  const applyBgRemove = labMode !== 'upscale';
  const isPeekingOriginal = compareMode === 'peek-original' || spacePeekActive;

  const syncHistoryCounts = useCallback(() => {
    setHistoryCounts({
      undo: undoStackRef.current.length,
      redo: redoStackRef.current.length,
    });
  }, []);

  const pushMaskUndoSnapshot = useCallback(
    (snapshot: Uint8ClampedArray) => {
      undoStackRef.current.push(snapshot);
      if (undoStackRef.current.length > MAX_MASK_HISTORY) {
        undoStackRef.current.shift();
      }
      redoStackRef.current = [];
      syncHistoryCounts();
    },
    [syncHistoryCounts],
  );

  // Hold Spacebar anywhere inside Image Lab to peek 100% original
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')) {
        return;
      }
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpacePeekActive(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePeekActive(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      cancelUpscaleRef.current?.();
    };
  }, []);

  const loadSourceFromUrl = useCallback(
    async (
      src: string,
      fileName: string,
      fileSizeBytes: number,
      opts?: { displayWidth?: number; displayHeight?: number; isDefaultProductShot?: boolean },
    ) => {
      setLoadingImage(true);
      try {
        const img = await loadImageElement(src);
        const nextSession = createLoadedSession(img, fileName, fileSizeBytes, opts);
        const maskImgData = await mockBridge.autoRemoveBackground(nextSession.originalCanvas, {
          isDefaultProductShot: opts?.isDefaultProductShot,
        });
        const maskCtx = nextSession.maskCanvas.getContext('2d', { willReadFrequently: true });
        maskCtx?.putImageData(maskImgData, 0, 0);

        initialAutoMaskRef.current = readAlphaFromMaskCanvas(nextSession.maskCanvas);
        undoStackRef.current = [];
        redoStackRef.current = [];
        syncHistoryCounts();
        setSession(nextSession);
        setMaskVersion((v) => v + 1);
      } catch {
        toast('Could not load image into Image Lab.', 'error');
      } finally {
        setLoadingImage(false);
      }
    },
    [syncHistoryCounts, toast],
  );

  useEffect(() => {
    loadSourceFromUrl(STUDIO_ASSETS.productShot, 'product_shot.png', 2_480_000, {
      displayWidth: 1080,
      displayHeight: 1080,
      isDefaultProductShot: true,
    });
  }, [loadSourceFromUrl]);

  const handleFileUpload = useCallback(
    (file: File | undefined | null) => {
      if (!file || !file.type.startsWith('image/')) {
        toast('Select a valid PNG, JPG, or WEBP image file.', 'warning');
        return;
      }
      const objectUrl = URL.createObjectURL(file);
      loadSourceFromUrl(objectUrl, file.name, file.size, { isDefaultProductShot: false }).then(() => {
        URL.revokeObjectURL(objectUrl);
        setZoom(1);
        setPan({ x: 0, y: 0 });
        toast(`Loaded "${file.name}" (${formatBytesCompact(file.size)})`);
      });
    },
    [loadSourceFromUrl, toast],
  );

  // Compute enhanced RGB pixels whenever upscale parameters or source image change
  const enhancedData = useMemo(() => {
    if (!session) return null;
    return computeEnhancedPixels(
      session.sourceData,
      {
        enabled: upscaleEnabled,
        scale,
        preset,
        denoise,
        sharpen,
        detailRecovery,
      },
      applyUpscale,
    );
  }, [session, upscaleEnabled, scale, preset, denoise, sharpen, detailRecovery, applyUpscale]);

  // Compute refined mask from offscreen maskCanvas + Edge Refine sliders
  const refinedMask = useMemo(() => {
    if (!session) return null;
    return buildRefinedMask(session.maskCanvas, {
      feather: featherEdge,
      shiftEdge,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session, featherEdge, shiftEdge, maskVersion]);

  // Render live Before & After canvases
  useEffect(() => {
    if (!session || !enhancedData || !refinedMask) return;
    if (beforeCanvasRef.current) {
      renderBeforeCanvas(beforeCanvasRef.current, session.originalCanvas, applyUpscale);
    }
    if (afterCanvasRef.current) {
      renderAfterCanvas(afterCanvasRef.current, enhancedData, refinedMask, {
        applyBgRemove,
        maskView,
      });
    }
    if (compareMode === 'side-by-side') {
      if (sideBeforeCanvasRef.current) {
        renderBeforeCanvas(sideBeforeCanvasRef.current, session.originalCanvas, applyUpscale);
      }
      if (sideAfterCanvasRef.current) {
        renderAfterCanvas(sideAfterCanvasRef.current, enhancedData, refinedMask, {
          applyBgRemove,
          maskView,
        });
      }
    }
  }, [session, enhancedData, refinedMask, applyUpscale, applyBgRemove, maskView, compareMode]);

  // Mode sync
  const handleSelectLabMode = (next: ImageLabMode) => {
    setLabMode(next);
    if (next === 'upscale') {
      setUpscaleEnabled(true);
    } else if (next === 'bg-remove') {
      setUpscaleEnabled(false);
    } else {
      setUpscaleEnabled(true);
    }
  };

  const handleToggleUpscaleSwitch = () => {
    const nextEnabled = !upscaleEnabled;
    setUpscaleEnabled(nextEnabled);
    if (!nextEnabled && labMode === 'upscale-bg') {
      setLabMode('bg-remove');
    } else if (nextEnabled && labMode === 'bg-remove') {
      setLabMode('upscale-bg');
    } else if (!nextEnabled && labMode === 'upscale') {
      setLabMode('bg-remove');
    }
  };

  // Simulated ONNX / DirectML Upscale Pass with Cancel button
  const handleApplyUpscale = () => {
    if (!session || upscaleProgress) return;
    if (labMode === 'bg-remove') setLabMode('upscale-bg');
    setUpscaleEnabled(true);

    cancelUpscaleRef.current = mockBridge.upscaleImage(
      {
        width: session.naturalWidth,
        height: session.naturalHeight,
        scale,
        preset,
        denoise,
        sharpen,
        detailRecovery,
      },
      (progress) => setUpscaleProgress(progress),
      (res) => {
        cancelUpscaleRef.current = null;
        setUpscaleProgress(null);
        setUpscaleApplied(true);
        toast(
          `Upscaled to ${res.outputWidth} × ${res.outputHeight} px (${res.strategy}, ${res.elapsedSec}s)`,
        );
      },
    );
  };

  const handleCancelUpscale = () => {
    cancelUpscaleRef.current?.();
    cancelUpscaleRef.current = null;
    setUpscaleProgress(null);
    toast('Upscale pass cancelled', 'info');
  };

  // Mask Actions (Auto Remove, Undo, Redo, Reset, Invert, Keep All, Clear All)
  const handleAutoRemoveBg = async () => {
    if (!session || processingBg) return;
    setProcessingBg(true);
    pushMaskUndoSnapshot(readAlphaFromMaskCanvas(session.maskCanvas));
    const nextMask = await mockBridge.autoRemoveBackground(session.originalCanvas, {
      isDefaultProductShot: session.isDefaultProductShot,
    });
    const ctx = session.maskCanvas.getContext('2d', { willReadFrequently: true });
    ctx?.putImageData(nextMask, 0, 0);
    if (labMode === 'upscale') {
      setLabMode(upscaleEnabled ? 'upscale-bg' : 'bg-remove');
    }
    setMaskVersion((v) => v + 1);
    setProcessingBg(false);
    toast('Auto background matte applied.');
  };

  const handleUndoMask = useCallback(() => {
    if (!session || undoStackRef.current.length === 0) return;
    const prev = undoStackRef.current.pop();
    if (!prev) return;
    redoStackRef.current.push(readAlphaFromMaskCanvas(session.maskCanvas));
    writeAlphaToMaskCanvas(session.maskCanvas, prev);
    syncHistoryCounts();
    setMaskVersion((v) => v + 1);
  }, [session, syncHistoryCounts]);

  const handleRedoMask = useCallback(() => {
    if (!session || redoStackRef.current.length === 0) return;
    const next = redoStackRef.current.pop();
    if (!next) return;
    undoStackRef.current.push(readAlphaFromMaskCanvas(session.maskCanvas));
    writeAlphaToMaskCanvas(session.maskCanvas, next);
    syncHistoryCounts();
    setMaskVersion((v) => v + 1);
  }, [session, syncHistoryCounts]);

  const handleResetMask = () => {
    if (!session || !initialAutoMaskRef.current) return;
    pushMaskUndoSnapshot(readAlphaFromMaskCanvas(session.maskCanvas));
    writeAlphaToMaskCanvas(session.maskCanvas, initialAutoMaskRef.current);
    setFeatherEdge(1);
    setShiftEdge(-1);
    setMaskVersion((v) => v + 1);
    toast('Mask reset to auto matte', 'info');
  };

  const handleInvertMask = () => {
    if (!session) return;
    const cur = readAlphaFromMaskCanvas(session.maskCanvas);
    pushMaskUndoSnapshot(new Uint8ClampedArray(cur));
    for (let i = 0; i < cur.length; i++) cur[i] = 255 - cur[i];
    writeAlphaToMaskCanvas(session.maskCanvas, cur);
    setMaskVersion((v) => v + 1);
  };

  const handleKeepAllMask = () => {
    if (!session) return;
    pushMaskUndoSnapshot(readAlphaFromMaskCanvas(session.maskCanvas));
    const full = new Uint8ClampedArray(session.workWidth * session.workHeight).fill(255);
    writeAlphaToMaskCanvas(session.maskCanvas, full);
    setMaskVersion((v) => v + 1);
  };

  const handleClearAllMask = () => {
    if (!session) return;
    pushMaskUndoSnapshot(readAlphaFromMaskCanvas(session.maskCanvas));
    const empty = new Uint8ClampedArray(session.workWidth * session.workHeight).fill(0);
    writeAlphaToMaskCanvas(session.maskCanvas, empty);
    setMaskVersion((v) => v + 1);
  };

  // Map viewport client coords -> offscreen pixel coords
  const clientToImageCoords = useCallback(
    (clientX: number, clientY: number, targetEl?: HTMLElement | null): [number, number] | null => {
      if (!session) return null;
      const el = targetEl ?? stageRef.current;
      const rect = el?.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return null;
      const nx = (clientX - rect.left) / rect.width;
      const ny = (clientY - rect.top) / rect.height;
      return [nx * session.workWidth, ny * session.workHeight];
    },
    [session],
  );

  const handleSplitPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    draggingSplitRef.current = true;
    const onMove = (ev: PointerEvent) => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (!rect || rect.width <= 0) return;
      const pct = ((ev.clientX - rect.left) / rect.width) * 100;
      setSplitPct(Math.max(4, Math.min(96, pct)));
    };
    const onUp = () => {
      draggingSplitRef.current = false;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const handleStagePointerDown = (e: React.PointerEvent, explicitStageEl?: HTMLElement | null) => {
    if (e.button !== 0 || draggingSplitRef.current || !session) return;

    if (brushTool === 'pan' || isPeekingOriginal) {
      e.preventDefault();
      panningRef.current = {
        active: true,
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
      const onMove = (ev: PointerEvent) => {
        if (!panningRef.current.active) return;
        setPan({
          x: panningRef.current.origPanX + (ev.clientX - panningRef.current.startX),
          y: panningRef.current.origPanY + (ev.clientY - panningRef.current.startY),
        });
      };
      const onUp = () => {
        panningRef.current.active = false;
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('pointercancel', onUp);
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('pointercancel', onUp);
      return;
    }

    const pt = clientToImageCoords(e.clientX, e.clientY, explicitStageEl);
    if (!pt) return;

    e.preventDefault();
    const targetVal: 0 | 255 = brushTool === 'restore' ? 255 : 0;
    const preStroke = readAlphaFromMaskCanvas(session.maskCanvas);
    const radiusScale = session.workWidth / Math.max(1, session.naturalWidth);
    const brushRadiusPx = Math.max(2, brushSize * 0.5 * Math.max(0.55, radiusScale));

    paintingRef.current = {
      active: true,
      lastX: pt[0],
      lastY: pt[1],
      snapshot: preStroke,
      targetVal,
    };

    paintMaskCanvasLine(
      session.maskCanvas,
      preStroke,
      pt[0],
      pt[1],
      pt[0],
      pt[1],
      brushRadiusPx,
      brushSoftness,
      brushOpacity,
      targetVal,
    );
    setMaskVersion((v) => v + 1);

    const onMove = (ev: PointerEvent) => {
      if (!paintingRef.current.active || !paintingRef.current.snapshot) return;
      const curPt = clientToImageCoords(ev.clientX, ev.clientY, explicitStageEl);
      if (!curPt) return;
      paintMaskCanvasLine(
        session.maskCanvas,
        paintingRef.current.snapshot,
        paintingRef.current.lastX,
        paintingRef.current.lastY,
        curPt[0],
        curPt[1],
        brushRadiusPx,
        brushSoftness,
        brushOpacity,
        paintingRef.current.targetVal,
      );
      paintingRef.current.lastX = curPt[0];
      paintingRef.current.lastY = curPt[1];
      setMaskVersion((v) => v + 1);
    };

    const onUp = () => {
      if (paintingRef.current.active && paintingRef.current.snapshot) {
        pushMaskUndoSnapshot(paintingRef.current.snapshot);
      }
      paintingRef.current.active = false;
      paintingRef.current.snapshot = null;
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  // Zoom 25%..800% synced
  const handleWheelZoom = (e: React.WheelEvent) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    setZoom((z) => Math.max(0.25, Math.min(8, Number((z * factor).toFixed(2)))));
  };

  const handleFitView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleResetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setSplitPct(50);
  };

  // Dynamic output dimensions, MP, RGBA RAM, strategy, warning threshold
  const natW = session?.naturalWidth ?? 1080;
  const natH = session?.naturalHeight ?? 1080;
  const effectiveScale = labMode !== 'bg-remove' && upscaleEnabled ? scale : 1;
  const outW = natW * effectiveScale;
  const outH = natH * effectiveScale;
  const megapixels = ((outW * outH) / 1_000_000).toFixed(1);
  const rawRgbaBytes = outW * outH * 4;
  const rawRgbaLabel = formatBytesCompact(rawRgbaBytes);
  const strategyLabel = getUpscaleStrategy(scale);
  const exceedsSafeBounds = outW > 16000 || outH > 16000 || rawRgbaBytes > 500_000_000;

  const afterBadgeLabel = useMemo(() => {
    if (applyUpscale && applyBgRemove) return `AFTER • ${scale}× Upscaled / BG Removed`;
    if (applyUpscale) return `AFTER • ${scale}× Upscaled`;
    if (applyBgRemove) return 'AFTER • BG Removed';
    return 'AFTER • Preview';
  }, [applyUpscale, applyBgRemove, scale]);

  const bgPreviewStyle = useMemo<React.CSSProperties>(() => {
    if (bgSwatch === 'black') return { backgroundColor: '#050505' };
    if (bgSwatch === 'white') return { backgroundColor: '#FFFFFF' };
    if (bgSwatch === 'custom') return { backgroundColor: customBgColor };
    return {};
  }, [bgSwatch, customBgColor]);

  // Build clean RGBA composite canvas for export / Send to Editor (never leaks red overlay)
  const getExportCompositeCanvas = useCallback((): HTMLCanvasElement | null => {
    const visibleCanvas =
      compareMode === 'side-by-side' ? sideAfterCanvasRef.current : afterCanvasRef.current;
    if (maskView === 'composite' || !enhancedData || !refinedMask) {
      return visibleCanvas;
    }
    const cleanCanvas = document.createElement('canvas');
    renderAfterCanvas(cleanCanvas, enhancedData, refinedMask, {
      applyBgRemove,
      maskView: 'composite',
    });
    return cleanCanvas;
  }, [applyBgRemove, compareMode, enhancedData, maskView, refinedMask]);

  // Export via modal + mockBridge
  const handleConfirmExport = async () => {
    const srcCanvas = getExportCompositeCanvas();
    if (!srcCanvas) return;
    setExporting(true);
    try {
      const stem = (session?.fileName || 'product_shot').replace(/\.[^.]+$/, '');
      const result = await mockBridge.exportProcessedImage(srcCanvas, {
        format: exportFormat,
        quality: exportQuality / 100,
        fileNameBase: `${stem}_${applyUpscale ? `${scale}x_` : ''}${applyBgRemove ? 'cutout' : 'enhanced'}`,
        targetWidth: outW,
        targetHeight: outH,
        flattenBgColor: bgSwatch === 'white' ? '#FFFFFF' : bgSwatch === 'custom' ? customBgColor : '#050505',
      });
      const a = document.createElement('a');
      a.href = result.dataUrl;
      a.download = result.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setExportModalOpen(false);
      toast(
        `Exported ${result.fileName} (${result.width} × ${result.height} px · ${formatBytesCompact(result.sizeBytes)})`,
      );
    } finally {
      setExporting(false);
    }
  };

  // Send processed PNG (with alpha transparency) directly to Framern Editing Page
  const handleSendToEditor = async () => {
    const srcCanvas = getExportCompositeCanvas();
    if (!srcCanvas) return;
    const stem = (session?.fileName || 'product_shot').replace(/\.[^.]+$/, '');
    const exported = await mockBridge.exportProcessedImage(srcCanvas, {
      format: 'png',
      quality: 1,
      fileNameBase: stem,
      targetWidth: Math.min(2160, outW),
      targetHeight: Math.min(2160, outH),
    });
    sendImageToEditor(
      exported.dataUrl,
      `${stem} (${applyUpscale ? `${scale}×` : 'Cutout'})`,
    );
  };

  const zoomPctLabel = `${Math.round(zoom * 100)}%`;

  return (
    <div
      data-perf="editing"
      className="w-full h-full flex-1 min-h-0 flex flex-col overflow-hidden bg-[#050505] text-on-surface"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFileUpload(e.dataTransfer.files?.[0]);
      }}
    >
      {/* Hidden upload input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          handleFileUpload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />

      {/* 1. Slim Workspace Header Strip */}
      <div className="h-12 shrink-0 bg-[#0E0E10] border-b border-border-hairline px-4 flex items-center justify-between gap-3">
        {/* Left: Mode segmented toggle (layoutId) + File info + Upload */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            role="tablist"
            aria-label="Image Lab mode"
            className="inline-flex items-center p-0.5 rounded-lg bg-[#050505] border border-border-hairline shrink-0"
          >
            {MODE_LABELS.map((m) => {
              const active = labMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSelectLabMode(m.id)}
                  className={`relative h-7 px-3 rounded-md text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active ? 'text-accent-ink font-semibold' : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="imagelab-mode-pill"
                      transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                      className="absolute inset-0 rounded-md bg-accent"
                    />
                  )}
                  <span className="relative z-10">{m.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden lg:flex items-center gap-2 min-w-0">
            <span className="inline-flex items-center h-7 px-2.5 rounded-md bg-surface-card border border-border-hairline font-mono text-[11px] tabular-nums text-on-surface-muted whitespace-nowrap truncate max-w-[300px]">
              {session?.fileName ?? 'product_shot.png'} • {natW} × {natH} px •{' '}
              {formatBytesCompact(session?.fileSizeBytes ?? 2_480_000)}
            </span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-md border border-border-strong bg-transparent hover:bg-surface-elevated text-[11.5px] font-medium text-on-surface whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-on-surface-muted" />
              <span>Upload / Replace</span>
            </button>
          </div>
        </div>

        {/* Right: Comparison mode toggle + Zoom + 100% + Fit */}
        <div className="flex items-center gap-2 shrink-0">
          <div
            role="tablist"
            aria-label="Before and after comparison mode"
            className="inline-flex items-center p-0.5 rounded-lg bg-[#050505] border border-border-hairline"
          >
            {COMPARE_LABELS.map((cm) => {
              const active = compareMode === cm.id || (cm.id === 'peek-original' && spacePeekActive);
              return (
                <button
                  key={cm.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setCompareMode(cm.id)}
                  className={`h-7 px-2.5 rounded-md text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-accent text-accent-ink font-semibold'
                      : 'text-on-surface-muted hover:text-on-surface'
                  }`}
                >
                  {cm.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 pl-2 border-l border-border-hairline">
            <span className="h-7 min-w-[48px] px-2 rounded-md bg-surface-card border border-border-hairline font-mono text-[11px] tabular-nums text-on-surface inline-flex items-center justify-center whitespace-nowrap">
              {zoomPctLabel}
            </span>
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="h-7 px-2 rounded-md border border-border-hairline bg-transparent hover:bg-surface-elevated font-mono text-[11px] text-on-surface-muted hover:text-on-surface whitespace-nowrap cursor-pointer transition-colors"
            >
              100%
            </button>
            <button
              type="button"
              onClick={handleFitView}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-border-strong bg-transparent hover:bg-surface-elevated text-[11.5px] font-medium text-on-surface whitespace-nowrap cursor-pointer transition-colors"
            >
              <Maximize2 className="w-3 h-3 text-on-surface-muted" />
              <span>Fit</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-Zone Body: Dominant Interactive Canvas + 310px Inspector */}
      <div className="flex-1 min-h-0 flex overflow-hidden">
        {/* 2. Dominant Live Before/After Canvas */}
        <section
          ref={viewportRef}
          aria-label="Live Before and After Canvas"
          onWheel={handleWheelZoom}
          onPointerMove={(e) => {
            if (!viewportRef.current) return;
            const rect = viewportRef.current.getBoundingClientRect();
            setCursorInfo({
              visible: true,
              x: e.clientX - rect.left,
              y: e.clientY - rect.top,
            });
          }}
          onPointerLeave={() => setCursorInfo((c) => ({ ...c, visible: false }))}
          className={`flex-1 min-w-0 h-full relative overflow-hidden flex items-center justify-center p-5 pb-16 select-none ${
            bgSwatch === 'checkerboard' ? 'checkerboard-viewport' : ''
          }`}
          style={bgPreviewStyle}
        >
          {/* Drag & Drop upload cue */}
          {dragOver && (
            <div className="absolute inset-4 z-30 rounded-xl border-2 border-dashed border-accent bg-black/80 flex flex-col items-center justify-center gap-2 pointer-events-none">
              <Upload className="w-6 h-6 text-on-surface" />
              <span className="text-[13px] font-semibold text-on-surface">
                Drop PNG, JPG, or WEBP image into Image Lab
              </span>
            </div>
          )}

          {/* Corner Before/After tags in Split mode */}
          {compareMode === 'split' && (
            <>
              <div className="pointer-events-none absolute top-3.5 left-4 z-20 inline-flex items-center h-6 px-2.5 rounded-full bg-[#050505]/90 border border-white/15 font-mono text-[10.5px] tracking-tight text-zinc-200 whitespace-nowrap">
                {spacePeekActive ? 'PEEK • Original (Space)' : 'BEFORE • Original'}
              </div>
              {!spacePeekActive && (
                <div className="pointer-events-none absolute top-3.5 right-4 z-20 inline-flex items-center h-6 px-2.5 rounded-full bg-[#050505]/90 border border-white/20 font-mono text-[10.5px] tracking-tight text-white whitespace-nowrap">
                  {afterBadgeLabel}
                </div>
              )}
            </>
          )}

          {/* SPLIT SLIDER OR PEEK ORIGINAL CANVAS VIEW */}
          {compareMode !== 'side-by-side' ? (
            <div
              className="relative flex items-center justify-center w-full h-full"
              style={{
                transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
            >
              <div
                ref={stageRef}
                onPointerDown={(e) => handleStagePointerDown(e, stageRef.current)}
                style={{
                  aspectRatio: `${natW} / ${natH}`,
                  cursor:
                    brushTool === 'pan' || isPeekingOriginal ? 'grab' : 'crosshair',
                }}
                className="relative h-full max-h-[540px] max-w-full rounded-lg overflow-hidden border border-white/[0.10]"
              >
                <div
                  className={`absolute inset-0 ${
                    bgSwatch === 'checkerboard' ? 'checkerboard-viewport' : ''
                  }`}
                  style={bgPreviewStyle}
                />

                <canvas
                  ref={beforeCanvasRef}
                  className="absolute inset-0 w-full h-full block pointer-events-none"
                  style={
                    isPeekingOriginal
                      ? undefined
                      : { clipPath: `inset(0 ${100 - splitPct}% 0 0)` }
                  }
                />

                <canvas
                  ref={afterCanvasRef}
                  className={`absolute inset-0 w-full h-full block pointer-events-none ${
                    isPeekingOriginal ? 'hidden' : ''
                  }`}
                  style={{ clipPath: `inset(0 0 0 ${splitPct}%)` }}
                />

                {compareMode === 'peek-original' && !spacePeekActive && (
                  <div className="pointer-events-none absolute top-3 left-3 z-20 inline-flex items-center h-6 px-2.5 rounded-full bg-[#050505]/90 border border-white/15 font-mono text-[10.5px] text-zinc-200">
                    BEFORE • Original
                  </div>
                )}

                {compareMode === 'split' && !spacePeekActive && (
                  <div
                    role="separator"
                    aria-orientation="vertical"
                    aria-label="Before and After split divider"
                    aria-valuenow={Math.round(splitPct)}
                    onPointerDown={handleSplitPointerDown}
                    style={{ left: `${splitPct}%` }}
                    className="absolute inset-y-0 -translate-x-1/2 w-6 z-20 flex items-center justify-center cursor-ew-resize group"
                  >
                    <div className="w-[1.5px] h-full bg-white/90 group-hover:bg-white transition-colors" />
                    <div className="absolute w-8 h-8 rounded-full bg-white text-[#050505] border border-black/25 flex items-center justify-center group-hover:scale-105 transition-transform">
                      <ArrowLeftRight className="w-3.5 h-3.5 stroke-[2.2]" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* SIDE-BY-SIDE DUAL SYNCED PANES */
            <div className="w-full h-full grid grid-cols-2 gap-4 items-center justify-items-center">
              <div
                onPointerDown={(e) => {
                  if (brushTool === 'pan') handleStagePointerDown(e, stageRef.current);
                }}
                className="relative w-full h-full flex items-center justify-center rounded-lg border border-white/[0.08] bg-[#050505]/75 overflow-hidden p-3"
              >
                <span className="pointer-events-none absolute top-3 left-3 z-10 inline-flex items-center h-6 px-2.5 rounded-full bg-[#050505]/90 border border-white/15 font-mono text-[10.5px] text-zinc-200">
                  BEFORE • Original
                </span>
                <div
                  style={{
                    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                    aspectRatio: `${natW} / ${natH}`,
                  }}
                  className="max-h-full max-w-full rounded overflow-hidden border border-white/[0.08]"
                >
                  <canvas
                    ref={sideBeforeCanvasRef}
                    className="w-full h-full block pointer-events-none"
                  />
                </div>
              </div>

              <div
                className={`relative w-full h-full flex items-center justify-center rounded-lg border border-white/[0.08] overflow-hidden p-3 ${
                  bgSwatch === 'checkerboard' ? 'checkerboard-viewport' : ''
                }`}
                style={bgPreviewStyle}
              >
                <span className="pointer-events-none absolute top-3 right-3 z-10 inline-flex items-center h-6 px-2.5 rounded-full bg-[#050505]/90 border border-white/20 font-mono text-[10.5px] text-white">
                  {afterBadgeLabel}
                </span>
                <div
                  ref={stageRef}
                  onPointerDown={(e) => handleStagePointerDown(e, stageRef.current)}
                  style={{
                    transform: `translate3d(${pan.x}px, ${pan.y}px, 0) scale(${zoom})`,
                    aspectRatio: `${natW} / ${natH}`,
                    cursor: brushTool === 'pan' ? 'grab' : 'crosshair',
                  }}
                  className="max-h-full max-w-full rounded overflow-hidden border border-white/[0.08]"
                >
                  <canvas
                    ref={sideAfterCanvasRef}
                    className="w-full h-full block pointer-events-none"
                  />
                </div>
                <canvas ref={beforeCanvasRef} className="hidden" />
                <canvas ref={afterCanvasRef} className="hidden" />
              </div>
            </div>
          )}

          {/* Initial decode shimmer */}
          {loadingImage && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#050505]/80">
              <div className="w-[340px] h-[340px] rounded-xl framern-shimmer border border-border-hairline" />
            </div>
          )}

          {/* Live brush ring cursor preview */}
          {cursorInfo.visible &&
            brushTool !== 'pan' &&
            !isPeekingOriginal &&
            !draggingSplitRef.current && (
              <div
                aria-hidden="true"
                style={{
                  left: cursorInfo.x,
                  top: cursorInfo.y,
                  width: Math.max(8, brushSize * zoom),
                  height: Math.max(8, brushSize * zoom),
                }}
                className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full border z-20 ${
                  brushTool === 'restore'
                    ? 'border-white/95 bg-white/10'
                    : 'border-rose-400/95 bg-rose-500/10'
                }`}
              />
            )}

          {/* Slim Bottom Floating Toolbar centered over canvas */}
          <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-20 rounded-full bg-[#0E0E10] border border-white/[0.12] px-2 py-1 flex items-center gap-1">
            <button
              type="button"
              onClick={() => setBrushTool('restore')}
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                brushTool === 'restore'
                  ? 'bg-accent text-accent-ink font-semibold'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              <span>Restore</span>
            </button>
            <button
              type="button"
              onClick={() => setBrushTool('erase')}
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                brushTool === 'erase'
                  ? 'bg-accent text-accent-ink font-semibold'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Erase</span>
            </button>
            <button
              type="button"
              onClick={() => setBrushTool('pan')}
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                brushTool === 'pan'
                  ? 'bg-accent text-accent-ink font-semibold'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <Hand className="w-3.5 h-3.5" />
              <span>Pan</span>
            </button>

            <span className="w-px h-4 bg-border-hairline mx-1" aria-hidden="true" />

            <button
              type="button"
              onClick={() =>
                setCompareMode((cur) => (cur === 'peek-original' ? 'split' : 'peek-original'))
              }
              title="Hold Space or click to peek Original"
              className={`inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11.5px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                isPeekingOriginal
                  ? 'bg-accent text-accent-ink font-semibold'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              {isPeekingOriginal ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              <span>Peek</span>
            </button>

            <span className="w-px h-4 bg-border-hairline mx-1" aria-hidden="true" />

            <button
              type="button"
              onClick={handleUndoMask}
              disabled={historyCounts.undo === 0}
              aria-label="Undo mask edit"
              title="Undo mask edit"
              className="w-7 h-7 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handleRedoMask}
              disabled={historyCounts.redo === 0}
              aria-label="Redo mask edit"
              title="Redo mask edit"
              className="w-7 h-7 rounded-full flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-35 disabled:pointer-events-none cursor-pointer transition-colors"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>

            <span className="w-px h-4 bg-border-hairline mx-1" aria-hidden="true" />

            <button
              type="button"
              onClick={handleResetView}
              className="inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full text-[11.5px] font-medium text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated whitespace-nowrap transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset View</span>
            </button>
          </div>
        </section>

        {/* 3. Right Inspector Panel (310px, scrollable inside viewport + sticky footer) */}
        <aside
          aria-label="Image Lab Inspector"
          className="w-[310px] shrink-0 h-full bg-[#0E0E10] border-l border-border-hairline flex flex-col overflow-hidden"
        >
          <div className="flex-1 min-h-0 overflow-y-auto p-3 flex flex-col gap-3 framern-scroll">
            {/* Card 1: Super-Resolution Upscale */}
            <div className="rounded-lg bg-[#050505] border border-border-hairline p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[12.5px] font-semibold text-on-surface tracking-tight">
                  Super-Resolution Upscale
                </h2>
                <button
                  type="button"
                  role="switch"
                  aria-checked={upscaleEnabled}
                  aria-label="Enable Super-Resolution Upscale"
                  onClick={handleToggleUpscaleSwitch}
                  className={`relative w-9 h-5 rounded-full border transition-colors cursor-pointer shrink-0 ${
                    upscaleEnabled
                      ? 'bg-accent border-accent'
                      : 'bg-surface-elevated border-border-strong'
                  }`}
                >
                  <span
                    className={`block w-3.5 h-3.5 rounded-full transition-transform ${
                      upscaleEnabled
                        ? 'translate-x-[18px] bg-accent-ink'
                        : 'translate-x-[2px] bg-on-surface-muted'
                    }`}
                  />
                </button>
              </div>

              {/* 3x2 Selectable Scale Buttons (2x, 4x, 6x, 8x, 12x, 16x) */}
              <div
                className={`grid grid-cols-3 gap-1.5 transition-opacity ${
                  upscaleEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none'
                }`}
              >
                {UPSCALE_SCALES.map((presetScale) => {
                  const active = scale === presetScale;
                  return (
                    <button
                      key={presetScale}
                      type="button"
                      onClick={() => setScale(presetScale)}
                      className={`h-7 rounded-md font-mono text-[11.5px] font-medium tabular-nums border transition-colors cursor-pointer ${
                        active
                          ? 'bg-accent text-accent-ink border-accent font-semibold'
                          : 'bg-surface-card text-on-surface-muted border-border-hairline hover:text-on-surface hover:border-border-strong'
                      }`}
                    >
                      {presetScale}x
                    </button>
                  );
                })}
              </div>

              {/* Preset Dropdown */}
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-medium text-on-surface-muted">
                  Model Preset
                </span>
                <select
                  value={preset}
                  onChange={(e) => setPreset(e.target.value as ImageLabUpscalePreset)}
                  disabled={!upscaleEnabled}
                  className="h-8 px-2.5 rounded-md bg-[#0E0E10] border border-border-hairline focus:border-border-strong text-[12px] text-on-surface focus:outline-none cursor-pointer disabled:opacity-45"
                >
                  {PRESET_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value} className="bg-[#0E0E10]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              {/* Compact Sliders: Denoise, Sharpen, Detail Recovery */}
              <div
                className={`flex flex-col gap-2.5 transition-opacity ${
                  upscaleEnabled ? 'opacity-100' : 'opacity-45 pointer-events-none'
                }`}
              >
                <SliderRow label="Denoise" value={denoise} suffix="%" min={0} max={100} onChange={setDenoise} />
                <SliderRow label="Sharpen" value={sharpen} suffix="%" min={0} max={100} onChange={setSharpen} />
                <SliderRow
                  label="Detail Recovery"
                  value={detailRecovery}
                  suffix="%"
                  min={0}
                  max={100}
                  onChange={setDetailRecovery}
                />
              </div>

              {/* Live Calculated Output Metadata (Monospace) */}
              <div className="rounded-md bg-[#0E0E10] border border-border-hairline px-2.5 py-2 flex flex-col gap-1 font-mono text-[10.5px] leading-snug text-on-surface-muted tabular-nums">
                <div className="flex items-center justify-between gap-2">
                  <span>Output</span>
                  <span className="text-on-surface font-medium">
                    {outW} × {outH} px ({megapixels} MP)
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Raw RGBA RAM</span>
                  <span className="text-on-surface">~{rawRgbaLabel}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span>Strategy</span>
                  <span className="text-on-surface">{strategyLabel}</span>
                </div>
              </div>

              {/* Subtle Warning Badge when edge > 16000 px or RAM > ~500 MB */}
              {exceedsSafeBounds && upscaleEnabled && (
                <div className="rounded-md bg-amber-500/10 border border-amber-400/30 px-2.5 py-1.5 flex items-start gap-2 text-[11px] text-amber-200">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-300" />
                  <span className="leading-snug">
                    High memory budget (&gt;16k edge or ~500 MB RGBA). Uses Tiled + Disk Stream.
                  </span>
                </div>
              )}

              {/* Apply Upscale Action + Simulated Progress Bar with Cancel */}
              {upscaleProgress ? (
                <div className="rounded-md bg-[#0E0E10] border border-border-strong p-2.5 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                    <span className="text-on-surface truncate">{upscaleProgress.stage}</span>
                    <span className="text-on-surface shrink-0">{upscaleProgress.percent}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-[#050505] overflow-hidden">
                    <div
                      className="h-full bg-accent transition-[width] duration-75"
                      style={{ width: `${upscaleProgress.percent}%` }}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleCancelUpscale}
                    className="h-7 px-2.5 rounded border border-border-strong bg-transparent hover:bg-surface-elevated text-[11px] font-medium text-on-surface inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                    <span>Cancel</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleApplyUpscale}
                  className="w-full h-8 px-3 rounded-md bg-surface-elevated border border-border-strong hover:bg-surface-hover text-[12px] font-medium text-on-surface flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-on-surface" />
                  <span>Apply Upscale ({scale}×)</span>
                </button>
              )}
            </div>

            {/* Card 2: Background Remover & Custom Edit */}
            <div className="rounded-lg bg-[#050505] border border-border-hairline p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-[12.5px] font-semibold text-on-surface tracking-tight">
                  Background Remover &amp; Custom Edit
                </h2>
              </div>

              <button
                type="button"
                onClick={handleAutoRemoveBg}
                disabled={processingBg}
                className="w-full h-8 px-3 rounded-md bg-surface-elevated border border-border-strong hover:bg-surface-hover text-[12px] font-medium text-on-surface flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Sparkles className="w-3.5 h-3.5 text-on-surface" />
                <span>{processingBg ? 'Segmenting Subject...' : 'Auto Remove Background'}</span>
              </button>

              {/* Manual Mask Brush */}
              <div className="flex flex-col gap-2 pt-2 border-t border-border-hairline">
                <span className="text-[11px] font-medium text-on-surface-muted">
                  Manual Mask Brush
                </span>
                <div className="grid grid-cols-2 gap-1 p-0.5 rounded-md bg-[#0E0E10] border border-border-hairline">
                  <button
                    type="button"
                    onClick={() => setBrushTool('restore')}
                    className={`h-7 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      brushTool === 'restore'
                        ? 'bg-accent text-accent-ink font-semibold'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    Restore Object
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrushTool('erase')}
                    className={`h-7 rounded text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      brushTool === 'erase'
                        ? 'bg-accent text-accent-ink font-semibold'
                        : 'text-on-surface-muted hover:text-on-surface'
                    }`}
                  >
                    Erase Area
                  </button>
                </div>

                <div className="flex flex-col gap-2 pt-0.5">
                  <SliderRow
                    label="Brush Size"
                    value={brushSize}
                    suffix=" px"
                    min={4}
                    max={160}
                    onChange={setBrushSize}
                  />
                  <SliderRow
                    label="Softness / Feather"
                    value={brushSoftness}
                    suffix="%"
                    min={0}
                    max={100}
                    onChange={setBrushSoftness}
                  />
                  <SliderRow
                    label="Opacity"
                    value={brushOpacity}
                    suffix="%"
                    min={10}
                    max={100}
                    onChange={setBrushOpacity}
                  />
                </div>
              </div>

              {/* Quick Mask Utilities: Reset Mask, Invert Mask, Keep All, Clear All */}
              <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-border-hairline">
                <button
                  type="button"
                  onClick={handleResetMask}
                  className="h-7 px-2 rounded border border-border-hairline bg-[#0E0E10] hover:border-border-strong text-[11px] text-on-surface-muted hover:text-on-surface inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset Mask</span>
                </button>
                <button
                  type="button"
                  onClick={handleInvertMask}
                  className="h-7 px-2 rounded border border-border-hairline bg-[#0E0E10] hover:border-border-strong text-[11px] text-on-surface-muted hover:text-on-surface inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <FlipHorizontal2 className="w-3 h-3" />
                  <span>Invert Mask</span>
                </button>
                <button
                  type="button"
                  onClick={handleKeepAllMask}
                  className="h-7 px-2 rounded border border-border-hairline bg-[#0E0E10] hover:border-border-strong text-[11px] text-on-surface-muted hover:text-on-surface inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <SquareCheck className="w-3 h-3" />
                  <span>Keep All</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearAllMask}
                  className="h-7 px-2 rounded border border-border-hairline bg-[#0E0E10] hover:border-border-strong text-[11px] text-on-surface-muted hover:text-on-surface inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                >
                  <SquareX className="w-3 h-3" />
                  <span>Clear All</span>
                </button>
              </div>

              {/* Edge Refine */}
              <div className="flex flex-col gap-2 pt-2 border-t border-border-hairline">
                <span className="text-[11px] font-medium text-on-surface-muted">
                  Edge Refine
                </span>
                <SliderRow
                  label="Feather Edge"
                  value={featherEdge}
                  suffix=" px"
                  min={0}
                  max={24}
                  onChange={setFeatherEdge}
                />
                <SliderRow
                  label="Shift Edge"
                  value={shiftEdge}
                  suffix=" px"
                  min={-20}
                  max={20}
                  onChange={setShiftEdge}
                />
              </div>

              {/* Mask View Mode */}
              <div className="flex flex-col gap-1.5 pt-2 border-t border-border-hairline">
                <span className="text-[11px] font-medium text-on-surface-muted">
                  Mask View Mode
                </span>
                <div className="grid grid-cols-3 gap-1 p-0.5 rounded-md bg-[#0E0E10] border border-border-hairline">
                  {(
                    [
                      { id: 'composite', label: 'Composite' },
                      { id: 'red-overlay', label: 'Red Overlay' },
                      { id: 'grayscale', label: 'Grayscale Mask' },
                    ] as const
                  ).map((mv) => {
                    const active = maskView === mv.id;
                    return (
                      <button
                        key={mv.id}
                        type="button"
                        onClick={() => setMaskView(mv.id)}
                        className={`h-7 px-1 rounded text-[10.5px] font-medium whitespace-nowrap truncate transition-colors cursor-pointer ${
                          active
                            ? 'bg-accent text-accent-ink font-semibold'
                            : 'text-on-surface-muted hover:text-on-surface'
                        }`}
                      >
                        {mv.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Background Preview Swatches */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border-hairline">
                <span className="text-[11px] font-medium text-on-surface-muted">
                  Background Preview
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Checkerboard background"
                    title="Checkerboard"
                    onClick={() => setBgSwatch('checkerboard')}
                    className={`w-6 h-6 rounded border checkerboard-sm cursor-pointer transition-transform ${
                      bgSwatch === 'checkerboard'
                        ? 'ring-2 ring-accent ring-offset-1 ring-offset-[#050505] border-white'
                        : 'border-border-strong hover:scale-105'
                    }`}
                  />
                  <button
                    type="button"
                    aria-label="Black background"
                    title="Black"
                    onClick={() => setBgSwatch('black')}
                    className={`w-6 h-6 rounded bg-[#050505] border cursor-pointer transition-transform ${
                      bgSwatch === 'black'
                        ? 'ring-2 ring-accent ring-offset-1 ring-offset-[#050505] border-white'
                        : 'border-border-strong hover:scale-105'
                    }`}
                  />
                  <button
                    type="button"
                    aria-label="White background"
                    title="White"
                    onClick={() => setBgSwatch('white')}
                    className={`w-6 h-6 rounded bg-white border cursor-pointer transition-transform ${
                      bgSwatch === 'white'
                        ? 'ring-2 ring-accent ring-offset-1 ring-offset-[#050505] border-white'
                        : 'border-border-strong hover:scale-105'
                    }`}
                  />
                  <label
                    title="Custom Color"
                    onClick={() => setBgSwatch('custom')}
                    style={{ backgroundColor: customBgColor }}
                    className={`relative w-6 h-6 rounded border cursor-pointer overflow-hidden transition-transform ${
                      bgSwatch === 'custom'
                        ? 'ring-2 ring-accent ring-offset-1 ring-offset-[#050505] border-white'
                        : 'border-border-strong hover:scale-105'
                    }`}
                  >
                    <input
                      type="color"
                      aria-label="Custom background preview color"
                      value={customBgColor}
                      onChange={(e) => {
                        setCustomBgColor(e.target.value);
                        setBgSwatch('custom');
                      }}
                      className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
                    />
                  </label>
                </div>
              </div>
            </div>
          </div>

          {/* Sticky Bottom Action Footer inside Inspector */}
          <div className="shrink-0 p-3 border-t border-border-hairline bg-[#0E0E10] flex items-center gap-2">
            <button
              type="button"
              onClick={handleSendToEditor}
              className="flex-1 h-9 px-2.5 rounded-md border border-border-strong bg-transparent hover:bg-surface-elevated text-[11.5px] font-medium text-on-surface inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-on-surface-muted" />
              <span>Send to Editor</span>
            </button>
            <button
              type="button"
              onClick={() => setExportModalOpen(true)}
              className="flex-[1.15] h-9 px-3 rounded-md bg-accent text-accent-ink hover:opacity-90 text-[11.5px] font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-opacity"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Image</span>
            </button>
          </div>
        </aside>
      </div>

      {/* Format & Quality Export Modal */}
      <ModalShell
        open={exportModalOpen}
        title="Export Processed Image"
        onClose={() => setExportModalOpen(false)}
        maxWidth="max-w-[420px]"
        footer={
          <>
            <button
              type="button"
              onClick={() => setExportModalOpen(false)}
              className="h-9 px-4 rounded bg-surface-elevated border border-border-strong text-[13px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmExport}
              disabled={exporting}
              className="h-9 px-4 rounded bg-accent text-accent-ink text-[13px] font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {exporting ? 'Rendering...' : `Download ${exportFormat.toUpperCase()}`}
            </button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-on-surface-muted">Format</span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'png', title: 'PNG', sub: 'RGBA Alpha' },
                  { id: 'webp', title: 'WEBP', sub: 'Compact Alpha' },
                  { id: 'jpg', title: 'JPG', sub: 'Flattened' },
                ] as const
              ).map((fmt) => {
                const active = exportFormat === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setExportFormat(fmt.id)}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-accent text-accent-ink border-accent'
                        : 'bg-surface-elevated text-on-surface border-border-hairline hover:border-border-strong'
                    }`}
                  >
                    <div className="font-mono text-[12px] font-semibold">{fmt.title}</div>
                    <div
                      className={`text-[10.5px] ${
                        active ? 'text-accent-ink/80' : 'text-on-surface-muted'
                      }`}
                    >
                      {fmt.sub}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {exportFormat !== 'png' && (
            <SliderRow
              label="Compression Quality"
              value={exportQuality}
              suffix="%"
              min={10}
              max={100}
              onChange={setExportQuality}
            />
          )}

          <div className="rounded-md bg-canvas border border-border-hairline p-3 font-mono text-[11px] text-on-surface-muted flex flex-col gap-1 tabular-nums">
            <div className="flex items-center justify-between">
              <span>Output Dimensions</span>
              <span className="text-on-surface">
                {outW} × {outH} px
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>Pass Mode</span>
              <span className="text-on-surface">
                {applyUpscale ? `${scale}× ${strategyLabel}` : 'Native 1×'}
              </span>
            </div>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}

function SliderRow({
  label,
  value,
  suffix,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  suffix: string;
  min: number;
  max: number;
  onChange: (next: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <div className="flex items-center justify-between text-[11px]">
        <span className="text-on-surface-muted">{label}</span>
        <span className="font-mono tabular-nums text-on-surface">
          {value > 0 && min < 0 ? `+${value}` : value}
          {suffix}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full framern-range"
      />
    </label>
  );
}
