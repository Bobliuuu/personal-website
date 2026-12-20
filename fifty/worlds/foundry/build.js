// A small modelling kit: everything is bevelled, merged, and carries its own material in the vertices.
import * as THREE from 'three';
import { rng } from '/shared/kit.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const col = new THREE.Color();
// material types understood by the shader
export const M = { paint: 0, wood: 1, wall: 2, cloth: 3, metal: 4, tile: 5, brick: 6, glow: 7, print: 8, live: 9, leaf: 10, led: 11, eyes: 12, floor: 13, plain: 14, roof: 15, soil: 16 };

export class Builder {
  constructor(seed = 1) { this.buckets = new Map(); this.stack = [new THREE.Matrix4()]; this.room = 0; this.cast = true; this.r = rng(seed); this.mirror = null; this.bucket = null; }
  get m() { return this.stack[this.stack.length - 1]; }
  at(x, y, z, ry, fn, rx = 0, rz = 0, s = 1) {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry || 0, rz, 'YXZ'));
    this.stack.push(this.m.clone().multiply(new THREE.Matrix4().compose(V(x, y, z), q, typeof s === 'number' ? V(s, s, s) : V(...s)))); fn(this); this.stack.pop(); return this;
  }
  ghost(fn) { const c = this.cast; this.cast = false; fn(this); this.cast = c; return this; }
  to(name, fn) { const b = this.bucket; this.bucket = name; fn(this); this.bucket = b; return this; }
  _b() { const k = this.bucket ?? `${this.room}|${this.cast ? 1 : 0}`; let b = this.buckets.get(k); if (!b) this.buckets.set(k, b = { p: [], n: [], c: [], a: [], s: [], l: [], u: [], i: [], room: this.room, cast: this.cast }); return b; }
  /** raw: pos[], nor[], idx[], loc[] (optional), uv[] (optional) ; o: {c,t,r,e,x} colour, type, rough, emissive, aux */
  add(pos, nor, idx, o = {}, loc, uv) {
    const b = this._b(), base = b.p.length / 3, m = this.m, nm = new THREE.Matrix3().getNormalMatrix(m), v = V(), seed = o.seed ?? this.r() * 10;
    const t = o.t ?? 0; col.set(o.c ?? '#ccc'); if (o.v) { const k = 1 + (this.r() - .5) * o.v; col.multiplyScalar(k); }
    for (let i = 0; i < pos.length; i += 3) {
      v.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(m); b.p.push(v.x, v.y, v.z);
      v.set(nor[i], nor[i + 1], nor[i + 2]).applyMatrix3(nm).normalize(); b.n.push(v.x, v.y, v.z);
      b.c.push(col.r, col.g, col.b); b.a.push(t, o.r ?? .7, this.room, o.e ?? 0); b.s.push(seed, o.x ?? 0);
      const L = loc || pos; b.l.push(L[i], L[i + 1], L[i + 2]);
    }
    const n = pos.length / 3; for (let i = 0; i < n; i++) b.u.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0);
    const flip = m.determinant() < 0;
    for (let i = 0; i < idx.length; i += 3) flip ? b.i.push(base + idx[i], base + idx[i + 2], base + idx[i + 1]) : b.i.push(base + idx[i], base + idx[i + 1], base + idx[i + 2]);
    return this;
  }
  /** bevelled box; x,z centred, y is the BOTTOM (o.mid centres it) */
  box(x, y, z, w, h, d, o = {}) {
    const b = Math.min(o.b ?? .012, w * .45, h * .45, d * .45), hw = w / 2, hh = h / 2, hd = d / 2, cy = o.mid ? y : y + hh;
    const p = [], n = [], c = {}, L = [], long = w >= h && w >= d ? 0 : h >= d ? 1 : 2;
    let k = 0; for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) for (let f = 0; f < 3; f++) {
      const q = [sx * (hw - (f === 0 ? 0 : b)), sy * (hh - (f === 1 ? 0 : b)), sz * (hd - (f === 2 ? 0 : b))];
      p.push(x + q[0], cy + q[1], z + q[2]); n.push(f === 0 ? sx : 0, f === 1 ? sy : 0, f === 2 ? sz : 0);
      long === 0 ? L.push(q[0], q[1], q[2]) : long === 1 ? L.push(q[1], q[0], q[2]) : L.push(q[2], q[1], q[0]);
      c[`${sx}${sy}${sz}${f}`] = k++;
    }
    const I = [], tri = (a, e, f) => { // orient outward
      const A = V(p[a * 3] - x, p[a * 3 + 1] - cy, p[a * 3 + 2] - z), B = V(p[e * 3] - x, p[e * 3 + 1] - cy, p[e * 3 + 2] - z), C = V(p[f * 3] - x, p[f * 3 + 1] - cy, p[f * 3 + 2] - z);
      const N = B.clone().sub(A).cross(C.clone().sub(A)), ref = V(n[a * 3] + n[e * 3] + n[f * 3], n[a * 3 + 1] + n[e * 3 + 1] + n[f * 3 + 1], n[a * 3 + 2] + n[e * 3 + 2] + n[f * 3 + 2]); N.dot(ref) >= 0 ? I.push(a, e, f) : I.push(a, f, e);
    }, quad = (a, b1, c1, d1) => { tri(a, b1, c1); tri(a, c1, d1); }, g = (s, f) => c[s.join('') + f], S = [-1, 1];
    for (const s of S) { quad(g([s, -1, -1], 0), g([s, -1, 1], 0), g([s, 1, 1], 0), g([s, 1, -1], 0)); quad(g([-1, s, -1], 1), g([-1, s, 1], 1), g([1, s, 1], 1), g([1, s, -1], 1)); quad(g([-1, -1, s], 2), g([-1, 1, s], 2), g([1, 1, s], 2), g([1, -1, s], 2)); }
    for (const a of S) for (const e of S) { quad(g([a, e, -1], 0), g([a, e, 1], 0), g([a, e, 1], 1), g([a, e, -1], 1)); quad(g([a, -1, e], 0), g([a, 1, e], 0), g([a, 1, e], 2), g([a, -1, e], 2)); quad(g([-1, a, e], 1), g([1, a, e], 1), g([1, a, e], 2), g([-1, a, e], 2)); }
    for (const a of S) for (const e of S) for (const f of S) tri(g([a, e, f], 0), g([a, e, f], 1), g([a, e, f], 2));
    return this.add(p, n, I, o, L);
  }
  /** lathe around y. prof = [[r,y],...] bottom to top on the outside; a repeated point makes a crease */
  lathe(x, y, z, prof, o = {}) {
    const N = o.n ?? 18, arc = o.arc ?? Math.PI * 2, p = [], n = [], I = [], L = [], uv = [], K = prof.length, rows = [];
    for (let j = 0; j < K; j++) { // split normals at creases
      const a = prof[Math.max(0, j - 1)], b = prof[j], c = prof[Math.min(K - 1, j + 1)];
      const nn = (p0, p1) => { const dx = p1[0] - p0[0], dy = p1[1] - p0[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; };
      const n0 = nn(a, b), n1 = nn(b, c);
      if (j === 0) rows.push([b, n1]); else if (j === K - 1) rows.push([b, n0]);
      else if (n0[0] * n1[0] + n0[1] * n1[1] < .72) { rows.push([b, n0]); rows.push([b, n1, 1]); }
      else { const s = [n0[0] + n1[0], n0[1] + n1[1]], l = Math.hypot(...s) || 1; rows.push([b, [s[0] / l, s[1] / l]]); }
    }
    let vv = 0; rows.forEach(([b, nr], j) => { if (j) vv += Math.hypot(b[0] - rows[j - 1][0][0], b[1] - rows[j - 1][0][1]);
      for (let i = 0; i <= N; i++) { const t = i / N * arc, cs = Math.cos(t), sn = Math.sin(t); p.push(x + b[0] * cs, y + b[1], z + b[0] * sn); n.push(nr[0] * cs, nr[1], nr[0] * sn); L.push(vv, t * .25, b[0]); uv.push(i / N, j / (rows.length - 1)); } });
    for (let j = 0; j < rows.length - 1; j++) { if (rows[j + 1][2]) continue; for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, c = a + N + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } }
    return this.add(p, n, I, o, L, uv);
  }
  cyl(x, y, z, r, h, o = {}) { const b = Math.min(o.b ?? .01, r * .4, h * .4), r2 = o.r2 ?? r; return this.lathe(x, y, z, [[0, 0], [r - b, 0], [r, b], [r2, h - b], [r2 - b, h], [0, h]], o); }
  ball(x, y, z, r, o = {}) { const K = o.k ?? 10, pr = []; for (let i = 0; i <= K; i++) { const a = -Math.PI / 2 + Math.PI * i / K; pr.push([Math.max(0, Math.cos(a) * r), Math.sin(a) * r * (o.sy ?? 1)]); } return this.lathe(x, y, z, pr, o); }
  /** tube along points; r can be a function of t */
  tube(pts, r, o = {}) {
    const cv = new THREE.CatmullRomCurve3(pts.map(q => V(...q)), !!o.closed, 'catmullrom', o.tension ?? .5), S = o.seg ?? Math.max(4, pts.length * 5), N = o.n ?? 8, P = o.straight ? pts.map(q => V(...q)) : cv.getPoints(S), p = [], n = [], I = [], L = [], uv = [];
    let up = V(0, 1, 0), len = 0; const T = V(), B = V(), Nn = V();
    P.forEach((c, i) => {
      T.copy(P[Math.min(i + 1, P.length - 1)]).sub(P[Math.max(i - 1, 0)]).normalize(); if (i === 0 && Math.abs(T.y) > .9) up.set(1, 0, 0);
      B.crossVectors(T, up).normalize(); Nn.crossVectors(B, T).normalize(); up.copy(Nn); if (i) len += c.distanceTo(P[i - 1]); const R = typeof r === 'function' ? r(i / (P.length - 1)) : r;
      for (let j = 0; j <= N; j++) { const a = j / N * Math.PI * 2, cs = Math.cos(a), sn = Math.sin(a), nx = B.x * cs + Nn.x * sn, ny = B.y * cs + Nn.y * sn, nz = B.z * cs + Nn.z * sn; p.push(c.x + nx * R, c.y + ny * R, c.z + nz * R); n.push(nx, ny, nz); L.push(len, a * R, R); uv.push(j / N, i / (P.length - 1)); }
    });
    for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, c = a + N + 1; I.push(a, a + 1, c, a + 1, c + 1, c); }
    return this.add(p, n, I, o, L, uv);
  }
  /** flat quad facing +z, centred; uv rect from an atlas cell */
  quad(x, y, z, w, h, o = {}, cell) { const u = cell || [0, 0, 1, 1]; return this.add([x - w / 2, y - h / 2, z, x + w / 2, y - h / 2, z, x + w / 2, y + h / 2, z, x - w / 2, y + h / 2, z], [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], [0, 1, 2, 0, 2, 3], o, null, [u[0], u[1], u[2], u[1], u[2], u[3], u[0], u[3]]); }
  /** extruded polygon in XY, bevel-free, thickness d centred on z */
  prism(poly, d, o = {}) {
    const ccw = THREE.ShapeUtils.area(poly.map(q => new THREE.Vector2(...q))) > 0 ? poly : [...poly].reverse(), pts = ccw.map(q => new THREE.Vector2(...q)), tr = THREE.ShapeUtils.triangulateShape(pts, []), p = [], n = [], I = [];
    for (const s of [1, -1]) { const b = p.length / 3; pts.forEach(q => { p.push(q.x, q.y, s * d / 2); n.push(0, 0, s); }); tr.forEach(t => s > 0 ? I.push(b + t[0], b + t[1], b + t[2]) : I.push(b + t[0], b + t[2], b + t[1])); }
    pts.forEach((a, i) => { const c = pts[(i + 1) % pts.length], e = V(c.x - a.x, c.y - a.y, 0).normalize(), b = p.length / 3; p.push(a.x, a.y, d / 2, a.x, a.y, -d / 2, c.x, c.y, -d / 2, c.x, c.y, d / 2); for (let k = 0; k < 4; k++) n.push(e.y, -e.x, 0); I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    return this.add(p, n, I, o);
  }
  /** one curved leaf from origin along +y tilted by the current transform */
  leaf(x, y, z, len, wid, yaw, tilt, o = {}) {
    const p = [], n = [], I = [], uv = [], K = 4, cy = Math.cos(yaw), sy = Math.sin(yaw);
    for (let i = 0; i <= K; i++) { const t = i / K, w = wid * Math.sin(Math.PI * Math.pow(t, .75)) * .5 + (i === K ? 0 : .002), a = tilt + t * (o.curl ?? 1.1), px = Math.sin(tilt + t * (o.curl ?? 1.1) * .5) * len * t, py = Math.cos(tilt + t * (o.curl ?? 1.1) * .5) * len * t;
      for (const s of [-1, 0, 1]) { const lx = px + Math.abs(s) * -.12 * w * Math.cos(a), ly = py + Math.abs(s) * w * .35 * Math.sin(a), lz = s * w; p.push(x + lx * cy + lz * sy, y + ly, z - lx * sy + lz * cy); const nx = -Math.cos(a), ny = Math.sin(a), nz = s * .35; n.push(nx * cy + nz * sy, ny, -nx * sy + nz * cy); uv.push(s * .5 + .5, t); } }
    for (let i = 0; i < K; i++) for (const s of [0, 1]) { const a = i * 3 + s; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
    return this.add(p, n, I, { t: M.leaf, r: .5, ...o }, null, uv);
  }
  build() {
    const out = [];
    for (const [key, b] of this.buckets) { const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), n));
      f('position', b.p, 3); f('normal', b.n, 3); f('color', b.c, 3); f('aA', b.a, 4); f('aS', b.s, 2); f('aL', b.l, 3); f('uv', b.u, 2); g.setIndex(new THREE.BufferAttribute(new Uint32Array(b.i), 1)); out.push({ key, geo: g, room: b.room, cast: b.cast }); }
    return out;
  }
}

// ---- A jointed wooden figure, posed by hands and feet (two-bone IK) ----
export const PARTS = ['head', 'neck', 'chest', 'belly', 'hips', 'uaL', 'laL', 'uaR', 'laR', 'ulL', 'llL', 'ulR', 'llR', 'haL', 'haR', 'ftL', 'ftR'];
const ik = (a, t, l1, l2, pole) => { const d = t.clone().sub(a); let L = d.length(); const mx = (l1 + l2) * .999; if (L > mx) { d.multiplyScalar(mx / L); L = mx; } const n = d.clone().normalize(), c = (l1 * l1 + L * L - l2 * l2) / (2 * L), hgt = Math.sqrt(Math.max(0, l1 * l1 - c * c)), pl = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(); return [a.clone().addScaledVector(n, c).addScaledVector(pl, hgt), a.clone().add(d)]; };
const bone = (a, b, fwd, out) => { const y = b.clone().sub(a).normalize(), x = new THREE.Vector3().crossVectors(y, fwd).normalize(); if (x.lengthSq() < .1) x.set(1, 0, 0); const z = new THREE.Vector3().crossVectors(x, y); return out.makeBasis(x, y, z).setPosition(a); };
/** pose: {p:[x,y,z] hips, yaw, lean:[fwd,side], twist, hl,hr,fl,fr: targets relative to root (x right of figure), look:[yaw,pitch]} figure faces +z, height ~1.62 */
export function solve(pose, out) {
  const P = pose, e = new THREE.Euler(), hips = V(...P.p), q0 = new THREE.Quaternion().setFromEuler(e.set(0, P.yaw || 0, 0)), qh = q0.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler((P.lean?.[0] || 0) * .4, (P.twist || 0) * -.3, (P.hipt || 0), 'YXZ')));
  const qc = q0.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(P.lean?.[0] || 0, P.twist || 0, P.lean?.[1] || 0, 'YXZ')));
  const ax = (q, x, y, z) => V(x, y, z).applyQuaternion(q), waist = hips.clone().add(ax(qh, 0, .1, 0)), chest = waist.clone().add(ax(qc, 0, .13, 0)), neck = chest.clone().add(ax(qc, 0, .27, 0)), qHead = qc.clone().slerp(q0, .5).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(P.look?.[1] || 0, P.look?.[0] || 0, P.look?.[2] || 0, 'YXZ'))), head = neck.clone().add(ax(qHead, 0, .1, .01));
  const set = (k, pos, q) => out[PARTS.indexOf(k)].makeRotationFromQuaternion(q).setPosition(pos), f0 = ax(q0, 0, 0, 1), fc = ax(qc, 0, 0, 1), W = t => V(...t).applyQuaternion(q0).add(V(P.root?.[0] || 0, P.root?.[1] || 0, P.root?.[2] || 0));
  set('hips', hips, qh); set('belly', waist, qc.clone().slerp(qh, .5)); set('chest', chest, qc); set('neck', neck, qc); set('head', head, qHead);
  for (const [s, S] of [[1, 'L'], [-1, 'R']]) {
    const sh = chest.clone().add(ax(qc, .2 * s, .2, 0)), T = W(S === 'L' ? P.hl : P.hr), [el, hd] = ik(sh, T, .27, .25, ax(qc, (P.elb ?? .5) * s, -1, -.6)), dir = hd.clone().sub(el).normalize();
    bone(sh, el, fc, out[PARTS.indexOf('ua' + S)]); bone(el, hd, fc, out[PARTS.indexOf('la' + S)]); bone(hd, hd.clone().add(dir), fc, out[PARTS.indexOf('ha' + S)]);
    const hp = hips.clone().add(ax(qh, .095 * s, -.03, 0)), F = W(S === 'L' ? P.fl : P.fr), [kn, an] = ik(hp, F, .39, .38, ax(q0, (P.kno ?? .15) * s, .1, 1)); bone(hp, kn, f0, out[PARTS.indexOf('ul' + S)]); bone(kn, an, f0, out[PARTS.indexOf('ll' + S)]);
    const toe = P['t' + (S === 'L' ? 'l' : 'r')] || [0, 0, 1], td = V(...toe).applyQuaternion(q0).normalize(); const y = V(0, 1, 0); if (Math.abs(td.y) > .95) y.set(0, 0, -1); const x = new THREE.Vector3().crossVectors(y, td).normalize(), y2 = new THREE.Vector3().crossVectors(td, x); out[PARTS.indexOf('ft' + S)].makeBasis(x, y2, td).setPosition(an);
  }
  return out;
}
/** geometry for each part, in bone space (limbs run along +y), clothing colours by part */
export function figure(B, dress = {}) {
  const wood = { t: M.wood, c: '#d9a566', r: .45 }, sh = dress.shirt ? { t: M.cloth, c: dress.shirt, r: .95 } : wood, pt = dress.pants ? { t: M.cloth, c: dress.pants, r: .95 } : wood, shoe = { t: M.paint, c: dress.shoe || '#7a4a2a', r: .5 };
  const g = { head: b => { b.lathe(0, -.06, 0, [[0, 0], [.05, .005], [.082, .05], [.098, .12], [.092, .185], [.06, .232], [0, .25]], wood); if (dress.hair !== null) b.lathe(0, -.06, -.004, [[.104, .13], [.106, .16], [.1, .2], [.068, .245], [0, .264]], { t: M.paint, c: dress.hair || '#20191a', r: .55 }); dress.head?.(b); },
    neck: b => b.cyl(0, -.04, 0, .035, .1, wood), chest: b => b.at(0, 0, 0, 0, () => b.lathe(0, -.09, 0, [[0, 0], [.11, .01], [.15, .1], [.178, .22], [.17, .3], [.1, .355], [0, .37]], sh), 0, 0, [1.08, 1, .7]),
    belly: b => b.at(0, 0, 0, 0, () => b.ball(0, .02, 0, .125, { ...sh, k: 8, sy: 1.05 }), 0, 0, [1, 1, .78]), hips: b => b.at(0, 0, 0, 0, () => b.lathe(0, -.12, 0, [[0, 0], [.1, .02], [.15, .09], [.145, .17], [.1, .22], [0, .23]], pt), 0, 0, [1.05, 1, .75]) };
  const limb = (r0, r1, L, o) => b => { b.ball(0, 0, 0, r0 * 1.12, { ...o, k: 8 }); b.lathe(0, 0, 0, [[r0 * .7, .02], [r0, .07], [r0 * .95, L * .5], [r1, L - .05], [r1 * .7, L - .015]], o); };
  for (const S of ['L', 'R']) { g['ua' + S] = limb(.052, .04, .27, sh); g['la' + S] = limb(.04, .028, .25, dress.sleeve ? sh : wood); g['ul' + S] = limb(.074, .055, .39, pt); g['ll' + S] = limb(.055, .036, .38, dress.shorts ? wood : pt);
    g['ha' + S] = b => { b.ball(0, 0, 0, .03, { ...wood, k: 6 }); b.box(0, .015, 0, .05, .1, .026, { ...wood, b: .012 }); b.box(.032, .02, .006, .018, .05, .02, { ...wood, b: .008 }); };
    g['ft' + S] = b => { b.ball(0, 0, 0, .04, { ...wood, k: 6 }); b.box(0, -.085, .05, .085, .075, .23, { ...shoe, b: .03 }); b.box(0, -.098, .05, .09, .022, .24, { t: M.paint, c: dress.sole || '#e9e2d2', r: .7 }); }; }
  return g;
}
