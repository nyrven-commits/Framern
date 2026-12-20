import React from 'react';
import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import type { AnimatableValue, PropertyTrack } from '../../types/project';
import {
  findKeyframeAt,
  getPrevNextKeyframe,
  getPropertyValueType,
  isDiscreteValueType,
} from '../../utils/keyframes';

/**
 * 3-state Keyframe Diamond:
 * - Static (0 KFs): hollow gray (◇)
 * - Animated (KFs elsewhere): hollow --accent + tiny center/count dot (◈)
 * - At Playhead: solid --accent (◆)
 */
export function KeyframeDiamondIcon({
  state,
  className = '',
}: {
  state: 'static' | 'animated' | 'active';
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 16 16"
      className={`w-3.5 h-3.5 shrink-0 ${className}`}
      aria-hidden="true"
    >
      {state === 'static' && (
        <polygon
          points="8,2 14,8 8,14 2,8"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.4"
          className="text-on-surface-subtle"
        />
      )}
      {state === 'animated' && (
        <>
          <polygon
            points="8,2 14,8 8,14 2,8"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="1.5"
          />
          <circle cx="8" cy="8" r="1.8" fill="var(--accent)" />
        </>
      )}
      {state === 'active' && (
        <polygon
          points="8,1.7 14.3,8 8,14.3 1.7,8"
          fill="var(--accent)"
          stroke="var(--accent)"
          strokeWidth="1"
        />
      )}
    </svg>
  );
}

interface InspectorParamRowProps {
  label: string;
  propPath: string;
  track: PropertyTrack<AnimatableValue>;
  localTime: number;
  active: boolean;
  locked: boolean;
  valueLabel?: string;
  onSelect: () => void;
  onToggleKeyframe: () => void;
  onJumpToLocalTime: (localTimeSec: number) => void;
  children?: React.ReactNode;
}

export function InspectorParamRow({
  label,
  propPath,
  track,
  localTime,
  active,
  locked,
  valueLabel,
  onSelect,
  onToggleKeyframe,
  onJumpToLocalTime,
  children,
}: InspectorParamRowProps) {
  const kfCount = track.keyframes.length;
  const hitKf = findKeyframeAt(track, localTime);
  const { prev, next } = getPrevNextKeyframe(track, localTime);
  const isDiscrete = isDiscreteValueType(getPropertyValueType(propPath));

  const diamondState: 'static' | 'animated' | 'active' =
    kfCount === 0 ? 'static' : hitKf ? 'active' : 'animated';

  return (
    <div
      onClick={onSelect}
      role="group"
      aria-label={label}
      className={`rounded-md px-2 py-1.5 -mx-1 border transition-colors cursor-pointer space-y-1.5 ${
        active
          ? 'bg-accent/10 border-accent-border'
          : 'border-transparent hover:bg-surface-elevated/45'
      } ${locked ? 'opacity-65' : ''}`}
    >
      <div className="flex items-center justify-between gap-1.5 text-[11px]">
        <div className="flex items-center gap-1.5 min-w-0">
          {/* 3-State Clickable Keyframe Diamond */}
          <button
            type="button"
            disabled={locked}
            onClick={(e) => {
              e.stopPropagation();
              onSelect();
              onToggleKeyframe();
            }}
            title={
              diamondState === 'active'
                ? `Remove keyframe on ${label}`
                : diamondState === 'animated'
                ? `Add keyframe on ${label} (${kfCount} total)`
                : `Add first keyframe on ${label}`
            }
            className="w-4 h-4 rounded flex items-center justify-center hover:bg-surface-elevated disabled:cursor-not-allowed cursor-pointer relative shrink-0"
          >
            <KeyframeDiamondIcon state={diamondState} />
            {diamondState === 'animated' && kfCount > 1 && (
              <span
                className="w-1 h-1 rounded-full bg-accent absolute -top-0.5 -right-0.5"
                aria-hidden="true"
              />
            )}
          </button>

          <span
            className={`truncate ${
              active ? 'text-on-surface font-semibold' : 'text-on-surface-muted'
            }`}
          >
            {label}
          </span>

          {locked && (
            <Lock className="w-2.5 h-2.5 text-warning shrink-0" />
          )}

          {kfCount > 0 && isDiscrete && (
            <span className="text-[8px] font-mono uppercase px-1 py-0.2 rounded border border-border-strong text-on-surface-subtle shrink-0">
              hold
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {kfCount > 0 && (
            <div className="flex items-center gap-0.5 mr-0.5">
              <button
                type="button"
                disabled={!prev}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect();
                  if (prev) onJumpToLocalTime(prev.timeSec);
                }}
                title="Previous keyframe on this track"
                className="w-4 h-4 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface hover:bg-surface-elevated disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={!next}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect();
                  if (next) onJumpToLocalTime(next.timeSec);
                }}
                title="Next keyframe on this track"
                className="w-4 h-4 rounded flex items-center justify-center text-on-surface-subtle hover:text-on-surface hover:bg-surface-elevated disabled:opacity-25 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-3 h-3" />
              </button>
            </div>
          )}

          {valueLabel !== undefined && (
            <span className="font-mono text-on-surface tabular-nums text-[11px]">
              {valueLabel}
            </span>
          )}
        </div>
      </div>

      {children}
    </div>
  );
}
