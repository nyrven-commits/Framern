import type {
  AppNotification,
  BugReport,
  EasingSpec,
  EffectCatalogItem,
  EffectCategory,
  EffectItem,
  ExportConfig,
  ExportPreset,
  FaqItem,
  Layer,
  LayerProperties,
  Project,
  StudioSettings,
  TutorialItem,
} from '../types/project';
import { ABSENT_MOTION_EFFECTS, buildDefaultEffectParams, getCatalogItem } from '../engine/effectsEngine';

export const STUDIO_ASSETS = {
  heroLightStreaks: '/src/assets/images/hero_light_streaks_1797671294641.jpg',
  thumbKineticOpener: '/src/assets/images/thumb_kinetic_opener_1797671295531.jpg',
  thumbChromaticReel: '/src/assets/images/thumb_chromatic_reel_1797671295840.jpg',
  thumbPosterFrame: '/src/assets/images/thumb_poster_frame_1797671295426.jpg',
  thumb3dCamera: '/src/assets/images/thumb_3d_camera_1797671298051.jpg',
  tutBezierArtwork: '/src/assets/images/tut_bezier_artwork_1797671296516.jpg',
  productShot: '/src/assets/images/product_shot_1797682212557.jpg',
} as const;

export const DEFAULT_EASING: EasingSpec = {
  mode: 'bezier',
  p1x: 0.22,
  p1y: 1,
  p2x: 0.36,
  p2y: 1,
  overshoot: false,
  stepsCount: 4,
  stiffness: 220,
  damping: 18,
};

export const DEFAULT_LAYER_PROPS: LayerProperties = {
  x: 0,
  y: 0,
  scale: 100,
  rotation: 0,
  opacity: 100,
  exposure: 0,
  contrast: 100,
  saturation: 100,
  borderWidth: 1,
  borderRadius: 0,
  borderColor: '#FFFFFF',
  blendMode: 'normal',
};

export const EFFECT_CATEGORIES: EffectCategory[] = [
  'Color & Light',
  'Blur',
  'Distortion / Warp',
  'Drawing & Edge',
  'Procedural',
  '3D',
  'Move / Transform',
  'Repeat',
  'Matte / Mask / Key',
  'Opacity / Visibility',
  'Text',
  'Other',
];

/**
 * Full AbsentMotion-compatible real-time effects catalog.
 */
export const EFFECT_CATALOG: EffectCatalogItem[] = ABSENT_MOTION_EFFECTS;

export function createDefaultEffects(): EffectItem[] {
  const makeDefault = (instanceId: string, effectId: string): EffectItem => {
    const cat = getCatalogItem(effectId);
    return {
      instanceId,
      effectId,
      name: cat?.name ?? effectId,
      category: cat?.category ?? 'Other',
      status: cat?.status ?? 'implemented',
      enabled: true,
      intensity: cat?.defaultIntensity ?? 35,
      params: cat ? buildDefaultEffectParams(cat) : undefined,
    };
  };

  return [
    makeDefault('fx-blur', 'com.alightcreative.effects.motionblur2'),
    makeDefault('fx-rgb', 'com.alightcreative.effects.rgbsplit'),
    makeDefault('fx-glow', 'com.alightcreative.effects.deepglow'),
  ];
}

export function createDefaultLayers(durationSec = 10): Layer[] {
  const titleDur = Math.max(2, Math.min(durationSec, 8.8) - 1.2);
  const titleEnd = Number((1.2 + titleDur).toFixed(2));
  return [
    {
      id: 't-title',
      name: 'Title Text — Kinetic',
      kind: 'text',
      textContent: 'FRAMERN',
      anchorX: 50,
      anchorY: 50,
      visible: true,
      locked: false,
      startSec: 1.2,
      endSec: titleEnd,
      keyframes: [
        { id: 'kf-t1', timeSec: 1.8, property: 'x', value: -48, easing: { ...DEFAULT_EASING } },
        { id: 'kf-t2', timeSec: 3.8, property: 'x', value: 0, easing: { ...DEFAULT_EASING, overshoot: true, p1y: 1.32 } },
        { id: 'kf-t3', timeSec: Number(Math.min(titleEnd, 7.4).toFixed(2)), property: 'opacity', value: 25, easing: { ...DEFAULT_EASING } },
      ],
      propertyTracks: {
        'transform.location.x': {
          value: 0,
          keyframes: [
            { id: 'kf-tx1', timeSec: 0.6, value: -48, easing: { ...DEFAULT_EASING } },
            { id: 'kf-tx2', timeSec: Number(Math.min(titleDur, 2.6).toFixed(2)), value: 0, easing: { ...DEFAULT_EASING, overshoot: true, p1x: 0.34, p1y: 1.32, p2x: 0.64, p2y: 1 } },
            { id: 'kf-tx3', timeSec: Number(Math.min(titleDur, 5.4).toFixed(2)), value: 36, easing: { ...DEFAULT_EASING } },
          ],
        },
        'style.opacity': {
          value: 100,
          keyframes: [
            { id: 'kf-to1', timeSec: 0.2, value: 100, easing: { ...DEFAULT_EASING } },
            { id: 'kf-to2', timeSec: Number(Math.min(titleDur, 6.2).toFixed(2)), value: 45, easing: { ...DEFAULT_EASING } },
          ],
        },
        'style.borderColor': {
          value: '#FFFFFF',
          keyframes: [
            { id: 'kf-tc1', timeSec: 0.6, value: '#FFFFFF', easing: { ...DEFAULT_EASING } },
            { id: 'kf-tc2', timeSec: Number(Math.min(titleDur, 4.6).toFixed(2)), value: '#06B6D4', easing: { ...DEFAULT_EASING } },
          ],
        },
        'effects.fx-rgb.intensity': {
          value: 40,
          keyframes: [
            { id: 'kf-tfx1', timeSec: 0.6, value: 12, easing: { ...DEFAULT_EASING } },
            { id: 'kf-tfx2', timeSec: Number(Math.min(titleDur, 3.0).toFixed(2)), value: 78, easing: { ...DEFAULT_EASING } },
          ],
        },
      },
      properties: { ...DEFAULT_LAYER_PROPS },
      effects: createDefaultEffects(),
    },
    {
      id: 't-cam',
      name: 'Camera 1',
      kind: 'camera',
      visible: true,
      locked: false,
      startSec: 0,
      endSec: durationSec,
      keyframes: [
        { id: 'kf-c1', timeSec: 1.8, property: 'scale', value: 100, easing: { ...DEFAULT_EASING } },
        { id: 'kf-c2', timeSec: Math.min(durationSec, 6.2), property: 'scale', value: 112, easing: { ...DEFAULT_EASING } },
      ],
      propertyTracks: {
        'camera.zoomDistance': {
          value: 1200,
          keyframes: [
            { id: 'kf-cz1', timeSec: 1.2, value: 1280, easing: { ...DEFAULT_EASING } },
            { id: 'kf-cz2', timeSec: Number(Math.min(durationSec, 6.2).toFixed(2)), value: 980, easing: { ...DEFAULT_EASING } },
          ],
        },
        'transform.scale': {
          value: 100,
          keyframes: [
            { id: 'kf-c1', timeSec: 1.8, value: 100, easing: { ...DEFAULT_EASING } },
            { id: 'kf-c2', timeSec: Number(Math.min(durationSec, 6.2).toFixed(2)), value: 112, easing: { ...DEFAULT_EASING } },
          ],
        },
      },
      properties: { ...DEFAULT_LAYER_PROPS },
      effects: [],
    },
    {
      id: 't-group',
      name: 'RGB Group & Mask',
      kind: 'group',
      visible: true,
      locked: false,
      startSec: 0,
      endSec: durationSec,
      keyframes: [
        { id: 'kf-g1', timeSec: 1.8, property: 'rotation', value: 0, easing: { ...DEFAULT_EASING } },
        { id: 'kf-g2', timeSec: Math.min(durationSec, 3.8), property: 'rotation', value: 6, easing: { ...DEFAULT_EASING } },
      ],
      propertyTracks: {
        'transform.rotation': {
          value: 0,
          keyframes: [
            { id: 'kf-gr1', timeSec: 1.8, value: 0, easing: { ...DEFAULT_EASING } },
            { id: 'kf-gr2', timeSec: Number(Math.min(durationSec, 3.8).toFixed(2)), value: 6, easing: { ...DEFAULT_EASING } },
          ],
        },
      },
      properties: { ...DEFAULT_LAYER_PROPS },
      effects: [],
    },
    {
      id: 't-video',
      name: 'Main Video Clip',
      kind: 'video',
      visible: true,
      locked: false,
      startSec: 0,
      endSec: durationSec,
      keyframes: [
        { id: 'kf-v1', timeSec: 0, property: 'opacity', value: 100, easing: { ...DEFAULT_EASING } },
        { id: 'kf-v2', timeSec: Number(Math.min(durationSec, 5.0).toFixed(2)), property: 'scale', value: 105, easing: { ...DEFAULT_EASING } },
      ],
      propertyTracks: {
        'style.opacity': {
          value: 100,
          keyframes: [
            { id: 'kf-vo1', timeSec: 0, value: 100, easing: { ...DEFAULT_EASING } },
            { id: 'kf-vo2', timeSec: Number(Math.min(durationSec, 4.5).toFixed(2)), value: 85, easing: { ...DEFAULT_EASING } },
          ],
        },
        'transform.scale': {
          value: 100,
          keyframes: [
            { id: 'kf-vs1', timeSec: 0.4, value: 100, easing: { ...DEFAULT_EASING } },
            { id: 'kf-vs2', timeSec: Number(Math.min(durationSec, 5.0).toFixed(2)), value: 108, easing: { ...DEFAULT_EASING } },
          ],
        },
      },
      properties: { ...DEFAULT_LAYER_PROPS },
      effects: [],
    },
    {
      id: 't-image',
      name: 'Poster Still — Frame',
      kind: 'image',
      imageUrl: STUDIO_ASSETS.thumbPosterFrame,
      visible: true,
      locked: false,
      startSec: 0.4,
      endSec: Number(Math.min(durationSec, 8.2).toFixed(2)),
      keyframes: [],
      propertyTracks: {
        'style.opacity': {
          value: 100,
          keyframes: [
            { id: 'kf-io1', timeSec: 0, value: 0, easing: { ...DEFAULT_EASING } },
            { id: 'kf-io2', timeSec: 0.8, value: 100, easing: { ...DEFAULT_EASING } },
          ],
        },
      },
      properties: { ...DEFAULT_LAYER_PROPS },
      effects: [],
    },
    {
      id: 't-audio',
      name: 'Audio Track — Waveform',
      kind: 'audio',
      visible: true,
      locked: false,
      startSec: 0,
      endSec: durationSec,
      keyframes: [],
      propertyTracks: {},
      properties: { ...DEFAULT_LAYER_PROPS },
      effects: [],
    },
  ];
}

const NOW = Date.now();
const HOUR = 3600 * 1000;

export const INITIAL_PROJECTS: Project[] = [
  {
    id: 'kinetic-opener',
    title: 'Kinetic Opener',
    category: 'motion',
    kind: 'project',
    badge: '1080p • 60 FPS',
    editedLabel: 'Edited 2h ago',
    editedAt: NOW - 2 * HOUR,
    sizeMb: 24.8,
    thumbKind: 'image',
    imageUrl: STUDIO_ASSETS.thumbKineticOpener,
    scene: {
      id: 'sc-kinetic',
      name: 'Main Comp',
      width: 1920,
      height: 1080,
      fps: 60,
      durationSec: 10,
      background: '#050505',
      colorDepth: '8-bit',
      layers: createDefaultLayers(10),
    },
  },
  {
    id: 'chromatic-reel',
    title: 'Chromatic Reel',
    category: 'video',
    kind: 'project',
    badge: '4K • 60 FPS',
    editedLabel: 'Edited 1d ago',
    editedAt: NOW - 24 * HOUR,
    sizeMb: 42.1,
    thumbKind: 'image',
    imageUrl: STUDIO_ASSETS.thumbChromaticReel,
    scene: {
      id: 'sc-chromatic',
      name: 'Reel Cut',
      width: 3840,
      height: 2160,
      fps: 60,
      durationSec: 16,
      background: '#050505',
      colorDepth: '16-bit Linear',
      layers: createDefaultLayers(16),
    },
  },
  {
    id: 'logo-reveal',
    title: 'Logo Reveal',
    category: 'elements',
    kind: 'element',
    badge: '1:1 • 60 FPS',
    editedLabel: 'Edited 3d ago',
    editedAt: NOW - 72 * HOUR,
    sizeMb: 12.4,
    thumbKind: 'logo-reveal',
    scene: {
      id: 'sc-logo',
      name: 'Logo Prefab',
      width: 1080,
      height: 1080,
      fps: 60,
      durationSec: 6,
      background: '#08080A',
      colorDepth: '8-bit',
      layers: createDefaultLayers(6),
    },
  },
  {
    id: 'poster-frame',
    title: 'Poster Frame',
    category: 'photo',
    kind: 'project',
    badge: '3:4 • Frame',
    editedLabel: 'Edited 5d ago',
    editedAt: NOW - 120 * HOUR,
    sizeMb: 8.2,
    thumbKind: 'image',
    imageUrl: STUDIO_ASSETS.thumbPosterFrame,
    scene: {
      id: 'sc-poster',
      name: 'Editorial Still',
      width: 1080,
      height: 1440,
      fps: 30,
      durationSec: 5,
      background: '#050505',
      colorDepth: '16-bit Linear',
      layers: createDefaultLayers(5),
    },
  },
  {
    id: '3d-camera-study',
    title: '3D Camera Study',
    category: 'motion',
    kind: 'project',
    badge: '1080p • 60 FPS',
    editedLabel: 'Edited 6d ago',
    editedAt: NOW - 144 * HOUR,
    sizeMb: 31.5,
    thumbKind: 'image',
    imageUrl: STUDIO_ASSETS.thumb3dCamera,
    scene: {
      id: 'sc-3d',
      name: 'Camera Rig',
      width: 1920,
      height: 1080,
      fps: 60,
      durationSec: 12,
      background: '#050505',
      colorDepth: '16-bit Linear',
      layers: createDefaultLayers(12),
    },
  },
  {
    id: 'glass-ui-intro',
    title: 'Glass UI Intro',
    category: 'templates',
    kind: 'project',
    badge: '16:9 • 60 FPS',
    editedLabel: 'Edited 1wk ago',
    editedAt: NOW - 168 * HOUR,
    sizeMb: 19.2,
    thumbKind: 'glass-ui',
    scene: {
      id: 'sc-glass',
      name: 'UI Sequence',
      width: 1920,
      height: 1080,
      fps: 60,
      durationSec: 10,
      background: '#08080A',
      colorDepth: '8-bit',
      layers: createDefaultLayers(10),
    },
  },
  {
    id: 'photo-retouch-04',
    title: 'Photo Retouch 04',
    category: 'photo',
    kind: 'project',
    badge: 'Photo • Frame',
    editedLabel: 'Edited 1wk ago',
    editedAt: NOW - 192 * HOUR,
    sizeMb: 15.6,
    thumbKind: 'photo-crop',
    scene: {
      id: 'sc-retouch',
      name: 'Grade Stack',
      width: 1600,
      height: 1200,
      fps: 30,
      durationSec: 8,
      background: '#0F0F11',
      colorDepth: '16-bit Linear',
      layers: createDefaultLayers(8),
    },
  },
  {
    id: 'beat-sync-edit',
    title: 'Beat Sync Edit',
    category: 'video',
    kind: 'project',
    badge: 'Audio • Sync',
    editedLabel: 'Edited 2wk ago',
    editedAt: NOW - 336 * HOUR,
    sizeMb: 28.4,
    thumbKind: 'audio-wave',
    scene: {
      id: 'sc-beat',
      name: 'Beat Cut',
      width: 1920,
      height: 1080,
      fps: 60,
      durationSec: 14,
      background: '#050505',
      colorDepth: '8-bit',
      layers: createDefaultLayers(14),
    },
  },
];

export const DEFAULT_EXPORT_CONFIG: ExportConfig = {
  format: 'video',
  resolutionLabel: '1080p (FHD)',
  container: 'MP4',
  codec: 'H.264 / AVC',
  hwEncoder: 'Auto (AMD AMF / NVENC / QSV)',
  profile: 'High 4.2',
  fps: 60,
  rateControl: 'VBR 2-Pass',
  targetBitrate: 20,
  maxBitrate: 28,
  keyframeInterval: 60,
  bitDepth: '10-bit',
  colorSpace: 'Rec.709',
  chromaSubsampling: '4:2:0',
  motionBlur: true,
  fullResolution: true,
  alphaChannel: false,
  audioCodec: 'AAC',
  sampleRate: '48 kHz',
  audioBitrate: '320 kbps',
  channels: 'Stereo',
  normalizeLoudness: true,
  exportAsTemplate: true,
  presetName: 'Custom High Quality',
};

export const BUILTIN_EXPORT_PRESETS: ExportPreset[] = [
  {
    id: 'preset-custom',
    name: 'Custom High Quality',
    config: { container: 'MP4', codec: 'H.264 / AVC', targetBitrate: 20, maxBitrate: 28, fps: 60, rateControl: 'VBR 2-Pass' },
  },
  {
    id: 'preset-yt',
    name: 'YouTube 1080p60',
    config: { container: 'MP4', codec: 'H.264 / AVC', resolutionLabel: '1080p (FHD)', targetBitrate: 16, maxBitrate: 24, fps: 60, rateControl: 'VBR 2-Pass' },
  },
  {
    id: 'preset-master',
    name: 'Master ProRes / Lossless',
    config: { container: 'MOV', codec: 'H.265 / HEVC', resolutionLabel: '4K (2160p UHD)', targetBitrate: 45, maxBitrate: 60, fps: 60, bitDepth: '16-bit Linear', rateControl: 'CRF' },
  },
  {
    id: 'preset-social',
    name: 'Social Vertical 60fps',
    config: { container: 'MP4', codec: 'H.264 / AVC', resolutionLabel: '1080p (FHD)', targetBitrate: 12, maxBitrate: 18, fps: 60, rateControl: 'CBR' },
  },
];

export const INITIAL_TUTORIALS: TutorialItem[] = [
  {
    id: 'tut-timeline',
    title: 'Timeline Shortcuts & Trim/Split',
    category: 'Getting Started',
    duration: '08:15',
    level: 'Beginner',
    progress: 100,
    diagram: 'timeline',
    description: 'Master rapid timeline navigation, frame stepping, beat snapping, and non-destructive trim/split cuts.',
    chapters: [
      { time: '00:00', label: 'Workspace layout & playhead scrubbing' },
      { time: '02:30', label: 'Ripple trimming vs split at playhead' },
      { time: '05:45', label: 'Beat snap markers and audio alignment' },
    ],
  },
  {
    id: 'tut-camera',
    title: '3D Camera, DOF & Fog',
    category: '3D Camera',
    duration: '14:30',
    level: 'Advanced',
    progress: 45,
    diagram: 'camera',
    description: 'Build spatial motion depth with 3D camera frustums, focal distance keyframes, and volumetric fog planes.',
    chapters: [
      { time: '00:00', label: 'Setting up Active Cam & Z-axis planes' },
      { time: '05:10', label: 'Keyframing aperture & depth of field' },
      { time: '10:20', label: 'Layering atmospheric monochrome fog' },
    ],
  },
  {
    id: 'tut-masking',
    title: 'Masking, Exclude & Groups',
    category: 'Keyframes & Graph',
    duration: '09:45',
    level: 'Intermediate',
    progress: 0,
    diagram: 'mask',
    description: 'Use parent-child groups, vector alpha masks, and exclusion blending to construct clean geometric reveals.',
    chapters: [
      { time: '00:00', label: 'Creating shape masks & feathered edges' },
      { time: '04:00', label: 'Exclude mode and nested group transforms' },
      { time: '07:15', label: 'Animating reveal masks with bezier easing' },
    ],
  },
  {
    id: 'tut-chromatic',
    title: 'Chromatic RGB Split Shader',
    category: 'Chromatic FX',
    duration: '11:20',
    level: 'Advanced',
    progress: 0,
    diagram: 'chromatic',
    description: 'Dial in optical dispersion, directional RGB channel offsets, and deep glow stacks without hurting frame pacing.',
    chapters: [
      { time: '00:00', label: 'Effect stack ordering & Performance Mode' },
      { time: '04:40', label: 'Offsetting R/G/B channels on impact frames' },
      { time: '08:15', label: 'Pairing chromatic split with motion blur' },
    ],
  },
  {
    id: 'tut-color',
    title: 'Color Grading & Photo Frame',
    category: 'Photo & Frame',
    duration: '07:50',
    level: 'Beginner',
    progress: 100,
    diagram: 'color',
    description: 'Shape crisp tonal curves, monochrome exposure balance, and matte editorial poster frames.',
    chapters: [
      { time: '00:00', label: 'Working in 16-bit Linear color depth' },
      { time: '03:15', label: 'S-curves, contrast, and film grain' },
      { time: '05:50', label: 'Exporting lossless PNG poster stills' },
    ],
  },
  {
    id: 'tut-export',
    title: 'Exporting MP4 & Image Sequences',
    category: 'Export',
    duration: '06:40',
    level: 'Beginner',
    progress: 0,
    diagram: 'export',
    description: 'Choose the right bitrate, hardware encoder backend, and color space for web delivery or archival masters.',
    chapters: [
      { time: '00:00', label: 'Hardware encoders: NVENC, AMF, and QSV' },
      { time: '02:50', label: 'VBR 2-Pass vs CRF bitrate tuning' },
      { time: '04:55', label: 'Bundling Project Packages & XML files' },
    ],
  },
];

export const FEATURED_TUTORIAL: TutorialItem = {
  id: 'tut-graph-featured',
  title: 'Mastering Graph Editor & Overshoot Curves',
  category: 'Keyframes & Graph',
  duration: '12:40',
  level: 'Intermediate',
  progress: 25,
  diagram: 'mask',
  description:
    'Learn advanced interpolation, cubic bezier handles, overshoot curves, and animation graph optimization in Framern.',
  chapters: [
    { time: '00:00', label: 'Reading velocity vs value curves' },
    { time: '04:15', label: 'Shaping snappy cubic bezier tangents' },
    { time: '08:00', label: 'Controlled overshoot & spring settle' },
    { time: '10:50', label: 'Saving reusable easing presets' },
  ],
};

export const INITIAL_FAQS: FaqItem[] = [
  {
    id: 'faq-1',
    category: 'performance',
    question: 'How does Performance Mode keep editing smooth?',
    answer:
      'Performance Mode disables heavy UI effects like backdrop blurs, ambient lighting, and neon glows while keeping essential transform and opacity animations fully interactive at 60–120 FPS. This frees up GPU bandwidth and VRAM, ensuring dedicated hardware resources are prioritized entirely on rendering the canvas preview without stuttering.',
  },
  {
    id: 'faq-2',
    category: 'xml',
    question: 'Can I import Alight Motion XML projects?',
    answer:
      'Yes. Framern natively parses standard Alight Motion XML packages, mapping keyframes, cubic bezier easing curves, parent-child groups, and supported shader effects directly onto your desktop timeline.',
  },
  {
    id: 'faq-3',
    category: 'general',
    question: 'How do I change the default white accent color?',
    answer:
      'Open Settings from the left sidebar and select Appearance. You can pick one of the preset accent swatches or dial in any custom HEX/RGBA value using the Custom Colour Picker.',
  },
  {
    id: 'faq-4',
    category: 'export',
    question: 'Which hardware encoders are supported on Windows?',
    answer:
      'Framern supports NVIDIA NVENC (H.264 / HEVC / AV1), AMD AMF, and Intel Quick Sync Video alongside lossless PNG/EXR image sequence exports.',
  },
  {
    id: 'faq-5',
    category: 'cloud',
    question: 'Does Framern work completely offline?',
    answer:
      'Yes. All project files, shaders, fonts, and rendering pipelines run locally on your Windows machine. NyrCircle Cloud Sync runs only when you are online and signed in.',
  },
  {
    id: 'faq-6',
    category: 'effects',
    question: 'How are 183 effects organized and cached locally?',
    answer:
      'Effects are grouped across 12 official categories including Blur, Color & Light, Distortion / Warp, Edge, Matte / Mask / Key, Procedural, Repeat, Stylize, Text, Transform, and 3D. Compiled WGSL/GLSL shader caches are stored locally so effects load instantaneously across sessions.',
  },
];

export const INITIAL_BUG_REPORTS: BugReport[] = [
  {
    id: 'bug-104',
    ticket: '#104',
    title: 'UI stutter on timeline keyframe drag',
    category: 'Rendering / Canvas',
    severity: 'High',
    status: 'In Review',
    reportedLabel: 'Reported 2h ago',
  },
  {
    id: 'bug-098',
    ticket: '#098',
    title: 'Export crash with hardware encoder',
    category: 'Export / Codec',
    severity: 'Critical',
    status: 'Fixed',
    reportedLabel: 'Reported 3d ago',
  },
];

export const INITIAL_NOTIFICATIONS: AppNotification[] = [
  { id: 'n-1', tone: 'success', title: 'Export Complete', detail: '42.8 MB • NVENC 18s' },
  { id: 'n-2', tone: 'warning', title: 'High VRAM Usage (88%)', detail: 'Performance Mode recommended.' },
  { id: 'n-3', tone: 'error', title: 'Missing Font Asset', detail: 'Inter-SemiBold.ttf' },
];

export const DEFAULT_SETTINGS: StudioSettings = {
  themeMode: 'bw',
  accentHex: '#FFFFFF',
  accentAlpha: 100,
  smoothMotionOutsideEditor: true,
  defaultPerfModeInEditor: true,
  autoSaveInterval: 'Every 2 minutes',
  previewQuality: 'Half (1/2) — Fast Scrub',
  gpuBackend: 'Direct3D 11 / WebView2',
  ramLimitGb: 16,
  cacheSizeGb: 4.2,
  audioOutputDevice: 'System Default (48 kHz Stereo)',
  audioLatencyMs: '12 ms (Low Latency)',
  cloudAutoSync: true,
};

export const ACCENT_SWATCHES = [
  { label: 'Pure White', hex: '#FFFFFF', lightCheck: false },
  { label: 'Silver', hex: '#D4D4D8', lightCheck: false },
  { label: 'Cyan', hex: '#06B6D4', lightCheck: false },
  { label: 'Electric Blue', hex: '#3B82F6', lightCheck: true },
  { label: 'Violet', hex: '#8B5CF6', lightCheck: true },
  { label: 'Emerald', hex: '#10B981', lightCheck: false },
  { label: 'Amber', hex: '#F59E0B', lightCheck: false },
  { label: 'Coral', hex: '#F43F5E', lightCheck: true },
];

export const KEYBOARD_SHORTCUTS = [
  { action: 'Global Search / Command Palette', keys: 'Ctrl + K' },
  { action: 'Select Tool', keys: 'V' },
  { action: 'Vector Pen Tool', keys: 'P' },
  { action: 'Freehand Brush Tool', keys: 'B' },
  { action: 'Text Tool', keys: 'T' },
  { action: 'Anchor Pivot Tool', keys: 'Y' },
  { action: 'Hand Pan Tool', keys: 'H' },
  { action: 'Play / Pause Timeline', keys: 'Space' },
  { action: 'Undo Last Change', keys: 'Ctrl + Z' },
  { action: 'Redo Change', keys: 'Ctrl + Shift + Z' },
  { action: 'Copy Layer Style & Effects', keys: 'Ctrl + Shift + C' },
  { action: 'Paste Layer Style & Effects', keys: 'Ctrl + Shift + V' },
  { action: 'Split Clip at Playhead', keys: 'Ctrl + B' },
];
