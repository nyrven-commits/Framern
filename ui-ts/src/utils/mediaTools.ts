// Helpers for the Home Tools page (Compress, Trim, Extract Audio, GIF, Merge, Convert, Downloader).

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

export function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatDurationTenths(sec: number): string {
  const safe = Number.isFinite(sec) && sec > 0 ? sec : 0;
  const m = Math.floor(safe / 60);
  const s = Math.floor(safe % 60);
  const t = Math.floor((safe * 10) % 10);
  return `${m}:${String(s).padStart(2, '0')}.${t}`;
}

export function mediaKindOf(file: File): 'video' | 'image' | 'other' {
  if (file.type.startsWith('video/')) return 'video';
  if (file.type.startsWith('image/')) return 'image';
  const lower = file.name.toLowerCase();
  if (/\.(mp4|mov|webm|mkv|m4v|avi)$/.test(lower)) return 'video';
  if (/\.(png|jpe?g|webp|gif|bmp|avif)$/.test(lower)) return 'image';
  return 'other';
}

export interface VideoMeta {
  duration: number;
  width: number;
  height: number;
  hasAudio: boolean;
}

/** Reads duration, picture size and whether a video has a sound track. */
export function probeVideo(url: string): Promise<VideoMeta> {
  return new Promise((resolve) => {
    const v = document.createElement('video');
    v.preload = 'auto';
    v.muted = true;
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      const anyV = v as unknown as {
        mozHasAudio?: boolean;
        webkitAudioDecodedByteCount?: number;
        audioTracks?: { length: number };
      };
      let hasAudio = true;
      if (typeof anyV.mozHasAudio === 'boolean') hasAudio = anyV.mozHasAudio;
      else if (anyV.audioTracks) hasAudio = anyV.audioTracks.length > 0;
      else if (typeof anyV.webkitAudioDecodedByteCount === 'number') {
        hasAudio = anyV.webkitAudioDecodedByteCount > 0;
      }
      resolve({
        duration: Number.isFinite(v.duration) ? v.duration : 0,
        width: v.videoWidth || 0,
        height: v.videoHeight || 0,
        hasAudio,
      });
      v.removeAttribute('src');
      v.load();
    };
    v.onloadedmetadata = () => {
      if (v.readyState >= 2) finish();
      else {
        v.onloadeddata = finish;
        window.setTimeout(finish, 1400);
      }
    };
    v.onerror = () => {
      if (settled) return;
      settled = true;
      resolve({ duration: 0, width: 0, height: 0, hasAudio: false });
    };
    v.src = url;
    v.load();
  });
}

export function loadImageElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not read that picture'));
    img.src = url;
  });
}

export function encodeCanvas(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  w: number,
  h: number,
  type: string,
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w));
    canvas.height = Math.max(1, Math.round(h));
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas is unavailable'));
      return;
    }
    const flat = type === 'image/jpeg' || type === 'image/gif';
    if (flat) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    draw(ctx, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Could not convert that picture'));
      },
      type,
      quality,
    );
  });
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Tiny placeholder file used by the video / audio mock jobs. */
export function placeholderFile(name: string, mime: string, base?: File): File {
  const head = new Uint8Array(64);
  for (let i = 0; i < head.length; i++) head[i] = (i * 31 + name.length) % 251;
  return new File([head], name, { type: mime, lastModified: Date.now() });
}

export function baseName(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(0, idx) : name;
}

export function extensionOf(name: string): string {
  const idx = name.lastIndexOf('.');
  return idx > 0 ? name.slice(idx + 1).toLowerCase() : '';
}

/**
 * Drives a smooth 0→100% progress bar for `totalMs`. Resolves true when it
 * reached the end, false when `shouldCancel()` became true.
 */
export function runTimedProgress(
  totalMs: number,
  onProgress: (percent: number) => void,
  shouldCancel: () => boolean,
  tickMs = 70,
): Promise<boolean> {
  return new Promise((resolve) => {
    const started = performance.now();
    const timer = window.setInterval(() => {
      if (shouldCancel()) {
        window.clearInterval(timer);
        resolve(false);
        return;
      }
      const t = Math.min(1, (performance.now() - started) / Math.max(120, totalMs));
      if (t >= 1) {
        window.clearInterval(timer);
        onProgress(100);
        resolve(true);
        return;
      }
      onProgress(Math.round(Math.min(98, t * 100)));
    }, tickMs);
  });
}

export async function shareBlob(blob: Blob, filename: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: blob.type || 'application/octet-stream' });
  const nav = navigator as Navigator & {
    canShare?: (data: { files: File[] }) => boolean;
    share?: (data: { files: File[]; title?: string }) => Promise<void>;
  };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], title: filename });
      return 'shared';
    } catch {
      // User dismissed or sharing is not allowed: fall through to a download.
    }
  }
  downloadBlob(blob, filename);
  return 'downloaded';
}
