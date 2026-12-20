// Set-building kit: boxes with eased edges, walls with real window holes, canvases for anything printed.
import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), col = s => new THREE.Color(s);
export const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export const std = (color, rough = .8, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...o });
const strip = g => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); if (!g.attributes.normal) g.computeVertexNormals(); return g; };
/** World-space box mapping, so textures keep their true scale whatever they cover. */
export const wuv = (g, s = 1) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i)); b > a && b > c ? u.setXY(i, p.getX(i) / s, p.getZ(i) / s) : a > c ? u.setXY(i, p.getZ(i) / s, p.getY(i) / s) : u.setXY(i, p.getX(i) / s, p.getY(i) / s); } return g; };
const same = new Map();
export class Set_ {
  constructor(x0, x1) { this.g = new THREE.Group(); this.x0 = x0; this.x1 = x1; this.b = new Map(); this.tick = []; }
  add(geo, mat, o = {}) { geo = strip(geo); if (!mat.map && !Object.hasOwn(mat, 'onBeforeCompile') && mat.type === 'MeshStandardMaterial') { const k = [mat.color.getHex(), mat.roughness, mat.metalness, mat.side, mat.opacity, mat.emissive.getHex(), mat.emissiveIntensity].join(); mat = same.get(k) || (same.set(k, mat), mat); } if (mat.userData.s) wuv(geo, mat.userData.s); const k = mat.uuid + (o.noShadow ? 'n' : ''); if (!this.b.has(k)) this.b.set(k, { mat, o, l: [] }); this.b.get(k).l.push(geo); return this; }
  box(w, h, d, x, y, z, mat, r = 0, ry = 0) { const g = r ? new RoundedBoxGeometry(w, h, d, 1, r) : new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); return this.add(g.translate(x, y, z), mat); }
  cyl(r0, r1, h, x, y, z, mat, n = 14, rot) { const g = new THREE.CylinderGeometry(r0, r1, h, n); if (rot) g.rotateX(rot[0]).rotateY(rot[1] || 0).rotateZ(rot[2] || 0); return this.add(g.translate(x, y, z), mat); }
  tube(pts, r, mat, seg = 24, n = 6) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, n), mat); }
  plane(w, h, x, y, z, mat, rx = 0, ry = 0, rz = 0, o = { noShadow: 1 }) { const g = new THREE.PlaneGeometry(w, h); g.rotateZ(rz).rotateX(rx).rotateY(ry); return this.add(g.translate(x, y, z), mat, o); }
  /** axis 'x': a wall standing at x=at, spanning z [a0,a1]. axis 'z': at z=at, spanning x. holes: [a0,a1,y0,y1] */
  wall(axis, at, a0, a1, y0, y1, holes, t, mat) { const A = [...new Set([a0, a1, ...holes.flatMap(h => [h[0], h[1]])])].sort((a, b) => a - b), Y = [...new Set([y0, y1, ...holes.flatMap(h => [h[2], h[3]])])].sort((a, b) => a - b); for (let i = 0; i < A.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) { const ca = (A[i] + A[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2; if (holes.some(h => ca > h[0] && ca < h[1] && cy > h[2] && cy < h[3])) continue; const w = A[i + 1] - A[i], h = Y[j + 1] - Y[j]; axis === 'x' ? this.box(t, h, w, at, cy, ca, mat) : this.box(w, h, t, ca, cy, at, mat); } return this; }
  /** window joinery inside a hole */
  sash(axis, at, h, nx, ny, mat, skip = false, bar = .05, t = .1) { const [a0, a1, y0, y1] = h, put = (w, hh, a, y) => axis === 'x' ? this.box(t, hh, w, at, y, a, mat) : this.box(w, hh, t, a, y, at, mat); const W = a1 - a0, H = y1 - y0, f = bar * 1.7; put(W, f, (a0 + a1) / 2, y0 + f / 2); put(W, f, (a0 + a1) / 2, y1 - f / 2); put(f, H, a0 + f / 2, (y0 + y1) / 2); put(f, H, a1 - f / 2, (y0 + y1) / 2); if (!skip) { for (let i = 1; i < nx; i++) put(bar, H, a0 + W * i / nx, (y0 + y1) / 2); for (let j = 1; j < ny; j++) put(W, bar, (a0 + a1) / 2, y0 + H * j / ny); } return this; }
  mesh(m) { this.g.add(m); return m; }
  done() { for (const { mat, o, l } of this.b.values()) { const m = new THREE.Mesh(l.length > 1 ? mergeGeometries(l) : l[0], mat); m.castShadow = !o.noShadow && !mat.transparent; m.receiveShadow = true; this.g.add(m); } this.b.clear(); return this; }
}
export const mergeG = l => mergeGeometries(l.map(strip));

/** Leaves without leaves: a smooth volume whose edge and light are broken up by noise at leaf size. */
export const leafy = (color, k = 6, o = {}) => { const m = new THREE.MeshStandardMaterial({ color, roughness: .95, ...o }); m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLf;').replace('#include <project_vertex>', `#include <project_vertex>
{vec4 q=vec4(transformed,1.);
#ifdef USE_INSTANCING
q=instanceMatrix*q;
#endif
vLf=(modelMatrix*q).xyz;}`); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vLf;float lh(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}float ln(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(lh(i),lh(i+vec3(1,0,0)),f.x),mix(lh(i+vec3(0,1,0)),lh(i+vec3(1,1,0)),f.x),f.y),mix(mix(lh(i+vec3(0,0,1)),lh(i+vec3(1,0,1)),f.x),mix(lh(i+vec3(0,1,1)),lh(i+vec3(1,1,1)),f.x),f.y),f.z);}`)
  .replace('#include <color_fragment>', `#include <color_fragment>
vec3 lq=vLf*${k.toFixed(2)};float la=ln(lq),lb=ln(lq*2.6+4.),lc=la*.5+lb*.5;diffuseColor.rgb*=.35+1.25*lc*lc*1.6;`)
  .replace('#include <normal_fragment_maps>', `{float rim=dot(normal,normalize(vViewPosition));if(rim<.62*smoothstep(.25,.75,lc))discard;normal=normalize(normal+(vec3(ln(lq*1.7),ln(lq*1.7+9.),ln(lq*1.7+21.))-.5)*1.9);}`)
  .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#if NUM_DIR_LIGHTS>0
{vec3 vd=normalize(vViewPosition);float t=pow(max(dot(-vd,directionalLights[0].direction),0.),3.),e=1.-max(dot(normalize(vNormal),vd),0.);reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*t*e*e*.5;}
#endif`); }; return m; };
