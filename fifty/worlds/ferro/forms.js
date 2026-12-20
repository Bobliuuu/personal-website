import { rng } from '/shared/kit.js';
// Every formation is a list of peaks: [x, z, height, radius, body radius, body weight, tag]
const line = (pts, st) => { const o = []; let c = 0; for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [x, y] = pts[i], L = Math.hypot(x - a, y - b); while (c < L) { o.push([a + (x - a) * c / L, b + (y - b) * c / L, (x - a) / L, (y - b) / L]); c += st; } c -= L; } return o; };
const arc = (cx, cy, rx, ry, a, b, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const t = (a + (b - a) * i / n) * Math.PI / 180; return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)]; });
// my own single-line capitals, 2 units tall, y down
const G = {
  J: [1.15, [[[1.15, 0], [1.15, 1.35], ...arc(.6, 1.42, .55, .58, 0, 168)]]],
  E: [1.12, [[[0, 0], [0, 2]], [[.2, 0], [1.12, 0]], [[.2, .98], [.95, .98]], [[.2, 2], [1.12, 2]]]],
  R: [1.2, [[[0, 0], [0, 2]], [[.2, 0], [.6, 0], ...arc(.62, .52, .56, .52, -90, 90, 18), [.2, 1.04]], [[.58, 1.2], [1.2, 2]]]],
  Y: [1.36, [[[0, 0], [.68, 1.0]], [[1.36, 0], [.78, .85]], [[.68, 1.15], [.68, 2]]]],
  Z: [1.3, [[[0, 0], [1.28, 0]], [[1.2, .18], [.06, 1.84]], [[0, 2], [1.3, 2]]]],
  H: [1.3, [[[0, 0], [0, 2]], [[1.3, 0], [1.3, 2]], [[.2, 1], [1.15, 1]]]],
  U: [1.3, [[[0, 0], [0, 1.36], ...arc(.65, 1.36, .65, .64, 180, 0, 22), [1.3, 0]]]],
};
export function word(rows, s = 1) {
  const P = [], R = rng(8), st = .205; const lead = 2.75;
  rows.forEach((w, j) => { const gap = .5; let W = -gap; for (const c of w) W += c === ' ' ? .62 : G[c][0] + gap; let x = -W / 2; const z0 = (j - (rows.length - 1) / 2) * lead - 1;
    for (const c of w) { if (c === ' ') { x += .62; continue; } const [gw, ss] = G[c]; for (const l of ss) { const q = line(l, st); q.forEach(([a, b, dx, dy], i) => { const px = (x + a) * s, pz = (z0 + b) * s; P.push([px, pz, (.50 + .07 * Math.sin(i * 1.9)) * s, .20 * s, .165 * s, .95, x + a]); for (const k of [-1, 1]) P.push([px + (-dy * k * .135 + dx * .1) * s, pz + (dx * k * .135 + dy * .1) * s, (.17 + R() * .07) * s, .105 * s, .10 * s, .25, x + a]); }); } x += gw + gap; } });
  return P;
}
export const hex = (cx, cz, rad, sp, hf, ex = {}) => { const P = []; for (let j = -24; j <= 24; j++) for (let i = -24; i <= 24; i++) { const x = (i + (j & 1) * .5) * sp, z = j * sp * .866, d = Math.hypot(x, z); if (d < rad) P.push([cx + x, cz + z, hf(d / rad, Math.atan2(z, x)), sp * .66, sp * .8, .62, ex.tag ?? 0, d / rad]); } return P; };
export const spiral = (cx, cz, n, rad, hf, tag) => Array.from({ length: n }, (_, i) => { const t = Math.sqrt((i + .4) / n), a = i * 2.399963; const sp = rad * 1.85 / Math.sqrt(n); return [cx + Math.cos(a) * t * rad, cz + Math.sin(a) * t * rad, hf(t, a), sp * .64, sp * .75, .66, tag, t]; });
export const rings = (cx, cz, rs, sp, hf, tag = 0) => { const P = []; rs.forEach((r, j) => { const n = r < .01 ? 1 : Math.round(2 * Math.PI * r / sp); for (let i = 0; i < n; i++) { const a = (i + (j & 1) * .5) / n * Math.PI * 2; P.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r, hf(j, a), sp * .62, sp * .75, .75, tag, j]); } }); return P; };
