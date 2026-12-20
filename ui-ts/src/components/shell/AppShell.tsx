import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Bug,
  CheckCircle2,
  Code2,
  FileUp,
  Focus,
  FolderOpen,
  HelpCircle,
  Home,
  Minus,
  Moon,
  PlayCircle,
  PlaySquare,
  PlusSquare,
  Search,
  Settings,
  Sliders,
  SlidersHorizontal,
  Square,
  Sun,
  Wrench,
  X,
} from 'lucide-react';
import type { PageId, XmlImportReport } from '../../types/project';
import { INITIAL_FAQS } from '../../data/mockData';
import { mockBridge } from '../../engine/bridge';
import { useApp } from '../../context/AppContext';
import { useTheme } from '../../context/ThemeContext';
import { BrandLockup } from '../BrandLogo';
import { ModalShell } from '../OverlayKit';

const NAV_TIPS: Record<string, string> = {
  home: 'Studio dashboard with hero actions, quick start presets, and recent projects.',
  tutorial: 'Guided motion graphics lessons covering timelines, shaders, and XML workflows.',
  'new-project': 'Configure canvas dimensions, frame rate, and presets for a new project.',
  projects: 'Browse saved timelines, reusable templates, and imported Alight Motion XML packages.',
  'image-lab': 'Upscale resolution, extract subjects, and refine cutout masks with live split preview.',
  tools: 'Compress, trim, convert, extract audio, make a GIF, merge and download videos — outside any project.',
  settings: 'Customize theme appearance, accent color, hardware GPU profile, or support development.',
  faq: 'Search answers about editing workflows, Performance Mode, and export codecs.',
  'report-bug': 'Submit rendering glitches, crash diagnostics, or playback issues to engineering.',
};

const PRIMARY_NAV: { id: PageId; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <Home className="w-[17px] h-[17px]" /> },
  { id: 'tutorial', label: 'Tutorial', icon: <PlaySquare className="w-[17px] h-[17px]" /> },
  { id: 'new-project', label: 'New Project', icon: <PlusSquare className="w-[17px] h-[17px]" /> },
  { id: 'projects', label: 'Projects', icon: <FolderOpen className="w-[17px] h-[17px]" /> },
  { id: 'tools', label: 'Tools', icon: <Wrench className="w-[17px] h-[17px]" /> },
  { id: 'image-lab', label: 'Image Lab', icon: <Focus className="w-[17px] h-[17px]" /> },
];

const SECONDARY_NAV: { id: PageId; label: string; icon: React.ReactNode }[] = [
  { id: 'settings', label: 'Settings', icon: <Sliders className="w-[17px] h-[17px]" /> },
  { id: 'faq', label: 'FAQ', icon: <HelpCircle className="w-[17px] h-[17px]" /> },
  { id: 'report-bug', label: 'Report Bug', icon: <Bug className="w-[17px] h-[17px]" /> },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const {
    page,
    navigate,
    setSearchOpen,
    notifications,
    dismissNotification,
    restoreNotifications,
    toast,
  } = useApp();
  const { settings, toggleTheme } = useTheme();
  const [notifOpen, setNotifOpen] = useState(false);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        toast('Fullscreen toggle is unavailable in this viewport.', 'info');
      });
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const renderNavItem = (item: { id: PageId; label: string; icon: React.ReactNode }) => {
    const active = page === item.id;
    return (
      <button
        key={item.id}
        type="button"
        onClick={() => navigate(item.id)}
        aria-current={active ? 'page' : undefined}
        data-tip-title={item.label}
        data-tip={NAV_TIPS[item.id]}
        data-tip-cat="Navigation"
        className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
          active ? 'text-accent-ink' : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
        }`}
      >
        {active && settings.smoothMotionOutsideEditor && (
          <motion.span
            layoutId="sidebar-active-pill"
            transition={{ type: 'spring', stiffness: 420, damping: 34 }}
            className="absolute inset-0 rounded-md bg-accent"
          />
        )}
        {active && !settings.smoothMotionOutsideEditor && (
          <span className="absolute inset-0 rounded-md bg-accent" />
        )}
        <span className="relative z-10 flex items-center gap-3">
          {item.icon}
          <span>{item.label}</span>
        </span>
      </button>
    );
  };

  return (
    <div className="h-screen w-screen overflow-hidden flex bg-canvas text-on-surface select-none">
      {/* Pinned Slim Left Sidebar (220px) */}
      <aside className="w-[228px] shrink-0 h-full bg-sidebar border-r border-border-hairline hidden md:flex flex-col justify-between p-5">
        <div className="flex flex-col gap-7 min-h-0">
          <button
            type="button"
            onClick={() => navigate('home')}
            className="text-left px-1 pt-0.5 cursor-pointer rounded focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
          >
            <BrandLockup />
          </button>

          <nav aria-label="Primary navigation" className="flex flex-col gap-1">
            {PRIMARY_NAV.map(renderNavItem)}
          </nav>

          <div className="border-t border-border-hairline" role="separator" />

          <nav aria-label="Secondary navigation" className="flex flex-col gap-1">
            {SECONDARY_NAV.map(renderNavItem)}
          </nav>
        </div>

        {/* Compact Bottom Profile Card */}
        <button
          type="button"
          onClick={() => navigate('settings')}
          className="w-full rounded-lg bg-surface-card border border-border-hairline hover:border-border-strong p-3 flex items-center gap-3 text-left transition-colors cursor-pointer shrink-0"
        >
          <div className="w-8 h-8 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center shrink-0">
            <span className="font-mono text-[11px] font-medium text-on-surface">NS</span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[12px] font-medium text-on-surface truncate">
              Nyrven Studio
            </span>
            <span className="font-mono text-[11px] text-on-surface-muted truncate">
              Pro License
            </span>
          </div>
        </button>
      </aside>

      {/* Main Column (Strict viewport lock) */}
      <div className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        {/* Fixed Top Bar (56px) */}
        <header className="h-[60px] shrink-0 bg-sidebar border-b border-border-hairline px-6 sm:px-8 lg:px-10 flex items-center justify-between gap-4 relative z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              data-tip-title="Global Command Search"
              data-tip="Quickly jump to projects, tutorials, FAQ answers, or workspace screens."
              data-tip-shortcut="Ctrl+K"
              data-tip-cat="Workspace"
              className="flex items-center justify-between gap-3 w-[220px] sm:w-[340px] lg:w-[380px] h-9 px-3 rounded bg-surface-elevated border border-border-hairline hover:border-border-strong text-left transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 min-w-0">
                <Search className="w-3.5 h-3.5 text-on-surface-subtle shrink-0" />
                <span className="text-[12px] text-on-surface-subtle truncate">
                  Search projects, templates, tutorials...
                </span>
              </span>
              <span className="px-1.5 py-0.5 rounded bg-surface-card border border-border-hairline font-mono text-[11px] text-on-surface-subtle shrink-0">
                Ctrl+K
              </span>
            </button>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => toast('NyrCircle cloud workspace is synced.')}
              data-tip-title="NyrCircle Cloud Sync"
              data-tip="Projects, custom presets, and timeline backups are synchronized cleanly."
              data-tip-cat="Cloud"
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-card border border-border-hairline text-[12px] font-medium text-on-surface-muted hover:text-on-surface whitespace-nowrap cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
              <span>Cloud Synced</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark or light mode"
              data-tip-title="Switch Studio Theme"
              data-tip="Crossfades workspace surfaces between Dark and Light modes."
              data-tip-cat="Appearance"
              className="w-8 h-8 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-hover transition-colors cursor-pointer"
            >
              {settings.themeMode === 'light' ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                data-tip-title="Studio Alerts"
                data-tip="Review render completion, hardware notifications, and workspace updates."
                data-tip-cat="Notifications"
                className="relative w-8 h-8 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-accent absolute top-1.5 right-1.5" />
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -4, scale: 0.98 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-[310px] rounded-lg bg-surface-card border border-border-strong p-3 flex flex-col gap-2 z-40"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-border-hairline">
                      <span className="text-[12px] font-semibold text-on-surface">
                        Studio Alerts
                      </span>
                      {notifications.length === 0 ? (
                        <button
                          type="button"
                          onClick={restoreNotifications}
                          className="font-mono text-[11px] text-on-surface-muted hover:text-on-surface cursor-pointer"
                        >
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-on-surface-subtle hover:text-on-surface cursor-pointer"
                          aria-label="Close notifications"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-[12px] text-on-surface-subtle">
                        All caught up.
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n.id}
                          className="rounded-md bg-surface-elevated border border-border-hairline p-2.5 flex items-start justify-between gap-2"
                        >
                          <div className="flex items-start gap-2 min-w-0">
                            {n.tone === 'success' && (
                              <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />
                            )}
                            {n.tone === 'warning' && (
                              <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />
                            )}
                            {n.tone === 'error' && (
                              <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                            )}
                            <div className="flex flex-col min-w-0">
                              <span className="text-[12px] font-medium text-on-surface truncate">
                                {n.title}
                              </span>
                              <span className="font-mono text-[11px] text-on-surface-muted truncate">
                                {n.detail}
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => dismissNotification(n.id)}
                            aria-label={`Dismiss ${n.title}`}
                            className="text-on-surface-subtle hover:text-on-surface cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Frameless Neutral Windows-Style Window Controls */}
            <div
              className="hidden lg:flex items-center gap-0.5 pl-2 border-l border-border-hairline"
              aria-label="Window controls"
            >
              <button
                type="button"
                onClick={() => toast('Window minimize requested (Tauri IPC ready).', 'info')}
                aria-label="Minimize window"
                className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label="Maximize window"
                className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
              >
                <Square className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => navigate('home')}
                aria-label="Close to home"
                className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* ONLY scrollable pane inside desktop shell */}
        <main
          className={
            page === 'image-lab'
              ? 'flex-1 min-h-0 overflow-hidden p-0 flex flex-col'
              : 'flex-1 min-h-0 overflow-y-auto px-6 sm:px-8 lg:px-10 py-7 lg:py-8 framern-scroll'
          }
        >
          {settings.smoothMotionOutsideEditor ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={page}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className={
                  page === 'image-lab'
                    ? 'w-full h-full flex-1 min-h-0 flex flex-col'
                    : 'w-full'
                }
              >
                {children}
              </motion.div>
            </AnimatePresence>
          ) : (
            <div
              className={
                page === 'image-lab'
                  ? 'w-full h-full flex-1 min-h-0 flex flex-col'
                  : 'w-full'
              }
            >
              {children}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export function GlobalCommandPalette() {
  const { searchOpen, setSearchOpen, projects, tutorials, navigate, openProject } = useApp();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pages: { label: string; meta: string; icon: React.ReactNode; action: () => void }[] = [
      { label: 'Home', meta: 'Studio overview', icon: <Home className="w-4 h-4" />, action: () => navigate('home') },
      { label: 'New Project', meta: 'Create canvas or prefab', icon: <PlusSquare className="w-4 h-4" />, action: () => navigate('new-project') },
      { label: 'Projects', meta: 'Library & templates', icon: <FolderOpen className="w-4 h-4" />, action: () => navigate('projects') },
      { label: 'Tools', meta: 'Compress, trim, GIF, merge, downloader', icon: <Wrench className="w-4 h-4" />, action: () => navigate('tools') },
      { label: 'Image Lab', meta: 'Upscale & background cutout', icon: <Focus className="w-4 h-4" />, action: () => navigate('image-lab') },
      { label: 'Tutorials', meta: 'Lessons & guides', icon: <PlayCircle className="w-4 h-4" />, action: () => navigate('tutorial') },
      { label: 'Settings', meta: 'Theme, accent, GPU', icon: <Settings className="w-4 h-4" />, action: () => navigate('settings') },
      { label: 'UI Component Kit', meta: 'Overlays, pickers & dialogs', icon: <SlidersHorizontal className="w-4 h-4" />, action: () => navigate('ui-kit') },
    ];
    const pItems = projects.map((p) => ({
      label: p.title,
      meta: `Project · ${p.badge}`,
      icon: <FolderOpen className="w-4 h-4" />,
      action: () => openProject(p.id),
    }));
    const tItems = tutorials.map((t) => ({
      label: t.title,
      meta: `Tutorial · ${t.duration}`,
      icon: <PlayCircle className="w-4 h-4" />,
      action: () => navigate('tutorial'),
    }));
    const fItems = INITIAL_FAQS.map((f) => ({
      label: f.question,
      meta: `FAQ · ${f.category}`,
      icon: <Search className="w-4 h-4" />,
      action: () => navigate('faq'),
    }));
    const all = [...pItems, ...pages, ...tItems, ...fItems];
    if (!q) return all.slice(0, 10);
    return all
      .filter((i) => i.label.toLowerCase().includes(q) || i.meta.toLowerCase().includes(q))
      .slice(0, 12);
  }, [query, projects, tutorials, navigate, openProject]);

  return (
    <AnimatePresence>
      {searchOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          className="fixed inset-0 z-[150] bg-black/75 flex items-start justify-center pt-[12vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Global Search"
          onClick={() => setSearchOpen(false)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.97, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -4 }}
            transition={{ duration: 0.15 }}
            className="w-full max-w-[540px] rounded-xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 h-12 border-b border-border-hairline">
              <Search className="w-4 h-4 text-on-surface-subtle shrink-0" />
              <input
                autoFocus
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search projects, templates, tutorials, or pages..."
                className="w-full bg-transparent text-[13px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none select-text"
              />
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                className="px-1.5 py-0.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[11px] text-on-surface-subtle hover:text-on-surface cursor-pointer"
              >
                Esc
              </button>
            </div>
            <div className="max-h-[340px] overflow-y-auto p-2 flex flex-col gap-0.5 framern-scroll">
              {results.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-on-surface-subtle">
                  No matches found for &ldquo;{query}&rdquo;
                </div>
              ) : (
                results.map((item, idx) => (
                  <button
                    key={`${item.label}-${idx}`}
                    type="button"
                    onClick={() => {
                      item.action();
                      setQuery('');
                      setSearchOpen(false);
                    }}
                    className="w-full px-3 py-2.5 rounded-lg flex items-center justify-between gap-3 text-left text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated transition-colors cursor-pointer"
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <span className="text-on-surface-subtle shrink-0">{item.icon}</span>
                      <span className="text-[13px] font-medium text-on-surface truncate">
                        {item.label}
                      </span>
                    </span>
                    <span className="font-mono text-[11px] text-on-surface-subtle whitespace-nowrap shrink-0">
                      {item.meta}
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function GlobalXmlImportModal() {
  const { xmlModalOpen, setXmlModalOpen, createProject, toast } = useApp();
  const [selectedFile, setSelectedFile] = useState('kinetic_transition_v2.xml');
  const [customName, setCustomName] = useState('Imported AM Project');
  const [report, setReport] = useState<XmlImportReport | null>(null);
  const [parsing, setParsing] = useState(false);

  const handleClose = () => {
    setReport(null);
    setParsing(false);
    setXmlModalOpen(false);
  };

  const handleAnalyze = async () => {
    setParsing(true);
    const parsed = await mockBridge.importXml(selectedFile, customName);
    setReport(parsed);
    setParsing(false);
  };

  const handleConfirmImport = () => {
    if (!report) return;
    createProject(report.project);
    toast(
      `Imported "${report.projectTitle}" (${report.parsedLayers} layers, ${report.parsedKeyframes} keyframes)`,
    );
    handleClose();
  };

  return (
    <ModalShell
      open={xmlModalOpen}
      title="Import Alight Motion XML / Package"
      onClose={handleClose}
      maxWidth="max-w-[520px]"
      footer={
        report ? (
          <>
            <button
              type="button"
              onClick={() => setReport(null)}
              className="h-9 px-4 rounded bg-surface-elevated border border-border-strong text-[13px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
            >
              Back
            </button>
            <button
              type="button"
              onClick={handleConfirmImport}
              className="h-9 px-4 rounded bg-accent text-accent-ink text-[13px] font-medium hover:opacity-90 cursor-pointer"
            >
              Open in Editor
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={handleClose}
              className="h-9 px-4 rounded bg-surface-elevated border border-border-strong text-[13px] font-medium text-on-surface hover:bg-surface-hover cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={parsing}
              className="h-9 px-4 rounded bg-accent text-accent-ink text-[13px] font-medium hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              {parsing ? 'Parsing XML...' : 'Analyze & Preview Report'}
            </button>
          </>
        )
      }
    >
      {report ? (
        <div className="flex flex-col gap-3.5 text-[12px]">
          <div className="rounded-lg bg-surface-elevated border border-border-hairline p-3.5 grid grid-cols-3 gap-3 font-mono">
            <div>
              <div className="text-on-surface-subtle text-[11px]">Layers</div>
              <div className="text-[16px] font-semibold text-on-surface tabular-nums">
                {report.parsedLayers}
              </div>
            </div>
            <div>
              <div className="text-on-surface-subtle text-[11px]">Keyframes</div>
              <div className="text-[16px] font-semibold text-on-surface tabular-nums">
                {report.parsedKeyframes}
              </div>
            </div>
            <div>
              <div className="text-on-surface-subtle text-[11px]">Parser</div>
              <div className="text-[13px] font-medium text-success pt-1">AM XML v5</div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <div className="rounded-md bg-canvas border border-border-hairline p-3 flex flex-col gap-1">
              <span className="font-semibold text-warning flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Unknown Effects ({report.unknownEffects.length})
              </span>
              {report.unknownEffects.map((ef) => (
                <span key={ef} className="font-mono text-[11px] text-on-surface-muted">
                  • {ef}
                </span>
              ))}
            </div>

            <div className="rounded-md bg-canvas border border-border-hairline p-3 flex flex-col gap-1">
              <span className="font-semibold text-error flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5" />
                Missing Fonts ({report.missingFonts.length})
              </span>
              {report.missingFonts.map((fn) => (
                <span key={fn} className="font-mono text-[11px] text-on-surface-muted">
                  • {fn}
                </span>
              ))}
            </div>

            <div className="rounded-md bg-canvas border border-border-hairline p-3 flex flex-col gap-1">
              <span className="font-semibold text-on-surface flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5 text-on-surface-subtle" />
                Unsupported Nodes ({report.unsupportedNodes.length})
              </span>
              {report.unsupportedNodes.map((nd) => (
                <span key={nd} className="font-mono text-[11px] text-on-surface-muted">
                  • {nd}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <label className="flex flex-col gap-1.5">
            <span className="text-[12px] font-medium text-on-surface-muted">Project Name</span>
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[13px] text-on-surface focus:outline-none select-text"
            />
          </label>

          <label className="rounded-lg border border-dashed border-border-strong bg-canvas/50 p-6 flex flex-col items-center justify-center gap-2 text-center hover:border-on-surface-muted transition-colors cursor-pointer">
            <FileUp className="w-5 h-5 text-on-surface-muted" />
            <span className="text-[13px] font-medium text-on-surface">
              {selectedFile || 'Choose an .xml or .fmpkg file'}
            </span>
            <span className="text-[12px] text-on-surface-subtle">
              Preserves keyframes, cubic bezier easing, and parent-child groups
            </span>
            <input
              type="file"
              accept=".xml,.fmpkg,.json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setSelectedFile(f.name);
                  setCustomName(f.name.replace(/\.(xml|fmpkg|json)$/i, ''));
                }
              }}
            />
          </label>

          <div className="flex items-center gap-2 text-[12px] font-mono text-on-surface-subtle">
            <Code2 className="w-3.5 h-3.5" />
            <span>Engine Bridge: mockBridge.importXml() · Diagnostics enabled</span>
          </div>
        </div>
      )}
    </ModalShell>
  );
}
