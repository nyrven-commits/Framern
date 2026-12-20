import React, { useEffect, useRef, useState } from 'react';

interface ShimmerImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  wrapperClassName?: string;
  shimmerClassName?: string;
  /** Minimum subtle shimmer reveal window (ms) so cached images still transition smoothly */
  minRevealMs?: number;
}

/**
 * Drop-in image loader with a smooth GPU-composited shimmer overlay
 * until the bitmap finishes decoding.
 */
export function ShimmerImage({
  src,
  alt = '',
  className = '',
  wrapperClassName = 'relative w-full h-full overflow-hidden',
  shimmerClassName = '',
  minRevealMs = 240,
  onLoad,
  onError,
  ...rest
}: ShimmerImageProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [decoded, setDecoded] = useState(false);
  const [minElapsed, setMinElapsed] = useState(minRevealMs <= 0);
  const [errored, setErrored] = useState(false);

  useEffect(() => {
    setErrored(false);
    const img = imgRef.current;
    const alreadyReady = Boolean(img && img.complete && img.naturalWidth > 0);
    setDecoded(alreadyReady);

    if (minRevealMs <= 0) {
      setMinElapsed(true);
      return;
    }
    setMinElapsed(false);
    const timer = window.setTimeout(() => setMinElapsed(true), minRevealMs);
    return () => window.clearTimeout(timer);
  }, [src, minRevealMs]);

  const showImage = decoded && minElapsed && !errored;

  return (
    <div className={wrapperClassName}>
      {!showImage && !errored && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 framern-shimmer ${shimmerClassName}`}
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        onLoad={(e) => {
          setDecoded(true);
          onLoad?.(e);
        }}
        onError={(e) => {
          setErrored(true);
          onError?.(e);
        }}
        className={`${className} transition-[opacity,transform] duration-300 ease-out ${
          showImage ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.015]'
        }`}
        {...rest}
      />
    </div>
  );
}

/**
 * Reusable shimmer block for skeleton placeholders
 */
export function ShimmerBlock({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`framern-shimmer rounded ${className}`} />;
}

/**
 * Hook that briefly stages a card/element grid in a crisp shimmer state
 * on mount or when the active filter/view key changes.
 */
export function useCardShimmerStage(triggerKey: string | number, durationMs = 280): boolean {
  const [loading, setLoading] = useState(durationMs > 0);

  useEffect(() => {
    if (durationMs <= 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const id = window.setTimeout(() => setLoading(false), durationMs);
    return () => window.clearTimeout(id);
  }, [triggerKey, durationMs]);

  return loading;
}

export function ProjectCardSkeleton({ compactAspect = false }: { compactAspect?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="rounded-lg bg-surface-card border border-border-hairline overflow-hidden flex flex-col h-full"
    >
      <div
        className={`relative w-full ${
          compactAspect ? 'aspect-[16/10]' : 'aspect-video'
        } framern-shimmer rounded-t-lg`}
      >
        <div className="absolute top-2.5 left-2.5 w-20 h-4 rounded-xs bg-canvas/45 border border-border-hairline/50" />
        <div className="absolute top-2.5 right-2.5 w-7 h-7 rounded-xs bg-canvas/45 border border-border-hairline/50" />
      </div>
      <div className="p-4 flex flex-col gap-2">
        <ShimmerBlock className="h-3.5 w-3/4 rounded-sm" />
        <ShimmerBlock className="h-3 w-1/2 rounded-sm opacity-75" />
      </div>
    </div>
  );
}

export function ProjectListRowSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="px-5 py-3.5 flex items-center justify-between gap-4"
    >
      <div className="flex items-center gap-3.5 min-w-0 flex-1">
        <ShimmerBlock className="w-16 h-10 rounded shrink-0" />
        <div className="flex flex-col gap-1.5 flex-1 max-w-[220px]">
          <ShimmerBlock className="h-3.5 w-3/4 rounded-sm" />
          <ShimmerBlock className="h-3 w-1/2 rounded-sm opacity-75" />
        </div>
      </div>
      <div className="flex items-center gap-6 shrink-0">
        <ShimmerBlock className="hidden sm:block h-3 w-28 rounded-sm" />
        <ShimmerBlock className="h-3 w-12 rounded-sm" />
        <ShimmerBlock className="h-7 w-14 rounded" />
      </div>
    </div>
  );
}

export function TutorialCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="h-full rounded-lg bg-surface-card border border-border-hairline p-5 flex flex-col justify-between gap-4"
    >
      <ShimmerBlock className="h-24 w-full rounded" />
      <div className="flex flex-col gap-2">
        <ShimmerBlock className="h-3 w-28 rounded-sm" />
        <div className="flex items-center justify-between gap-3">
          <ShimmerBlock className="h-4 w-3/5 rounded-sm" />
          <ShimmerBlock className="h-3 w-20 rounded-sm" />
        </div>
      </div>
    </div>
  );
}

export function SupportCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="rounded-xl bg-surface-elevated/60 border border-border-hairline p-5 flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <ShimmerBlock className="h-4 w-20 rounded-sm" />
        <ShimmerBlock className="h-5 w-24 rounded-sm" />
      </div>
      <ShimmerBlock className="aspect-square w-full rounded-lg" />
      <div className="flex flex-col gap-2">
        <ShimmerBlock className="h-2.5 w-16 rounded-sm" />
        <ShimmerBlock className="h-3.5 w-4/5 rounded-sm" />
        <ShimmerBlock className="h-2.5 w-12 rounded-sm mt-1" />
        <ShimmerBlock className="h-3 w-3/5 rounded-sm" />
      </div>
      <div className="flex items-center gap-2 pt-1">
        <ShimmerBlock className="flex-1 h-9 rounded-md" />
        <ShimmerBlock className="w-24 h-9 rounded-md" />
      </div>
    </div>
  );
}
