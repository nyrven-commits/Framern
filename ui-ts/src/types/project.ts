export type PageId =
  | 'home'
  | 'tools'
  | 'tutorial'
  | 'new-project'
  | 'projects'
  | 'image-lab'
  | 'settings'
  | 'faq'
  | 'report-bug'
  | 'editor'
  | 'export'
  | 'advance-export'
  | 'ui-kit';

export type ThemeMode = 'bw' | 'dark' | 'light';
export type PerfMode = 'showcase' | 'editing';

export type ProjectCategory = 'video' | 'motion' | 'photo' | 'elements' | 'templates';
export type ThumbKind = 'image' | 'logo-reveal' | 'glass-ui' | 'photo-crop' | 'audio-wave';

export type CurveMode = 'linear' | 'bezier' | 'spring' | 'steps' | 'hold';
export type BlendMode = 'normal' | 'screen' | 'overlay' | 'multiply' | 'difference';
export type InspectorTab =
  | 'transform'
  | 'camera'
  | 'color'
  | 'border'
  | 'blend'
  | 'effects'
  | 'audio'
  | 'shape';
export type ElementAddTab = 'shapes' | 'media' | 'audio' | 'object' | 'template';

export type AnimatableValue = number | string | boolean;
export type PropertyValueType = 'number' | 'color' | 'boolean' | 'enum' | 'text';

export interface ActivePropertyId {
  layerId: string;
  propPath: string;
}

export interface EasingSpec {
  mode: CurveMode;
  p1x: number;
  p1y: number;
  p2x: number;
  p2y: number;
  overshoot: boolean;
  stepsCount: number;
  stiffness: number;
  damping: number;
}

export interface PropertyKeyframe<T = AnimatableValue> {
  id: string;
  /** Time relative to the layer startSec (layer-local time in seconds). */
  timeSec: number;
  value: T;
  /** Easing governing the segment starting at this keyframe toward the next keyframe. */
  easing: EasingSpec;
}

export interface PropertyTrack<T = AnimatableValue> {
  value: T;
  keyframes: PropertyKeyframe<T>[];
}

export interface Keyframe {
  id: string;
  timeSec: number;
  property: 'x' | 'y' | 'scale' | 'rotation' | 'opacity';
  value: number;
  easing: EasingSpec;
}

export type EffectCategory =
  | 'Color & Light'
  | 'Blur'
  | 'Distortion / Warp'
  | 'Drawing & Edge'
  | 'Procedural'
  | '3D'
  | 'Move / Transform'
  | 'Repeat'
  | 'Matte / Mask / Key'
  | 'Opacity / Visibility'
  | 'Text'
  | 'Other';

/** Point parameters are stored as [x, y] tuples. */
export type EffectPoint = [number, number];
export type EffectParamValue = number | string | boolean | EffectPoint;
export type EffectParamType = 'number' | 'color' | 'boolean' | 'enum' | 'text' | 'point';

export interface EffectParamSchema {
  key: string;
  label: string;
  type: EffectParamType;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  defaultValue: EffectParamValue;
  /** For enum params: option labels in index order. */
  options?: string[];
  /** Conditional visibility: param key -> allowed numeric values. */
  when?: Record<string, number[]>;
  section?: string;
  hidden?: boolean;
  /** Value is 0..1 displayed as percent. */
  percent?: boolean;
  /** Value is measured in pixels from layer center. */
  pixels?: boolean;
}

export interface EffectPreset {
  name: string;
  params: Record<string, EffectParamValue>;
}

export interface EffectCatalogItem {
  id: string; // e.g., com.alightcreative.effects.motionblur
  slug?: string;
  name: string;
  category: EffectCategory;
  status: 'implemented' | 'catalog';
  description: string;
  defaultIntensity: number;
  isBeatReactive?: boolean;
  paramSchemas?: EffectParamSchema[];
  presets?: EffectPreset[];
  since?: string;
  native?: boolean;
}

export interface EffectItem {
  instanceId: string;
  effectId: string;
  name: string;
  category: EffectCategory;
  status: 'implemented' | 'catalog';
  enabled: boolean;
  intensity: number;
  params?: Record<string, EffectParamValue>;
}

export type LayerKind = 'camera' | 'text' | 'group' | 'shape' | 'video' | 'image' | 'audio' | 'null';

export interface LayerProperties {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
  exposure: number;
  contrast: number;
  saturation: number;
  borderWidth: number;
  borderRadius: number;
  borderColor: string;
  blendMode: BlendMode;
}

export interface CameraOptions {
  zoomDistance: number;
  viewAngle: number;
  focusDistance: number;
  depthOfField: boolean;
  blurStrength: number;
  fogNear: number;
  fogFar: number;
  fogColor: string;
}

export interface LayerShapePoint {
  x: number;
  y: number;
  /** Optional relative bezier handles for smooth points. */
  inX?: number;
  inY?: number;
  outX?: number;
  outY?: number;
}

export interface LayerShapeData {
  /** Built-in shape id (see src/data/shapes.ts), 'vector' for pen paths, or 'svg' for imported artwork. */
  type: string;
  width: number;
  height: number;
  roundCorners: number;
  params: Record<string, number>;
  points?: LayerShapePoint[];
  closed?: boolean;
  svgMarkup?: string;
  /** Shape paint. */
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

export interface FreehandStroke {
  tool: 'pen' | 'brush' | 'fill' | 'eraser';
  color: string;
  size: number;
  opacity: number;
  points: [number, number][];
}

export interface LayerTextStyle {
  fontFamily: string;
  fontWeight: number;
  fontSize: number;
  color: string;
  align: 'left' | 'center' | 'right' | 'justify';
  width?: number;
  lineHeight?: number;
  letterSpacing?: number;
  strokeWidth?: number;
  strokeColor?: string;
  shadow?: boolean;
  outline?: boolean;
}

export interface AnimationSlot {
  animId: string;
  durationSec: number;
}

export interface LayerAnimationMeta {
  in?: AnimationSlot;
  out?: AnimationSlot;
  loop?: AnimationSlot;
  /** Tracks as they were before the animation system touched each animated property path. */
  baseTracks?: Record<string, PropertyTrack<AnimatableValue> | null>;
}

export interface TransitionSpec {
  id: string;
  name: string;
  durationSec: number;
  role: 'in' | 'out';
  /** Id of the other clip participating in the transition. */
  pairedLayerId: string;
}

export interface AudioEffectItem {
  instanceId: string;
  typeId: string;
  name: string;
  enabled: boolean;
  /** 0..100 % dry/wet mix. */
  mix: number;
  params: Record<string, EffectParamValue>;
}

export interface LayerAiMarker {
  id: string;
  kind:
    | 'remove-bg'
    | 'remove-bg-video'
    | 'enhance'
    | 'enhance-video'
    | 'remove-object'
    | 'reduce-noise';
  label: string;
  /** Restores the original value on the layer's given field. */
  restoreField?: 'imageUrl' | 'audioUrl';
  originalValue?: string;
  detail?: string;
}

export interface Layer {
  id: string;
  name: string;
  kind: LayerKind;
  imageUrl?: string;
  textContent?: string;
  parentId?: string;
  anchorX?: number;
  anchorY?: number;
  visible: boolean;
  muted?: boolean;
  locked: boolean;
  startSec: number;
  endSec: number;
  /** Legacy flat keyframe list kept synced for bridge/XML report compatibility. */
  keyframes: Keyframe[];
  /** Independent per-property tracks keyed by path (e.g. 'transform.location.x', 'style.opacity'). */
  propertyTracks?: Record<string, PropertyTrack<AnimatableValue>>;
  properties: LayerProperties;
  cameraOptions?: CameraOptions;
  effects: EffectItem[];

  // Shape / vector / drawing data
  shape?: LayerShapeData;
  strokes?: FreehandStroke[];
  textStyle?: LayerTextStyle;

  // Audio & voice fields
  volume?: number; // 0..150, default 100
  audioUrl?: string;
  audioName?: string;
  audioDurationSec?: number;
  audioEffects?: AudioEffectItem[];
  audioPreset?: string;
  ttsText?: string;

  // One-tap templates (animations / transitions)
  animationMeta?: LayerAnimationMeta;
  transitionIn?: TransitionSpec;
  transitionOut?: TransitionSpec;

  // AI tool results & restore markers
  aiMarkers?: LayerAiMarker[];
  aiSmooth?: 'low' | 'medium' | 'high';
}

export interface Scene {
  id: string;
  name: string;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  background: string;
  colorDepth: '8-bit' | '16-bit Linear';
  bookmarks?: number[];
  bpm?: number;
  layers: Layer[];
}

export interface Project {
  id: string;
  title: string;
  category: ProjectCategory;
  kind: 'project' | 'element';
  badge: string;
  editedLabel: string;
  editedAt: number;
  sizeMb: number;
  thumbKind: ThumbKind;
  imageUrl?: string;
  scene: Scene;
}

export interface NewProjectPreset {
  kind?: 'project' | 'element';
  name?: string;
  aspect?: '16:9' | '9:16' | '4:5' | '1:1' | '4:3' | 'Custom';
  width?: number;
  height?: number;
  fps?: number;
  background?: string;
  colorDepth?: '8-bit' | '16-bit Linear';
  category?: ProjectCategory;
  thumbKind?: ThumbKind;
}

export interface ExportConfig {
  format: 'video' | 'cloud' | 'package' | 'sequence' | 'gif' | 'xml';
  resolutionLabel:
    | '144p'
    | '240p'
    | '360p'
    | '480p'
    | '540p'
    | '720p (HD)'
    | '1080p (FHD)'
    | '4K (2160p UHD)'
    | 'Full Device Size';
  container: 'MP4' | 'MOV' | 'MKV';
  codec: 'H.264 / AVC' | 'H.265 / HEVC' | 'AV1';
  hwEncoder: string;
  profile: string;
  fps: 24 | 25 | 30 | 48 | 50 | 60 | 120;
  rateControl: 'CBR' | 'VBR 2-Pass' | 'CRF';
  targetBitrate: number; // Mbps
  maxBitrate: number; // Mbps
  keyframeInterval: number;
  bitDepth: '8-bit' | '10-bit' | '16-bit Linear';
  colorSpace: string;
  chromaSubsampling: string;
  motionBlur: boolean;
  fullResolution: boolean;
  alphaChannel: boolean;
  audioCodec: string;
  sampleRate: string;
  audioBitrate: string; // e.g., '320 kbps'
  channels: string;
  normalizeLoudness: boolean;
  exportAsTemplate: boolean;
  presetName: string;
}

export interface ExportPreset {
  id: string;
  name: string;
  config: Partial<ExportConfig>;
}

export interface ExportJobProgress {
  percent: number;
  elapsedSec: number;
  etaSec: number;
  frame: number;
  totalFrames: number;
  stage: 'Preparing' | 'Encoding Video' | 'Mixing Audio' | 'Muxing Container' | 'Complete';
}

export interface XmlImportReport {
  fileName: string;
  projectTitle: string;
  parsedLayers: number;
  parsedKeyframes: number;
  unknownEffects: string[];
  missingFonts: string[];
  unsupportedNodes: string[];
  project: Project;
}

export interface DiagnosticsSnapshot {
  appVersion: string;
  os: string;
  graphicsApi: string;
  mode: string;
  engine: string;
  vramUsedMb: number;
  vramTotalMb: number;
  availableDiskGb: number;
  shaderCount: number;
  logText: string;
}

export interface TutorialItem {
  id: string;
  title: string;
  category:
    | 'Getting Started'
    | 'Keyframes & Graph'
    | '3D Camera'
    | 'Chromatic FX'
    | 'Photo & Frame'
    | 'Export';
  duration: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  progress: number;
  description: string;
  diagram: 'timeline' | 'camera' | 'mask' | 'chromatic' | 'color' | 'export';
  chapters: { time: string; label: string }[];
}

export interface FaqItem {
  id: string;
  category: 'general' | 'performance' | 'effects' | 'xml' | 'export' | 'cloud';
  question: string;
  answer: string;
}

export interface BugReport {
  id: string;
  ticket: string;
  title: string;
  category: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'In Review' | 'Submitted' | 'Fixed';
  reportedLabel: string;
  steps?: string;
  expected?: string;
  actual?: string;
  attachmentName?: string;
}

export interface AppNotification {
  id: string;
  tone: 'success' | 'warning' | 'error';
  title: string;
  detail: string;
}

export interface ToastItem {
  id: string;
  message: string;
  tone?: 'info' | 'success' | 'warning' | 'error';
}

export interface StudioSettings {
  themeMode: ThemeMode;
  accentHex: string;
  accentAlpha: number;
  smoothMotionOutsideEditor: boolean;
  defaultPerfModeInEditor: boolean;
  autoSaveInterval: string;
  previewQuality: string;
  gpuBackend: string;
  ramLimitGb: number;
  cacheSizeGb: number;
  audioOutputDevice: string;
  audioLatencyMs: string;
  cloudAutoSync: boolean;
}
