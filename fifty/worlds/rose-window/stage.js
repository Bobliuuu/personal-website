// Render stage: baked procedural surfaces, MSAA HDR target, half-res AO, depth of field, bloom, film finish.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { dpr, h, coarse } from '/shared/kit.js';
import { hash } from '/shared/glsl.js';
export { THREE, mergeGeometries, mergeVertices, toCreasedNormals };

export const tileNoise = hash + /* glsl */`
float pn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,per),b=mod(i+1.,per);return mix(mix(hash12(a),hash12(vec2(b.x,a.y)),f.x),mix(hash12(vec2(a.x,b.y)),hash12(b),f.x),f.y);}
float pf(vec2 p,vec2 per){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*pn(p+float(i)*7.,per);p*=2.;per*=2.;a*=.5;}return s;}
vec2 pw(vec2 p,vec2 per){float d=9.,e=9.;vec2 i=floor(p);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec2 q=c+hash22(mod(c,per))-p;float l=dot(q,q);if(l<d){e=d;d=l;}else if(l<e)e=l;}return sqrt(vec2(d,e));}
float ln(float x,float w){return smoothstep(w,0.,abs(x));}
`;
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)));
quad.frustumCulled = false; const ocam = new THREE.Camera();
export const pass = (fs, uniforms = {}, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...o });
export function blit(r, mat, target) { quad.material = mat; const old = r.getRenderTarget(); r.setRenderTarget(target); r.render(quad, ocam); r.setRenderTarget(old); }

/** Bake GLSL to mipmapped PBR maps. `code` defines void surf(vec2 uv,out vec3 col,out float hgt,out float rough,out float metal); colours in sRGB. */
export function surface(r, code, { size = 1024, bump = 1, aspect = 1 } = {}) {
  const W = size, H = Math.round(size / aspect), head = tileNoise + code + '\nvarying vec2 vUv;uniform vec2 px;uniform float bump;';
  const mk = cs => { const t = new THREE.WebGLRenderTarget(W, H, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false, colorSpace: cs }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping; t.texture.anisotropy = 8; return t; };
  const u = { px: { value: new THREE.Vector2(1 / W, 1 / H) }, bump: { value: bump } }, run = (body, cs) => { const t = mk(cs), m = pass(head + `void main(){vec3 c;float h,r,m;${body}}`, u); blit(r, m, t); m.dispose(); return t.texture; };
  const map = run('surf(vUv,c,h,r,m);gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(2.2)),1.);', THREE.SRGBColorSpace);
  const roughnessMap = run('surf(vUv,c,h,r,m);gl_FragColor=vec4(1.,clamp(r,.03,1.),m,1.);', THREE.NoColorSpace);
  const normalMap = run('float a,b,d,e;surf(vUv+vec2(px.x,0.),c,a,r,m);surf(vUv-vec2(px.x,0.),c,b,r,m);surf(vUv+vec2(0.,px.y),c,d,r,m);surf(vUv-vec2(0.,px.y),c,e,r,m);gl_FragColor=vec4(normalize(vec3((b-a)*bump*40.,(e-d)*bump*40.,1.))*.5+.5,1.);', THREE.NoColorSpace);
  return { map, normalMap, roughnessMap, metalnessMap: roughnessMap, roughness: 1, metalness: 1 };
}
/** Environment light painted in GLSL: vec3 sky(vec3 d), linear HDR. */
export function environment(r, code) {
  const t = new THREE.WebGLRenderTarget(512, 256, { type: THREE.HalfFloatType, depthBuffer: false }); t.texture.mapping = THREE.EquirectangularReflectionMapping;
  blit(r, pass(tileNoise + code + 'varying vec2 vUv;void main(){float a=(vUv.x-.5)*6.2831853,b=(vUv.y-.5)*3.14159265;gl_FragColor=vec4(sky(vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a))),1.);}'), t);
  const p = new THREE.PMREMGenerator(r), e = p.fromEquirectangular(t.texture).texture; return e;
}
/** Canvas you can draw print on. draw(ctx, w, h) */
export function print(w, h2, draw, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h2; draw(c.getContext('2d'), w, h2);
  const t = new THREE.CanvasTexture(c); if (!o.data) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
export function wrap(g, text, x, y, w, lh) { let line = ''; for (const s of text.split(' ')) { const n = line ? line + ' ' + s : s; if (g.measureText(n).width > w && line) { g.fillText(line, x, y); y += lh; line = s; } else line = n; } if (line) g.fillText(line, x, y); return y + lh; }
export function fit(g, text, font, size, w) { do { g.font = font.replace('$', size); size -= 2; } while (g.measureText(text).width > w && size > 8); return size + 2; }

/** UVs from local position, so grain keeps one scale across every part. Long axis runs along u. */
export function boxUV(g, s = 1, off = null, axis = null) {
  if (g.index) g = g.toNonIndexed(); const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2); off ??= [Math.random() * 9, Math.random() * 9];
  g.computeBoundingBox(); const d = g.boundingBox.getSize(new THREE.Vector3()), long = axis ?? (d.x >= d.y && d.x >= d.z ? 0 : d.y >= d.z ? 1 : 2);
  for (let i = 0; i < p.count; i += 3) {
    let nx = 0, ny = 0, nz = 0; for (let k = 0; k < 3; k++) { nx += Math.abs(n.getX(i + k)); ny += Math.abs(n.getY(i + k)); nz += Math.abs(n.getZ(i + k)); }
    const a = nx > ny && nx > nz ? 0 : ny > nz ? 1 : 2; let u = a === long ? (long + 1) % 3 : long, v = 3 - a - u;
    for (let k = 0; k < 3; k++) { const q = [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]; uv[(i + k) * 2] = q[u] * s + off[0]; uv[(i + k) * 2 + 1] = q[v] * s + off[1]; }
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
export const rbox = (w, h, d, r = 0.02, s = 1, seg = 2) => boxUV(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2.01, h / 2.01, d / 2.01)), s);
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); return g; };
/** Collect geometry per material, then emit one mesh each. */
export class Kit {
  constructor() { this.m = new Map(); }
  add(mat, g, ...t) { if (t.length) at(g, ...t); if (g.index) g = g.toNonIndexed(); for (const k in g.attributes) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); (this.m.get(mat) ?? this.m.set(mat, []).get(mat)).push(g); return this; }
  build(parent = new THREE.Group(), o = {}) { for (const [mat, gs] of this.m) { const me = new THREE.Mesh(mergeGeometries(gs), mat); me.castShadow = o.cast ?? !mat.transparent; me.receiveShadow = true; parent.add(me); } return parent; }
}
/** Glyph outlines traced from any loaded font, as THREE.Shapes. Baseline at y=0, height in world units of the em. */
export function letters(text, font, em = 1, spacing = 0) {
  const S = 220, P = 24, c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), out = []; let x = 0;
  for (const ch of text) {
    g.font = font.replace('$', S); const adv = g.measureText(ch).width; if (ch === ' ') { x += adv / S * em + spacing; continue; }
    const W = c.width = Math.ceil(adv) + P * 2 + 60, H = c.height = Math.ceil(S * 1.5); g.font = font.replace('$', S); g.fillStyle = '#fff'; g.fillText(ch, P + 30, S * 1.1);
    const A = g.getImageData(0, 0, W, H).data, v = (i, j) => A[(j * W + i) * 4 + 3] / 255, next = new Map(), pt = new Map();
    for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
      const a = v(i, j), b = v(i + 1, j), d = v(i + 1, j + 1), e = v(i, j + 1), k = (a > .5) | (b > .5) << 1 | (d > .5) << 2 | (e > .5) << 3; if (!k || k === 15) continue;
      const E = [2 * (j * W + i), 2 * (j * W + i + 1) + 1, 2 * ((j + 1) * W + i), 2 * (j * W + i) + 1], f = (p, q) => (.5 - p) / (q - p), PT = [() => [i + f(a, b), j], () => [i + 1, j + f(b, d)], () => [i + f(e, d), j + 1], () => [i, j + f(a, e)]];
      const seg = { 1: [[3, 0]], 2: [[0, 1]], 3: [[3, 1]], 4: [[1, 2]], 5: [[3, 0], [1, 2]], 6: [[0, 2]], 7: [[3, 2]], 8: [[2, 3]], 9: [[2, 0]], 10: [[0, 1], [2, 3]], 11: [[2, 1]], 12: [[1, 3]], 13: [[1, 0]], 14: [[0, 3]] }[k];
      for (const [p, q] of seg) { next.set(E[p], E[q]); pt.set(E[p], PT[p]()); pt.set(E[q], PT[q]()); }
    }
    const loops = []; while (next.size) { let s = next.keys().next().value; const L = []; while (next.has(s)) { L.push(pt.get(s)); const n = next.get(s); next.delete(s); s = n; } if (L.length > 12) loops.push(L); }
    const simp = (L, e) => { const keep = new Uint8Array(L.length); keep[0] = keep[L.length - 1] = 1; const st = [[0, L.length - 1]]; while (st.length) { const [a, b] = st.pop(); let m = e, k = -1; const dx = L[b][0] - L[a][0], dy = L[b][1] - L[a][1], l = Math.hypot(dx, dy) || 1e-6; for (let i = a + 1; i < b; i++) { const q = l < 1e-3 ? Math.hypot(L[i][0] - L[a][0], L[i][1] - L[a][1]) : Math.abs((L[i][0] - L[a][0]) * dy - (L[i][1] - L[a][1]) * dx) / l; if (q > m) { m = q; k = i; } } if (k > 0) { keep[k] = 1; st.push([a, k], [k, b]); } } return L.filter((_, i) => keep[i]); };
    const area = L => L.reduce((s, p, i) => { const q = L[(i + 1) % L.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2, half = L => { const m = L.length >> 1; return [...simp(L.slice(0, m + 1), .35), ...simp([...L.slice(m), L[0]], .35).slice(1, -1)]; };
    const S2 = loops.map(L => ({ a: area(L), p: half(L).map(q => new THREE.Vector2((q[0] - P - 30) / S * em, (S * 1.1 - q[1]) / S * em)) })), big = S2.reduce((m, l) => Math.abs(l.a) > Math.abs(m.a) ? l : m, S2[0]), sg = Math.sign(big.a);
    const outer = S2.filter(l => Math.sign(l.a) === sg).map(l => ({ s: new THREE.Shape(l.p), l })); for (const l of S2) if (Math.sign(l.a) !== sg) { const o = outer.find(o => inside(o.l.p, l.p[0])) ?? outer[0]; o.s.holes.push(new THREE.Path(l.p)); }
    out.push({ ch, x, w: adv / S * em, shapes: outer.map(o => o.s) }); x += adv / S * em + spacing;
  } out.width = x - spacing; return out;
}
const inside = (P, q) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i].y > q.y) !== (P[j].y > q.y) && q.x < (P[j].x - P[i].x) * (q.y - P[i].y) / (P[j].y - P[i].y) + P[i].x) c = !c; return c; };
export function solid(shapes, depth, bevel = 0.02, crease = .6) { let g = new THREE.ExtrudeGeometry(shapes, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10 }); g.translate(0, 0, bevel); return toCreasedNormals(g, crease); }

/** Camera shot that fits w x h world units around `at` in any aspect. */
export function frame(cam, s) { const t = Math.tan(cam.fov * Math.PI / 360), d = Math.max(s.h / 2 / t, s.w / 2 / (t * cam.aspect)), c = Math.cos(s.pitch); cam.position.set(s.x + Math.sin(s.yaw) * c * d, s.y + Math.sin(s.pitch) * d, s.z + Math.cos(s.yaw) * c * d); cam.up.set(Math.sin(s.roll || 0), Math.cos(s.roll || 0), 0); cam.lookAt(s.x, s.y, s.z); return d; }

export class Stage {
  constructor(o = {}) {
    const r = this.r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false, depth: false }); r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.autoClear = true;
    Object.assign(r.domElement.style, { position: 'fixed', inset: 0, width: '100%', height: '100%', display: 'block' }); r.domElement.setAttribute('aria-hidden', 'true'); (o.parent ?? document.body).prepend(r.domElement);
    this.max = o.dpr ?? 1.6; this.q = 1; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(o.fov ?? 30, 1, o.near ?? .1, o.far ?? 200); this.slow = 0; this.n = 0;
    const V = v => ({ value: v }); this.u = { tC: V(null), tP: V(null), tA: V(null), tB: V(null), tD: V(null), px: V(new THREE.Vector2()), proj: V(new THREE.Matrix4()), ip: V(new THREE.Matrix4()), focus: V(10), aper: V(o.aperture ?? .02), maxC: V(o.maxCoc ?? 14), ao: V(o.ao ?? 1), aoR: V(o.aoRadius ?? .5), bloom: V(o.bloom ?? .06), expo: V(o.exposure ?? 1), vig: V(o.vignette ?? .35), grain: V(o.grain ?? .03), sat: V(o.sat ?? 1), lift: V(new THREE.Color(...(o.lift ?? [0, 0, 0]))), gain: V(new THREE.Color(...(o.gain ?? [1, 1, 1]))), contrast: V(o.contrast ?? 1), time: V(0), src: V(null), dir: V(0), fade: V(0), fadeC: V(new THREE.Color(0, 0, 0)), asp: V(1), ...(o.uniforms ?? {}) };
    const dep = 'varying vec2 vUv;uniform sampler2D tD,tC,tP,tA,tB,src;uniform vec2 px;uniform mat4 proj,ip;uniform float focus,aper,maxC,ao,aoR,time,asp;vec3 vp(vec2 u){vec4 q=ip*vec4(u*2.-1.,texture2D(tD,u).r*2.-1.,1.);return q.xyz/q.w;}float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}';
    this.mAO = pass(dep + `void main(){vec3 p=vp(vUv);if(-p.z>${(o.aoFar ?? 120).toFixed(1)}){gl_FragColor=vec4(1.);return;}vec3 a=vp(vUv+vec2(px.x,0.))-p,b=p-vp(vUv-vec2(px.x,0.)),c=vp(vUv+vec2(0.,px.y))-p,d=p-vp(vUv-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));float rot=ign(gl_FragCoord.xy)*6.2831,o=0.;float R=min(aoR*proj[1][1]*.5/-p.z,.16);for(int i=0;i<14;i++){float f=(float(i)+.5)/14.;float an=rot+float(i)*2.39996;vec2 q=vUv+vec2(cos(an)/asp,sin(an))*R*f;vec3 v=vp(q)-p;float l=length(v)+1e-4;o+=max(0.,dot(n,v)/l-.12)*smoothstep(1.,.0,l/(aoR*1.4))*1.5;}gl_FragColor=vec4(vec3(pow(clamp(1.-o/14.*2.2,0.,1.),1.4)),1.);}`, this.u);
    this.mP = pass(dep + `void main(){vec3 c=vec3(0.);float A=0.;for(int i=0;i<4;i++){vec2 o=(vec2(i&1,i>>1)-.5);vec3 q=texture2D(tC,vUv+o*px*.5).rgb;if(!any(isnan(q)))c+=clamp(q,0.,12.)*.25;}for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++)A+=texture2D(tA,vUv+(vec2(x,y)-.5)*px).r/16.;float z=-vp(vUv).z;float coc=aper*(z-focus)/max(z,.01)/px.y*proj[1][1]*.5;gl_FragColor=vec4(c*mix(1.,A,ao),clamp(coc,-maxC,maxC));}`, this.u);
    this.mB = pass(dep + `void main(){vec4 c=texture2D(tP,vUv);float me=abs(c.a);vec3 s=c.rgb;float w=1.;float rot=ign(gl_FragCoord.xy)*6.2831;for(int i=1;i<${o.taps ?? 40};i++){float r=sqrt(float(i)/${(o.taps ?? 40).toFixed(1)})*maxC,a=float(i)*2.39996+rot;vec4 q=texture2D(tP,vUv+vec2(cos(a),sin(a))*r*px);float k=abs(q.a);if(q.a>c.a+.5)k=min(k,me*1.2);float m=smoothstep(r-1.,r+1.,k);s+=q.rgb*m;w+=m;}gl_FragColor=vec4(s/w,me);}`, this.u);
    this.mDown = pass('varying vec2 vUv;uniform sampler2D src;uniform vec2 px;void main(){vec3 c=texture2D(src,vUv).rgb*.25;for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1)*2.-1.;c+=texture2D(src,vUv+o*px).rgb*.1875;}gl_FragColor=vec4(c,1.);}', { src: V(null), px: V(new THREE.Vector2()) });
    this.mUp = pass('varying vec2 vUv;uniform sampler2D src;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture2D(src,vUv+vec2(x,y)*px).rgb*(x==0?2.:1.)*(y==0?2.:1.)/16.;gl_FragColor=vec4(c,1.);}', { src: V(null), px: V(new THREE.Vector2()) }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mF = pass(dep + `uniform float bloom,expo,vig,grain,sat,contrast,fade;uniform vec3 lift,gain,fadeC;${hash}
      vec3 film(vec3 x){x=max(x,0.);vec3 a=x*(x*2.43+.035),b=x*(x*2.35+.60)+.13;return clamp(a/b,0.,1.);}
      ${o.finish ?? 'vec3 finish(vec3 c,vec2 uv){return c;}'}
      void main(){vec4 B=texture2D(tB,vUv);vec3 c=texture2D(tC,vUv).rgb;if(any(isnan(c)))c=B.rgb;float A=0.;for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++)A+=texture2D(tA,vUv+(vec2(x,y)-.5)*px).r/16.;c*=mix(1.,A,ao);c=mix(c,B.rgb,smoothstep(1.,2.4,B.a));c+=texture2D(src,vUv).rgb*bloom;vec2 q=(vUv-.5)*vec2(min(asp,1.4),1.);c*=1.-vig*smoothstep(.1,.95,dot(q,q)*2.);c=finish(c,vUv);c=film(c*expo*gain+lift);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=mix(vec3(.5),pow(c,vec3(.4545)),contrast);c+=(hash13(vec3(gl_FragCoord.xy,fract(time)*91.))-.5)*grain*(1.-l*.6);c=mix(c,fadeC,fade);gl_FragColor=vec4(c,1.);}`, this.u);
    addEventListener('resize', () => this.size()); this.size(); this.hot = []; this.links = o.links ?? document.body.appendChild(h('div.hots'));
  }
  size() {
    const w = innerWidth, hh = innerHeight, d = Math.max(.75, dpr(this.max) * this.q), W = Math.round(w * d), H = Math.round(hh * d); this.r.setPixelRatio(1); this.r.setSize(W, H, false); this.cam.aspect = w / hh; this.cam.updateProjectionMatrix();
    for (const t of this.rts ?? []) t.dispose(); const hf = { type: THREE.HalfFloatType, depthBuffer: false }, W2 = W >> 1, H2 = H >> 1;
    this.rc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) });
    this.ra = new THREE.WebGLRenderTarget(W2, H2, { depthBuffer: false }); this.rp = new THREE.WebGLRenderTarget(W2, H2, hf); this.rb = new THREE.WebGLRenderTarget(W2, H2, hf); this.bl = []; for (let i = 1; i < 7; i++) this.bl.push(new THREE.WebGLRenderTarget(Math.max(2, W2 >> i), Math.max(2, H2 >> i), hf));
    this.rts = [this.rc, this.ra, this.rp, this.rb, ...this.bl]; const u = this.u; u.tC.value = this.rc.texture; u.tD.value = this.rc.depthTexture; u.tA.value = this.ra.texture; u.tP.value = this.rp.texture; u.tB.value = this.rb.texture; u.px.value.set(1 / W2, 1 / H2); u.asp.value = w / hh; this.onsize?.(W, H);
  }
  render(t, dt, scene = this.scene) {
    const { r, u, cam, bl } = this; u.time.value = t; u.proj.value.copy(cam.projectionMatrix); u.ip.value.copy(cam.projectionMatrixInverse);
    r.setRenderTarget(this.rc); r.render(scene, cam); r.setRenderTarget(null);
    this.mid?.(t); blit(r, this.mAO, this.ra); blit(r, this.mP, this.rp); blit(r, this.mB, this.rb);
    let s = this.rb; for (const b of bl) { this.mDown.uniforms.src.value = s.texture; this.mDown.uniforms.px.value.set(1 / s.width, 1 / s.height); blit(r, this.mDown, b); s = b; }
    r.autoClear = false; for (let i = bl.length - 1; i > 0; i--) { this.mUp.uniforms.src.value = bl[i].texture; this.mUp.uniforms.px.value.set(1 / bl[i].width, 1 / bl[i].height); blit(r, this.mUp, bl[i - 1]); } r.autoClear = true;
    u.src.value = bl[0].texture; blit(r, this.mF, null);
    this.n++; if (dt > 0 && this.n > 60) { this.slow = this.slow * .97 + (dt > .021 ? 1 : 0) * .03; if (this.slow > .75 && this.q > .6) { this.q *= .85; this.slow = 0; this.n = 0; this.size(); } }
    this.place();
  }
  /** Real <a> laid over a printed plane mesh (w x h centred at its origin). */
  link(mesh, w, hh, href, label) { const a = h('a.hot', { href, 'aria-label': label, ...(href.startsWith('http') ? { target: '_blank', rel: 'noopener' } : {}) }); this.links.append(a); const o = { mesh, w, h: hh, a, on: () => true }; this.hot.push(o); return o; }
  place() {
    const c = this.cam; for (const o of this.hot) {
      let x0 = 9, y0 = 9, x1 = -9, y1 = -9, ok = o.on(); if (ok) { for (let i = 0; i < 4; i++) { v.set((i & 1 ? .5 : -.5) * o.w, (i & 2 ? .5 : -.5) * o.h, 0).applyMatrix4(o.mesh.matrixWorld).project(c); if (v.z > 1) ok = false; x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } if (x1 < -1 || x0 > 1 || y1 < -1 || y0 > 1) ok = false; }
      if (!ok) { if (o.vis !== 0) { o.a.style.visibility = 'hidden'; o.vis = 0; } continue; } if (o.vis !== 1) { o.a.style.visibility = 'visible'; o.vis = 1; }
      o.a.style.transform = `translate(${((x0 + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - y1) / 2 * innerHeight).toFixed(1)}px)`; o.a.style.width = ((x1 - x0) / 2 * innerWidth).toFixed(1) + 'px'; o.a.style.height = ((y1 - y0) / 2 * innerHeight).toFixed(1) + 'px';
    }
  }
}
const v = new THREE.Vector3();
