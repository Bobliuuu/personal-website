// One sculpted athlete: a signed-distance body turned into a mesh, plus a small IK rig.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const len = Math.hypot, cl = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = cl(.5 + .5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };
// rounded cone (cheap: lerped radius) and scaled ellipsoid
const cone = (x, y, z, a, b) => { const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2], t = cl((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)); return len(px - bx * t, py - by * t, pz - bz * t) - (a[3] + (b[3] - a[3]) * t); };
const ell = (x, y, z, cx, cy, cz, rx, ry, rz) => { const px = x - cx, py = y - cy, pz = z - cz, k0 = len(px / rx, py / ry, pz / rz), k1 = len(px / (rx * rx), py / (ry * ry), pz / (rz * rz)); return k1 ? k0 * (k0 - 1) / k1 : -rx; };
/** rest pose: T, facing +z, hips at the origin, 1.85 m tall */
function field(x0, y, z, kit) {
  const x = Math.abs(x0); let d;
  d = ell(x, y, z, 0, -.01, 0, .168, .13, .112);
  d = smin(d, ell(x, y, z, 0, .16, .005, .14, .2, .098), .05);
  d = smin(d, ell(x, y, z, 0, .34, 0, .172, .2, .12), .05);
  d = smin(d, cone(x, y, z, [0, .47, -.012, .085], [.15, .47, -.012, .07]), .05);
  d = smin(d, ell(x, y, z, .082, .4, .07, .09, .065, .052), .03);
  d = smin(d, ell(x, y, z, .125, .31, -.035, .07, .15, .08), .04);
  d = smin(d, cone(x, y, z, [.04, .58, -.02, .04], [.14, .51, -.02, .035]), .04);
  d = smin(d, ell(x, y, z, .085, -.07, -.055, .092, .1, .085), .04);
  // head
  let hd = cone(x, y, z, [0, .5, -.015, .062], [0, .63, 0, .055]);
  hd = smin(hd, ell(x, y, z, 0, .725, .0, .077, .1, .096), .03); hd = smin(hd, ell(x, y, z, 0, .66, .035, .055, .055, .058), .03);
  hd = smin(hd, ell(x, y, z, 0, .695, .098, .013, .022, .018), .012); hd = smin(hd, ell(x, y, z, .075, .7, -.005, .01, .028, .018), .008);
  hd = smin(hd, ell(x, y, z, .028, .73, .082, .03, .012, .015), .014); hd = Math.max(hd, -ell(x, y, z, .03, .708, .104, .018, .012, .014) - .002);
  // hair: short, a little wild
  const w = Math.sin(x0 * 90 + y * 60) * Math.sin(z * 80 + y * 40) * .005 + Math.sin(x0 * 210) * Math.sin(y * 190 + z * 160) * .0025;
  let hair = ell(x, y, z, 0, .75, -.014, .088, .096, .104) + w; hair = Math.max(hair, -(y - .735 + (z > .03 ? -(z - .03) * .55 : (z + .0) * .9))); hd = Math.min(hd, hair);
  d = smin(d, hd, .025);
  // arm
  let a = ell(x, y, z, .205, .474, -.008, .074, .068, .07);
  a = smin(a, cone(x, y, z, [.2, .47, -.01, .054], [.48, .47, -.01, .039]), .03); a = smin(a, ell(x, y, z, .335, .472, .014, .085, .038, .036), .02);
  a = smin(a, cone(x, y, z, [.48, .47, -.01, .04], [.74, .47, 0, .026]), .015); a = smin(a, ell(x, y, z, .56, .472, 0, .08, .042, .038), .02);
  a = smin(a, ell(x, y, z, .805, .47, .004, .058, .017, .042), .016);
  for (let i = 0; i < 4; i++) { const fz = .035 - i * .021, l = [.075, .088, .082, .062][i]; a = smin(a, cone(x, y, z, [.845, .47, fz, .0105], [.845 + l, .462, fz * 1.12, .0085]), .006); }
  a = smin(a, cone(x, y, z, [.775, .468, .035, .014], [.835, .46, .078, .0095]), .01);
  // leg
  let g = cone(x, y, z, [.095, -.06, 0, .09], [.1, -.5, .012, .054]); g = smin(g, ell(x, y, z, .1, -.27, .03, .075, .17, .065), .03);
  g = smin(g, ell(x, y, z, .1, -.5, .035, .04, .045, .035), .02);
  g = smin(g, cone(x, y, z, [.1, -.5, .01, .052], [.1, -.92, -.015, .036]), .02); g = smin(g, ell(x, y, z, .103, -.64, -.028, .05, .13, .052), .025);
  // boot
  let b = cone(x, y, z, [.1, -.9, -.018, .045], [.1, -.955, -.03, .043]); b = smin(b, cone(x, y, z, [.1, -.965, -.045, .038], [.106, -.972, .1, .04]), .03); b = smin(b, ell(x, y, z, .108, -.978, .135, .044, .03, .066), .02);
  b = Math.max(b, -(y + 1.0)); for (const [sx, sz] of [[.08, -.07], [.12, -.07], [.075, .06], [.135, .07], [.085, .13], [.13, .15]]) b = Math.min(b, cone(x, y, z, [sx, -.995, sz, .013], [sx, -1.016, sz, .007]));
  g = Math.min(g, b);
  d = smin(d, a, .035); d = smin(d, g, .03);
  if (kit) {
    // loose jersey and shorts, real hems with an edge
    const fold = Math.sin(y * 46 + x0 * 22 + Math.sin(z * 30) * 1.4) * .004 + Math.sin(x0 * 60 - y * 18) * .003;
    let j = ell(x, y, z, 0, .3, 0, .19, .27, .137); j = smin(j, cone(x, y, z, [0, .46, -.012, .1], [.16, .472, -.012, .086]), .05); j = smin(j, cone(x, y, z, [0, .12, 0, .155], [0, -.1, 0, .175]), .06);
    j = Math.max(j * .9, Math.abs(z) - .15); j = smin(j, cone(x, y, z, [.17, .462, -.01, .076], [.37, .458, -.01, .071]), .05); j += fold;
    j = Math.max(j, -(y + .11 + Math.sin(x0 * 30) * .006), x - .375); j = Math.max(j, -(cone(x, y, z, [0, .54, .02, .06], [0, .7, .06, .1])));
    let h = cone(x, y, z, [.085, -.05, 0, .125], [.115, -.4, .012, .105]); h = smin(h, ell(x, y, z, 0, -.03, 0, .185, .12, .135), .04); h += fold * .9; h = Math.max(h, -(y + .41 + Math.sin(z * 40) * .006)); 
    d = Math.min(d, j, h);
  }
  return d;
}
/** naive surface nets over any field */
export function mesh(f, lo, hi, s) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), [nx, ny, nz] = n, D = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k);
  // coarse skip: a cell whose centre is far from the surface needs no fine samples
  const B = 4; D.fill(9);
  for (let k = 0; k < nz; k += B) for (let j = 0; j < ny; j += B) for (let i = 0; i < nx; i += B) { const c = f(lo[0] + (i + B / 2) * s, lo[1] + (j + B / 2) * s, lo[2] + (k + B / 2) * s), far = Math.abs(c) > s * B * 1.5; for (let c2 = k; c2 < Math.min(nz, k + B); c2++) for (let b = j; b < Math.min(ny, j + B); b++) for (let a = i; a < Math.min(nx, i + B); a++) D[at(a, b, c2)] = far ? c : f(lo[0] + a * s, lo[1] + b * s, lo[2] + c2 * s); }
  const id = new Int32Array(D.length).fill(-1), P = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let m = 0, cx = 0, cy = 0, cz = 0, c = 0; const v = [];
    for (let q = 0; q < 8; q++) { v[q] = D[at(i + (q & 1), j + (q >> 1 & 1), k + (q >> 2))]; if (v[q] < 0) m |= 1 << q; }
    if (!m || m === 255) continue;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) { const r = q | b; if (r === q || (v[q] < 0) === (v[r] < 0)) continue; const t = v[q] / (v[q] - v[r]); cx += (q & 1) + (b === 1 ? t : 0); cy += (q >> 1 & 1) + (b === 2 ? t : 0); cz += (q >> 2) + (b === 4 ? t : 0); c++; }
    id[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + cx / c) * s, lo[1] + (j + cy / c) * s, lo[2] + (k + cz / c) * s);
  }
  const quad = (a, b, c, d, fl) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; fl ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = D[at(i, j, k)] < 0;
    if (a !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], a);
    if (a !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], a);
    if (a !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], a); }
  const g = new THREE.BufferGeometry(), N = new Float32Array(P.length), e = s * .6;
  for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = len(a, b, c) || 1; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(I); return g;
}
const J = { hip: V(0, 0, 0), spine: V(0, .1, 0), chest: V(0, .27, 0), head: V(0, .55, -.01), clavL: V(.04, .48, -.01), clavR: V(-.04, .48, -.01), armL: V(.2, .47, -.01), armR: V(-.2, .47, -.01), foreL: V(.48, .47, -.01), foreR: V(-.48, .47, -.01), handL: V(.74, .47, 0), handR: V(-.74, .47, 0), thighL: V(.095, -.06, 0), thighR: V(-.095, -.06, 0), shinL: V(.1, -.5, .01), shinR: V(-.1, -.5, .01), footL: V(.1, -.92, -.015), footR: V(-.1, -.92, -.015) };
const NAMES = Object.keys(J), IX = Object.fromEntries(NAMES.map((n, i) => [n, i]));
export function athlete(step = .0125) {
  const g = mesh((x, y, z) => field(x, y, z, true), [-.98, -1.05, -.2], [.98, .9, .24], step), p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), y = p.getY(i), a = Math.abs(x), S = x >= 0 ? 'L' : 'R', w = {}; const add = (k, v) => { if (v > .001) w[k] = (w[k] || 0) + v; };
    if (y < .0 && a < .4) { // legs, with shorts following the thigh
      const l = ss(.03, -.15, y), side = ss(-.025, .025, x), kn = ss(-.43, -.57, y), ft = ss(-.89, -.95, y); add('hip', 1 - l);
      for (const [s, v] of [['L', side], ['R', 1 - side]]) { add('thigh' + s, l * v * (1 - kn)); add('shin' + s, l * v * kn * (1 - ft)); add('foot' + s, l * v * ft); }
    } else {
      const arm = y > .28 ? ss(.13, .25, a) : 0, cv = y > .3 ? ss(.03, .15, a) * ss(.34, .45, y) * (1 - arm) : 0, t = 1 - arm - cv, s1 = ss(.02, .16, y), s2 = ss(.18, .34, y), hd = ss(.53, .61, y) * (a < .16 ? 1 : 0);
      const fo = ss(.43, .53, a), ha = ss(.7, .78, a); add('arm' + S, arm * (1 - fo)); add('fore' + S, arm * fo * (1 - ha)); add('hand' + S, arm * ha); add('clav' + S, cv * (1 - hd));
      add('head', (t + cv) * hd); const r = t * (1 - hd); add('hip', r * (1 - s1)); add('spine', r * s1 * (1 - s2)); add('chest', r * s2);
    }
    const e = Object.entries(w).sort((u, v) => v[1] - u[1]).slice(0, 4), sum = e.reduce((s, u) => s + u[1], 0) || 1; e.forEach(([k, v], q) => { si[i * 4 + q] = IX[k]; sw[i * 4 + q] = v / sum; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setAttribute('rest', p.clone());
  g.boundingSphere = new THREE.Sphere(V(0, 0, 0), 1.4); return g;
}
const M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), tX = V(), tY = V(), tZ = V();
function frame(d0, f0, d1, f1, out) { const B = (m, d, f) => { tX.copy(d).normalize(); tY.copy(f).addScaledVector(tX, -f.dot(tX)).normalize(); tZ.crossVectors(tX, tY); return m.makeBasis(tX, tY, tZ); }; B(M1, d0, f0).transpose(); B(M2, d1, f1); return out.setFromRotationMatrix(M2.multiply(M1)); }
const eul = new THREE.Euler();
/** Pose in body space: lean the spine, put hands and feet somewhere, and the limbs follow. */
export class Rig {
  constructor(geo, mat) {
    this.bones = NAMES.map(n => { const b = new THREE.Bone(); b.name = n; return b; }); this.root = new THREE.Group(); this.root.add(...this.bones); this.bones.forEach((b, i) => b.position.copy(J[NAMES[i]]));
    this.mesh = new THREE.SkinnedMesh(geo, mat); this.mesh.frustumCulled = false; this.root.add(this.mesh); this.root.updateMatrixWorld(true); this.mesh.bind(new THREE.Skeleton(this.bones), new THREE.Matrix4());
    this.b = Object.fromEntries(this.bones.map(b => [b.name, b])); this.hand = { L: V(), R: V() };
    this.p = { bend: 0, side: 0, twist: 0, head: [0, 0, 0], hL: V(.3, -.1, .1), hR: V(-.3, -.1, .1), eL: V(1, -.2, -.8), eR: V(-1, -.2, -.8), fL: V(.11, -.93, 0), fR: V(-.11, -.93, 0), kL: V(.1, 0, 1), kR: V(-.1, 0, 1), toeL: 0, toeR: 0, shrug: 0, palmL: 0, palmR: 0 };
  }
  limb(S, T, pole, l1, l2, q0, q1, rd, rf, A, B) { // two-bone IK
    const d = tmpA.copy(T).sub(S); let L = d.length(); const m = (l1 + l2) * .998; if (L > m) { L = m; } d.normalize(); const e = tmpB.copy(pole).addScaledVector(d, -pole.dot(d)).normalize(), c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), s = Math.sqrt(Math.max(0, 1 - c * c));
    A.copy(S).addScaledVector(d, l1 * c).addScaledVector(e, l1 * s); B.copy(S).addScaledVector(d, L); tmpC.copy(A).sub(S); tmpD.copy(e).negate(); frame(rd, rf, tmpC, tmpD, q0); tmpC.copy(B).sub(A); frame(rd, rf, tmpC, tmpD, q1);
  }
  solve() {
    const b = this.b, p = this.p, h = .5; qa.setFromEuler(eul.set(p.bend * h, p.twist * h, p.side * h)); b.hip.position.set(0, 0, 0); b.hip.quaternion.identity();
    b.spine.quaternion.copy(qa); b.spine.position.copy(J.spine); b.chest.quaternion.copy(qa).multiply(qa); b.chest.position.copy(J.chest).sub(J.spine).applyQuaternion(qa).add(J.spine);
    const C = b.chest, at = (j, o) => o.copy(j).sub(J.chest).applyQuaternion(C.quaternion).add(C.position);
    at(J.head, b.head.position); b.head.quaternion.copy(C.quaternion).multiply(qb.setFromEuler(eul.set(...p.head)));
    for (const s of ['L', 'R']) { const k = s === 'L' ? 1 : -1, cv = b['clav' + s]; at(J['clav' + s], cv.position); cv.quaternion.copy(C.quaternion).multiply(qb.setFromEuler(eul.set(0, 0, k * p.shrug)));
      const S = tmpS.copy(J['arm' + s]).sub(J['clav' + s]).applyQuaternion(cv.quaternion).add(cv.position), T = tmpT.copy(p['h' + s]).applyQuaternion(C.quaternion).add(C.position), P = tmpP.copy(p['e' + s]).applyQuaternion(C.quaternion); b['arm' + s].position.copy(S);
      this.limb(S, T, P, .28, .26, b['arm' + s].quaternion, b['fore' + s].quaternion, rdA.set(k, 0, 0), rfA.set(0, 0, 1), b['fore' + s].position, b['hand' + s].position); b['hand' + s].quaternion.copy(b['fore' + s].quaternion).multiply(qb.setFromEuler(eul.set(k * p['palm' + s], 0, 0))); this.hand[s].set(k * .1, -.02, .02).applyQuaternion(b['hand' + s].quaternion).add(b['hand' + s].position);
      const H = tmpS.copy(J['thigh' + s]); b['thigh' + s].position.copy(H); this.limb(H, p['f' + s], p['k' + s], .44, .42, b['thigh' + s].quaternion, b['shin' + s].quaternion, rdA.set(0, -1, 0), rfA.set(0, 0, -1), b['shin' + s].position, b['foot' + s].position); b['foot' + s].quaternion.copy(b['shin' + s].quaternion).multiply(qb.setFromEuler(eul.set(p['toe' + s], 0, 0))); }
  }
}
const tmpA = V(), tmpB = V(), tmpC = V(), tmpD = V(), tmpS = V(), tmpT = V(), tmpP = V(), rdA = V(), rfA = V(), qa = Q(), qb = Q();
/** run cycle in body space; ph in turns, g = 0 jog .. 1 sprint. Returns pelvis bob. */
export function run(r, ph, g = 1) {
  const p = r.p, T = Math.PI * 2; p.bend = .12 + .12 * g; p.twist = Math.sin(ph * T) * .28; p.side = 0; p.head = [-.12 * g, -p.twist * .7, 0];
  for (const [s, k, o] of [['L', 1, 0], ['R', -1, .5]]) { const u = ((ph + o) % 1 + 1) % 1, f = p['f' + s];
    if (u < .34) { const t = u / .34; f.set(k * .07, -.9 + .02 * Math.sin(t * Math.PI), .34 - .86 * t); p['toe' + s] = -.15 + 1.0 * ss(.45, 1, t); }
    else { const t = (u - .34) / .66; f.set(k * .08, -.88 + Math.sin(Math.PI * Math.min(1, t * 1.18)) * (.34 + .2 * g), -.52 + .98 * ss(0, .85, t) - .12 * ss(.85, 1, t)); p['toe' + s] = .85 * (1 - ss(.2, .8, t)) - .15 * ss(.6, 1, t); }
    p['k' + s].set(k * .08, .1, 1); const a = -Math.cos((u - .05) * T); p['h' + s].set(k * (.24 - .06 * a), -.02 + .16 * Math.max(0, a) + .0, .1 + .3 * a); p['e' + s].set(k * .55, -.5, -1); }
  return Math.abs(Math.sin((ph + .08) * T)) * .05 * (1 + g);
}
/** a 175 g disc, radius 13.65 cm: crowned plate, flight rings, deep rim */
export function discGeo(seg = 128) {
  const c = [[0, .0305]]; for (let i = 1; i <= 26; i++) { const r = i / 26 * .112, ring = r > .075 && r < .108 ? Math.max(0, Math.sin((r - .075) / .0033 * Math.PI * 2)) * .00035 : 0; c.push([r, .0305 - .0035 * Math.pow(r / .112, 3) + ring]); }
  c.push([.12, .0258], [.1265, .0228], [.1315, .0182], [.1352, .0122], [.1365, .0065], [.136, .0018], [.134, 0], [.131, .0004], [.1292, .003], [.1285, .009], [.1278, .0155], [.1255, .0198], [.12, .0222], [.1, .0262], [.06, .028], [0, .028]);
  return new THREE.LatheGeometry(c.map(q => new THREE.Vector2(Math.max(q[0], .00001), q[1])).reverse(), seg);
}
