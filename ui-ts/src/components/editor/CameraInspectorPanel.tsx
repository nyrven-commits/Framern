import React from 'react';
import { Link2 } from 'lucide-react';
import type { AnimatableValue, CameraOptions, Layer } from '../../types/project';
import { ToggleSwitch } from '../OverlayKit';
import { StudioColorPicker } from '../ui/StudioOverlays';
import { InspectorParamRow } from './InspectorParamRow';
import {
  DEFAULT_CAM_OPTS,
  PROP_PATHS,
  getPropertyTrack,
} from '../../utils/keyframes';

const VIRTUAL_SENSOR_HEIGHT = 1080;

export const DEFAULT_CAMERA_OPTIONS: CameraOptions = DEFAULT_CAM_OPTS;

export function cameraViewAngleFromZoom(zoomDistance: number): number {
  const safeZoom = Math.max(250, zoomDistance);
  const rad = 2 * Math.atan(VIRTUAL_SENSOR_HEIGHT / (2 * safeZoom));
  return Number(((rad * 180) / Math.PI).toFixed(1));
}

export function cameraZoomFromViewAngle(viewAngleDeg: number): number {
  const safeAngle = Math.max(12, Math.min(115, viewAngleDeg));
  const rad = (safeAngle * Math.PI) / 180;
  return Math.round(VIRTUAL_SENSOR_HEIGHT / (2 * Math.tan(rad / 2)));
}

export function CameraInspectorPanel({
  layer,
  options,
  localTime,
  activePropPath,
  isPropLocked,
  onSelectProp,
  onToggleKeyframe,
  onJumpToLocalTime,
  onSetValue,
  onReset,
}: {
  layer: Layer;
  options: CameraOptions;
  localTime: number;
  activePropPath: string | null;
  isPropLocked: (propPath: string) => boolean;
  onSelectProp: (propPath: string) => void;
  onToggleKeyframe: (propPath: string) => void;
  onJumpToLocalTime: (localTimeSec: number) => void;
  onSetValue: (propPath: string, value: AnimatableValue, editKey?: string) => void;
  onReset: () => void;
}) {
  const locked = layer.locked;

  return (
    <div className="space-y-3">
      {/* Coupled Zoom Distance & View Angle */}
      <div className="rounded-lg bg-surface-card border border-border-hairline p-2.5 space-y-2">
        <div className="flex items-center justify-between text-[10px] font-mono text-on-surface-subtle uppercase">
          <span>Optics &amp; Lens</span>
          <span className="inline-flex items-center gap-1 text-on-surface-muted">
            <Link2 className="w-3 h-3" />
            Coupled
          </span>
        </div>

        <InspectorParamRow
          label="Zoom Distance"
          propPath={PROP_PATHS.camZoom}
          track={getPropertyTrack(layer, PROP_PATHS.camZoom)}
          localTime={localTime}
          active={activePropPath === PROP_PATHS.camZoom}
          locked={locked || isPropLocked(PROP_PATHS.camZoom)}
          valueLabel={`${Math.round(options.zoomDistance)} px`}
          onSelect={() => onSelectProp(PROP_PATHS.camZoom)}
          onToggleKeyframe={() => onToggleKeyframe(PROP_PATHS.camZoom)}
          onJumpToLocalTime={onJumpToLocalTime}
        >
          <input
            type="range"
            min={400}
            max={3200}
            step={10}
            value={Math.round(options.zoomDistance)}
            disabled={locked || isPropLocked(PROP_PATHS.camZoom)}
            onChange={(e) => {
              const zoomDistance = Number(e.target.value);
              const viewAngle = cameraViewAngleFromZoom(zoomDistance);
              onSelectProp(PROP_PATHS.camZoom);
              onSetValue(PROP_PATHS.camZoom, zoomDistance, 'cam-zoom');
              onSetValue(PROP_PATHS.camAngle, viewAngle, 'cam-zoom');
            }}
            className="w-full framern-range"
          />
        </InspectorParamRow>

        <InspectorParamRow
          label="View Angle (FOV)"
          propPath={PROP_PATHS.camAngle}
          track={getPropertyTrack(layer, PROP_PATHS.camAngle)}
          localTime={localTime}
          active={activePropPath === PROP_PATHS.camAngle}
          locked={locked || isPropLocked(PROP_PATHS.camAngle)}
          valueLabel={`${options.viewAngle.toFixed(1)}°`}
          onSelect={() => onSelectProp(PROP_PATHS.camAngle)}
          onToggleKeyframe={() => onToggleKeyframe(PROP_PATHS.camAngle)}
          onJumpToLocalTime={onJumpToLocalTime}
        >
          <input
            type="range"
            min={18}
            max={95}
            step={0.5}
            value={options.viewAngle}
            disabled={locked || isPropLocked(PROP_PATHS.camAngle)}
            onChange={(e) => {
              const viewAngle = Number(e.target.value);
              const zoomDistance = cameraZoomFromViewAngle(viewAngle);
              onSelectProp(PROP_PATHS.camAngle);
              onSetValue(PROP_PATHS.camAngle, viewAngle, 'cam-fov');
              onSetValue(PROP_PATHS.camZoom, zoomDistance, 'cam-fov');
            }}
            className="w-full framern-range"
          />
        </InspectorParamRow>
      </div>

      {/* Focus & Depth of Field */}
      <div className="rounded-lg bg-surface-card border border-border-hairline p-2.5 space-y-2">
        <InspectorParamRow
          label="Depth of Field"
          propPath={PROP_PATHS.camDof}
          track={getPropertyTrack(layer, PROP_PATHS.camDof)}
          localTime={localTime}
          active={activePropPath === PROP_PATHS.camDof}
          locked={locked || isPropLocked(PROP_PATHS.camDof)}
          onSelect={() => onSelectProp(PROP_PATHS.camDof)}
          onToggleKeyframe={() => onToggleKeyframe(PROP_PATHS.camDof)}
          onJumpToLocalTime={onJumpToLocalTime}
        >
          <div className="flex items-center justify-between pt-0.5">
            <span className="text-[10px] text-on-surface-subtle">Aperture plane optical blur</span>
            <ToggleSwitch
              size="sm"
              checked={options.depthOfField}
              label="Depth of Field"
              onChange={(next) => {
                if (locked || isPropLocked(PROP_PATHS.camDof)) return;
                onSelectProp(PROP_PATHS.camDof);
                onSetValue(PROP_PATHS.camDof, next, 'cam-dof');
              }}
            />
          </div>
        </InspectorParamRow>

        <InspectorParamRow
          label="Focus Distance"
          propPath={PROP_PATHS.camFocus}
          track={getPropertyTrack(layer, PROP_PATHS.camFocus)}
          localTime={localTime}
          active={activePropPath === PROP_PATHS.camFocus}
          locked={locked || isPropLocked(PROP_PATHS.camFocus)}
          valueLabel={`${Math.round(options.focusDistance)} px`}
          onSelect={() => onSelectProp(PROP_PATHS.camFocus)}
          onToggleKeyframe={() => onToggleKeyframe(PROP_PATHS.camFocus)}
          onJumpToLocalTime={onJumpToLocalTime}
        >
          <input
            type="range"
            min={200}
            max={3000}
            step={10}
            value={Math.round(options.focusDistance)}
            disabled={locked || isPropLocked(PROP_PATHS.camFocus)}
            onChange={(e) => {
              onSelectProp(PROP_PATHS.camFocus);
              onSetValue(PROP_PATHS.camFocus, Number(e.target.value), 'cam-focus');
            }}
            className="w-full framern-range"
          />
        </InspectorParamRow>

        <div className={options.depthOfField ? '' : 'opacity-45'}>
          <InspectorParamRow
            label="Blur Strength"
            propPath={PROP_PATHS.camBlur}
            track={getPropertyTrack(layer, PROP_PATHS.camBlur)}
            localTime={localTime}
            active={activePropPath === PROP_PATHS.camBlur}
            locked={locked || isPropLocked(PROP_PATHS.camBlur)}
            valueLabel={`${Math.round(options.blurStrength)}%`}
            onSelect={() => onSelectProp(PROP_PATHS.camBlur)}
            onToggleKeyframe={() => onToggleKeyframe(PROP_PATHS.camBlur)}
            onJumpToLocalTime={onJumpToLocalTime}
          >
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(options.blurStrength)}
              disabled={locked || isPropLocked(PROP_PATHS.camBlur) || !options.depthOfField}
              onChange={(e) => {
                onSelectProp(PROP_PATHS.camBlur);
                onSetValue(PROP_PATHS.camBlur, Number(e.target.value), 'cam-blur');
              }}
              className="w-full framern-range"
            />
          </InspectorParamRow>
        </div>
      </div>

      {/* Atmospheric Depth Fog */}
      <div className="rounded-lg bg-surface-card border border-border-hairline p-2.5 space-y-2">
        <div className="text-[10px] font-mono text-on-surface-subtle uppercase">
          Depth Fog
        </div>

        <InspectorParamRow
          label="Fog Near"
          propPath={PROP_PATHS.camFogNear}
          track={getPropertyTrack(layer, PROP_PATHS.camFogNear)}
          localTime={localTime}
          active={activePropPath === PROP_PATHS.camFogNear}
          locked={locked || isPropLocked(PROP_PATHS.camFogNear)}
          valueLabel={`${Math.round(options.fogNear)} px`}
          onSelect={() => onSelectProp(PROP_PATHS.camFogNear)}
          onToggleKeyframe={() => onToggleKeyframe(PROP_PATHS.camFogNear)}
          onJumpToLocalTime={onJumpToLocalTime}
        >
          <input
            type="range"
            min={0}
            max={3000}
            step={25}
            value={Math.round(options.fogNear)}
            disabled={locked || isPropLocked(PROP_PATHS.camFogNear)}
            onChange={(e) => {
              const fogNear = Number(e.target.value);
              onSelectProp(PROP_PATHS.camFogNear);
              onSetValue(PROP_PATHS.camFogNear, fogNear, 'cam-fog-near');
              if (options.fogFar < fogNear + 50) {
                onSetValue(PROP_PATHS.camFogFar, fogNear + 50, 'cam-fog-near');
              }
            }}
            className="w-full framern-range"
          />
        </InspectorParamRow>

        <InspectorParamRow
          label="Fog Far"
          propPath={PROP_PATHS.camFogFar}
          track={getPropertyTrack(layer, PROP_PATHS.camFogFar)}
          localTime={localTime}
          active={activePropPath === PROP_PATHS.camFogFar}
          locked={locked || isPropLocked(PROP_PATHS.camFogFar)}
          valueLabel={`${Math.round(options.fogFar)} px`}
          onSelect={() => onSelectProp(PROP_PATHS.camFogFar)}
          onToggleKeyframe={() => onToggleKeyframe(PROP_PATHS.camFogFar)}
          onJumpToLocalTime={onJumpToLocalTime}
        >
          <input
            type="range"
            min={200}
            max={5000}
            step={25}
            value={Math.round(options.fogFar)}
            disabled={locked || isPropLocked(PROP_PATHS.camFogFar)}
            onChange={(e) => {
              const fogFar = Math.max(options.fogNear + 50, Number(e.target.value));
              onSelectProp(PROP_PATHS.camFogFar);
              onSetValue(PROP_PATHS.camFogFar, fogFar, 'cam-fog-far');
            }}
            className="w-full framern-range"
          />
        </InspectorParamRow>

        <InspectorParamRow
          label="Fog Color"
          propPath={PROP_PATHS.camFogColor}
          track={getPropertyTrack(layer, PROP_PATHS.camFogColor)}
          localTime={localTime}
          active={activePropPath === PROP_PATHS.camFogColor}
          locked={locked || isPropLocked(PROP_PATHS.camFogColor)}
          valueLabel={options.fogColor.toUpperCase()}
          onSelect={() => onSelectProp(PROP_PATHS.camFogColor)}
          onToggleKeyframe={() => onToggleKeyframe(PROP_PATHS.camFogColor)}
          onJumpToLocalTime={onJumpToLocalTime}
        >
          <div className="flex justify-end pt-0.5">
            <StudioColorPicker
              compact
              align="end"
              value={options.fogColor}
              onChange={(fogColor) => {
                if (locked || isPropLocked(PROP_PATHS.camFogColor)) return;
                onSelectProp(PROP_PATHS.camFogColor);
                onSetValue(PROP_PATHS.camFogColor, fogColor, 'cam-fog-color');
              }}
            />
          </div>
        </InspectorParamRow>
      </div>

      <button
        type="button"
        disabled={locked}
        onClick={onReset}
        className="w-full h-7 rounded border border-border-strong text-[11px] text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated disabled:opacity-40 cursor-pointer"
      >
        Reset Camera Options
      </button>
    </div>
  );
}
