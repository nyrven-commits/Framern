import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Code2,
  Copy,
  Download,
  Film,
  Image as ImageIcon,
  MoreHorizontal,
  Music,
  Pencil,
  PlaySquare,
  Plus,
  RefreshCw,
  Scissors,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { STUDIO_ASSETS } from '../data/mockData';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { ProjectThumbnail } from '../components/BrandLogo';
import {
  ProjectCardSkeleton,
  ShimmerImage,
  useCardShimmerStage,
} from '../components/ui/Shimmer';

export function HomePage() {
  const {
    projects,
    navigate,
    openProject,
    openExport,
    openNewProjectWithPreset,
    setXmlModalOpen,
    duplicateProject,
    deleteProject,
    renameProject,
  } = useApp();
  const { settings } = useTheme();
  const [menuId, setMenuId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const recentProjects = projects.slice(0, 4);
  const animate = settings.smoothMotionOutsideEditor;
  const recentLoading = useCardShimmerStage('home-recent', animate ? 320 : 0);

  return (
    <div className="w-full flex flex-col gap-8">
      {/* 1. Sleek Monochrome Hero Banner */}
      <section
        aria-label="Studio Hero"
        className="relative rounded-xl bg-surface-card border border-border-hairline overflow-hidden min-h-[248px] flex items-center"
      >
        <ShimmerImage
          src={STUDIO_ASSETS.heroLightStreaks}
          alt="Abstract sharp white geometric light streaks"
          referrerPolicy="no-referrer"
          wrapperClassName="absolute inset-y-0 right-0 w-[62%] h-full overflow-hidden pointer-events-none"
          className="w-full h-full object-cover opacity-90 pointer-events-none"
        />
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'linear-gradient(to right, var(--surface-card) 34%, color-mix(in srgb, var(--surface-card) 86%, transparent) 58%, transparent 100%)',
          }}
        />

        <div className="relative z-10 px-8 sm:px-10 py-8 flex flex-col gap-5 max-w-xl">
          <div className="flex flex-col gap-2">
            <h1 className="text-[30px] lg:text-[34px] leading-[1.14] tracking-[-0.025em] font-bold text-on-surface text-balance">
              Create Motion Without Limits
            </h1>
            <p className="text-[13px] lg:text-[14px] text-on-surface-muted leading-relaxed">
              Desktop Motion Graphics, Video, and Photo Editor Studio
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              type="button"
              onClick={() => openNewProjectWithPreset(null)}
              className="inline-flex items-center justify-center gap-1.5 h-9 px-4 rounded-md bg-accent text-accent-ink text-[13px] font-medium whitespace-nowrap hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Project</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('tutorial')}
              className="inline-flex items-center justify-center h-9 px-4 rounded-md bg-surface-elevated text-on-surface border border-border-strong text-[13px] font-medium whitespace-nowrap hover:bg-surface-hover transition-colors cursor-pointer"
            >
              <span>Open Tutorial</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. Quick Start Section (4 Horizontal Action Cards) */}
      <section aria-label="Quick Start" className="flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-border-hairline pb-3">
          <h2 className="text-[16px] font-semibold text-on-surface tracking-tight">
            Quick Start
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {[
            {
              title: 'Video Edit',
              sub: '16:9 · 1080p 60 FPS',
              mono: true,
              icon: <PlaySquare className="w-5 h-5 text-on-surface" />,
              onClick: () =>
                openNewProjectWithPreset({
                  kind: 'project',
                  name: 'Video Edit 16:9',
                  aspect: '16:9',
                  width: 1920,
                  height: 1080,
                  fps: 60,
                  category: 'video',
                  thumbKind: 'image',
                }),
            },
            {
              title: 'Motion',
              sub: '1:1 · 60 FPS',
              mono: true,
              icon: <Sparkles className="w-5 h-5 text-on-surface" />,
              onClick: () =>
                openNewProjectWithPreset({
                  kind: 'project',
                  name: 'Motion Comp 1:1',
                  aspect: '1:1',
                  width: 1080,
                  height: 1080,
                  fps: 60,
                  category: 'motion',
                  colorDepth: '16-bit Linear',
                  thumbKind: 'logo-reveal',
                }),
            },
            {
              title: 'Photo Frame',
              sub: '3:4 · Photo & Frame',
              mono: false,
              icon: <ImageIcon className="w-5 h-5 text-on-surface" />,
              onClick: () =>
                openNewProjectWithPreset({
                  kind: 'project',
                  name: 'Editorial Photo Frame',
                  aspect: 'Custom',
                  width: 1080,
                  height: 1440,
                  fps: 30,
                  category: 'photo',
                  colorDepth: '16-bit Linear',
                  thumbKind: 'photo-crop',
                }),
            },
            {
              title: 'Import XML',
              sub: 'Alight Motion XML',
              mono: false,
              icon: <Code2 className="w-5 h-5 text-on-surface" />,
              onClick: () => setXmlModalOpen(true),
            },
          ].map((card, i) => (
            <motion.button
              key={card.title}
              type="button"
              onClick={card.onClick}
              initial={animate ? { opacity: 0, y: 8 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.22, delay: animate ? i * 0.04 : 0 }}
              whileHover={animate ? { y: -2 } : undefined}
              className="h-full rounded-lg bg-surface-card border border-border-hairline px-5 py-4 flex items-center gap-4 text-left hover:border-border-strong transition-colors cursor-pointer"
            >
              <div className="w-9 h-9 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center shrink-0">
                {card.icon}
              </div>
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-[14px] font-semibold text-on-surface truncate">
                  {card.title}
                </span>
                <span
                  className={`${
                    card.mono ? 'font-mono text-[11px] tabular-nums' : 'text-[12px]'
                  } text-on-surface-muted truncate`}
                >
                  {card.sub}
                </span>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* 3. Home Tools Section */}
      <section aria-label="Home Tools" className="flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-border-hairline pb-3">
          <div className="flex items-center gap-2">
            <Wrench className="w-4 h-4 text-accent" />
            <h2 className="text-[16px] font-semibold text-on-surface tracking-tight">
              Tools
            </h2>
          </div>
          <button
            type="button"
            onClick={() => navigate('tools')}
            className="text-[12px] font-medium text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
          >
            Open Tools
          </button>
        </div>
        <p className="text-[12px] text-on-surface-muted -mt-1">
          Compress, trim, convert and download files — outside any project. Your files stay on this device.
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-3">
          {[
            { label: 'Compress', icon: <Sparkles className="w-4 h-4" /> },
            { label: 'Trim', icon: <Scissors className="w-4 h-4" /> },
            { label: 'Extract Audio', icon: <Music className="w-4 h-4" /> },
            { label: 'Make a GIF', icon: <ImageIcon className="w-4 h-4" /> },
            { label: 'Merge', icon: <Film className="w-4 h-4" /> },
            { label: 'Convert Image', icon: <RefreshCw className="w-4 h-4" /> },
            { label: 'Video Downloader', icon: <Download className="w-4 h-4" /> },
          ].map((tool) => (
            <button
              key={tool.label}
              type="button"
              onClick={() => navigate('tools')}
              className="rounded-lg bg-surface-card border border-border-hairline hover:border-border-strong px-3.5 py-3 flex items-center gap-2.5 text-left transition-colors cursor-pointer min-w-0"
            >
              <span className="w-8 h-8 rounded-md bg-surface-elevated border border-border-hairline flex items-center justify-center text-accent shrink-0">
                {tool.icon}
              </span>
              <span className="text-[12px] font-medium text-on-surface truncate">
                {tool.label}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* 4. Recent Projects Section */}
      <section aria-label="Recent Projects" className="flex flex-col gap-4">
        <div className="flex items-center justify-between border-b border-border-hairline pb-3">
          <h2 className="text-[16px] font-semibold text-on-surface tracking-tight">
            Recent Projects
          </h2>
          <button
            type="button"
            onClick={() => navigate('projects')}
            className="text-[12px] font-medium text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
          >
            View All
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch">
          {recentLoading
            ? Array.from({ length: Math.max(1, recentProjects.length) }).map((_, idx) => (
                <ProjectCardSkeleton key={`home-skel-${idx}`} />
              ))
            : recentProjects.map((project, i) => (
            <motion.article
              key={project.id}
              initial={animate ? { opacity: 0, y: 10 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: animate ? i * 0.045 : 0 }}
              whileHover={animate ? { y: -2 } : undefined}
              className="group relative h-full rounded-lg bg-surface-card border border-border-hairline overflow-visible flex flex-col hover:border-border-strong transition-colors cursor-pointer"
              onClick={() => {
                if (editingId !== project.id) openProject(project.id);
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

              <div className="p-4 flex flex-col gap-1">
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
                  <h3 className="text-[14px] font-semibold text-on-surface truncate">
                    {project.title}
                  </h3>
                )}
                <p className="text-[12px] text-on-surface-muted">{project.editedLabel}</p>
              </div>
            </motion.article>
          ))}
        </div>
      </section>
    </div>
  );
}
