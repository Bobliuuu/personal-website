// A player: one sculpted mesh (signed distance field -> surface nets) and a procedural rig posed on the CPU.
import * as THREE from 'three';
const { min, max, abs, sqrt, hypot, sin, cos, PI } = Math, cl = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const BONES = 17;
const A = 40 * PI / 180, AD = [0, -cos(A), sin(A)];
const J = { hip: [0, .92, .095], knee: [.005, .50, .1], ank: [-.015, .09, .105], sho: [-.012, 1.425, .178], UA: .275, FA: .255, TH: .42, SH: .41 };
const el = [J.sho[0], J.sho[1] + AD[1] * J.UA, J.sho[2] + AD[2] * J.UA], wr = [el[0], el[1] + AD[1] * J.FA, el[2] + AD[2] * J.FA], ha = [wr[0], wr[1] + AD[1] * .1, wr[2] + AD[2] * .1];
// ---------- sculpting
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => -smin(-a, -b, k);
const cap = (x, y, z, a, b, r0, r1) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * t, py - by * t, pz - bz * t) - mix(r0, r1, t); };
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const a = (x - cx) / rx, b = (y - cy) / ry, c = (z - cz) / rz, k0 = hypot(a, b, c), k1 = hypot(a / rx, b / ry, c / rz); return k1 ? k0 * (k0 - 1) / k1 : -min(rx, ry, rz); };
const R = { skin: 0, jersey: 1, shorts: 2, sock: 3, shoe: 4, hair: 5 };
let reg = 0; const near = new Float64Array(6); // distance to each material, so a hem is a line and not a staircase
function sdf(x, y, z0) {
  const z = abs(z0); let d = 9; reg = 0; near.fill(9); const put = (v, r) => { if (v < near[r]) near[r] = v; if (v < d) { d = v; reg = r; } };
  if (y > 1.4) {
    let h = ell(x, y, z, .012, 1.695, 0, .098, .118, .076); h = smin(h, ell(x, y, z, .05, 1.625, 0, .055, .05, .048), .05); h = smin(h, cap(x, y, z, [.104, 1.70, 0], [.122, 1.665, 0], .011, .015), .022); h = smin(h, ell(x, y, z, .072, 1.715, .03, .03, .012, .03), .025); h = min(h, smin(h, ell(x, y, z, .002, 1.685, .079, .02, .032, .011), .014));
    h = smin(h, cap(x, y, z, [-.022, 1.42, 0], [0, 1.61, 0], .062, .05), .04); put(h, R.skin);
    const hair = max(ell(x, y, z, -.004, 1.71, 0, .112, .122, .089), -(y - 1.665 - max(0, x - .0) * .85 + max(0, -x - .02) * .75)); put(hair - sin(x * 95 + y * 60) * sin(z0 * 80 + y * 30) * .0028, R.hair);
  }
  { // arms
    const a = J.sho; let h = cap(x, y, z, [a[0], a[1] - .005, a[2] - .01], el, .049, .035); h = smin(h, ell(x, y, z, .012, mix(a[1], el[1], .55), mix(a[2], el[2], .55), .04, .085, .042), .04); h = smin(h, cap(x, y, z, el, wr, .036, .023), .03); h = smin(h, ell(x, y, z, .006, mix(el[1], wr[1], .28), mix(el[2], wr[2], .28), .038, .075, .036), .03);
    h = smin(h, cap(x, y, z, wr, [wr[0], wr[1] + AD[1] * .085, wr[2] + AD[2] * .085], .022, .027), .02); const along = (y - a[1]) * AD[1] + (z - a[2]) * AD[2]; put(smax(h, .165 - along, .01), R.skin);
  }
  if (y > .86) { // jersey, a loose shirt with open sleeves
    const z = sqrt(z0 * z0 + .0016) - .006;
    let t = ell(x, y, z, -.005, 1.275, .045, .128, .215, .128); t = smin(t, ell(x, y, z, 0, 1.06, .02, .124, .2, .138), .09); t = smin(t, ell(x, y, z, .062, 1.335, .07, .07, .075, .085), .07); t = smin(t, ell(x, y, z, -.07, 1.36, .085, .06, .1, .08), .07);
    t = smin(t, cap(x, y, z, [-.02, 1.47, .02], [J.sho[0], 1.437, .17], .05, .064), .07); t = smax(t, y - 1.505 + abs(x) * .25, .012); t = smax(t, .905 + .02 * cos(x * 9) - y, .014);
    const sl = cap(x, y, z, [J.sho[0], J.sho[1], J.sho[2] - .02], [el[0] - .004, mix(J.sho[1], el[1], .9), mix(J.sho[2], el[2], .9)], .066, .075), along = (y - J.sho[1]) * AD[1] + (z - J.sho[2]) * AD[2]; t = smin(t, smax(sl, along - .185, .014), .05); put(t, R.jersey);
  }
  if (y < 1.08) {
    const hp = [J.hip[0], J.hip[1], J.hip[2]];
    if (y > .42) { let s = ell(x, y, z, -.012, .93, .03, .122, .12, .145); s = smin(s, ell(x, y, z, -.06, .895, .075, .09, .095, .085), .06); const leg = smax(cap(x, y, z, [0, .9, .09], [.012, .56, .112], .1, .107), .6 + x * .06 - y, .014); s = smin(s, leg, .05); put(max(s, y - 1.03), R.shorts); }
    let l = cap(x, y, z, hp, J.knee, .086, .05); l = smin(l, ell(x, y, z, .03, .70, .105, .058, .16, .062), .05); l = smin(l, cap(x, y, z, J.knee, J.ank, .047, .031), .035); l = smin(l, ell(x, y, z, -.036, .385, .106, .044, .11, .048), .045); l = smin(l, ell(x, y, z, .034, .503, .1, .03, .036, .034), .025); put(l, R.skin);
    if (y < .36) { let s = cap(x, y, z, [-.012, .30, .105], [-.015, .09, .105], .054, .041); s = smin(s, ell(x, y, z, -.034, .33, .106, .046, .07, .05), .03); put(smax(s, y - .315, .008), R.sock); }
    if (y < .2) { let f = cap(x, y, z, [-.055, .058, .105], [.14, .045, .112], .043, .038); f = smin(f, ell(x, y, z, .1, .05, .113, .095, .042, .047), .03); f = smin(f, cap(x, y, z, [-.02, .115, .105], [.05, .07, .107], .044, .04), .04); f = max(f, .018 - y); f = min(f, max(ell(x, y, z, .045, .03, .11, .16, .03, .052), .012 - y)); put(f, R.shoe); }
  }
  return d;
}
const segs = [[[0, .88, 0], [0, 1.0, 0], .12], [[0, 1.14, 0], [0, 1.38, 0], .12], [[0, 1.58, 0], [0, 1.75, 0], .08]];
for (const s of [-1, 1]) { const m = p => [p[0], p[1], p[2] * s]; segs.push([m(J.sho), m(el), .045], [m(el), m(wr), .03], [m(wr), m(ha), .02]); }
for (const s of [-1, 1]) { const m = p => [p[0], p[1], p[2] * s]; segs.push([m([0, .86, .1]), m(J.knee), .075], [m(J.knee), m(J.ank), .04], [m([-.03, .05, .105]), m([.13, .04, .11]), .035]); }
const par = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13];
export function sculpt(h = .0115) {
  const x0 = -.26, y0 = -.02, z0 = -.76, nx = Math.ceil(.56 / h), ny = Math.ceil(1.9 / h), nz = Math.ceil(1.52 / h), sx = 1, sy = nx + 1, sz = (nx + 1) * (ny + 1);
  const F = new Float32Array(sz * (nz + 1)).fill(.1), C = 4, cr = h * C * .87 + .02;
  for (let k = 0; k <= nz; k += C) for (let j = 0; j <= ny; j += C) for (let i = 0; i <= nx; i += C) { const d = sdf(x0 + (i + C / 2) * h, y0 + (j + C / 2) * h, z0 + (k + C / 2) * h); const skip = abs(d) > cr + .02; for (let c = k; c < min(k + C, nz + 1); c++) for (let b = j; b < min(j + C, ny + 1); b++) for (let a = i; a < min(i + C, nx + 1); a++) F[a * sx + b * sy + c * sz] = skip ? d : sdf(x0 + a * h, y0 + b * h, z0 + c * h); }
  const id = new Int32Array(F.length).fill(-1), P = [], I = [];
  const E = [[0, sx], [0, sy], [0, sz], [sx, sx + sy], [sx, sx + sz], [sy, sy + sx], [sy, sy + sz], [sz, sz + sx], [sz, sz + sy], [sx + sy, sx + sy + sz], [sx + sz, sx + sy + sz], [sy + sz, sx + sy + sz]], off = o => [o % sy, Math.floor((o % sz) / sy), Math.floor(o / sz)];
  const EO = E.map(([a, b]) => [off(a), off(b)]);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const o = i + j * sy + k * sz; let n = 0, X = 0, Y = 0, Z = 0; for (let e = 0; e < 12; e++) { const a = F[o + E[e][0]], b = F[o + E[e][1]]; if (a < 0 === b < 0) continue; const t = a / (a - b), p = EO[e][0], q = EO[e][1]; X += mix(p[0], q[0], t); Y += mix(p[1], q[1], t); Z += mix(p[2], q[2], t); n++; } if (n) { id[o] = P.length / 3; P.push(x0 + (i + X / n) * h, y0 + (j + Y / n) * h, z0 + (k + Z / n) * h); } }
  const quad = (a, b, c, d, f) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) { const o = i + j * sy + k * sz, s = F[o] < 0; if (s !== F[o + sx] < 0) quad(id[o - sy - sz], id[o - sz], id[o], id[o - sy], s); if (s !== F[o + sy] < 0) quad(id[o - sx - sz], id[o - sx], id[o], id[o - sz], s); if (s !== F[o + sz] < 0) quad(id[o - sx - sy], id[o - sy], id[o], id[o - sx], s); }
  const N = [], B = [], G = [], H = [], n = P.length / 3, e = .002;
  const grad = (x, y, z) => { const gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e), l = hypot(gx, gy, gz) || 1; return [gx / l, gy / l, gz / l]; };
  const weigh = (x, y, z, only) => { let best = 0, bd = 9; const D = segs.map(([a, b, r], i) => { if ((i > 2) && ((i < 9 ? i < 6 : i < 12) !== z < 0) && abs(z) > .004) return 9; const v = max(.004, cap(x, y, z, a, b, r, r) + r * .6); if (v < bd) { bd = v; best = i; } return v; }); if (only != null) return [only, only, 1]; let s = best, sd = 9; D.forEach((v, i) => { if (i !== best && (par[i] === best || par[best] === i) && v < sd) { sd = v; s = i; } }); const a = 1 / D[best] ** 3, b = 1 / sd ** 3; return [best, s, a / (a + b)]; };
  for (let i = 0; i < n; i++) { let x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], g = grad(x, y, z); const d = cl(sdf(x, y, z), -h * .5, h * .5); x -= g[0] * d; y -= g[1] * d; z -= g[2] * d; P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z; g = grad(x, y, z); N.push(...g); sdf(x, y, z); const r = reg; const w = weigh(x, y, z, r === R.hair ? 2 : null); B.push(...w); { const m = near[r], w = Array.from(near, v => Math.exp(-(v - m) / h * 1.6)), t = w.reduce((a, b) => a + b); G.push(w[1] / t, w[2] / t, w[3] / t, w[4] / t); H.push(w[5] / t * .985); } }
  // face normals flipped? make winding agree with the gradient
  { const a = I[0] * 3, b = I[1] * 3, c = I[2] * 3, u = [0, 1, 2].map(q => P[b + q] - P[a + q]), v = [0, 1, 2].map(q => P[c + q] - P[a + q]), m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (m[0] * N[a] + m[1] * N[a + 1] + m[2] * N[a + 2] < 0) for (let q = 0; q < I.length; q += 3) { const t = I[q]; I[q] = I[q + 1]; I[q + 1] = t; } }
  // extras: fingers, thumbs, studs, ponytail, cap brim
  const tube = (pts, rad, bone, g, hair, flag = 0, sg = 7) => { const base = P.length / 3; pts.forEach((p, i) => { const q = pts[min(i + 1, pts.length - 1)], o = pts[max(i - 1, 0)], d = new THREE.Vector3(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(), u = new THREE.Vector3(1, .01, 0).cross(d).normalize(), v = d.clone().cross(u); for (let s = 0; s < sg; s++) { const a = s / sg * 2 * PI, nn = u.clone().multiplyScalar(cos(a)).addScaledVector(v, sin(a)); P.push(p[0] + nn.x * rad[i], p[1] + nn.y * rad[i], p[2] + nn.z * rad[i]); N.push(nn.x, nn.y, nn.z); B.push(bone, bone, 1); G.push(...g); H.push(hair + flag); if (i) { const a0 = base + (i - 1) * sg + s, a1 = base + (i - 1) * sg + (s + 1) % sg, b0 = a0 + sg, b1 = a1 + sg; I.push(a0, a1, b0, a1, b1, b0); } } }); };
  for (const s of [-1, 1]) { const fb = s < 0 ? 15 : 16, hb = s < 0 ? 5 : 8, at = (l, x, o = 0) => [wr[0] + x, wr[1] + AD[1] * l - o * .6, (wr[2] + AD[2] * l) * s - o * s * .2];
    for (let f = 0; f < 4; f++) { const x = (f - 1.5) * .0165, len = [.062, .074, .07, .055][f]; tube([at(.09, x), at(.095 + len * .5, x * 1.12), at(.095 + len * .92, x * 1.2), at(.098 + len, x * 1.2)], [.0088, .0082, .0068, .001], fb, [0, 0, 0, 0], 0); }
    tube([at(.03, .022), at(.06, .048), at(.09, .058), at(.094, .0585)], [.011, .0095, .0075, .001], hb, [0, 0, 0, 0], 0);
    for (const [x, z] of [[.12, .09], [.12, .135], [.07, .085], [.07, .14], [-.05, .09], [-.05, .125], [.155, .112]]) tube([[x, .016, z * s], [x, -.004, z * s], [x, -.0045, z * s]], [.0075, .0055, .0005], s < 0 ? 11 : 14, [0, 0, 0, .45], 0, 0, 5); }
  tube([[-.095, 1.74, 0], [-.135, 1.735, 0], [-.165, 1.68, 0], [-.168, 1.6, 0], [-.155, 1.52, 0], [-.15, 1.5, 0]], [.02, .03, .034, .03, .018, .001], 2, [0, 0, 0, 0], 1, 1, 9); // flag 1: ponytail
  tube([[.06, 1.752, 0], [.12, 1.752, 0], [.17, 1.74, 0], [.172, 1.739, 0]], [.07, .076, .05, .001], 2, [0, 0, 0, 0], 1, 2, 12); // flag 2: cap brim (squashed below)
  for (let i = n; i < P.length / 3; i++) if (H[i] === 3) { P[i * 3 + 1] = 1.748 - (P[i * 3] - .06) * .16 + (P[i * 3 + 1] - 1.75) * .06 - P[i * 3 + 2] ** 2 * 1.4; N[i * 3 + 1] = Math.sign(N[i * 3 + 1]) || 1; }
  const geo = new THREE.InstancedBufferGeometry(), f = (a, k) => new THREE.BufferAttribute(new Float32Array(a), k); geo.setAttribute('position', f(P, 3)); geo.setAttribute('normal', f(N, 3)); geo.setAttribute('aB', f(B, 3)); geo.setAttribute('aR', f(G, 4)); geo.setAttribute('aH', f(H, 1)); geo.setIndex(I); return geo;
}
// ---------- posing. Local space: +x forward, +y up, +z the player's right.
const V = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
const basis = (m, d, f) => { // bone points along d, front faces f
  _y.copy(d).multiplyScalar(-1); _x.copy(f).addScaledVector(d, -f.dot(d)); if (_x.lengthSq() < 1e-7) _x.set(1, 0, 0).addScaledVector(d, -d.x); _x.normalize(); _z.crossVectors(_x, _y); return m.makeBasis(_x, _y, _z); };
const _x = V(), _y = V(), _z = V(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
const rest = []; { const v = a => new THREE.Vector3(...a), X = v([1, 0, 0]); const put = (i, p, d) => rest[i] = basis(new THREE.Matrix4(), d || v([0, -1, 0]), X).setPosition(v(p)).invert();
  put(0, [0, .93, 0]); put(1, [0, 1.06, 0]); put(2, [0, 1.53, 0]); for (const s of [-1, 1]) { const o = s < 0 ? 3 : 6, l = s < 0 ? 9 : 12, m = p => [p[0], p[1], p[2] * s], d = v([0, AD[1], AD[2] * s]); put(o, m(J.sho), d); put(o + 1, m(el), d); put(o + 2, m(wr), d); put(s < 0 ? 15 : 16, m([wr[0], wr[1] + AD[1] * .088, wr[2] + AD[2] * .088]), d); const t = v(m(J.knee)).sub(v(m(J.hip))).normalize(), c = v(m(J.ank)).sub(v(m(J.knee))).normalize(); put(l, m(J.hip), t); put(l + 1, m(J.knee), c); put(l + 2, m(J.ank)); } }
function ik(a, t, l1, l2, pole, mid, end) { // two bones a -> mid -> end reaching for t
  _d.subVectors(t, a); let L = _d.length(); const M = (l1 + l2) * .9985; if (L > M) { _d.multiplyScalar(M / L); L = M; } if (L < .12) L = .12; end.copy(a).add(_d); _d.normalize(); const c = cl((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1); _p.copy(pole).addScaledVector(_d, -pole.dot(_d)).normalize(); mid.copy(a).addScaledVector(_d, l1 * c).addScaledVector(_p, l1 * sqrt(max(0, 1 - c * c))); }
const _d = V(), _p = V();
/** One foot over a stride: u 0..1, speed v. Returns [along, height, pitch]. */
const foot = (u, v, o) => { const s = ss(1.5, 7.5, v), D = mix(.62, .2, s), L = stride(v), st = min(D * L, .86), a = st * .44, b = st * .56; if (u < D) { const w = u / D; o[0] = mix(a, -b, w); const r = ss(.55, 1, w); o[1] = r * mix(.05, .13, s); o[2] = r * mix(.5, .95, s) - (1 - ss(0, .18, w)) * mix(.3, .02, s); } else { const w = (u - D) / (1 - D), e = ss(0, 1, w); o[0] = mix(-b, a, e) - s * .16 * sin(PI * cl(w * 1.7)) + s * .12 * sin(PI * cl((w - .45) / .55)); o[1] = mix(.05, .13, s) * (1 - ss(0, .5, w)) + mix(.07, .52, s) * sin(PI * w ** .82) ** 1.1; o[2] = mix(.5, .95, s) * (1 - ss(.0, .75, w)) + s * .75 * sin(PI * cl(w * 1.5)) - ss(.6, 1, w) * mix(.3, .02, s); } return o; };
export const stride = v => .75 + .46 * v;
const H = V(), Cx = V(), N_ = V(), F = [0, 0, 0], T = { f: [V(), V()], h: [V(), V()] }, S = [V(), V()], K = V(), W = V(), E_ = V(), pole = V(), wrk = V(), Rp = new THREE.Matrix4(), Rc = new THREE.Matrix4(), Rh = new THREE.Matrix4(), fwd = V(), dirU = V(), dirF = V(), root = new THREE.Matrix4(), out = new THREE.Matrix4(), hint = V();
/** Fills `arr` (Float32Array, 3 texels x BONES) for one player. q: pose request, all optional weights already resolved by the match. */
export function pose(arr, o, q) {
  const v = hypot(q.vl, q.vr), run = ss(.35, 1.6, v), spr = ss(2, 7.5, v), dl = v > .01 ? q.vl / v : 1, dr = v > .01 ? q.vr / v : 0, L = q.lay, st = q.stance;
  const breathe = sin(q.clock * 1.7 + q.seed * 9) * .006, sway = sin(q.clock * .7 + q.seed * 20) * .02 * (1 - run);
  inv.makeRotationY(q.h).multiply(_n.makeTranslation(-q.x, -(q.y || 0), -q.z)); const loc = (H, o) => H.space === 'chest' ? o.copy(H.p) : o.copy(H.p).applyMatrix4(inv), dloc = (d, o) => o.set(d.x * cos(q.h) + d.z * sin(q.h), d.y, -d.x * sin(q.h) + d.z * cos(q.h));
  // feet
  for (let s = 0; s < 2; s++) { const sg = s ? 1 : -1; foot((q.phase + (s ? 0 : .5)) % 1, max(v, .6), F); const gap = mix(.11 + st * .17, .085 - spr * .03, run), hop = st * (1 - run) * max(0, sin(q.clock * 7 + s * PI + q.seed * 5)) * .03; const p = T.f[s]; p.set(F[0] * dl * run + (1 - run) * (s ? -.04 : .07) * (1 - st), .09 + F[1] * run + hop, sg * gap + F[0] * dr * run); p.pitch = F[2] * run * max(0, dl) ; p.w = run; if (q.step && s === q.step.s) { p.lerp(wrk.set(q.step.x, .09 + q.step.h, q.step.z), q.step.w); p.pitch *= 1 - q.step.w; } if (q.pivot && s !== q.step.s) { p.pitch = mix(p.pitch, .55, q.pivot); p.y = mix(p.y, .13, q.pivot); } }
  const bob = run * (mix(.012, .03, spr) * cos(4 * PI * (q.phase - .06)) * -1);
  const tf = cl(q.af * .062, -.34, .34) + v * .022 * dl + st * .12, tr = cl(q.ar * .07, -.42, .42); // lean
  let hy = mix(.925, .905, run) - st * .135 - min(.11, hypot(q.af, q.ar) * .012) + bob + breathe + q.hop - q.crouch * .3;
  H.set(sin(tf) * .5 * hy - st * .08 - q.crouch * .16, hy, sin(tr) * .75 * hy + sway); if (q.jump) { H.y += q.jump; T.f[0].y += q.jump * .92; T.f[1].y += q.jump * 1.06; T.f[0].pitch += .6 * cl(q.jump * 4); T.f[1].pitch += .7 * cl(q.jump * 4); T.f[0].x -= q.jump * .35; T.f[1].x -= q.jump * .1; }
  if (q.sit) { H.set(0, q.sit, 0); T.f[0].set(.40, .09, -.12 - q.seed * .05); T.f[1].set(.34 + q.seed * .1, .09, .13); T.f[0].pitch = T.f[1].pitch = 0; }
  const tw = cos(2 * PI * q.phase) * run; let pit = -(q.bend || 0) - (tf * 1.0 + spr * .1 + st * .28 + q.crouch * 1.15), yaw = q.twist, rol = tr * .75;
  if (L > 0) { const a = q.layA; H.lerp(wrk.set(0, q.layY, 0), L); pit = mix(pit, -a, L); rol = mix(rol, q.layR, L); yaw *= 1 - L; }
  _e.set(rol, tw * .17 * (1 - L) - yaw * .45, L > 0 ? mix(-tf * .5, -q.layA, L) : pit * (q.sit ? .1 : .45), 'YZX'); Rp.makeRotationFromEuler(_e); _e.set(rol * 1.1, -tw * .24 * (1 - L) - yaw, pit - breathe, 'YZX'); Rc.makeRotationFromEuler(_e);
  Cx.set(0, .13, 0).applyMatrix4(Rp).add(H); N_.set(0, .47, 0).applyMatrix4(Rc).add(Cx);
  if (L > 0) for (let s = 0; s < 2; s++) { const sg = s ? 1 : -1, k = s ? q.kick : -q.kick; wrk.set(-.1 - k * .16, -.80 + max(0, k) * .14, sg * .12).applyMatrix4(Rp).add(H); wrk.y = max(wrk.y, .075); T.f[s].lerp(wrk, L); T.f[s].pitch = mix(T.f[s].pitch, q.layA + .75, L); }
  // arms: hand targets in chest space, then blended toward whatever the hands are doing
  for (let s = 0; s < 2; s++) { const sg = s ? 1 : -1, c = -cos(2 * PI * q.phase + .3) * sg, w = c * .5 + .5; S[s].set(-.012, .365, sg * .178).applyMatrix4(Rc).add(Cx); const a = mix(.45, 1, spr); wrk.set(mix(-.2, .30, w) * a + .05, mix(-.36, -.03, w * w) - (1 - spr) * .08, sg * (.07 - w * .13 * a)); K.set(.03 + sin(q.clock * 1.3 + s) * .01, -.49, sg * .085); wrk.lerp(K, 1 - run); const i = q.idle; if (i && run < 1) { const z = IDLE[i][s]; K.set(z[0], z[1], z[2] * sg); wrk.lerp(K, (1 - run)); } if (st) { K.set(.3 + sin(q.clock * 5 + s * 2) * .05, -.16 + sin(q.clock * 6.3 + s * 2.4) * .09, sg * .42); wrk.lerp(K, st * q.markArms); } wrk.applyMatrix4(Rc).add(S[s]); T.h[s].copy(wrk); const t = q.hand[s]; if (t && t.w > 0) { if (t.space === 'chest') { K.copy(t.p).applyMatrix4(Rc).add(S[s]); } else loc(t, K); T.h[s].lerp(K, t.w); } }
  // write bones
  root.makeRotationY(-q.h).setPosition(q.x, q.y || 0, q.z); let k = o; const put = (i, m) => { out.multiplyMatrices(root, _n.multiplyMatrices(m, rest[i])); const e = out.elements, b = o + i * 12; for (let r = 0; r < 3; r++) { arr[b + r * 4] = e[r]; arr[b + r * 4 + 1] = e[4 + r]; arr[b + r * 4 + 2] = e[8 + r]; arr[b + r * 4 + 3] = e[12 + r]; } };
  put(0, _m.copy(Rp).setPosition(H)); put(1, _m.copy(Rc).setPosition(Cx));
  { const b = q.look, hy = cl(b[0], -1.25, 1.25), hp = cl(b[1], -.7, .8); _e.set(0, -hy - (L > 0 ? 0 : 0), hp, 'YZX'); Rh.makeRotationFromEuler(_e); if (L > 0) { _e.set(0, -hy, -q.layA + 1.15 * L, 'YZX'); _q.setFromRotationMatrix(Rh).slerp(new THREE.Quaternion().setFromEuler(_e), L); Rh.makeRotationFromQuaternion(_q); } put(2, Rh.setPosition(N_)); }
  fwd.set(1, 0, 0).applyMatrix4(_m.copy(Rc).setPosition(0, 0, 0));
  for (let s = 0; s < 2; s++) { const sg = s ? 1 : -1, b = s ? 6 : 3; const hp = q.hand[s]; pole.set(-.55, -.65, sg * .55); if (hp && hp.pole) pole.lerp(hp.pole, hp.w); pole.transformDirection(Rc); ik(S[s], T.h[s], J.UA, J.FA, pole, K, W); dirU.subVectors(K, S[s]).normalize(); dirF.subVectors(W, K).normalize(); hint.copy(dirF).addScaledVector(fwd, .25); put(b, basis(_m, dirU, hint).setPosition(S[s])); hint.copy(dirU).multiplyScalar(-1).addScaledVector(fwd, .25); put(b + 1, basis(_m, dirF, hint).setPosition(K));
    // hand: along the forearm unless an action gives it a direction
    wrk.copy(dirF); let curl = q.curl[s]; hint.copy(fwd).addScaledVector(dirU, -.6); if (hp && hp.w > 0 && hp.dir) { wrk.lerp(hp.space === 'chest' ? E_.copy(hp.dir).transformDirection(Rc) : dloc(hp.dir, E_), hp.w * .85).normalize(); if (hp.th) hint.lerp(hp.space === 'chest' ? E_.copy(hp.th).transformDirection(Rc) : dloc(hp.th, E_), hp.w); } put(b + 2, basis(_m, wrk, hint).setPosition(W)); q.wrist[s].copy(W); q.palm[s].copy(wrk); K.copy(W).addScaledVector(wrk, .088);
    _z.setFromMatrixColumn(_m, 0); _y.copy(wrk); E_.crossVectors(_z, _y).normalize(); wrk.copy(_y).multiplyScalar(cos(curl)).addScaledVector(E_, sg * sin(curl)); put(s ? 16 : 15, basis(_n2, wrk, _hx.copy(_z)).setPosition(K)); }
  for (let s = 0; s < 2; s++) { const sg = s ? 1 : -1, b = s ? 12 : 9, t = T.f[s]; wrk.set(0, -.01, sg * .095).applyMatrix4(Rp).add(H); S[s].copy(wrk); pole.set(1, .12, sg * (.12 + st * .5) * (1 - spr * .5)); if (L > 0) pole.lerp(E_.set(0, -1, 0).transformDirection(Rp).set(.2, -1, 0), L * .6); ik(S[s], t, J.TH, J.SH, pole, K, W); dirU.subVectors(K, S[s]).normalize(); dirF.subVectors(W, K).normalize(); hint.copy(pole).addScaledVector(dirF, -.4); put(b, basis(_m, dirU, hint).setPosition(S[s])); hint.copy(dirU).addScaledVector(pole, .5); put(b + 1, basis(_m, dirF, hint).setPosition(K)); _e.set(0, -sg * (.12 + st * .25) , -cl(t.pitch, -.5, 2.4), 'YZX'); put(b + 2, _m.makeRotationFromEuler(_e).setPosition(W)); }
}
const inv = new THREE.Matrix4(), _n2 = new THREE.Matrix4(), _hx = V();
// idle hand places, chest space, relative to the shoulder: 1 knees, 2 hips, 3 clap, 4 arms up, 5 folded
const IDLE = { 1: [[.46, -.42, .02], [.46, -.42, .02]], 2: [[.02, -.41, -.0], [.02, -.41, 0]], 3: [[.36, -.14, -.16], [.36, -.14, -.16]], 4: [[.06, .5, .1], [.06, .5, .1]], 5: [[.2, -.2, -.26], [.2, -.25, -.26]] };
export { cl, mix, ss };
