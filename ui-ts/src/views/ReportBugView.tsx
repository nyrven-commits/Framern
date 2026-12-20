import React, { useState } from 'react';
import { ArrowUpRight, FileUp, Paperclip } from 'lucide-react';
import type { BugReportItem } from '../types';
import { ModalShell, ToggleSwitch } from '../components/OverlayKit';

interface ReportBugViewProps {
  reports: BugReportItem[];
  onSubmitReport: (report: Omit<BugReportItem, 'id' | 'ticket' | 'status' | 'reportedLabel'>) => void;
  onToast: (msg: string) => void;
}

const SEVERITIES: BugReportItem['severity'][] = ['Low', 'Medium', 'High', 'Critical'];

const DIAGNOSTIC_LOG_SAMPLE = `[2026-12-19 01:08:12.041] INFO  framern::core   Booting Framern Studio v1.0.0-alpha (x64)
[2026-12-19 01:08:12.118] INFO  framern::gpu    Adapter: Direct3D 11 / WebView2 (VRAM 8192 MB)
[2026-12-19 01:08:12.204] INFO  framern::fx     Loaded 183 compiled shader nodes from cache
[2026-12-19 01:08:14.882] INFO  framern::mode   Performance Mode active (backdrop blurs disabled)
[2026-12-19 01:09:41.310] WARN  framern::render Frame 84 (00:01:24) exceeded 16.6ms budget (82.4ms)
[2026-12-19 01:09:41.315] WARN  framern::fx     Motion Blur + 3D Camera DOF stack triggered fallback pass
[2026-12-19 01:10:02.104] INFO  framern::sync   NyrCircle cloud manifest synced cleanly`;

export function ReportBugView({
  reports,
  onSubmitReport,
  onToast,
}: ReportBugViewProps) {
  const [title, setTitle] = useState(
    'Timeline playback stutters on 4K multi-layer export with Motion Blur',
  );
  const [category, setCategory] = useState('Rendering / Canvas');
  const [severity, setSeverity] = useState<BugReportItem['severity']>('High');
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
  const [includeAnonLog, setIncludeAnonLog] = useState(true);
  const [attachFullLog, setAttachFullLog] = useState(true);
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [allReportsOpen, setAllReportsOpen] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      onToast('Please enter a bug title before submitting.');
      return;
    }
    onSubmitReport({
      title: cleanTitle,
      category,
      severity,
    });
    setTitle('');
    setAttachedFile(null);
  };

  return (
    <div className="max-w-[1360px] mx-auto flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-col gap-1">
        <h1 className="text-[24px] font-semibold tracking-tight text-on-surface">
          Report a Bug
        </h1>
        <p className="text-[13px] text-on-surface-muted">
          Send crash logs, rendering glitches, or export issues directly to the Nyrven engineering team.
        </p>
      </div>

      {/* 2-Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Main Form Card */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-8 rounded-lg bg-surface-card border border-border-hairline p-5 lg:p-6 flex flex-col gap-4"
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
              className="w-full h-10 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[13px] text-on-surface placeholder:text-on-surface-subtle focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="bug-category"
                className="text-[12px] font-medium text-on-surface-muted"
              >
                Category
              </label>
              <select
                id="bug-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-10 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[12px] text-on-surface focus:outline-none"
              >
                <option>Rendering / Canvas</option>
                <option>Export / Codec</option>
                <option>UI &amp; Animation</option>
                <option>XML Import</option>
                <option>Audio Sync</option>
                <option>Crash</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-medium text-on-surface-muted">
                Severity
              </span>
              <div
                className="grid grid-cols-4 h-10 p-1 rounded bg-surface-elevated border border-border-hairline gap-1"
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
                      className={`rounded-xs text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-accent text-on-accent'
                          : 'text-on-surface-muted hover:text-on-surface'
                      }`}
                    >
                      {sev}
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
              className="w-full p-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong font-mono text-[12px] text-on-surface leading-relaxed focus:outline-none resize-none"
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
                className="w-full h-10 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[12px] text-on-surface focus:outline-none"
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
                className="w-full h-10 px-3 rounded bg-surface-elevated border border-border-hairline focus:border-border-strong text-[12px] text-on-surface focus:outline-none"
              />
            </div>
          </div>

          <label className="rounded-md border border-dashed border-border-strong bg-canvas/50 px-4 py-4 flex flex-col items-center justify-center text-center gap-1 hover:border-on-surface-muted transition-colors cursor-pointer">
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
                  onToast(`Attached ${file.name}`);
                }
              }}
            />
          </label>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer select-none">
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

            <button
              type="submit"
              className="h-9 px-5 rounded bg-accent text-on-accent hover:opacity-90 text-[13px] font-medium transition-opacity cursor-pointer whitespace-nowrap"
            >
              Submit Bug Report
            </button>
          </div>
        </form>

        {/* Right Compact Column */}
        <div className="lg:col-span-4 flex flex-col gap-5">
          {/* System Diagnostics */}
          <section
            aria-label="System Diagnostics"
            className="rounded-lg bg-surface-card border border-border-hairline p-4 flex flex-col gap-4"
          >
            <h2 className="text-[14px] font-semibold text-on-surface">
              System Diagnostics (Auto-Detected)
            </h2>

            <dl className="grid grid-cols-[106px_1fr] gap-y-2 gap-x-2 font-mono text-[12px]">
              <dt className="text-on-surface-subtle">App Version:</dt>
              <dd className="text-on-surface tabular-nums">Framern v1.0.0-alpha</dd>
              <dt className="text-on-surface-subtle">OS:</dt>
              <dd className="text-on-surface">Windows 11 64-bit</dd>
              <dt className="text-on-surface-subtle">Graphics API:</dt>
              <dd className="text-on-surface">Direct3D 11 / WebView2</dd>
              <dt className="text-on-surface-subtle">Mode:</dt>
              <dd className="text-on-surface">Performance Mode Default</dd>
              <dt className="text-on-surface-subtle">Engine:</dt>
              <dd className="text-on-surface">C++20 / Skia + FFmpeg</dd>
            </dl>

            <div className="pt-3 border-t border-border-hairline flex flex-col gap-3">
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

          {/* Recent Reports */}
          <section
            aria-label="Recent Reports"
            className="rounded-lg bg-surface-card border border-border-hairline p-4 flex flex-col gap-3.5"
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
              {reports.slice(0, 4).map((rep) => (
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
        </div>
      </div>

      {/* Log File Viewer Modal */}
      <ModalShell
        open={logModalOpen}
        title="Diagnostic Log Preview (framern-session.log)"
        onClose={() => setLogModalOpen(false)}
        maxWidth="max-w-[680px]"
        footer={
          <button
            type="button"
            onClick={() => setLogModalOpen(false)}
            className="h-8 px-4 rounded bg-accent text-on-accent text-[12px] font-medium cursor-pointer"
          >
            Done
          </button>
        }
      >
        <pre className="rounded-lg bg-canvas border border-border-hairline p-4 font-mono text-[11px] text-on-surface-muted leading-relaxed overflow-x-auto framern-scroll">
          {DIAGNOSTIC_LOG_SAMPLE}
        </pre>
      </ModalShell>

      {/* All Reports Modal */}
      <ModalShell
        open={allReportsOpen}
        title={`Submitted Bug Reports (${reports.length})`}
        onClose={() => setAllReportsOpen(false)}
        maxWidth="max-w-[580px]"
        footer={
          <button
            type="button"
            onClick={() => setAllReportsOpen(false)}
            className="h-8 px-4 rounded bg-accent text-on-accent text-[12px] font-medium cursor-pointer"
          >
            Close
          </button>
        }
      >
        <div className="flex flex-col divide-y divide-border-hairline max-h-[340px] overflow-y-auto framern-scroll">
          {reports.map((rep) => (
            <div key={rep.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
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
