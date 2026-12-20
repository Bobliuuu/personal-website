// Nothing in this world has a colour. Surfaces only say how much of each ink they want: [pink, blue, yellow].
import * as THREE from 'three'; import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'; import { noise } from '/shared/glsl.js';
export { mergeGeometries }; export const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const K = { paper: [0, 0, 0], pink: [1, 0, 0], blue: [0, 1, 0], yel: [0, 0, 1], red: [1, 0, 1], green: [0, 1, 1], navy: [1, 1, 0], dark: [1, 1, .6], blush: [.28, 0, 0], sky: [0, .22, 0], lemon: [0, 0, .4], leaf: [0, .4, 1], peach: [.3, 0, .6], lilac: [.35, .3, 0] };
export const LIGHT = { value: new THREE.Vector3(-.55, .75, .5).normalize() };
const VERT = `varying vec3 vN,vP,vI;varying vec2 vUv;uniform float uT,uK;BEND_DECL
void main(){vUv=uv;vec3 p=position,n=normal;vI=vec3(0.);
#ifdef USE_INSTANCING
mat4 im=instanceMatrix;
#else
mat4 im=mat4(1.);
#endif
#ifdef USE_INSTANCING_COLOR
vI=instanceColor;
#endif
BEND
vec4 w=modelMatrix*im*vec4(p,1.);vN=normalize(mat3(modelMatrix)*mat3(im)*n);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
/** base + shade are ink triples; shade is laid in by light as a smooth ramp, which the press then screens into dots */
export function ink(base, shade = [0, .55, 0], o = {}) {
  return new THREE.ShaderMaterial({ side: o.side ?? THREE.FrontSide, transparent: !!o.cut, defines: o.map ? { MAP: 1 } : {}, uniforms: { a: { value: V(...base) }, b: { value: V(...shade) }, L: LIGHT, lo: { value: o.lo ?? -.35 }, hi: { value: o.hi ?? .75 }, map: { value: o.map || null }, uT: { value: 0 }, uK: { value: 0 }, inst: { value: o.inst ? 1 : 0 } }, vertexShader: VERT.replace('BEND_DECL', o.decl || '').replace('BEND', o.bend || ''), fragmentShader: `${noise}varying vec3 vN,vP,vI;varying vec2 vUv;uniform vec3 a,b,L;uniform float lo,hi,uT,uK,inst;uniform sampler2D map;void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float s=1.-smoothstep(lo,hi,dot(n,L));vec3 d=mix(a,vI,inst);
#ifdef MAP
vec4 tx=texture2D(map,vUv);${o.cut ? 'if(tx.a<.5)discard;' : ''}d=tx.rgb;
#endif
${o.frag || ''}
gl_FragColor=vec4(clamp(d+b*s,0.,1.),1.);}` }); }
export const flat = (d, o = {}) => { const m = ink(d, [0, 0, 0], o); return m; };
const hullMats = {}; const hull = (w, d, bend = '', decl = '') => hullMats[w + d + bend] ||= new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { d: { value: V(...d) }, uT: { value: 0 }, uK: { value: 0 } }, vertexShader: VERT.replace('BEND_DECL', decl).replace('BEND', bend).replace('gl_Position=projectionMatrix*viewMatrix*w;', `vec4 cp=projectionMatrix*viewMatrix*w;vec3 cn=mat3(viewMatrix)*vN;cp.xy+=normalize(cn.xy+1e-5)*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*${w.toFixed(4)}*cp.w;gl_Position=cp;`), fragmentShader: 'uniform vec3 d;void main(){gl_FragColor=vec4(d,1.);}' });
const shadowMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `void main(){
#ifdef USE_INSTANCING
mat4 im=instanceMatrix;
#else
mat4 im=mat4(1.);
#endif
gl_Position=projectionMatrix*viewMatrix*modelMatrix*im*vec4(position,1.);}`, fragmentShader: 'void main(){gl_FragColor=vec4(.0,.72,.0,1.);}' });
/** a page: scene + camera + the list of things that drop a flat printed shadow on the ground at y */
export class Page {
  constructor(clear = [0, 0, 0], fov = 32) { this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(fov, 1, .5, 400); this.clear = clear; this.casts = []; this.ground = 0; this.tick = () => {}; }
  add(geo, mat, p, o = {}) { const n = o.n, m = n ? new THREE.InstancedMesh(geo, mat, n) : new THREE.Mesh(geo, mat); if (p) m.position.set(...p); if (o.r) m.rotation.set(...o.r); if (o.s) typeof o.s === 'number' ? m.scale.setScalar(o.s) : m.scale.set(...o.s); m.frustumCulled = false; (o.to || this.scene).add(m); if (o.line !== 0) { const h_ = n ? new THREE.InstancedMesh(geo, hull(o.line || .0045, o.lineInk || [1, 1, 0], o.bend, o.decl), n) : new THREE.Mesh(geo, hull(o.line || .0045, o.lineInk || [1, 1, 0], o.bend, o.decl)); if (n) h_.instanceMatrix = m.instanceMatrix; h_.frustumCulled = false; m.add(h_); m.hull = h_; } if (o.cast !== 0 && o.cast !== undefined || o.cast === 1) { const s = n ? new THREE.InstancedMesh(geo, shadowMat, n) : new THREE.Mesh(geo, shadowMat); if (n) s.instanceMatrix = m.instanceMatrix; s.frustumCulled = false; s.matrixAutoUpdate = false; s.matrixWorldAutoUpdate = false; s.renderOrder = 5; this.scene.add(s); this.casts.push([m, s]); } return m; }
  group(p, to) { const g = new THREE.Group(); if (p) g.position.set(...p); (to || this.scene).add(g); return g; }
  frame(k, t, dt, portrait) { this.tick(k, t, dt, portrait); this.scene.updateMatrixWorld(); const L = LIGHT.value, y = this.ground + .02, M = new THREE.Matrix4().set(1, -L.x / L.y, 0, y * L.x / L.y, 0, 0, 0, y, 0, -L.z / L.y, 1, y * L.z / L.y, 0, 0, 0, 1); for (const [m, s] of this.casts) { s.matrixWorld.multiplyMatrices(M, m.matrixWorld); let v = m.visible, q = m; while (q = q.parent) v &&= q.visible; s.visible = v; } }
}
// ------------------------------------------------------------ lettering
const F = await (await fetch(new URL('./glyphs.json', import.meta.url))).json(), cache = {};
const shapes = ch => { if (cache[ch]) return cache[ch]; const sp = new THREE.ShapePath(), k = 1 / F.u; for (const c of F.g[ch].p.split(' ')) { const n = c.slice(1).split(',').map(v => v * k); if (c[0] === 'M') sp.moveTo(n[0], n[1]); else if (c[0] === 'L') sp.lineTo(n[0], n[1]); else if (c[0] === 'Q') sp.quadraticCurveTo(...n); else if (c[0] === 'C') sp.bezierCurveTo(...n); } return cache[ch] = sp.toShapes(); };
/** extruded word, origin bottom-centre, front at z=0, with face group 0 and wall group 1 */
export function word(s, size = 2, depth = .6, track = -.01) { let x = 0; const gs = [], k = size / .73; for (const ch of s) { const g = F.g[ch]; if (!g) { x += .3; continue; } const e = new THREE.ExtrudeGeometry(shapes(ch), { depth: depth / k, bevelEnabled: false, curveSegments: 7 }); e.translate(x, 0, -depth / k); gs.push(e); x += g.a / F.u + track; } const half = g => [0, 1].map(i => { const qs = g.groups.filter(q => q.materialIndex === i), c = new THREE.BufferGeometry(); for (const [n, z] of [['position', 3], ['normal', 3], ['uv', 2]]) c.setAttribute(n, new THREE.BufferAttribute(Float32Array.from(qs.flatMap(q => [...g.attributes[n].array.subarray(q.start * z, (q.start + q.count) * z)])), z)); return c; }); const a = [], b = []; for (const g of gs) { const [f, w] = half(g); a.push(f); b.push(w); } const out = mergeGeometries([mergeGeometries(a), mergeGeometries(b)], true); out.scale(k, k, k); out.translate(-x * k / 2, 0, 0); out.userData.w = x * k; return out; }
// ------------------------------------------------------------ parts bin
export const geo = { sph: (r, a = 28, b = 18) => new THREE.SphereGeometry(r, a, b), box: (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl: (a, b, h, n = 32) => new THREE.CylinderGeometry(a, b, h, n), cap: (r, l, n = 18) => new THREE.CapsuleGeometry(r, l, 8, n), tor: (r, t, a = TAU, n = 48) => new THREE.TorusGeometry(r, t, 14, n, a), lathe: (p, n = 48) => new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), n), cone: (r, h, n = 24) => new THREE.ConeGeometry(r, h, n), plane: (w, h, a = 1, b = 1) => new THREE.PlaneGeometry(w, h, a, b) };
export const tf = (g, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) => g.applyMatrix4(new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), V(...s)));
export const rbox = (w, h, d, r = .2) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -d / 2); return g; };
export const discGeo = (r = 1) => geo.lathe([[0, .12], [.5, .13], [.86, .09], [.97, .02], [1, -.07], [.96, -.15], [.92, -.14], [.93, -.05], [.84, .03], [0, .06]].map(([x, y]) => [x * r, y * r]), 64);
/** canvas whose red, green and blue channels are the three ink densities; 'lighter' gives true overprint */
export function plate(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'lighter'; draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; return t; }
export const P1 = '#f00', P2 = '#0f0', P3 = '#00f', PB = '#ff0', PY = '#f0f', BY = '#0ff', ALL = '#fff';
