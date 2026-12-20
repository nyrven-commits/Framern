// Generates src/engine/effectCatalog.generated.ts from the AbsentMotion reference JSONs in refs/.
// Usage: node scripts/generate-effects-catalog.mjs
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const effectsDir = path.join(root, 'refs', 'shared', 'assets', 'effects');
const outFile = path.join(root, 'src', 'engine', 'effectCatalog.generated.ts');

const CATEGORY_MAP = {
  color: 'Color & Light',
  drawing: 'Drawing & Edge',
  blur: 'Blur',
  distort: 'Distortion / Warp',
  procedural: 'Procedural',
  '3d': '3D',
  move: 'Move / Transform',
  repeat: 'Repeat',
  key: 'Matte / Mask / Key',
  opacity: 'Opacity / Visibility',
  text: 'Text',
  other: 'Other',
};

const index = JSON.parse(fs.readFileSync(path.join(effectsDir, 'index.json'), 'utf8'));

/** AbsentMotion colors are #AARRGGBB; CSS expects #RRGGBBAA. */
function normalizeColor(value, fallback = '#ffffff') {
  if (typeof value !== 'string') return fallback;
  const v = value.trim();
  if (/^#[0-9a-fA-F]{8}$/.test(v)) {
    const a = v.slice(1, 3);
    const rgb = v.slice(3);
    if (a.toLowerCase() === 'ff') return `#${rgb}`;
    return `#${rgb}${a}`;
  }
  if (/^#[0-9a-fA-F]{6}$/.test(v) || /^#[0-9a-fA-F]{3}$/.test(v)) return v;
  return fallback;
}

function normalizePoint(value, fallback = [0, 0]) {
  if (Array.isArray(value) && value.length >= 2 && typeof value[0] === 'number' && typeof value[1] === 'number') {
    return [value[0], value[1]];
  }
  return fallback;
}

function convertParam(p) {
  const out = {
    key: p.id,
    label: p.label || p.id,
    type: 'number',
    defaultValue: 0,
  };
  switch (p.type) {
    case 'float': {
      out.type = 'number';
      out.defaultValue = typeof p.default === 'number' ? p.default : 0;
      if (p.unit) out.unit = p.unit;
      else if (p.percent) out.unit = '%';
      else if (p.pixels) out.unit = 'px';
      break;
    }
    case 'angle': {
      out.type = 'number';
      out.defaultValue = typeof p.default === 'number' ? p.default : 0;
      out.unit = p.unit || '°';
      break;
    }
    case 'choice': {
      out.type = 'enum';
      out.options = Array.isArray(p.options) ? p.options : [];
      const raw = typeof p.default === 'number' ? p.default : 0;
      out.defaultValue = Math.max(0, Math.min(out.options.length - 1, Math.round(raw)));
      break;
    }
    case 'switch': {
      out.type = 'boolean';
      out.defaultValue = Boolean(p.default);
      break;
    }
    case 'color': {
      out.type = 'color';
      out.defaultValue = normalizeColor(p.default, '#ffffff');
      break;
    }
    case 'point': {
      out.type = 'point';
      out.defaultValue = normalizePoint(p.default, [0, 0]);
      break;
    }
    case 'text': {
      out.type = 'text';
      out.defaultValue = typeof p.default === 'string' ? p.default : '';
      break;
    }
    default: {
      out.type = 'number';
      out.defaultValue = typeof p.default === 'number' ? p.default : 0;
    }
  }
  if (typeof p.min === 'number') out.min = p.min;
  if (typeof p.max === 'number') out.max = p.max;
  if (typeof p.step === 'number') out.step = p.step;
  if (p.section) out.section = p.section;
  if (p.hidden) out.hidden = true;
  if (p.when && typeof p.when === 'object') {
    const when = {};
    for (const [k, v] of Object.entries(p.when)) {
      if (Array.isArray(v)) when[k] = v.filter((n) => typeof n === 'number');
    }
    if (Object.keys(when).length > 0) out.when = when;
  }
  // Drop percent/pixels hints now encoded in unit, but keep flags for UI formatting (0..1 shown as %)
  if (p.percent) out.percent = true;
  if (p.pixels) out.pixels = true;
  return out;
}

function convertPreset(effectParams, preset) {
  const paramByKey = new Map(effectParams.map((p) => [p.id, p]));
  const params = {};
  for (const [k, v] of Object.entries(preset.params || {})) {
    const schema = paramByKey.get(k);
    if (!schema) continue;
    if (schema.type === 'color') {
      params[k] = normalizeColor(v, '#ffffff');
    } else if (schema.type === 'point') {
      if (Array.isArray(v) && v.length === 2 && typeof v[0] === 'number' && typeof v[1] === 'number') {
        params[k] = [v[0], v[1]];
      }
    } else if (schema.type === 'switch') {
      if (typeof v === 'boolean' || typeof v === 'number') params[k] = Boolean(v);
    } else if (schema.type === 'choice') {
      if (typeof v === 'number') params[k] = v;
    } else if (schema.type === 'text') {
      if (typeof v === 'string') params[k] = v;
    } else {
      if (typeof v === 'number') params[k] = v;
    }
  }
  return { name: preset.name || 'Preset', params };
}

const effects = [];
for (const slug of index) {
  const raw = JSON.parse(fs.readFileSync(path.join(effectsDir, `${slug}.json`), 'utf8'));
  const category = CATEGORY_MAP[raw.category] || 'Other';
  const params = (raw.params || []).map(convertParam);
  const isBeatReactive =
    slug.startsWith('beat') || (raw.params || []).some((p) => p.id === 'beats' || p.id === 'beat');
  const item = {
    slug,
    id: `com.alightcreative.effects.${slug}`,
    name: raw.name || slug,
    category,
    description: raw.description || '',
    since: raw.since || '',
    native: Boolean(raw.native),
    defaultIntensity: 100,
    isBeatReactive,
    params,
  };
  if (Array.isArray(raw.presets) && raw.presets.length > 0) {
    item.presets = raw.presets.map((p) => convertPreset(raw.params || [], p));
  }
  effects.push(item);
}

// --- Legacy aliases (old absorber IDs -> new slug) ---
const foreign = JSON.parse(fs.readFileSync(path.join(effectsDir, 'foreign.json'), 'utf8'));
const slugSet = new Set(index);
const aliases = {};
for (const [oldId, def] of Object.entries(foreign)) {
  if (def && typeof def.to === 'string' && slugSet.has(def.to)) {
    aliases[oldId] = def.to;
  }
}
// Framern's own earlier (hand-written) effect IDs.
const manual = {
  'com.alightcreative.effects.motionblur2': 'motionblur',
  'com.alightcreative.effects.dirblur': 'directionalblur',
  'com.alightcreative.effects.zoomblur': 'radialblur',
  'com.alightcreative.effects.hue_shift': 'hueshift',
  'com.alightcreative.effects.flipl': 'flip',
  'com.alightcreative.effects.cube3d': 'cube',
  'com.alightcreative.effects.halation': 'deepglow',
  'com.alightcreative.effects.simplex': 'noise',
  'com.alightcreative.effects.fractalnoise': 'fractalridges',
  'com.alightcreative.effects.edgeglow': 'edgeglow',
  'com.alightcreative.effects.deepglow': 'deepglow',
  'com.absentmotion.effects.curl': 'pagecurl',
  'com.absentmotion.effects.typewriter': 'textprogress',
  'com.alightcreative.effects.typewriter': 'textprogress',
  'com.alightcreative.effects.blockdissolve': 'blockdissolve',
  'com.alightcreative.effects.glitch': 'glitch',
  'com.alightcreative.effects.datamosh': 'datamosh',
  'com.alightcreative.effects.turbulentdisplace': 'turbulentdisplace',
  'com.alightcreative.effects.rgbsplit': 'rgbsplit',
  'com.alightcreative.effects.glowscan': 'glowscan',
  'com.alightcreative.effects.electricedges': 'electricedges',
  'com.alightcreative.effects.blocknoise': 'blocknoise',
  'com.alightcreative.effects.scanlines': 'scanlines',
  'com.alightcreative.effects.pixelate': 'pixelate',
  'com.alightcreative.effects.flicker': 'flicker',
  'com.alightcreative.effects.differencematte': 'differencematte',
  'com.alightcreative.effects.fade': 'fade',
  'com.alightcreative.effects.blink': 'blink',
  'com.alightcreative.effects.linearrepeat': 'linearrepeat',
  'com.alightcreative.effects.radialrepeat': 'radialrepeat',
  'com.alightcreative.effects.textspacing': 'textspacing',
  'com.alightcreative.effects.texttransform': 'texttransform',
  'com.alightcreative.effects.countupdown': 'countupdown',
  'com.alightcreative.effects.deepglow': 'deepglow',
  'com.alightcreative.effects.shake': 'autoshake',
};
for (const [k, v] of Object.entries(manual)) aliases[k] = v;
// com.absentmotion.effects.<slug> was Framern's invented prefix; map every known slug.
for (const slug of index) {
  if (!aliases[`com.absentmotion.effects.${slug}`]) {
    aliases[`com.absentmotion.effects.${slug}`] = slug;
  }
}

const header = `/* eslint-disable */
// AUTO-GENERATED by scripts/generate-effects-catalog.mjs — do not edit by hand.
// Source: refs/shared/assets/effects/*.json (AbsentMotion ${effects.length} visible effects).
import type { EffectCategory, EffectParamSchema, EffectPreset } from '../types/project';

export interface GeneratedEffect {
  slug: string;
  id: string;
  name: string;
  category: EffectCategory;
  description: string;
  since: string;
  native: boolean;
  defaultIntensity: number;
  isBeatReactive: boolean;
  params: EffectParamSchema[];
  presets?: EffectPreset[];
}

export const GENERATED_EFFECT_COUNT = ${effects.length};

export const GENERATED_EFFECTS: GeneratedEffect[] = [
`;

const body = effects
  .map((e) => {
    const params = e.params
      .map((p) => `    ${JSON.stringify(p)}`)
      .join(',\n');
    const lines = [
      '  {',
      `    slug: ${JSON.stringify(e.slug)},`,
      `    id: ${JSON.stringify(e.id)},`,
      `    name: ${JSON.stringify(e.name)},`,
      `    category: ${JSON.stringify(e.category)},`,
      `    description: ${JSON.stringify(e.description)},`,
      `    since: ${JSON.stringify(e.since)},`,
      `    native: ${e.native},`,
      `    defaultIntensity: ${e.defaultIntensity},`,
      `    isBeatReactive: ${e.isBeatReactive},`,
      '    params: [',
      params,
      '    ],',
    ];
    if (e.presets) lines.push(`    presets: ${JSON.stringify(e.presets)},`);
    lines.push('  },');
    return lines.join('\n');
  })
  .join('\n');

const footer = `
];

/** Legacy Alight Motion / Framern effect IDs mapped to the current AbsentMotion slug. */
export const GENERATED_LEGACY_ALIASES: Record<string, string> = ${JSON.stringify(aliases, null, 0)};

export const GENERATED_SLUGS: string[] = GENERATED_EFFECTS.map((e) => e.slug);
`;

fs.writeFileSync(outFile, header + body + footer, 'utf8');
const bytes = fs.statSync(outFile).size;
console.log(`Generated ${effects.length} effects, ${aliases ? Object.keys(aliases).length : 0} legacy aliases -> ${path.relative(root, outFile)} (${(bytes / 1024).toFixed(1)} KB)`);
