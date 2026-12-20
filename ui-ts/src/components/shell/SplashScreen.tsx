import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { NyrvenLogo } from '../BrandLogo';

const SPLASH_STEPS = [
  'INITIALIZING GPU COMPOSITOR',
  'LOADING SHADER PIPELINE',
  'SYNCING KEYFRAME ENGINE',
  'READY',
];

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];

export function SplashScreen({ onComplete }: { onComplete: () => void }) {
  const [stepIdx, setStepIdx] = useState(0);
  const [frameCount, setFrameCount] = useState(0);

  useEffect(() => {
    const start = performance.now();
    const duration = 1750;
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / duration);
      setFrameCount(Math.round(ratio * 48));
      const idx = Math.min(
        SPLASH_STEPS.length - 1,
        Math.floor(ratio * SPLASH_STEPS.length),
      );
      setStepIdx(idx);
      if (ratio < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);

    const finishTimer = window.setTimeout(() => {
      onComplete();
    }, 1880);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        onComplete();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(finishTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onComplete]);

  const paddedFrame = String(frameCount).padStart(2, '0');

  return (
    <motion.div
      role="status"
      aria-label="Launching Framern Studio"
      onClick={onComplete}
      initial={{ opacity: 1 }}
      animate={{ opacity: 1 }}
      exit={{
        opacity: 0,
        scale: 1.025,
        transition: { duration: 0.42, ease: EASE_OUT_EXPO },
      }}
      className="fixed inset-0 z-[400] bg-canvas text-on-surface flex flex-col items-center justify-center overflow-hidden select-none cursor-pointer"
    >
      {/* Subtle architectural crosshair grid */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.45 }}
        transition={{ duration: 0.55, ease: EASE_OUT_EXPO }}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
      >
        <div className="absolute inset-x-0 top-1/2 h-px bg-border-hairline" />
        <div className="absolute inset-y-0 left-1/2 w-px bg-border-hairline" />
        <motion.div
          initial={{ scale: 0.84, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.9, ease: EASE_OUT_EXPO }}
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[340px] h-[220px] sm:w-[440px] sm:h-[260px]"
        >
          <span className="absolute top-0 left-0 w-4 h-4 border-t border-l border-border-strong" />
          <span className="absolute top-0 right-0 w-4 h-4 border-t border-r border-border-strong" />
          <span className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-border-strong" />
          <span className="absolute bottom-0 right-0 w-4 h-4 border-b border-r border-border-strong" />
        </motion.div>
      </motion.div>

      {/* Center Lockup */}
      <div className="relative z-10 flex flex-col items-center gap-6 px-6">
        <motion.div
          initial={{ scale: 0.72, opacity: 0, y: 12 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ duration: 0.65, ease: EASE_OUT_EXPO }}
          className="relative flex items-center justify-center w-20 h-20 rounded-2xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden"
        >
          <motion.div
            initial={{ x: '-140%', opacity: 0 }}
            animate={{ x: '160%', opacity: [0, 0.7, 0] }}
            transition={{ delay: 0.35, duration: 0.85, ease: EASE_OUT_EXPO }}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 w-10 -skew-x-12"
            style={{
              background:
                'linear-gradient(90deg, transparent, color-mix(in srgb, var(--accent) 45%, transparent), transparent)',
            }}
          />
          <NyrvenLogo className="w-11 h-11 relative z-10" />
        </motion.div>

        <div className="flex flex-col items-center gap-2 text-center">
          <motion.div
            initial={{ opacity: 0, y: 10, letterSpacing: '0.42em' }}
            animate={{ opacity: 1, y: 0, letterSpacing: '0.26em' }}
            transition={{ delay: 0.16, duration: 0.7, ease: EASE_OUT_EXPO }}
            className="text-[22px] sm:text-[26px] font-bold text-on-surface pl-[0.26em]"
          >
            FRAMERN
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.32, duration: 0.55, ease: EASE_OUT_EXPO }}
            className="flex items-center gap-2 font-mono text-[10px] tracking-[0.22em] text-on-surface-subtle uppercase"
          >
            <span>BY NYRVEN</span>
            <span className="w-1 h-1 rounded-full bg-accent" aria-hidden="true" />
            <span>MOTION STUDIO</span>
          </motion.div>
        </div>

        {/* Hairline progress meter */}
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.42, duration: 0.45, ease: EASE_OUT_EXPO }}
          className="w-[240px] sm:w-[280px] flex flex-col gap-2.5 pt-2"
        >
          <div className="relative h-[2px] w-full rounded-full bg-border-hairline overflow-hidden">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 1.52, delay: 0.18, ease: [0.33, 1, 0.68, 1] }}
              style={{ originX: 0 }}
              className="absolute inset-0 bg-accent rounded-full"
            />
          </div>

          <div className="flex items-center justify-between font-mono text-[10px] text-on-surface-subtle tabular-nums">
            <span className="tracking-wider">{SPLASH_STEPS[stepIdx]}</span>
            <span>00:00:01:{paddedFrame}</span>
          </div>
        </motion.div>
      </div>

      {/* Subtle corner build metadata */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.5, duration: 0.4 }}
        className="absolute bottom-6 inset-x-8 flex items-center justify-between font-mono text-[10px] text-on-surface-subtle/80 tracking-wider pointer-events-none"
      >
        <span>DESKTOP COMPOSITOR · 60 FPS</span>
        <span>CLICK TO SKIP</span>
      </motion.div>
    </motion.div>
  );
}
