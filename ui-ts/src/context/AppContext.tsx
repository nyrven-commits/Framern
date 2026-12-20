import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type {
  ActivePropertyId,
  AppNotification,
  BugReport,
  EffectItem,
  ExportConfig,
  ExportPreset,
  Layer,
  LayerProperties,
  NewProjectPreset,
  PageId,
  PerfMode,
  Project,
  ToastItem,
  TutorialItem,
} from '../types/project';
import {
  BUILTIN_EXPORT_PRESETS,
  DEFAULT_EXPORT_CONFIG,
  DEFAULT_LAYER_PROPS,
  INITIAL_BUG_REPORTS,
  INITIAL_NOTIFICATIONS,
  INITIAL_PROJECTS,
  INITIAL_TUTORIALS,
} from '../data/mockData';
import { mockBridge } from '../engine/bridge';
import { ensureLayerPropertyTracks, makePropLockKey } from '../utils/keyframes';
import {
  isCursorTransitionRoute,
  type PageTransitionState,
} from '../components/shell/MultiplayerCursorTransition';
import { useTheme } from './ThemeContext';

interface StyleClipboard {
  properties?: Partial<LayerProperties>;
  effects?: EffectItem[];
}

interface HistoryEntry {
  project: Project;
  editKey?: string;
  ts: number;
}

interface AppContextValue {
  page: PageId;
  navigate: (page: PageId) => void;
  pageTransition: PageTransitionState | null;
  commitPageTransition: (page: PageId) => void;
  finishPageTransition: () => void;
  previousWorkspacePage: PageId;
  newProjectPreset: NewProjectPreset | null;
  openNewProjectWithPreset: (preset: NewProjectPreset | null) => void;

  projects: Project[];
  activeProjectId: string;
  activeProject: Project;
  openProject: (id: string) => void;
  openExport: (id: string) => void;
  createProject: (project: Project) => void;
  sendImageToEditor: (imageUrl: string, layerName: string) => void;
  updateActiveProject: (
    updater: (prev: Project) => Project,
    options?: { editKey?: string; recordHistory?: boolean },
  ) => void;
  renameProject: (id: string, title: string) => void;
  duplicateProject: (id: string) => void;
  deleteProject: (id: string) => void;

  // Undo / Redo with gesture coalescing
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;

  // Style / Effects clipboard
  copiedStyle: StyleClipboard | null;
  copyStyle: (properties: LayerProperties, effects?: EffectItem[]) => void;
  copyEffects: (effects: EffectItem[]) => void;

  // Performance mode
  perfMode: PerfMode;
  setPerfMode: (mode: PerfMode) => void;

  // Per-property keyframe editor isolation state
  activePropertyId: ActivePropertyId | null;
  setActivePropertyId: (id: ActivePropertyId | null) => void;
  lockedProps: Record<string, boolean>;
  toggleLockedProp: (layerId: string, propPath: string) => void;
  isPropLocked: (layerId: string, propPath: string) => boolean;

  // Export & Presets
  exportConfig: ExportConfig;
  updateExportConfig: (patch: Partial<ExportConfig>) => void;
  presets: ExportPreset[];
  saveExportPreset: (name: string) => void;
  resetExportDefaults: () => void;

  // Tutorials, Bug Reports, Notifications
  tutorials: TutorialItem[];
  updateTutorialProgress: (id: string, progress: number) => void;
  bugReports: BugReport[];
  submitBugReport: (
    draft: Omit<BugReport, 'id' | 'ticket' | 'status' | 'reportedLabel'>,
  ) => void;
  notifications: AppNotification[];
  pushNotification: (n: Omit<AppNotification, 'id'>) => void;
  dismissNotification: (id: string) => void;
  restoreNotifications: () => void;

  // Overlays & Toasts
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  xmlModalOpen: boolean;
  setXmlModalOpen: (open: boolean) => void;
  toasts: ToastItem[];
  toast: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function cloneProject(p: Project): Project {
  return JSON.parse(JSON.stringify(p)) as Project;
}

function migrateProjects(list: Project[]): Project[] {
  return list.map((p) => ({
    ...p,
    scene: {
      ...p.scene,
      layers: p.scene.layers.map((l) => ensureLayerPropertyTracks(l)),
    },
  }));
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { settings } = useTheme();
  const [page, setPage] = useState<PageId>('home');
  const [pageTransition, setPageTransition] = useState<PageTransitionState | null>(null);
  const transitionSeqRef = useRef(0);
  const [previousWorkspacePage, setPreviousWorkspacePage] = useState<PageId>('projects');
  const [newProjectPreset, setNewProjectPreset] = useState<NewProjectPreset | null>(null);

  const [projects, setProjects] = useState<Project[]>(() =>
    migrateProjects(readJson('framern-v2-projects', INITIAL_PROJECTS)),
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(
    () => readJson<Project[]>('framern-v2-projects', INITIAL_PROJECTS)[0]?.id ?? INITIAL_PROJECTS[0].id,
  );

  // Undo / Redo stacks scoped cleanly with gesture coalescing
  const [undoStack, setUndoStack] = useState<HistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([]);
  const lastEditRef = useRef<{ editKey?: string; ts: number }>({ ts: 0 });

  const [copiedStyle, setCopiedStyle] = useState<StyleClipboard | null>(null);
  const [editorPerfOverride, setEditorPerfOverride] = useState<PerfMode | null>(null);

  // Per-property keyframe editor isolation state
  const [activePropertyId, setActivePropertyId] = useState<ActivePropertyId | null>(null);
  const [lockedProps, setLockedProps] = useState<Record<string, boolean>>({});

  const [exportConfig, setExportConfig] = useState<ExportConfig>(DEFAULT_EXPORT_CONFIG);
  const [presets, setPresets] = useState<ExportPreset[]>(() =>
    readJson('framern-v2-presets', BUILTIN_EXPORT_PRESETS),
  );
  const [tutorials, setTutorials] = useState<TutorialItem[]>(() =>
    readJson('framern-v2-tutorials', INITIAL_TUTORIALS),
  );
  const [bugReports, setBugReports] = useState<BugReport[]>(() =>
    readJson('framern-v2-bugs', INITIAL_BUG_REPORTS),
  );
  const [notifications, setNotifications] =
    useState<AppNotification[]>(INITIAL_NOTIFICATIONS);

  const [searchOpen, setSearchOpen] = useState(false);
  const [xmlModalOpen, setXmlModalOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  // Derived performance mode synchronized to documentElement data-perf
  const perfMode: PerfMode = useMemo(() => {
    if (page === 'editor') {
      return editorPerfOverride ?? (settings.defaultPerfModeInEditor ? 'editing' : 'showcase');
    }
    return settings.smoothMotionOutsideEditor ? 'showcase' : 'editing';
  }, [page, editorPerfOverride, settings.defaultPerfModeInEditor, settings.smoothMotionOutsideEditor]);

  useEffect(() => {
    document.documentElement.setAttribute('data-perf', perfMode);
  }, [perfMode]);

  // Persist collections
  useEffect(() => {
    try {
      window.localStorage.setItem('framern-v2-projects', JSON.stringify(projects));
    } catch {
      // Ignore quota errors
    }
  }, [projects]);

  useEffect(() => {
    try {
      window.localStorage.setItem('framern-v2-presets', JSON.stringify(presets));
    } catch {
      // Ignore quota errors
    }
  }, [presets]);

  useEffect(() => {
    try {
      window.localStorage.setItem('framern-v2-tutorials', JSON.stringify(tutorials));
    } catch {
      // Ignore quota errors
    }
  }, [tutorials]);

  useEffect(() => {
    try {
      window.localStorage.setItem('framern-v2-bugs', JSON.stringify(bugReports));
    } catch {
      // Ignore quota errors
    }
  }, [bugReports]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  // Global Ctrl+K / Cmd+K and Escape shortcuts
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setXmlModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const navigate = useCallback(
    (next: PageId) => {
      if (next === page) return;
      if (pageTransition) return;
      if (page !== 'editor' && page !== 'export' && page !== 'advance-export' && page !== 'ui-kit') {
        setPreviousWorkspacePage(page);
      }
      if (isCursorTransitionRoute(page, next)) {
        transitionSeqRef.current += 1;
        setPageTransition({
          id: transitionSeqRef.current,
          from: page,
          to: next,
        });
        return;
      }
      setPage(next);
    },
    [page, pageTransition],
  );

  const commitPageTransition = useCallback((next: PageId) => {
    setPage(next);
  }, []);

  const finishPageTransition = useCallback(() => {
    setPageTransition(null);
  }, []);

  const openNewProjectWithPreset = useCallback(
    (preset: NewProjectPreset | null) => {
      setNewProjectPreset(preset);
      navigate('new-project');
    },
    [navigate],
  );

  const activeProject = useMemo(
    () =>
      projects.find((p) => p.id === activeProjectId) ??
      projects[0] ??
      INITIAL_PROJECTS[0],
    [projects, activeProjectId],
  );

  const openProject = useCallback(
    (id: string) => {
      setActiveProjectId(id);
      setUndoStack([]);
      setRedoStack([]);
      setEditorPerfOverride(null);
      setActivePropertyId(null);
      navigate('editor');
    },
    [navigate],
  );

  const openExport = useCallback(
    (id: string) => {
      setActiveProjectId(id);
      navigate('export');
    },
    [navigate],
  );

  const createProject = useCallback(
    (project: Project) => {
      mockBridge.createProject(project).catch(() => {});
      setProjects((prev) => [project, ...prev]);
      setActiveProjectId(project.id);
      setUndoStack([]);
      setRedoStack([]);
      navigate('editor');
      toast(`Created "${project.title}"`);
    },
    [navigate, toast],
  );

  const updateActiveProject = useCallback(
    (
      updater: (prev: Project) => Project,
      options?: { editKey?: string; recordHistory?: boolean },
    ) => {
      const recordHistory = options?.recordHistory !== false;
      const editKey = options?.editKey;
      const now = Date.now();

      setProjects((prevList) => {
        const current = prevList.find((p) => p.id === activeProjectId) ?? prevList[0];
        if (!current) return prevList;
        const next = updater(current);
        if (next === current) return prevList;

        if (recordHistory) {
          const isCoalesced =
            Boolean(editKey) &&
            lastEditRef.current.editKey === editKey &&
            now - lastEditRef.current.ts < 600;
          lastEditRef.current = { editKey, ts: now };

          if (!isCoalesced) {
            setUndoStack((stack) => [
              ...stack.slice(-39),
              { project: cloneProject(current), editKey, ts: now },
            ]);
          }
          setRedoStack([]);
        }

        const stamped: Project = {
          ...next,
          editedAt: now,
          editedLabel: 'Edited just now',
        };
        mockBridge.updateProject(stamped).catch(() => {});
        return prevList.map((p) => (p.id === current.id ? stamped : p));
      });
    },
    [activeProjectId],
  );

  const undo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setProjects((list) => {
        const current = list.find((p) => p.id === activeProjectId);
        if (current) {
          setRedoStack((r) => [...r.slice(-39), { project: cloneProject(current), ts: Date.now() }]);
        }
        return list.map((p) => (p.id === activeProjectId ? last.project : p));
      });
      toast('Undid last edit', 'info');
      return prev.slice(0, -1);
    });
  }, [activeProjectId, toast]);

  const redo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const last = prev[prev.length - 1];
      setProjects((list) => {
        const current = list.find((p) => p.id === activeProjectId);
        if (current) {
          setUndoStack((u) => [...u.slice(-39), { project: cloneProject(current), ts: Date.now() }]);
        }
        return list.map((p) => (p.id === activeProjectId ? last.project : p));
      });
      toast('Redid edit', 'info');
      return prev.slice(0, -1);
    });
  }, [activeProjectId, toast]);

  const renameProject = useCallback(
    (id: string, title: string) => {
      const clean = title.trim();
      if (!clean) return;
      setProjects((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, title: clean, editedLabel: 'Edited just now', editedAt: Date.now() } : p,
        ),
      );
      toast(`Renamed to "${clean}"`);
    },
    [toast],
  );

  const duplicateProject = useCallback(
    (id: string) => {
      const target = projects.find((p) => p.id === id);
      if (!target) return;
      mockBridge.duplicateProject(target).then((copy) => {
        setProjects((prev) => [copy, ...prev]);
        toast(`Duplicated "${target.title}"`);
      });
    },
    [projects, toast],
  );

  const deleteProject = useCallback(
    (id: string) => {
      const target = projects.find((p) => p.id === id);
      mockBridge.deleteProject(id).catch(() => {});
      setProjects((prev) => prev.filter((p) => p.id !== id));
      if (target) toast(`Deleted "${target.title}"`, 'info');
    },
    [projects, toast],
  );

  const copyStyle = useCallback(
    (properties: LayerProperties, effects?: EffectItem[]) => {
      setCopiedStyle({
        properties: { ...properties },
        effects: effects ? effects.map((e) => ({ ...e })) : undefined,
      });
      toast('Copied layer style & effects', 'info');
    },
    [toast],
  );

  const copyEffects = useCallback(
    (effects: EffectItem[]) => {
      setCopiedStyle((prev) => ({
        ...prev,
        effects: effects.map((e) => ({ ...e })),
      }));
      toast(`Copied ${effects.length} effect${effects.length === 1 ? '' : 's'}`, 'info');
    },
    [toast],
  );

  const updateExportConfig = useCallback((patch: Partial<ExportConfig>) => {
    setExportConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const saveExportPreset = useCallback(
    (name: string) => {
      const clean = name.trim();
      if (!clean) return;
      const preset: ExportPreset = {
        id: `preset-${Date.now()}`,
        name: clean,
        config: {
          container: exportConfig.container,
          codec: exportConfig.codec,
          resolutionLabel: exportConfig.resolutionLabel,
          fps: exportConfig.fps,
          rateControl: exportConfig.rateControl,
          targetBitrate: exportConfig.targetBitrate,
          maxBitrate: exportConfig.maxBitrate,
          bitDepth: exportConfig.bitDepth,
          audioBitrate: exportConfig.audioBitrate,
        },
      };
      setPresets((prev) => [...prev, preset]);
      setExportConfig((prev) => ({ ...prev, presetName: clean }));
      toast(`Saved preset "${clean}"`);
    },
    [exportConfig, toast],
  );

  const resetExportDefaults = useCallback(() => {
    setExportConfig(DEFAULT_EXPORT_CONFIG);
    toast('Restored default export settings', 'info');
  }, [toast]);

  const updateTutorialProgress = useCallback((id: string, progress: number) => {
    setTutorials((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, progress: Math.max(t.progress, Math.min(100, progress)) } : t,
      ),
    );
  }, []);

  const submitBugReport = useCallback(
    (draft: Omit<BugReport, 'id' | 'ticket' | 'status' | 'reportedLabel'>) => {
      const nextNum = 104 + bugReports.length - INITIAL_BUG_REPORTS.length + 1;
      const newReport: BugReport = {
        ...draft,
        id: `bug-${Date.now()}`,
        ticket: `#${nextNum}`,
        status: 'Submitted',
        reportedLabel: 'Reported just now',
      };
      setBugReports((prev) => [newReport, ...prev]);
      toast(`Submitted ticket ${newReport.ticket}`);
    },
    [bugReports.length, toast],
  );

  const pushNotification = useCallback((n: Omit<AppNotification, 'id'>) => {
    setNotifications((prev) => [{ ...n, id: `n-${Date.now()}` }, ...prev]);
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const restoreNotifications = useCallback(() => {
    setNotifications(INITIAL_NOTIFICATIONS);
  }, []);

  const setPerfMode = useCallback((mode: PerfMode) => {
    setEditorPerfOverride(mode);
  }, []);

  const toggleLockedProp = useCallback((layerId: string, propPath: string) => {
    const key = makePropLockKey(layerId, propPath);
    setLockedProps((prev) => ({ ...prev, [key]: !prev[key] }));
  }, []);

  const isPropLocked = useCallback(
    (layerId: string, propPath: string) => Boolean(lockedProps[makePropLockKey(layerId, propPath)]),
    [lockedProps],
  );

  const sendImageToEditor = useCallback(
    (imageUrl: string, layerName: string) => {
      const baseProject = activeProject;
      const newLayer: Layer = ensureLayerPropertyTracks({
        id: `l-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        name: layerName,
        kind: 'image',
        imageUrl,
        visible: true,
        locked: false,
        startSec: 0,
        endSec: Math.max(4, Math.min(8, baseProject.scene.durationSec || 6)),
        keyframes: [],
        propertyTracks: {},
        properties: { ...DEFAULT_LAYER_PROPS },
        effects: [],
      });

      updateActiveProject((proj) => ({
        ...proj,
        scene: {
          ...proj.scene,
          layers: [newLayer, ...proj.scene.layers],
        },
      }));
      navigate('editor');
      toast(`Sent "${layerName}" to Editor timeline`);
    },
    [activeProject, navigate, toast, updateActiveProject],
  );

  return (
    <AppContext.Provider
      value={{
        page,
        navigate,
        pageTransition,
        commitPageTransition,
        finishPageTransition,
        previousWorkspacePage,
        newProjectPreset,
        openNewProjectWithPreset,
        projects,
        activeProjectId,
        activeProject,
        openProject,
        openExport,
        createProject,
        sendImageToEditor,
        updateActiveProject,
        renameProject,
        duplicateProject,
        deleteProject,
        undo,
        redo,
        canUndo: undoStack.length > 0,
        canRedo: redoStack.length > 0,
        copiedStyle,
        copyStyle,
        copyEffects,
        perfMode,
        setPerfMode,
        activePropertyId,
        setActivePropertyId,
        lockedProps,
        toggleLockedProp,
        isPropLocked,
        exportConfig,
        updateExportConfig,
        presets,
        saveExportPreset,
        resetExportDefaults,
        tutorials,
        updateTutorialProgress,
        bugReports,
        submitBugReport,
        notifications,
        pushNotification,
        dismissNotification,
        restoreNotifications,
        searchOpen,
        setSearchOpen,
        xmlModalOpen,
        setXmlModalOpen,
        toasts,
        toast,
        dismissToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
