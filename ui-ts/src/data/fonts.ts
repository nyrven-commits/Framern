export type FontCategory = 'Serif' | 'Sans Serif' | 'Display' | 'Handwriting' | 'Monospace';
export type FontSource = 'app' | 'google' | 'imported' | 'device';

export interface FontDef {
  family: string;
  category: FontCategory;
  source: FontSource;
  scripts: string[];
  /** Lower rank = more popular. */
  popularity: number;
  weights: number[];
  /** CSS fallback stack. */
  fallback: string;
}

export const FONT_CATEGORIES: FontCategory[] = ['Serif', 'Sans Serif', 'Display', 'Handwriting', 'Monospace'];

/** The 16 language scripts used by the font browser filter. */
export const FONT_SCRIPTS = [
  'Latin',
  'Cyrillic',
  'Greek',
  'Arabic',
  'Hebrew',
  'Devanagari',
  'Bengali',
  'Thai',
  'Korean',
  'Japanese',
  'Chinese (Simplified)',
  'Chinese (Traditional)',
  'Vietnamese',
  'Tamil',
  'Telugu',
  'Georgian',
] as const;

const FALLBACK: Record<FontCategory, string> = {
  Serif: 'Georgia, "Times New Roman", serif',
  'Sans Serif': '"Segoe UI", Arial, Helvetica, sans-serif',
  Display: 'Impact, "Arial Black", sans-serif',
  Handwriting: '"Segoe Script", "Comic Sans MS", cursive',
  Monospace: '"Cascadia Mono", Consolas, "Courier New", monospace',
};

const ALL_SCRIPTS = [...FONT_SCRIPTS];

interface Seed {
  name: string;
  cat: FontCategory;
  scripts?: string[];
  weights?: number[];
}

// 50 fonts that ship with the app / device (available offline).
const APP_SEEDS: Seed[] = [
  { name: 'Roboto', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [100, 300, 400, 500, 700, 900] },
  { name: 'Roboto Condensed', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [300, 400, 700] },
  { name: 'Roboto Slab', cat: 'Serif', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [300, 400, 700] },
  { name: 'Roboto Mono', cat: 'Monospace', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [300, 400, 500, 700] },
  { name: 'Open Sans', cat: 'Sans Serif', scripts: ALL_SCRIPTS },
  { name: 'Lato', cat: 'Sans Serif', scripts: ['Latin', 'Greek', 'Vietnamese'], weights: [300, 400, 700, 900] },
  { name: 'Montserrat', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [300, 400, 500, 700, 900] },
  { name: 'Poppins', cat: 'Sans Serif', scripts: ['Latin', 'Devanagari'], weights: [300, 400, 500, 700, 900] },
  { name: 'Inter', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [300, 400, 500, 700, 900] },
  { name: 'Oswald', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [300, 400, 500, 700] },
  { name: 'Raleway', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [300, 400, 500, 700, 900] },
  { name: 'Ubuntu', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Greek', 'Arabic'], weights: [300, 400, 500, 700] },
  { name: 'Merriweather', cat: 'Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [300, 400, 700, 900] },
  { name: 'Playfair Display', cat: 'Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [400, 500, 700, 900] },
  { name: 'Bebas Neue', cat: 'Display', scripts: ['Latin', 'Vietnamese'], weights: [400] },
  { name: 'Anton', cat: 'Display', scripts: ['Latin', 'Vietnamese'], weights: [400] },
  { name: 'Pacifico', cat: 'Handwriting', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [400] },
  { name: 'Lobster', cat: 'Handwriting', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [400] },
  { name: 'Dancing Script', cat: 'Handwriting', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [400, 500, 700] },
  { name: 'Great Vibes', cat: 'Handwriting', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [400] },
  { name: 'Caveat', cat: 'Handwriting', scripts: ['Latin', 'Cyrillic'], weights: [400, 500, 700] },
  { name: 'Permanent Marker', cat: 'Handwriting', scripts: ['Latin'], weights: [400] },
  { name: 'Courgette', cat: 'Handwriting', scripts: ['Latin'], weights: [400] },
  { name: 'Sacramento', cat: 'Handwriting', scripts: ['Latin'], weights: [400] },
  { name: 'Monoton', cat: 'Display', scripts: ['Latin'], weights: [400] },
  { name: 'Bungee', cat: 'Display', scripts: ['Latin', 'Vietnamese'], weights: [400] },
  { name: 'Righteous', cat: 'Display', scripts: ['Latin'], weights: [400] },
  { name: 'Audiowide', cat: 'Display', scripts: ['Latin'], weights: [400] },
  { name: 'Orbitron', cat: 'Display', scripts: ['Latin'], weights: [400, 500, 700, 900] },
  { name: 'Press Start 2P', cat: 'Display', scripts: ['Latin', 'Cyrillic', 'Greek', 'Japanese'], weights: [400] },
  { name: 'Share Tech Mono', cat: 'Monospace', scripts: ['Latin'], weights: [400] },
  { name: 'Fira Code', cat: 'Monospace', scripts: ['Latin', 'Cyrillic', 'Greek'], weights: [300, 400, 500, 700] },
  { name: 'Source Code Pro', cat: 'Monospace', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [300, 400, 500, 700] },
  { name: 'JetBrains Mono', cat: 'Monospace', scripts: ['Latin', 'Cyrillic', 'Greek'], weights: [300, 400, 500, 700, 800] },
  { name: 'Inconsolata', cat: 'Monospace', scripts: ['Latin', 'Vietnamese'], weights: [300, 400, 700] },
  { name: 'Space Mono', cat: 'Monospace', scripts: ['Latin', 'Vietnamese'], weights: [400, 700] },
  { name: 'Courier Prime', cat: 'Monospace', scripts: ['Latin'], weights: [400, 700] },
  { name: 'Crimson Text', cat: 'Serif', scripts: ['Latin', 'Vietnamese'], weights: [400, 600, 700] },
  { name: 'Libre Baskerville', cat: 'Serif', scripts: ['Latin', 'Vietnamese'], weights: [400, 700] },
  { name: 'EB Garamond', cat: 'Serif', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [400, 500, 600, 700, 800] },
  { name: 'Lora', cat: 'Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [400, 500, 600, 700] },
  { name: 'PT Serif', cat: 'Serif', scripts: ['Latin', 'Cyrillic'], weights: [400, 700] },
  { name: 'PT Sans', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic'], weights: [400, 700] },
  { name: 'Noto Serif', cat: 'Serif', scripts: ALL_SCRIPTS, weights: [400, 700] },
  { name: 'Noto Sans', cat: 'Sans Serif', scripts: ALL_SCRIPTS, weights: [400, 700] },
  { name: 'Barlow', cat: 'Sans Serif', scripts: ['Latin', 'Vietnamese'], weights: [300, 400, 500, 600, 700] },
  { name: 'Work Sans', cat: 'Sans Serif', scripts: ['Latin', 'Vietnamese'], weights: [300, 400, 500, 600, 700] },
  { name: 'Nunito', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [300, 400, 600, 700, 900] },
  { name: 'Quicksand', cat: 'Sans Serif', scripts: ['Latin', 'Vietnamese'], weights: [300, 400, 500, 700] },
  { name: 'Rubik', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Hebrew', 'Arabic'], weights: [300, 400, 500, 700, 900] },
];

// 100 Google Fonts downloadable in the font browser.
const GOOGLE_SEEDS: Seed[] = [
  { name: 'Abril Fatface', cat: 'Display' },
  { name: 'Alfa Slab One', cat: 'Display' },
  { name: 'Amatic SC', cat: 'Handwriting', scripts: ['Latin', 'Hebrew', 'Vietnamese'], weights: [400, 700] },
  { name: 'Archivo', cat: 'Sans Serif', scripts: ['Latin', 'Vietnamese'], weights: [400, 600, 700] },
  { name: 'Archivo Black', cat: 'Sans Serif', scripts: ['Latin'] },
  { name: 'Assistant', cat: 'Sans Serif', scripts: ['Latin', 'Hebrew'], weights: [300, 400, 600, 700] },
  { name: 'Bangers', cat: 'Display', scripts: ['Latin', 'Vietnamese'] },
  { name: 'Bitter', cat: 'Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [400, 600, 700] },
  { name: 'Bodoni Moda', cat: 'Serif', scripts: ['Latin'], weights: [400, 600, 700, 900] },
  { name: 'Cabin', cat: 'Sans Serif', scripts: ['Latin', 'Devanagari', 'Vietnamese'], weights: [400, 500, 700] },
  { name: 'Cairo', cat: 'Sans Serif', scripts: ['Arabic', 'Latin'], weights: [300, 400, 600, 700] },
  { name: 'Cardo', cat: 'Serif', scripts: ['Latin', 'Greek', 'Hebrew'], weights: [400, 700] },
  { name: 'Chakra Petch', cat: 'Display', scripts: ['Latin', 'Thai'], weights: [300, 400, 600, 700] },
  { name: 'Chewy', cat: 'Display' },
  { name: 'Cinzel', cat: 'Serif', scripts: ['Latin'], weights: [400, 600, 700, 900] },
  { name: 'Comfortaa', cat: 'Display', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [300, 400, 600, 700] },
  { name: 'Comic Neue', cat: 'Handwriting', weights: [300, 400, 700] },
  { name: 'Cormorant Garamond', cat: 'Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [300, 400, 600, 700] },
  { name: 'Creepster', cat: 'Display' },
  { name: 'DM Sans', cat: 'Sans Serif', weights: [400, 500, 700] },
  { name: 'DM Serif Display', cat: 'Serif' },
  { name: 'DM Mono', cat: 'Monospace', weights: [300, 400, 500] },
  { name: 'Domine', cat: 'Serif', weights: [400, 600, 700] },
  { name: 'Do Hyeon', cat: 'Display', scripts: ['Korean', 'Latin'] },
  { name: 'Exo 2', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [300, 400, 600, 700] },
  { name: 'Fira Sans', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [300, 400, 600, 700] },
  { name: 'Fjalla One', cat: 'Display' },
  { name: 'Francois One', cat: 'Display', scripts: ['Latin', 'Vietnamese'] },
  { name: 'Fredoka', cat: 'Display', scripts: ['Latin', 'Hebrew'], weights: [300, 400, 600, 700] },
  { name: 'Gochi Hand', cat: 'Handwriting' },
  { name: 'Gothic A1', cat: 'Sans Serif', scripts: ['Korean', 'Latin'], weights: [300, 400, 700, 900] },
  { name: 'Heebo', cat: 'Sans Serif', scripts: ['Hebrew', 'Latin'], weights: [300, 400, 600, 700] },
  { name: 'Hind', cat: 'Sans Serif', scripts: ['Devanagari', 'Latin'], weights: [300, 400, 600, 700] },
  { name: 'IBM Plex Sans', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Greek', 'Arabic', 'Hebrew', 'Thai'], weights: [300, 400, 600, 700] },
  { name: 'IBM Plex Serif', cat: 'Serif', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [300, 400, 600, 700] },
  { name: 'IBM Plex Mono', cat: 'Monospace', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [300, 400, 500, 700] },
  { name: 'Indie Flower', cat: 'Handwriting' },
  { name: 'Italiana', cat: 'Display' },
  { name: 'Josefin Sans', cat: 'Sans Serif', scripts: ['Latin', 'Vietnamese'], weights: [300, 400, 600, 700] },
  { name: 'Jost', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic'], weights: [300, 400, 500, 700, 900] },
  { name: 'Kanit', cat: 'Sans Serif', scripts: ['Thai', 'Latin'], weights: [300, 400, 600, 700] },
  { name: 'Kaushan Script', cat: 'Handwriting', scripts: ['Latin', 'Vietnamese'] },
  { name: 'Khand', cat: 'Sans Serif', scripts: ['Devanagari', 'Latin'], weights: [400, 500, 700] },
  { name: 'Lexend', cat: 'Sans Serif', scripts: ['Latin', 'Vietnamese'], weights: [300, 400, 500, 700] },
  { name: 'Libre Franklin', cat: 'Sans Serif', scripts: ['Latin', 'Vietnamese'], weights: [300, 400, 600, 700, 900] },
  { name: 'Manrope', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Greek'], weights: [300, 400, 600, 700, 800] },
  { name: 'Maven Pro', cat: 'Sans Serif', scripts: ['Latin', 'Vietnamese'], weights: [400, 500, 700] },
  { name: 'Michroma', cat: 'Display' },
  { name: 'Mulish', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [300, 400, 600, 700, 900] },
  { name: 'Nanum Gothic', cat: 'Sans Serif', scripts: ['Korean', 'Latin'], weights: [400, 700, 800] },
  { name: 'Neucha', cat: 'Handwriting', scripts: ['Latin', 'Cyrillic'] },
  { name: 'Nova Mono', cat: 'Monospace', scripts: ['Latin', 'Greek'] },
  { name: 'Nunito Sans', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [300, 400, 600, 700, 900] },
  { name: 'Old Standard TT', cat: 'Serif', scripts: ['Latin', 'Cyrillic'], weights: [400, 700] },
  { name: 'Outfit', cat: 'Sans Serif', weights: [300, 400, 500, 700, 900] },
  { name: 'Overpass', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Vietnamese'], weights: [300, 400, 600, 700, 900] },
  { name: 'Oxanium', cat: 'Display', weights: [300, 400, 600, 700, 800] },
  { name: 'Parisienne', cat: 'Handwriting' },
  { name: 'Passion One', cat: 'Display', weights: [400, 700, 900] },
  { name: 'Piazzolla', cat: 'Serif', weights: [300, 400, 600, 700] },
  { name: 'Play', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic', 'Greek', 'Vietnamese'], weights: [400, 700] },
  { name: 'Poiret One', cat: 'Display', scripts: ['Latin', 'Cyrillic'] },
  { name: 'Prompt', cat: 'Sans Serif', scripts: ['Thai', 'Latin'], weights: [300, 400, 600, 700] },
  { name: 'Public Sans', cat: 'Sans Serif', weights: [300, 400, 600, 700, 900] },
  { name: 'Rajdhani', cat: 'Display', scripts: ['Devanagari', 'Latin'], weights: [300, 400, 600, 700] },
  { name: 'Rakkas', cat: 'Display', scripts: ['Arabic', 'Latin'] },
  { name: 'Red Hat Display', cat: 'Sans Serif', weights: [300, 400, 600, 700, 900] },
  { name: 'Reem Kufi', cat: 'Display', scripts: ['Arabic', 'Latin'], weights: [400, 600, 700] },
  { name: 'Rock Salt', cat: 'Handwriting' },
  { name: 'Rokkitt', cat: 'Serif', scripts: ['Latin', 'Vietnamese'], weights: [300, 400, 600, 700, 900] },
  { name: 'Rowdies', cat: 'Display', weights: [300, 400, 700] },
  { name: 'Russo One', cat: 'Display', scripts: ['Latin', 'Cyrillic'] },
  { name: 'Saira', cat: 'Sans Serif', scripts: ['Latin', 'Vietnamese'], weights: [300, 400, 600, 700, 900] },
  { name: 'Satisfy', cat: 'Handwriting' },
  { name: 'Sedgwick Ave', cat: 'Handwriting' },
  { name: 'Sora', cat: 'Sans Serif', weights: [300, 400, 600, 700, 800] },
  { name: 'Special Elite', cat: 'Display' },
  { name: 'Staatliches', cat: 'Display' },
  { name: 'Teko', cat: 'Display', scripts: ['Devanagari', 'Latin'], weights: [300, 400, 600, 700] },
  { name: 'Tenor Sans', cat: 'Sans Serif', scripts: ['Latin', 'Cyrillic'] },
  { name: 'Titan One', cat: 'Display' },
  { name: 'Titillium Web', cat: 'Sans Serif', weights: [300, 400, 600, 700, 900] },
  { name: 'Ubuntu Mono', cat: 'Monospace', weights: [400, 700] },
  { name: 'Unbounded', cat: 'Display', scripts: ['Latin', 'Cyrillic'], weights: [300, 400, 600, 700, 900] },
  { name: 'Varela Round', cat: 'Sans Serif', scripts: ['Latin', 'Hebrew', 'Vietnamese'] },
  { name: 'VT323', cat: 'Monospace', scripts: ['Latin', 'Vietnamese'] },
  { name: 'Yeseva One', cat: 'Serif', scripts: ['Latin', 'Cyrillic'] },
  { name: 'Zilla Slab', cat: 'Serif', weights: [300, 400, 600, 700] },
  { name: 'Noto Sans JP', cat: 'Sans Serif', scripts: ['Japanese', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans KR', cat: 'Sans Serif', scripts: ['Korean', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans SC', cat: 'Sans Serif', scripts: ['Chinese (Simplified)', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans TC', cat: 'Sans Serif', scripts: ['Chinese (Traditional)', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans Thai', cat: 'Sans Serif', scripts: ['Thai', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans Devanagari', cat: 'Sans Serif', scripts: ['Devanagari', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans Hebrew', cat: 'Sans Serif', scripts: ['Hebrew', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans Arabic', cat: 'Sans Serif', scripts: ['Arabic', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans Tamil', cat: 'Sans Serif', scripts: ['Tamil', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans Telugu', cat: 'Sans Serif', scripts: ['Telugu', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans Georgian', cat: 'Sans Serif', scripts: ['Georgian', 'Latin'], weights: [400, 700] },
  { name: 'Noto Sans Bengali', cat: 'Sans Serif', scripts: ['Bengali', 'Latin'], weights: [400, 700] },
];

function toDef(seed: Seed, idx: number, source: FontSource): FontDef {
  const cat = seed.cat;
  return {
    family: seed.name,
    category: cat,
    source,
    scripts: seed.scripts ?? ['Latin'],
    popularity: idx + 1,
    weights: seed.weights ?? [400],
    fallback: FALLBACK[cat],
  };
}

export const BUILTIN_FONTS: FontDef[] = APP_SEEDS.map((s, i) => toDef(s, i, 'app'));
export const GOOGLE_FONTS: FontDef[] = GOOGLE_SEEDS.map((s, i) => toDef(s, i + APP_SEEDS.length, 'google'));
export const FONTS: FontDef[] = [...BUILTIN_FONTS, ...GOOGLE_FONTS];

export function getFontDef(family: string): FontDef | undefined {
  return FONTS.find((f) => f.family === family);
}

export function fontStack(family: string): string {
  const def = getFontDef(family);
  return `"${family}", ${def?.fallback ?? FALLBACK['Sans Serif']}`;
}

// ---------------------------------------------------------------------------
// Runtime font loading (Google Fonts stylesheet injection + local imports)
// ---------------------------------------------------------------------------

const loadedFamilies = new Set<string>();
const loadingPromises = new Map<string, Promise<void>>();

/** Injects a Google Fonts stylesheet for the given families (best-effort). */
export function ensureGoogleFont(family: string): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  const def = getFontDef(family);
  if (!def || def.source !== 'google') return Promise.resolve();
  if (loadedFamilies.has(family)) return Promise.resolve();
  const existing = loadingPromises.get(family);
  if (existing) return existing;
  const p = new Promise<void>((resolve) => {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}&display=swap`;
    link.dataset.framernFont = family;
    link.onload = () => {
      loadedFamilies.add(family);
      resolve();
    };
    link.onerror = () => resolve();
    document.head.appendChild(link);
  });
  loadingPromises.set(family, p);
  return p;
}

/** Ensures every font used by the composition is requested (Google or imported). */
export function preloadFontFamilies(families: string[]): void {
  for (const fam of families) {
    if (importedFonts.has(fam)) continue;
    void ensureGoogleFont(fam);
  }
}

// Imported font files (stored in IndexedDB/localStorage as data URLs by the browser).
export interface ImportedFont {
  family: string;
  sourceFile: string;
  dataUrl: string;
  category: FontCategory;
}

let importedFonts = new Map<string, ImportedFont>();
const IMPORT_STORAGE_KEY = 'framern.importedFonts.v1';

export function loadStoredImportedFonts(): ImportedFont[] {
  if (importedFonts.size > 0) return Array.from(importedFonts.values());
  try {
    const raw = localStorage.getItem(IMPORT_STORAGE_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw) as ImportedFont[];
    if (!Array.isArray(list)) return [];
    const out: ImportedFont[] = [];
    for (const item of list) {
      if (!item?.family || !item?.dataUrl) continue;
      importedFonts.set(item.family, item);
      out.push(item);
    }
    return out;
  } catch {
    return [];
  }
}

function persistImportedFonts() {
  try {
    localStorage.setItem(IMPORT_STORAGE_KEY, JSON.stringify(Array.from(importedFonts.values())));
  } catch {
    // Quota exceeded: keep in-memory only.
  }
}

export async function registerFontDataUrl(family: string, dataUrl: string): Promise<boolean> {
  try {
    if (typeof FontFace === 'undefined' || typeof document === 'undefined') return false;
    const face = new FontFace(family, `url(${dataUrl})`);
    await face.load();
    document.fonts.add(face);
    return true;
  } catch {
    return false;
  }
}

/** Imports a font file (TTF/OTF/WOFF/WOFF2) as a data URL and registers it. */
export async function importFontFile(file: File, familyOverride?: string): Promise<ImportedFont | null> {
  const ok = /\.(ttf|otf|woff2?|eot)$/i.test(file.name) || file.type.startsWith('font') || file.type.includes('font');
  if (!ok) return null;
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read-failed'));
    reader.readAsDataURL(file);
  });
  const family = (familyOverride || file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ')).trim() || 'Imported Font';
  await registerFontDataUrl(family, dataUrl);
  const item: ImportedFont = {
    family,
    sourceFile: file.name,
    dataUrl,
    category: 'Sans Serif',
  };
  importedFonts.set(family, item);
  persistImportedFonts();
  return item;
}

/** Parses a .zip archive (stored or deflate entries) and imports every font inside. */
export async function importFontsFromZip(file: File): Promise<ImportedFont[]> {
  try {
    const buf = await file.arrayBuffer();
    const view = new DataView(buf);
    // Locate End of Central Directory record.
    let eocd = -1;
    for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocd = i;
        break;
      }
    }
    if (eocd < 0) return [];
    const count = view.getUint16(eocd + 10, true);
    let offset = view.getUint32(eocd + 16, true);
    const results: ImportedFont[] = [];
    const dec = new TextDecoder();
    for (let i = 0; i < count && offset + 46 <= buf.byteLength; i++) {
      if (view.getUint32(offset, true) !== 0x02014b50) break;
      const method = view.getUint16(offset + 10, true);
      const compSize = view.getUint32(offset + 20, true);
      const nameLen = view.getUint16(offset + 28, true);
      const extraLen = view.getUint16(offset + 30, true);
      const commentLen = view.getUint16(offset + 32, true);
      const localOffset = view.getUint32(offset + 42, true);
      const name = dec.decode(new Uint8Array(buf, offset + 46, nameLen));
      offset += 46 + nameLen + extraLen + commentLen;
      if (!/\.(ttf|otf|woff2?)$/i.test(name) || name.startsWith('__MACOSX')) continue;
      const lNameLen = view.getUint16(localOffset + 26, true);
      const lExtraLen = view.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      const comp = new Uint8Array(buf, dataStart, compSize);
      let bytes: Uint8Array | null = null;
      if (method === 0) {
        bytes = comp;
      } else if (method === 8 && typeof DecompressionStream !== 'undefined') {
        try {
          const ds = new DecompressionStream('deflate-raw');
          const stream = new Blob([comp]).stream().pipeThrough(ds);
          const ab = await new Response(stream).arrayBuffer();
          bytes = new Uint8Array(ab);
        } catch {
          bytes = null;
        }
      }
      if (!bytes) continue;
      const fileName = name.split('/').pop() || name;
      const ext = fileName.split('.').pop()?.toLowerCase() ?? 'ttf';
      const mime =
        ext === 'woff2' ? 'font/woff2' : ext === 'woff' ? 'font/woff' : ext === 'otf' ? 'font/otf' : 'font/ttf';
      let binary = '';
      for (let b = 0; b < bytes.length; b += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(b, b + 0x8000));
      }
      const dataUrl = `data:${mime};base64,${btoa(binary)}`;
      const family = fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
      const ok = await registerFontDataUrl(family, dataUrl);
      if (!ok) continue;
      const item: ImportedFont = { family, sourceFile: fileName, dataUrl, category: 'Sans Serif' };
      importedFonts.set(family, item);
      results.push(item);
    }
    if (results.length > 0) persistImportedFonts();
    return results;
  } catch {
    return [];
  }
}

export function getImportedFontDefs(): FontDef[] {
  const out: FontDef[] = [];
  for (const item of importedFonts.values()) {
    out.push({
      family: item.family,
      category: item.category,
      source: 'imported',
      scripts: ['Latin'],
      popularity: 1,
      weights: [400],
      fallback: FALLBACK[item.category],
    });
  }
  return out;
}

export function getDeviceFontDefs(): FontDef[] {
  const names = ['Segoe UI', 'Arial', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Calibri', 'Cambria', 'Consolas', 'Impact', 'Comic Sans MS'];
  return names.map((family, i) => ({
    family,
    category: (family === 'Cambria' ? 'Serif' : family === 'Consolas' ? 'Monospace' : family === 'Comic Sans MS' ? 'Handwriting' : family === 'Impact' ? 'Display' : 'Sans Serif') as FontCategory,
    source: 'device' as FontSource,
    scripts: ['Latin'],
    popularity: i + 1,
    weights: [400, 700],
    fallback: FALLBACK['Sans Serif'],
  }));
}

/** Re-registers fonts imported in earlier sessions. */
export async function restoreImportedFonts(): Promise<void> {
  const list = loadStoredImportedFonts();
  for (const item of list) {
    await registerFontDataUrl(item.family, item.dataUrl);
  }
}

export const FONT_TOTAL = FONTS.length;
