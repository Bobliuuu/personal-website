// Signed distance fields to smooth meshes.
import { THREE } from "./stage.js";
const { hypot, min, max, abs } = Math;
export const sm = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
export const sub = (a, b, k) => -sm(-a, b, k);
export const ball = (p, x, y, z, r) => hypot(p[0] - x, p[1] - y, p[2] - z) - r;
export const egg = (p, x, y, z, a, b, c) => { const X = p[0] - x, Y = p[1] - y, Z = p[2] - z, k = hypot(X / a, Y / b, Z / c), q = hypot(X / a / a, Y / b / b, Z / c / c); return q < 1e-6 ? -min(a, b, c) : k * (k - 1) / q; };
export const limb = (p, a, b, r, s = r) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], q = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], h = min(1, max(0, (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2))); return hypot(q[0] - d[0] * h, q[1] - d[1] * h, q[2] - d[2] * h) - (r + (s - r) * h); };
/** Surface nets over f in the box lo..hi with n cells on the longest side. Normals come from the field itself. */
export function soft(f, lo, hi, n = 44) {
  const s = max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / n, N = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), id = (i, j, k) => (k * N[1] + j) * N[0] + i, F = new Float32Array(N[0] * N[1] * N[2]);
  for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) F[id(i, j, k)] = f([lo[0] + i * s, lo[1] + j * s, lo[2] + k * s]);
  const vert = new Int32Array(F.length).fill(-1), P = [], I = [];
  for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) {
    let c = 0, x = 0, y = 0, z = 0; const e = (a, b, u) => { const A = F[id(i + a[0], j + a[1], k + a[2])], B = F[id(i + b[0], j + b[1], k + b[2])]; if ((A < 0) !== (B < 0)) { const t = A / (A - B); c++; x += a[0] + (b[0] - a[0]) * t; y += a[1] + (b[1] - a[1]) * t; z += a[2] + (b[2] - a[2]) * t; } };
    for (const u of [0, 1]) for (const v of [0, 1]) { e([0, u, v], [1, u, v]); e([u, 0, v], [u, 1, v]); e([u, v, 0], [u, v, 1]); }
    if (c) { vert[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / c) * s, lo[1] + (j + y / c) * s, lo[2] + (k + z / c) * s); }
  }
  const q = (a, b, c, d, fl) => fl ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
  for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) {
    const A = F[id(i, j, k)] < 0; if (A !== F[id(i + 1, j, k)] < 0) q(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], A); if (A !== F[id(i, j + 1, k)] < 0) q(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], A); if (A !== F[id(i, j, k + 1)] < 0) q(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], A);
  }
  const nn = new Float32Array(P.length), E = s * .5; for (let i = 0; i < P.length; i += 3) { const p = [P[i], P[i + 1], P[i + 2]], g = [0, 1, 2].map(a => { const u = [...p], v = [...p]; u[a] += E; v[a] -= E; return f(u) - f(v); }), l = hypot(...g) || 1; nn[i] = g[0] / l; nn[i + 1] = g[1] / l; nn[i + 2] = g[2] / l; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g;
}
