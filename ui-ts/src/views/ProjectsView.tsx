import React, { useMemo, useState } from 'react';
import {
  ChevronDown,
  Copy,
  Download,
  LayoutGrid,
  List,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { ProjectCategory, ProjectItem, ScreenId } from '../types';
import { ProjectThumbnail } from '../components/BrandMark';

interface ProjectsViewProps {
  projects: ProjectItem[];
  onNavigate: (screen: ScreenId) => void;
  onOpenProject: (id: string) => void;
  onOpenExport: (id: string) => void;
  onOpenXmlModal: () => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onRenameProject: (id: string, title: string) => void;
}

const FILTERS: { id: 'all' | ProjectCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'video', label: 'Video' },
  { id: 'motion', label: 'Motion' },
  { id: 'photo', label: 'Photo Frame' },
  { id: 'elements', label: 'Elements' },
  { id: 'templates', label: 'Templates' },
];

type SortOption = 'Last Modified' | 'Name (A–Z)' | 'File Size';

export function ProjectsView({
  projects,
  onNavigate,
  onOpenProject,
  onOpenExport,
  onOpenXmlModal,
  onDuplicateProject,
  onDeleteProject,
  onRenameProject,
}: ProjectsViewProps) {
  const [activeFilter, setActiveFilter] = useState<'all' | ProjectCategory>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('Last Modified');
  const [sortOpen, setSortOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [menuId, setMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = projects.filter((p) => {
      const catMatch = activeFilter === 'all' || p.category === activeFilter;
      const searchMatch = !q || p.title.toLowerCase().includes(q) || p.badge.toLowerCase().includes(q);
      return catMatch && searchMatch;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'Name (A–Z)') return a.title.localeCompare(b.title);
      if (sortBy === 'File Size') return b.sizeMb - a.sizeMb;
      return a.editedOrder - b.editedOrder;
    });
  }, [projects, activeFilter, searchTerm, sortBy]);

  return (
    <div className="min-h-full flex flex-col justify-between gap-6 max-w-[1440px] mx-auto">
      <div className="flex flex-col gap-5">
        {/* 1. Header Row */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <h1 className="text-[24px] font-semibold tracking-tight text-on-surface">Projects</h1>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenXmlModal}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-surface-card text-on-surface border border-border-strong hover:bg-surface-elevated text-[13px] font-medium whitespace-nowrap transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4 text-on-surface-muted" />
              <span>Import XML / Package</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('new-project')}
              className="inline-flex items-center gap-2 h-9 px-4 rounded-md bg-accent text-on-accent text-[13px] font-medium whitespace-nowrap hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>
          </div>
        </div>

        {/* 2. Toolbar Row */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative flex items-center w-[220px] h-9 rounded bg-surface-elevated border border-border-hairline focus-within:border-border-strong">
              <Search className="w-3.5 h-3.5 text-on-surface-subtle ml-3 shrink-0" />
              <input
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search projects"
                placeholder="Search projects..."
                className="w-full bg-transparent px-2.5 text-[12px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-1.5 flex-wrap" role="tablist" aria-label="Project category filters">
              {FILTERS.map((f) => {
                const active = activeFilter === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveFilter(f.id)}
                    className={`h-8 px-3.5 rounded-full text-[12px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      active
                        ? 'bg-accent text-on-accent'
                        : 'bg-surface-card text-on-surface-muted border border-border-hairline hover:text-on-surface hover:border-border-strong'
                    }`}
                  >
                    {f.label}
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
                  {(['Last Modified', 'Name (A–Z)', 'File Size'] as SortOption[]).map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => {
                        setSortBy(opt);
                        setSortOpen(false);
                      }}
                      className={`w-full text-left px-3 py-1.5 text-[12px] hover:bg-surface-hover cursor-pointer ${
                        sortBy === opt ? 'text-on-surface font-medium' : 'text-on-surface-muted'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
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

        {/* 3. Projects Grid or List */}
        {filtered.length === 0 ? (
          <div className="rounded-xl bg-surface-card border border-border-hairline py-16 px-6 flex flex-col items-center justify-center text-center gap-3">
            <p className="text-[14px] font-medium text-on-surface">No projects match this filter</p>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filtered.map((project) => (
              <article
                key={project.id}
                onClick={() => {
                  if (editingId !== project.id) onOpenProject(project.id);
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
                        onDuplicateProject(project.id);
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
                        onOpenExport(project.id);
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
                        onDeleteProject(project.id);
                        setMenuId(null);
                      }}
                      className="w-full px-3 py-1.5 flex items-center gap-2 text-[12px] text-error hover:bg-surface-hover cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete</span>
                    </button>
                  </div>
                )}

                <div className="p-3.5 flex flex-col gap-1">
                  {editingId === project.id ? (
                    <input
                      autoFocus
                      type="text"
                      value={draftName}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setDraftName(e.target.value)}
                      onBlur={() => {
                        if (draftName.trim()) onRenameProject(project.id, draftName.trim());
                        setEditingId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          if (draftName.trim()) onRenameProject(project.id, draftName.trim());
                          setEditingId(null);
                        }
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="h-7 px-2 rounded bg-surface-elevated border border-accent text-[13px] font-semibold text-on-surface focus:outline-none"
                    />
                  ) : (
                    <h2 className="text-[14px] font-semibold text-on-surface truncate">{project.title}</h2>
                  )}
                  <p className="font-mono text-[11px] text-on-surface-subtle tabular-nums">
                    {project.editedLabel} · {project.sizeMb.toFixed(1)} MB
                  </p>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <div className="rounded-lg bg-surface-card border border-border-hairline overflow-hidden divide-y divide-border-hairline">
            {filtered.map((project) => (
              <div
                key={project.id}
                onClick={() => onOpenProject(project.id)}
                className="px-4 py-2.5 flex items-center justify-between gap-4 hover:bg-surface-elevated transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-16 h-10 rounded overflow-hidden border border-border-hairline shrink-0">
                    <ProjectThumbnail project={project} />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <span className="text-[13px] font-semibold text-on-surface truncate">{project.title}</span>
                    <span className="text-[12px] text-on-surface-muted capitalize">
                      {project.category} · {project.editedLabel}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-6 shrink-0">
                  <span className="hidden sm:inline font-mono text-[12px] text-on-surface-muted tabular-nums">
                    {project.width} × {project.height} · {project.fps} FPS
                  </span>
                  <span className="font-mono text-[12px] text-on-surface-subtle tabular-nums w-16 text-right">
                    {project.sizeMb.toFixed(1)} MB
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenExport(project.id);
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
      </div>

      {/* 4. Bottom Status Strip */}
      <footer className="pt-3 border-t border-border-hairline/60 flex items-center justify-between">
        <p className="text-[12px] text-on-surface-subtle tabular-nums">
          {filtered.length} {filtered.length === 1 ? 'Project' : 'Projects'} · Local Storage &amp; NyrCircle Synced
        </p>
      </footer>
    </div>
  );
}
