// Real flight of a 40 mm, 2.7 g ball: drag, gravity, Magnus lift, and a bounce that grips. Centimetres and seconds.
export const G = 981, KD = .001257, KM = .00175, BR = 2, HX = 137, HZ = 76.25;
export function step(p, v, w, dt) { const s = Math.hypot(v[0], v[1], v[2]); const ax = -KD * s * v[0] + KM * (w[1] * v[2] - w[2] * v[1]), ay = -G - KD * s * v[1] + KM * (w[2] * v[0] - w[0] * v[2]), az = -KD * s * v[2] + KM * (w[0] * v[1] - w[1] * v[0]); v[0] += ax * dt; v[1] += ay * dt; v[2] += az * dt; p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; }
export function bounce(p, v, w, y = 0, e = .9) { if (p[1] < y + BR && v[1] < 0) { p[1] = y + BR; const ux = v[0] + BR * w[2], uz = v[2] - BR * w[0], us = Math.hypot(ux, uz) || 1, j = Math.min(.4 * us, .475 * -v[1]); v[0] -= ux / us * j; v[2] -= uz / us * j; w[2] -= 1.5 * j * ux / us / BR; w[0] += 1.5 * j * uz / us / BR; v[1] *= -e; return true; } return false; }
export const over = p => Math.abs(p[0]) < HX + 1 && Math.abs(p[2]) < HZ + 1;
/** Whole path at a fixed time step: [{p, t}], plus bounce indices. */
export function fly(p, v, w, o = {}) { p = [...p]; v = [...v]; w = [...w]; const P = [[...p]], B = [], dt = 1 / 480; let t = 0; while (t < 3 && p[1] > (o.floor ?? -50) && Math.abs(p[0]) < (o.x ?? 235)) { step(p, v, w, dt); t += dt; if (over(p) && bounce(p, v, w)) B.push(P.length); P.push([...p]); } return { P, B, t, dt }; }
export const SHOTS = {
  loop: [[134, -6, -18], [-744, 359, 9], [10, 1, 709]], smash: [[81, 34, 42], [-1084, -56, -171], [-11, -16, 101]], chop: [[169, -18, 17], [-456, 330, -75], [-8, 40, -288]],
  serve: [[147, 16, -69], [-656, -218, 47], [20, 461, 58]], lob: [[229, -30, -30], [-328, 813, 13], [24, 6, 230]], post: [[190, 5, 135], [-1241, 167, -55], [0, -971, 7]]
};
