// Shape tools: surface nets over a signed distance field, swept tubes, and letters traced from a font.
import * as THREE from 'three';
export const len = (x, y, z = 0) => Math.sqrt(x * x + y * y + z * z);
export const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
export const smax = (a, b, k) => -smin(-a, -b, k);
export const ell = (x, y, z, a, b, c) => { const k0 = len(x / a, y / b, z / c), k1 = len(x / (a * a), y / (b * b), z / (c * c)); return k1 ? k0 * (k0 - 1) / k1 : -Math.min(a, b, c); };
export const cap = (x, y, z, ax, ay, az, bx, by, bz, ra, rb = ra) => { const px = x - ax, py = y - ay, pz = z - az, dx = bx - ax, dy = by - ay, dz = bz - az; const h = Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz))); return len(px - dx * h, py - dy * h, pz - dz * h) - (ra + (rb - ra) * h); };
/** smooth lookup in a table of evenly spaced values over [a,b] */
export const tab = (arr, a, b) => x => { const n = arr.length - 1, t = Math.min(.99999, Math.max(0, (x - a) / (b - a))) * n, i = Math.floor(t), f = t - i; const p = arr[Math.max(0, i - 1)], q = arr[i], r = arr[i + 1], s = arr[Math.min(n, i + 2)]; return q + .5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p))); };

export function nets(sdf, min, max, res) {
  const sz = max.map((m, i) => m - min[i]), st = Math.max(...sz) / res, n = sz.map(s => Math.ceil(s / st) + 1), [nx, ny, nz] = n;
  const g = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) g[id(i, j, k)] = sdf(min[0] + i * st, min[1] + j * st, min[2] + k * st);
  const vi = new Int32Array(g.length).fill(-1), P = [], N = [], I = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let q = 0; q < 8; q++) { c[q] = g[id(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (c[q] < 0) m |= 1 << q; }
    if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, w = 0;
    for (const [a, b] of E) if ((c[a] < 0) !== (c[b] < 0)) { const t = c[a] / (c[a] - c[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; w++; }
    x = min[0] + (i + x / w) * st; y = min[1] + (j + y / w) * st; z = min[2] + (k + z / w) * st;
    vi[id(i, j, k)] = P.length / 3; P.push(x, y, z);
    const e = st * .6, gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e), l = len(gx, gy, gz) || 1; N.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = g[id(i, j, k)] < 0;
    if (s !== g[id(i + 1, j, k)] < 0) quad(vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)], s);
    if (s !== g[id(i, j + 1, k)] < 0) quad(vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)], s);
    if (s !== g[id(i, j, k + 1)] < 0) quad(vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)], s);
  }
  return buf(P, N, null, I);
}
export function buf(P, N, U, I) {
  const b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  b.setAttribute('uv', new THREE.Float32BufferAttribute(U || new Float32Array(P.length / 3 * 2), 2)); if (I) b.setIndex(I);
  N ? b.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)) : b.computeVertexNormals(); return b;
}
export function merge(list) { // [geometry, matrix?, id?]: id lands in attribute aId
  const P = [], N = [], U = [], I = [], A = []; let o = 0; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [g, m, id = 0] of list) { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; if (m) nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (m) v.applyMatrix4(m); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); if (m) v.applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); u ? U.push(u.getX(i), u.getY(i)) : U.push(0, 0); A.push(id); }
    if (g.index) for (const i of g.index.array) I.push(i + o); else for (let i = 0; i < p.count; i++) I.push(i + o); o += p.count; }
  const b = buf(P, N, U, I); b.setAttribute('aId', new THREE.Float32BufferAttribute(A, 1)); return b;
}
export const tube = (pts, r, seg = 40, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), seg, r, rad);
/** Trace a glyph to shapes. Returns centred geometry of height 1 (cap) plus its width. */
export function glyph(ch, font, opt) {
  const S = 220, c = document.createElement('canvas'); c.width = c.height = S * 1.5; const x = c.getContext('2d', { willReadFrequently: true }); x.font = `${S}px ${font}`; x.textBaseline = 'alphabetic'; x.fillText(ch, S * .2, S * 1.15);
  const W = c.width, d = x.getImageData(0, 0, W, W).data, a = (i, j) => d[(j * W + i) * 4 + 3] / 255 - .5, segs = new Map();
  for (let j = 0; j < W - 1; j++) for (let i = 0; i < W - 1; i++) {
    const v = [a(i, j), a(i + 1, j), a(i + 1, j + 1), a(i, j + 1)], m = v.reduce((s, q, k) => s | (q > 0) << k, 0); if (!m || m === 15) continue;
    const id = k => k === 0 ? 'h' + i + '_' + j : k === 2 ? 'h' + i + '_' + (j + 1) : k === 3 ? 'v' + i + '_' + j : 'v' + (i + 1) + '_' + j; const e = k => { const n = (k + 1) % 4, t = v[k] / (v[k] - v[n]), A = [[0, 0], [1, 0], [1, 1], [0, 1]]; return [i + A[k][0] + (A[n][0] - A[k][0]) * t, j + A[k][1] + (A[n][1] - A[k][1]) * t]; };
    const ins = [], out = []; for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; if (v[k] > 0 && v[n] <= 0) out.push(k); if (v[k] <= 0 && v[n] > 0) ins.push(k); }
    ins.forEach((k, q) => { segs.set(id(k), [e(k), e(out[q]), id(out[q])]); });
  }
  const loops = []; while (segs.size) { const [k0, s0] = segs.entries().next().value; const L = [s0[0]]; let s = s0; segs.delete(k0); for (; ;) { L.push(s[1]); const k = s[2], nx = segs.get(k); if (!nx) break; segs.delete(k); s = nx; } if (L.length > 12) loops.push(rdp(L, .28)); }
  const area = L => L.reduce((s, p, i) => { const q = L[(i + 1) % L.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; loops.flat().forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
  const k = 1 / (y1 - y0), map = L => L.map(p => new THREE.Vector2((p[0] - (x0 + x1) / 2) * k, -(p[1] - (y0 + y1) / 2) * k)), big = Math.sign(area(loops.slice().sort((p, q) => Math.abs(area(q)) - Math.abs(area(p)))[0]));
  const shapes = [], holes = []; for (const L of loops) Math.sign(area(L)) === big ? shapes.push(new THREE.Shape(map(L))) : holes.push(map(L));
  for (const H of holes) (shapes.find(s => inside(H[0], s.getPoints())) || shapes[0]).holes.push(new THREE.Path(H));
  const g = new THREE.ExtrudeGeometry(shapes, { curveSegments: 1, ...opt }); g.translate(0, 0, -(opt.depth || 0) / 2); return { geo: g, w: (x1 - x0) * k };
}
const inside = (p, poly) => { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i].y > p.y) !== (poly[j].y > p.y) && p.x < (poly[j].x - poly[i].x) * (p.y - poly[i].y) / (poly[j].y - poly[i].y) + poly[i].x) r = !r; return r; };
function rdp(L, e) { const keep = new Uint8Array(L.length); keep[0] = keep[L.length - 1] = 1; const st = [[0, Math.floor(L.length / 2)], [Math.floor(L.length / 2), L.length - 1]]; keep[Math.floor(L.length / 2)] = 1; while (st.length) { const [a, b] = st.pop(); let m = 0, k = -1; const [ax, ay] = L[a], dx = L[b][0] - ax, dy = L[b][1] - ay, l = Math.hypot(dx, dy) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((L[i][0] - ax) * dy - (L[i][1] - ay) * dx) / l; if (d > m) { m = d; k = i; } } if (m > e) { keep[k] = 1; st.push([a, k], [k, b]); } } const r = L.filter((_, i) => keep[i]); r.pop(); return r; }
