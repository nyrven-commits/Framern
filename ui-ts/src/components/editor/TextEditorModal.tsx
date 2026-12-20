import { useEffect, useState } from 'react';
import { AlignCenter, AlignJustify, AlignLeft, AlignRight, Check, Minus, Plus, Type, X } from 'lucide-react';
import type { Layer, LayerTextStyle } from '../../types/project';
import { fontStack } from '../../data/fonts';
import { StudioColorPicker } from '../ui/StudioOverlays';
import { FontBrowser } from './FontBrowser';

export interface TextEditorModalProps {
  open: boolean;
  layer: Layer | null;
  onClose: () => void;
  onApply: (text: string, style: LayerTextStyle, editKey?: string) => void;
  onToast?: (message: string, tone?: 'info' | 'success' | 'warning' | 'error') => void;
}

const DEFAULT_STYLE: LayerTextStyle = {
  fontFamily: 'Roboto',
  fontWeight: 400,
  fontSize: 18,
  color: '#FFFFFF',
  align: 'left',
  lineHeight: 1.2,
  letterSpacing: 0,
  outline: false,
  strokeWidth: 0,
  strokeColor: '#000000',
};

const ALIGN_ORDER: LayerTextStyle['align'][] = ['left', 'center', 'right', 'justify'];
const SIZES = [5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 28, 32, 36, 40, 44, 48, 56, 64, 80, 108, 144];

const WEIGHTS = [
  { value: 100, label: 'Thin' },
  { value: 300, label: 'Light' },
  { value: 400, label: 'Regular' },
  { value: 500, label: 'Medium' },
  { value: 600, label: 'Semibold' },
  { value: 700, label: 'Bold' },
  { value: 800, label: 'Extrabold' },
  { value: 900, label: 'Black' },
];

function AlignIcon({ align }: { align: LayerTextStyle['align'] }) {
  if (align === 'center') return <AlignCenter className="w-4 h-4" />;
  if (align === 'right') return <AlignRight className="w-4 h-4" />;
  if (align === 'justify') return <AlignJustify className="w-4 h-4" />;
  return <AlignLeft className="w-4 h-4" />;
}

export function TextEditorModal({ open, layer, onClose, onApply, onToast }: TextEditorModalProps) {
  const [text, setText] = useState('');
  const [style, setStyle] = useState<LayerTextStyle>(DEFAULT_STYLE);
  const [fontBrowserOpen, setFontBrowserOpen] = useState(false);
  const [sizeOpen, setSizeOpen] = useState(false);

  useEffect(() => {
    if (!open || !layer) return;
    setText(layer.textContent ?? '');
    setStyle({ ...DEFAULT_STYLE, ...(layer.textStyle ?? {}) });
    setSizeOpen(false);
  }, [open, layer]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        onApply(text, style, `text-style-${layer?.id ?? 'x'}`);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, onApply, text, style, layer?.id]);

  if (!open || !layer) return null;

  const patch = (p: Partial<LayerTextStyle>) => setStyle((s) => ({ ...s, ...p }));

  const cycleAlign = () => {
    const idx = ALIGN_ORDER.indexOf(style.align);
    patch({ align: ALIGN_ORDER[(idx + 1) % ALIGN_ORDER.length] });
  };

  const done = () => {
    const trimmed = text.trim();
    if (!trimmed) {
      onToast?.('Type some text before closing the editor', 'warning');
      return;
    }
    onApply(text, style, `text-style-${layer.id}`);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-sm flex items-center justify-center p-3" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-[640px] h-[82vh] flex flex-col rounded-2xl bg-surface-card border border-border-strong shadow-2xl overflow-hidden">
        {/* Top toolbar */}
        <div className="px-3 py-2 border-b border-border-hairline flex items-center gap-1.5 shrink-0 flex-wrap">
          <button
            type="button"
            onClick={cycleAlign}
            title={`Alignment: ${style.align} (click to cycle)`}
            className="h-8 px-2 rounded-lg border border-border-hairline bg-canvas text-on-surface-muted hover:text-on-surface flex items-center gap-1 cursor-pointer"
          >
            <AlignIcon align={style.align} />
            <span className="text-[10px] capitalize">{style.align}</span>
          </button>

          <button
            type="button"
            onClick={() => setFontBrowserOpen(true)}
            className="h-8 px-2.5 rounded-lg border border-border-hairline bg-canvas text-on-surface hover:border-accent cursor-pointer max-w-[160px] truncate"
            style={{ fontFamily: fontStack(style.fontFamily) }}
            title="Choose font"
          >
            {style.fontFamily}
          </button>

          <select
            value={style.fontWeight}
            onChange={(e) => patch({ fontWeight: Number(e.target.value) })}
            title="Weight"
            className="h-8 px-1.5 rounded-lg border border-border-hairline bg-canvas text-[10px] text-on-surface focus:outline-none focus:border-accent cursor-pointer"
          >
            {WEIGHTS.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSizeOpen((v) => !v)}
            className={`h-8 px-2 rounded-lg border text-[11px] font-mono cursor-pointer ${
              sizeOpen ? 'bg-accent text-accent-ink border-accent' : 'border-border-hairline bg-canvas text-on-surface hover:border-accent'
            }`}
            title="Text size"
          >
            {style.fontSize}pt
          </button>

          <div className="h-8 flex items-center">
            <StudioColorPicker
              compact
              value={style.color}
              onChange={(hex) => patch({ color: hex })}
            />
          </div>

          <button
            type="button"
            onClick={done}
            className="ml-auto h-8 px-3 rounded-lg bg-accent text-accent-ink text-[12px] font-semibold flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            Done
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-on-surface-muted hover:text-on-surface hover:bg-surface-elevated cursor-pointer"
            title="Close without applying"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sizeOpen && (
          <div className="px-3 py-2 border-b border-border-hairline flex items-center gap-2 shrink-0 bg-canvas/50">
            <button
              type="button"
              onClick={() => patch({ fontSize: Math.max(5, style.fontSize - 1) })}
              className="w-6 h-6 rounded border border-border-strong flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
            >
              <Minus className="w-3 h-3" />
            </button>
            <input
              type="range"
              min={5}
              max={144}
              step={1}
              value={style.fontSize}
              onChange={(e) => patch({ fontSize: Number(e.target.value) })}
              className="flex-1 framern-range"
            />
            <button
              type="button"
              onClick={() => patch({ fontSize: Math.min(144, style.fontSize + 1) })}
              className="w-6 h-6 rounded border border-border-strong flex items-center justify-center text-on-surface-muted hover:text-on-surface cursor-pointer"
            >
              <Plus className="w-3 h-3" />
            </button>
            <span className="text-[10px] font-mono text-on-surface-subtle w-9 text-right tabular-nums">{style.fontSize}pt</span>
          </div>
        )}

        {/* Preview */}
        <div className="flex-1 min-h-0 overflow-auto framern-scroll p-4 flex items-start justify-center bg-[repeating-conic-gradient(#1a1c25_0%_25%,#15161d_0%_50%)] bg-[length:20px_20px]">
          <div
            className="w-full max-w-[480px] min-h-[120px] px-3 py-2 rounded-lg border border-dashed border-white/15"
            style={{
              background: 'rgba(0,0,0,0.28)',
              textAlign: style.align,
              fontFamily: fontStack(style.fontFamily),
              fontWeight: style.fontWeight,
              fontSize: `${Math.min(48, Math.max(10, style.fontSize))}px`,
              color: style.color,
              lineHeight: style.lineHeight ?? 1.2,
              letterSpacing: style.letterSpacing ? `${style.letterSpacing}px` : undefined,
              WebkitTextStroke: style.outline && (style.strokeWidth ?? 0) > 0 ? `${style.strokeWidth}px ${style.strokeColor ?? '#000000'}` : undefined,
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
            }}
          >
            {text.trim() || 'Enter your text here.'}
          </div>
        </div>

        {/* Text area + wrap width */}
        <div className="px-3 pb-3 pt-2 border-t border-border-hairline shrink-0 space-y-2">
          <textarea
            value={text}
            autoFocus
            onChange={(e) => setText(e.target.value)}
            rows={3}
            placeholder="Enter your text here."
            className="w-full px-3 py-2 rounded-lg bg-canvas border border-border-strong text-[13px] text-on-surface resize-none focus:outline-none focus:border-accent"
          />
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-[10px] text-on-surface-subtle flex-1">
              <span className="whitespace-nowrap">Frame width</span>
              <input
                type="range"
                min={40}
                max={100}
                step={1}
                value={style.width ?? 100}
                onChange={(e) => patch({ width: Number(e.target.value) })}
                className="flex-1 framern-range"
              />
              <span className="font-mono tabular-nums w-8 text-right">{style.width ?? 100}%</span>
            </label>
            <span className="text-[9px] text-on-surface-subtle flex items-center gap-1">
              <Type className="w-3 h-3" /> Ctrl+Enter to apply
            </span>
          </div>
        </div>
      </div>

      <FontBrowser
        open={fontBrowserOpen}
        initialFamily={style.fontFamily}
        onClose={() => setFontBrowserOpen(false)}
        onSelect={(family) => patch({ fontFamily: family })}
        onToast={onToast}
      />
    </div>
  );
}
