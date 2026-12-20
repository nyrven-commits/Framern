import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Download,
  FileAudio,
  FileImage,
  Film,
  Image as ImageIcon,
  Loader2,
  Music,
  RefreshCw,
  Scissors,
  Share2,
  Sparkles,
  Upload,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  baseName,
  downloadBlob,
  encodeCanvas,
  extensionOf,
  formatBytes,
  formatDuration,
  formatDurationTenths,
  loadImageElement,
  mediaKindOf,
  placeholderFile,
  probeVideo,
  runTimedProgress,
  shareBlob,
  type VideoMeta,
} from '../utils/mediaTools';

type ToastFn = (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;

// ============================================================================
// SHARED PIECES
// ============================================================================

function useFileUrl(file: File | null): string {
  const [url, setUrl] = useState('');
  useEffect(() => {
    if (!file) {
      setUrl('');
      return;
    }
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}

function FilePicker({
  accept,
  label,
  onFiles,
  multiple,
  primary = true,
}: {
  accept: string;
  label: string;
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  primary?: boolean;
}) {
  return (
    <label
      className={
        primary
          ? 'inline-flex items-center gap-2 h-9 px-4 rounded-md bg-accent text-accent-ink text-[12px] font-semibold cursor-pointer hover:opacity-90 transition-opacity'
          : 'inline-flex items-center gap-2 h-8 px-3 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[11px] cursor-pointer hover:bg-surface-hover transition-colors'
      }
    >
      <Upload className="w-3.5 h-3.5" />
      {label}
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          const list = e.target.files;
          if (list && list.length > 0) onFiles(Array.from(list));
          e.target.value = '';
        }}
      />
    </label>
  );
}

function ProgressBar({
  percent,
  label,
  onCancel,
}: {
  percent: number;
  label: string;
  onCancel: () => void;
}) {
  return (
    <div className="space-y-1.5 p-3 rounded-lg bg-surface-card border border-border-hairline">
      <div className="flex items-center justify-between text-[11px] text-on-surface-muted">
        <span className="flex items-center gap-1.5">
          <Loader2 className="w-3.5 h-3.5 animate-spin text-accent" />
          {label}
        </span>
        <button
          type="button"
          onClick={onCancel}
          className="text-[11px] text-on-surface-muted hover:text-on-surface cursor-pointer"
        >
          Cancel
        </button>
      </div>
      <div className="h-1.5 rounded-full bg-canvas overflow-hidden">
        <div
          className="h-full bg-accent transition-[width] duration-100"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="text-right text-[10px] font-mono text-on-surface-subtle tabular-nums">
        {percent}%
      </div>
    </div>
  );
}

function ResultActions({
  blob,
  filename,
  label = 'Save',
  onToast,
}: {
  blob: Blob | File;
  filename: string;
  label?: string;
  onToast: ToastFn;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        onClick={() => {
          downloadBlob(blob, filename);
          onToast(`Saved ${filename}`, 'success');
        }}
        className="h-9 px-4 rounded-md bg-accent text-accent-ink text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-90"
      >
        <Download className="w-3.5 h-3.5" />
        {label}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const how = await shareBlob(blob, filename);
            onToast(
              how === 'shared' ? 'Shared' : `Saved ${filename}`,
              'success',
            );
          } finally {
            setBusy(false);
          }
        }}
        className="h-9 px-4 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[12px] flex items-center gap-1.5 cursor-pointer hover:bg-surface-hover disabled:opacity-40"
      >
        <Share2 className="w-3.5 h-3.5" />
        Share
      </button>
    </div>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  disabled,
}: {
  options: Array<{ value: T; label: string; hint?: string }>;
  value: T;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(o.value)}
            title={o.hint}
            className={`px-3 py-1.5 rounded-md border text-[11px] cursor-pointer transition-colors disabled:opacity-40 ${
              active
                ? 'bg-accent text-accent-ink border-transparent font-semibold'
                : 'bg-surface-card border-border-hairline text-on-surface-muted hover:text-on-surface hover:border-border-strong'
            }`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="text-[10px] font-mono uppercase tracking-wider text-on-surface-subtle">
        {label}
      </div>
      {children}
    </div>
  );
}

const AUDIO_ACCEPT = 'video/*';

// ============================================================================
// 1. COMPRESS
// ============================================================================

type CompressLevel = 'low' | 'medium' | 'high' | 'discord' | 'custom';
type DiscordTier = 'free' | 'basic' | 'nitro';
type ImageFormat = 'jpeg' | 'webp';

const DISCORD_LIMITS: Record<DiscordTier, { label: string; bytes: number }> = {
  free: { label: 'Free (20 MB)', bytes: 20 * 1024 * 1024 },
  basic: { label: 'Nitro Basic (50 MB)', bytes: 50 * 1024 * 1024 },
  nitro: { label: 'Nitro (1 GB)', bytes: 1024 * 1024 * 1024 },
};

interface CompressResult {
  blob: Blob;
  url: string;
  name: string;
  mime: string;
  width?: number;
  height?: number;
}

function CompressTool({ onToast }: { onToast: ToastFn }) {
  const [file, setFile] = useState<File | null>(null);
  const kind = file ? mediaKindOf(file) : null;
  const isVideo = kind === 'video';
  const isImage = kind === 'image';
  const url = useFileUrl(file);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [imageSize, setImageSize] = useState<{ w: number; h: number } | null>(null);

  const [level, setLevel] = useState<CompressLevel>('medium');
  const [tier, setTier] = useState<DiscordTier>('free');
  const [customSize, setCustomSize] = useState('original');
  const [customQuality, setCustomQuality] = useState('good');
  const [customTarget, setCustomTarget] = useState('8');
  const [customFps, setCustomFps] = useState('original');
  const [customSound, setCustomSound] = useState('good');
  const [customFormat, setCustomFormat] = useState<ImageFormat>('jpeg');

  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const [progressLabel, setProgressLabel] = useState('Compressing…');
  const cancelRef = useRef(false);
  const [result, setResult] = useState<CompressResult | null>(null);
  const [showAfter, setShowAfter] = useState(true);

  useEffect(() => {
    setResult(null);
    setMeta(null);
    setImageSize(null);
    setLevel('medium');
    if (!file || !url) return;
    let alive = true;
    if (isVideo) {
      probeVideo(url).then((m) => {
        if (alive) setMeta(m);
      });
    } else if (isImage) {
      loadImageElement(url)
        .then((img) => {
          if (alive) setImageSize({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
        })
        .catch(() => {
          if (alive) onToast('Could not read that picture', 'error');
        });
    }
    return () => {
      alive = false;
    };
  }, [file, url, isVideo, isImage, onToast]);

  useEffect(
    () => () => {
      if (result?.url) URL.revokeObjectURL(result.url);
    },
    [result],
  );

  const originalBytes = file?.size ?? 0;
  const targetLimit = DISCORD_LIMITS[tier].bytes;

  const estimate = useMemo(() => {
    if (!file) return 0;
    if (isImage) {
      const base = originalBytes || 800 * 1024;
      const factor =
        level === 'low' ? 0.78 : level === 'medium' ? 0.5 : level === 'high' ? 0.28 : 0.45;
      if (level === 'discord') return Math.min(base, targetLimit * 0.92);
      if (level === 'custom') {
        const qFac =
          customQuality === 'best'
            ? 1
            : customQuality === 'good'
            ? 0.6
            : customQuality === 'small'
            ? 0.35
            : customQuality === 'smallest'
            ? 0.2
            : 0.5;
        const sizeFac =
          customSize === 'original' ? 1 : customSize === '2048' ? 1.1 : customSize === '1280' ? 0.55 : 0.3;
        if (customQuality === 'target') {
          return Math.max(40 * 1024, Math.min(base, Number(customTarget) * 1024 * 1024 || 8 * 1024 * 1024) * 0.9);
        }
        return Math.max(20 * 1024, base * qFac * sizeFac);
      }
      return Math.max(20 * 1024, base * factor);
    }
    // Video estimates use bitrate factors of the original file.
    const base = originalBytes || Math.max(1, meta?.duration ?? 10) * 2.2 * 1024 * 1024;
    if (level === 'low') return Math.round(base * 0.62);
    if (level === 'medium') return Math.round(base * 0.4);
    if (level === 'high') return Math.round(base * 0.22);
    if (level === 'discord') {
      return Math.min(Math.round(base * 0.45), Math.round(targetLimit * 0.92));
    }
    const resFac = customSize === 'original' ? 1 : customSize === '1080' ? 0.72 : customSize === '720' ? 0.42 : 0.22;
    const qFac =
      customQuality === 'best'
        ? 1
        : customQuality === 'good'
        ? 0.7
        : customQuality === 'small'
        ? 0.45
        : customQuality === 'smallest'
        ? 0.28
        : 0.5;
    const fpsFac = customFps === 'original' ? 1 : customFps === '60' ? 1.1 : customFps === '30' ? 0.82 : 0.66;
    const soundFac = customSound === 'off' ? 0.94 : customSound === 'small' ? 0.96 : customSound === 'best' ? 1.03 : 1;
    if (customQuality === 'target') {
      return Math.max(80 * 1024, Math.min(base, Number(customTarget) * 1024 * 1024 || 8 * 1024 * 1024) * 0.92);
    }
    return Math.round(base * resFac * qFac * fpsFac * soundFac);
  }, [
    file,
    isImage,
    originalBytes,
    level,
    targetLimit,
    customQuality,
    customSize,
    customTarget,
    customFps,
    customSound,
    meta,
  ]);

  const limitExceeded = level === 'discord' && estimate > targetLimit;

  const runCompress = async () => {
    if (!file || !url) return;
    if (busy) return;
    cancelRef.current = false;
    setBusy(true);
    setPercent(0);
    setProgressLabel('Compressing…');
    try {
      if (isImage) {
        const img = await loadImageElement(url);
        const naturalW = img.naturalWidth || 1;
        const naturalH = img.naturalHeight || 1;
        const pickMaxSide = () => {
          if (level === 'low') return Math.max(naturalW, naturalH);
          if (level === 'medium') return Math.min(1600, Math.max(naturalW, naturalH));
          if (level === 'high') return Math.min(1280, Math.max(naturalW, naturalH));
          if (level === 'discord') return Math.min(2048, Math.max(naturalW, naturalH));
          if (customSize === '2048') return 2048;
          if (customSize === '1280') return 1280;
          if (customSize === '800') return 800;
          return Math.max(naturalW, naturalH);
        };
        const pickQuality = () => {
          if (level === 'low') return 0.9;
          if (level === 'medium') return 0.78;
          if (level === 'high') return 0.62;
          if (customQuality === 'best') return 0.94;
          if (customQuality === 'small') return 0.5;
          if (customQuality === 'smallest') return 0.35;
          return 0.75;
        };
        const mime =
          level === 'custom' && customFormat === 'webp'
            ? 'image/webp'
            : extensionOf(file.name) === 'webp'
            ? 'image/webp'
            : 'image/jpeg';
        const side = pickMaxSide();
        const scale = Math.min(1, side / Math.max(naturalW, naturalH));
        const draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => {
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, w, h);
        };
        // Let the progress bar animate while the canvas encodes.
        const progressTask = runTimedProgress(700, setPercent, () => cancelRef.current);
        let out = await encodeCanvas(draw, naturalW * scale, naturalH * scale, mime, pickQuality());
        const finished = await progressTask;
        if (!finished) return;

        if (level === 'discord' && out.size > targetLimit) {
          let q = 0.7;
          let s = scale;
          for (let i = 0; i < 6 && out.size > targetLimit; i++) {
            q = Math.max(0.3, q - 0.12);
            s = Math.max(0.25, s * 0.85);
            out = await encodeCanvas(draw, naturalW * s, naturalH * s, mime, q);
          }
        }
        if (level === 'custom' && customQuality === 'target') {
          const targetBytes = Math.max(40 * 1024, (Number(customTarget) || 8) * 1024 * 1024);
          let q = 0.86;
          let s = scale;
          for (let i = 0; i < 7 && out.size > targetBytes; i++) {
            q = Math.max(0.28, q - 0.1);
            s = Math.max(0.3, s * 0.88);
            out = await encodeCanvas(draw, naturalW * s, naturalH * s, mime, q);
          }
        }
        setPercent(100);
        const ext = out.type === 'image/webp' ? 'webp' : 'jpg';
        const res: CompressResult = {
          blob: out,
          url: URL.createObjectURL(out),
          name: `${baseName(file.name)}-compressed.${ext}`,
          mime: out.type,
          width: Math.round(naturalW * scale),
          height: Math.round(naturalH * scale),
        };
        setResult(res);
        setShowAfter(true);
        onToast('Compression finished', 'success');
      } else {
        setProgressLabel(isVideo ? 'Compressing the video…' : 'Compressing…');
        const finished = await runTimedProgress(2400, setPercent, () => cancelRef.current);
        if (!finished) return;
        const outName = `${baseName(file.name)}-compressed.${extensionOf(file.name) || 'mp4'}`;
        const mock = placeholderFile(outName, file.type || 'video/mp4', file);
        setResult({
          blob: mock,
          url,
          name: outName,
          mime: file.type || 'video/mp4',
        });
        setShowAfter(true);
        onToast('Compression finished', 'success');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Compression failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  const cancel = () => {
    cancelRef.current = true;
    setBusy(false);
  };

  if (!file) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-[13px] text-on-surface-muted leading-relaxed max-w-xl">
          Compress makes a smaller copy of a video or a picture, for example to send it in a chat.
          Your original is never changed.
        </p>
        <FilePicker
          accept="video/*,image/*"
          label="Choose a video or picture"
          onFiles={(files) => setFile(files[0])}
        />
      </div>
    );
  }

  const sizeLine = result
    ? `${formatBytes(originalBytes)} → ${formatBytes(result.blob.size)} (${Math.max(
        0,
        Math.round((1 - result.blob.size / Math.max(1, originalBytes)) * 100),
      )}% smaller)`
    : limitExceeded
    ? `Too big for ${DISCORD_LIMITS[tier].label}. Try a stronger setting or a shorter video.`
    : originalBytes > 0 && Math.abs(estimate - originalBytes) / originalBytes < 0.04
    ? `About ${formatBytes(estimate)} (already about ${formatBytes(originalBytes)} — little to save)`
    : `About ${formatBytes(estimate)} (now ${formatBytes(originalBytes)})`;

  const resultSmaller = result ? result.blob.size < originalBytes : true;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-card border border-border-hairline">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-md bg-surface-elevated border border-border-hairline flex items-center justify-center shrink-0">
            {isVideo ? (
              <Film className="w-4 h-4 text-on-surface-muted" />
            ) : (
              <ImageIcon className="w-4 h-4 text-on-surface-muted" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-on-surface truncate">{file.name}</div>
            <div className="text-[10px] font-mono text-on-surface-subtle tabular-nums truncate">
              {formatBytes(originalBytes)}
              {isVideo && meta ? ` · ${formatDuration(meta.duration)} · ${meta.width}×${meta.height}` : ''}
              {isImage && imageSize ? ` · ${imageSize.w}×${imageSize.h}` : ''}
            </div>
          </div>
        </div>
        <label className="h-8 px-3 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[11px] flex items-center cursor-pointer hover:bg-surface-hover shrink-0">
          Change
          <input
            type="file"
            accept="video/*,image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                setFile(f);
                onToast(`Selected ${f.name}`);
              }
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <Field label="How small?">
        <Segmented<CompressLevel>
          value={level}
          onChange={setLevel}
          disabled={busy}
          options={[
            { value: 'low', label: 'Low', hint: 'Clearly smaller, looks almost the same' },
            { value: 'medium', label: 'Medium', hint: 'Small enough for chats and social apps' },
            { value: 'high', label: 'High', hint: 'As small as it can go and still look fine' },
            { value: 'discord', label: 'Discord' },
            { value: 'custom', label: 'Custom' },
          ]}
        />
      </Field>

      {level === 'discord' && (
        <Field label="Discord plan">
          <Segmented<DiscordTier>
            value={tier}
            onChange={setTier}
            disabled={busy}
            options={(Object.keys(DISCORD_LIMITS) as DiscordTier[]).map((k) => ({
              value: k,
              label: DISCORD_LIMITS[k].label,
            }))}
          />
        </Field>
      )}

      {level === 'custom' && (
        <div className="p-3 rounded-lg bg-surface-card border border-border-hairline grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Size">
            <select
              value={customSize}
              disabled={busy}
              onChange={(e) => setCustomSize(e.target.value)}
              className="w-full h-8 px-2 rounded-md bg-canvas border border-border-strong text-[12px] text-on-surface focus:outline-none focus:border-accent"
            >
              <option value="original">Original</option>
              {isImage ? (
                <>
                  <option value="2048">2048 px</option>
                  <option value="1280">1280 px</option>
                  <option value="800">800 px</option>
                </>
              ) : (
                <>
                  <option value="1080">1080p</option>
                  <option value="720">720p</option>
                  <option value="480">480p</option>
                </>
              )}
            </select>
          </Field>
          <Field label="Quality">
            <select
              value={customQuality}
              disabled={busy}
              onChange={(e) => setCustomQuality(e.target.value)}
              className="w-full h-8 px-2 rounded-md bg-canvas border border-border-strong text-[12px] text-on-surface focus:outline-none focus:border-accent"
            >
              <option value="best">Best</option>
              <option value="good">Good</option>
              <option value="small">Small</option>
              <option value="smallest">Smallest</option>
              <option value="target">Aim for a file size</option>
            </select>
          </Field>
          {customQuality === 'target' && (
            <Field label="Target size (MB)">
              <input
                type="number"
                min={1}
                max={isVideo ? 1024 : 50}
                value={customTarget}
                disabled={busy}
                onChange={(e) => setCustomTarget(e.target.value)}
                className="w-full h-8 px-2 rounded-md bg-canvas border border-border-strong text-[12px] text-on-surface focus:outline-none focus:border-accent"
              />
            </Field>
          )}
          {isVideo && (
            <>
              <Field label="Frame rate">
                <select
                  value={customFps}
                  disabled={busy}
                  onChange={(e) => setCustomFps(e.target.value)}
                  className="w-full h-8 px-2 rounded-md bg-canvas border border-border-strong text-[12px] text-on-surface focus:outline-none focus:border-accent"
                >
                  <option value="original">Original</option>
                  <option value="60">60</option>
                  <option value="30">30</option>
                  <option value="24">24</option>
                </select>
              </Field>
              <Field label="Sound">
                <select
                  value={customSound}
                  disabled={busy}
                  onChange={(e) => setCustomSound(e.target.value)}
                  className="w-full h-8 px-2 rounded-md bg-canvas border border-border-strong text-[12px] text-on-surface focus:outline-none focus:border-accent"
                >
                  <option value="off">Off</option>
                  <option value="small">Small</option>
                  <option value="good">Good</option>
                  <option value="best">Best</option>
                </select>
              </Field>
            </>
          )}
          {isImage && (
            <Field label="Format">
              <select
                value={customFormat}
                disabled={busy}
                onChange={(e) => setCustomFormat(e.target.value as ImageFormat)}
                className="w-full h-8 px-2 rounded-md bg-canvas border border-border-strong text-[12px] text-on-surface focus:outline-none focus:border-accent"
              >
                <option value="jpeg">JPEG</option>
                <option value="webp">WebP</option>
              </select>
            </Field>
          )}
        </div>
      )}

      {busy && <ProgressBar percent={percent} label={progressLabel} onCancel={cancel} />}

      {result && (
        <div className="space-y-3">
          <div className="text-[11px] font-mono uppercase tracking-wider text-on-surface-subtle flex items-center justify-between">
            <span>Result</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => setShowAfter(true)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-sans normal-case cursor-pointer border ${
                  showAfter
                    ? 'bg-accent text-accent-ink border-transparent font-semibold'
                    : 'bg-surface-card border-border-hairline text-on-surface-muted'
                }`}
              >
                After
              </button>
              <button
                type="button"
                onClick={() => setShowAfter(false)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-sans normal-case cursor-pointer border ${
                  !showAfter
                    ? 'bg-accent text-accent-ink border-transparent font-semibold'
                    : 'bg-surface-card border-border-hairline text-on-surface-muted'
                }`}
              >
                Before
              </button>
            </div>
          </div>
          <div className="rounded-lg overflow-hidden border border-border-hairline bg-black flex items-center justify-center min-h-[200px]">
            {isImage && result.mime.startsWith('image/') && result.url !== url ? (
              <img
                src={showAfter ? result.url : url}
                alt={showAfter ? result.name : file.name}
                className="max-h-[320px] max-w-full object-contain"
              />
            ) : isImage ? (
              <img
                src={url}
                alt={file.name}
                className="max-h-[320px] max-w-full object-contain"
                style={{ opacity: showAfter ? 1 : 0.75 }}
              />
            ) : (
              <video
                key={showAfter ? 'after' : 'before'}
                src={url}
                controls
                playsInline
                className="max-h-[320px] w-full bg-black"
              />
            )}
          </div>
          {!resultSmaller && (
            <div className="p-2.5 rounded-lg bg-warning/10 border border-warning/30 text-[11px] text-warning">
              It did not get smaller. Keeping your original is best.
            </div>
          )}
          <ResultActions
            blob={result.blob}
            filename={result.name}
            label="Save to gallery"
            onToast={onToast}
          />
        </div>
      )}

      <div className="pt-1 space-y-2">
        <div className="text-[11px] text-on-surface-muted">{sizeLine}</div>
        {!busy && (
          <button
            type="button"
            disabled={limitExceeded}
            onClick={() => void runCompress()}
            className="h-10 px-5 rounded-md bg-accent text-accent-ink text-[13px] font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Sparkles className="w-4 h-4" />
            {result ? 'Compress again' : 'Compress'}
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 2. TRIM
// ============================================================================

function TrimTool({ onToast }: { onToast: ToastFn }) {
  const [file, setFile] = useState<File | null>(null);
  const url = useFileUrl(file);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [mode, setMode] = useState<'fast' | 'exact'>('fast');
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const [result, setResult] = useState<{ blob: Blob; name: string; size: number } | null>(null);
  const cancelRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setMeta(null);
    setResult(null);
    setStart(0);
    setEnd(0);
    if (!file || !url) return;
    let alive = true;
    probeVideo(url).then((m) => {
      if (!alive) return;
      setMeta(m);
      setStart(0);
      setEnd(m.duration || 1);
    });
    return () => {
      alive = false;
    };
  }, [file, url]);

  const duration = meta?.duration ?? 0;
  const length = Math.max(0, end - start);

  const seekPreview = (t: number) => {
    const v = videoRef.current;
    if (v && Number.isFinite(v.duration)) {
      try {
        v.currentTime = Math.min(Math.max(0, t), Math.max(0, v.duration - 0.05));
      } catch {
        // Ignore seeking errors before metadata is ready.
      }
    }
  };

  const setStartSafe = (v: number) => {
    const next = Math.min(Math.max(0, v), Math.max(0, end - 0.1));
    setStart(next);
    seekPreview(next);
  };
  const setEndSafe = (v: number) => {
    const next = Math.max(Math.min(duration || v, v), start + 0.1);
    setEnd(next);
    seekPreview(next);
  };

  const estimated = file ? file.size * (length / Math.max(0.1, duration || 1)) : 0;

  const runTrim = async () => {
    if (!file || duration <= 0 || busy) return;
    cancelRef.current = false;
    setBusy(true);
    setPercent(0);
    const ok = await runTimedProgress(mode === 'fast' ? 1500 : 2600, setPercent, () => cancelRef.current);
    if (ok) {
      const name = `${baseName(file.name)}-trimmed.mp4`;
      const blob = placeholderFile(name, 'video/mp4', file);
      setResult({ blob, name, size: Math.max(1, Math.round(estimated)) });
      onToast('Trim finished', 'success');
    }
    setBusy(false);
  };

  if (!file) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-[13px] text-on-surface-muted leading-relaxed max-w-xl">
          Trim keeps the part of a video you choose and saves it as a new MP4 video. Your original
          is never changed.
        </p>
        <FilePicker accept="video/*" label="Choose a video" onFiles={(f) => setFile(f[0])} />
      </div>
    );
  }

  const fastNoCuts = mode === 'fast' && duration > 0 && duration < 3;

  return (
    <div className="space-y-4">
      <video
        ref={videoRef}
        src={url}
        controls
        playsInline
        className="w-full max-h-[300px] rounded-lg bg-black border border-border-hairline"
      />
      <div className="flex items-center justify-between gap-2 text-[11px] text-on-surface-muted">
        <span className="truncate font-mono">{file.name}</span>
        <label className="h-8 px-3 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[11px] flex items-center cursor-pointer hover:bg-surface-hover shrink-0">
          Change
          <input
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setFile(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <Field label="Part to keep">
        <div className="relative h-14 rounded-lg bg-canvas border border-border-hairline overflow-hidden">
          <div
            className="absolute inset-y-0 bg-accent/25 border-x border-accent"
            style={{
              left: `${duration > 0 ? (start / duration) * 100 : 0}%`,
              width: `${duration > 0 ? (length / duration) * 100 : 100}%`,
            }}
          />
          {Array.from({ length: 24 }).map((_, i) => (
            <span
              key={i}
              className="absolute top-1/2 -translate-y-1/2 w-px h-3 bg-white/15"
              style={{ left: `${(i / 23) * 100}%` }}
            />
          ))}
          <span className="absolute left-2 bottom-1.5 text-[9px] font-mono text-on-surface-subtle">
            {formatDurationTenths(duration)}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-[10px] text-on-surface-muted">
              <span>Start · {formatDurationTenths(start)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, duration)}
              step={0.05}
              value={start}
              disabled={busy}
              onChange={(e) => setStartSafe(Number(e.target.value))}
              className="w-full framern-range"
            />
            <div className="flex items-center gap-1.5 text-[10px] text-on-surface-muted">
              <span>Start</span>
              <button
                type="button"
                disabled={busy || start <= 0}
                onClick={() => setStartSafe(start - (mode === 'fast' ? 1 : 0.1))}
                className="w-6 h-6 rounded border border-border-strong bg-surface-card flex items-center justify-center cursor-pointer disabled:opacity-35"
                aria-label="Start earlier"
              >
                <ArrowLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={busy || start >= end - 0.1}
                onClick={() => setStartSafe(start + (mode === 'fast' ? 1 : 0.1))}
                className="w-6 h-6 rounded border border-border-strong bg-surface-card flex items-center justify-center cursor-pointer disabled:opacity-35"
                aria-label="Start later"
              >
                <span className="text-[11px] leading-none">›</span>
              </button>
            </div>
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-[10px] text-on-surface-muted">
              <span>End · {formatDurationTenths(end)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, duration)}
              step={0.05}
              value={end}
              disabled={busy}
              onChange={(e) => setEndSafe(Number(e.target.value))}
              className="w-full framern-range"
            />
            <div className="flex items-center gap-1.5 text-[10px] text-on-surface-muted">
              <span>End</span>
              <button
                type="button"
                disabled={busy || end <= start + 0.1}
                onClick={() => setEndSafe(end - 0.1)}
                className="w-6 h-6 rounded border border-border-strong bg-surface-card flex items-center justify-center cursor-pointer disabled:opacity-35"
                aria-label="End earlier"
              >
                <ArrowLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={busy || end >= duration}
                onClick={() => setEndSafe(end + 0.1)}
                className="w-6 h-6 rounded border border-border-strong bg-surface-card flex items-center justify-center cursor-pointer disabled:opacity-35"
                aria-label="End later"
              >
                <ArrowRightMini />
              </button>
            </div>
          </label>
        </div>
        <div className="text-[11px] text-on-surface-muted">
          Length · <span className="font-mono tabular-nums">{formatDurationTenths(length)}</span>
        </div>
      </Field>

      <Field label="How?">
        <Segmented<'fast' | 'exact'>
          value={mode}
          onChange={setMode}
          disabled={busy}
          options={[
            { value: 'fast', label: 'Fast' },
            { value: 'exact', label: 'Exact' },
          ]}
        />
        <p className="text-[10px] text-on-surface-subtle">
          {mode === 'fast'
            ? 'Fast does not re-encode, so it is quick and keeps the quality.'
            : 'Exact cuts precisely where you choose, but takes longer.'}
        </p>
        {fastNoCuts && (
          <p className="text-[10px] text-warning">
            This video has hardly any cut points, so Fast can only start at the beginning. Choose
            Exact to start anywhere.
          </p>
        )}
      </Field>

      {busy && <ProgressBar percent={percent} label="Trimming…" onCancel={() => (cancelRef.current = true)} />}

      {result && (
        <div className="space-y-2 p-3 rounded-lg bg-surface-card border border-border-hairline">
          <div className="flex items-center justify-between text-[11px] text-on-surface-muted">
            <span className="flex items-center gap-2 text-on-surface">
              <Film className="w-4 h-4 text-accent" />
              <span className="font-semibold">{result.name}</span>
            </span>
            <span className="font-mono tabular-nums">{formatBytes(result.size)}</span>
          </div>
          <ResultActions blob={result.blob} filename={result.name} label="Save" onToast={onToast} />
        </div>
      )}

      <div className="space-y-2">
        <div className="text-[11px] text-on-surface-muted">
          About {formatBytes(estimated)} · {formatDurationTenths(length)}
        </div>
        {!busy && (
          <button
            type="button"
            disabled={length < 0.1}
            onClick={() => void runTrim()}
            className="h-10 px-5 rounded-md bg-accent text-accent-ink text-[13px] font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-40"
          >
            <Scissors className="w-4 h-4" />
            Trim
          </button>
        )}
      </div>
    </div>
  );
}

function ArrowRightMini() {
  return <span className="text-[11px] leading-none">›</span>;
}

// ============================================================================
// 3. EXTRACT AUDIO
// ============================================================================

type AudioQuality = 'original' | 'best' | 'good' | 'small';

const AUDIO_KBPS: Record<AudioQuality, number> = {
  original: 256,
  best: 192,
  good: 128,
  small: 64,
};

function ExtractAudioTool({ onToast }: { onToast: ToastFn }) {
  const [file, setFile] = useState<File | null>(null);
  const url = useFileUrl(file);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [format, setFormat] = useState<'m4a' | 'mp3'>('m4a');
  const [quality, setQuality] = useState<AudioQuality>('good');
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const cancelRef = useRef(false);
  const [result, setResult] = useState<{ blob: Blob; name: string; size: number } | null>(null);

  useEffect(() => {
    setMeta(null);
    setResult(null);
    setFormat('m4a');
    setQuality('good');
    if (!file || !url) return;
    let alive = true;
    probeVideo(url).then((m) => {
      if (alive) setMeta(m);
    });
    return () => {
      alive = false;
    };
  }, [file, url]);

  useEffect(() => {
    if (format === 'mp3' && quality === 'original') setQuality('good');
  }, [format, quality]);

  const duration = meta?.duration ?? 0;
  const hasSound = !meta || meta.hasAudio;
  const kbps = AUDIO_KBPS[quality];
  const estBytes = Math.round((kbps * 1000 * duration) / 8 * 1.02);

  const runExtract = async () => {
    if (!file || busy || !hasSound) return;
    cancelRef.current = false;
    setBusy(true);
    setPercent(0);
    const ok = await runTimedProgress(1700, setPercent, () => cancelRef.current);
    if (ok) {
      const name = `${baseName(file.name)}.${format}`;
      const blob = placeholderFile(name, format === 'mp3' ? 'audio/mpeg' : 'audio/mp4', file);
      setResult({ blob, name, size: Math.max(1, estBytes) });
      onToast('Audio extracted', 'success');
    }
    setBusy(false);
  };

  if (!file) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-[13px] text-on-surface-muted leading-relaxed max-w-xl">
          Extract Audio saves the sound of a video as an audio file.
        </p>
        <FilePicker accept="video/*" label="Choose a video" onFiles={(f) => setFile(f[0])} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-card border border-border-hairline">
        <div className="flex items-center gap-2.5 min-w-0">
          <Film className="w-4 h-4 text-on-surface-muted shrink-0" />
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-on-surface truncate">{file.name}</div>
            <div className="text-[10px] font-mono text-on-surface-subtle truncate">
              {formatBytes(file.size)}
              {meta ? ` · ${formatDurationTenths(meta.duration)}` : ''}
            </div>
          </div>
        </div>
        <label className="h-8 px-3 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[11px] flex items-center cursor-pointer hover:bg-surface-hover shrink-0">
          Change
          <input
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setFile(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {!hasSound ? (
        <div className="p-3 rounded-lg bg-warning/10 border border-warning/30 text-[12px] text-warning">
          This video has no sound.
        </div>
      ) : (
        <>
          <Field label="Format">
            <Segmented<'m4a' | 'mp3'>
              value={format}
              onChange={setFormat}
              disabled={busy}
              options={[
                { value: 'm4a', label: 'M4A' },
                { value: 'mp3', label: 'MP3' },
              ]}
            />
          </Field>
          <Field label="Quality">
            <Segmented<AudioQuality>
              value={quality}
              onChange={setQuality}
              disabled={busy}
              options={[
                ...(format === 'm4a'
                  ? [{ value: 'original' as AudioQuality, label: 'Original' }]
                  : []),
                { value: 'best', label: 'Best' },
                { value: 'good', label: 'Good' },
                { value: 'small', label: 'Small' },
              ]}
            />
          </Field>

          {quality === 'original' && (
            <p className="text-[10px] text-on-surface-subtle">
              Original copies the sound as it is, with no loss, when the video's sound allows it.
            </p>
          )}

          {busy && (
            <ProgressBar percent={percent} label="Extracting the sound…" onCancel={() => (cancelRef.current = true)} />
          )}

          {result && (
            <div className="space-y-2 p-3 rounded-lg bg-surface-card border border-border-hairline">
              <div className="flex items-center justify-between text-[11px] text-on-surface-muted">
                <span className="flex items-center gap-2 text-on-surface min-w-0">
                  <FileAudio className="w-4 h-4 text-accent shrink-0" />
                  <span className="font-semibold truncate">{result.name}</span>
                </span>
                <span className="font-mono tabular-nums">{formatBytes(result.size)}</span>
              </div>
              <ResultActions blob={result.blob} filename={result.name} label="Save" onToast={onToast} />
            </div>
          )}

          <div className="space-y-2">
            <div className="text-[11px] text-on-surface-muted">
              About {formatBytes(estBytes)} · {formatDurationTenths(duration)}
            </div>
            {!busy && (
              <button
                type="button"
                onClick={() => void runExtract()}
                className="h-10 px-5 rounded-md bg-accent text-accent-ink text-[13px] font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90"
              >
                <Music className="w-4 h-4" />
                Extract
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ============================================================================
// 4. MAKE A GIF
// ============================================================================

function MakeGifTool({ onToast }: { onToast: ToastFn }) {
  const [file, setFile] = useState<File | null>(null);
  const url = useFileUrl(file);
  const [meta, setMeta] = useState<VideoMeta | null>(null);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [size, setSize] = useState<'320' | '480' | '720'>('480');
  const [fps, setFps] = useState<'10' | '15' | '24'>('15');
  const [loop, setLoop] = useState<'forever' | 'once'>('forever');
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const cancelRef = useRef(false);
  const [result, setResult] = useState<{ blob: Blob; name: string; size: number; frames: number } | null>(null);

  useEffect(() => {
    setMeta(null);
    setResult(null);
    setStart(0);
    setEnd(0);
    if (!file || !url) return;
    let alive = true;
    probeVideo(url).then((m) => {
      if (!alive) return;
      setMeta(m);
      setStart(0);
      setEnd(Math.min(m.duration || 1, 30));
    });
    return () => {
      alive = false;
    };
  }, [file, url]);

  const duration = meta?.duration ?? 0;
  const maxEnd = Math.min(duration, 30);
  const length = Math.max(0, end - start);
  const frames = Math.max(1, Math.ceil(length * Number(fps)));
  const px = Number(size);
  const estBytes = Math.round(frames * (px * px * 0.115 + 3800));
  const tooBig = estBytes > 25 * 1024 * 1024;

  const runGif = async () => {
    if (!file || busy || length <= 0.05) return;
    cancelRef.current = false;
    setBusy(true);
    setPercent(0);
    const ok = await runTimedProgress(2100, setPercent, () => cancelRef.current);
    if (ok) {
      const name = `${baseName(file.name)}.gif`;
      const blob = placeholderFile(name, 'image/gif', file);
      setResult({ blob, name, size: estBytes, frames });
      onToast('GIF finished', 'success');
    }
    setBusy(false);
  };

  if (!file) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-[13px] text-on-surface-muted leading-relaxed max-w-xl">
          Make a GIF turns part of a video into an animated GIF. A GIF can be up to 30 seconds long.
        </p>
        <FilePicker accept="video/*" label="Choose a video" onFiles={(f) => setFile(f[0])} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="text-[11px] font-mono text-on-surface-muted truncate">{file.name}</div>
        <label className="h-8 px-3 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[11px] flex items-center cursor-pointer hover:bg-surface-hover shrink-0">
          Change
          <input
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setFile(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <Field label="Part to keep (up to 30 seconds)">
        <div className="grid grid-cols-2 gap-3">
          <label className="block space-y-1">
            <div className="flex justify-between text-[10px] text-on-surface-muted">
              <span>Start</span>
              <span className="font-mono tabular-nums">{formatDurationTenths(start)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, maxEnd)}
              step={0.05}
              value={start}
              disabled={busy}
              onChange={(e) => setStart(Math.min(Number(e.target.value), Math.max(0, end - 0.1)))}
              className="w-full framern-range"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-[10px] text-on-surface-muted">
              <span>End</span>
              <span className="font-mono tabular-nums">{formatDurationTenths(end)}</span>
            </div>
            <input
              type="range"
              min={0}
              max={Math.max(0.1, maxEnd)}
              step={0.05}
              value={end}
              disabled={busy}
              onChange={(e) => setEnd(Math.max(Number(e.target.value), start + 0.1))}
              className="w-full framern-range"
            />
          </label>
        </div>
        <div className="text-[10px] text-on-surface-subtle">
          Selected {formatDurationTenths(length)} of {formatDurationTenths(duration)}
        </div>
      </Field>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Field label="Size">
          <Segmented<'320' | '480' | '720'>
            value={size}
            onChange={setSize}
            disabled={busy}
            options={[
              { value: '320', label: '320' },
              { value: '480', label: '480' },
              { value: '720', label: '720' },
            ]}
          />
        </Field>
        <Field label="Frame rate">
          <Segmented<'10' | '15' | '24'>
            value={fps}
            onChange={setFps}
            disabled={busy}
            options={[
              { value: '10', label: '10' },
              { value: '15', label: '15' },
              { value: '24', label: '24' },
            ]}
          />
        </Field>
        <Field label="Loop">
          <Segmented<'forever' | 'once'>
            value={loop}
            onChange={setLoop}
            disabled={busy}
            options={[
              { value: 'forever', label: 'Forever' },
              { value: 'once', label: 'Once' },
            ]}
          />
        </Field>
      </div>

      {busy && <ProgressBar percent={percent} label="Making the GIF…" onCancel={() => (cancelRef.current = true)} />}

      {tooBig && !busy && !result && (
        <div className="p-2.5 rounded-lg bg-warning/10 border border-warning/30 text-[11px] text-warning">
          This GIF will be big. Try a smaller size or a shorter part.
        </div>
      )}

      {result && (
        <div className="space-y-2 p-3 rounded-lg bg-surface-card border border-border-hairline">
          <div className="flex items-center justify-between text-[11px] text-on-surface-muted">
            <span className="flex items-center gap-2 text-on-surface min-w-0">
              <ImageIcon className="w-4 h-4 text-accent shrink-0" />
              <span className="font-semibold truncate">{result.name}</span>
            </span>
            <span className="font-mono tabular-nums">
              {formatBytes(result.size)} · {result.frames} frames
            </span>
          </div>
          <ResultActions blob={result.blob} filename={result.name} label="Save" onToast={onToast} />
        </div>
      )}

      <div className="space-y-2">
        <div className="text-[11px] text-on-surface-muted">
          About {formatBytes(estBytes)} · {frames} frames · {px} px · {fps} fps
        </div>
        {!busy && (
          <button
            type="button"
            disabled={length <= 0.05}
            onClick={() => void runGif()}
            className="h-10 px-5 rounded-md bg-accent text-accent-ink text-[13px] font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-40"
          >
            <Sparkles className="w-4 h-4" />
            Make GIF
          </button>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 5. MERGE
// ============================================================================

interface MergeItem {
  id: string;
  file: File;
  url: string;
  duration: number;
  width: number;
  height: number;
}

function MergeTool({ onToast }: { onToast: ToastFn }) {
  const [items, setItems] = useState<MergeItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const cancelRef = useRef(false);
  const [result, setResult] = useState<{ blob: Blob; name: string; size: number } | null>(null);
  const itemsRef = useRef<MergeItem[]>([]);
  itemsRef.current = items;

  useEffect(
    () => () => {
      itemsRef.current.forEach((it) => URL.revokeObjectURL(it.url));
    },
    [],
  );

  const addFiles = (files: File[]) => {
    const videos = files.filter((f) => mediaKindOf(f) === 'video');
    if (videos.length === 0) {
      onToast('Choose videos to merge', 'warning');
      return;
    }
    const added: MergeItem[] = videos.map((file, i) => ({
      id: `mv-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 5)}`,
      file,
      url: URL.createObjectURL(file),
      duration: 0,
      width: 0,
      height: 0,
    }));
    setItems((prev) => [...prev, ...added]);
    setResult(null);
    added.forEach((item) => {
      probeVideo(item.url).then((m) => {
        setItems((prev) =>
          prev.map((it) =>
            it.id === item.id
              ? { ...it, duration: m.duration, width: m.width, height: m.height }
              : it,
          ),
        );
      });
    });
  };

  const move = (id: string, dir: -1 | 1) => {
    setItems((prev) => {
      const idx = prev.findIndex((it) => it.id === id);
      const swap = idx + dir;
      if (idx < 0 || swap < 0 || swap >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[swap]] = [next[swap], next[idx]];
      return next;
    });
    setResult(null);
  };

  const remove = (id: string) => {
    setItems((prev) => {
      const target = prev.find((it) => it.id === id);
      if (target) URL.revokeObjectURL(target.url);
      return prev.filter((it) => it.id !== id);
    });
    setResult(null);
  };

  const first = items[0];
  const sameFormat =
    items.length > 1 &&
    items.every(
      (it) =>
        it.file.type === first.file.type &&
        (!it.width || !first.width || (it.width === first.width && it.height === first.height)),
    );
  const totalBytes = items.reduce((sum, it) => sum + it.file.size, 0);
  const totalDur = items.reduce((sum, it) => sum + it.duration, 0);
  const estBytes = sameFormat || items.length <= 1 ? totalBytes : Math.round(totalBytes * 0.94);

  const runMerge = async () => {
    if (items.length === 0 || busy) return;
    cancelRef.current = false;
    setBusy(true);
    setPercent(0);
    const ok = await runTimedProgress(2200, setPercent, () => cancelRef.current);
    if (ok) {
      const name = `${baseName(items[0].file.name)}-merged.mp4`;
      const blob = placeholderFile(name, 'video/mp4', items[0].file);
      setResult({ blob, name, size: Math.max(1, estBytes) });
      onToast('Merge finished', 'success');
    }
    setBusy(false);
  };

  return (
    <div className="space-y-4">
      <p className="text-[13px] text-on-surface-muted leading-relaxed max-w-xl">
        Merge joins several videos into one MP4 video, one after the other. Your originals are
        never changed.
      </p>

      <div className="flex items-center gap-2 flex-wrap">
        <FilePicker
          accept="video/*"
          label={items.length === 0 ? 'Add videos' : 'Add more videos'}
          multiple
          onFiles={addFiles}
        />
        <span className="text-[11px] text-on-surface-subtle">
          {items.length} video{items.length === 1 ? '' : 's'}
          {items.length > 0 && totalDur > 0 ? ` · ${formatDuration(totalDur)}` : ''}
        </span>
      </div>

      {items.length > 0 && (
        <div className="space-y-1.5">
          {items.map((it, idx) => (
            <div
              key={it.id}
              className="flex items-center gap-2.5 p-2 rounded-lg bg-surface-card border border-border-hairline"
            >
              <span className="w-5 text-center text-[10px] font-mono text-on-surface-subtle tabular-nums shrink-0">
                {idx + 1}
              </span>
              <video
                src={it.url}
                muted
                playsInline
                preload="metadata"
                className="w-16 h-10 rounded bg-black object-cover shrink-0 pointer-events-none"
              />
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-semibold text-on-surface truncate">{it.file.name}</div>
                <div className="text-[10px] font-mono text-on-surface-subtle tabular-nums truncate">
                  {formatBytes(it.file.size)}
                  {it.duration > 0 ? ` · ${formatDuration(it.duration)}` : ''}
                  {it.width > 0 ? ` · ${it.width}×${it.height}` : ''}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  disabled={busy || idx === 0}
                  onClick={() => move(it.id, -1)}
                  aria-label="Move up"
                  className="w-7 h-7 rounded border border-border-strong bg-canvas flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer disabled:opacity-30"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy || idx === items.length - 1}
                  onClick={() => move(it.id, 1)}
                  aria-label="Move down"
                  className="w-7 h-7 rounded border border-border-strong bg-canvas flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer disabled:opacity-30"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => remove(it.id)}
                  aria-label="Remove video"
                  className="w-7 h-7 rounded border border-border-strong bg-canvas flex items-center justify-center text-on-surface-muted hover:text-danger cursor-pointer disabled:opacity-30"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {items.length > 1 && !sameFormat && (
        <div className="p-2.5 rounded-lg bg-warning/10 border border-warning/30 text-[11px] text-warning">
          These videos differ, so they will be re-encoded.
        </div>
      )}
      {items.length > 1 && sameFormat && (
        <div className="p-2.5 rounded-lg bg-success/10 border border-success/30 text-[11px] text-success flex items-center gap-1.5">
          <Check className="w-3.5 h-3.5" />
          Same format: joined without re-encoding.
        </div>
      )}

      {busy && <ProgressBar percent={percent} label="Merging videos…" onCancel={() => (cancelRef.current = true)} />}

      {result && (
        <div className="space-y-2 p-3 rounded-lg bg-surface-card border border-border-hairline">
          <div className="flex items-center justify-between text-[11px] text-on-surface-muted">
            <span className="flex items-center gap-2 text-on-surface min-w-0">
              <Film className="w-4 h-4 text-accent shrink-0" />
              <span className="font-semibold truncate">{result.name}</span>
            </span>
            <span className="font-mono tabular-nums">{formatBytes(result.size)}</span>
          </div>
          <ResultActions blob={result.blob} filename={result.name} label="Save" onToast={onToast} />
        </div>
      )}

      {items.length > 0 && (
        <div className="space-y-2">
          <div className="text-[11px] text-on-surface-muted">
            About {formatBytes(estBytes)}
            {totalDur > 0 ? ` · ${formatDuration(totalDur)}` : ''}
          </div>
          {!busy && (
            <button
              type="button"
              disabled={items.length < 1}
              onClick={() => void runMerge()}
              className="h-10 px-5 rounded-md bg-accent text-accent-ink text-[13px] font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-40"
            >
              <LayersIcon />
              Merge
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function LayersIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3 3 8l9 5 9-5-9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </svg>
  );
}

// ============================================================================
// 6. CONVERT IMAGE
// ============================================================================

type ConvertFormat = 'png' | 'jpg' | 'webp' | 'gif';

function ConvertImageTool({ onToast }: { onToast: ToastFn }) {
  const [file, setFile] = useState<File | null>(null);
  const url = useFileUrl(file);
  const [format, setFormat] = useState<ConvertFormat>('png');
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [percent, setPercent] = useState(0);
  const [result, setResult] = useState<{
    blob: Blob;
    name: string;
    width: number;
    height: number;
  } | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');

  useEffect(() => {
    setDims(null);
    setResult(null);
    if (!file || !url) return;
    let alive = true;
    loadImageElement(url)
      .then((img) => {
        if (alive) setDims({ w: img.naturalWidth || 1, h: img.naturalHeight || 1 });
      })
      .catch(() => {
        if (alive) onToast('Could not read that picture', 'error');
      });
    return () => {
      alive = false;
    };
  }, [file, url, onToast]);

  useEffect(() => {
    if (!result) {
      setPreviewUrl('');
      return;
    }
    const u = URL.createObjectURL(result.blob);
    setPreviewUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [result]);

  const runConvert = async () => {
    if (!file || !url || busy) return;
    setBusy(true);
    setPercent(0);
    try {
      const img = await loadImageElement(url);
      const nw = img.naturalWidth || 1;
      const nh = img.naturalHeight || 1;
      // Animations can be up to 2048 × 2048 pixels.
      const scale = Math.min(1, 2048 / Math.max(nw, nh));
      const w = Math.max(1, Math.round(nw * scale));
      const h = Math.max(1, Math.round(nh * scale));
      const timer = window.setInterval(() => setPercent((p) => Math.min(88, p + 7)), 60);
      const draw = (ctx: CanvasRenderingContext2D, cw: number, ch: number) => {
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, cw, ch);
      };
      let blob: Blob;
      if (format === 'png') {
        blob = await encodeCanvas(draw, w, h, 'image/png');
      } else if (format === 'jpg') {
        blob = await encodeCanvas(draw, w, h, 'image/jpeg', 0.9);
      } else if (format === 'webp') {
        blob = await encodeCanvas(draw, w, h, 'image/webp', 0.92);
      } else {
        // No browser encodes animated GIF from canvas; ask for GIF and fall back to PNG bytes.
        blob = await encodeCanvas(draw, w, h, 'image/gif');
        if (blob.type !== 'image/gif') {
          blob = await encodeCanvas(draw, w, h, 'image/png');
          onToast('GIF encoding is limited in this browser — kept the first frame.', 'info');
        }
      }
      window.clearInterval(timer);
      setPercent(100);
      const ext = format === 'jpg' ? 'jpg' : format;
      setResult({
        blob,
        name: `${baseName(file.name)}.${ext}`,
        width: w,
        height: h,
      });
      onToast('Picture converted', 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not convert that picture', 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!file) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="text-[13px] text-on-surface-muted leading-relaxed max-w-xl">
          Convert Image turns a picture into PNG, JPG, WebP or GIF. JPG and GIF have no see-through
          parts, so transparent areas turn white.
        </p>
        <FilePicker accept="image/*" label="Choose a picture" onFiles={(f) => setFile(f[0])} />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 p-3 rounded-lg bg-surface-card border border-border-hairline">
        <div className="flex items-center gap-2.5 min-w-0">
          <FileImage className="w-4 h-4 text-on-surface-muted shrink-0" />
          <div className="min-w-0">
            <div className="text-[12px] font-semibold text-on-surface truncate">{file.name}</div>
            <div className="text-[10px] font-mono text-on-surface-subtle tabular-nums truncate">
              {formatBytes(file.size)}
              {dims ? ` · ${dims.w}×${dims.h}` : ''} · {extensionOf(file.name).toUpperCase() || 'IMAGE'}
            </div>
          </div>
        </div>
        <label className="h-8 px-3 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[11px] flex items-center cursor-pointer hover:bg-surface-hover shrink-0">
          Change
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) setFile(f);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="rounded-lg overflow-hidden border border-border-hairline bg-[repeating-conic-gradient(#1a1c25_0%_25%,#15161d_0%_50%)] bg-[length:16px_16px] flex items-center justify-center min-h-[180px] p-2">
          <img
            src={result && previewUrl ? previewUrl : url}
            alt={result ? result.name : file.name}
            className="max-h-[220px] max-w-full object-contain"
          />
        </div>
        <div className="space-y-3">
          <Field label="Convert to">
            <Segmented<ConvertFormat>
              value={format}
              onChange={(v) => {
                setFormat(v);
                setResult(null);
              }}
              disabled={busy}
              options={[
                { value: 'png', label: 'PNG' },
                { value: 'jpg', label: 'JPG' },
                { value: 'webp', label: 'WebP' },
                { value: 'gif', label: 'GIF' },
              ]}
            />
          </Field>
          <button
            type="button"
            disabled={busy}
            onClick={() => void runConvert()}
            className="h-10 px-5 rounded-md bg-accent text-accent-ink text-[13px] font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90 disabled:opacity-40"
          >
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
            Convert
          </button>
        </div>
      </div>

      {busy && <ProgressBar percent={percent} label="Converting the picture…" onCancel={() => undefined} />}

      {result && (
        <div className="space-y-2 p-3 rounded-lg bg-surface-card border border-border-hairline">
          <div className="text-[11px] text-on-surface-muted">
            New size: <span className="font-mono tabular-nums">{formatBytes(result.blob.size)}</span>
            {' · '}
            {result.width}×{result.height} · {result.name}
          </div>
          <ResultActions blob={result.blob} filename={result.name} label="Save" onToast={onToast} />
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 7. VIDEO DOWNLOADER (simulated)
// ============================================================================

const DOWNLOADER_ADDON_KEY = 'framern-video-downloader-addon';

const SUPPORTED_SITES = [
  'YouTube',
  'Vimeo',
  'TikTok',
  'X (Twitter)',
  'Reddit',
  'Facebook',
  'Instagram',
  'SoundCloud',
];

const PARTIAL_SITES: Array<{ name: string; limit: string }> = [
  {
    name: 'Instagram Stories',
    limit: 'Stories and private posts need a signed-in account, so they cannot be downloaded.',
  },
  {
    name: 'Facebook private groups',
    limit: 'Posts in private groups need a signed-in account, so they cannot be downloaded.',
  },
  {
    name: 'YouTube playlists',
    limit: 'Playlists cannot be downloaded; use a link to one video.',
  },
];

interface DownloadInfo {
  site: string;
  title: string;
  kind: 'Video' | 'Audio' | 'Post';
  duration: number;
  link: string;
}

interface DownloadQuality {
  id: string;
  label: string;
  mb: number;
}

const VIDEO_QUALITIES: DownloadQuality[] = [
  { id: '1080p60', label: '1080p60', mb: 255 },
  { id: '1080p', label: '1080p', mb: 180 },
  { id: '720p', label: '720p', mb: 95 },
  { id: '480p', label: '480p', mb: 42 },
];

const AUDIO_QUALITIES: DownloadQuality[] = [
  { id: '320k', label: '320 kbps', mb: 34 },
  { id: '256k', label: '256 kbps', mb: 27 },
  { id: '128k', label: '128 kbps', mb: 14 },
];

function fakeHash(input: string): number {
  let h = 7;
  for (let i = 0; i < input.length; i++) h = (h * 31 + input.charCodeAt(i)) % 1000003;
  return h;
}

function VideoDownloaderTool({
  onToast,
  onNewProject,
  onOpenCompress,
}: {
  onToast: ToastFn;
  onNewProject: () => void;
  onOpenCompress: () => void;
}) {
  const [addonInstalled, setAddonInstalled] = useState(() => {
    try {
      return localStorage.getItem(DOWNLOADER_ADDON_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [addonBusy, setAddonBusy] = useState(false);
  const [addonPercent, setAddonPercent] = useState(0);
  const [link, setLink] = useState('');
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<DownloadInfo | null>(null);
  const [saveMode, setSaveMode] = useState<'both' | 'video' | 'audio'>('both');
  const [qualityId, setQualityId] = useState('1080p');
  const [downloading, setDownloading] = useState(false);
  const [percent, setPercent] = useState(0);
  const [done, setDone] = useState<string | null>(null);
  const [openLimit, setOpenLimit] = useState<string | null>(null);
  const cancelRef = useRef(false);
  const addonCancelRef = useRef(false);

  const installAddon = async () => {
    if (addonBusy) return;
    addonCancelRef.current = false;
    setAddonBusy(true);
    setAddonPercent(0);
    const ok = await runTimedProgress(1900, setAddonPercent, () => addonCancelRef.current);
    if (ok) {
      try {
        localStorage.setItem(DOWNLOADER_ADDON_KEY, '1');
      } catch {
        // Storage can be unavailable in private windows.
      }
      setAddonInstalled(true);
      onToast('The Video downloader add-on is ready', 'success');
    }
    setAddonBusy(false);
  };

  const checkLink = async () => {
    const raw = link.trim();
    setInfo(null);
    setDone(null);
    setError(null);
    if (!raw) {
      setError('Paste a link first.');
      return;
    }
    let candidate = raw;
    if (!/^https?:\/\//i.test(candidate)) candidate = `https://${candidate}`;
    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      setError('That does not look like a link.');
      return;
    }
    setChecking(true);
    await new Promise((r) => window.setTimeout(r, 550));
    setChecking(false);
    const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
    const path = parsed.pathname.toLowerCase();
    const full = parsed.href.toLowerCase();

    if (/instagram\.com$/.test(host) && /\/(stories|private)/.test(path)) {
      setError('Stories and private posts need a signed-in account, so they cannot be downloaded.');
      return;
    }
    if (/(youtube\.com|youtu\.be)$/.test(host) && (parsed.searchParams.has('list') || path.startsWith('/playlist'))) {
      setError('Playlists cannot be downloaded. Use a link to one video.');
      return;
    }
    if (/private/.test(full)) {
      setError('This post is private or needs a signed-in account.');
      return;
    }

    const siteMap: Array<[RegExp, string, DownloadInfo['kind']]> = [
      [/youtube\.com$|youtu\.be$/, 'YouTube', 'Video'],
      [/vimeo\.com$/, 'Vimeo', 'Video'],
      [/tiktok\.com$/, 'TikTok', 'Video'],
      [/twitter\.com$|x\.com$/, 'X (Twitter)', 'Video'],
      [/reddit\.com$|redd\.it$/, 'Reddit', 'Video'],
      [/facebook\.com$|fb\.watch$/, 'Facebook', 'Video'],
      [/instagram\.com$/, 'Instagram', 'Video'],
      [/soundcloud\.com$/, 'SoundCloud', 'Audio'],
    ];
    const match = siteMap.find(([re]) => re.test(host));
    if (!match) {
      setError('This site is not supported.');
      return;
    }
    const [, site, kind] = match;
    const seed = fakeHash(full);
    const duration = 35 + (seed % 620);
    let title = `${site} ${kind.toLowerCase()}`;
    if (site === 'YouTube') {
      const id = host === 'youtu.be' ? parsed.pathname.slice(1) : parsed.searchParams.get('v') ?? '';
      title = id ? `YouTube video · ${id.slice(0, 8)}` : 'YouTube video';
    } else if (site === 'Vimeo') {
      const id = parsed.pathname.split('/').filter(Boolean)[0] ?? '';
      if (id && /^\d+$/.test(id)) title = `Vimeo video · ${id}`;
    } else if (site === 'SoundCloud') {
      const parts = parsed.pathname.split('/').filter(Boolean);
      title = parts.length > 1 ? `SoundCloud · ${parts[1]}` : 'SoundCloud track';
    } else if (path.includes('/reel') || path.includes('/shorts')) {
      title = `${site} short video`;
    }
    setInfo({ site, title, kind, duration, link: candidate });
    setSaveMode(kind === 'Audio' ? 'audio' : 'both');
    setQualityId(kind === 'Audio' ? '256k' : '1080p');
  };

  const qualities = saveMode === 'audio' || info?.kind === 'Audio' ? AUDIO_QUALITIES : VIDEO_QUALITIES;
  const chosen = qualities.find((q) => q.id === qualityId) ?? qualities[0];

  const runDownload = async () => {
    if (!info || downloading) return;
    cancelRef.current = false;
    setDownloading(true);
    setPercent(0);
    setDone(null);
    const ok = await runTimedProgress(2300, setPercent, () => cancelRef.current);
    if (ok) {
      const where = saveMode === 'audio' || info.kind === 'Audio' ? 'Music/AbsentMotion' : 'Movies/AbsentMotion';
      setDone(`Saved to ${where}`);
      onToast(`Saved to ${where}`, 'success');
    }
    setDownloading(false);
  };

  if (!addonInstalled) {
    return (
      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-surface-card border border-border-strong space-y-3 max-w-xl">
          <div className="flex items-center gap-2">
            <Video className="w-4 h-4 text-accent" />
            <h3 className="text-[14px] font-semibold text-on-surface">Downloads need an add-on</h3>
          </div>
          <p className="text-[12px] text-on-surface-muted leading-relaxed">
            The Video Downloader needs a free one-time download of about 25 MB. The add-on brings
            the open source tools Python and yt-dlp. You can remove it again in Settings with
            Delete Video downloader add-on.
          </p>
          {addonBusy && (
            <ProgressBar
              percent={addonPercent}
              label="Getting the add-on…"
              onCancel={() => (addonCancelRef.current = true)}
            />
          )}
          {!addonBusy && (
            <button
              type="button"
              onClick={() => void installAddon()}
              className="h-9 px-4 rounded-md bg-accent text-accent-ink text-[12px] font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90"
            >
              <Download className="w-3.5 h-3.5" />
              Get the add-on
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Field label="Link">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <input
              type="url"
              value={link}
              disabled={downloading}
              onChange={(e) => {
                setLink(e.target.value);
                setError(null);
                setInfo(null);
                setDone(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void checkLink();
              }}
              placeholder="Paste a video link"
              className="w-full h-9 pl-3 pr-9 rounded-md bg-canvas border border-border-strong text-[12px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none focus:border-accent"
            />
            {link && (
              <button
                type="button"
                onClick={() => {
                  setLink('');
                  setInfo(null);
                  setError(null);
                  setDone(null);
                }}
                aria-label="Clear link"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-6 h-6 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <button
            type="button"
            disabled={downloading}
            onClick={async () => {
              try {
                const text = await navigator.clipboard.readText();
                if (text) {
                  setLink(text.trim());
                  setError(null);
                  setInfo(null);
                  setDone(null);
                  onToast('Link pasted');
                } else {
                  onToast('The clipboard is empty', 'info');
                }
              } catch {
                onToast('Clipboard is unavailable — paste with Ctrl+V', 'warning');
              }
            }}
            className="h-9 px-3 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[11px] cursor-pointer hover:bg-surface-hover shrink-0"
          >
            Paste
          </button>
          <button
            type="button"
            disabled={checking || downloading}
            onClick={() => void checkLink()}
            className="h-9 px-4 rounded-md bg-accent text-accent-ink text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-90 disabled:opacity-40 shrink-0"
          >
            {checking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            Check
          </button>
        </div>
      </Field>

      {error && (
        <div className="p-2.5 rounded-lg bg-error/10 border border-error/30 text-[11px] text-error">
          {error}
        </div>
      )}

      {info && (
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-3 rounded-lg bg-surface-card border border-border-hairline">
            <div className="w-20 h-14 rounded-md bg-gradient-to-br from-accent/35 via-surface-elevated to-canvas border border-border-hairline flex items-center justify-center shrink-0">
              {info.kind === 'Audio' ? (
                <Music className="w-5 h-5 text-accent" />
              ) : (
                <Film className="w-5 h-5 text-accent" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[12px] font-semibold text-on-surface truncate">{info.title}</div>
              <div className="text-[11px] text-on-surface-muted">
                {info.site} · {info.kind} · {formatDuration(info.duration)}
              </div>
            </div>
          </div>

          <Field label="What to save">
            <Segmented<'both' | 'video' | 'audio'>
              value={info.kind === 'Audio' ? 'audio' : saveMode}
              onChange={(v) => {
                setSaveMode(v);
                setDone(null);
                setQualityId(v === 'audio' ? '256k' : '1080p');
              }}
              disabled={downloading || info.kind === 'Audio'}
              options={[
                ...(info.kind === 'Audio'
                  ? []
                  : ([
                      { value: 'both', label: 'Video and audio' },
                      { value: 'video', label: 'Video only' },
                    ] as Array<{ value: 'both' | 'video' | 'audio'; label: string }>)),
                { value: 'audio', label: 'Audio only' },
              ]}
            />
          </Field>

          <Field label="Quality">
            <div className="flex flex-col gap-1.5">
              {qualities.map((q) => {
                const active = q.id === chosen.id;
                return (
                  <button
                    key={q.id}
                    type="button"
                    disabled={downloading}
                    onClick={() => setQualityId(q.id)}
                    className={`flex items-center justify-between px-3 py-2 rounded-md border text-[12px] cursor-pointer disabled:opacity-50 ${
                      active
                        ? 'bg-accent/15 border-accent text-on-surface font-semibold'
                        : 'bg-surface-card border-border-hairline text-on-surface-muted hover:border-border-strong hover:text-on-surface'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${
                          active ? 'border-accent' : 'border-border-strong'
                        }`}
                      >
                        {active && <span className="w-1.5 h-1.5 rounded-full bg-accent" />}
                      </span>
                      {q.label}
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">about {q.mb} MB</span>
                  </button>
                );
              })}
            </div>
          </Field>

          {downloading && (
            <ProgressBar percent={percent} label="Downloading…" onCancel={() => (cancelRef.current = true)} />
          )}

          {done && (
            <div className="space-y-2 p-3 rounded-lg bg-surface-card border border-border-hairline">
              <div className="flex items-center gap-2 text-[12px] text-success font-semibold">
                <Check className="w-4 h-4" />
                {done}
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={onNewProject}
                  className="h-8 px-3 rounded-md bg-accent text-accent-ink text-[11px] font-semibold cursor-pointer hover:opacity-90"
                >
                  New project
                </button>
                <button
                  type="button"
                  onClick={onOpenCompress}
                  className="h-8 px-3 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[11px] cursor-pointer hover:bg-surface-hover"
                >
                  Compress
                </button>
              </div>
            </div>
          )}

          {!downloading && (
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => void runDownload()}
                className="h-10 px-5 rounded-md bg-accent text-accent-ink text-[13px] font-semibold flex items-center gap-2 cursor-pointer hover:opacity-90"
              >
                <Download className="w-4 h-4" />
                Download
              </button>
              <p className="text-[10px] text-on-surface-subtle">
                Only download what you have the right to use.
              </p>
            </div>
          )}
        </div>
      )}

      <div className="p-3 rounded-lg bg-surface-card border border-border-hairline space-y-2">
        <div className="text-[11px] font-semibold text-on-surface">Supported</div>
        <div className="flex flex-wrap gap-1.5 text-[11px] text-on-surface-muted">
          {SUPPORTED_SITES.map((s) => (
            <span key={s} className="px-2 py-0.5 rounded bg-surface-elevated border border-border-hairline">
              {s}
            </span>
          ))}
        </div>
        <div className="text-[11px] font-semibold text-on-surface pt-1">Partially supported</div>
        <div className="flex flex-wrap gap-1.5">
          {PARTIAL_SITES.map((s) => (
            <button
              key={s.name}
              type="button"
              onClick={() => setOpenLimit((v) => (v === s.name ? null : s.name))}
              className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${
                openLimit === s.name
                  ? 'bg-accent/15 border-accent text-on-surface'
                  : 'bg-surface-elevated border-border-hairline text-on-surface-muted hover:text-on-surface'
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
        {openLimit && (
          <p className="text-[11px] text-on-surface-muted">
            {PARTIAL_SITES.find((s) => s.name === openLimit)?.limit}
          </p>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// TOOLS PAGE
// ============================================================================

type ToolId =
  | 'compress'
  | 'trim'
  | 'extract-audio'
  | 'make-gif'
  | 'merge'
  | 'convert-image'
  | 'video-downloader'
  | 'enhance-image';

interface ToolDef {
  id: ToolId;
  name: string;
  blurb: string;
  icon: React.ReactNode;
  group: 'main' | 'more';
}

const TOOL_DEFS: ToolDef[] = [
  {
    id: 'compress',
    name: 'Compress',
    blurb: 'Make a video or picture smaller for chats and social apps.',
    icon: <Sparkles className="w-4 h-4" />,
    group: 'main',
  },
  {
    id: 'trim',
    name: 'Trim',
    blurb: 'Keep the part of a video you choose and save a new MP4.',
    icon: <Scissors className="w-4 h-4" />,
    group: 'main',
  },
  {
    id: 'extract-audio',
    name: 'Extract Audio',
    blurb: 'Save the sound of a video as an M4A or MP3 file.',
    icon: <Music className="w-4 h-4" />,
    group: 'main',
  },
  {
    id: 'video-downloader',
    name: 'Video Downloader',
    blurb: 'Save a video from a link to your device.',
    icon: <Download className="w-4 h-4" />,
    group: 'main',
  },
  {
    id: 'make-gif',
    name: 'Make a GIF',
    blurb: 'Turn up to 30 seconds of a video into an animated GIF.',
    icon: <ImageIcon className="w-4 h-4" />,
    group: 'more',
  },
  {
    id: 'merge',
    name: 'Merge',
    blurb: 'Join several videos into one, one after the other.',
    icon: <Film className="w-4 h-4" />,
    group: 'more',
  },
  {
    id: 'convert-image',
    name: 'Convert Image',
    blurb: 'Turn a picture into PNG, JPG, WebP or GIF.',
    icon: <FileImage className="w-4 h-4" />,
    group: 'more',
  },
  {
    id: 'enhance-image',
    name: 'Enhance Image',
    blurb: 'Upscale, sharpen and cut out backgrounds in Image Lab.',
    icon: <Wand2 className="w-4 h-4" />,
    group: 'more',
  },
];

export function ToolsPage() {
  const { toast, navigate } = useApp();
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);

  const activeDef = activeTool ? TOOL_DEFS.find((t) => t.id === activeTool) ?? null : null;

  const renderTool = () => {
    if (!activeTool) return null;
    switch (activeTool) {
      case 'compress':
        return <CompressTool onToast={toast} />;
      case 'trim':
        return <TrimTool onToast={toast} />;
      case 'extract-audio':
        return <ExtractAudioTool onToast={toast} />;
      case 'make-gif':
        return <MakeGifTool onToast={toast} />;
      case 'merge':
        return <MergeTool onToast={toast} />;
      case 'convert-image':
        return <ConvertImageTool onToast={toast} />;
      case 'video-downloader':
        return (
          <VideoDownloaderTool
            onToast={toast}
            onNewProject={() => navigate('new-project')}
            onOpenCompress={() => setActiveTool('compress')}
          />
        );
      default:
        return null;
    }
  };

  const renderCards = (group: 'main' | 'more') => (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
      {TOOL_DEFS.filter((t) => t.group === group).map((tool) => (
        <button
          key={tool.id}
          type="button"
          onClick={() => {
            if (tool.id === 'enhance-image') navigate('image-lab');
            else setActiveTool(tool.id);
          }}
          className="rounded-xl bg-surface-card border border-border-hairline hover:border-border-strong p-4 flex flex-col gap-2.5 text-left transition-colors cursor-pointer"
        >
          <div className="w-9 h-9 rounded-lg bg-surface-elevated border border-border-hairline flex items-center justify-center text-accent shrink-0">
            {tool.icon}
          </div>
          <div className="space-y-1">
            <div className="text-[13px] font-semibold text-on-surface">{tool.name}</div>
            <div className="text-[11px] text-on-surface-muted leading-relaxed">{tool.blurb}</div>
          </div>
        </button>
      ))}
    </div>
  );

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <h1 className="text-[24px] font-bold tracking-tight text-on-surface">Tools</h1>
          <p className="text-[13px] text-on-surface-muted">
            {activeDef
              ? activeDef.blurb
              : 'Compress, trim, convert and download files — outside any project. Your files stay on this device.'}
          </p>
        </div>
        {activeDef && (
          <button
            type="button"
            onClick={() => setActiveTool(null)}
            className="h-9 px-3.5 rounded-md bg-surface-elevated border border-border-strong text-[12px] text-on-surface flex items-center gap-1.5 cursor-pointer hover:bg-surface-hover"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            All tools
          </button>
        )}
      </div>

      {activeDef ? (
        <section className="rounded-xl bg-surface-card border border-border-hairline p-4 sm:p-5 space-y-4 max-w-[860px]">
          <div className="flex items-center gap-3 pb-3 border-b border-border-hairline">
            <div className="w-9 h-9 rounded-lg bg-surface-elevated border border-border-hairline flex items-center justify-center text-accent shrink-0">
              {activeDef.icon}
            </div>
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-on-surface">{activeDef.name}</h2>
              <p className="text-[11px] text-on-surface-muted">{activeDef.group === 'main' ? 'Home tool' : 'More tool'}</p>
            </div>
          </div>
          {renderTool()}
        </section>
      ) : (
        <>
          <section className="flex flex-col gap-3">
            <h2 className="text-[10px] font-mono uppercase tracking-wider text-on-surface-subtle">
              Tools
            </h2>
            {renderCards('main')}
          </section>
          <section className="flex flex-col gap-3">
            <h2 className="text-[10px] font-mono uppercase tracking-wider text-on-surface-subtle">
              Add more tools
            </h2>
            {renderCards('more')}
          </section>
          <p className="text-[11px] text-on-surface-subtle">
            {TOOL_DEFS.length} tools · Click a card to open it. Every tool works on a copy, so your
            originals are never changed.
          </p>
        </>
      )}
    </div>
  );
}

export default ToolsPage;
