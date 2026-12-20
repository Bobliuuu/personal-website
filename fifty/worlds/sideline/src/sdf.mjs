// Tiny SDF sculpting kit + surface nets. Runs in node only (see bake.mjs); the world loads the result.
export const { abs, max, min, sqrt, hypot, sin, cos, PI, exp, floor } = Math;
export const cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; }, smax = (a, b, k) => -smin(-a, -b, k);
export const sph = (x, y, z, a, r) => hypot(x - a[0], y - a[1], z - a[2]) - r;
export const ell = (x, y, z, c, r) => { x -= c[0]; y -= c[1]; z -= c[2]; const k0 = hypot(x / r[0], y / r[1], z / r[2]), k1 = hypot(x / r[0] ** 2, y / r[1] ** 2, z / r[2] ** 2); return k1 < 1e-9 ? -min(...r) : k0 * (k0 - 1) / k1; };
export const cone = (x, y, z, a, b, r1, r2) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], L = ux * ux + uy * uy + uz * uz, t = cl((px * ux + py * uy + pz * uz) / L); return hypot(px - ux * t, py - uy * t, pz - uz * t) - mix(r1, r2, t); };
export const box = (x, y, z, c, b, r = 0) => { const X = abs(x - c[0]) - b[0] + r, Y = abs(y - c[1]) - b[1] + r, Z = abs(z - c[2]) - b[2] + r; return hypot(max(X, 0), max(Y, 0), max(Z, 0)) + min(max(X, Y, Z), 0) - r; };
export const cyl = (x, y, z, c, R, h, r = 0) => { const X = hypot(x - c[0], z - c[2]) - R + r, Y = abs(y - c[1]) - h + r; return hypot(max(X, 0), max(Y, 0)) + min(max(X, Y), 0) - r; };
export const tor = (x, y, z, c, R, r) => hypot(hypot(x - c[0], z - c[2]) - R, y - c[1]) - r;
export const rot = (a, b, t) => { const c = cos(t), s = sin(t); return [a * c - b * s, a * s + b * c]; };
const hh = (i, j, k) => { let n = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
export const noise = (x, y, z) => { const i = floor(x), j = floor(y), k = floor(z); let f = x - i, g = y - j, h = z - k; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); h = h * h * (3 - 2 * h); const L = (a, b, t) => a + (b - a) * t; return L(L(L(hh(i, j, k), hh(i + 1, j, k), f), L(hh(i, j + 1, k), hh(i + 1, j + 1, k), f), g), L(L(hh(i, j, k + 1), hh(i + 1, j, k + 1), f), L(hh(i, j + 1, k + 1), hh(i + 1, j + 1, k + 1), f), g), h); };
export const ridge = n => { const r = 1 - abs(2 * n - 1); return r * r; };

/** Surface nets. f: sdf, lo/hi bounds, h cell. Coarse blocks far from the surface are skipped. */
export function nets(f, lo, hi, h) {
  const N = lo.map((a, i) => Math.ceil((hi[i] - a) / h) + 1), [X, Y, Z] = N, at = (i, j, k) => i + X * (j + Y * k), F = new Float32Array(X * Y * Z).fill(1), B = 6, R = B * h * .5 * 1.74 * 1.5 + h * 2;
  for (let k = 0; k < Z; k += B) for (let j = 0; j < Y; j += B) for (let i = 0; i < X; i += B) {
    const d = f(lo[0] + (i + B / 2) * h, lo[1] + (j + B / 2) * h, lo[2] + (k + B / 2) * h), far = abs(d) > R, a = min(i + B, X), b = min(j + B, Y), c = min(k + B, Z);
    for (let w = k; w < c; w++) for (let v = j; v < b; v++) for (let u = i; u < a; u++) F[at(u, v, w)] = far ? d : f(lo[0] + u * h, lo[1] + v * h, lo[2] + w * h); }
  const id = new Int32Array(X * Y * Z).fill(-1), P = [], I = [];
  for (let k = 0; k < Z - 1; k++) for (let j = 0; j < Y - 1; j++) for (let i = 0; i < X - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0; const c = []; let s = 0; for (let q = 0; q < 8; q++) { const v = F[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; c.push(v); if (v < 0) s++; } if (!s || s === 8) continue;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) if (!(a & b)) { const u = c[a], v = c[a | b]; if (u < 0 !== v < 0) { const t = u / (u - v); n++; x += (a & 1) + (b === 1 ? t : 0); y += (a >> 1 & 1) + (b === 2 ? t : 0); z += (a >> 2) + (b === 4 ? t : 0); } }
    id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / n) * h, lo[1] + (j + y / n) * h, lo[2] + (k + z / n) * h); }
  const q = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < Z - 1; k++) for (let j = 1; j < Y - 1; j++) for (let i = 1; i < X - 1; i++) { const s = F[at(i, j, k)] < 0;
    if (s !== F[at(i + 1, j, k)] < 0) q(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
    if (s !== F[at(i, j + 1, k)] < 0) q(id[at(i - 1, j, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
    if (s !== F[at(i, j, k + 1)] < 0) q(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s); }
  const NN = new Float32Array(P.length), e = h * .6; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e); const l = hypot(a, b, c) || 1; NN[i] = a / l; NN[i + 1] = b / l; NN[i + 2] = c / l; }
  return { P: new Float32Array(P), N: NN, I: new Uint32Array(I) };
}

/** parts: [{f, col, h, lo, hi, w?(x,y,z)->[[bone,weight]..], own?}] -> one merged model with baked AO. */
export function model(parts, { ao = .02, all } = {}) {
  const ms = parts.map(p => nets(p.f, p.lo, p.hi, p.h)), U = all || ((x, y, z) => { let d = 9; for (const p of parts) { const o = 1e-4; if (x > p.lo[0] - .1 && y > p.lo[1] - .1 && z > p.lo[2] - .1 && x < p.hi[0] + .1 && y < p.hi[1] + .1 && z < p.hi[2] + .1) d = min(d, p.f(x, y, z) + o); } return d; });
  const nv = ms.reduce((s, m) => s + m.P.length / 3, 0), ni = ms.reduce((s, m) => s + m.I.length, 0), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), A = new Float32Array(nv), C = new Float32Array(nv), SI = new Uint8Array(nv * 4), SW = new Uint8Array(nv * 4), I = new Uint32Array(ni); let v = 0, o = 0, skin = false;
  ms.forEach((m, q) => { const p = parts[q]; for (const i of m.I) I[o++] = i + v;
    for (let i = 0; i < m.P.length / 3; i++, v++) { const x = m.P[i * 3], y = m.P[i * 3 + 1], z = m.P[i * 3 + 2], a = m.N[i * 3], b = m.N[i * 3 + 1], c = m.N[i * 3 + 2]; P.set([x, y, z], v * 3); N.set([a, b, c], v * 3); C[v] = typeof p.col === 'function' ? p.col(x, y, z) : p.col;
      let s = 0, w = .62; for (let t = 1; t < 6; t++) { const r = ao * t * (1 + t * .35); s += w * cl((r - U(x + a * r, y + b * r, z + c * r)) / r, 0, 1); w *= .68; } A[v] = cl(1 - s * .72);
      if (p.w) { skin = true; const W = p.w(x, y, z).sort((g, h) => h[1] - g[1]).slice(0, 4), T = W.reduce((s, g) => s + g[1], 0); let left = 255; W.forEach(([bn, ww], t) => { const u = t === W.length - 1 ? left : Math.min(left, Math.round(ww / T * 255)); SI[v * 4 + t] = bn; SW[v * 4 + t] = u; left -= u; }); } } });
  return { P, N, A, C, SI, SW, I, skin };
}
