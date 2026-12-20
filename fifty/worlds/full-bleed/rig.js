// A drawn cast: bodies are modelled once as distance fields, turned into meshes, and bent by a small IK rig.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), { sqrt, abs, max, min, hypot, exp, sin, cos, PI } = Math, cl = (x, a = 0, b = 1) => min(b, max(a, x));
const mx = (a, b, t) => a + (b - a) * t;
// --- distance fields
const smin = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * .25; };
const cone = (x, y, z, a, b, r0, r1) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return hypot(px - bx * t, py - by * t, pz - bz * t) - mx(r0, r1, t); };
const ell = (x, y, z, c, r) => { const px = x - c[0], py = y - c[1], pz = z - c[2], k0 = hypot(px / r[0], py / r[1], pz / r[2]), k1 = hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2])); return k0 < 1e-6 ? -min(...r) : k0 * (k0 - 1) / k1; };
const box = (x, y, z, c, b, r) => { const qx = abs(x - c[0]) - b[0] + r, qy = abs(y - c[1]) - b[1] + r, qz = abs(z - c[2]) - b[2] + r; return hypot(max(qx, 0), max(qy, 0), max(qz, 0)) + min(max(qx, qy, qz), 0) - r; };
/** Surface nets. Returns { p, n, i } with analytic normals. */
export function mesh(f, lo, hi, h) {
  const N = [0, 1, 2].map(k => Math.ceil((hi[k] - lo[k]) / h) + 1), [nx, ny, nz] = N, g = new Float32Array(nx * ny * nz).fill(1), B = 6, at = (i, j, k) => (k * ny + j) * nx + i;
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const c = f(lo[0] + (I + B / 2) * h, lo[1] + (J + B / 2) * h, lo[2] + (K + B / 2) * h); if (abs(c) > B * h * 1.6) { if (c < 0) for (let k = K; k < min(nz, K + B); k++) for (let j = J; j < min(ny, J + B); j++) for (let i = I; i < min(nx, I + B); i++) g[at(i, j, k)] = -1; continue; }
    for (let k = K; k < min(nz, K + B); k++) for (let j = J; j < min(ny, J + B); j++) for (let i = I; i < min(nx, I + B); i++) g[at(i, j, k)] = f(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
  }
  const id = new Int32Array(nx * ny * nz).fill(-1), p = [], n = [], ix = []; const E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], v = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0; for (let c = 0; c < 8; c++) { v[c] = g[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]; if (v[c] < 0) m |= 1 << c; } if (!m || m === 255) continue;
    let x = 0, y = 0, z = 0, q = 0; for (const [a, b] of E) if ((v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); x += mx(a & 1, b & 1, t); y += mx(a >> 1 & 1, b >> 1 & 1, t); z += mx(a >> 2, b >> 2, t); q++; }
    x = lo[0] + (i + x / q) * h; y = lo[1] + (j + y / q) * h; z = lo[2] + (k + z / q) * h; const e = h * .5; let gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e); const l = hypot(gx, gy, gz) || 1;
    id[at(i, j, k)] = p.length / 3; p.push(x, y, z); n.push(gx / l, gy / l, gz / l);
  }
  const quad = (a, b, c, d, s) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; s ? ix.push(a, b, c, a, c, d) : ix.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const s = g[at(i, j, k)] < 0;
    if (s !== g[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], s);
    if (s !== g[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], s);
    if (s !== g[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], s); }
  return { p, n, i: ix };
}
// --- skeleton
export const B = { pelvis: 0, chest: 1, head: 2, uaL: 3, uaR: 4, faL: 5, faR: 6, haL: 7, haR: 8, thL: 9, thR: 10, shL: 11, shR: 12, ftL: 13, ftR: 14 };
const UA = .29, FA = .27, TH = .45, SH = .45, HIP = .095, SHO = .185;
const Rpos = { // rest joints, left side (+x); facing +z
  pelvis: V(0, .98, 0), chest: V(0, 1.26, .02), head: V(0, 1.64, .05), hip: V(HIP, .95, 0), sho: V(SHO, 1.43, .0) };
const frame = (o, y, z, out) => { const Y = y.clone().normalize(), X = V().crossVectors(Y, z); if (X.lengthSq() < 1e-8) X.set(1, 0, 0); X.normalize(); const Z = V().crossVectors(X, Y); return (out || new THREE.Matrix4()).makeBasis(X, Y, Z).setPosition(o); };
function ik(a, t, l1, l2, pole) { // returns the middle joint and the reached end
  const d = V().subVectors(t, a); let L = d.length(); const m = (l1 + l2) * .999; if (L > m) { d.multiplyScalar(m / L); L = m; } if (L < abs(l1 - l2) + .02) { L = abs(l1 - l2) + .02; d.normalize().multiplyScalar(L); } const u = d.clone().normalize(), c = cl((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1), p = pole.clone().addScaledVector(u, -pole.dot(u)); if (p.lengthSq() < 1e-8) p.set(0, 0, 1).addScaledVector(u, -u.z); p.normalize();
  return [a.clone().addScaledVector(u, l1 * c).addScaledVector(p, l1 * sqrt(1 - c * c)), a.clone().add(d)];
}
const E = new THREE.Euler(), Q = e => new THREE.Quaternion().setFromEuler(E.set(e[0], e[1], e[2], 'YXZ'));
/** A pose: everything in the figure's own space, metres and radians. Hands and feet are targets, the rest is solved. */
export const STAND = { pel: [0, .97, 0], rp: [0, 0, 0], rc: [.04, 0, 0], rh: [0, 0, 0], hl: [.34, .92, .1], hr: [-.34, .92, .1], el: [.5, 0, -1], er: [-.5, 0, -1], hdl: [0, -1, .1], hdr: [0, -1, .1], pnl: [-1, 0, .2], pnr: [1, 0, .2], fl: [.12, .085, 0], fr: [-.12, .085, 0], kl: [.15, 0, 1], kr: [-.15, 0, 1], ql: [0, .15, 0], qr: [0, -.15, 0], s: [0, 0, 0] };
export const P = (o, base = STAND) => ({ ...base, ...o });
export const blend = (a, b, t) => { const o = {}; for (const k in STAND) o[k] = a[k].map((v, i) => mx(v, b[k][i], t)); return o; };
/** Solve a pose into bone matrices (array of 15 Matrix4), expressed in world space by root. */
export function solve(ps, root, out, rest) {
  const qp = Q(ps.rp), pel = V(...ps.pel), pb = v => v.applyQuaternion(qp).add(pel), qc = qp.clone().multiply(Q(ps.rc)), qh = qc.clone().multiply(Q(ps.rh));
  const chest = pb(V(0, .28, .01)), c = v => v.applyQuaternion(qc).add(chest), M = out;
  M[0].compose(pel, qp, V(1, 1, 1)); M[1].compose(chest, qc, V(1, 1, 1)); const neck = c(V(0, .27, .01)); M[2].compose(neck.clone().add(V(0, .142, .03).applyQuaternion(qh)), qh, V(1.13, 1.13, 1.13));
  for (const s of [1, -1]) { const L = s > 0, k = L ? 'l' : 'r', o = L ? 0 : 1, sh = ps.s[o], S = c(V(s * (SHO - .02 * abs(sh)), .17 + .05 * sh, 0)), T = V(...ps['h' + k]), [el, w] = ik(S, T, UA, FA, V(...ps['e' + k]));
    const eh = V(...ps['e' + k]).negate(); frame(S, V().subVectors(S, el), eh, M[3 + o]); frame(el, V().subVectors(el, w), eh, M[5 + o]); const hd = V(...ps['hd' + k]); frame(w, hd.clone().negate(), V(...ps['pn' + k]), M[7 + o]);
    const H = pb(V(s * HIP, -.03, 0)), [kn, an] = ik(H, V(...ps['f' + k]), TH, SH, V(...ps['k' + k])), kp = V(...ps['k' + k]); frame(H, V().subVectors(H, kn), kp, M[9 + o]); frame(kn, V().subVectors(kn, an), kp, M[11 + o]); M[13 + o].compose(an, Q(ps['q' + k]), V(1, 1, 1)); }
  if (root) for (const m of M) m.premultiply(root);
  if (rest) for (const i of [0, 1, 3, 4, 5, 6, 9, 10, 11, 12]) M[i].multiply(rest[i]);
  return M;
}
const REST = P({ pel: [0, .98, 0], rc: [0, 0, 0], hl: [.62, 1.12, .1], hr: [-.62, 1.12, .1], el: [.2, -.2, -1], er: [-.2, -.2, -1], fl: [.2, .09, .02], fr: [-.2, .09, .02] });
const restM = solve(REST, null, Array.from({ length: 15 }, () => new THREE.Matrix4())), restPos = restM.map(m => V().setFromMatrixPosition(m).toArray()), wristR = {}, ankR = {};
for (const o of [0, 1]) { wristR[o] = restPos[7 + o]; ankR[o] = restPos[13 + o]; }
export const restInv = restM.map(m => m.clone().invert());
export const newBones = () => Array.from({ length: 15 }, () => new THREE.Matrix4());
// --- parts. id: 1 skin 2 jersey 3 shorts 4 leg 5 shoe 6 hair 7 band 8 face 9 hand 10 sole
function part(m, id, bones, o = {}) { const n = m.p.length / 3, I = new Float32Array(n * 4), Wt = new Float32Array(n * 4);
  for (let v = 0; v < n; v++) { const x = m.p[v * 3], y = m.p[v * 3 + 1], z = m.p[v * 3 + 2]; if (bones.length === 1) { I[v * 4] = bones[0][0]; Wt[v * 4] = 1; continue; }
    const w = bones.map(([b, a, c, r]) => [b, 1 / Math.pow(max(.004, cone(x, y, z, a, c, 0, 0)) / r, o.k || 5)]).sort((p, q) => q[1] - p[1]).slice(0, 4), s = w.reduce((p, q) => p + q[1], 0); w.forEach(([b, q], i) => { I[v * 4 + i] = b; Wt[v * 4 + i] = q / s; }); }
  return { ...m, id, I, W: Wt, v: o.v || 0 }; }
const merge = parts => { let nv = 0, ni = 0; for (const a of parts) { nv += a.p.length / 3; ni += a.i.length; } const g = new THREE.BufferGeometry(), p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), I = new Float32Array(nv * 4), W = new Float32Array(nv * 4), T = new Float32Array(nv * 2), ix = new Uint32Array(ni); let a = 0, b = 0;
  for (const q of parts) { p.set(q.p, a * 3); n.set(q.n, a * 3); I.set(q.I, a * 4); W.set(q.W, a * 4); for (let k = 0; k < q.p.length / 3; k++) { T[(a + k) * 2] = q.id; T[(a + k) * 2 + 1] = q.v; } for (let k = 0; k < q.i.length; k++) ix[b + k] = q.i[k] + a; a += q.p.length / 3; b += q.i.length; }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setAttribute('aI', new THREE.BufferAttribute(I, 4)); g.setAttribute('aW', new THREE.BufferAttribute(W, 4)); g.setAttribute('aT', new THREE.BufferAttribute(T, 2)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; };
// --- hands, authored at the wrist: fingers down -y, palm to +z, thumb to +x (left)
function hand(kind) { const F = []; const bend = { open: [.12, .12, .1], grip: [1.0, .95, .5], fist: [1.5, 1.6, 1.2], point: [1.5, 1.6, 1.2], flat: [.02, .03, .03] }[kind], len = [.088, .1, .094, .076];
  for (let f = 0; f < 4; f++) { const sp = kind === 'open' ? .2 : kind === 'flat' ? .03 : .05, a = (1.5 - f) * sp, b = kind === 'point' && f === 0 ? [.05, .05, .05] : bend; let p = [(1.5 - f) * .021, -.092 + abs(f - 1.2) * .004, 0], an = 0; const r = [.0115, .0122, .0115, .01][f]; for (let s = 0; s < 3; s++) { an += b[s]; const L = len[f] * [.44, .32, .24][s], q = [p[0] + sin(a) * L * cos(an), p[1] - cos(a) * cos(an) * L, p[2] + sin(an) * L]; F.push([p, q, r * (1 - s * .08), r * (.96 - s * .12)]); p = q; } }
  const th = { open: [[.03, -.025, .006], [.066, -.056, .016], [.092, -.084, .022]], flat: [[.03, -.025, .006], [.052, -.06, .014], [.056, -.095, .018]], grip: [[.028, -.025, .008], [.05, -.05, .03], [.047, -.065, .068]], fist: [[.03, -.03, .012], [.046, -.066, .036], [.014, -.084, .05]], point: [[.03, -.03, .012], [.046, -.066, .036], [.014, -.084, .05]] }[kind];
  const f = (x, y, z) => { let d = box(x, y, z * (1 + .0), [0, -.052, 0], [.04 - cl(-y * .0), .047, .0155], .015); d = smin(d, cone(x, y, z, [0, .03, 0], [0, -.02, 0], .026, .028), .03); d = smin(d, cone(x, y, z, th[0], th[1], .017, .0135), .022); d = smin(d, cone(x, y, z, th[1], th[2], .0135, .0105), .006); for (const c of F) d = smin(d, cone(x, y, z, ...c), .007); return d; };
  return mesh(f, [-.07, -.225, -.04], [.115, .05, .125], .0048); }
const flip = m => { const p = m.p.slice(), n = m.n.slice(), i = m.i.slice(); for (let k = 0; k < p.length; k += 3) { p[k] *= -1; n[k] *= -1; } for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]]; return { p, n, i }; };
const HANDS = ['open', 'grip', 'fist', 'point', 'flat'];
function shoe() { const st = []; for (const [x, z] of [[.028, .12], [-.026, .12], [.034, .07], [-.03, .07], [0, .155], [.024, -.045], [-.022, -.045]]) st.push([x, z]);
  const up = (x, y, z) => { let d = smin(cone(x * 1.05, y * 1.12, z, [0, -.028, -.03], [.004, -.04, .13], .04, .034), cone(x, y, z, [0, .05, -.012], [0, -.02, -.016], .046, .044), .05); d = smin(d, ell(x, y, z, [.002, -.045, .1], [.046, .034, .085]), .03); d = max(d, -(y + .066)); return max(d, y - .052 + z * .3); };
  const so = (x, y, z) => { const w = .04 + .010 * cl((z) / .1) - .004 * cl(-z / .05); let d = max(hypot(x / (w / .045), max(0, abs(z - .05) - .085)) - .045, abs(y + .069) - .0075); for (const [a, b] of st) d = min(d, cone(x, y, z, [a, -.07, b], [a, -.09, b], .0085, .006)); return d; };
  return [mesh(up, [-.07, -.08, -.08], [.07, .09, .21], .0065), mesh(so, [-.07, -.1, -.08], [.07, -.05, .21], .0055)]; }
function head() { const f = (x, y, z) => { const ax = abs(x); let d = ell(x, y, z, [0, .03, -.012], [.083, .098, .098]); d = smin(d, cone(x * 1.0, y, z * .98, [0, -.035, .026], [0, -.108, .062], .066, .019), .05); d = smin(d, cone(ax, y, z, [.05, -.045, .0], [.016, -.108, .05], .022, .012), .04); // jaw line
      d = smin(d, cone(x, y, z, [0, -.02, .088], [0, -.048, .104], .004, .0055), .016); d = smin(d, box(ax, y, z, [.084, -.02, -.012], [.007, .028, .016], .006), .01); d = smin(d, cone(x, y, z, [0, -.06, -.03], [0, -.17, -.05], .042, .044), .03); return d; };
  return mesh(f, [-.11, -.17, -.13], [.11, .14, .13], .0062); }
// a lock of hair: a bent, flattened spike from the scalp. a = root, b = bulge, c = tip
export function lock(a, b, c, w, flat = .45, seg = 8, rad = 7) { const p = [], n = [], i = [], A = V(...a), Bb = V(...b), C = V(...c), out = A.clone().setY(A.y - .02).normalize();
  for (let s = 0; s <= seg; s++) { const t = s / seg, q = A.clone().multiplyScalar((1 - t) ** 2).addScaledVector(Bb, 2 * t * (1 - t)).addScaledVector(C, t * t), d = A.clone().multiplyScalar(-2 * (1 - t)).addScaledVector(Bb, 2 - 4 * t).addScaledVector(C, 2 * t).normalize(), X = V().crossVectors(d, out).normalize(), Y = V().crossVectors(X, d), r = w * (t < .25 ? mx(.75, 1, t / .25) : Math.pow(1 - (t - .25) / .75, .8)) + .0004;
    for (let k = 0; k < rad; k++) { const an = k / rad * PI * 2, nn = X.clone().multiplyScalar(cos(an) * flat).addScaledVector(Y, sin(an)).normalize(); const v = q.clone().addScaledVector(X, cos(an) * r).addScaledVector(Y, sin(an) * r * flat); p.push(v.x, v.y, v.z); n.push(nn.x, nn.y, nn.z); if (s < seg) { const u = s * rad + k, w2 = s * rad + (k + 1) % rad; i.push(u, w2, u + rad, w2, w2 + rad, u + rad); } } }
  return { p, n, i }; }
const cap = (r = 1, low = -.02) => mesh((x, y, z) => max(ell(x, y, z, [0, .034, -.016], [.091 * r, .104 * r, .106 * r]), min(low - y + z * .35, 1), z * .9 - y * .62 - .062), [-.12, -.14, -.14], [.12, .16, .12], .0075);
function rnd(s) { return () => (s = (s * 16807) % 2147483647) / 2147483647; }
/** Hair designs: wild = the rookie, tail = the captain, slick = the rival, crop, bob, puff */
function hair(kind) { const r = rnd({ wild: 7, tail: 11, slick: 5, crop: 3, bob: 9, puff: 17 }[kind] * 999 + 1), out = [], sc = .1; const dir = (az, el) => [sin(az) * cos(el) * .085, .035 + sin(el) * .098, cos(az) * cos(el) * .096 - .015];
  if (kind === 'puff') { out.push(mesh((x, y, z) => { let d = ell(x, y, z, [0, .075, -.03], [.135, .125, .135]); d += .011 * sin(x * 62 + 1) * sin(y * 58) * sin(z * 60 + 2); return max(d, z * .95 - y * .55 - .058); }, [-.17, -.08, -.2], [.17, .23, .13], .009)); return out; }
  out.push(cap(kind === 'slick' ? 1.02 : 1));
  if (kind === 'wild') { // windswept: every spike leans the same way, over a torn fringe
    for (const [n, el, len, w] of [[12, .1, .095, .034], [11, .5, .125, .04], [8, .95, .14, .042], [4, 1.35, .13, .04]]) for (let k = 0; k < n; k++) { const az = (k + r() * .6) / n * PI * 2; if (cos(az) > .62 && el < .4) continue; const a = dir(az, el), l = len * (.7 + r() * .65), d = [a[0] / sc, (a[1] - .035) / sc, a[2] / sc], lean = .05 * (.5 + r() * .7);
      out.push(lock(a, [a[0] + d[0] * l * .62 - lean * .2, a[1] + d[1] * l * .7 + .028, a[2] + d[2] * l * .55], [a[0] + d[0] * l * 1.15 - lean * (d[0] > .3 ? .25 : 1), a[1] + d[1] * l * .7 + .0 + .05 * (r() - .4), a[2] + d[2] * l * .8 - .03], w * (d[0] > .4 ? .78 : 1), .5)); }
    for (let k = 0; k < 8; k++) { const t = k / 7 * 2 - 1, a = [t * .068, .108 - abs(t) * .022, .056 - abs(t) * .03]; out.push(lock(a, [t * .1 + .016, .112 - abs(t) * .02, .132 - abs(t) * .04], [t * .088 + (k % 2 ? -.026 : .006), .02 + (k % 3) * .011 - abs(t) * .045, .112 - abs(t) * .045], .023, .4)); } }
  if (kind === 'tail') { for (let k = 0; k < 9; k++) { const t = k / 8 * 2 - 1, a = [t * .05, .112 - abs(t) * .016, .05]; out.push(lock(a, [t * .1, .1, .105 - abs(t) * .03], [t * .1 + .008, .0 - abs(t) * .07, .088 - abs(t) * .055], .02, .4)); }
    for (let k = 0; k < 9; k++) { const an = k / 9 * 6.28; out.push(lock([cos(an) * .016, .085 + sin(an) * .016, -.112], [cos(an) * .075, .12 + sin(an) * .06, -.26], [cos(an) * .05 + .02 * r(), -.06 - r() * .14, -.34 - r() * .07], .034, .6, 9)); } out.push(mesh((x, y, z) => hypot(hypot(x, y - .085) - .02, z + .112) - .009, [-.04, .04, -.13], [.04, .13, -.09], .005)); }
  if (kind === 'slick') for (let k = 0; k < 15; k++) { const t = k / 14 * 2 - 1, a = [t * .072, .085 - t * t * .05, .066 - abs(t) * .045]; out.push(lock(a, [t * .125, .17 - t * t * .08, -.02], [t * .085, .07 - t * t * .06 - r() * .03, -.17 - r() * .04], .026, .5)); }
  if (kind === 'crop') for (let k = 0; k < 34; k++) { const az = r() * 6.28, el = .25 + r() * 1.2, a = dir(az, el); if (cos(az) > .7 && el < .7) continue; out.push(lock(a, [a[0] * 1.2, a[1] * 1.15 + .01, a[2] * 1.2], [a[0] * 1.35 + .01, a[1] * 1.22 + .025, a[2] * 1.32], .02, .6, 4, 5)); }
  if (kind === 'bob') for (let k = 0; k < 20; k++) { const az = k / 20 * 6.28, f = cos(az) > .45, a = dir(az, .75); out.push(lock(a, [a[0] * 2 , .05, a[2] * 1.9 + .0], [sin(az) * (f ? .075 : .115), f ? .012 - r() * .01 : -.1 - r() * .03, cos(az) * .108 - .012], .034, .45)); }
  return out; }
function band() { return [lock([.012, .07, -.118], [.05, .1, -.24], [-.03, .05, -.42], .02, .16, 12, 6), lock([-.012, .066, -.118], [-.02, .02, -.25], [-.1, -.02, -.36], .019, .16, 12, 6), mesh((x, y, z) => { const e = ell(x, y, z, [0, .03, -.012], [.0945, .112, .108]); return max(abs(e) - .006, abs(y - .052 - z * -.18) - .0155); }, [-.12, .0, -.14], [.12, .11, .12], .0062)]; }
let shared; // body parts are the same for the whole cast
function body() { if (shared) return shared; const J = Object.fromEntries(Object.entries(B).map(([k, v]) => [k, restPos[v]])), sym = (a, b, c) => [a, b, c], L = [];
  const el = J.faL, wr = wristR[0], sh = J.uaL, hp = J.thL, kn = J.shL, an = ankR[0], le = (a, b, t) => a.map((v, i) => mx(v, b[i], t)), m1 = a => [-a[0], a[1], a[2]];
  const seg = [[B.pelvis, [0, .9, 0], [0, 1.1, 0], 1], [B.chest, [0, 1.16, .0], [0, 1.46, 0], 1]], arm = o => [[B.uaL + o, o ? m1(sh) : sh, o ? m1(el) : el, .5], [B.faL + o, o ? m1(el) : el, o ? m1(wr) : wr, .5]], leg = o => [[B.thL + o, o ? m1(hp) : hp, o ? m1(kn) : kn, .5], [B.shL + o, o ? m1(kn) : kn, o ? m1(an) : an, .5]];
  // jersey: loose, boxy, with sleeves that stand off the arm
  const sl = le(sh, el, .68), jersey = (x, y, z) => { const ax = abs(x); let d = cone(x * .74, y, z * 1.12, [0, 1.36, .0], [0, 1.04, .012], .145, .122); d = smin(d, cone(x * .76, y, z * 1.06, [0, 1.06, .01], [0, .80, .014], .128, .172), .08); d = smin(d, cone(ax, y, z, [.04, 1.475, -.01], [sh[0], 1.425, 0], .05, .066), .06); d = smin(d, cone(ax, y, z, [.07, 1.33, .06], [.075, 1.36, .05], .07, .07), .07);
    const s = cone(ax, y, z, sh, sl, .07, .084); const dx = sl[0] - sh[0], dy = sl[1] - sh[1], dz = sl[2] - sh[2], l = hypot(dx, dy, dz), cut = ((ax - sl[0]) * dx + (y - sl[1]) * dy + (z - sl[2]) * dz) / l; d = smin(d, max(s, cut), .035); d += .0035 * sin(y * 46 + x * 18 + sin(x * 30) * 1.2) * cl((1.22 - y) * 5) ; const neck = hypot(x, (z - .012) * 1.0) - .07 - max(0, y - 1.45) * .5; d = max(d, -max(neck, 1.462 - y - z * .5 + abs(x) * .45)); return max(d, .815 - y + .012 * sin(x * 14 + z * 20)); };
  L.push(part(mesh(jersey, [-.5, .78, -.24], [.5, 1.56, .24], .0105), 2, [...seg, arm(0)[0], arm(1)[0]], { k: 5 }));
  const shorts = (x, y, z) => { const ax = abs(x), kk = le(hp, kn, .66), dx = kk[0] - hp[0], dy = kk[1] - hp[1], dz = kk[2] - hp[2], l = hypot(dx, dy, dz), cut = ((ax - kk[0]) * dx + (y - kk[1]) * dy + (z - kk[2]) * dz) / l; let d = cone(ax, y, z, [hp[0] - .0, hp[1], hp[2]], kk, .092, .116); d = max(d, cut); d = smin(d, cone(x * .8, y, z * 1.08, [0, 1.02, .01], [0, .93, .01], .1, .104), .05); return max(d, y - .98) + .004 * sin(ax * 60 + y * 12) * cl((.85 - y) * 6); };
  L.push(part(mesh(shorts, [-.36, .56, -.2], [.36, 1.06, .2], .0115), 3, [[B.pelvis, [0, 1.02, 0], [0, .92, 0], .8], leg(0)[0], leg(1)[0]], { k: 4 }));
  for (const o of [0, 1]) { const s = o ? -1 : 1, a = (x, y, z) => { x *= s; let d = cone(x, y, z, sh, el, .05, .04); d = smin(d, cone(x, y, z, le(sh, el, .35), le(sh, el, .65), .05, .043), .03); d = smin(d, cone(x, y, z, le(el, wr, -.02), le(el, wr, .4), .04, .043), .03); return smin(d, cone(x, y, z, le(el, wr, .35), wr, .042, .027), .03); };
    L.push(part(mesh(a, o ? [-.74, 1.0, -.16] : [.12, 1.0, -.16], o ? [-.12, 1.52, .18] : [.74, 1.52, .18], .0095), 1, arm(o)));
    const lg = (x, y, z) => { x *= s; const ht = le(hp, kn, .42); let d = cone(x, y, z, ht, kn, .072, .056); d = smin(d, ell(x, y, z, [kn[0], kn[1], kn[2] + .012], [.05, .06, .052]), .04); const cf = le(kn, an, .3); d = smin(d, cone(x, y, z, [cf[0], cf[1] + .06, cf[2] - .016], [cf[0], cf[1] - .07, cf[2] - .016], .054, .05), .05); return smin(d, cone(x, y, z, le(kn, an, .3), [an[0], an[1] - .02, an[2]], .046, .038), .04); };
    L.push(part(mesh(lg, o ? [-.34, .04, -.14] : [.02, .04, -.14], o ? [-.02, 1.02, .2] : [.34, 1.02, .2], .0105), 4, leg(o))); }
  L.push(part(mesh((x, y, z) => cone(x, y, z, [0, 1.42, -.015], [0, 1.6, .02], .05, .044), [-.09, 1.38, -.1], [.09, 1.64, .1], .011), 1, [[B.chest, [0, 1.3, 0], [0, 1.48, 0], 1], [B.chest, [0, 1.3, 0], [0, 1.4, 0], .5]]));
  L.at(-1).rest = 1;
  HANDS.forEach((k, v) => { const h = hand(k); L.push(part(h, 9, [[B.haL]], { v: v + 1 })); L.push(part(flip(h), 9, [[B.haR]], { v: v + 11 })); });
  const [u, so] = shoe(); for (const o of [0, 1]) { const f = o ? flip : a => a; L.push(part(f(u), 5, [[B.ftL + o]])); L.push(part(f(so), 10, [[B.ftL + o]])); }
  L.push(part(head(), 8, [[B.head]])); return shared = L; }
// the neck is skinned to the head too, whose geometry lives in its own space: give it the rest offset
export const headRest = restInv[2];
export function figureGeometry(kind, withBand) { const L = body().map(a => { if (!a.rest) return a; return a; }); const H = hair(kind).map(m => part(m, 6, [[B.head]])); return merge([...L, ...H, ...(withBand ? band().map(m => part(m, 7, [[B.head]])) : [])]); }
export const HAND = { open: 1, grip: 2, fist: 3, point: 4, flat: 5 };

/** Where a held disc sits: centre, normal and forward, from a solved hand matrix. */
export function held(M, flipIt) { const e = M.elements, x = V(e[0], e[1], e[2]), p = V(0, -.1, .125).applyMatrix4(M); if ((x.y < 0) !== !!flipIt) x.negate(); return { p, n: x.normalize() }; }
export function rootMatrix(f) { return new THREE.Matrix4().compose(V(...(f.at || [0, 0, 0])), Q([f.rx || 0, f.ry || 0, f.rz || 0]), V(1, 1, 1).multiplyScalar(f.sc || 1)); }
/** Chibi: the same skeleton with a huge head and stubby limbs. */
export function chibi(M, root, k = 1.75) { const R = root.clone().invert(), a = V().setFromMatrixPosition(M[2]).applyMatrix4(R), up = new THREE.Matrix4().makeTranslation(0, .1, 0); M[2].premultiply(R).premultiply(up); const e = M[2].elements; for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e[i] *= k; M[2].premultiply(root); return M; }
