import React, { useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { ThemeProvider, useTheme } from './context/ThemeContext';
import { AppProvider, useApp } from './context/AppContext';
import {
  AppShell,
  GlobalCommandPalette,
  GlobalXmlImportModal,
} from './components/shell/AppShell';
import { MultiplayerCursorTransition } from './components/shell/MultiplayerCursorTransition';
import { SplashScreen } from './components/shell/SplashScreen';
import { CursorRestTooltip } from './components/shell/CursorRestTooltip';
import { OverlayPlaygroundView } from './components/ui/OverlayPlaygroundView';
import { HomePage } from './pages/HomePage';
import { TutorialPage } from './pages/TutorialPage';
import { NewProjectPage } from './pages/NewProjectPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { ImageLabPage } from './pages/ImageLabPage';
import { ToolsPage } from './pages/ToolsPage';
import { SettingsPage } from './pages/SettingsPage';
import { FaqPage } from './pages/FaqPage';
import { ReportBugPage } from './pages/ReportBugPage';
import { EditorPage } from './pages/EditorPage';
import { ExportPage } from './pages/ExportPage';
import { AdvanceExportPage } from './pages/AdvanceExportPage';

function ToastStack() {
  const { toasts, dismissToast, page } = useApp();
  const { settings } = useTheme();
  const useMotion = page !== 'editor' && settings.smoothMotionOutsideEditor;

  return (
    <div
      className="fixed bottom-4 right-4 z-[180] flex flex-col gap-2 pointer-events-none max-w-[340px]"
      aria-live="polite"
    >
      {useMotion ? (
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 12, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-surface-card border border-border-strong text-[12px] text-on-surface"
            >
              {t.tone === 'error' || t.tone === 'warning' ? (
                <AlertCircle className={`w-4 h-4 shrink-0 ${t.tone === 'error' ? 'text-error' : 'text-warning'}`} />
              ) : t.tone === 'info' ? (
                <Info className="w-4 h-4 shrink-0 text-on-surface-muted" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-success" />
              )}
              <span className="flex-1 min-w-0 truncate">{t.message}</span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                aria-label="Dismiss notification"
                className="text-on-surface-subtle hover:text-on-surface cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      ) : (
        toasts.map((t) => (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-lg bg-surface-card border border-border-strong text-[12px] text-on-surface"
          >
            {t.tone === 'error' || t.tone === 'warning' ? (
              <AlertCircle className={`w-4 h-4 shrink-0 ${t.tone === 'error' ? 'text-error' : 'text-warning'}`} />
            ) : t.tone === 'info' ? (
              <Info className="w-4 h-4 shrink-0 text-on-surface-muted" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-success" />
            )}
            <span className="flex-1 min-w-0 truncate">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-on-surface-subtle hover:text-on-surface cursor-pointer shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))
      )}
    </div>
  );
}

function StudioRouter() {
  const { page, navigate, pageTransition, commitPageTransition, finishPageTransition } = useApp();
  const { settings } = useTheme();
  const [showSplash, setShowSplash] = useState(true);

  const reducedClass =
    !settings.smoothMotionOutsideEditor && page !== 'editor' ? 'motion-reduced' : '';

  const content =
    page === 'editor' ? (
      <EditorPage />
    ) : page === 'export' ? (
      <ExportPage />
    ) : page === 'advance-export' ? (
      <AdvanceExportPage />
    ) : page === 'ui-kit' ? (
      <OverlayPlaygroundView onBack={() => navigate('settings')} />
    ) : (
      <AppShell>
        {page === 'home' && <HomePage />}
        {page === 'tutorial' && <TutorialPage />}
        {page === 'new-project' && <NewProjectPage />}
        {page === 'projects' && <ProjectsPage />}
        {page === 'image-lab' && <ImageLabPage />}
        {page === 'tools' && <ToolsPage />}
        {page === 'settings' && <SettingsPage />}
        {page === 'faq' && <FaqPage />}
        {page === 'report-bug' && <ReportBugPage />}
      </AppShell>
    );

  return (
    <MotionConfig
      reducedMotion={!showSplash && !settings.smoothMotionOutsideEditor ? 'always' : 'user'}
    >
      <div className={reducedClass}>
        <MultiplayerCursorTransition
          transition={pageTransition}
          activePage={page}
          onCommitPage={commitPageTransition}
          onComplete={finishPageTransition}
        >
          {content}
        </MultiplayerCursorTransition>
        <GlobalCommandPalette />
        <GlobalXmlImportModal />
        <ToastStack />
        <CursorRestTooltip disabled={showSplash || Boolean(pageTransition)} />
        <AnimatePresence>
          {showSplash && <SplashScreen onComplete={() => setShowSplash(false)} />}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppProvider>
        <StudioRouter />
      </AppProvider>
    </ThemeProvider>
  );
}
