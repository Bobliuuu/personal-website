// The athlete: a signed distance field made of tapered limbs, meshed once and sampled for grains.
import { rng, clamp } from '/shared/kit.js';
export const MAT = { skin: 0, jersey: 1, gold: 2, shorts: 3, sock: 4, shoe: 5, hair: 6 };
const { skin, jersey, gold, shorts, sock, shoe, hair } = MAT;
const P = []; // ax ay az bx by bz r1 r2 mat squashY grp
const cone = (a, b, r1, r2, m, sy = 1, k = .045, hand = 0) => { a = [a[0], a[1], -a[2]]; b = [b[0], b[1], -b[2]]; P.push({ a, b, r1, r2, m, sy, k, hand, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l2: (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2 || 1e-9 }); };
const mixp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// torso (two keels so it is broader than it is deep)
for (const s of [1, -1]) {
  cone([.50, .905, .085 * s], [.20, .80, .055 * s], .118, .098, jersey, 1, .07);
  cone([.20, .80, .055 * s], [-.02, .775, .06 * s], .098, .112, jersey, 1, .07);
  cone([-.015, .79, .075 * s], [-.09, .80, .085 * s], .112, .098, shorts, 1, .05);
  cone([.53, .965, .06 * s], [.60, .95, .185 * s], .075, .072, jersey, 1, .05);
}
cone([.60, .955, .0], [.755, 1.035, .0], .07, .054, skin, 1, .03);               // neck
cone([.50, .86, .0], [.56, .87, 0], .115, .10, jersey, 1, .06);                  // chest
cone([.815, 1.085, .0], [.862, 1.080, .0], .097, .080, skin, 1, .03); cone([.885, 1.112, .0], [.895, 1.108, 0], .052, .046, skin, 1, .03);            // skull to jaw
cone([.895, 1.018, 0], [.918, 1.022, 0], .046, .036, skin, 1, .03);                  // chin
cone([.938, 1.098, 0], [.962, 1.073, 0], .011, .015, skin, 1, .014); cone([.945, 1.040, 0], [.950, 1.040, 0], .013, .011, skin, 1, .014);                // nose
for (const s of [1, -1]) cone([.812, 1.060, .095 * s], [.803, 1.085, .101 * s], .014, .020, skin, 1, .008);
cone([.765, 1.115, 0], [.835, 1.145, 0], .088, .076, hair, 1, .02); cone([.835, 1.15, 0], [.875, 1.155, 0], .072, .045, hair, 1, .02);
// reaching arm
const sh = [.605, .955, .195], el = [.895, 1.055, .235], wr = [1.145, 1.125, .185];
cone(mixp(sh, el, -.02), mixp(sh, el, .62), .078, .068, jersey, 1, .035);
cone(mixp(sh, el, .60), mixp(sh, el, .68), .071, .071, gold, 1, .006);
cone(mixp(sh, el, .3), el, .052, .041, skin, 1, .02);
cone(mixp(el, wr, .0), mixp(el, wr, .45), .041, .045, skin, 1, .02);
cone(mixp(el, wr, .4), wr, .042, .0265, skin, 1, .02);
// trailing arm, braced for the ground
const sh2 = [.57, .925, -.2], el2 = [.60, .80, -.46], wr2 = [.80, .70, -.54];
cone(mixp(sh2, el2, -.02), mixp(sh2, el2, .62), .078, .066, jersey, 1, .035);
cone(mixp(sh2, el2, .60), mixp(sh2, el2, .68), .069, .069, gold, 1, .006);
cone(mixp(sh2, el2, .3), el2, .05, .04, skin, 1, .02);
cone(el2, mixp(el2, wr2, .4), .04, .043, skin, 1, .02); cone(mixp(el2, wr2, .35), wr2, .041, .026, skin, 1, .02);
cone(wr2, [.88, .665, -.555], .028, .036, skin, .7, .02);
for (let i = 0; i < 4; i++) cone([.885, .665, -.585 + i * .021], [.96, .655 - .004 * i, -.60 + i * .032], .0105, .008, skin, 1, .01);
cone([.84, .67, -.53], [.885, .655, -.485], .0125, .009, skin, 1, .012);
// legs
const leg = (hip, knee, ank, toe, s) => {
  cone(hip, mixp(hip, knee, .62), .105, .098, shorts, 1, .05); cone(mixp(hip, knee, .60), mixp(hip, knee, .655), .101, .102, gold, 1, .006);
  cone(mixp(hip, knee, .35), knee, .078, .054, skin, 1, .02); cone(knee, mixp(knee, ank, .35), .053, .058, skin, 1, .03);
  cone(mixp(knee, ank, .3), mixp(knee, ank, .52), .058, .049, skin, 1, .025);
  cone(mixp(knee, ank, .5), mixp(knee, ank, .55), .052, .051, gold, 1, .005);
  cone(mixp(knee, ank, .5), ank, .05, .036, sock, 1, .02);
  cone(mixp(ank, toe, -.22), mixp(ank, toe, .45), .041, .04, shoe, 1, .02); cone(mixp(ank, toe, .4), toe, .041, .028, shoe, 1, .02);
};
export const ankle = [-.93, .875, -.165], toe = [-1.10, .70, -.17];
leg([-.07, .785, .095], [-.50, .755, .165], [-.93, .875, .165], [-1.10, .70, .17], 1);
leg([-.07, .78, -.095], [-.46, .625, -.20], [-.79, .86, -.245], [-.985, .80, -.25], -1);
// reaching hand, fingers spread, kept apart so it can be meshed finely
const palm = [1.205, 1.142, .172]; export const tip = [1.352, 1.178, -.158];
cone(mixp(el, wr, .7), wr, .032, .0265, skin, 1, .012, 1); cone(wr, palm, .026, .030, skin, .62, .015, 1); cone([1.18, 1.139, .15], [1.232, 1.15, .142], .021, .017, skin, .7, .014, 1); cone([1.18, 1.137, .195], [1.228, 1.146, .205], .021, .016, skin, .7, .014, 1);
const F = [[[1.235, 1.154, .210], [1.283, 1.163, .222], [1.318, 1.156, .229]], [[1.243, 1.156, .187], [1.303, 1.172, .192], [1.346, 1.168, .195]], [[1.243, 1.157, .162], [1.307, 1.177, .160], [1.352, 1.178, .158]], [[1.236, 1.154, .138], [1.292, 1.172, .128], [1.332, 1.170, .121]]];
for (const [a, b, c] of F) { cone(a, b, .0118, .0102, skin, 1, .009, 1); cone(b, c, .0102, .0074, skin, 1, .004, 1); }
cone([1.175, 1.132, .145], [1.218, 1.118, .108], .0165, .0125, skin, 1, .012, 1); cone([1.218, 1.118, .108], [1.256, 1.124, .084], .0125, .0088, skin, 1, .005, 1);

const one = (c, x, y, z) => { const px = x - c.a[0], py = y - c.a[1], pz = z - c.a[2], t = clamp((px * c.d[0] + py * c.d[1] + pz * c.d[2]) / c.l2), ex = px - c.d[0] * t, ey = (py - c.d[1] * t) / c.sy, ez = pz - c.d[2] * t; return (Math.sqrt(ex * ex + ey * ey + ez * ez) - (c.r1 + (c.r2 - c.r1) * t)) * (c.sy < 1 ? c.sy : 1); };
const BODY = P.filter(c => !c.hand), HAND = P.filter(c => c.hand);
function field(S, x, y, z) { let d = 1; for (let i = 0; i < S.length; i++) { const e = one(S[i], x, y, z); if (e > d + .12) continue; const k = S[i].k, q = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - q * q * k * .25; } return d; }
function matAt(S, x, y, z) { let d = 9, m = 0; for (const c of S) { const e = one(c, x, y, z) - (c.m === gold ? .006 : 0); if (e < d) { d = e; m = c.m; } } return m; }
const grad = (S, x, y, z, e = .004) => { const a = field(S, x + e, y, z) - field(S, x - e, y, z), b = field(S, x, y + e, z) - field(S, x, y - e, z), c = field(S, x, y, z + e) - field(S, x, y, z - e), l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; };

/** Naive surface nets over a box, skipping empty blocks. */
function mesh(S, lo, hi, h) {
  const n = lo.map((v, i) => Math.ceil((hi[i] - v) / h) + 1), [nx, ny, nz] = n, g = new Float32Array(nx * ny * nz).fill(1), B = 6, id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) {
    const c = field(S, lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h); if (Math.abs(c) > B * h * 1.25 + .02) { if (c < 0) for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) g[id(a, b, c2)] = -1; continue; }
    for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) g[id(a, b, c2)] = field(S, lo[0] + a * h, lo[1] + b * h, lo[2] + c2 * h);
  }
  const v = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], C = []; for (let c = 0; c < 8; c++) C.push([c & 1, c >> 1 & 1, c >> 2 & 1]);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let neg = 0; const f = C.map(([a, b, c]) => { const q = g[id(i + a, j + b, k + c)]; if (q < 0) neg++; return q; }); if (!neg || neg === 8) continue;
    let x = 0, y = 0, z = 0, m = 0; for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) { const b = a | bit; if (b === a || (f[a] < 0) === (f[b] < 0)) continue; const t = f[a] / (f[a] - f[b]); x += C[a][0] + (C[b][0] - C[a][0]) * t; y += C[a][1] + (C[b][1] - C[a][1]) * t; z += C[a][2] + (C[b][2] - C[a][2]) * t; m++; }
    v[id(i, j, k)] = pos.length / 3; pos.push(lo[0] + (i + x / m) * h, lo[1] + (j + y / m) * h, lo[2] + (k + z / m) * h);
  }
  const st = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = id(i, j, k), s = g[o] < 0; for (let ax = 0; ax < 3; ax++) { if (s === g[o + st[ax]] < 0) continue; const u = st[(ax + 1) % 3], w = st[(ax + 2) % 3], a = v[o], b = v[o - u], c = v[o - u - w], d = v[o - w]; if (a < 0 || b < 0 || c < 0 || d < 0) continue; s ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c); } }
  const N = pos.length / 3, nor = new Float32Array(N * 3), mat = new Float32Array(N); for (let i = 0; i < N; i++) { const q = pos.slice(i * 3, i * 3 + 3); nor.set(grad(S, ...q), i * 3); mat[i] = matAt(S, ...q); }
  return { pos: new Float32Array(pos), nor, mat, idx: new Uint32Array(idx) };
}
/** Area-weighted points over a mesh. */
function sample(M, n, seed) {
  const R = rng(seed), T = M.idx.length / 3, cdf = new Float32Array(T); let sum = 0; const p = M.pos, q = M.idx;
  for (let i = 0; i < T; i++) { const a = q[i * 3] * 3, b = q[i * 3 + 1] * 3, c = q[i * 3 + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2]; sum += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); cdf[i] = sum; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), mat = new Float32Array(n);
  for (let i = 0; i < n; i++) { const r = R() * sum; let lo = 0, hi = T - 1; while (lo < hi) { const m = lo + hi >> 1; cdf[m] < r ? lo = m + 1 : hi = m; } let u = R(), w = R(); if (u + w > 1) { u = 1 - u; w = 1 - w; } const a = q[lo * 3], b = q[lo * 3 + 1], c = q[lo * 3 + 2]; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = p[a * 3 + k] * (1 - u - w) + p[b * 3 + k] * u + p[c * 3 + k] * w; nor[i * 3 + k] = M.nor[a * 3 + k] * (1 - u - w) + M.nor[b * 3 + k] * u + M.nor[c * 3 + k] * w; } mat[i] = M.mat[a]; }
  return { pos, nor, mat, n };
}
export function build(lite) {
  const body = mesh(BODY, [-1.2, .45, -.34], [1.2, 1.25, .72], lite ? .015 : .0115), hand = mesh(HAND, [1.04, 1.06, -.27], [1.39, 1.23, -.05], .0032);
  return { body, hand, grains: sample(body, lite ? 26000 : 62000, 3), fine: sample(hand, lite ? 8000 : 15000, 7) };
}
