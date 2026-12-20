// The puppet skeleton: pure functions, shared by the baker (bind pose) and the world.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), A = a => V(a[0], a[1], a[2]);
export const L = { hip: .088, thigh: .40, shin: .40, sh: .168, ua: .26, fa: .245, pel: .90, waist: .14, shY: .275, neck: .35 };
export const BIND = { p: [0, .9, 0], pr: [0, 0, 0], cr: [0, 0, 0], hr: [0, 0, 0], hL: [.168 + .321 + .0, 1.315 - .386, -.004], hR: [-.168 - .321, 1.315 - .386, -.004], eL: [0, .1, -1], eR: [0, .1, -1], fL: [.115, .09, 0], fR: [-.115, .09, 0], kL: [.08, 0, 1], kR: [-.08, 0, 1], tL: [0, .12, 0], tR: [0, -.12, 0] };
const e = new THREE.Euler(), q = new THREE.Quaternion(), X = V(), Y = V(), Z = V(), T = V(), M = new THREE.Matrix4();
const basis = (m, o, d, z) => { Y.copy(d).normalize(); Z.copy(z).addScaledVector(Y, -z.dot(Y)); if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1).addScaledVector(Y, -Y.z); Z.normalize(); X.crossVectors(Y, Z); m.makeBasis(X, Y, Z).setPosition(o); };
const ik = (a, t, l1, l2, pole, mid, end) => { T.subVectors(t, a); let d = T.length(); const m = (l1 + l2) * .9985; if (d > m) { T.multiplyScalar(m / d); d = m; } if (d < Math.abs(l1 - l2) + .02) d = Math.abs(l1 - l2) + .02; end.copy(a).addScaledVector(T.normalize(), d); const c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), s = Math.sqrt(Math.max(0, 1 - c * c)); Z.copy(pole).addScaledVector(T, -pole.dot(T)); if (Z.lengthSq() < 1e-6) Z.set(0, 0, 1); Z.normalize(); mid.copy(a).addScaledVector(T, c * l1).addScaledVector(Z, s * l1); };
const a = V(), t = V(), p = V(), mid = V(), end = V(), d = V(), hp = new THREE.Matrix4(), hc = new THREE.Matrix4();
/** pose -> 15 matrices in character space (x = their left, y up, z forward). 0 pelvis 1 chest 2 head 3-5 L arm 6-8 R arm 9-11 L leg 12-14 R leg */
export function solve(P, out) {
  hp.makeRotationFromEuler(e.set(P.pr[0], P.pr[1], P.pr[2], 'YXZ')).setPosition(P.p[0], P.p[1], P.p[2]); out[0].copy(hp);
  M.makeRotationFromEuler(e.set(P.cr[0], P.cr[1], P.cr[2], 'YXZ')).setPosition(0, L.waist, 0); hc.multiplyMatrices(hp, M); out[1].copy(hc);
  M.makeRotationFromEuler(e.set(P.hr[0], P.hr[1], P.hr[2], 'YXZ')).setPosition(0, L.neck, 0); out[2].multiplyMatrices(hc, M);
  for (const s of [1, -1]) { const k = s > 0 ? 'L' : 'R', b = s > 0 ? 3 : 6; a.set(s * L.sh, L.shY, 0).applyMatrix4(hc); t.copy(A(P['h' + k])); p.copy(A(P['e' + k])); ik(a, t, L.ua, L.fa, p, mid, end); basis(out[b], a, d.subVectors(mid, a), p); basis(out[b + 1], mid, d.subVectors(end, mid), p); const hd = P['d' + k]; basis(out[b + 2], end, hd ? A(hd) : d, P['n' + k] ? A(P['n' + k]) : p);
    const g = s > 0 ? 9 : 12; a.set(s * L.hip, -.04, 0).applyMatrix4(hp); t.copy(A(P['f' + k])); p.copy(A(P['k' + k])); ik(a, t, L.thigh, L.shin, p, mid, end); basis(out[g], a, d.subVectors(mid, a), p); basis(out[g + 1], mid, d.subVectors(end, mid), p); const r = P['t' + k]; out[g + 2].makeRotationFromEuler(e.set(r[0], r[1], r[2], 'YXZ')).setPosition(end); }
  return out;
}
export const bones = () => Array.from({ length: 15 }, () => new THREE.Matrix4());
export const inv = (() => { const b = solve(BIND, bones()); return b.map(m => m.clone().invert()); })();
export const blend = (A, B, t, o = {}) => { for (const k in A) if (Array.isArray(A[k])) { const b = B[k] || A[k], a = A[k]; const r = o[k] || (o[k] = [0, 0, 0]); for (let i = 0; i < 3; i++) r[i] = a[i] + (b[i] - a[i]) * t; } return o; };
