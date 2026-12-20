// Modelling kit for the miniatures: merge-everything builder, an SDF sculptor, one painted-lead material.
import * as THREE from 'three';
import { rng, clamp } from '/shared/kit.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), V = new THREE.Vector3(), N3 = new THREE.Matrix3(), C = new THREE.Color();
const cache = new Map();
const geo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };
export const col = c => { C.set(c); return [C.r, C.g, C.b]; };

/** Collects every part of a miniature into one vertex-coloured mesh. m = [rough, metal, glow, snowcap] */
export class Builder {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.stack = []; this.base = new THREE.Matrix4(); }
  push(x, y, z, ry = 0, s = 1) { this.stack.push(this.base.clone()); this.base.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s))); return this; }
  pop() { this.base.copy(this.stack.pop()); return this; }
  add(g, color, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = 1, sy = 1, sz = 1, rough = .7, metal = 0, glow = 0, cap = 0, jitter = 0 } = {}) {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), S.set(s * sx, s * sy, s * sz)).premultiply(this.base);
    N3.getNormalMatrix(M); const o = this.p.length / 3, a = g.attributes.position, b = g.attributes.normal, own = g.attributes.color, k = color == null ? null : typeof color === 'string' || typeof color === 'number' ? col(color) : color;
    for (let i = 0; i < a.count; i++) {
      V.fromBufferAttribute(a, i).applyMatrix4(M); this.p.push(V.x, V.y, V.z);
      V.fromBufferAttribute(b, i).applyMatrix3(N3).normalize(); this.n.push(V.x, V.y, V.z);
      const j = jitter ? 1 + (((i * 7919) % 13) / 13 - .5) * jitter : 1;
      if (k) this.c.push(k[0] * j, k[1] * j, k[2] * j); else this.c.push(own.getX(i), own.getY(i), own.getZ(i));
      this.m.push(rough, metal, glow, cap);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(o + g.index.getX(i)); else for (let i = 0; i < a.count; i++) this.i.push(o + i);
    return this;
  }
  box(w, h, d, c, o = {}) { const r = Math.min(o.r ?? .03, w / 2.1, h / 2.1, d / 2.1); return this.add(geo(`b${w},${h},${d},${r}`, () => bevelBox(w, h, d, r)), c, o); }
  cyl(r1, r2, h, c, o = {}) { const k = o.seg || 20; return this.add(geo(`c${r1},${r2},${h},${k}`, () => new THREE.CylinderGeometry(r1, r2, h, k, 1)), c, o); }
  ball(r, c, o = {}) { return this.add(geo('s' + (o.seg || 18), () => new THREE.SphereGeometry(1, o.seg || 18, (o.seg || 18) * .7 | 0)), c, { ...o, s: r * (o.s || 1) }); }
  tube(pts, r, c, o = {}) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), o.n || pts.length * 5, r, o.seg || 6, !!o.closed), c, o); }
  rod(a, b, r, c, o = {}) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); const g = new THREE.CylinderGeometry(o.r2 ?? r, r, L, o.seg || 8, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); return this.add(g, c, { ...o, x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2 }); }
  lathe(pts, c, o = {}) { return this.add(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), o.seg || 48), c, o); }
  torus(R, r, c, o = {}) { return this.add(geo(`t${R},${r},${o.arc || 7}`, () => new THREE.TorusGeometry(R, r, 10, 40, o.arc || Math.PI * 2)), c, o); }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 4)); g.setIndex(this.i); return g;
  }
  mesh(mat) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = m.receiveShadow = true; return m; }
}

function bevelBox(w, h, d, r) { // rounded box with one bevel ring: cheap and catches light on every edge
  const g = new THREE.BoxGeometry(w, h, d, 3, 3, 3), a = g.attributes.position, n = g.attributes.normal, half = [w / 2, h / 2, d / 2];
  const v = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) {
    v.fromBufferAttribute(a, i); const q = ['x', 'y', 'z'].map((k, j) => { const s = Math.sign(v[k]), m = Math.abs(v[k]); return m > half[j] * .5 ? (m > half[j] * .99 ? s * half[j] : s * (half[j] - r)) : s * (half[j] - r); });
    c.set(clamp(q[0], -half[0] + r, half[0] - r), clamp(q[1], -half[1] + r, half[1] - r), clamp(q[2], -half[2] + r, half[2] - r)); v.set(q[0], q[1], q[2]).sub(c);
    if (v.lengthSq() > 1e-9 && [0, 1, 2].filter(j => Math.abs(q[j]) > half[j] - r * .5).length > 1) { v.normalize(); n.setXYZ(i, v.x, v.y, v.z); c.addScaledVector(v, r); a.setXYZ(i, c.x, c.y, c.z); } else a.setXYZ(i, q[0], q[1], q[2]);
  }
  return g;
}

/** Smooth-union capsules -> surface nets. prims: [ax,ay,az, bx,by,bz, ra, rb, color, flat?] */
export function sculpt(prims, cell = .035, k = .05, tweak) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], pr = prims.map(q => { const [ax, ay, az, bx, by, bz, ra, rb] = q; for (let j = 0; j < 3; j++) { const r = Math.max(ra, rb) + k + cell * 2; lo[j] = Math.min(lo[j], q[j] - r, q[j + 3] - r); hi[j] = Math.max(hi[j], q[j] + r, q[j + 3] + r); } const dx = bx - ax, dy = by - ay, dz = bz - az; return [ax, ay, az, dx, dy, dz, 1 / Math.max(1e-9, dx * dx + dy * dy + dz * dz), ra, rb, col(q[8])]; });
  const one = (q, x, y, z) => { const px = x - q[0], py = y - q[1], pz = z - q[2], t = clamp((px * q[3] + py * q[4] + pz * q[5]) * q[6]), a = px - q[3] * t, b = py - q[4] * t, c = pz - q[5] * t; return Math.sqrt(a * a + b * b + c * c) - (q[7] + (q[8] - q[7]) * t); };
  const f = (x, y, z) => { let d = 1e9; for (const q of pr) { const e = one(q, x, y, z), m = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - m * m * k * .25; } return tweak ? d + tweak(x, y, z) : d; };
  const n = [0, 1, 2].map(j => Math.ceil((hi[j] - lo[j]) / cell) + 1), [nx, ny, nz] = n, F = new Float32Array(nx * ny * nz), id = new Int32Array(nx * ny * nz).fill(-1);
  for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i++) F[i] = f(lo[0] + x * cell, lo[1] + y * cell, lo[2] + z * cell);
  const pos = [], nor = [], cs = [], idx = [], sx = 1, sy = nx, sz = nx * ny, O = [0, sx, sy, sx + sy, sz, sz + sx, sz + sy, sz + sx + sy], ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let z = 0; z < nz - 1; z++) for (let y = 0; y < ny - 1; y++) for (let x = 0; x < nx - 1; x++) {
    const i = x + y * sy + z * sz; let mask = 0; for (let j = 0; j < 8; j++) if (F[i + O[j]] < 0) mask |= 1 << j; if (!mask || mask === 255) continue;
    let c = 0, X = 0, Y = 0, Z = 0; for (const [a, b] of ED) { const va = F[i + O[a]], vb = F[i + O[b]]; if (va < 0 === vb < 0) continue; const t = va / (va - vb); X += (a & 1) + ((b & 1) - (a & 1)) * t; Y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; Z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; c++; }
    X = lo[0] + (x + X / c) * cell; Y = lo[1] + (y + Y / c) * cell; Z = lo[2] + (z + Z / c) * cell; id[i] = pos.length / 3; pos.push(X, Y, Z);
    const e = cell * .5, gx = f(X + e, Y, Z) - f(X - e, Y, Z), gy = f(X, Y + e, Z) - f(X, Y - e, Z), gz = f(X, Y, Z + e) - f(X, Y, Z - e), L = Math.hypot(gx, gy, gz) || 1; nor.push(gx / L, gy / L, gz / L);
    let bd = 1e9, bc; for (const q of pr) { const d = one(q, X, Y, Z); if (d < bd) { bd = d; bc = q[9]; } } cs.push(...bc);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); };
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
    const i = x + y * sy + z * sz, s = F[i] < 0;
    if (s !== F[i + sx] < 0) quad(id[i - sy - sz], id[i - sz], id[i - sy], id[i], !s);
    if (s !== F[i + sy] < 0) quad(id[i - sx - sz], id[i - sx], id[i - sz], id[i], !s);
    if (s !== F[i + sz] < 0) quad(id[i - sx - sy], id[i - sy], id[i - sx], id[i], !s);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cs, 3)); g.setIndex(idx); return g;
}

/** A painted tin figure, 1.75 m tall. Joints are [x,y,z]; y up, facing +z. */
export function figure(pose, c, cell = .036) {
  const sk = c.skin || '#c98f6b', { hip = [0, .95, 0], chest = [0, 1.36, 0], head = [0, 1.66, .02], hl = [-.3, .95, .1], hr = [.3, .95, .1], el = [-.3, 1.15, -.05], er = [.3, 1.15, -.05], fl = [-.12, .06, 0], fr = [.12, .06, 0], kl = [-.12, .5, .04], kr = [.12, .5, .04] } = pose;
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), up = [chest[0] - hip[0], chest[1] - hip[1], chest[2] - hip[2]], ul = Math.hypot(...up), u = up.map(v => v / ul);
  const shL = pose.shl || [chest[0] - .17, chest[1] + .04, chest[2]], shR = pose.shr || [chest[0] + .17, chest[1] + .04, chest[2]];
  const toe = pose.toe || [0, 0, .13], P = [
    [...hip, ...chest, .145, .165, c.coat], [...mix(hip, chest, .0), ...mix(hip, chest, .12), .16, .16, c.pants],
    [...shL, ...shR, .1, .1, c.coat], [...shL, ...el, .078, .065, c.coat], [...el, ...mix(el, hl, .85), .062, .052, c.coat], [...hl, ...hl, .062, .062, c.glove || sk],
    [...shR, ...er, .078, .065, c.coat], [...er, ...mix(er, hr, .85), .062, .052, c.coat], [...hr, ...hr, .062, .062, c.glove || sk],
    [hip[0] - .08, hip[1] - .04, hip[2], ...kl, .098, .075, c.pants], [...kl, ...mix(kl, fl, .85), .072, .058, c.pants], [hip[0] + .08, hip[1] - .04, hip[2], ...kr, .098, .075, c.pants], [...kr, ...mix(kr, fr, .85), .072, .058, c.pants],
    [...fl, fl[0] + toe[0], fl[1] + toe[1], fl[2] + toe[2], .062, .055, c.boot || '#2a2320'], [...fr, fr[0] + toe[0], fr[1] + toe[1], fr[2] + toe[2], .062, .055, c.boot || '#2a2320'],
    [...mix(chest, head, .45), ...mix(chest, head, .62), c.scarf ? .105 : .06, c.scarf ? .1 : .06, c.scarf || sk], [...head, head[0], head[1] + .03, head[2], .118, .115, sk],
  ];
  const hu = [head[0] + u[0] * .07, head[1] + .07 * u[1], head[2] + u[2] * .07 - .015];
  if (c.hat) P.push([...hu, hu[0] + u[0] * .05, hu[1] + u[1] * .05, hu[2] + u[2] * .05, .128, .1, c.hat], [hu[0] + u[0] * .17, hu[1] + u[1] * .17, hu[2] + u[2] * .17, hu[0] + u[0] * .18, hu[1] + u[1] * .18, hu[2] + u[2] * .18, .045, .045, c.pom || '#f2ede0']);
  else P.push([hu[0], hu[1] - .01, hu[2] - .02, hu[0], hu[1] + .02, hu[2] - .03, .122, .105, c.hair || '#1c1512'], ...(c.long ? [[hu[0], hu[1], hu[2] - .07, hu[0], hu[1] - .25, hu[2] - .1, .09, .07, c.hair || '#1c1512']] : []));
  return sculpt(P, cell, .035);
}

export const shared = { uT: { value: 0 }, uFrostLight: { value: 1 } };
/** Lead paint, snow caps, blinking lamps. Everything in the globes and on the sill uses it. */
export function paint(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1, side: opts.side ?? THREE.FrontSide, envMapIntensity: opts.env ?? 1 });
  m.onBeforeCompile = s => {
    s.uniforms.uT = shared.uT; s.uniforms.uGrain = { value: opts.grain ?? 1 };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aM;varying vec4 vM;varying vec3 vL;varying vec3 vNo;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvM=aM;vL=position;vNo=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vM;varying vec3 vL;varying vec3 vNo;uniform float uT,uGrain;
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float gCap,gSpark;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
{float n=n3(vL*9.)*.6+n3(vL*31.)*.4;float fine=n3(vL*90.);
diffuseColor.rgb*=1.+(n-.5)*.34*uGrain+(fine-.5)*.16*uGrain;
gCap=0.;gSpark=0.;if(vM.w>0.){float up=normalize(vNo).y;gCap=smoothstep(.42,.62,up+(n-.5)*.7-(1.-vM.w)*.9);
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.91,1.)*(.86+.14*fine),gCap);
vec3 c=floor(vL*70.);float r=h3(c);vec3 q=normalize(vec3(h3(c+3.1),h3(c+7.7),h3(c+5.3))*2.-1.);gSpark=gCap*step(.86,r)*pow(max(dot(q,normalize(vViewPosition)),0.),26.);}}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(clamp(vM.x+(n3(vL*22.)-.5)*.22,.04,1.),.82,gCap);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vM.y*(1.-gCap);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{float g=vM.z;if(g<0.){float id=h3(floor(vL*7.)+.5);g=-g*step(.35,fract(id*17.+floor(uT*(1.5+id*7.))*.618));}totalEmissiveRadiance+=vColor.rgb*g*(1.-gCap)+vec3(.8,.9,1.)*gSpark*5.;}`);
  };
  m.customProgramCacheKey = () => 'paint'; return m;
}

export const R = rng(20);
/** A spruce with uneven, drooping skirts. */
export function spruce(b, x, z, h, seed = 1) {
  const r = rng(seed * 91 + 7), L = 7; b.cyl(.05 * h / 3, .09 * h / 3, h * .3, '#3b2a20', { x, y: h * .1, z, seg: 8 });
  for (let i = 0; i < L; i++) {
    const t = i / L, R0 = h * .27 * (1 - t) ** .85 + .06, y = h * (.14 + t * .74), H = h * .26, seg = 26, g = new THREE.ConeGeometry(R0, H, seg, 4, true), a = g.attributes.position;
    for (let j = 0; j < a.count; j++) { const px = a.getX(j), py = a.getY(j), pz = a.getZ(j), u = .5 - py / H, an = Math.atan2(pz, px), k = 1 + u * (((j % (seg + 1)) % 2) * .3 - .12 + (r() - .5) * .16); a.setXYZ(j, px * k, py - u * u * H * (.16 + ((j % (seg + 1)) % 2) * .16), pz * k + Math.sin(an * 3) * .01); }
    g.computeVertexNormals(); b.add(g, ['#16382f', '#1b4236', '#133129'][i % 3], { x, y: y + H * .3, z, ry: r() * 6, cap: .92, rough: .9 });
  }
}
/** Snow ground disc with a supplied height function. */
export function ground(b, R0, hf, color, { rings = 46, seg = 96, rough = .85, cap = 0 } = {}) {
  const p = [], n = [], c = [], i = [];
  for (let r = 0; r <= rings; r++) for (let s = 0; s <= seg; s++) { const q = (r / rings) ** .8 * R0, a = s / seg * Math.PI * 2, x = Math.cos(a) * q, z = Math.sin(a) * q, y = hf(x, z), e = .06; p.push(x, y, z); V.set(hf(x - e, z) - hf(x + e, z), 2 * e, hf(x, z - e) - hf(x, z + e)).normalize(); n.push(V.x, V.y, V.z); c.push(...(typeof color === 'function' ? color(x, z, y) : col(color))); if (r < rings && s < seg) { const o = r * (seg + 1) + s; i.push(o, o + 1, o + seg + 1, o + 1, o + seg + 2, o + seg + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(i); b.add(g, null, { rough, cap });
}
/** Canvas texture helper. */
export function tex(w, h, draw, srgb = true) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
