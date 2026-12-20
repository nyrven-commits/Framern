import type { EffectOverlayKind } from './effectState';
import { blendMode, clampN, mixRgb, parseRgb, rad, rgba, rgbStr, seededRandom, TWO_PI, type OverlayEnv } from './fxUtils';

/** Pseudo-3D primitives, tunnels, particle lattices and fracture shards. */
export const THREE_D_OVERLAY_KINDS: EffectOverlayKind[] = ['prim3d', 'tunnel', 'scatter3d', 'fracture'];

type V3 = [number, number, number];
type Face = number[];

interface Mesh {
  verts: V3[];
  faces: Face[];
  edges?: Array<[number, number]>;
}

function meshBox(w: number, h: number, d: number): Mesh {
  const x = w / 2;
  const y = h / 2;
  const z = d / 2;
  const verts: V3[] = [
    [-x, -y, z],
    [x, -y, z],
    [x, y, z],
    [-x, y, z],
    [-x, -y, -z],
    [x, -y, -z],
    [x, y, -z],
    [-x, y, -z],
  ];
  const faces: Face[] = [
    [0, 1, 2, 3],
    [5, 4, 7, 6],
    [4, 0, 3, 7],
    [1, 5, 6, 2],
    [3, 2, 6, 7],
    [4, 5, 1, 0],
  ];
  return { verts, faces, edges: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]] };
}

function meshCylinder(r: number, h: number, seg = 18): Mesh {
  const verts: V3[] = [];
  const faces: Face[] = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * TWO_PI;
    verts.push([Math.cos(a) * r, -h / 2, Math.sin(a) * r]);
    verts.push([Math.cos(a) * r, h / 2, Math.sin(a) * r]);
  }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    faces.push([i * 2, j * 2, j * 2 + 1, i * 2 + 1]);
  }
  // caps
  for (let i = 1; i < seg - 1; i++) {
    faces.push([0, i * 2, (i + 1) * 2]);
    faces.push([1, (i + 1) * 2 + 1, i * 2 + 1]);
  }
  return { verts, faces };
}

function meshEllipsoid(rx: number, ry: number, rz: number, seg = 16, rings = 10): Mesh {
  const verts: V3[] = [];
  const faces: Face[] = [];
  for (let j = 0; j <= rings; j++) {
    const phi = (j / rings) * Math.PI;
    for (let i = 0; i < seg; i++) {
      const th = (i / seg) * TWO_PI;
      verts.push([Math.sin(phi) * Math.cos(th) * rx, Math.cos(phi) * ry, Math.sin(phi) * Math.sin(th) * rz]);
    }
  }
  for (let j = 0; j < rings; j++) {
    for (let i = 0; i < seg; i++) {
      const i2 = (i + 1) % seg;
      const a = j * seg + i;
      const b = j * seg + i2;
      const c = (j + 1) * seg + i2;
      const d = (j + 1) * seg + i;
      if (j > 0) faces.push([a, b, c]);
      if (j < rings - 1) faces.push([a, c, d]);
    }
  }
  return { verts, faces };
}

function meshTorus(R: number, r: number, seg = 20, sides = 10): Mesh {
  const verts: V3[] = [];
  const faces: Face[] = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * TWO_PI;
    for (let j = 0; j < sides; j++) {
      const b = (j / sides) * TWO_PI;
      const rr = R + Math.cos(b) * r;
      verts.push([Math.cos(a) * rr, Math.sin(b) * r, Math.sin(a) * rr]);
    }
  }
  for (let i = 0; i < seg; i++) {
    const i2 = (i + 1) % seg;
    for (let j = 0; j < sides; j++) {
      const j2 = (j + 1) % sides;
      faces.push([i * sides + j, i2 * sides + j, i2 * sides + j2, i * sides + j2]);
    }
  }
  return { verts, faces };
}

function meshRing(outer: number, inner: number, seg = 28): Mesh {
  const verts: V3[] = [];
  const faces: Face[] = [];
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * TWO_PI;
    verts.push([Math.cos(a) * outer, Math.sin(a) * outer, 0]);
    verts.push([Math.cos(a) * inner, Math.sin(a) * inner, 0.08]);
  }
  for (let i = 0; i < seg; i++) {
    const j = (i + 1) % seg;
    faces.push([i * 2, j * 2, j * 2 + 1, i * 2 + 1]);
  }
  return { verts, faces };
}

function meshPyramid(base: number, h: number): Mesh {
  const verts: V3[] = [
    [-base, -h / 2, -base],
    [base, -h / 2, -base],
    [base, -h / 2, base],
    [-base, -h / 2, base],
    [0, h / 2, 0],
  ];
  return { verts, faces: [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4], [0, 3, 2, 1]] };
}

function meshOcta(r: number): Mesh {
  const verts: V3[] = [
    [r, 0, 0],
    [-r, 0, 0],
    [0, r, 0],
    [0, -r, 0],
    [0, 0, r],
    [0, 0, -r],
  ];
  const faces: Face[] = [
    [0, 2, 4],
    [2, 1, 4],
    [1, 3, 4],
    [3, 0, 4],
    [2, 0, 5],
    [1, 2, 5],
    [3, 1, 5],
    [0, 3, 5],
  ];
  return { verts, faces };
}

function meshStarPoly(r: number): Mesh {
  const oct = meshOcta(r);
  const verts = [...oct.verts];
  const faces: Face[] = [];
  for (const f of oct.faces) {
    const [a, b, c] = f;
    const va = oct.verts[a];
    const vb = oct.verts[b];
    const vc = oct.verts[c];
    const cx = (va[0] + vb[0] + vc[0]) / 3;
    const cy = (va[1] + vb[1] + vc[1]) / 3;
    const cz = (va[2] + vb[2] + vc[2]) / 3;
    const k = 1.85;
    const idx = verts.length;
    verts.push([cx * k, cy * k, cz * k]);
    faces.push([a, b, idx], [b, c, idx], [c, a, idx]);
  }
  return { verts, faces };
}

function meshStarPrism(points: number, r: number, h: number): Mesh {
  const n = Math.max(3, Math.round(points));
  const verts: V3[] = [];
  const faces: Face[] = [];
  const ring: Array<[number, number]> = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * TWO_PI;
    const rr = i % 2 === 0 ? r : r * 0.48;
    ring.push([Math.cos(a) * rr, Math.sin(a) * rr]);
  }
  const m = ring.length;
  for (const [x, y] of ring) verts.push([x, y, h / 2], [x, y, -h / 2]);
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    faces.push([i * 2, j * 2, j * 2 + 1, i * 2 + 1]);
  }
  for (let i = 1; i < m - 1; i++) {
    faces.push([0, i * 2, (i + 1) * 2]);
    faces.push([1, (i + 1) * 2 + 1, i * 2 + 1]);
  }
  return { verts, faces };
}

function meshExtrudeOutline(pts: Array<[number, number]>, depth: number): Mesh {
  const verts: V3[] = [];
  const faces: Face[] = [];
  const m = pts.length;
  for (const [x, y] of pts) verts.push([x, y, depth / 2], [x, y, -depth / 2]);
  for (let i = 0; i < m; i++) {
    const j = (i + 1) % m;
    faces.push([i * 2, j * 2, j * 2 + 1, i * 2 + 1]);
  }
  for (let i = 1; i < m - 1; i++) {
    faces.push([0, i * 2, (i + 1) * 2]);
    faces.push([1, (i + 1) * 2 + 1, i * 2 + 1]);
  }
  return { verts, faces };
}

function heartOutline(size: number): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const n = 28;
  for (let i = 0; i < n; i++) {
    const t = (i / n) * TWO_PI;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    pts.push([(x / 17) * size, (y / 17) * size]);
  }
  return pts;
}

function crossOutline(size: number): Array<[number, number]> {
  const a = size * 0.36;
  const b = size;
  return [
    [-a, b],
    [a, b],
    [a, a],
    [b, a],
    [b, -a],
    [a, -a],
    [a, -b],
    [-a, -b],
    [-a, -a],
    [-b, -a],
    [-b, a],
    [-a, a],
  ];
}

function meshRasterExtrude(depth: number): Mesh {
  const nx = 14;
  const ny = 10;
  const verts: V3[] = [];
  const faces: Face[] = [];
  for (let j = 0; j <= ny; j++) {
    for (let i = 0; i <= nx; i++) {
      const x = (i / nx - 0.5) * 1.6;
      const y = (j / ny - 0.5) * 1.2;
      const ridge = Math.sin(x * 4.5) * Math.cos(y * 4.2) * 0.28 * depth;
      verts.push([x, y, 0.18 + ridge]);
    }
  }
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      faces.push([a, a + 1, a + nx + 2, a + nx + 1]);
    }
  }
  return { verts, faces };
}

function buildPrimMesh(shape: number, p: Record<string, number>): Mesh {
  switch (Math.round(shape)) {
    case 3:
      return meshBox(p.edge ? 0.82 : 1.15, p.edge ? 0.82 : 1.15, p.edge ? 0.82 : 1.15);
    case 4:
      return meshBox(p.width ?? 0.75, p.height ?? 0.75, p.depth ?? 0.4);
    case 5:
      return meshBox(p.width ?? 0.7, p.height ?? 0.7, p.depth ?? 0.7);
    case 6:
      return meshCylinder(p.radius ?? 0.6, p.height ?? 0.85);
    case 7:
      return meshEllipsoid(p.width ?? 0.8, p.height ?? 0.8, p.depth ?? 0.8);
    case 8:
      return meshTorus(0.68, 0.27);
    case 9:
      return meshRing(0.9, 0.48);
    case 10:
      return meshPyramid(0.72, 1.2);
    case 11:
      return meshOcta(0.92);
    case 12:
      return meshStarPrism(6, 0.72, 0.7);
    case 13:
      return meshStarPrism(5, 0.85, 0.55);
    case 14:
      return meshStarPoly(0.78);
    case 15:
      return meshExtrudeOutline(heartOutline(0.95), 0.34);
    case 16:
      return meshExtrudeOutline(crossOutline(0.85), 0.34);
    case 17:
      return meshRasterExtrude(1.2);
    case 18:
      return meshBox(1.35, 0.92, 0.05);
    case 19:
      return meshEllipsoid(0.85, 0.85, 0.85, 20, 14);
    default:
      return meshBox(1.1, 1.1, 1.1);
  }
}

function rotate3(v: V3, rx: number, ry: number, rz: number): V3 {
  let [x, y, z] = v;
  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const y1 = y * cx - z * sx;
  const z1 = y * sx + z * cx;
  y = y1;
  z = z1;
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x1 = x * cy + z * sy;
  const z2 = -x * sy + z * cy;
  x = x1;
  z = z2;
  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  const x2 = x * cz - y * sz;
  const y2 = x * sz + y * cz;
  return [x2, y2, z];
}

function project3(v: V3, persp: number, cx: number, cy: number, unit: number): [number, number, number] {
  const k = 1 / Math.max(0.25, 1 - v[2] * (0.12 + persp * 0.42));
  return [cx + v[0] * k * unit, cy - v[1] * k * unit, v[2] * k];
}

function shadeColor(base: [number, number, number, number], shade: number, shine: number, spec: number): string {
  const r = clampN(base[0] * shade + spec * 255 * shine, 0, 255);
  const g = clampN(base[1] * shade + spec * 255 * shine, 0, 255);
  const b = clampN(base[2] * shade + spec * 255 * shine, 0, 255);
  return `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`;
}

function drawPrim3d(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const shape = Math.round(p.shape ?? 0);
  const cx = (spec.x !== undefined && (spec.x !== 0 || (spec.y ?? 0) !== 0) ? spec.x : 0.5) * w;
  const cy = (spec.y !== undefined && (spec.x ?? 0) !== 0 ? spec.y : 0.5) * h;
  const px = spec.x === 0 && (spec.y ?? 0) === 0 && spec.x !== undefined ? w / 2 : cx;
  const py = spec.x === 0 && (spec.y ?? 0) === 0 && spec.x !== undefined ? h / 2 : cy;
  const unit = Math.min(w, h) * 0.31 * clampN(spec.scale ?? p.scale ?? 1, 0.05, 6);
  const persp = clampN(p.perspective ?? 0.5, 0, 1);
  const shading = clampN(p.shading ?? 0.6, 0, 1);
  const shine = clampN(p.shine ?? 0.3, 0, 1.5);
  const base = parseRgb(spec.color ?? '#8fb7ff');
  const backCol = parseRgb(spec.color ?? '#8fb7ff');
  const style = spec.style ?? 0;
  const lightAng = rad(p.light ?? 135);
  const lighting = Math.round(p.lighting ?? 0);
  const lx = Math.cos(lightAng) * 0.6;
  const ly = 0.65;
  const lz = Math.sin(lightAng) * 0.6 + 0.35;
  const ll = Math.hypot(lx, ly, lz) || 1;
  const L: V3 = [lx / ll, ly / ll, lz / ll];
  ctx.save();
  if (shape === 0) {
    // Page curl sheet
    const pr = clampN((p.progress ?? 0.4), 0, 1);
    const curl = clampN(p.curl ?? 1, 0, 1);
    const radius = clampN(p.radius ?? 0.1, 0.02, 0.5) + 0.12;
    const nx = 26;
    const ny = 8;
    const cols: Array<Array<[number, number, number, number, number]>> = [];
    for (let i = 0; i <= nx; i++) {
      const u = i / nx;
      const x0 = (u - 0.5) * 1.45;
      const startX = 0.74 - 0.01;
      const curlStart = 0.72 - pr * 0.65;
      let x = x0;
      let z = 0;
      let tilt = 0;
      if (x0 > curlStart) {
        const arc = Math.atan2(x0 - curlStart, 1) * 0.1;
        void arc;
        const d = (x0 - curlStart) / Math.max(0.05, Math.max(0.05, x0 - curlStart) + radius);
        const ang = d * curl * Math.PI * 1.35;
        x = curlStart + Math.sin(ang) * radius;
        z = (1 - Math.cos(ang)) * radius * 1.4;
        tilt = ang;
      }
      void startX;
      const col: Array<[number, number, number, number, number]> = [];
      for (let j = 0; j <= ny; j++) {
        const v = j / ny - 0.5;
        const y = v * 1.02 + Math.sin(u * 5 + pr * 4) * 0.02;
        col.push([x, y, z, tilt, u]);
      }
      cols.push(col);
    }
    const rotX = rad(p.rotX ?? -12);
    const rotY = rad(p.rotY ?? 18);
    const rotZang = rad((p.rotZ ?? 0) + (p.roll ?? 0) * 12 + (p.roll === 1 ? 0 : 0));
    type Quad = { pts: Array<[number, number, number]>; nx: number; ny: number; nz: number; back: boolean; u: number };
    const quads: Quad[] = [];
    const tf = (c: [number, number, number, number, number]): V3 => rotate3([c[0], c[1], c[2]], rotX, rotY, rotZang);
    for (let i = 0; i < nx; i++) {
      for (let j = 0; j < ny; j++) {
        const a = tf(cols[i][j]);
        const b = tf(cols[i + 1][j]);
        const c = tf(cols[i + 1][j + 1]);
        const d = tf(cols[i][j + 1]);
        const ux = b[0] - a[0];
        const uy = b[1] - a[1];
        const uz = b[2] - a[2];
        const vx = d[0] - a[0];
        const vy = d[1] - a[1];
        const vz = d[2] - a[2];
        let nx3 = uy * vz - uz * vy;
        let ny3 = uz * vx - ux * vz;
        let nz3 = ux * vy - uy * vx;
        const nl = Math.hypot(nx3, ny3, nz3) || 1;
        nx3 /= nl;
        ny3 /= nl;
        nz3 /= nl;
        const back = nz3 < 0;
        if (back) {
          nx3 = -nx3;
          ny3 = -ny3;
          nz3 = -nz3;
        }
        const pts = [a, b, c, d].map((v) => project3(v, persp, px, py, unit)) as Array<[number, number, number]>;
        quads.push({ pts, nx: nx3, ny: ny3, nz: nz3, back, u: cols[i][j][4] });
      }
    }
    quads.sort((q1, q2) => {
      const z1 = (q1.pts[0][2] + q1.pts[2][2]) / 2;
      const z2 = (q2.pts[0][2] + q2.pts[2][2]) / 2;
      return z1 - z2;
    });
    for (const q of quads) {
      const lam = clampN(q.nx * L[0] + q.ny * L[1] + q.nz * L[2], 0, 1);
      const shade = 0.62 + lam * 0.5 * shading + 0.12;
      const paper: [number, number, number, number] = q.back ? backCol : [246, 248, 255, 1];
      ctx.beginPath();
      q.pts.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.closePath();
      if (style === 1) {
        ctx.strokeStyle = rgbStr(paper, alpha * 0.9);
        ctx.lineWidth = 1.1;
        ctx.stroke();
      } else {
        ctx.fillStyle = shadeColor(paper, shade, shine, lam > 0.85 ? (lam - 0.85) * 2 : 0);
        ctx.globalAlpha = alpha * (q.back ? clampN(p.backAlpha ?? 1, 0, 1) : 1);
        ctx.fill();
        ctx.globalAlpha = 1;
        const frontShadow = p.frontShadow ?? 1;
        if (q.u < 0.35 && !q.back && frontShadow > 0) {
          ctx.fillStyle = `rgba(10,20,50,${(alpha * 0.25 * (1 - q.u / 0.35) * frontShadow).toFixed(3)})`;
          ctx.fill();
        }
      }
    }
    ctx.restore();
    return;
  }
  const mesh = buildPrimMesh(shape, p);
  const rx = rad(p.rotX ?? 20);
  const ry = rad(p.rotY ?? -25);
  const rz = rad(p.rotZ ?? 0);
  const rotated = mesh.verts.map((v) => rotate3(v, rx, ry, rz));
  const projected = rotated.map((v) => project3(v, persp, px, py, unit));
  const hollow = shape === 5;
  const thickness = clampN(p.thickness ?? 0.06, 0.01, 0.3);
  if (hollow) {
    // draw inner faces scaled down for hollow impression
    const inner = 1 - thickness * 3;
    ctx.fillStyle = rgba(spec.color2 ?? '#3d4152', alpha * 0.55);
    for (const f of mesh.faces) {
      ctx.beginPath();
      f.forEach((idx, k) => {
        const pj = projected[idx];
        const dx = pj[0] - px;
        const dy = pj[1] - py;
        const x = px + dx * inner + Math.sin(rx) * unit * 0.05;
        const y = py + dy * inner;
        if (k === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.closePath();
      ctx.fill();
    }
  }
  const order = mesh.faces
    .map((f, i) => ({ i, z: f.reduce((s, idx) => s + rotated[idx][2], 0) / f.length }))
    .sort((a, b) => a.z - b.z);
  for (const { i } of order) {
    const f = mesh.faces[i];
    const a = rotated[f[0]];
    const b = rotated[f[1]];
    const c = rotated[f[Math.min(2, f.length - 1)]];
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    const facing = nz >= 0 ? 1 : -1;
    const lam = clampN((nx * L[0] + ny * L[1] + nz * L[2]) * facing, -1, 1);
    const diffuse = Math.max(0, lam);
    const rim = Math.pow(1 - Math.abs(nz), 2) * 0.22 * (lighting === 1 ? 1.6 : 1);
    const shade = 0.45 + diffuse * 0.62 * Math.max(0.3, shading) + rim;
    const specular = Math.pow(diffuse, 10) * shine;
    ctx.beginPath();
    f.forEach((idx, k) => {
      const pj = projected[idx];
      if (k === 0) ctx.moveTo(pj[0], pj[1]);
      else ctx.lineTo(pj[0], pj[1]);
    });
    ctx.closePath();
    const fillCol = facing < 0 ? parseRgb(spec.color2 ?? spec.color ?? '#8fb7ff') : base;
    if (style === 1 || p.edge) {
      const edgeBase = style === 1 ? parseRgb(spec.color ?? '#8fb7ff') : base;
      ctx.fillStyle = rgbStr(edgeBase, alpha * (style === 1 ? 0.08 : 0.4));
      ctx.fill();
      ctx.strokeStyle = shadeColor(edgeBase, 0.7 + diffuse * 0.5, 0, 0);
      ctx.globalAlpha = alpha;
      ctx.lineWidth = style === 1 ? 1.1 : 1.4;
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = shadeColor(fillCol, shade, specular, 0);
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.globalAlpha = 1;
      if (specular > 0.25) {
        ctx.fillStyle = `rgba(255,255,255,${(alpha * Math.min(0.6, specular)).toFixed(3)})`;
        ctx.fill();
      }
    }
  }
  if (p.edge && mesh.edges) {
    ctx.strokeStyle = rgba('#ffffff', alpha * 0.55);
    ctx.lineWidth = 1;
    for (const [a, b] of mesh.edges) {
      ctx.beginPath();
      ctx.moveTo(projected[a][0], projected[a][1]);
      ctx.lineTo(projected[b][0], projected[b][1]);
      ctx.stroke();
    }
  }
  void lighting;
  void time;
  ctx.restore();
}

function drawTunnel(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const color = parseRgb(spec.color ?? '#000000');
  const phase = p.phase ?? time;
  const twist = rad(p.twist ?? 0);
  const repeat = clampN(Math.round(p.repeat ?? 3), 1, 8);
  const fog = clampN(p.fog ?? 0.4, 0, 1);
  const depth = clampN(p.depth ?? 0.3, 0.02, 1);
  const scale = clampN(p.scale ?? 1, 0.2, 4);
  const wrapStyle = Math.round(p.wrapStyle ?? 0);
  const rx = rad(p.rotX ?? 0);
  const ry = rad(p.rotY ?? 0);
  const rz = rad(p.rotZ ?? 0) + phase * 0.25;
  const cx = w / 2;
  const cy = h / 2;
  const unit = Math.min(w, h) * 0.62 * scale;
  const sides = wrapStyle === 0 ? 4 : wrapStyle === 1 ? 6 : 0;
  const rings = repeat * 6;
  ctx.save();
  ctx.fillStyle = rgbStr(color, alpha * 0.95);
  ctx.fillRect(0, 0, w, h);
  // glow at the far end
  const fogG = ctx.createRadialGradient(cx, cy, 0, cx, cy, unit * 0.72);
  const fogCol = [255, 255, 255, 1];
  fogG.addColorStop(0, rgbStr(fogCol, alpha * (0.35 + fog * 0.65)));
  fogG.addColorStop(0.35, rgbStr(mixTone(color, 0.6), alpha * 0.5));
  fogG.addColorStop(1, rgbStr(color, 0));
  ctx.fillStyle = fogG;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'lighter';
  // draw far-to-near rings: z from far (small) to near (large)
  const spans: Array<{ z: number; pts: Array<[number, number]>; k: number; t: number }> = [];
  for (let i = 0; i < rings; i++) {
    const base = i / rings + ((phase * 0.35) % (1 / rings));
    const z = ((base % 1) + 1) % 1; // 0 far .. 1 near
    const k = 0.12 + z * z * 1.15;
    const radSize = unit * depth * k;
    const rot = (i / rings) * Math.PI * 0.5 + z * twist * 2.2 - rz;
    const pts: Array<[number, number]> = [];
    const n = sides === 0 ? 20 : sides;
    for (let s = 0; s < n; s++) {
      const a = (s / n) * TWO_PI + (sides === 4 ? Math.PI / 4 : 0);
      // slight perspective wobble from rotX / rotY
      let x = Math.cos(a) * radSize;
      let y = Math.sin(a) * radSize;
      const xr = x * Math.cos(ry) + y * Math.sin(rx) * Math.sin(ry) * 0.4;
      const yr = y * Math.cos(rx) - x * Math.sin(ry) * 0.3;
      const cr = Math.cos(rot);
      const sr = Math.sin(rot);
      pts.push([cx + (xr * cr - yr * sr) * (1 + z * 0.25), cy + (xr * sr + yr * cr) * (1 + z * 0.15)]);
    }
    spans.push({ z, pts, k, t: i / rings });
  }
  spans.sort((a, b) => a.z - b.z);
  for (const s of spans) {
    const a = alpha * (0.25 + (1 - s.z) * 0.65);
    const hue = (s.t * 300 + phase * 40) % 360;
    const col = s.z < 0.33 ? `rgb(255,255,255)` : `hsl(${hue.toFixed(0)} 85% ${Math.round(58 + s.z * 18)}%)`;
    ctx.strokeStyle = col;
    ctx.globalAlpha = Math.min(0.85, a);
    ctx.lineWidth = Math.max(1, (1 - s.z * 0.6) * 2.6);
    ctx.beginPath();
    s.pts.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.stroke();
    if (spans.indexOf(s) % 2 === 0) {
      ctx.fillStyle = rgba(col, 0.16);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  // line connectors along corners between consecutive rings for tunnel depth feel
  ctx.strokeStyle = rgba('#ffffff', alpha * 0.22);
  ctx.lineWidth = 1;
  const corners = sides === 0 ? [0] : [0, 1, 2, 3];
  for (let i = 0; i < spans.length - 1; i++) {
    const a = spans[i];
    const b = spans[i + 1];
    for (const c of corners) {
      if (!a.pts[c] || !b.pts[c]) continue;
      ctx.beginPath();
      ctx.moveTo(a.pts[c][0], a.pts[c][1]);
      ctx.lineTo(b.pts[c][0], b.pts[c][1]);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function mixTone(c: [number, number, number, number], t: number): [number, number, number, number] {
  return [c[0] + (255 - c[0]) * t, c[1] + (255 - c[1]) * t, c[2] + (255 - c[2]) * t, 1];
}

function drawScatter3d(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const spacing = Math.max(10, p.spacing ?? 24);
  const size = clampN(p.size ?? 0.8, 0.1, 3);
  const layers = clampN(Math.round((p.depth ?? 1) * 2 + 1), 1, 5);
  const depthSpacing = Math.max(8, p.depthSpacing ?? 24);
  const scatter = clampN(p.scatter ?? 0, 0, 1);
  const seed = p.seed ?? 0;
  const spin = rad(p.spin ?? 0) + time * 0.15;
  const rx = rad(p.rotX ?? 0);
  const ry = rad(p.rotY ?? 0) + spin;
  const rz = rad(p.rotZ ?? 0) + spin * 0.4;
  const twist = rad(p.twist ?? 0);
  const axis = Math.round(p.axis ?? 1);
  const persp = clampN(p.perspective ?? 0.5, 0, 1);
  const lightAng = rad(p.light ?? 135);
  const shading = clampN(p.shading ?? 0.6, 0, 1.2);
  const L: V3 = [Math.cos(lightAng) * 0.6, 0.65, Math.sin(lightAng) * 0.6 + 0.4];
  const ln = Math.hypot(L[0], L[1], L[2]) || 1;
  L[0] /= ln;
  L[1] /= ln;
  L[2] /= ln;
  const cols = Math.max(2, Math.min(12, Math.round(w / spacing)));
  const rows = Math.max(2, Math.min(9, Math.round(h / (spacing * 0.85))));
  let total = cols * rows * layers;
  const stride = total > 110 ? Math.ceil(total / 110) : 1;
  const cx = w / 2;
  const cy = h / 2;
  const unit = Math.min(w, h) * 0.42;
  const rng = seededRandom(seed * 7.7 + 1);
  const baseHue = (seed * 47) % 360;
  type Item = { x: number; y: number; z: number; r: number; hue: number; light: number };
  const items: Item[] = [];
  let count = 0;
  for (let lz = 0; lz < layers; lz++) {
    for (let iy = 0; iy < rows; iy++) {
      for (let ix = 0; ix < cols; ix++) {
        count++;
        if ((count - 1) % stride !== 0) {
          rng();
          continue;
        }
        let x = (ix - (cols - 1) / 2) * (spacing / unit) * 0.9;
        let y = (iy - (rows - 1) / 2) * (spacing / unit) * 0.8;
        let z = (lz - (layers - 1) / 2) * (depthSpacing / unit) * 0.9;
        if (scatter > 0) {
          x += (rng() - 0.5) * scatter * 1.6;
          y += (rng() - 0.5) * scatter * 1.6;
          z += (rng() - 0.5) * scatter * 1.6;
        } else {
          rng();
          rng();
          rng();
        }
        // twist around chosen axis
        if (twist !== 0) {
          const ang = twist * (axis === 0 ? x : axis === 1 ? y : z) * 2;
          if (axis === 0) {
            const ny = y * Math.cos(ang) - z * Math.sin(ang);
            const nz = y * Math.sin(ang) + z * Math.cos(ang);
            y = ny;
            z = nz;
          } else if (axis === 1) {
            const nx = x * Math.cos(ang) + z * Math.sin(ang);
            const nz = -x * Math.sin(ang) + z * Math.cos(ang);
            x = nx;
            z = nz;
          } else {
            const nx = x * Math.cos(ang) - y * Math.sin(ang);
            const ny = x * Math.sin(ang) + y * Math.cos(ang);
            x = nx;
            y = ny;
          }
        }
        const rv = rotate3([x, y, z], rx, ry, rz);
        const pj = project3(rv, persp, cx, cy, unit);
        const depthScale = 1 / Math.max(0.25, 1 - rv[2] * (0.12 + persp * 0.42));
        items.push({ x: pj[0], y: pj[1], z: depthScale, r: spacing * 0.26 * size, hue: baseHue + (ix + iy + lz) * 14, light: rv[2] });
      }
    }
  }
  items.sort((a, b) => a.light - b.light);
  ctx.save();
  for (const it of items) {
    const r = it.r * it.z;
    const lit = clampN(0.5 + it.light * 0.35 + shading * 0.3, 0.25, 1.2);
    const sat = 70 + shading * 12;
    const l = clampN(52 * lit + 10, 22, 78);
    ctx.fillStyle = `hsla(${(it.hue + 360) % 360}, ${sat}%, ${l.toFixed(0)}%, ${(alpha * 0.95).toFixed(3)})`;
    const shape = Math.round(p.shape ?? 0);
    if (shape === 1) {
      // spheres
      const g = ctx.createRadialGradient(it.x - r * 0.35, it.y - r * 0.35, r * 0.1, it.x, it.y, r);
      g.addColorStop(0, `hsla(${(it.hue + 360) % 360}, ${sat}%, ${Math.min(85, l + 26).toFixed(0)}%, ${alpha})`);
      g.addColorStop(1, `hsla(${(it.hue + 360) % 360}, ${sat}%, ${Math.max(18, l - 20).toFixed(0)}%, ${alpha})`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(it.x, it.y, r, 0, TWO_PI);
      ctx.fill();
    } else if (shape === 2) {
      // crosses / stars
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate((it.hue + it.light * 60) * 0.02);
      ctx.fillRect(-r, -r * 0.28, r * 2, r * 0.56);
      ctx.fillRect(-r * 0.28, -r, r * 0.56, r * 2);
      ctx.restore();
    } else {
      // fake 3D cube: top face + front face
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate(Math.sin(it.hue * 0.05) * 0.4);
      ctx.fillStyle = `hsla(${(it.hue + 360) % 360}, ${sat}%, ${Math.max(14, l - 14).toFixed(0)}%, ${alpha})`;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.fillStyle = `hsla(${(it.hue + 360) % 360}, ${sat}%, ${Math.min(88, l + 20).toFixed(0)}%, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(-r, -r);
      ctx.lineTo(-r * 0.55, -r * 1.5);
      ctx.lineTo(r * 1.45, -r * 1.5);
      ctx.lineTo(r, -r);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = `hsla(${(it.hue + 360) % 360}, ${sat}%, ${Math.max(12, l - 26).toFixed(0)}%, ${alpha})`;
      ctx.beginPath();
      ctx.moveTo(r, -r);
      ctx.lineTo(r * 1.45, -r * 1.5);
      ctx.lineTo(r * 1.45, r * 0.5);
      ctx.lineTo(r, r);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawFracture(e: OverlayEnv): void {
  const { ctx, spec, w, h, p, alpha, time } = e;
  const progress = clampN(p.progress ?? 0.3, 0, 1);
  const pieces = Math.max(3, Math.min(90, Math.round(p.pieces ?? 40)));
  const seed = p.seed ?? 0;
  const force = Math.max(4, p.force ?? 300);
  const spread = Math.max(0.1, p.spread ?? 1);
  const dir = rad(p.direction ?? 0);
  const gravity = p.gravity ?? 100;
  const spinRate = p.spin ?? 180;
  const depthPush = p.depthPush ?? 150;
  const thickness = Math.max(0.5, p.thickness ?? 4);
  const lightAng = rad(p.light ?? 135);
  const intensity = clampN(p.intensity ?? 1, 0, 3);
  const fade = clampN(p.fade ?? 1, 0, 1);
  const eq = (spec.x ?? 0) === 0 && (spec.y ?? 0) === 0;
  const ix = eq ? w / 2 : (spec.x ?? 0.5) * w;
  const iy = eq ? h / 2 : (spec.y ?? 0.5) * h;
  const base = parseRgb(spec.color ?? '#c8d2e6');
  const rng = seededRandom(seed * 13.7 + 3);
  const maxR = Math.hypot(w, h) * 0.62;
  const t = progress * Math.max(0.3, p.force !== undefined ? 1 : 1);
  ctx.save();
  const lx = Math.cos(lightAng) * 0.6;
  const ly = -0.5;
  void lx;
  void ly;
  for (let i = 0; i < pieces; i++) {
    const ang = rng() * TWO_PI;
    const dist = maxR * (0.15 + rng() * 0.85) * Math.sqrt(spread);
    const size = (6 + rng() * 22) * (1 + spread * 0.3);
    const flight = (force / 260) * dist * (0.55 + progress * 1.15) * t;
    const push = (depthPush / 150) * progress * rng() * 26;
    const dx = Math.cos(ang) * flight + Math.cos(dir) * force * 0.55 * progress * Math.pow(progress, 0.3);
    const dy = Math.sin(ang) * flight + Math.sin(dir) * force * 0.55 * progress + 0.5 * gravity * progress * progress * 2.2;
    const cx = ix + Math.cos(ang) * Math.max(0, dist - flight) * (1 - progress * 0.65) + dx * 0.85 + Math.cos(ang) * push;
    const cy = iy + Math.sin(ang) * Math.max(0, dist - flight) * (1 - progress * 0.65) + dy * 0.85 + Math.sin(ang) * push;
    const rot = ang + progress * rad(spinRate) * (rng() > 0.5 ? 1 : -1) * (0.4 + rng());
    const poly: Array<[number, number]> = [];
    const nv = 3 + Math.floor(rng() * 2);
    for (let k = 0; k < nv; k++) {
      const a = rot + (k / nv) * TWO_PI + rng() * 0.5;
      const rr = size * (0.45 + rng() * 0.65);
      poly.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.85]);
    }
    const glare = rng();
    const shade = clampN(0.55 + glare * 0.5 * intensity, 0.2, 1.4);
    const a = alpha * (1 - progress * fade * 0.62) * (0.75 + glare * 0.25);
    ctx.beginPath();
    poly.forEach(([x, y], k) => (k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fillStyle = rgbStr(mixRgb(base, [255, 255, 255, 1], glare * 0.3), a);
    ctx.fill();
    // shaded bevel
    ctx.fillStyle = `rgba(0,0,0,${(a * 0.35 * (0.4 + progress * 0.6)).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(poly[0][0], poly[0][1]);
    ctx.lineTo(poly[1][0], poly[1][1]);
    ctx.lineTo(cx + (1 - shade) * size * 0.4, cy + (1 - shade) * size * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = `rgba(20,26,40,${(a * 0.85).toFixed(3)})`;
    ctx.lineWidth = thickness * (1 - progress * 0.5);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${(a * 0.35 * intensity).toFixed(3)})`;
    ctx.lineWidth = Math.max(0.6, thickness * 0.3);
    ctx.stroke();
  }
  // impact flash ring early on
  if (progress < 0.7) {
    const k = progress / 0.7;
    const rr = 10 + k * maxR * 0.4;
    const g = ctx.createRadialGradient(ix, iy, 0, ix, iy, rr);
    g.addColorStop(0, `rgba(255,255,255,${(alpha * 0.5 * (1 - k)).toFixed(3)})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(ix, iy, rr, 0, TWO_PI);
    ctx.fill();
  }
  void blendMode;
  void time;
  ctx.restore();
}

export function draw3dOverlay(e: OverlayEnv): boolean {
  switch (e.spec.kind) {
    case 'prim3d':
      drawPrim3d(e);
      return true;
    case 'tunnel':
      drawTunnel(e);
      return true;
    case 'scatter3d':
      drawScatter3d(e);
      return true;
    case 'fracture':
      drawFracture(e);
      return true;
    default:
      return false;
  }
}

void rgba;
