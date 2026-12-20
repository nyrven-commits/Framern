export type ScreenId =
  | 'home'
  | 'tutorial'
  | 'new-project'
  | 'projects'
  | 'editor'
  | 'export'
  | 'advance-export'
  | 'settings'
  | 'faq'
  | 'report-bug'
  | 'ui-kit';

export type ThemeMode = 'bw' | 'dark' | 'light';

export type ProjectCategory = 'video' | 'motion' | 'photo' | 'elements' | 'templates';

export type ThumbKind =
  | 'image'
  | 'logo-reveal'
  | 'glass-ui'
  | 'photo-crop'
  | 'audio-wave';

export interface ProjectItem {
  id: string;
  title: string;
  category: ProjectCategory;
  badge: string;
  editedLabel: string;
  editedOrder: number;
  sizeMb: number;
  width: number;
  height: number;
  fps: number;
  background: string;
  colorDepth: '8-bit' | '16-bit Linear';
  thumbKind: ThumbKind;
  imageUrl?: string;
}

export interface LayerEffect {
  id: string;
  name: string;
  category: 'Blur' | 'Color' | 'Stylize' | 'Distortion';
  enabled: boolean;
  intensity: number;
}

export interface TimelineTrack {
  id: string;
  name: string;
  kind: 'camera' | 'text' | 'group' | 'video' | 'audio';
  visible: boolean;
  locked: boolean;
  keyframes: number[]; // percentages 0-100 along timeline
  trimStart: number; // %
  trimEnd: number; // %
  splitAt?: number[]; // %
}

export type InspectorTab = 'transform' | 'color' | 'border' | 'blend' | 'effects';
export type CurveMode = 'bezier' | 'spring' | 'steps';
export type BlendMode = 'normal' | 'screen' | 'overlay' | 'multiply' | 'difference';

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

export interface ExportConfig {
  format: 'video' | 'cloud' | 'package' | 'sequence' | 'gif' | 'xml';
  resolutionLabel: '1080p (FHD)' | '4K (2160p UHD)' | '720p (HD)';
  container: 'MP4' | 'MOV' | 'MKV';
  codec: 'H.264 / AVC' | 'H.265 / HEVC' | 'AV1';
  hwEncoder: string;
  profile: string;
  fps: 24 | 30 | 60 | 120;
  rateControl: 'CBR' | 'VBR 2-Pass' | 'CRF';
  targetBitrate: number;
  maxBitrate: number;
  keyframeInterval: number;
  bitDepth: '8-bit' | '10-bit' | '16-bit Linear';
  colorSpace: string;
  chromaSubsampling: string;
  motionBlur: boolean;
  fullResolution: boolean;
  alphaChannel: boolean;
  audioCodec: string;
  sampleRate: string;
  audioBitrate: string;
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

export interface BugReportItem {
  id: string;
  ticket: string;
  title: string;
  category: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'In Review' | 'Submitted' | 'Fixed';
  reportedLabel: string;
}

export interface AppNotification {
  id: string;
  tone: 'success' | 'warning' | 'error';
  title: string;
  detail: string;
}

export interface StudioSettings {
  themeMode: ThemeMode;
  accentHex: string;
  accentAlpha: number;
  smoothMotion: boolean;
  defaultPerfMode: boolean;
  autoSaveInterval: string;
  previewQuality: string;
  gpuBackend: string;
  ramLimitGb: number;
  cacheSizeGb: number;
  audioOutputDevice: string;
  audioLatencyMs: string;
  cloudAutoSync: boolean;
}
