import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronDown,
  Copy,
  Download,
  FolderOpen,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { ProjectCategory } from '../types/project';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { ProjectThumbnail } from '../components/BrandLogo';
import {
  ProjectCardSkeleton,
  ProjectListRowSkeleton,
  useCardShimmerStage,
} from '../components/ui/Shimmer';

const FILTERS: { id: 'all' | ProjectCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Video' },
  { id: 'motion', label: 'Motion' },
  { id: 'photo', label: 'Photo Frame' },
  { id: 'elements', label: 'Elements' },
  { id: 'templates', label: 'Templates' },
];

type SortOption = 'Last Modified' | 'Name (A–Z)' | 'File Size';

export function ProjectsPage() {
  const {
    projects,
    openNewProjectWithPreset,
    openProject,
    openExport,
    setXmlModalOpen,
    duplicateProject,
    deleteProject,
    renameProject,
  } = useApp();
  const { settings } = useTheme();
  const animate = settings.smoothMotionOutsideEditor;

  const [activeFilter, setActiveFilter] = useState<'all' | ProjectCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('Last Modified');
  const [sortOpen, setSortOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [menuId, setMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const cardsLoading = useCardShimmerStage(
    `${activeFilter}-${viewMode}-${sortBy}`,
    animate ? 260 : 0,
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = projects.filter((p) => {
      const catMatch = activeFilter === 'all' || p.category === activeFilter;
      const searchMatch =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.badge.toLowerCase().includes(q);
      return catMatch && searchMatch;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'Name (A–Z)') return a.title.localeCompare(b.title);
      if (sortBy === 'File Size') return b.sizeMb - a.sizeMb;
      return b.editedAt - a.editedAt;
    });
  }, [projects, activeFilter, searchTerm, sortBy]);

  return (
    <div className="w-full flex flex-col gap-7">
      {/* Header Row */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-[24px] font-semibold tracking-tight text-on-surface">
          Projects
        </h1>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setXmlModalOpen(true)}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-surface-card text-on-surface border border-border-strong hover:bg-surface-elevated text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-on-surface-muted" />
            <span>Import XML / Package</span>
          </button>

          <button
            type="button"
            onClick={() => openNewProjectWithPreset(null)}
            className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-accent text-accent-ink text-[13px] font-medium whitespace-nowrap hover:opacity-90 transition-opacity cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New Project</span>
          </button>
        </div>
      </div>

      {/* Toolbar Row */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-4 flex-wrap">
          <div className="relative flex items-center w-[220px] h-9 rounded bg-surface-elevated border border-border-hairline focus-within:border-border-strong">
            <Search className="w-3.5 h-3.5 text-on-surface-subtle ml-3 shrink-0" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search projects"
              placeholder="Search projects..."
              className="w-full bg-transparent px-2.5 text-[12px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none select-text"
            />
          </div>

          <div
            className="flex items-center gap-1.5 flex-wrap"
            role="tablist"
            aria-label="Project category filters"
          >
            {FILTERS.map((f) => {
              const active = activeFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveFilter(f.id)}
                  className={`relative h-8 px-3.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'text-accent-ink'
                      : 'bg-surface-card text-on-surface-muted border border-border-hairline hover:text-on-surface hover:border-border-strong'
                  }`}
                >
                  {active && animate && (
                    <motion.span
                      layoutId="projects-filter-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                      className="absolute inset-0 rounded-full bg-accent"
                    />
                  )}
                  {active && !animate && (
                    <span className="absolute inset-0 rounded-full bg-accent" />
                  )}
                  <span className="relative z-10">{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <button
              type="button"
              onClick={() => setSortOpen((v) => !v)}
              aria-haspopup="listbox"
              aria-expanded={sortOpen}
              className="inline-flex items-center gap-2 h-9 px-3 rounded bg-surface-card border border-border-hairline text-[12px] font-medium text-on-surface-muted hover:text-on-surface hover:border-border-strong whitespace-nowrap cursor-pointer"
            >
              <span>Sort: {sortBy}</span>
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {sortOpen && (
              <div
                role="listbox"
                className="absolute right-0 mt-1.5 w-44 rounded-md bg-surface-elevated border border-border-strong py-1 z-30"
              >
                {(['Last Modified', 'Name (A–Z)', 'File Size'] as SortOption[]).map(
                  (opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setSortBy(opt);
                        setSortOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-[12px] hover:bg-surface-hover cursor-pointer ${
                        sortBy === opt
                          ? 'text-on-surface font-medium'
                          : 'text-on-surface-muted'
                      }`}
                    >
                      {opt}
                    </button>
                  ),
                )}
              </div>
            )}
          </div>

          <div className="flex items-center h-9 p-0.5 rounded bg-surface-card border border-border-hairline">
            <button
              type="button"
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              onClick={() => setViewMode('grid')}
              className={`w-8 h-full rounded-xs flex items-center justify-center transition-colors cursor-pointer ${
                viewMode === 'grid'
                  ? 'bg-surface-elevated text-on-surface'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`w-8 h-full rounded-xs flex items-center justify-center transition-colors cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-surface-elevated text-on-surface'
                  : 'text-on-surface-muted hover:text-on-surface'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Grid or List */}
      {filtered.length === 0 ? (
        <div className="rounded-xl bg-surface-card border border-border-hairline py-14 px-6 flex flex-col items-center justify-center text-center gap-3">
          <p className="text-[14px] font-medium text-on-surface">
            No projects match this filter
          </p>
          <p className="text-[12px] text-on-surface-muted">
            Try clearing your search query or start a new studio project.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveFilter('all');
              setSearchTerm('');
            }}
            className="mt-1 h-8 px-4 rounded bg-surface-elevated border border-border-strong text-[12px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {cardsLoading
            ? Array.from({ length: Math.min(8, Math.max(4, filtered.length)) }).map((_, idx) => (
                <ProjectCardSkeleton key={`proj-skel-${idx}`} compactAspect />
              ))
            : filtered.map((project, i) => (
            <motion.article
              key={project.id}
              initial={animate ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2, delay: animate ? i * 0.03 : 0 }}
              whileHover={animate ? { y: -2 } : undefined}
              onClick={() => {
                if (editingId !== project.id) openProject(project.id);
              }}
              className="group relative rounded-lg bg-surface-card border border-border-hairline hover:border-border-strong transition-colors flex flex-col cursor-pointer"
            >
              <div className="relative aspect-[16/10] rounded-t-lg overflow-hidden bg-surface-elevated">
                <ProjectThumbnail project={project} />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-canvas/85 border border-border-hairline font-mono text-[11px] text-on-surface tabular-nums">
                  {project.badge}
                </span>
                <button
                  type="button"
                  aria-label={`Project options for ${project.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuId(menuId === project.id ? null : project.id);
                  }}
                  className="absolute top-2.5 right-2.5 w-7 h-7 rounded bg-canvas/85 border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:border-border-strong cursor-pointer"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>

              {menuId === project.id && (
                <div
                  className="absolute top-11 right-2.5 w-40 rounded-md bg-surface-elevated border border-border-strong py-1 z-30"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => {
                      openProject(project.id);
                      setMenuId(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 text-[12px] text-on-surface hover:bg-surface-hover cursor-pointer"
                  >
                    <FolderOpen className="w-3.5 h-3.5 text-on-surface-muted" />
                    <span>Open</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(project.id);
                      setDraftName(project.title);
                      setMenuId(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 text-[12px] text-on-surface hover:bg-surface-hover cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5 text-on-surface-muted" />
                    <span>Rename</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      duplicateProject(project.id);
                      setMenuId(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 text-[12px] text-on-surface hover:bg-surface-hover cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 text-on-surface-muted" />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      openExport(project.id);
                      setMenuId(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 text-[12px] text-on-surface hover:bg-surface-hover cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-on-surface-muted" />
                    <span>Export</span>
                  </button>
                  <div className="my-1 border-t border-border-hairline" />
                  <button
                    type="button"
                    onClick={() => {
                      deleteProject(project.id);
                      setMenuId(null);
                    }}
                    className="w-full px-3 py-1.5 flex items-center gap-2 text-[12px] text-error hover:bg-surface-hover cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              )}

              <div className="p-4 flex flex-col gap-1.5">
                {editingId === project.id ? (
                  <input
                    autoFocus
                    type="text"
                    value={draftName}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={() => {
                      if (draftName.trim()) renameProject(project.id, draftName.trim());
                      setEditingId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (draftName.trim()) renameProject(project.id, draftName.trim());
                        setEditingId(null);
                      }
                      if (e.key === 'Escape') setEditingId(null);
                    }}
                    className="h-7 px-2 rounded bg-surface-elevated border border-accent text-[13px] font-semibold text-on-surface focus:outline-none select-text"
                  />
                ) : (
                  <h2 className="text-[14px] font-semibold text-on-surface truncate">
                    {project.title}
                  </h2>
                )}
                <p className="font-mono text-[11px] text-on-surface-subtle tabular-nums">
                  {project.editedLabel} · {project.sizeMb.toFixed(1)} MB
                </p>
              </div>
            </motion.article>
          ))}
        </div>
      ) : (
        <div className="rounded-lg bg-surface-card border border-border-hairline overflow-hidden divide-y divide-border-hairline">
          {cardsLoading
            ? Array.from({ length: Math.min(6, Math.max(3, filtered.length)) }).map((_, idx) => (
                <ProjectListRowSkeleton key={`proj-row-skel-${idx}`} />
              ))
            : filtered.map((project) => (
            <div
              key={project.id}
              onClick={() => openProject(project.id)}
              className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-surface-elevated transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-16 h-10 rounded overflow-hidden border border-border-hairline shrink-0">
                  <ProjectThumbnail project={project} />
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-[13px] font-semibold text-on-surface truncate">
                    {project.title}
                  </span>
                  <span className="text-[12px] text-on-surface-muted capitalize">
                    {project.category} · {project.editedLabel}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-6 shrink-0">
                <span className="hidden sm:inline font-mono text-[12px] text-on-surface-muted tabular-nums">
                  {project.scene.width} × {project.scene.height} · {project.scene.fps} FPS
                </span>
                <span className="font-mono text-[12px] text-on-surface-subtle tabular-nums w-16 text-right">
                  {project.sizeMb.toFixed(1)} MB
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    openExport(project.id);
                  }}
                  className="h-7 px-2.5 rounded bg-surface-elevated border border-border-strong text-[11px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
                >
                  Export
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Compact Footer */}
      <footer className="pt-4 border-t border-border-hairline/60 flex items-center justify-between">
        <p className="text-[12px] text-on-surface-subtle tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'Project' : 'Projects'} · Local Storage &amp; NyrCircle Synced
        </p>
      </footer>
    </div>
  );
}
