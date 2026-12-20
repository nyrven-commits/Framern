import React from 'react';
import type { Project } from '../types/project';
import { ShimmerImage } from './ui/Shimmer';

export function NyrvenLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/nyrven-logo_57268077.png"
      alt="Nyrven logo"
      draggable={false}
      className={`${className} object-contain nyrven-logo-mark select-none`}
    />
  );
}

export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`flex items-center ${compact ? 'gap-2' : 'gap-3'}`}>
      <NyrvenLogo
        className={
          compact
            ? 'w-6 h-6 text-on-surface shrink-0'
            : 'w-8 h-8 text-on-surface shrink-0'
        }
      />
      <div className="flex flex-col leading-none">
        <span
          className={`font-semibold text-on-surface tracking-tight whitespace-nowrap ${
            compact ? 'text-[13px]' : 'text-[15px]'
          }`}
        >
          FRAMERN
        </span>
        <span className="text-[10px] font-medium text-on-surface-subtle tracking-[0.18em] mt-1 whitespace-nowrap">
          BY NYRVEN
        </span>
      </div>
    </div>
  );
}

export function ProjectThumbnail({
  project,
  className = 'w-full h-full',
}: {
  project: Project;
  className?: string;
}) {
  if (project.thumbKind === 'image' && project.imageUrl) {
    return (
      <div className={`relative bg-canvas overflow-hidden ${className}`}>
        <ShimmerImage
          src={project.imageUrl}
          alt={project.title}
          referrerPolicy="no-referrer"
          wrapperClassName="w-full h-full relative overflow-hidden"
          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  if (project.thumbKind === 'logo-reveal') {
    return (
      <div
        className={`relative bg-sidebar overflow-hidden flex items-center justify-center ${className}`}
      >
        <svg
          className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
          viewBox="0 0 320 200"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M0 100H320M160 0V200M0 40H320M0 160H320M80 0V200M240 0V200"
            stroke="var(--border-strong)"
            strokeWidth="0.75"
          />
          <path
            d="M40 200L280 0M280 200L40 0"
            stroke="var(--border-hairline)"
            strokeWidth="0.75"
          />
          <circle
            cx="160"
            cy="100"
            r="46"
            stroke="var(--border-strong)"
            strokeWidth="0.75"
            strokeDasharray="3 3"
          />
        </svg>
        <NyrvenLogo className="relative z-10 w-14 h-14 text-on-surface transition-transform duration-300 group-hover:scale-105" />
      </div>
    );
  }

  if (project.thumbKind === 'glass-ui') {
    return (
      <div
        className={`relative bg-canvas overflow-hidden flex items-center justify-center ${className}`}
      >
        <div
          className="absolute inset-0 opacity-60 perf-decorative"
          style={{
            background:
              'radial-gradient(circle at 75% 28%, rgba(255,255,255,0.14), transparent 52%), radial-gradient(circle at 22% 78%, rgba(255,255,255,0.08), transparent 45%)',
          }}
        />
        <div className="relative w-[68%] h-[60%] rounded-lg border border-border-strong bg-surface-elevated/80 p-3 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <div className="h-1.5 w-12 rounded-full bg-on-surface/70" />
            <div className="flex gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-on-surface-subtle" />
              <span className="w-1.5 h-1.5 rounded-full bg-on-surface-muted" />
            </div>
          </div>
          <div className="space-y-1.5">
            <div className="h-1.5 w-full rounded-full bg-border-strong" />
            <div className="h-1.5 w-3/4 rounded-full bg-border-hairline" />
          </div>
          <div className="w-14 h-4 rounded-xs bg-on-surface/90" />
        </div>
        <div className="absolute right-6 bottom-5 w-16 h-12 rounded border border-on-surface/40 bg-surface-card/70 rotate-6" />
      </div>
    );
  }

  if (project.thumbKind === 'photo-crop') {
    return (
      <div
        className={`relative bg-surface-card overflow-hidden flex items-center justify-center ${className}`}
      >
        <svg viewBox="0 0 320 200" className="w-full h-full" aria-hidden="true">
          <rect width="320" height="200" fill="var(--canvas)" />
          <path d="M0 155 L85 95 L150 132 L220 70 L320 140 L320 200 L0 200 Z" fill="var(--surface-elevated)" />
          <path d="M0 175 L105 120 L185 155 L265 100 L320 145 L320 200 L0 200 Z" fill="var(--border-hairline)" />
          <circle cx="242" cy="54" r="14" fill="var(--on-surface)" fillOpacity="0.82" />
          <rect x="64" y="34" width="192" height="132" fill="none" stroke="var(--on-surface)" strokeWidth="1" strokeDasharray="4 3" opacity="0.65" />
          <path d="M64 48V34H78M242 34H256V48M256 152V166H242M78 166H64V152" stroke="var(--on-surface)" strokeWidth="2" fill="none" />
          <line x1="128" y1="34" x2="128" y2="166" stroke="var(--on-surface)" strokeWidth="0.5" opacity="0.3" />
          <line x1="192" y1="34" x2="192" y2="166" stroke="var(--on-surface)" strokeWidth="0.5" opacity="0.3" />
          <line x1="64" y1="78" x2="256" y2="78" stroke="var(--on-surface)" strokeWidth="0.5" opacity="0.3" />
          <line x1="64" y1="122" x2="256" y2="122" stroke="var(--on-surface)" strokeWidth="0.5" opacity="0.3" />
        </svg>
      </div>
    );
  }

  return (
    <div
      className={`relative bg-canvas overflow-hidden flex items-center justify-center px-5 ${className}`}
    >
      <div className="absolute inset-x-0 top-1/2 border-t border-border-hairline" />
      <div className="flex items-center gap-[3px] w-full h-24 justify-center relative z-10">
        {[
          18, 34, 52, 26, 72, 92, 48, 66, 88, 38, 22, 60, 96, 82, 44, 28, 70,
          90, 56, 36, 62, 84, 42, 24, 54, 78, 40, 20, 48, 30, 16,
        ].map((h, idx) => (
          <span
            key={idx}
            className="w-[4px] rounded-full bg-on-surface"
            style={{
              height: `${h}%`,
              opacity: idx % 5 === 0 ? 0.95 : 0.45 + h / 200,
            }}
          />
        ))}
      </div>
    </div>
  );
}

export function TutorialDiagram({
  kind,
}: {
  kind: 'timeline' | 'camera' | 'mask' | 'chromatic' | 'color' | 'export';
}) {
  if (kind === 'timeline') {
    return (
      <svg viewBox="0 0 260 72" className="w-full h-full" aria-hidden="true">
        <line x1="12" y1="14" x2="248" y2="14" stroke="var(--border-strong)" strokeWidth="1" />
        <line x1="130" y1="8" x2="130" y2="64" stroke="var(--on-surface)" strokeWidth="1" strokeDasharray="3 2" />
        <rect x="24" y="24" width="96" height="14" rx="3" fill="var(--surface-elevated)" stroke="var(--on-surface-subtle)" strokeWidth="1" />
        <rect x="136" y="24" width="96" height="14" rx="3" fill="var(--surface-elevated)" stroke="var(--on-surface)" strokeWidth="1.2" />
        <rect x="54" y="44" width="142" height="14" rx="3" fill="var(--surface-card)" stroke="var(--border-strong)" strokeWidth="1" />
      </svg>
    );
  }
  if (kind === 'camera') {
    return (
      <svg viewBox="0 0 260 72" className="w-full h-full" aria-hidden="true">
        <rect x="26" y="26" width="28" height="20" rx="3" fill="none" stroke="var(--on-surface-muted)" strokeWidth="1.2" />
        <polygon points="54,32 104,14 104,58 54,40" fill="none" stroke="var(--on-surface-subtle)" strokeWidth="1" strokeDasharray="3 2" />
        <rect x="104" y="14" width="38" height="44" fill="var(--surface-elevated)" stroke="var(--on-surface)" strokeWidth="1.2" />
        <line x1="176" y1="36" x2="216" y2="36" stroke="var(--on-surface-subtle)" strokeWidth="1" />
        <line x1="196" y1="16" x2="196" y2="56" stroke="var(--on-surface-subtle)" strokeWidth="1" />
        <line x1="180" y1="50" x2="212" y2="22" stroke="var(--on-surface)" strokeWidth="1.2" />
      </svg>
    );
  }
  if (kind === 'mask') {
    return (
      <svg viewBox="0 0 260 72" className="w-full h-full" aria-hidden="true">
        <circle cx="46" cy="30" r="16" fill="none" stroke="var(--on-surface)" strokeWidth="1.2" />
        <rect x="46" y="30" width="28" height="24" fill="var(--surface-elevated)" stroke="var(--on-surface-subtle)" strokeWidth="1.2" />
        <polygon points="128,16 110,50 146,50" fill="none" stroke="var(--on-surface)" strokeWidth="1.2" />
        <circle cx="144" cy="40" r="14" fill="none" stroke="var(--on-surface-subtle)" strokeWidth="1" strokeDasharray="3 2" />
        <rect x="192" y="18" width="26" height="26" fill="var(--surface-elevated)" stroke="var(--on-surface)" strokeWidth="1.2" />
        <rect x="206" y="28" width="26" height="26" fill="none" stroke="var(--on-surface-subtle)" strokeWidth="1" strokeDasharray="3 2" />
      </svg>
    );
  }
  if (kind === 'chromatic') {
    return (
      <svg viewBox="0 0 260 72" className="w-full h-full" aria-hidden="true">
        <rect x="28" y="16" width="38" height="40" fill="var(--surface-elevated)" stroke="var(--on-surface-subtle)" strokeWidth="1" />
        <rect x="34" y="16" width="38" height="40" fill="none" stroke="var(--on-surface)" strokeWidth="1.2" />
        <polygon points="128,14 104,56 152,56" fill="none" stroke="var(--on-surface)" strokeWidth="1.2" />
        <line x1="88" y1="42" x2="116" y2="34" stroke="var(--on-surface-muted)" strokeWidth="1.2" />
        <line x1="140" y1="34" x2="174" y2="24" stroke="var(--on-surface)" strokeWidth="1" />
        <line x1="140" y1="36" x2="174" y2="36" stroke="var(--on-surface-muted)" strokeWidth="1" />
        <line x1="140" y1="38" x2="174" y2="48" stroke="var(--on-surface-subtle)" strokeWidth="1" />
        <path d="M 190 44 Q 204 20 218 44 T 246 44" fill="none" stroke="var(--on-surface)" strokeWidth="1.2" />
      </svg>
    );
  }
  if (kind === 'color') {
    return (
      <svg viewBox="0 0 260 72" className="w-full h-full" aria-hidden="true">
        <rect x="22" y="14" width="54" height="44" rx="3" fill="var(--surface-elevated)" stroke="var(--on-surface)" strokeWidth="1.2" />
        <polyline points="26,50 40,34 52,44 62,30 72,50" fill="none" stroke="var(--on-surface-subtle)" strokeWidth="1.2" />
        <rect x="98" y="14" width="44" height="44" fill="none" stroke="var(--border-strong)" strokeWidth="1" />
        <path d="M 98 58 C 112 58, 128 14, 142 14" fill="none" stroke="var(--on-surface)" strokeWidth="1.4" />
        <circle cx="114" cy="44" r="2.5" fill="var(--on-surface)" />
        <circle cx="128" cy="24" r="2.5" fill="var(--on-surface)" />
        <polygon points="170,56 184,38 198,44 214,22 234,56" fill="var(--surface-elevated)" stroke="var(--on-surface-subtle)" strokeWidth="1" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 260 72" className="w-full h-full" aria-hidden="true">
      <rect x="22" y="20" width="46" height="32" rx="3" fill="var(--surface-elevated)" stroke="var(--on-surface-subtle)" strokeWidth="1" />
      <polygon points="41,29 53,36 41,43" fill="var(--on-surface)" />
      <line x1="74" y1="36" x2="92" y2="36" stroke="var(--on-surface-subtle)" strokeWidth="1.2" />
      <rect x="98" y="18" width="38" height="36" rx="3" fill="var(--surface-elevated)" stroke="var(--on-surface)" strokeWidth="1.2" />
      <line x1="142" y1="36" x2="160" y2="36" stroke="var(--on-surface-subtle)" strokeWidth="1.2" />
      <rect x="166" y="22" width="34" height="28" rx="3" fill="var(--surface-card)" stroke="var(--on-surface-subtle)" strokeWidth="1" />
      <rect x="172" y="18" width="34" height="28" rx="3" fill="var(--surface-elevated)" stroke="var(--on-surface)" strokeWidth="1.2" />
      <rect x="216" y="14" width="26" height="44" rx="2" fill="var(--surface-card)" stroke="var(--border-strong)" strokeWidth="1" />
    </svg>
  );
}
