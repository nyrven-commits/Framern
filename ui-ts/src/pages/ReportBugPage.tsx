import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowUpRight, FileUp, Paperclip } from 'lucide-react';
import type { BugReport } from '../types/project';
import { mockBridge } from '../engine/bridge';
import { useApp } from '../context/AppContext';
import { useTheme } from '../context/ThemeContext';
import { ModalShell, ToggleSwitch } from '../components/OverlayKit';
import { StudioDropdown } from '../components/ui/StudioOverlays';

const SEVERITIES: BugReport['severity'][] = ['Low', 'Medium', 'High', 'Critical'];

export function ReportBugPage() {
  const { bugReports, submitBugReport, perfMode, toast } = useApp();
  const { settings } = useTheme();
  const animate = settings.smoothMotionOutsideEditor;

  const diagnostics = useMemo(
    () => mockBridge.getDiagnostics(perfMode === 'editing'),
    [perfMode],
  );

  const [title, setTitle] = useState(
    'Timeline playback stutters on 4K multi-layer export with Motion Blur',
  );
  const [category, setCategory] = useState('Rendering / Canvas');
  const [severity, setSeverity] = useState<BugReport['severity']>('High');
  const [steps, setSteps] = useState(
    '1. Create new 1080p 60 FPS project\n2. Add shape layer with Motion Blur and 3D Camera\n3. Press play / scrub playhead at 00:01:24\n4. UI stutters, frame rate drops from 60 to 12 FPS',
  );
  const [expected, setExpected] = useState(
    'Smooth 60 FPS playback with cached motion blur',
  );
  const [actual, setActual] = useState(
    'Playback drops to 12 FPS and timeline stutters',
  );
  const [attachedFile, setAttachedFile] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [includeAnonLog, setIncludeAnonLog] = useState(true);
  const [attachFullLog, setAttachFullLog] = useState(true);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [allReportsOpen, setAllReportsOpen] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast('Please enter a bug title before submitting.', 'warning');
      return;
    }
    if (!steps.trim()) {
      toast('Please add steps to reproduce.', 'warning');
      return;
    }
    submitBugReport({
      title: title.trim(),
      category,
      severity,
      steps: steps.trim(),
      expected: expected.trim(),
      actual: actual.trim(),
      attachmentName: attachedFile ?? undefined,
    });
    setTitle('');
    setAttachedFile(null);
  };

  return (
    <div className="w-full flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-[24px] font-semibold tracking-tight text-on-surface">
          Report a Bug
        </h1>
        <p className="text-[13px] text-on-surface-muted">
          Send crash logs, rendering glitches, or export issues directly to the Nyrven engineering team.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
        <motion.form
          onSubmit={handleSubmit}
          initial={animate ? { opacity: 0, y: 12 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-8 rounded-lg bg-surface-card border border-border-hairline p-6 lg:p-7 flex flex-col gap-4"
        >
          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="bug-title"
              className="text-[12px] font-medium text-on-surface-muted"
            >
              Bug Title
            </label>
            <input
              id="bug-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Briefly describe the issue..."
              className="w-full h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[13px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none select-text"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-on-surface-muted">
                Category
              </span>
              <StudioDropdown
                value={category}
                ariaLabel="Bug category"
                options={[
                  'Rendering / Canvas',
                  'Export / Codec',
                  'UI & Animation',
                  'XML Import',
                  'Audio Sync',
                  'Crash',
                ]}
                onChange={setCategory}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-on-surface-muted">
                Severity
              </span>
              <div
                className="grid grid-cols-4 h-9 p-1 rounded bg-surface-elevated border border-border-hairline gap-1"
                role="radiogroup"
                aria-label="Bug severity"
              >
                {SEVERITIES.map((sev) => {
                  const active = severity === sev;
                  return (
                    <button
                      key={sev}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setSeverity(sev)}
                      className={`relative rounded-xs text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'text-accent-ink'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      {active && animate && (
                        <motion.span
                          layoutId="bug-sev-pill"
                          transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                          className="absolute inset-0 rounded-xs bg-accent"
                        />
                      )}
                      {active && !animate && (
                        <span className="absolute inset-0 rounded-xs bg-accent" />
                      )}
                      <span className="relative z-10">{sev}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="bug-steps"
              className="text-[12px] font-medium text-on-surface-muted"
            >
              Steps to Reproduce
            </label>
            <textarea
              id="bug-steps"
              rows={4}
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              className="w-full p-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong font-mono text-[12px] text-on-surface leading-relaxed focus:outline-none resize-none select-text"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="bug-expected"
                className="text-[12px] font-medium text-on-surface-muted"
              >
                Expected Behavior
              </label>
              <input
                id="bug-expected"
                type="text"
                value={expected}
                onChange={(e) => setExpected(e.target.value)}
                className="w-full h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[12px] text-on-surface focus:outline-none select-text"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="bug-actual"
                className="text-[12px] font-medium text-on-surface-muted"
              >
                Actual Behavior
              </label>
              <input
                id="bug-actual"
                type="text"
                value={actual}
                onChange={(e) => setActual(e.target.value)}
                className="w-full h-9 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[12px] text-on-surface focus:outline-none select-text"
              />
            </div>
          </div>

          <label
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const f = e.dataTransfer.files?.[0];
              if (f) {
                setAttachedFile(f.name);
                toast(`Attached ${f.name}`, 'info');
              }
            }}
            className={`rounded-md border border-dashed px-4 py-3.5 flex flex-col items-center justify-center text-center gap-1 transition-colors cursor-pointer ${
              dragActive
                ? 'border-accent bg-accent-muted'
                : 'border-border-strong bg-canvas/50 hover:border-on-surface-muted'
            }`}
          >
            <div className="flex items-center gap-2">
              {attachedFile ? (
                <Paperclip className="w-4 h-4 text-on-surface" />
              ) : (
                <FileUp className="w-4 h-4 text-on-surface-muted" />
              )}
              <span className="text-[13px] font-medium text-on-surface">
                {attachedFile
                  ? `Attached: ${attachedFile}`
                  : 'Attach Screenshot, Video Clip, or Project XML — Max 25 MB'}
              </span>
            </div>
            <span className="text-[12px] text-on-surface-subtle">
              Drag &amp; drop files here, or browse
            </span>
            <input
              type="file"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  setAttachedFile(file.name);
                  toast(`Attached ${file.name}`, 'info');
                }
              }}
            />
          </label>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAnonLog}
                onChange={(e) => setIncludeAnonLog(e.target.checked)}
                className="w-4 h-4 rounded-xs accent-white"
              />
              <span className="text-[12px] text-on-surface-muted">
                Include anonymized diagnostic log
              </span>
            </label>

            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              className="h-9 px-5 rounded bg-accent text-accent-ink hover:opacity-90 text-[13px] font-medium transition-opacity cursor-pointer whitespace-nowrap"
            >
              Submit Bug Report
            </motion.button>
          </div>
        </motion.form>

        <motion.div
          initial={animate ? { opacity: 0, y: 14 } : false}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.26, delay: animate ? 0.06 : 0, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-4 flex flex-col gap-5"
        >
          <section
            aria-label="System Diagnostics"
            className="rounded-lg bg-surface-card border border-border-hairline p-5 lg:p-6 flex flex-col gap-4"
          >
            <h2 className="text-[14px] font-semibold text-on-surface">
              System Diagnostics (Auto-Detected)
            </h2>

            <dl className="grid grid-cols-[106px_1fr] gap-y-2 gap-x-2 font-mono text-[12px]">
              <dt className="text-on-surface-subtle">App Version:</dt>
              <dd className="text-on-surface tabular-nums">{diagnostics.appVersion}</dd>
              <dt className="text-on-surface-subtle">OS:</dt>
              <dd className="text-on-surface">{diagnostics.os}</dd>
              <dt className="text-on-surface-subtle">Graphics API:</dt>
              <dd className="text-on-surface">{diagnostics.graphicsApi}</dd>
              <dt className="text-on-surface-subtle">Mode:</dt>
              <dd className="text-on-surface">{diagnostics.mode}</dd>
              <dt className="text-on-surface-subtle">Engine:</dt>
              <dd className="text-on-surface">{diagnostics.engine}</dd>
            </dl>

            <div className="pt-3 border-t border-border-hairline flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-on-surface-muted">
                  Attach full diagnostic log (.log)
                </span>
                <ToggleSwitch
                  checked={attachFullLog}
                  onChange={setAttachFullLog}
                  label="Attach full diagnostic log"
                  size="sm"
                />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setLogModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-surface-elevated border border-border-hairline hover:border-border-strong text-[12px] font-medium text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
                >
                  <span>Review log file</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>

          <section
            aria-label="Recent Reports"
            className="rounded-lg bg-surface-card border border-border-hairline p-5 lg:p-6 flex flex-col gap-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[14px] font-semibold text-on-surface">
                Recent Reports
              </h2>
              <button
                type="button"
                onClick={() => setAllReportsOpen(true)}
                className="text-[12px] font-medium text-on-surface-muted hover:text-on-surface transition-colors cursor-pointer"
              >
                View All
              </button>
            </div>

            <div className="flex flex-col divide-y divide-border-hairline/70">
              {bugReports.slice(0, 4).map((rep) => (
                <div key={rep.id} className="py-2.5 first:pt-0 last:pb-0 flex flex-col gap-1">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[12px] font-medium text-on-surface leading-snug">
                      {rep.title}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[11px] shrink-0 tabular-nums whitespace-nowrap ${
                        rep.status === 'Fixed'
                          ? 'text-success'
                          : rep.status === 'In Review'
                          ? 'text-warning'
                          : 'text-on-surface-muted'
                      }`}
                    >
                      {rep.ticket} • {rep.status}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-on-surface-subtle tabular-nums">
                    {rep.reportedLabel}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </motion.div>
      </div>

      <ModalShell
        open={logModalOpen}
        title="Diagnostic Log Preview (framern-session.log)"
        onClose={() => setLogModalOpen(false)}
        maxWidth="max-w-[680px]"
        footer={
          <button
            type="button"
            onClick={() => setLogModalOpen(false)}
            className="h-8 px-4 rounded bg-accent text-accent-ink text-[12px] font-medium cursor-pointer"
          >
            Done
          </button>
        }
      >
        <pre className="rounded-lg bg-canvas border border-border-hairline p-4 font-mono text-[11px] text-on-surface-muted leading-relaxed overflow-x-auto framern-scroll select-text">
          {diagnostics.logText}
        </pre>
      </ModalShell>

      <ModalShell
        open={allReportsOpen}
        title={`Submitted Bug Reports (${bugReports.length})`}
        onClose={() => setAllReportsOpen(false)}
        maxWidth="max-w-[580px]"
        footer={
          <button
            type="button"
            onClick={() => setAllReportsOpen(false)}
            className="h-8 px-4 rounded bg-accent text-accent-ink text-[12px] font-medium cursor-pointer"
          >
            Close
          </button>
        }
      >
        <div className="flex flex-col divide-y divide-border-hairline max-h-[340px] overflow-y-auto framern-scroll">
          {bugReports.map((rep) => (
            <div
              key={rep.id}
              className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
            >
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-[13px] font-medium text-on-surface truncate">
                  {rep.title}
                </span>
                <span className="font-mono text-[11px] text-on-surface-subtle">
                  {rep.category} · {rep.severity} · {rep.reportedLabel}
                </span>
              </div>
              <span
                className={`px-2 py-0.5 rounded bg-surface-elevated border border-border-hairline font-mono text-[11px] shrink-0 whitespace-nowrap ${
                  rep.status === 'Fixed'
                    ? 'text-success'
                    : rep.status === 'In Review'
                    ? 'text-warning'
                    : 'text-on-surface-muted'
                }`}
              >
                {rep.ticket} • {rep.status}
              </span>
            </div>
          ))}
        </div>
      </ModalShell>
    </div>
  );
}
