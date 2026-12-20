// A tiny 16-bit graphics chip: framebuffer, ordered dither, bitmap font, and a capsule rasteriser that pre-renders sprites.
export const C = h => (0xff000000 | ((h & 255) << 16) | (h & 0xff00) | (h >> 16 & 255)) >>> 0;
const un = c => [c & 255, c >> 8 & 255, c >> 16 & 255];
export const mix = (a, b, t) => { const p = un(a), q = un(b); return (0xff000000 | Math.round(p[2] + (q[2] - p[2]) * t) << 16 | Math.round(p[1] + (q[1] - p[1]) * t) << 8 | Math.round(p[0] + (q[0] - p[0]) * t)) >>> 0; };
export const mul = (a, r, g, b) => { const p = un(a); return (0xff000000 | Math.min(255, p[2] * b) << 16 | Math.min(255, p[1] * g) << 8 | Math.min(255, p[0] * r)) >>> 0; };
export const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
export const bay = (x, y) => BAY[(y & 3) * 4 + (x & 3)];
export const h2 = (x, y) => { let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export const ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
export const fb = (x, y) => ns(x, y) * .5 + ns(x * 2.1 + 7, y * 2.1) * .28 + ns(x * 4.3, y * 4.3 + 3) * .15 + ns(x * 9, y * 9) * .07;
/** 4-step colour ramp, dark to light. */
export const R4 = (...h) => h.map(C);
const F = {}; {
  const T = '0000000000,00005F0000,0007000700,147F147F14,242A7F2A12,2313086462,3649562050,0000070000,001C224100,0041221C00,2A1C7F1C2A,08083E0808,0050300000,0008080800,0060600000,2010080402,3E5149453E,00427F4000,7249494946,21414D4D33,1814127F10,2745454539,3C4A494931,4121110907,3649494936,464949291E,0036360000,0056360000,0008142241,0014141414,0041221408,0201590906,3E415D594E,7C1211127C,7F49494936,3E41414122,7F4141413E,7F49494941,7F09090901,3E41415173,7F0808087F,00417F4100,2040413F01,7F08142241,7F40404040,7F021C027F,7F0408107F,3E4141413E,7F09090906,3E4151215E,7F09192946,2649494932,03017F0103,3F4040403F,1F2040201F,3F4038403F,6314081463,0304780403,6159494D43,007F414100,0204081020,0041417F00,0402010204,4040404040,0003070800,2054547840,7F28444438,3844444428,384444287F,3854545418,00087E0902,18A4A49C78,7F08040478,00447D4000,2040403D00,7F10284400,00417F4000,7C04780478,7C08040478,3844444438,FC18242418,18242418FC,7C08040408,4854545424,04043F4424,3C4040207C,1C2040201C,3C4030403C,4428102844,4C9090907C,4464544C44,0008364100,0000770000,0041360800,0201020402'.split(',');
  T.forEach((s, i) => { let c = s.match(/../g).map(v => parseInt(v, 16)); if (i === 0) c = [0, 0, 0]; else { while (c.length > 1 && !c[0]) c.shift(); while (c.length > 1 && !c.at(-1)) c.pop(); } F[String.fromCharCode(32 + i)] = c; });
  Object.assign(F, { '×': [0x28, 0x10, 0x28], '·': [0, 0x08, 0], 'é': [0x38, 0x54, 0x56, 0x55, 0x18], '–': [8, 8, 8, 8], '’': [7], '★': [0x48, 0x3C, 0x1F, 0x3C, 0x48], '▶': [0x7F, 0x3E, 0x1C, 8], '◀': [8, 0x1C, 0x3E, 0x7F], '▲': [0x10, 0x1C, 0x1F, 0x1C, 0x10], '●': [0x1C, 0x3E, 0x3E, 0x3E, 0x1C] });
}
const gl = ch => F[ch] || F['?'];
export const tw = (s, sc = 1) => { let w = 0; for (const c of s) w += gl(c).length + 1; return (w - 1) * sc; };
export function wrap(s, w) { const L = []; let l = ''; for (const k of s.split(' ')) { const n = l ? l + ' ' + k : k; if (tw(n) > w && l) { L.push(l); l = k; } else l = n; } L.push(l); return L; }

export class Pix {
  constructor(w, h) { this.w = w; this.h = h; this.b = new Uint32Array(w * h); }
  clear(c = 0) { this.b.fill(c); return this; }
  px(x, y, c) { x |= 0; y |= 0; if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.b[y * this.w + x] = c; }
  get(x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.b[(y | 0) * this.w + (x | 0)] : 0; }
  rect(x, y, w, h, c) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); const x1 = Math.min(this.w, x + w), y1 = Math.min(this.h, y + h); x = Math.max(0, x); for (let j = Math.max(0, y); j < y1; j++) if (x1 > x) this.b.fill(c, j * this.w + x, j * this.w + x1); return this; }
  box(x, y, w, h, c) { this.rect(x, y, w, 1, c).rect(x, y + h - 1, w, 1, c).rect(x, y, 1, h, c).rect(x + w - 1, y, 1, h, c); return this; }
  /** Checkerboard-ish blend: k of the pixels take c. */
  veil(x, y, w, h, c, k = .5) { x |= 0; y |= 0; for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) if (bay(i, j) < k) this.b[j * this.w + i] = c; return this; }
  shade(x, y, w, h, c, k = .6) { x |= 0; y |= 0; for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) { const o = j * this.w + i; this.b[o] = mix(this.b[o], c, k); } return this; }
  grad(x, y, w, h, cols, fn) { const n = cols.length - 1; for (let j = Math.max(0, y | 0); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x | 0); i < Math.min(this.w, x + w); i++) { let t = (j - y) / h; if (fn) t = fn(t, i, j); const q = Math.max(0, Math.min(n, t * n)), k = Math.min(n, Math.floor(q) + (q % 1 > bay(i, j) ? 1 : 0)); this.b[j * this.w + i] = cols[k]; } return this; }
  ell(x, y, rx, ry, c, k = 2) { for (let j = Math.floor(y - ry); j <= y + ry; j++) for (let i = Math.floor(x - rx); i <= x + rx; i++) if (((i + .5 - x) / rx) ** 2 + ((j + .5 - y) / ry) ** 2 <= 1 && (k > 1 || bay(i, j) < k)) this.px(i, j, c); return this; }
  line(x0, y0, x1, y1, c, w = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) { const x = Math.round(x0 + (x1 - x0) * i / n), y = Math.round(y0 + (y1 - y0) * i / n); w === 1 ? this.px(x, y, c) : this.rect(x - (w >> 1), y - (w >> 1), w, w, c); } return this; }
  poly(P, c) { let y0 = Math.min(...P.map(p => p[1])) | 0, y1 = Math.max(...P.map(p => p[1])); for (let y = Math.max(0, y0); y <= Math.min(y1, this.h - 1); y++) { const X = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], Y = y + .5; if ((a[1] <= Y) !== (b[1] <= Y)) X.push(a[0] + (Y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); } X.sort((a, b) => a - b); for (let i = 0; i + 1 < X.length; i += 2) this.rect(Math.round(X[i]), y, Math.round(X[i + 1]) - Math.round(X[i]), 1, c); } return this; }
  text(s, x, y, c, o = {}) {
    const k = o.k || 1, w = tw(s, k) + (o.bold ? k : 0); if (o.al === 1) x -= w / 2; else if (o.al === 2) x -= w; x = Math.round(x); y = Math.round(y);
    const put = (X, Y, q) => { let cx = X; for (const ch of s) { const g = gl(ch); for (let i = 0; i < g.length; i++) for (let j = 0; j < 8; j++) if (g[i] >> j & 1) this.rect(cx + i * k, Y + j * k, o.bold ? 2 * k : k, k, q); cx += (g.length + 1) * k; } };
    if (o.out) for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) put(x + a * k, y + b * k, o.out); if (o.sh) put(x + k, y + k, o.sh); put(x, y, c); return w;
  }
  para(s, x, y, w, c, o = {}) { const L = wrap(s, w); let n = o.n ?? 1e9; L.forEach((l, i) => { if (n > 0) this.text(l.slice(0, n), x, y + i * (o.lh || 10), c, o); n -= l.length; }); return L.length * (o.lh || 10); }
  blit(s, x, y, o = {}) {
    const k = o.k || 1, w = Math.round(s.w * k), h = Math.round(s.h * k); x = Math.round(x); y = Math.round(y);
    for (let j = Math.max(0, -y); j < h && y + j < this.h; j++) { const sj = Math.min(s.h - 1, j / k | 0) * s.w; for (let i = Math.max(0, -x); i < w && x + i < this.w; i++) { let si = Math.min(s.w - 1, i / k | 0); if (o.flip) si = s.w - 1 - si; const c = s.b[sj + si]; if (c) this.b[(y + j) * this.w + x + i] = o.col || c; } } return this;
  }
  /** 1px outline around everything opaque. */
  outline(c) { const { w, h, b } = this, n = b.slice(); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (!b[i] && ((x && b[i - 1]) || (x < w - 1 && b[i + 1]) || (y && b[i - w]) || (y < h - 1 && b[i + w]))) n[i] = c; } this.b = n; return this; }
  mosaic(n) { if (n < 2) return; n |= 0; for (let y = 0; y < this.h; y += n) for (let x = 0; x < this.w; x += n) this.rect(x, y, n, n, this.b[Math.min(this.h - 1, y + (n >> 1)) * this.w + Math.min(this.w - 1, x + (n >> 1))]); }
}
const mc = typeof document === 'undefined' ? null : document.createElement('canvas'), mg = mc?.getContext('2d', { willReadFrequently: true });
/** Big lettering: a webfont thresholded to pixels, then painted like a title screen. */
export function letters(text, size, o = {}) {
  const f = `${size}px ${o.font || 'Bungee'}`; mg.font = f; const sk = o.skew || 0, pad = 8, w = Math.ceil(mg.measureText(text).width * (o.sx || 1) + size * sk) + pad * 2, h = Math.ceil(size * .78) + pad * 2 + (o.ex || 3); mc.width = w; mc.height = h;
  mg.font = f; mg.fillStyle = '#fff'; mg.setTransform(o.sx || 1, 0, -sk, 1, pad + size * sk * .75, pad + Math.ceil(size * .735)); mg.fillText(text, 0, 0); const d = mg.getImageData(0, 0, w, h).data, P = new Pix(w, h), on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 120, n = o.ramp.length - 1, y0 = pad, y1 = pad + size * .74, ex = o.ex ?? 3;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) { for (let e = 1; e <= ex; e++) P.px(x + (o.exx ? e : 0), y + e, o.side); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (on(x, y)) { let t = (y - y0) / (y1 - y0) * n, c = o.ramp[Math.max(0, Math.min(n, Math.floor(t) + (t % 1 > bay(x, y) ? 1 : 0)))]; if (o.hi && (!on(x, y - 1) || !on(x - 1, y))) c = o.hi; else if (o.lo && (!on(x, y + 1) || !on(x + 1, y))) c = o.lo; P.px(x, y, c); }
  if (o.out) P.outline(o.out); if (o.out2) P.outline(o.out2); return P;
}

/* ---------- sprites: swept spheres, lit, quantised, outlined ---------- */
const N = 220, col = new Uint32Array(N * N), dep = new Float32Array(N * N), L = (() => { const v = [-.48, -.66, .58], l = Math.hypot(...v); return v.map(q => q / l); })();
let bx0, by0, bx1, by1;
export const spr = {
  begin() { bx0 = by0 = N; bx1 = by1 = 0; col.fill(0); dep.fill(-1e9); },
  /** Tapered capsule in sprite pixels, y down, z to the viewer, origin at the middle (110, 150). */
  cap(ax, ay, az, ar, bx, by, bz, br, ramp) {
    ax += 110; bx += 110; ay += 150; by += 150; const m = Math.max(ar, br) + 1, x0 = Math.max(1, Math.floor(Math.min(ax, bx) - m)), x1 = Math.min(N - 2, Math.ceil(Math.max(ax, bx) + m)), y0 = Math.max(1, Math.floor(Math.min(ay, by) - m)), y1 = Math.min(N - 2, Math.ceil(Math.max(ay, by) + m)), dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1, n = ramp.length;
    bx0 = Math.min(bx0, x0); bx1 = Math.max(bx1, x1); by0 = Math.min(by0, y0); by1 = Math.max(by1, y1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + .5 - ax, py = y + .5 - ay; let t = (px * dx + py * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const r = ar + (br - ar) * t, ex = px - dx * t, ey = py - dy * t, q = ex * ex + ey * ey; if (q > r * r) continue;
      const nz = Math.sqrt(1 - q / (r * r)), z = az + (bz - az) * t + nz * r, i = y * N + x; if (z < dep[i]) continue; dep[i] = z;
      const s = (ex / r * L[0] + ey / r * L[1] + nz * L[2]) * .62 + .4, k = s * n - .5 + (bay(x, y) - .5) * .42; col[i] = ramp[k < 0 ? 0 : k >= n ? n - 1 : k | 0];
    }
  },
  ball(x, y, z, r, ramp) { this.cap(x, y, z, r, x, y, z, r, ramp); },
  /** A flying disc: thin tilted ellipse with a rim. (nx,ny,nz) is its up axis in screen space. */
  disc(x, y, z, r, nx, ny, nz, ramp) {
    x += 110; y += 150; const ez = Math.max(.16, Math.abs(nz)), a = Math.atan2(ny, nx), ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(r) + 2; bx0 = Math.min(bx0, x - R | 0); bx1 = Math.max(bx1, x + R | 0); by0 = Math.min(by0, y - R | 0); by1 = Math.max(by1, y + R | 0);
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const u = (i * ca + j * sa) / (r * ez), v = (-i * sa + j * ca) / r, q = u * u + v * v; if (q > 1) continue; const X = x + i | 0, Y = y + j | 0; if (X < 1 || Y < 1 || X > N - 2 || Y > N - 2) continue; const o = Y * N + X; if (z + 2 < dep[o]) continue; dep[o] = z + 2; col[o] = ramp[q > .74 ? (u * nx < 0 || ny > 0 && j < 0 ? 3 : 1) : q > .36 && q < .5 ? 1 : j + i < 0 ? 3 : 2]; }
  },
  /** Composite with a dark outline plus soft inner lines where depth jumps. */
  end(P, X, Y, out, flat) {
    const x0 = Math.max(1, bx0 - 1), x1 = Math.min(N - 2, bx1 + 1), y0 = Math.max(1, by0 - 1), y1 = Math.min(N - 2, by1 + 1); X = Math.round(X) - 110; Y = Math.round(Y) - 150; const W = P.w, H = P.h, B = P.b;
    for (let y = y0; y <= y1; y++) { const sy = y + Y; if (sy < 0 || sy >= H) continue; for (let x = x0; x <= x1; x++) { const sx = x + X; if (sx < 0 || sx >= W) continue; const i = y * N + x; let c = col[i]; if (c) { const d = dep[i]; if (flat) c = flat; else if (dep[i - 1] - d > 5 && col[i - 1] || dep[i + 1] - d > 5 && col[i + 1] || dep[i - N] - d > 5 && col[i - N]) c = mix(c, out, .62); B[sy * W + sx] = c; } else if (out && (col[i - 1] || col[i + 1] || col[i - N] || col[i + N])) B[sy * W + sx] = out; } }
  }
};

/* ---------- raymarched, then crushed to a palette: bosses ---------- */
export const S = {
  sph: (p, x, y, z, r) => Math.hypot(p[0] - x, p[1] - y, p[2] - z) - r,
  ell: (p, x, y, z, a, b, c) => { const X = (p[0] - x) / a, Y = (p[1] - y) / b, Z = (p[2] - z) / c, k = Math.hypot(X, Y, Z); return (k - 1) * Math.min(a, b, c); },
  box: (p, x, y, z, a, b, c, r = .04) => { const X = Math.abs(p[0] - x) - a + r, Y = Math.abs(p[1] - y) - b + r, Z = Math.abs(p[2] - z) - c + r; return Math.hypot(Math.max(X, 0), Math.max(Y, 0), Math.max(Z, 0)) + Math.min(Math.max(X, Y, Z), 0) - r; },
  cap: (p, ax, ay, az, bx, by, bz, r, r2 = r) => { const X = p[0] - ax, Y = p[1] - ay, Z = p[2] - az, dx = bx - ax, dy = by - ay, dz = bz - az, t = Math.max(0, Math.min(1, (X * dx + Y * dy + Z * dz) / (dx * dx + dy * dy + dz * dz))); return Math.hypot(X - dx * t, Y - dy * t, Z - dz * t) - (r + (r2 - r) * t); },
  cyl: (p, x, y, z, r, hh, e = .03) => { const a = Math.hypot(p[0] - x, p[2] - z) - r + e, b = Math.abs(p[1] - y) - hh + e; return Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - e; },
  tor: (p, x, y, z, R, r) => Math.hypot(Math.hypot(p[0] - x, p[2] - z) - R, p[1] - y) - r,
  smin: (a, b, k) => { const t = Math.max(0, Math.min(1, .5 + .5 * (b - a) / k)); return b + (a - b) * t - k * t * (1 - t); },
  ry: (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[2] * s, p[1], p[0] * s + p[2] * c]; },
  rz: (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]]; },
  rx: (p, a) => { const c = Math.cos(a), s = Math.sin(a); return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c]; }
};
/** scene(p) returns [distance, ramp]. View box is [-1.25,1.25]. */
export function sculpt(w, h, scene, o = {}) {
  const P = new Pix(w, h), k = 2.5 / h, Z = new Float32Array(w * h).fill(99), yaw = o.yaw ?? .45, pit = o.pitch ?? .18, e = .006, lx = -.5, ly = .68, lz = .54, f = q => scene(S.ry(S.rx(q, -pit), yaw));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = (x + .5 - w / 2) * k, Y = -(y + .5 - h / 2) * k; let t = 0, r = null; for (let i = 0; i < 46; i++) { r = f([X, Y, 2 - t]); if (r[0] < .004) break; t += r[0] * .9; if (t > 4) break; } if (t > 4 || r[0] > .03) continue;
    const z = 2 - t, d = r[0], n = [f([X + e, Y, z])[0] - d, f([X, Y + e, z])[0] - d, f([X, Y, z + e])[0] - d], l = Math.hypot(...n) || 1, nl = (n[0] * lx + n[1] * ly + n[2] * lz) / l; let ao = 1; for (const q of [.08, .22]) ao -= Math.max(0, q - f([X + n[0] / l * q, Y + n[1] / l * q, z + n[2] / l * q])[0]) * 1.7; let s = (nl * .6 + .42) * Math.max(.25, ao); const rim = 1 - n[2] / l; if (rim > .72 && n[0] > 0) s += .28;
    const R = r[1], m = R.length, q = r[2] ? m - 1 : s * m - .5 + (bay(x, y) - .5) * .8; Z[y * w + x] = z; P.b[y * w + x] = R[q < 0 ? 0 : q >= m ? m - 1 : q | 0];
  }
  const out = o.out || C(0x0a0812), B = P.b.slice(); for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (P.b[i] && (Z[i - 1] < 90 && Z[i] < Z[i - 1] - .3 || Z[i + 1] < 90 && Z[i] < Z[i + 1] - .3 || Z[i + w] < 90 && Z[i] < Z[i + w] - .3)) B[i] = mix(P.b[i], out, .7); } P.b = B; return P.outline(out);
}
