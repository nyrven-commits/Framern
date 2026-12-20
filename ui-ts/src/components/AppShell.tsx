import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Bell,
  Bug,
  CheckCircle2,
  FolderOpen,
  HelpCircle,
  Home,
  Minus,
  Moon,
  PlaySquare,
  PlusSquare,
  Search,
  Sliders,
  Square,
  Sun,
  X,
} from 'lucide-react';
import type { AppNotification, ScreenId, ThemeMode } from '../types';
import { BrandLockup } from './BrandMark';

interface AppShellProps {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  themeMode: ThemeMode;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  notifications: AppNotification[];
  onDismissNotification: (id: string) => void;
  onRestoreNotifications: () => void;
  onToast: (msg: string) => void;
  children: React.ReactNode;
}

const PRIMARY_NAV: { id: ScreenId; label: string; icon: React.ReactNode }[] = [
  { id: 'home', label: 'Home', icon: <Home className="w-[17px] h-[17px]" /> },
  { id: 'tutorial', label: 'Tutorial', icon: <PlaySquare className="w-[17px] h-[17px]" /> },
  { id: 'new-project', label: 'New Project', icon: <PlusSquare className="w-[17px] h-[17px]" /> },
  { id: 'projects', label: 'Projects', icon: <FolderOpen className="w-[17px] h-[17px]" /> },
];

const SECONDARY_NAV: { id: ScreenId; label: string; icon: React.ReactNode }[] = [
  { id: 'settings', label: 'Settings', icon: <Sliders className="w-[17px] h-[17px]" /> },
  { id: 'faq', label: 'FAQ', icon: <HelpCircle className="w-[17px] h-[17px]" /> },
  { id: 'report-bug', label: 'Report Bug', icon: <Bug className="w-[17px] h-[17px]" /> },
];

export function AppShell({
  activeScreen,
  onNavigate,
  themeMode,
  onToggleTheme,
  onOpenSearch,
  notifications,
  onDismissNotification,
  onRestoreNotifications,
  onToast,
  children,
}: AppShellProps) {
  const [notifOpen, setNotifOpen] = useState(false);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {
        onToast('Fullscreen toggle is unavailable in this viewport.');
      });
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div className="h-screen w-full flex bg-canvas overflow-hidden">
      {/* Fixed Slim Left Sidebar (220px) */}
      <aside className="w-[220px] shrink-0 h-full bg-sidebar border-r border-border-hairline hidden md:flex flex-col justify-between p-4">
        <div className="flex flex-col gap-6">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="text-left px-1 pt-1 cursor-pointer focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent rounded"
          >
            <BrandLockup />
          </button>

          <nav aria-label="Primary navigation" className="flex flex-col gap-1">
            {PRIMARY_NAV.map((item) => {
              const active = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-accent text-on-accent'
                      : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="border-t border-border-hairline" role="separator" />

          <nav aria-label="Secondary navigation" className="flex flex-col gap-1">
            {SECONDARY_NAV.map((item) => {
              const active = activeScreen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 px-3 py-2 rounded-md text-[13px] font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${
                    active
                      ? 'bg-accent text-on-accent'
                      : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Compact User Profile Card */}
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className="w-full rounded-lg bg-surface-card border border-border-hairline hover:border-border-strong p-3 flex items-center gap-3 text-left transition-colors cursor-pointer"
        >
          <div className="w-8 h-8 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center shrink-0">
            <span className="font-mono text-[11px] font-medium text-on-surface">NS</span>
          </div>
          <div className="flex flex-col min-w-0">
            <span className="text-[12px] font-medium text-on-surface truncate">Nyrven Studio</span>
            <span className="font-mono text-[11px] text-on-surface-muted truncate">Pro License</span>
          </div>
        </button>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 h-full flex flex-col">
        {/* Top Minimal Bar (56px) */}
        <header className="h-[56px] shrink-0 bg-sidebar border-b border-border-hairline px-5 lg:px-7 flex items-center justify-between gap-4 relative z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onOpenSearch}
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
              onClick={() => onToast('NyrCircle cloud workspace is synced.')}
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-card border border-border-hairline text-[12px] font-medium text-on-surface-muted hover:text-on-surface whitespace-nowrap cursor-pointer"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-success" aria-hidden="true" />
              <span>Cloud Synced</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle dark or light mode"
              className="w-8 h-8 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-hover transition-colors cursor-pointer"
            >
              {themeMode === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Notifications"
                className="relative w-8 h-8 rounded bg-surface-elevated border border-border-hairline flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-hover transition-colors cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {notifications.length > 0 && (
                  <span className="w-1.5 h-1.5 rounded-full bg-accent absolute top-1.5 right-1.5" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-[310px] rounded-lg bg-surface-card border border-border-strong p-3 flex flex-col gap-2 z-40">
                  <div className="flex items-center justify-between pb-2 border-b border-border-hairline">
                    <span className="text-[12px] font-semibold text-on-surface">Studio Alerts</span>
                    {notifications.length === 0 ? (
                      <button
                        type="button"
                        onClick={onRestoreNotifications}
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
                    <p className="py-4 text-center text-[12px] text-on-surface-subtle">All caught up.</p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className="rounded-md bg-surface-elevated border border-border-hairline p-2.5 flex items-start justify-between gap-2"
                      >
                        <div className="flex items-start gap-2 min-w-0">
                          {n.tone === 'success' && <CheckCircle2 className="w-4 h-4 text-success shrink-0 mt-0.5" />}
                          {n.tone === 'warning' && <AlertTriangle className="w-4 h-4 text-warning shrink-0 mt-0.5" />}
                          {n.tone === 'error' && <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />}
                          <div className="flex flex-col min-w-0">
                            <span className="text-[12px] font-medium text-on-surface truncate">{n.title}</span>
                            <span className="font-mono text-[11px] text-on-surface-muted truncate">{n.detail}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onDismissNotification(n.id)}
                          aria-label={`Dismiss ${n.title}`}
                          className="text-on-surface-subtle hover:text-on-surface cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="hidden lg:flex items-center gap-0.5 pl-2 border-l border-border-hairline">
              <button
                type="button"
                onClick={() => onToast('Studio window minimized (browser mode).')}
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
                onClick={() => onNavigate('home')}
                aria-label="Return home"
                className="w-7 h-7 rounded flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 min-h-0 overflow-y-auto px-5 lg:px-7 py-6 framern-scroll">
          {children}
        </main>
      </div>
    </div>
  );
}
