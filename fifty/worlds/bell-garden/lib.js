import * as THREE from 'three';
import { noise, dither } from '/shared/glsl.js';
import { clamp, damp, scroll, reduced } from '/shared/kit.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- film back end: MSAA HDR -> half-res lens blur -> bloom chain -> grade ---------- */
const quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), null); quad.frustumCulled = false;
const qs = new THREE.Scene(); qs.add(quad); const qc = new THREE.Camera();
const pass = (frag, uniforms) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms, vertexShader: 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;' + frag });
export class Post {
  constructor(r, { samples = 4, grade = 'c=c;', bloom = .12, knee = 1., dof = 1, uniforms = {} } = {}) {
    this.r = r; const H = THREE.HalfFloatType, o = { type: H, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { type: H, samples, depthTexture: new THREE.DepthTexture(4, 4) });
    this.a = new THREE.WebGLRenderTarget(4, 4, o); this.b = new THREE.WebGLRenderTarget(4, 4, o);
    this.m = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, o)); this.u = this.m.map(() => new THREE.WebGLRenderTarget(4, 4, o));
    const T = { value: null }; this.focus = { value: 5 }; this.ap = { value: dof }; this.maxB = { value: 14 }; this.tol = { value: .1 };
    const lin = { near: { value: .1 }, far: { value: 100 } }; this.lin = lin;
    const coc = 'uniform float near,far,focus,ap,px,tol;float lz(float d){return near*far/(far-d*(far-near));}float coc(float d){float z=lz(d),e=z-focus;e=sign(e)*max(0.,abs(e)-tol);return clamp(e/z*ap*px,-px,px);}';
    const cu = { ...lin, focus: this.focus, ap: this.ap, px: this.maxB, tol: this.tol };
    this.pA = pass(coc + 'uniform sampler2D t,d;uniform vec2 s;void main(){vec3 c=vec3(0.);float w=0.,k=1e3;for(int i=0;i<4;i++){vec2 q=vUv+(vec2(i&1,i>>1)-.5)*s;vec3 x=min(texture2D(t,q).rgb,vec3(24.));float l=1./(1.+dot(x,vec3(.3)));c+=x*l;w+=l;float cc=coc(texture2D(d,q).r);k=abs(cc)<abs(k)?cc:k;}gl_FragColor=vec4(c/w,k);}', { t: T, d: { value: null }, s: { value: new THREE.Vector2 }, ...cu });
    this.pB = pass('uniform sampler2D t;uniform vec2 s;void main(){vec4 c0=texture2D(t,vUv);float J=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*.9;float R=0.;vec3 a=c0.rgb;float w=1.;for(int i=1;i<30;i++){float r=sqrt(float(i)/30.),th=float(i)*2.39996+J;float rp=r*' + '14.' + ';vec4 x=texture2D(t,vUv+vec2(cos(th),sin(th))*rp*s);float q=abs(x.a);if(x.a>c0.a)q=min(q,abs(c0.a)*1.3);float m=smoothstep(rp-1.5,rp+.5,q);vec3 l=x.rgb;float g=m*(1.+min(dot(l,vec3(.33)),4.)*.35);a+=l*g;w+=g;R+=m;}gl_FragColor=vec4(a/w,max(abs(c0.a),R/30.*14.*step(.0,-0.+R)));}', { t: T, s: { value: new THREE.Vector2 } });
    this.pD = pass('uniform sampler2D t;uniform vec2 s;uniform float k;void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+s).rgb+texture2D(t,vUv-s).rgb+texture2D(t,vUv+vec2(s.x,-s.y)).rgb+texture2D(t,vUv+vec2(-s.x,s.y)).rgb;c/=8.;if(k>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(k*.7,k*1.6,l);}gl_FragColor=vec4(c,1.);}', { t: T, s: { value: new THREE.Vector2 }, k: { value: knee } }); this.knee = knee;
    this.pU = pass('uniform sampler2D t,p;uniform vec2 s;void main(){vec3 c=texture2D(p,vUv).rgb;vec3 b=vec3(0.);b+=texture2D(t,vUv+vec2(-2.,0.)*s).rgb+texture2D(t,vUv+vec2(2.,0.)*s).rgb+texture2D(t,vUv+vec2(0.,2.)*s).rgb+texture2D(t,vUv+vec2(0.,-2.)*s).rgb;b+=2.*(texture2D(t,vUv+s).rgb+texture2D(t,vUv-s).rgb+texture2D(t,vUv+vec2(s.x,-s.y)).rgb+texture2D(t,vUv+vec2(-s.x,s.y)).rgb);gl_FragColor=vec4(c+b/12.,1.);}', { t: T, p: { value: null }, s: { value: new THREE.Vector2 } });
    this.time = { value: 0 }; this.bloom = { value: bloom }; this.expo = { value: 1 };
    this.extra = uniforms;
    this.pF = pass(noise + dither + coc + `uniform sampler2D t,blur,bl,d;uniform vec2 res;uniform float time,bloom,expo;${Object.keys(uniforms).map(k => `uniform ${typeof uniforms[k].value === 'number' ? 'float' : uniforms[k].value?.isColor || uniforms[k].value?.isVector3 ? 'vec3' : uniforms[k].value?.isVector2 ? 'vec2' : 'sampler2D'} ${k};`).join('')}
vec3 aces(vec3 x){const mat3 a=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.432951)+.238081);return clamp(b*x,0.,1.);}
vec3 srgb(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));}
void main(){vec3 c=texture2D(t,vUv).rgb;vec4 b=texture2D(blur,vUv);float z=lz(texture2D(d,vUv).r);c=mix(c,b.rgb,smoothstep(.6,2.2,b.a)*step(.001,ap));c+=texture2D(bl,vUv).rgb*bloom;c*=expo;vec2 px=gl_FragCoord.xy;${grade}
gl_FragColor=vec4(dither(c,px),1.);}`, { t: T, blur: { value: null }, bl: { value: null }, d: { value: null }, res: { value: new THREE.Vector2 }, time: this.time, bloom: this.bloom, expo: this.expo, ...cu, ...uniforms });
  }
  size(w, h, d) { w = Math.round(w * d); h = Math.round(h * d); this.w = w; this.h = h; this.main.setSize(w, h); const hw = w >> 1, hh = h >> 1; this.a.setSize(hw, hh); this.b.setSize(hw, hh); this.m.forEach((m, i) => { m.setSize(Math.max(2, hw >> (i + 1)), Math.max(2, hh >> (i + 1))); this.u[i].setSize(m.width, m.height); }); this.scale = h / 900; }
  go(m, rt) { quad.material = m; this.r.setRenderTarget(rt); this.r.render(qs, qc); }
  render(scene, cam, out = null) {
    const r = this.r; this.lin.near.value = cam.near; this.lin.far.value = cam.far; r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    this.finish(out);
  }
  finish(out = null) {
    const px = (m, t) => m.uniforms.s.value.set(1 / t.width, 1 / t.height);
    this.pA.uniforms.t.value = this.main.texture; this.pA.uniforms.d.value = this.main.depthTexture; px(this.pA, this.main); this.go(this.pA, this.a);
    const k = this.scale * .5 + .5; this.pB.uniforms.t.value = this.a.texture; this.pB.uniforms.s.value.set(k / this.a.width, k / this.a.height); if (this.ap.value > .001) this.go(this.pB, this.b);
    let s = this.a; this.m.forEach((m, i) => { this.pD.uniforms.t.value = s.texture; px(this.pD, s); this.pD.uniforms.k.value = i ? 0 : this.knee; this.go(this.pD, m); s = m; });
    for (let i = this.m.length - 2; i >= 0; i--) { this.pU.uniforms.t.value = s.texture; this.pU.uniforms.p.value = this.m[i].texture; this.pU.uniforms.s.value.set(1 / s.width, 1 / s.height); this.go(this.pU, this.u[i]); s = this.u[i]; }
    const u = this.pF.uniforms; u.t.value = this.main.texture; u.blur.value = this.b.texture; u.bl.value = s.texture; u.d.value = this.main.depthTexture; u.res.value.set(this.w, this.h); this.go(this.pF, out);
  }
}

/* ---------- surfaces: physically lit materials whose colour, roughness and relief are written in GLSL ---------- */
export function surf(mat, body, { uniforms = {}, pars = '', vert = '', vpars = '', bump = 1, out = '' } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vOP,vON;varying vec2 vU;${vpars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvOP=position;vON=normal;vU=uv;${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP,vOP,vON;varying vec2 vU;float gH;float gR;float gM;vec3 gE;${noise}${pars}`)
      .replace('#include <map_fragment>', '\n#ifdef USE_MAP\ndiffuseColor*=texture2D(map,vMapUv,-1.);\n#endif\n').replace('#include <color_fragment>', `#include <color_fragment>\ngH=0.;gR=roughness;gM=metalness;gE=vec3(0.);{vec3 col=diffuseColor.rgb;vec3 wp=vWP;vec3 op=vOP;vec2 uv=vU;${body}\ndiffuseColor.rgb=col;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(gR,.03,1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gM;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition);vec3 R1=cross(sy,normal),R2=cross(normal,sx);float det=dot(sx,R1)*faceDirection;vec2 dh=vec2(dFdx(gH),dFdy(gH))*float(${bump});vec3 g=sign(det)*(dh.x*R1+dh.y*R2);normal=normalize(abs(det)*normal-g);}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=gE;')
      .replace('#include <opaque_fragment>', `${out}\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => body + vert + out + pars + bump; return mat;
}

/* ---------- camera path: Hermite through stops, tangents shortened so each stop breathes ---------- */
export class Path {
  constructor(keys) { this.k = keys; this.pos = V(0, 0, 0); this.tar = V(0, 0, 0); }
  at(p, portrait) {
    const K = this.k; let i = 0; while (i < K.length - 2 && p > K[i + 1].p) i++;
    const a = K[i], b = K[i + 1], t = clamp((p - a.p) / (b.p - a.p)), e = t * t * (3 - 2 * t), u = t + (e - t) * .75;
    const g = (k, n) => (portrait && k.m && k.m[n] !== undefined) ? k.m[n] : k[n];
    const f = (n, d) => { const x = g(a, n) ?? d, y = g(b, n) ?? d; return x + (y - x) * u; };
    const v = (o, n) => { const A = g(K[Math.max(0, i - 1)], n), B = g(a, n), C = g(b, n), D = g(K[Math.min(K.length - 1, i + 2)], n), s = .22; const h1 = u * u * (3 - 2 * u), h0 = 1 - h1, t0 = u * (1 - u) * (1 - u), t1 = -u * u * (1 - u); o.set(...[0, 1, 2].map(j => h0 * B[j] + h1 * C[j] + t0 * s * (C[j] - A[j]) + t1 * s * (D[j] - B[j]))); };
    v(this.pos, 'pos'); v(this.tar, 'tar'); this.fov = f('fov', 40); this.dof = f('dof', 1); this.tol = f('tol', .12); const D = this.pos.distanceTo(this.tar); this.foc = (g(a, 'foc') ?? D) * (1 - u) + (g(b, 'foc') ?? D) * u; this.i = i; this.u = u; return this;
  }
}
/* ---------- text beats: [data-a][data-b] fade with scroll; focus brings you there ---------- */
export function beats(sel = '[data-a]', soft = .018) {
  const L = [...document.querySelectorAll(sel)].map(el => ({ el, a: +el.dataset.a, b: +el.dataset.b, o: -1 }));
  const mid = b => Math.min(1, Math.max(0, b.a <= 0 ? 0 : b.b >= 1 ? 1 : (b.a + b.b) / 2));
  L.forEach(b => b.el.addEventListener('focusin', e => { if (b.o < .5 && e.target.matches(':focus-visible')) { const r = document.documentElement; scrollTo({ top: mid(b) * (r.scrollHeight - innerHeight), behavior: 'instant' }); } }));
  return p => { for (const b of L) { const x = Math.min(b.a <= 0 ? 1 : clamp((p - b.a) / soft), b.b >= 1 ? 1 : clamp((b.b - p) / soft)), o = x * x * (3 - 2 * x); if (Math.abs(o - b.o) < .002 && o !== 0 && o !== 1) continue; if (o === b.o) continue; b.o = o; b.el.style.opacity = o; b.el.style.setProperty('--in', o); b.el.style.pointerEvents = o > .5 ? '' : 'none'; b.el.classList.toggle('off', o < .01); } };
}
/* ---------- canvas lettering ---------- */
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.canvas = c; t.x = x; return t; }
export function wrap(x, s, px, y, w, lh, max = 99, center) { const words = s.split(' '); let l = '', n = 0; const put = () => { x.fillText(l, center ? px : px, y); y += lh; n++; l = ''; }; for (const k of words) { if (l && x.measureText(l + ' ' + k).width > w) { put(); if (n >= max) return y; } l = l ? l + ' ' + k : k; } if (l) put(); return y; }
/** lay a real <a> over a quad in the world */
const _c = [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)];
export function over(el, obj, w, h, cam, on = true, oy = 0) { if (!on) { el.style.display = 'none'; return; } let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, bad = false; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b], i) => { const v = _c[i].set(a * w / 2, b * h / 2 + oy, 0).applyMatrix4(obj.matrixWorld).project(cam); if (v.z > 1) bad = true; const X = (v.x * .5 + .5) * innerWidth, Y = (.5 - v.y * .5) * innerHeight; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); }); if (bad || x1 < 0 || y1 < 0 || x0 > innerWidth || y0 > innerHeight) { el.style.display = 'none'; return; } el.style.display = 'block'; el.style.transform = `translate(${x0.toFixed(1)}px,${y0.toFixed(1)}px)`; el.style.width = (x1 - x0).toFixed(1) + 'px'; el.style.height = (y1 - y0).toFixed(1) + 'px'; }
