import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Pause, Play } from 'lucide-react';
import type { TutorialItem } from '../types';
import { FEATURED_TUTORIAL, STUDIO_ASSETS } from '../data/studioData';
import { TutorialDiagram } from '../components/BrandMark';
import { ModalShell } from '../components/OverlayKit';

interface TutorialViewProps {
  tutorials: TutorialItem[];
  onUpdateProgress: (id: string, progress: number) => void;
  onToast: (msg: string) => void;
}

const CATEGORIES: ('All' | TutorialItem['category'])[] = [
  'All',
  'Getting Started',
  'Keyframes & Graph',
  '3D Camera',
  'Chromatic FX',
  'Photo & Frame',
  'Export',
];

export function TutorialView({
  tutorials,
  onUpdateProgress,
  onToast,
}: TutorialViewProps) {
  const [activeCat, setActiveCat] = useState<'All' | TutorialItem['category']>('All');
  const [activeLesson, setActiveLesson] = useState<TutorialItem | null>(null);
  const [playing, setPlaying] = useState(false);
  const [scrubPct, setScrubPct] = useState(0);

  const filtered = useMemo(() => {
    if (activeCat === 'All') return tutorials;
    return tutorials.filter((t) => t.category === activeCat);
  }, [tutorials, activeCat]);

  const openLesson = (lesson: TutorialItem) => {
    setActiveLesson(lesson);
    setScrubPct(lesson.progress);
    setPlaying(true);
  };

  useEffect(() => {
    if (!activeLesson || !playing) return;
    const id = window.setInterval(() => {
      setScrubPct((prev) => {
        const next = Math.min(100, prev + 1.5);
        if (next >= 100) {
          setPlaying(false);
        }
        return next;
      });
    }, 250);
    return () => window.clearInterval(id);
  }, [activeLesson, playing]);

  const handleCloseLesson = () => {
    if (activeLesson && activeLesson.id !== FEATURED_TUTORIAL.id) {
      const rounded = Math.round(scrubPct);
      if (rounded > activeLesson.progress) {
        onUpdateProgress(activeLesson.id, rounded);
      }
    }
    setPlaying(false);
    setActiveLesson(null);
  };

  const handleMarkComplete = () => {
    if (!activeLesson) return;
    setScrubPct(100);
    setPlaying(false);
    if (activeLesson.id !== FEATURED_TUTORIAL.id) {
      onUpdateProgress(activeLesson.id, 100);
    }
    onToast(`Marked "${activeLesson.title}" as completed.`);
    setActiveLesson(null);
  };

  return (
    <div className="max-w-[1440px] mx-auto flex flex-col gap-5">
      {/* 1. Header & Category Filter Strip */}
      <section aria-label="Tutorial categories" className="flex flex-col gap-3">
        <h1 className="text-[24px] font-semibold tracking-tight text-on-surface">
          Tutorials &amp; Guides
        </h1>

        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Tutorial categories"
        >
          {CATEGORIES.map((cat) => {
            const active = activeCat === cat;
            return (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveCat(cat)}
                className={`px-3 py-1.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                  active
                    ? 'bg-accent text-on-accent'
                    : 'bg-surface-card border border-border-hairline text-on-surface-muted hover:text-on-surface hover:border-border-strong'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Wide Featured Lesson Card */}
      <section
        aria-label="Featured lesson"
        className="relative rounded-xl bg-surface-card border border-border-hairline overflow-hidden min-h-[196px] flex items-center"
      >
        <img
          src={STUDIO_ASSETS.tutBezierArtwork}
          alt="Abstract bezier-curve motion graph artwork"
          referrerPolicy="no-referrer"
          className="absolute inset-y-0 right-0 w-[56%] h-full object-cover opacity-90 pointer-events-none"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-surface-card via-surface-card/90 to-transparent pointer-events-none" />

        <div className="relative z-10 px-6 py-5 flex flex-col gap-3 max-w-xl">
          <div className="inline-flex items-center self-start px-3 py-1 rounded-full bg-surface-elevated border border-border-hairline">
            <span className="font-mono text-[12px] text-on-surface-muted tabular-nums">
              {FEATURED_TUTORIAL.duration} • {FEATURED_TUTORIAL.level}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            <h2 className="text-[22px] sm:text-[24px] font-semibold tracking-tight text-on-surface leading-tight">
              {FEATURED_TUTORIAL.title}
            </h2>
            <p className="text-[13px] text-on-surface-muted leading-relaxed">
              {FEATURED_TUTORIAL.description}
            </p>
          </div>

          <div>
            <button
              type="button"
              onClick={() => openLesson(FEATURED_TUTORIAL)}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded bg-accent text-on-accent text-[13px] font-medium hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>Watch Lesson</span>
            </button>
          </div>
        </div>
      </section>

      {/* 3. 3x2 Grid of Tutorial Cards */}
      <section
        aria-label="Lesson library"
        className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch"
      >
        {filtered.map((item) => {
          const isDone = item.progress >= 100;
          const isStarted = item.progress > 0 && item.progress < 100;
          return (
            <article
              key={item.id}
              onClick={() => openLesson(item)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openLesson(item);
                }
              }}
              role="button"
              tabIndex={0}
              className="h-full rounded-lg bg-surface-card border border-border-hairline p-4 flex flex-col justify-between gap-3 hover:border-border-strong transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
            >
              <div className="h-24 rounded bg-canvas border border-border-hairline flex items-center justify-center p-2">
                <TutorialDiagram kind={item.diagram} />
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="font-mono text-[12px] text-on-surface-muted tabular-nums">
                  {item.duration} • {item.level}
                </span>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-semibold text-on-surface leading-snug">
                    {item.title}
                  </h3>
                  {isDone ? (
                    <span className="inline-flex items-center gap-1 text-[12px] font-medium text-on-surface shrink-0 whitespace-nowrap">
                      Completed
                      <CheckCircle2 className="w-3.5 h-3.5 text-on-surface" />
                    </span>
                  ) : isStarted ? (
                    <span className="font-mono text-[11px] text-on-surface-muted tabular-nums shrink-0 whitespace-nowrap">
                      {item.progress}% In Progress
                    </span>
                  ) : (
                    <span className="text-[12px] font-medium text-on-surface-muted shrink-0 whitespace-nowrap">
                      Start Lesson →
                    </span>
                  )}
                </div>

                {(isDone || isStarted) && (
                  <div className="h-1 w-full rounded-full bg-surface-elevated overflow-hidden mt-1">
                    <div
                      className="h-full bg-accent transition-all duration-300"
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {/* Interactive Lesson Player Modal */}
      <ModalShell
        open={activeLesson !== null}
        title={activeLesson?.title ?? 'Lesson Player'}
        onClose={handleCloseLesson}
        maxWidth="max-w-[680px]"
        footer={
          <>
            <button
              type="button"
              onClick={handleCloseLesson}
              className="h-9 px-4 rounded bg-surface-elevated border border-border-strong text-[13px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={handleMarkComplete}
              className="h-9 px-4 rounded bg-accent text-on-accent text-[13px] font-medium hover:opacity-90 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Mark Completed</span>
            </button>
          </>
        }
      >
        {activeLesson && (
          <div className="flex flex-col gap-4">
            <div className="relative rounded-lg bg-canvas border border-border-strong h-[210px] overflow-hidden flex items-center justify-center p-6">
              {activeLesson.id === FEATURED_TUTORIAL.id ? (
                <img
                  src={STUDIO_ASSETS.tutBezierArtwork}
                  alt={activeLesson.title}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-55"
                />
              ) : (
                <div className="w-[75%] h-[110px]">
                  <TutorialDiagram kind={activeLesson.diagram} />
                </div>
              )}

              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? 'Pause lesson' : 'Play lesson'}
                className="relative z-10 w-12 h-12 rounded-full bg-accent text-on-accent flex items-center justify-center hover:opacity-90 transition-opacity cursor-pointer"
              >
                {playing ? (
                  <Pause className="w-5 h-5 fill-current" />
                ) : (
                  <Play className="w-5 h-5 fill-current ml-0.5" />
                )}
              </button>

              <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/90 to-transparent flex items-center gap-3">
                <span className="font-mono text-[11px] text-white tabular-nums w-9">
                  {Math.round(scrubPct)}%
                </span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(scrubPct)}
                  onChange={(e) => setScrubPct(Number(e.target.value))}
                  aria-label="Lesson playback position"
                  className="framern-range flex-1"
                />
                <span className="font-mono text-[11px] text-white/80 tabular-nums">
                  {activeLesson.duration}
                </span>
              </div>
            </div>

            <p className="text-[13px] text-on-surface-muted leading-relaxed">
              {activeLesson.description}
            </p>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-on-surface-subtle">
                Chapters
              </span>
              <div className="rounded-lg border border-border-hairline divide-y divide-border-hairline overflow-hidden">
                {activeLesson.chapters.map((ch, idx) => {
                  const targetPct = Math.round(
                    (idx / Math.max(1, activeLesson.chapters.length)) * 100,
                  );
                  return (
                    <button
                      key={ch.time}
                      type="button"
                      onClick={() => {
                        setScrubPct(targetPct);
                        setPlaying(true);
                      }}
                      className="w-full px-3.5 py-2.5 bg-surface-elevated/40 hover:bg-surface-elevated flex items-center justify-between gap-3 text-left cursor-pointer transition-colors"
                    >
                      <span className="text-[13px] text-on-surface">{ch.label}</span>
                      <span className="font-mono text-[11px] text-on-surface-muted tabular-nums shrink-0">
                        {ch.time}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </ModalShell>
    </div>
  );
}
