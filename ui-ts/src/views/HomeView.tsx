import React, { useState } from 'react';
import {
  Code2,
  Copy,
  Download,
  Image as ImageIcon,
  MoreHorizontal,
  Pencil,
  PlaySquare,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { ProjectItem, ScreenId } from '../types';
import { STUDIO_ASSETS } from '../data/studioData';
import { ProjectThumbnail } from '../components/BrandMark';

interface HomeViewProps {
  projects: ProjectItem[];
  onNavigate: (screen: ScreenId) => void;
  onOpenProject: (id: string) => void;
  onOpenExport: (id: string) => void;
  onQuickCreate: (preset: 'video' | 'motion' | 'photo') => void;
  onOpenXmlModal: () => void;
  onDuplicateProject: (id: string) => void;
  onDeleteProject: (id: string) => void;
  onRenameProject: (id: string, title: string) => void;
}

export function HomeView({
  projects,
  onNavigate,
  onOpenProject,
  onOpenExport,
  onQuickCreate,
  onOpenXmlModal,
  onDuplicateProject,
  onDeleteProject,
  onRenameProject,
}: HomeViewProps) {
  const [menuId, setMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const recentProjects = projects.slice(0, 4);

  return (
    <div className="flex flex-col gap-6 max-w-[1440px] mx-auto">
      {/* 1. Sleek Monochrome Hero Banner */}
      <section
        aria-label="Studio Hero"
        className="relative rounded-xl bg-surface-card border border-border-hairline overflow-hidden min-h-[214px] flex items-center"
      >
        <img
          src={STUDIO_ASSETS.heroLightStreaks}
          alt="Abstract sharp white geometric light streaks"
          referrerPolicy="no-referrer"
          className="absolute inset-y-0 right-0 w-[62%] h-full object-cover opacity-90 pointer-events-none"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to right, var(--surface-card) 34%, color-mix(in srgb, var(--surface-card) 86%, transparent) 58%, transparent 100%)',
          }}
        />

        <div className="relative z-10 px-8 py-6 flex flex-col gap-4 max-w-xl">
          <div className="flex flex-col gap-1.5">
            <h1 className="text-[32px] lg:text-[36px] leading-[1.14] tracking-[-0.025em] font-bold text-on-surface text-balance">
              Create Motion Without Limits
            </h1>
            <p className="text-[13px] lg:text-[14px] text-on-surface-muted leading-relaxed">
              Desktop Motion Graphics, Video, and Photo Editor Studio
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => onNavigate('new-project')}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-md bg-accent text-on-accent text-[13px] font-medium whitespace-nowrap hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('tutorial')}
              className="inline-flex items-center justify-center h-9 px-4 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[13px] font-medium whitespace-nowrap hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <span>Open Tutorial</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Quick Start Section (4 Horizontal Action Cards) */}
      <section aria-label="Quick Start" className="flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-border-hairline pb-2">
          <h2 className="text-[17px] font-semibold text-on-surface tracking-tight">Quick Start</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          <button
            type="button"
            onClick={() => onQuickCreate('video')}
            className="h-full rounded-lg bg-surface-card border border-border-hairline px-4 py-3.5 flex items-center gap-3.5 text-left hover:border-border-strong transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center shrink-0">
              <PlaySquare className="w-5 h-5 text-on-surface" />
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[14px] font-semibold text-on-surface truncate">Video Edit</span>
              <span className="font-mono text-[11px] text-on-surface-muted tabular-nums truncate">
                16:9 · 1080p 60 FPS
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onQuickCreate('motion')}
            className="h-full rounded-lg bg-surface-card border border-border-hairline px-4 py-3.5 flex items-center gap-3.5 text-left hover:border-border-strong transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-on-surface" />
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[14px] font-semibold text-on-surface truncate">Motion</span>
              <span className="font-mono text-[11px] text-on-surface-muted tabular-nums truncate">
                1:1 · 60 FPS
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onQuickCreate('photo')}
            className="h-full rounded-lg bg-surface-card border border-border-hairline px-4 py-3.5 flex items-center gap-3.5 text-left hover:border-border-strong transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center shrink-0">
              <ImageIcon className="w-5 h-5 text-on-surface" />
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[14px] font-semibold text-on-surface truncate">Photo Frame</span>
              <span className="text-[12px] text-on-surface-muted truncate">Photo &amp; Frame</span>
            </div>
          </button>

          <button
            type="button"
            onClick={onOpenXmlModal}
            className="h-full rounded-lg bg-surface-card border border-border-hairline px-4 py-3.5 flex items-center gap-3.5 text-left hover:border-border-strong transition-colors cursor-pointer"
          >
            <div className="w-10 h-10 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center shrink-0">
              <Code2 className="w-5 h-5 text-on-surface" />
            </div>
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-[14px] font-semibold text-on-surface truncate">Import XML</span>
              <span className="text-[12px] text-on-surface-muted truncate">Alight Motion XML</span>
            </div>
          </button>
        </div>
      </section>

      {/* 3. Recent Projects Section */}
      <section aria-label="Recent Projects" className="flex flex-col gap-3">
        <div className="flex items-center justify-between border-b border-border-hairline pb-2">
          <h2 className="text-[17px] font-semibold text-on-surface tracking-tight">Recent Projects</h2>
          <button
            type="button"
            onClick={() => onNavigate('projects')}
            className="text-[12px] font-medium text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
          >
            View All
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
          {recentProjects.map((project) => (
            <article
              key={project.id}
              className="group relative h-full rounded-lg bg-surface-card border border-border-hairline overflow-visible flex flex-col hover:border-border-strong transition-colors cursor-pointer"
              onClick={() => {
                if (editingId !== project.id) onOpenProject(project.id);
              }}
            >
              <div className="relative w-full aspect-video rounded-t-lg overflow-hidden bg-canvas">
                <ProjectThumbnail project={project} />
                <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-xs bg-sidebar/90 border border-border-hairline font-mono text-[11px] text-on-surface tabular-nums">
                  {project.badge}
                </span>
                <button
                  type="button"
                  aria-label={`Project options for ${project.title}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setMenuId(menuId === project.id ? null : project.id);
                  }}
                  className="absolute top-2.5 right-2.5 w-7 h-7 rounded-xs bg-sidebar/90 border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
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

              <div className="p-4 flex flex-col gap-1">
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
                  <h3 className="text-[14px] font-semibold text-on-surface truncate">{project.title}</h3>
                )}
                <p className="text-[12px] text-on-surface-muted">{project.editedLabel}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
