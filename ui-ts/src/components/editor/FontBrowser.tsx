import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Download, Menu, Search, Star, Upload, X } from 'lucide-react';
import {
  FONT_CATEGORIES,
  FONT_SCRIPTS,
  FONTS,
  fontStack,
  getDeviceFontDefs,
  getImportedFontDefs,
  importFontFile,
  importFontsFromZip,
  ensureGoogleFont,
  restoreImportedFonts,
  type FontCategory,
  type FontDef,
} from '../../data/fonts';

export interface FontBrowserProps {
  open: boolean;
  initialFamily?: string;
  onClose: () => void;
  onSelect: (family: string) => void;
  onToast?: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

type SourceChip = 'All' | 'Imported' | 'App' | 'Device' | 'Google Fonts';
type SortMode = 'Popular' | 'Alphabetical';

const FAV_KEY = 'framern.fontFavorites.v1';

function loadFavorites(): string[] {
  try {
    const raw = localStorage.getItem(FAV_KEY);
    const list = raw ? (JSON.parse(raw) as string[]) : [];
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

export function FontBrowser({ open, initialFamily, onClose, onSelect, onToast }: FontBrowserProps) {
  const [query, setQuery] = useState('');
  const [chip, setChip] = useState<SourceChip>('All');
  const [category, setCategory] = useState<FontCategory | 'All' | 'Favorite' | 'Imported'>('All');
  const [sort, setSort] = useState<SortMode>('Popular');
  const [script, setScript] = useState<'All Languages' | string>('All Languages');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [importedVersion, setImportedVersion] = useState(0);
  const [importing, setImporting] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    void restoreImportedFonts().then(() => setImportedVersion((v) => v + 1));
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    try {
      localStorage.setItem(FAV_KEY, JSON.stringify(favorites));
    } catch {
      // ignore quota
    }
  }, [favorites, open]);

  const imported = useMemo(() => getImportedFontDefs(), [importedVersion]);
  const device = useMemo(() => getDeviceFontDefs(), []);
  const allFonts = useMemo(() => [...imported, ...FONTS, ...device], [imported, device]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = allFonts.filter((f) => {
      if (category === 'Favorite' && !favorites.includes(f.family)) return false;
      if (category === 'Imported' && f.source !== 'imported') return false;
      if (category !== 'All' && category !== 'Favorite' && category !== 'Imported' && f.category !== category) return false;
      if (script !== 'All Languages' && !f.scripts.includes(script)) return false;
      if (chip === 'Imported' && f.source !== 'imported') return false;
      if (chip === 'App' && f.source !== 'app') return false;
      if (chip === 'Device' && f.source !== 'device') return false;
      if (chip === 'Google Fonts' && f.source !== 'google') return false;
      if (q && !f.family.toLowerCase().includes(q)) return false;
      return true;
    });
    if (sort === 'Alphabetical') list = [...list].sort((a, b) => a.family.localeCompare(b.family));
    else list = [...list].sort((a, b) => a.popularity - b.popularity);
    return list;
  }, [allFonts, category, chip, favorites, query, script, sort]);

  useEffect(() => {
    if (!open) return;
    for (const f of filtered.slice(0, 60)) {
      if (f.source === 'google') void ensureGoogleFont(f.family);
    }
  }, [filtered, open]);

  const toggleFavorite = (family: string) => {
    setFavorites((prev) => (prev.includes(family) ? prev.filter((f) => f !== family) : [...prev, family]));
  };

  const handleImportFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setImporting(true);
    let importedCount = 0;
    const failed: string[] = [];
    for (const file of Array.from(files)) {
      if (file.name.toLowerCase().endsWith('.zip')) {
        const items = await importFontsFromZip(file);
        importedCount += items.length;
        if (items.length === 0) failed.push(file.name);
      } else {
        const item = await importFontFile(file);
        if (item) importedCount++;
        else failed.push(file.name);
      }
    }
    setImporting(false);
    setImportedVersion((v) => v + 1);
    if (importedCount > 0) onToast?.(`Imported ${importedCount} font${importedCount === 1 ? '' : 's'}`, 'success');
    if (failed.length > 0) onToast?.(`Could not use: ${failed.slice(0, 3).join(', ')}${failed.length > 3 ? '…' : ''}`, 'warning');
  };

  if (!open) return null;

  const sections: Array<{ label: string; items: FontDef[] }> = [];
  if (chip === 'All') {
    const bySource = (src: FontDef['source']) => filtered.filter((f) => f.source === src);
    const importedList = bySource('imported');
    const appList = bySource('app');
    const deviceList = bySource('device');
    const googleList = bySource('google');
    if (importedList.length) sections.push({ label: 'Imported', items: importedList });
    if (appList.length) sections.push({ label: 'App', items: appList });
    if (deviceList.length) sections.push({ label: 'Device', items: deviceList });
    if (googleList.length) sections.push({ label: 'Google Fonts', items: googleList });
  } else {
    sections.push({ label: chip, items: filtered });
  }

  return (
    <div className="fixed inset-0 z-[140] flex items-center justify-center bg-black/70 backdrop-blur-sm p-3" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-[720px] h-[86vh] flex flex-col rounded-2xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden">
        {/* Search header */}
        <div className="px-3 py-2.5 border-b border-border-hairline flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            title="Filters, sorting, languages and import"
            className={`w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer ${
              drawerOpen ? 'bg-accent text-accent-ink' : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
            }`}
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-on-surface-subtle" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Type here to search"
              autoFocus
              className="w-full h-8 pl-8 pr-3 rounded-lg bg-canvas border border-border-strong text-[12px] text-on-surface focus:outline-none focus:border-accent"
            />
          </div>
          <button type="button" onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Source chips */}
        <div className="px-3 pt-2 flex items-center gap-1.5 overflow-x-auto shrink-0">
          {(['All', 'Imported', 'App', 'Device', 'Google Fonts'] as SourceChip[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setChip(c)}
              className={`px-2.5 py-1 rounded-full text-[10px] whitespace-nowrap border cursor-pointer ${
                chip === c
                  ? 'bg-accent/15 border-accent text-accent font-semibold'
                  : 'bg-canvas border-border-hairline text-on-surface-muted hover:text-on-surface'
              }`}
            >
              {c}
            </button>
          ))}
          <span className="ml-auto text-[9px] font-mono text-on-surface-subtle whitespace-nowrap pr-1">{filtered.length} fonts</span>
        </div>

        <div className="flex-1 min-h-0 flex">
          {/* Drawer */}
          {drawerOpen && (
            <div className="w-48 shrink-0 border-r border-border-hairline overflow-y-auto framern-scroll px-2.5 py-2 space-y-3">
              <div>
                <div className="text-[9px] font-mono uppercase text-on-surface-subtle mb-1">Categories</div>
                {(['All', ...FONT_CATEGORIES, 'Favorite', 'Imported'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCategory(c as FontCategory | 'All' | 'Favorite' | 'Imported')}
                    className={`w-full text-left px-2 py-1 rounded text-[11px] cursor-pointer ${
                      category === c ? 'bg-accent text-accent-ink font-semibold' : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div>
                <div className="text-[9px] font-mono uppercase text-on-surface-subtle mb-1">Sorting</div>
                {(['Popular', 'Alphabetical'] as SortMode[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSort(s)}
                    className={`w-full text-left px-2 py-1 rounded text-[11px] cursor-pointer ${
                      sort === s ? 'bg-accent text-accent-ink font-semibold' : 'text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <div>
                <div className="text-[9px] font-mono uppercase text-on-surface-subtle mb-1">Languages</div>
                <select
                  value={script}
                  onChange={(e) => setScript(e.target.value)}
                  className="w-full h-7 px-1.5 rounded bg-canvas border border-border-strong text-[10px] text-on-surface focus:outline-none focus:border-accent"
                >
                  <option>All Languages</option>
                  {FONT_SCRIPTS.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={importing}
                  className="w-full h-7 rounded-md bg-accent text-accent-ink text-[10px] font-semibold flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3 h-3" />
                  {importing ? 'Importing…' : 'Import Fonts'}
                </button>
                <a
                  href={`https://www.dafont.com/search.php?q=${encodeURIComponent(query)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="block text-[9px] text-on-surface-subtle hover:text-accent underline text-center"
                >
                  Find more fonts on DaFont
                </a>
              </div>
            </div>
          )}

          {/* Font list */}
          <div className="flex-1 min-w-0 overflow-y-auto framern-scroll">
            {sections.map((section) => (
              <div key={section.label}>
                <div className="sticky top-0 z-10 px-3 py-1.5 bg-canvas/95 backdrop-blur border-b border-border-hairline text-[9px] font-mono uppercase tracking-wide text-on-surface-subtle">
                  {section.label}
                </div>
                {section.items.map((f) => {
                  const selected = f.family === initialFamily;
                  return (
                    <div
                      key={`${section.label}-${f.family}`}
                      className={`group flex items-center gap-2 px-3 py-2 border-b border-border-hairline/60 cursor-pointer ${
                        selected ? 'bg-accent/10' : 'hover:bg-surface-elevated/50'
                      }`}
                      onClick={() => {
                        if (f.source === 'google') void ensureGoogleFont(f.family);
                        onSelect(f.family);
                        onClose();
                      }}
                    >
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(f.family);
                        }}
                        title={favorites.includes(f.family) ? 'Remove from favorites' : 'Mark as favorite'}
                        className={`w-6 h-6 rounded flex items-center justify-center cursor-pointer shrink-0 ${
                          favorites.includes(f.family) ? 'text-warning' : 'text-on-surface-subtle/50 hover:text-warning'
                        }`}
                      >
                        <Star className={`w-3.5 h-3.5 ${favorites.includes(f.family) ? 'fill-current' : ''}`} />
                      </button>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[12px] text-on-surface truncate" style={{ fontFamily: fontStack(f.family) }}>
                            {f.family}
                          </span>
                          <span className="text-[9px] text-on-surface-subtle whitespace-nowrap">{f.category}</span>
                        </div>
                        <div className="text-[16px] leading-tight text-on-surface-muted truncate" style={{ fontFamily: fontStack(f.family) }}>
                          The quick brown fox jumps over the lazy dog
                        </div>
                      </div>
                      <span className="w-4 shrink-0 text-on-surface-subtle">
                        {selected ? <Check className="w-4 h-4 text-accent" /> : f.source === 'google' ? <Download className="w-3 h-3 opacity-40 group-hover:opacity-80" /> : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="p-8 text-center text-[12px] text-on-surface-subtle">
                No fonts match this search.
              </div>
            )}
          </div>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".ttf,.otf,.ttc,.woff,.woff2,.zip,font/*"
          multiple
          className="hidden"
          onChange={(e) => {
            void handleImportFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
