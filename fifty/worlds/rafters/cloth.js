// Position-based cloth: heavy wool on grommets, a weighted hem, air that only pushes on the face it meets.
import * as THREE from 'three';
export class Cloth {
  constructor(w, h, nx, ny, o = {}) {
    Object.assign(this, { w, h, nx, ny }); const n = this.n = nx * ny, p = this.p = new Float32Array(n * 3), m = this.m = new Float32Array(n).fill(1), uv = new Float32Array(n * 2), I = [], C = []; this.tail = o.tail || 0;
    const gx = 1 - (o.gather ?? .035); const id = (i, j) => j * nx + i;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = id(i, j), u = i / (nx - 1), v = j / (ny - 1); const cut = o.tail ? 1 - o.tail * (1 - Math.abs(u * 2 - 1)) * smoothy(v) : 1; p[k * 3] = (u - .5) * w * gx; p[k * 3 + 1] = -v * h * cut; p[k * 3 + 2] = Math.sin(u * 19 + (o.seed || 0)) * .05 * (.3 + v); uv[k * 2] = u; uv[k * 2 + 1] = 1 - v * cut; if (j < ny - 1 && i < nx - 1) { const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); (i + j) & 1 ? I.push(a, c, b, b, c, d) : I.push(a, c, d, a, d, b); } if (j === ny - 1) m[k] = .28; if (j === 0 && (i % (o.every || 4) === 0 || i === nx - 1)) m[k] = 0; }
    const flat = (k) => [uv[k * 2] * w, uv[k * 2 + 1] * h], add = (a, b, s) => { const A = flat(a), B = flat(b); C.push([a, b, Math.hypot(A[0] - B[0], A[1] - B[1]), s]); };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { if (i < nx - 1) add(id(i, j), id(i + 1, j), 1); if (j < ny - 1) add(id(i, j), id(i, j + 1), 1); if (i < nx - 1 && j < ny - 1) { add(id(i, j), id(i + 1, j + 1), .35); add(id(i + 1, j), id(i, j + 1), .35); } if (i < nx - 2) add(id(i, j), id(i + 2, j), j > ny - 3 ? .4 : .06); if (j < ny - 2) add(id(i, j), id(i, j + 2), .16); if (i < nx - 4 && j === ny - 1) add(id(i, j), id(i + 4, j), .25); }
    this.ci = new Uint16Array(C.flatMap(c => [c[0], c[1]])); this.cr = new Float32Array(C.map(c => c[2])); this.cs = new Float32Array(C.map(c => c[3])); this.q = p.slice(); this.base = p.slice();
    const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', this.ap = new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', this.an = new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(I); this.I = I; this.push = null; this.grab = null; this.seed = o.seed || 0; this.breeze = o.breeze ?? 1;
    for (let k = 0; k < 90; k++) this.step(1 / 60, k / 60, 4); this.done();
  }
  step(dt, t, it = 6) {
    const { p, q, m, n, an } = this, N = an.array, g = -9.8 * dt * dt, s = this.seed, B = this.breeze; const damp = .988;
    for (let i = 0; i < n; i++) { const a = i * 3; if (!m[i]) continue; const x = p[a], y = p[a + 1], z = p[a + 2];
      const wz = (Math.sin(t * .55 + s + x * .5) * .9 + Math.sin(t * 1.3 + s * 2 + y * .7 + x * .9) * .55 + Math.sin(t * .21 + s) * .9) * B, wx = Math.sin(t * .4 + s * 3 + y * .4) * .5 * B;
      const nx = N[a], nz = N[a + 2], f = (nx * wx + nz * wz) * dt * dt * 3.2; let vx = (x - q[a]) * damp, vy = (y - q[a + 1]) * damp, vz = (z - q[a + 2]) * damp; q[a] = x; q[a + 1] = y; q[a + 2] = z; p[a] = x + vx + nx * f; p[a + 1] = y + vy + g + N[a + 1] * f; p[a + 2] = z + vz + nz * f; }
    const P = this.push; if (P && P.s > .0005) for (let i = 0; i < n; i++) { if (!m[i]) continue; const a = i * 3, dx = p[a] - P.o.x, dy = p[a + 1] - P.o.y, dz = p[a + 2] - P.o.z, l = dx * P.d.x + dy * P.d.y + dz * P.d.z, ex = dx - P.d.x * l, ey = dy - P.d.y * l, ez = dz - P.d.z * l, r2 = ex * ex + ey * ey + ez * ez, k = Math.exp(-r2 / P.r) * P.s; p[a] += (P.d.x * .9 + P.m.x) * k; p[a + 1] += P.m.y * k; p[a + 2] += (P.d.z * .9 + P.m.z) * k; }
    const { ci, cr, cs } = this, G = this.grab; for (let k = 0; k < it; k++) { for (let c = 0; c < cr.length; c++) { const i = ci[c * 2], j = ci[c * 2 + 1], a = i * 3, b = j * 3, mi = m[i], mj = m[j], w = mi + mj; if (!w) continue; const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - cr[c]) / d / w * cs[c]; if (cs[c] < .3 && d > cr[c]) continue; const fa = f * mi, fb = f * mj; p[a] += dx * fa; p[a + 1] += dy * fa; p[a + 2] += dz * fa; p[b] -= dx * fb; p[b + 1] -= dy * fb; p[b + 2] -= dz * fb; } if (G) { const a = G.i * 3; p[a] += (G.x - p[a]) * .7; p[a + 1] += (G.y - p[a + 1]) * .7; p[a + 2] += (G.z - p[a + 2]) * .7; } }
    this.normals();
  }
  normals() { const N = this.an.array, p = this.p, I = this.I; N.fill(0); for (let t = 0; t < I.length; t += 3) { const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; } for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; } }
  done() { this.ap.needsUpdate = this.an.needsUpdate = true; }
}
const smoothy = v => v > .6 ? (v - .6) / .4 : 0;
