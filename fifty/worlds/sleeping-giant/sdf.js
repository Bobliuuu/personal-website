// The giant, as arithmetic. Metres. It lies on its side along x, head at -x, facing +z.
const sq = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max;
export const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { x -= cx; y -= cy; z -= cz; const k0 = sq((x / rx) ** 2 + (y / ry) ** 2 + (z / rz) ** 2), k1 = sq((x / rx / rx) ** 2 + (y / ry / ry) ** 2 + (z / rz / rz) ** 2); return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1; };
const cap = (x, y, z, ax, ay, az, bx, by, bz, r, q = r) => { const dx = bx - ax, dy = by - ay, dz = bz - az, t = cl(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / (dx * dx + dy * dy + dz * dz)); return sq((x - ax - dx * t) ** 2 + (y - ay - dy * t) ** 2 + (z - az - dz * t) ** 2) - mix(r, q, t); };
const sph = (x, y, z, a, b, c, r) => sq((x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2) - r;
const hs = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n); };
export const noise = (x, y, z = 0) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = x - i, b = y - j, c = z - k; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); c = c * c * (3 - 2 * c); return mix(mix(mix(hs(i, j, k), hs(i + 1, j, k), a), mix(hs(i, j + 1, k), hs(i + 1, j + 1, k), a), b), mix(mix(hs(i, j, k + 1), hs(i + 1, j, k + 1), a), mix(hs(i, j + 1, k + 1), hs(i + 1, j + 1, k + 1), a), b), c); };
// the head has its own axes: s toward the upper ear, u toward the crown, f out of the face
export const HC = [-146, 33, 8]; const nrm = v => { const l = Math.hypot(...v); return v.map(q => q / l); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const FU = nrm([-.74, .66, -.10]); const f0 = [.16, .30, .94], d0 = f0[0] * FU[0] + f0[1] * FU[1] + f0[2] * FU[2]; export const FF = nrm(f0.map((v, i) => v - FU[i] * d0)); export const FS = cr(FU, FF);
export const toHead = (x, y, z) => { x -= HC[0]; y -= HC[1]; z -= HC[2]; return [x * FS[0] + y * FS[1] + z * FS[2], x * FU[0] + y * FU[1] + z * FU[2], x * FF[0] + y * FF[1] + z * FF[2]]; };
export const fromHead = (s, u, f) => [0, 1, 2].map(i => HC[i] + FS[i] * s + FU[i] * u + FF[i] * f);
export const EYE = [8.2, 1.0, 13.6], EYER = 6.0;
export function head(x, y, z) {
  const [s, u, f] = toHead(x, y, z), a = abs(s); if (s * s + u * u + f * f > 4900) return sq(s * s + u * u + f * f) - 45;
  let d = ell(s, u, f, 0, 4, -3, 20, 24, 21); d = smin(d, ell(s, u, f, 0, -12, 3, 16.5, 15, 15.5), 9);
  d = smin(d, sph(a, u, f, 10.6, -8.2, 11.6, 7.2), 5);
  d = smax(d, -sph(a, u, f, 8.2, 1.4, 21.4, 5.6), 4.5);
  d = smin(d, cap(a, u, f, 2.8, 7.4, 18.6, 13.5, 7.0, 12.4, 3.1, 2.3), 3.2);
  if (s < 0) d = smin(d, sph(a, u, f, ...EYE, EYER), 1.4); else d = smax(d, -sph(s, u, f, EYE[0], EYE[1], EYE[2] + .6, EYER + .75), .8);
  d = smin(d, cap(s, u, f, 0, 6.5, 17.6, 0, -5.2, 24.6, 2.7, 4.7), 2.6); d = smin(d, sph(a, u, f, 3.9, -6.3, 21.0, 3.1), 1.6); d = smax(d, -sph(a, u, f, 1.9, -9.2, 23.4, 1.15), 1);
  const my = -14.6 + a * a * .030, mz = 19.2 - a * a * .052; // a closed mouth that is nearly smiling
  if (a < 11) { d = smin(d, sq((u - my - 1.7) ** 2 + (f - mz + .9) ** 2) - 1.9 * (1 - a * .045), 1.4); d = smin(d, sq((u - my + 1.9) ** 2 + (f - mz + 1.1) ** 2) - 2.15 * (1 - a * .06), 1.4); d = smax(d, -(sq((u - my) ** 2 * 1.6 + (f - mz - .9) ** 2 * .5) - cl(1.2 - a * .06)), .7); }
  d = smax(d, -sph(a, u, f, 9.6, -12.4, 17.2, 1.4), 2);
  if (s < 0 && f > 12) { const ly = EYE[1] - 1.7 + (a - EYE[0]) ** 2 * .045; d = smax(d, -(sq((u - ly) ** 2 + max(0, abs(a - EYE[0]) - 4.6) ** 2) - .75), .7); }
  { const e = ell(a, u, f, 20.4, 0, -4.5, 3.2, 8.4, 5.6), i = ell(a, u, f, 23.2, 1.0, -3.4, 2.9, 6.0, 3.7); d = smin(d, smax(e, -i, 1.2), 2.0); if (s > 0) d = smax(d, -cap(s, u, f, 24, -.4, -3.4, 12, -.4, -3.4, 1.9, 1.5), 1); }
  { const w = Math.sin(s * 1.15 + Math.sin(u * .22 + s * .12) * 2.2) * .55 + Math.sin(s * 2.7 + u * .3) * .2; let b = smin(cap(a, u, f, 15.5, -6, 2, 10, -20, 9, 4.5, 8), cap(s, u, f, 0, -24, 12, -2, -42, 13, 11.5, 3.5), 8); b = smin(b, cap(a, u, f, 2.5, -10.9, 21.4, 11.5, -16, 13.8, 1.9, 2.6), 1.8); d = smin(d, b + w * ss(-9, -20, u), 2.2); }
  return d;
}
export function body(x, y, z) {
  let d = ell(x, y, z, -60, 25, -8, 50, 38, 28); d = smin(d, ell(x, y, z, 30, 22, -10, 38, 34, 28), 26); d = smin(d, sph(x, y, z, -88, 49, -6, 17), 14);
  d = smin(d, cap(x, y, z, -96, 30, -4, -128, 27, 2, 16, 14), 10);
  d = smin(d, cap(x, y, z, -96, 6, 6, -172, 5, 22, 13, 10), 7); // the arm it sleeps on
  d = smin(d, smin(cap(x, y, z, -87, 50, 4, -62, 25, 43, 14, 10.5), cap(x, y, z, -62, 25, 43, -104, 10, 58, 10.5, 6.6), 4), 5);
  let h = ell(x, y, z, -117, 7.5, 61, 14.5, 6.6, 13.5); for (let i = 0; i < 4; i++) { const zz = 50.5 + i * 6.6, l = [0, 3.6, 3, -1.5][i], z1 = zz + (i - 1.5) * 1.6; h = smin(h, smin(cap(x, y, z, -126, 8.6, zz, -138 - l, 9.6, z1, 3.7, 3.3), cap(x, y, z, -138 - l, 9.6, z1, -147 - l, 3.5, zz + (i - 1.5) * 2.1, 3.3, 2.7), 1.2), 1.8); }
  h = smin(h, smin(cap(x, y, z, -113, 9, 50, -124, 10, 43, 4.4, 3.8), cap(x, y, z, -124, 10, 43, -134, 5.5, 41, 3.8, 3), 1.5), 3); d = smin(d, h, 3.5);
  let l = smin(cap(x, y, z, 34, 34, -6, 96, 28, 42, 21, 15), cap(x, y, z, 96, 28, 42, 152, 13, 6, 14.5, 9), 6); l = smin(l, smin(cap(x, y, z, 32, 10, 2, 88, 8, 10, 18, 13), cap(x, y, z, 88, 8, 10, 146, 5, -16, 13, 9), 8), 9);
  let ft = cap(x, y, z, 154, 13, 4, 163, 11, 30, 8.2, 6.4); for (let i = 0; i < 5; i++) ft = smin(ft, sph(x, y, z, 161.5 - i * .5, 14.5 - i * 2.9, 36.5 - i, i ? 2.2 : 3.1), 1.2); ft = smin(ft, cap(x, y, z, 148, 6, -18, 158, 5, 10, 8, 6), 3);
  const q = ss(2, 22, x) * ss(156, 140, x), fold = Math.sin(x * .11 + z * .16 + Math.sin(z * .07) * 2) * 1.2 + Math.sin(x * .31 - z * .13 + y * .1) * .45; l -= q * (2.2 + fold * .8); d = smin(d, l, 16); // the quilt, then its turned-down edge
  d -= ss(8, 20, x) * ss(156, 138, x) * .8 + Math.exp(-(((x - 7 - Math.sin(y * .12 + z * .1) * 1.5) / 4.2) ** 2)) * 2.6; return smin(d, ft, 3.5);
}
/** Ground without the giant on it. */
export function land(x, z) { const n = noise(x * .011 + 4, z * .011 + 9) * .6 + noise(x * .027, z * .027 + 3) * .28 + noise(x * .07, z * .07) * .1, far = ss(150, 420, Math.hypot(x * .8, z)); const h = (n - .5) * (15 + far * 70) + far * 16; return mix(h, (h + 3) * .35 - 1, ss(110, 20, Math.hypot(max(0, abs(x) - 150), z - 12))); }
const rough = (x, y, z) => (noise(x * .09, y * .09, z * .09) - .5) * 1.5 + (noise(x * .23, y * .23, z * .23) - .5) * .6;
export function giant(x, y, z) { const a = body(x, y, z), r = rough(x, y, z); if (x > -88) return a + r; const b = head(x, y, z), w = ss(26, 34, Math.hypot(x - HC[0], y - HC[1], z - HC[2])); return smin(a + r, b + r * w * .6, 3.5); }
export function ground(x, z) { let h = land(x, z); if (abs(x) > 235 || z > 130 || z < -80) return h; for (let i = 0; i < 2; i++) { const d = giant(x, h, z), k = 17; if (d < k) h += k * .22 * cl(1 - max(d, 0) / k) ** 2 * (i ? .3 : 1); } return h; }
/** Where a raindrop would land. */
export function top(x, z) { const g = ground(x, z); let y = 82; for (let i = 0; i < 90 && y > g; i++) { const d = giant(x, y, z); if (d < .04) return y; y -= max(d * .7, .05); } return g; }
export function normal(x, y, z, e = .5) { const f = giant(x, y, z) > .4 ? (a, b, c) => b - ground(a, c) : giant; const n = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...n) || 1; return n.map(v => v / l); }
