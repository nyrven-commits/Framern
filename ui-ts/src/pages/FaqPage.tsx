import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Minus, Plus, Search } from 'lucide-react';
import type { FaqItem } from '../types/project';
import { INITIAL_FAQS } from '../data/mockData';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';

const FAQ_CATEGORIES: { id: 'all' | FaqItem['category']; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'general', label: 'General' },
  { id: 'performance', label: 'Performance Mode' },
  { id: 'effects', label: 'Effects & Shaders' },
  { id: 'xml', label: 'Alight Motion XML' },
  { id: 'export', label: 'Export & Codecs' },
  { id: 'cloud', label: 'Account & Cloud' },
];

export function FaqPage() {
  const { navigate, setSearchOpen } = useApp();
  const { settings } = useTheme();
  const animate = settings.smoothMotionOutsideEditor;

  const [activeCat, setActiveCat] = useState<'all' | FaqItem['category']>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>('faq-1');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return INITIAL_FAQS.filter((item) => {
      const catMatch = activeCat === 'all' || item.category === activeCat;
      const textMatch =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [activeCat, query]);

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-border-hairline pb-5">
        <div className="flex flex-col gap-0.5">
          <h1 className="text-[24px] font-semibold tracking-tight text-on-surface">
            Frequently Asked Questions
          </h1>
          <p className="text-[13px] text-on-surface-muted">
            Quick answers for editing, Performance Mode, XML imports, and export settings.
          </p>
        </div>

        <div className="relative flex items-center w-full lg:w-[400px] h-10 rounded-md bg-surface-card border border-border-hairline focus-within:border-border-strong shrink-0">
          <Search className="w-4 h-4 text-on-surface-subtle ml-3.5 shrink-0 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search questions, shortcuts, or export codecs"
            placeholder="Search questions, shortcuts, or export codecs..."
            className="w-full bg-transparent border-0 px-2.5 py-1.5 text-[12px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none select-text"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            className="mr-2.5 px-2 py-0.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[11px] text-on-surface-subtle hover:text-on-surface shrink-0 cursor-pointer whitespace-nowrap"
          >
            Ctrl + K
          </button>
        </div>
      </div>

      <div
        className="flex items-center flex-wrap gap-2"
        role="tablist"
        aria-label="FAQ categories"
      >
        {FAQ_CATEGORIES.map((cat) => {
          const active = activeCat === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveCat(cat.id)}
              className={`relative h-8 px-3.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                active
                  ? 'text-accent-ink'
                  : 'bg-surface-card text-on-surface-muted border border-border-hairline hover:text-on-surface hover:border-border-strong'
              }`}
            >
              {active && animate && (
                <motion.span
                  layoutId="faq-cat-pill"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                  className="absolute inset-0 rounded-full bg-accent"
                />
              )}
              {active && !animate && (
                <span className="absolute inset-0 rounded-full bg-accent" />
              )}
              <span className="relative z-10">{cat.label}</span>
            </button>
          );
        })}
      </div>

      <section aria-label="Questions and answers" className="w-full flex flex-col gap-3.5">
        {filtered.length === 0 ? (
          <div className="rounded-lg bg-surface-card border border-border-hairline p-8 text-center text-[13px] text-on-surface-subtle">
            No matching questions found. Try clearing your filter or search query.
          </div>
        ) : (
          filtered.map((item, idx) => {
            const expanded = expandedId === item.id;
            return (
              <motion.div
                key={item.id}
                initial={animate ? { opacity: 0, y: 10 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: animate ? Math.min(idx * 0.035, 0.2) : 0, ease: [0.22, 1, 0.36, 1] }}
                className="rounded-lg bg-surface-card border border-border-hairline overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(expanded ? null : item.id)}
                  className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left hover:bg-surface-elevated/50 transition-colors cursor-pointer"
                >
                  <span className="text-[14px] font-semibold text-on-surface">
                    {item.question}
                  </span>
                  {expanded ? (
                    <Minus className="w-4 h-4 text-on-surface-muted shrink-0" />
                  ) : (
                    <Plus className="w-4 h-4 text-on-surface-muted shrink-0" />
                  )}
                </button>
                <AnimatePresence initial={false}>
                  {expanded && (
                    <motion.div
                      initial={animate ? { height: 0, opacity: 0 } : false}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={animate ? { height: 0, opacity: 0 } : undefined}
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="overflow-hidden"
                    >
                      <div className="px-6 pb-5 pt-0">
                        <p className="text-[13px] text-on-surface-muted leading-relaxed">
                          {item.answer}
                        </p>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })
        )}
      </section>

      <motion.section
        aria-label="Additional support"
        initial={animate ? { opacity: 0, y: 10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.24, delay: animate ? 0.14 : 0, ease: [0.22, 1, 0.36, 1] }}
        className="w-full rounded-lg bg-surface-card border border-border-hairline px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[15px] font-semibold text-on-surface">Still need help?</h2>
          <p className="text-[12px] text-on-surface-muted">
            Can&apos;t find what you&apos;re looking for? Explore tutorials or file a ticket.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate('tutorial')}
            className="h-9 px-4 rounded bg-surface-elevated text-on-surface border border-border-strong hover:bg-surface-hover text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Read Tutorials
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate('report-bug')}
            className="h-9 px-4 rounded bg-accent text-accent-ink hover:opacity-90 text-[13px] font-medium transition-opacity cursor-pointer whitespace-nowrap"
          >
            Report a Bug
          </motion.button>
        </div>
      </motion.section>
    </div>
  );
}
