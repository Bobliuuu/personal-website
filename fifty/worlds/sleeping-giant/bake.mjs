// node bake.mjs: turns sdf.js into giant.bin (surface nets, normals, occlusion) and ground.bin (a height grid).
import fs from 'node:fs'; import { giant, ground, cl } from './sdf.js';
const V = [], NN = [], AO = [], I = [], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
function nets(x0, y0, z0, x1, y1, z1, c, keep) {
  const nx = Math.ceil((x1 - x0) / c) + 1, ny = Math.ceil((y1 - y0) / c) + 1, nz = Math.ceil((z1 - z0) / c) + 1, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1), at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F[at(i, j, k)] = giant(x0 + i * c, y0 + j * c, z0 + k * c);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let px = 0, py = 0, pz = 0, m = 0; const v = []; for (let q = 0; q < 8; q++) v.push(F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]);
    for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); px += (a & 1) + t * ((b & 1) - (a & 1)); py += (a >> 1 & 1) + t * ((b >> 1 & 1) - (a >> 1 & 1)); pz += (a >> 2) + t * ((b >> 2) - (a >> 2)); m++; } if (!m) continue;
    const x = x0 + (i + px / m) * c, y = y0 + (j + py / m) * c, z = z0 + (k + pz / m) * c, e = c * .5; let g = [giant(x + e, y, z) - giant(x - e, y, z), giant(x, y + e, z) - giant(x, y - e, z), giant(x, y, z + e) - giant(x, y, z - e)]; const l = Math.hypot(...g) || 1; g = g.map(q => q / l); let o = 0;
    for (let s = 1; s <= 5; s++) { const r = s * 2.2; o += Math.max(0, r - giant(x + g[0] * r, y + g[1] * r, z + g[2] * r)) / r / s; if (s === 3) o += cl(1 - (y + g[1] * r - ground(x, z) + 2) / 12) * .3; }
    id[at(i, j, k)] = V.length / 3; V.push(x, y, z); NN.push(...g); AO.push(cl(1 - o * .62)); }
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { if (!keep(x0 + i * c, y0 + j * c, z0 + k * c)) continue; const a = F[at(i, j, k)] < 0, quad = (p, q, r, s, f) => { if (p < 0 || q < 0 || r < 0 || s < 0) return; f ? I.push(p, q, r, p, r, s) : I.push(p, r, q, p, s, r); };
    if (a !== F[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], a); if (a !== F[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], a); if (a !== F[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], a); }
}
const t = Date.now(); nets(-194, -8, -48, 180, 76, 84, 1.45, (x, y, z) => !(x < -119 && x > -190 && y > 4 && y < 74 && z > -30 && z < 42)); nets(-193, 0, -34, -116, 77, 46, .5, (x, y, z) => x < -117 && x > -192 && y > 2 && y < 76 && z > -32 && z < 44);
const n = V.length / 3, P = new Int16Array(n * 4), Q = new Int8Array(n * 4); for (let i = 0; i < n; i++) { for (let j = 0; j < 3; j++) { P[i * 4 + j] = Math.round(V[i * 3 + j] * 128); Q[i * 4 + j] = Math.round(NN[i * 3 + j] * 127); } Q[i * 4 + 3] = Math.round(AO[i] * 127); }
fs.writeFileSync(new URL('./giant.bin', import.meta.url), Buffer.concat([new Uint32Array([n, I.length]), P, Q, new Uint32Array(I)].map(a => Buffer.from(a.buffer))));
// ground grid, fine in the middle: metres = 230 g + 620 g^5
const M = 260, G = new Float32Array(M * M * 2), w = g => 230 * g + 620 * g ** 5; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const x = w(i / (M - 1) * 2 - 1), z = w(j / (M - 1) * 2 - 1) + 20, h = ground(x, z), d = Math.abs(x) < 230 && z < 120 && z > -80 ? giant(x, h + 1, z) : 99; G[(j * M + i) * 2] = h; G[(j * M + i) * 2 + 1] = cl(.35 + d / 16); }
fs.writeFileSync(new URL('./ground.bin', import.meta.url), Buffer.from(G.buffer)); console.log(n, 'verts', I.length / 3, 'tris', Date.now() - t, 'ms');
