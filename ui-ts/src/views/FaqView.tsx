import React, { useMemo, useState } from 'react';
import { Minus, Plus, Search } from 'lucide-react';
import type { FaqItem, ScreenId } from '../types';

interface FaqViewProps {
  faqs: FaqItem[];
  onNavigate: (screen: ScreenId) => void;
  onOpenSearch: () => void;
}

const FAQ_CATEGORIES: { id: 'all' | FaqItem['category']; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'general', label: 'General' },
  { id: 'performance', label: 'Performance Mode' },
  { id: 'effects', label: 'Effects & Shaders' },
  { id: 'xml', label: 'Alight Motion XML' },
  { id: 'export', label: 'Export & Codecs' },
  { id: 'cloud', label: 'Account & Cloud' },
];

export function FaqView({ faqs, onNavigate, onOpenSearch }: FaqViewProps) {
  const [activeCat, setActiveCat] = useState<'all' | FaqItem['category']>('all');
  const [query, setQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>('faq-1');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return faqs.filter((item) => {
      const catMatch = activeCat === 'all' || item.category === activeCat;
      const textMatch =
        !q ||
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [faqs, activeCat, query]);

  return (
    <div className="max-w-[920px] w-full mx-auto flex flex-col items-center gap-5 py-2">
      {/* 1. Centered Header & Search */}
      <div className="flex flex-col items-center text-center gap-1.5">
        <h1 className="text-[24px] font-semibold tracking-tight text-on-surface">
          Frequently Asked Questions
        </h1>
        <p className="text-[13px] text-on-surface-muted">
          Quick answers for editing, Performance Mode, XML imports, and export settings.
        </p>
      </div>

      <div className="relative flex items-center w-full max-w-[500px] h-10 rounded-md bg-surface-card border border-border-hairline focus-within:border-border-strong">
        <Search className="w-4 h-4 text-on-surface-subtle ml-3.5 shrink-0 pointer-events-none" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search questions, shortcuts, or export codecs"
          placeholder="Search questions, shortcuts, or export codecs..."
          className="w-full bg-transparent border-0 px-2.5 py-1.5 text-[12px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none"
        />
        <button
          type="button"
          onClick={onOpenSearch}
          className="mr-2.5 px-2 py-0.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[11px] text-on-surface-subtle hover:text-on-surface shrink-0 cursor-pointer whitespace-nowrap"
        >
          Ctrl + K
        </button>
      </div>

      {/* 2. Centered Category Chip Bar */}
      <div
        className="flex items-center justify-center flex-wrap gap-2"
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
              className={`h-8 px-3.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                active
                  ? 'bg-accent text-on-accent'
                  : 'bg-surface-card text-on-surface-muted border border-border-hairline hover:text-on-surface hover:border-border-strong'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* 3. Vertical Stack of Accordion Cards */}
      <section aria-label="Questions and answers" className="w-full flex flex-col gap-2">
        {filtered.length === 0 ? (
          <div className="rounded-lg bg-surface-card border border-border-hairline p-8 text-center text-[13px] text-on-surface-subtle">
            No matching questions found. Try clearing your filter or search query.
          </div>
        ) : (
          filtered.map((item) => {
            const expanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                className="rounded-lg bg-surface-card border border-border-hairline overflow-hidden transition-colors"
              >
                <button
                  type="button"
                  aria-expanded={expanded}
                  onClick={() => setExpandedId(expanded ? null : item.id)}
                  className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-surface-elevated/50 transition-colors cursor-pointer"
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
                {expanded && (
                  <div className="px-5 pb-4 pt-0">
                    <p className="text-[13px] text-on-surface-muted leading-relaxed">
                      {item.answer}
                    </p>
                  </div>
                )}
              </div>
            );
          })
        )}
      </section>

      {/* 4. Bottom Horizontal Help Banner */}
      <section
        aria-label="Additional support"
        className="w-full rounded-lg bg-surface-card border border-border-hairline px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mt-1"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="text-[15px] font-semibold text-on-surface">
            Still need help?
          </h2>
          <p className="text-[12px] text-on-surface-muted">
            Can&apos;t find what you&apos;re looking for? Explore tutorials or file a ticket.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('tutorial')}
            className="h-9 px-4 rounded bg-surface-elevated text-on-surface border border-border-strong hover:bg-surface-hover text-[13px] font-medium transition-colors cursor-pointer whitespace-nowrap"
          >
            Read Tutorials
          </button>
          <button
            type="button"
            onClick={() => onNavigate('report-bug')}
            className="h-9 px-4 rounded bg-accent text-on-accent hover:opacity-90 text-[13px] font-medium transition-opacity cursor-pointer whitespace-nowrap"
          >
            Report a Bug
          </button>
        </div>
      </section>
    </div>
  );
}
