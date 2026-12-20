export type ShapeCategory = 'Basic' | 'Arrows' | 'Symbols' | 'Objects' | 'Decoration';

export interface ShapeOptionDef {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  /** true = integer count. */
  count?: boolean;
  section?: string;
}

export interface ShapeDef {
  id: string;
  name: string;
  category: ShapeCategory;
  width: number;
  height: number;
  options: ShapeOptionDef[];
  /** Builds the inner SVG markup inside a viewBox="0 0 W H". */
  build: (o: Record<string, number>, w: number, h: number) => string;
}

const opt = (
  key: string,
  label: string,
  min: number,
  max: number,
  defaultValue: number,
  count = false,
  step?: number,
  section?: string,
): ShapeOptionDef => ({ key, label, min, max, step: step ?? (count ? 1 : 0.01), defaultValue, count, section });

const r = (n: number) => Number(n.toFixed(2));

function polar(cx: number, cy: number, rx: number, ry: number, deg: number): [number, number] {
  const a = ((deg - 90) * Math.PI) / 180;
  return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
}

function polygonPoints(cx: number, cy: number, rx: number, ry: number, sides: number, rot = 0): string {
  const pts: string[] = [];
  for (let i = 0; i < sides; i++) {
    const [x, y] = polar(cx, cy, rx, ry, rot + (360 / sides) * i);
    pts.push(`${r(x)},${r(y)}`);
  }
  return pts.join(' ');
}

function starPath(cx: number, cy: number, rx: number, ry: number, points: number, inner: number): string {
  const pts: string[] = [];
  const n = Math.max(3, Math.round(points));
  for (let i = 0; i < n * 2; i++) {
    const [x, y] = polar(cx, cy, rx, ry, (360 / (n * 2)) * i);
    const k = i % 2 === 0 ? 1 : inner;
    pts.push(`${i === 0 ? 'M' : 'L'}${r(cx + (x - cx) * k)},${r(cy + (y - cy) * k)}`);
  }
  return `${pts.join(' ')} Z`;
}

function gearPath(cx: number, cy: number, rx: number, ry: number, teeth: number, toothDepth: number): string {
  const n = Math.max(3, Math.round(teeth));
  const inner = 1 - Math.min(0.7, Math.max(0.08, toothDepth));
  const pts: string[] = [];
  const steps = n * 4;
  for (let i = 0; i < steps; i++) {
    const seg = i % 4;
    const k = seg === 0 || seg === 1 ? 1 : inner;
    const [x, y] = polar(cx, cy, rx * k, ry * k, (360 / steps) * i);
    pts.push(`${i === 0 ? 'M' : 'L'}${r(x)},${r(y)}`);
  }
  return `${pts.join(' ')} Z`;
}

function roundRectPath(x: number, y: number, w: number, h: number, rad: number): string {
  const rr = Math.max(0, Math.min(rad, w / 2, h / 2));
  return `M${r(x + rr)},${r(y)} H${r(x + w - rr)} Q${r(x + w)},${r(y)} ${r(x + w)},${r(y + rr)} V${r(y + h - rr)} Q${r(x + w)},${r(y + h)} ${r(x + w - rr)},${r(y + h)} H${r(x + rr)} Q${r(x)},${r(y + h)} ${r(x)},${r(y + h - rr)} V${r(y + rr)} Q${r(x)},${r(y)} ${r(x + rr)},${r(y)} Z`;
}

export const SHAPE_CATEGORIES: ShapeCategory[] = ['Basic', 'Arrows', 'Symbols', 'Objects', 'Decoration'];

export const SHAPES: ShapeDef[] = [
  {
    id: 'rect', name: 'Rectangle', category: 'Basic', width: 172, height: 100,
    options: [],
    build: (_o, w, h) => `<rect x="0" y="0" width="${w}" height="${h}" rx="0" />`,
  },
  {
    id: 'rounded-rect', name: 'Rounded Rectangle', category: 'Basic', width: 172, height: 100,
    options: [opt('radius', 'Corner Radius', 0, 100, 18)],
    build: (o, w, h) => `<rect x="0" y="0" width="${w}" height="${h}" rx="${Math.min(o.radius, w / 2, h / 2)}" />`,
  },
  {
    id: 'square', name: 'Square', category: 'Basic', width: 120, height: 120,
    options: [opt('radius', 'Corner Radius', 0, 60, 0)],
    build: (o, w, h) => `<rect x="0" y="0" width="${w}" height="${h}" rx="${o.radius}" />`,
  },
  {
    id: 'circle', name: 'Circle', category: 'Basic', width: 120, height: 120,
    options: [],
    build: (_o, w, h) => `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" />`,
  },
  {
    id: 'ellipse', name: 'Ellipse', category: 'Basic', width: 160, height: 100,
    options: [],
    build: (_o, w, h) => `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" />`,
  },
  {
    id: 'pill', name: 'Pill', category: 'Basic', width: 180, height: 64,
    options: [],
    build: (_o, w, h) => `<rect x="0" y="0" width="${w}" height="${h}" rx="${h / 2}" />`,
  },
  {
    id: 'triangle', name: 'Triangle', category: 'Basic', width: 120, height: 104,
    options: [opt('apex', 'Apex X %', 0, 100, 50)],
    build: (o, w, h) => `<path d="M${r((o.apex / 100) * w)},0 L${w},${h} L0,${h} Z" />`,
  },
  {
    id: 'right-triangle', name: 'Right Triangle', category: 'Basic', width: 120, height: 104,
    options: [opt('flip', 'Flip', 0, 1, 0, true)],
    build: (o, w, h) => `<path d="${o.flip ? `M0,0 L${w},${h} L0,${h} Z` : `M0,0 L${w},0 L0,${h} Z`}" />`,
  },
  {
    id: 'diamond', name: 'Diamond', category: 'Basic', width: 120, height: 120,
    options: [],
    build: (_o, w, h) => `<path d="M${w / 2},0 L${w},${h / 2} L${w / 2},${h} L0,${h / 2} Z" />`,
  },
  {
    id: 'parallelogram', name: 'Parallelogram', category: 'Basic', width: 172, height: 100,
    options: [opt('slant', 'Slant %', 0, 50, 22)],
    build: (o, w, h) => {
      const s = (o.slant / 100) * w;
      return `<path d="M${r(s)},0 L${w},0 L${r(w - s)},${h} L0,${h} Z" />`;
    },
  },
  {
    id: 'trapezoid', name: 'Trapezoid', category: 'Basic', width: 172, height: 100,
    options: [opt('topInset', 'Top Inset %', 0, 48, 22)],
    build: (o, w, h) => {
      const inset = (o.topInset / 100) * w;
      return `<path d="M${r(inset)},0 L${r(w - inset)},0 L${w},${h} L0,${h} Z" />`;
    },
  },
  {
    id: 'pentagon', name: 'Pentagon', category: 'Basic', width: 120, height: 120,
    options: [],
    build: (_o, w, h) => `<polygon points="${polygonPoints(w / 2, h / 2, w / 2, h / 2, 5)}" />`,
  },
  {
    id: 'hexagon', name: 'Hexagon', category: 'Basic', width: 132, height: 120,
    options: [opt('sides', 'Sides', 3, 12, 6, true)],
    build: (o, w, h) => `<polygon points="${polygonPoints(w / 2, h / 2, w / 2, h / 2, Math.round(o.sides), 0)}" />`,
  },
  {
    id: 'star', name: 'Star', category: 'Basic', width: 124, height: 124,
    options: [opt('points', 'Points', 3, 20, 5, true), opt('inner', 'Inner Radius %', 15, 95, 45)],
    build: (o, w, h) => `<path d="${starPath(w / 2, h / 2, w / 2, h / 2, o.points, o.inner / 100)}" />`,
  },
  {
    id: 'burst', name: 'Burst', category: 'Basic', width: 132, height: 132,
    options: [opt('rays', 'Rays', 6, 60, 16, true), opt('inner', 'Inner Radius %', 20, 95, 68)],
    build: (o, w, h) => `<path d="${starPath(w / 2, h / 2, w / 2, h / 2, o.rays, o.inner / 100)}" />`,
  },
  {
    id: 'ring', name: 'Ring', category: 'Basic', width: 128, height: 128,
    options: [opt('thickness', 'Thickness %', 2, 90, 16), opt('sweep', 'Sweep °', 10, 360, 360, false, 1, 'Advanced')],
    build: (o, w, h) => {
      const t = Math.max(1, (o.thickness / 100) * (w / 2));
      const sweep = Math.max(10, Math.min(360, o.sweep));
      if (sweep >= 359.5) {
        return `<path fill-rule="evenodd" d="M${w / 2},0 A${w / 2},${h / 2} 0 1 1 ${w / 2 - 0.01},0 Z M${w / 2 - t},${h / 2 - t} A${w / 2 - t},${h / 2 - t} 0 1 0 ${w / 2 - t + 0.01},${h / 2 - t} Z" />`;
      }
      const a0 = -90;
      const a1 = a0 + sweep;
      const p0 = polar(w / 2, h / 2, w / 2, h / 2, a0 + 90);
      const p1 = polar(w / 2, h / 2, w / 2, h / 2, a1 + 90);
      // Arc wedge with inner cut (approx using stroke-less wedge; inner radius circle punched via evenodd).
      const large = sweep > 180 ? 1 : 0;
      const irx = w / 2 - t;
      const iry = h / 2 - t;
      const i0 = polar(w / 2, h / 2, irx, iry, a0 + 90);
      const i1 = polar(w / 2, h / 2, irx, iry, a1 + 90);
      return `<path fill-rule="evenodd" d="M${r(p0[0])},${r(p0[1])} A${w / 2},${h / 2} 0 ${large} 1 ${r(p1[0])},${r(p1[1])} L${r(i1[0])},${r(i1[1])} A${irx},${iry} 0 ${large} 0 ${r(i0[0])},${r(i0[1])} Z" />`;
    },
  },
  {
    id: 'half-circle', name: 'Half Circle', category: 'Basic', width: 140, height: 72,
    options: [opt('flip', 'Flip', 0, 1, 0, true)],
    build: (o, w, h) => `<path d="${o.flip ? `M0,${h} A${w / 2},${w / 2} 0 0 0 ${w},${h} Z` : `M0,${h} A${w / 2},${w / 2} 0 0 1 ${w},${h} Z`}" />`,
  },
  {
    id: 'quarter-circle', name: 'Quarter Circle', category: 'Basic', width: 112, height: 112,
    options: [opt('flip', 'Flip', 0, 3, 0, true)],
    build: (o, w, h) => {
      const f = Math.round(o.flip) % 4;
      if (f === 1) return `<path d="M0,0 A${w},${h} 0 0 1 ${w},${h} L0,${h} Z" />`;
      if (f === 2) return `<path d="M${w},0 A${w},${h} 0 0 1 0,${h} L${w},${h} Z" />`;
      if (f === 3) return `<path d="M${w},${h} A${w},${h} 0 0 1 0,0 L0,${h} Z" />`;
      return `<path d="M0,0 A${w},${h} 0 0 1 ${w},${h} L0,${h} Z" />`;
    },
  },
  {
    id: 'heart', name: 'Heart', category: 'Symbols', width: 128, height: 118,
    options: [opt('notch', 'Notch %', 5, 60, 28), opt('point', 'Point %', 30, 100, 100)],
    build: (o, w, h) => {
      const n = (o.notch / 100) * h;
      const p = (o.point / 100) * h;
      return `<path d="M${w / 2},${r(n)} C${w / 2},${r(n * 0.2)} ${r(w * 0.34)},0 0,0 C0,${r(h * 0.28)} ${r(w * 0.1)},${r(h * 0.46)} ${r(w * 0.2)},${r(h * 0.56)} L${w / 2},${r(p)} L${r(w * 0.8)},${r(h * 0.56)} C${r(w * 0.9)},${r(h * 0.46)} ${w},${r(h * 0.28)} ${w},0 C${r(w * 0.66)},0 ${w / 2},${r(n * 0.2)} ${w / 2},${r(n)} Z" />`;
    },
  },
  {
    id: 'droplet', name: 'Droplet', category: 'Symbols', width: 104, height: 128,
    options: [opt('point', 'Point %', 20, 90, 62)],
    build: (o, w, h) => {
      const cy = h * 0.62;
      const rad = w / 2;
      const top = (o.point / 100) * h * 0.2;
      return `<path d="M${w / 2},${r(top)} C${r(w * 0.86)},${r(h * 0.32)} ${w},${r(cy - rad * 0.4)} ${w},${r(cy)} A${rad},${rad} 0 0 1 0,${r(cy)} C0,${r(cy - rad * 0.4)} ${r(w * 0.14)},${r(h * 0.32)} ${w / 2},${r(top)} Z" />`;
    },
  },
  {
    id: 'moon', name: 'Moon', category: 'Symbols', width: 116, height: 124,
    options: [opt('bite', 'Bite %', 15, 85, 48), opt('shift', 'Shift %', -30, 60, 32)],
    build: (o, w, h) => {
      const rad = Math.min(w, h) / 2;
      const bx = (o.shift / 100) * w;
      return `<path fill-rule="evenodd" d="M${w / 2},0 A${rad},${rad} 0 1 0 ${w / 2},${h} A${rad},${rad} 0 1 0 ${w / 2},0 Z M${r(w * 0.2 + bx)},${r(h * 0.1)} A${r(rad * o.bite / 100 + rad * 0.35)},${r(rad * o.bite / 100 + rad * 0.35)} 0 1 1 ${r(w * 0.2 + bx)},${r(h * 0.9)} Z" />`;
    },
  },
  {
    id: 'cross', name: 'Cross', category: 'Symbols', width: 116, height: 116,
    options: [opt('thickness', 'Thickness %', 10, 80, 34)],
    build: (o, w, h) => {
      const t = (o.thickness / 100) * Math.min(w, h);
      const x0 = (w - t) / 2;
      const y0 = (h - t) / 2;
      return `<path d="M${r(x0)},0 H${r(x0 + t)} V${r(y0)} H${w} V${r(y0 + t)} H${r(x0 + t)} V${h} H${r(x0)} V${r(y0 + t)} H0 V${r(y0)} H${r(x0)} Z" />`;
    },
  },
  {
    id: 'plus', name: 'Plus', category: 'Symbols', width: 110, height: 110,
    options: [opt('thickness', 'Thickness %', 8, 80, 22)],
    build: (o, w, h) => {
      const hw = (o.thickness / 100) * w;
      const hh = (o.thickness / 100) * h;
      return `<path d="M${(w - hw) / 2},0 H${(w + hw) / 2} V${(h - hh) / 2} H${w} V${(h + hh) / 2} H${(w + hw) / 2} V${h} H${(w - hw) / 2} V${(h + hh) / 2} H0 V${(h - hh) / 2} H${(w - hw) / 2} Z" />`;
    },
  },
  {
    id: 'arrow', name: 'Arrow', category: 'Arrows', width: 172, height: 74,
    options: [
      opt('shaft', 'Shaft %', 10, 90, 42),
      opt('head', 'Head Length %', 12, 80, 34),
      opt('direction', 'Direction', 0, 3, 0, true),
    ],
    build: (o, w, h) => {
      const sh = (o.shaft / 100) * h;
      const hl = (o.head / 100) * w;
      const d = `M0,${r((h - sh) / 2)} H${r(w - hl)} V0 L${w},${h / 2} L${r(w - hl)},${h} V${r((h + sh) / 2)} H0 Z`;
      const dir = Math.round(o.direction) % 4;
      const rot = dir * 90;
      return `<path d="${d}" transform="rotate(${rot} ${w / 2} ${h / 2})" />`;
    },
  },
  {
    id: 'chevron', name: 'Chevron', category: 'Arrows', width: 92, height: 112,
    options: [opt('thickness', 'Thickness %', 10, 80, 30)],
    build: (o, w, h) => {
      const t = (o.thickness / 100) * w;
      return `<path d="M0,0 L${r(t)},0 L${w},${h / 2} L${r(t)},${h} L0,${h} L${r(w - t)},${h / 2} Z" />`;
    },
  },
  {
    id: 'double-arrow', name: 'Double Arrow', category: 'Arrows', width: 184, height: 70,
    options: [opt('shaft', 'Shaft %', 10, 90, 38), opt('head', 'Head Length %', 8, 40, 22)],
    build: (o, w, h) => {
      const sh = (o.shaft / 100) * h;
      const hl = (o.head / 100) * w;
      return `<path d="M0,${h / 2} L${r(hl)},0 V${r((h - sh) / 2)} H${r(w - hl)} V0 L${w},${h / 2} L${r(w - hl)},${h} V${r((h + sh) / 2)} H${r(hl)} V${h} Z" />`;
    },
  },
  {
    id: 'callout', name: 'Callout', category: 'Arrows', width: 176, height: 118,
    options: [opt('tail', 'Tail Length %', 5, 45, 24), opt('tailY', 'Tail Y %', 20, 95, 72)],
    build: (o, w, h) => {
      const boxH = h * (1 - o.tail / 100);
      const tx = w * 0.22;
      const ty = (o.tailY / 100) * boxH;
      return `<path d="M14,0 H${w - 14} Q${w},0 ${w},14 V${r(boxH - 14)} Q${w},${r(boxH)} ${w - 14},${r(boxH)} H${r(tx + 26)} L${r(tx - 8)},${h} L${r(tx)},${r(boxH)} H14 Q0,${r(boxH)} 0,${r(boxH - 14)} V14 Q0,0 14,0 Z" />${ty < 0 ? '' : ''}`;
    },
  },
  {
    id: 'speech-bubble', name: 'Speech Bubble', category: 'Arrows', width: 176, height: 128,
    options: [opt('tail', 'Tail %', 10, 40, 24), opt('side', 'Tail Side', 0, 1, 0, true)],
    build: (o, w, h) => {
      const bh = h * (1 - o.tail / 100);
      const right = o.side >= 0.5;
      const tx = right ? w * 0.76 : w * 0.22;
      const dir = right ? 1 : -1;
      return `<path d="M22,0 H${w - 22} Q${w},0 ${w},22 V${r(bh - 22)} Q${w},${r(bh)} ${w - 22},${r(bh)} H${r(tx + dir * 16)} L${r(tx + dir * 28)},${h} L${r(tx - dir * 2)},${r(bh)} H22 Q0,${r(bh)} 0,${r(bh - 22)} V22 Q0,0 22,0 Z" />`;
    },
  },
  {
    id: 'banner', name: 'Banner', category: 'Decoration', width: 184, height: 100,
    options: [opt('notch', 'Notch %', 5, 40, 18)],
    build: (o, w, h) => {
      const n = (o.notch / 100) * w;
      return `<path d="M0,6 L${r(n)},0 L${w - n},0 L${w},6 V${h} L${r(w - n)},${h} L${r(n)},${h} L0,${h} Z" />`;
    },
  },
  {
    id: 'ribbon', name: 'Ribbon', category: 'Decoration', width: 184, height: 112,
    options: [opt('fold', 'Fold %', 10, 45, 24)],
    build: (o, w, h) => {
      const fh = (o.fold / 100) * h;
      const drop = h * 0.12;
      return `<path d="M${r(w * 0.1)},${r(drop)} L${w * 0.9},${r(drop)} L${w},${r(h - fh)} L${r(w * 0.82)},${r(h - fh)} L${r(w * 0.82)},${h} L${r(w * 0.6)},${r(h - fh * 0.6)} H${r(w * 0.4)} L${r(w * 0.18)},${h} L${r(w * 0.18)},${r(h - fh)} L0,${r(h - fh)} Z" />`;
    },
  },
  {
    id: 'shield', name: 'Shield', category: 'Symbols', width: 120, height: 132,
    options: [opt('point', 'Point %', 20, 100, 100)],
    build: (o, w, h) => `<path d="M${w / 2},0 L${w},${r(h * 0.16)} V${r(h * 0.5)} C${w},${r(h * 0.76)} ${r(w * 0.7)},${r(h * 0.9)} ${w / 2},${r((o.point / 100) * h)} C${r(w * 0.3)},${r(h * 0.9)} 0,${r(h * 0.76)} 0,${r(h * 0.5)} V${r(h * 0.16)} Z" />`,
  },
  {
    id: 'gear', name: 'Gear', category: 'Objects', width: 128, height: 128,
    options: [opt('teeth', 'Teeth', 4, 32, 10, true), opt('depth', 'Tooth Depth %', 8, 45, 22)],
    build: (o, w, h) => `<path d="${gearPath(w / 2, h / 2, w / 2, h / 2, o.teeth, o.depth / 100)}" />`,
  },
  {
    id: 'cloud', name: 'Cloud', category: 'Objects', width: 172, height: 112,
    options: [opt('puff', 'Puff %', 10, 60, 34)],
    build: (o, w, h) => {
      const p = (o.puff / 100) * h;
      return `<path d="M${r(w * 0.22)},${h} C${r(w * 0.06)},${h} 0,${r(h * 0.8)} ${r(w * 0.05)},${r(h * 0.64)} C${r(w * 0.08)},${r(h * 0.52)} ${r(w * 0.16)},${r(h * 0.5)} ${r(w * 0.22)},${r(h * 0.52)} C${r(w * 0.2)},${r(h * 0.3)} ${r(w * 0.38)},${r(h * 0.16 - p * 0.3)} ${r(w * 0.5)},${r(h * 0.34)} C${r(w * 0.62)},${r(h * 0.08)} ${r(w * 0.88)},${r(h * 0.16)} ${r(w * 0.85)},${r(h * 0.48)} C${r(w * 0.98)},${r(h * 0.5)} ${w},${r(h * 0.74)} ${r(w * 0.9)},${r(h * 0.88)} C${r(w * 0.86)},${r(h * 0.97)} ${r(w * 0.78)},${h} ${r(w * 0.7)},${h} Z" />`;
    },
  },
  {
    id: 'panel', name: 'Panel', category: 'Objects', width: 168, height: 124,
    options: [
      opt('header', 'Header %', 0, 40, 18),
      opt('cols', 'Columns', 1, 6, 2, true, 1, 'Advanced'),
      opt('rows', 'Rows', 1, 6, 2, true, 1, 'Advanced'),
      opt('gap', 'Gap', 0, 16, 6, false, 1, 'Advanced'),
    ],
    build: (o, w, h) => {
      const hh = (o.header / 100) * h;
      const cols = Math.max(1, Math.round(o.cols));
      const rows = Math.max(1, Math.round(o.rows));
      const gap = o.gap;
      const bodyY = hh + 10;
      const cellH = (h - bodyY - 10 - gap * (rows - 1)) / rows;
      const cellW = (w - 20 - gap * (cols - 1)) / cols;
      let cells = '';
      for (let row = 0; row < rows; row++) {
        for (let c = 0; c < cols; c++) {
          cells += `<rect x="${r(10 + c * (cellW + gap))}" y="${r(bodyY + row * (cellH + gap))}" width="${r(cellW)}" height="${r(Math.max(2, cellH))}" rx="3" opacity="0.55" />`;
        }
      }
      return `<rect x="0" y="0" width="${w}" height="${h}" rx="12" /><rect x="0" y="0" width="${w}" height="${r(hh)}" rx="12" opacity="0.7" />${cells}`;
    },
  },
  {
    id: 'phone', name: 'Phone', category: 'Objects', width: 92, height: 168,
    options: [
      opt('border', 'Border %', 2, 14, 6),
      opt('camera', 'Camera', 0, 1, 1, true),
      opt('buttons', 'Side Buttons', 0, 1, 1, true),
    ],
    build: (o, w, h) => {
      const b = (o.border / 100) * w;
      const body = `<rect x="0" y="0" width="${w}" height="${h}" rx="${r(w * 0.16)}" /><rect x="${r(b)}" y="${r(b)}" width="${r(w - 2 * b)}" height="${r(h - 2 * b)}" rx="${r(w * 0.12)}" opacity="0.35" />`;
      const cam = o.camera >= 0.5
        ? `<rect x="${r(w * 0.36)}" y="${r(b + 4)}" width="${r(w * 0.28)}" height="${r(Math.max(4, w * 0.07))}" rx="2" opacity="0.8" />`
        : '';
      const btnColor = 'opacity="0.75"';
      const btns = o.buttons >= 0.5
        ? `<rect x="-2" y="${r(h * 0.2)}" width="3" height="${r(h * 0.08)}" rx="1.5" ${btnColor} /><rect x="-2" y="${r(h * 0.32)}" width="3" height="${r(h * 0.11)}" rx="1.5" ${btnColor} /><rect x="${r(w - 1)}" y="${r(h * 0.26)}" width="3" height="${r(h * 0.14)}" rx="1.5" ${btnColor} />`
        : '';
      return body + cam + btns;
    },
  },
  {
    id: 'stamp', name: 'Stamp', category: 'Decoration', width: 132, height: 132,
    options: [opt('perforation', 'Perforation %', 0, 40, 18)],
    build: (o, w, h) => {
      const p = (o.perforation / 100) * w;
      const n = Math.max(4, Math.round(w / Math.max(8, p * 1.6)));
      let dots = '';
      for (let i = 0; i < n; i++) {
        const cx = ((i + 0.5) / n) * w;
        const cy = ((i + 0.5) / n) * h;
        dots += `<circle cx="${r(cx)}" cy="0" r="${r(p / 2)}" /><circle cx="${r(cx)}" cy="${h}" r="${r(p / 2)}" /><circle cx="0" cy="${r(cy)}" r="${r(p / 2)}" /><circle cx="${w}" cy="${r(cy)}" r="${r(p / 2)}" />`;
      }
      return `<path fill-rule="evenodd" d="M0,0 H${w} V${h} H0 Z" />${dots}`;
    },
  },
  {
    id: 'play', name: 'Play Button', category: 'Symbols', width: 104, height: 112,
    options: [opt('round', 'Roundness %', 0, 40, 12)],
    build: (o, w, h) => {
      const rr = (o.round / 100) * w;
      return `<path d="M${r(rr)},0 H${r(w - rr)} Q${w},0 ${w},${r(rr)} V${r(h - rr)} Q${w},${h} ${r(w - rr)},${h} H${r(rr)} Q0,${h} 0,${r(h - rr)} V${r(rr)} Q0,0 ${r(rr)},0 Z M${r(w * 0.34)},${r(h * 0.24)} L${r(w * 0.34)},${r(h * 0.76)} L${r(w * 0.78)},${r(h / 2)} Z" fill-rule="evenodd" />`;
    },
  },
  {
    id: 'check', name: 'Check Mark', category: 'Symbols', width: 112, height: 96,
    options: [opt('thickness', 'Thickness %', 15, 70, 32)],
    build: (o, w, h) => {
      const t = (o.thickness / 100) * h;
      return `<path d="M${r(w * 0.36)},${h} L0,${r(h * 0.58)} L${r(t * 0.7)},${r(h * 0.58 - t)} L${r(w * 0.36)},${r(h - t * 1.35)} L${r(w - t * 0.62)},${r(t * 0.1)} L${w},${r(t)} Z" />`;
    },
  },
  {
    id: 'lightning', name: 'Lightning Bolt', category: 'Symbols', width: 92, height: 132,
    options: [opt('waist', 'Waist %', 20, 70, 45)],
    build: (o, w, h) => {
      const wy = (o.waist / 100) * h;
      return `<path d="M${r(w * 0.56)},0 L${r(w * 0.1)},${r(wy)} H${r(w * 0.44)} L${r(w * 0.28)},${h} L${r(w * 0.94)},${r(wy * 0.86)} H${r(w * 0.56)} Z" />`;
    },
  },
  {
    id: 'flower', name: 'Flower', category: 'Decoration', width: 124, height: 124,
    options: [opt('petals', 'Petals', 3, 16, 6, true), opt('inner', 'Inner %', 30, 85, 55)],
    build: (o, w, h) => {
      const petals = Math.max(3, Math.round(o.petals));
      let d = `M${w / 2},${h / 2} `;
      const rx = w / 2;
      const ry = h / 2;
      const inner = o.inner / 100;
      for (let i = 0; i < petals; i++) {
        const a0 = (360 / petals) * i;
        const a1 = a0 + 360 / petals;
        const [sx, sy] = polar(w / 2, h / 2, rx * inner, ry * inner, a0);
        const [ex, ey] = polar(w / 2, h / 2, rx * inner, ry * inner, a1);
        const [c1x, c1y] = polar(w / 2, h / 2, rx * 1.45, ry * 1.45, a0 + (360 / petals) * 0.15);
        const [c2x, c2y] = polar(w / 2, h / 2, rx * 1.45, ry * 1.45, a0 + (360 / petals) * 0.85);
        d += `M${r(sx)},${r(sy)} C${r(c1x)},${r(c1y)} ${r(c2x)},${r(c2y)} ${r(ex)},${r(ey)} Z `;
      }
      return `<path d="${d}" />`;
    },
  },
  {
    id: 'blob', name: 'Blob', category: 'Decoration', width: 148, height: 132,
    options: [opt('bump1', 'Bump 1 %', 20, 100, 62), opt('bump2', 'Bump 2 %', 20, 100, 48), opt('bump3', 'Bump 3 %', 20, 100, 70)],
    build: (o, w, h) => {
      const b = (k: number) => (k / 100) * 0.22;
      const pts: string[] = [];
      const n = 8;
      for (let i = 0; i < n; i++) {
        const k = 0.36 + (i % 2 === 0 ? b(o.bump1) : b(o.bump2));
        const [x, y] = polar(w / 2, h / 2, (w / 2) * 0.94 * (0.8 + k * 0.5), (h / 2) * 0.94 * (0.8 + k * 0.5), (360 / n) * i + (i % 3) * 9);
        pts.push(`${i === 0 ? 'M' : 'L'}${r(x)},${r(y)}`);
      }
      return `<path d="${pts.join(' ')} Z" />`;
    },
  },
  {
    id: 'semicircle-frame', name: 'Arch', category: 'Basic', width: 118, height: 140,
    options: [opt('arch', 'Arch %', 30, 100, 100)],
    build: (o, w, h) => {
      const dome = (o.arch / 100) * (w / 2);
      return `<path d="M0,${h} V${r(dome)} A${w / 2},${r(dome)} 0 0 1 ${w},${r(dome)} V${h} Z" />`;
    },
  },
  {
    id: 'window', name: 'Browser Window', category: 'Objects', width: 184, height: 128,
    options: [opt('bar', 'Title Bar %', 8, 34, 18), opt('dots', 'Dots', 0, 1, 1, true)],
    build: (o, w, h) => {
      const bh = (o.bar / 100) * h;
      const dots = o.dots >= 0.5
        ? [0, 1, 2].map((i) => `<circle cx="${18 + i * 13}" cy="${r(bh / 2)}" r="3.5" opacity="0.8" />`).join('')
        : '';
      return `<rect x="0" y="0" width="${w}" height="${h}" rx="10" /><rect x="0" y="0" width="${w}" height="${r(bh)}" rx="10" opacity="0.6" /><rect x="0" y="${r(bh - 8)}" width="${w}" height="8" opacity="0.6" />${dots}`;
    },
  },
];

export const SHAPE_BY_ID: Record<string, ShapeDef> = Object.fromEntries(SHAPES.map((s) => [s.id, s]));

export const SHAPE_OPTION_DEFAULTS: Record<string, Record<string, number>> = Object.fromEntries(
  SHAPES.map((s) => [s.id, Object.fromEntries(s.options.map((o) => [o.key, o.defaultValue]))]),
);

export function createShapeData(type: string, width?: number, height?: number) {
  const def = SHAPE_BY_ID[type];
  const w = width ?? def?.width ?? 140;
  const h = height ?? def?.height ?? 100;
  return {
    type,
    width: w,
    height: h,
    roundCorners: 0,
    params: { ...(SHAPE_OPTION_DEFAULTS[type] ?? {}) },
  };
}

/** Builds the SVG inner markup for any layer shape (built-in, vector path, freehand, svg). */
export function shapeInnerMarkup(
  shapeType: string,
  params: Record<string, number>,
  w: number,
  h: number,
): string {
  const def = SHAPE_BY_ID[shapeType];
  if (!def) return `<rect x="0" y="0" width="${w}" height="${h}" rx="${Math.min(w, h) * 0.06}" />`;
  const merged: Record<string, number> = {};
  for (const o of def.options) merged[o.key] = params[o.key] ?? o.defaultValue;
  return def.build(merged, w, h);
}

/** Smooth path through vector points (with optional bezier handles). */
export function vectorPathD(points: { x: number; y: number; inX?: number; inY?: number; outX?: number; outY?: number }[], closed: boolean): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${r(points[0].x)},${r(points[0].y)} l0.01,0`;
  let d = `M${r(points[0].x)},${r(points[0].y)}`;
  const n = points.length;
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const a = points[i];
    const b = points[(i + 1) % n];
    const hasHandles = a.outX !== undefined || b.inX !== undefined;
    if (hasHandles) {
      const c1x = a.outX ?? a.x;
      const c1y = a.outY ?? a.y;
      const c2x = b.inX ?? b.x;
      const c2y = b.inY ?? b.y;
      d += ` C${r(c1x)},${r(c1y)} ${r(c2x)},${r(c2y)} ${r(b.x)},${r(b.y)}`;
    } else {
      d += ` L${r(b.x)},${r(b.y)}`;
    }
  }
  return closed ? `${d} Z` : d;
}

/** Freehand stroke path (smoothed quadratic curve). */
export function strokePathD(points: [number, number][]): string {
  if (points.length === 0) return '';
  if (points.length === 1) return `M${r(points[0][0])},${r(points[0][1])} l0.01,0`;
  let d = `M${r(points[0][0])},${r(points[0][1])}`;
  for (let i = 1; i < points.length - 1; i++) {
    const mx = (points[i][0] + points[i + 1][0]) / 2;
    const my = (points[i][1] + points[i + 1][1]) / 2;
    d += ` Q${r(points[i][0])},${r(points[i][1])} ${r(mx)},${r(my)}`;
  }
  const last = points[points.length - 1];
  d += ` L${r(last[0])},${r(last[1])}`;
  return d;
}

export const SHAPE_PALETTE = [
  '#FF5C7A', '#FF8A3D', '#FFD23F', '#7AE582', '#2ED3B7', '#3DA5FF', '#7B61FF', '#C86BFF',
  '#FF6BD6', '#FFFFFF', '#A0A6B8', '#1B1D29',
];

export function roundRectD(x: number, y: number, w: number, h: number, rad: number): string {
  return roundRectPath(x, y, w, h, rad);
}
