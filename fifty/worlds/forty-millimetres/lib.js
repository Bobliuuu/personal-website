import * as THREE from 'three';
import { noise } from '/shared/glsl.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Uniforms every patched material shares. Units are centimetres. */
export const U = { uBall: { value: new THREE.Vector4(0, 2, 0, 2) }, uT: { value: 0 }, uSun: { value: V(.3, .53, -.8).normalize() }, uSunC: { value: new THREE.Color(1, .74, .46) }, uSunI: { value: 1 }, uGobo: { value: 0 }, uNet: { value: 1 } };
let id = 0;
const COMMON = /* glsl */`
varying vec3 vWP;varying vec3 vOP;varying vec3 vON;
uniform vec4 uBall;uniform float uT,uGobo,uNet,uSunI;uniform vec3 uSun,uSunC;
${noise}
vec3 bumpN(vec3 n,float h){vec3 p=-vViewPosition;vec3 sx=dFdx(p),sy=dFdy(p);vec3 r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}
float foot(){return length(fwidth(vWP));}
`;
/** Inject snippets into a standard/physical material. Snippets see vWP (world), vOP/vON (object), uBall, uSun. */
export function patch(m, o = {}, uni = {}) {
  const key = 'fm' + id++; m.customProgramCacheKey = () => key;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;varying vec3 vOP;varying vec3 vON;uniform vec4 uBall;uniform float uT;\n' + (o.vp || ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP=position;vON=normal;\n' + (o.vb || ''))
      .replace('#include <project_vertex>', '#include <project_vertex>\n{vec4 w_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw_=instanceMatrix*w_;\n#endif\nvWP=(modelMatrix*w_).xyz;}');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + (o.fp || ''))
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.color || ''))
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + (o.rough || ''))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.normal || ''))
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + (o.light || ''));
  };
  return m;
}
export const std = o => new THREE.MeshStandardMaterial(o);
export function canvas(w, h, draw, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = opt.data ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.anisotropy = opt.aniso || 8; t.wrapS = t.wrapT = opt.repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.g = g; return t;
}
/** Largest size at which `text` fits w (and h). Leaves ctx.font set. */
export function fit(g, text, font, w, h) { g.font = `100px "${font}"`; const s = Math.min(h, 100 * w / g.measureText(text).width); g.font = `${s}px "${font}"`; return s; }
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(M4.compose(V(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), V(1, 1, 1)));
export const rbox = (w, h, d, r = .5, s = 2) => new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const cyl = (r, h, n = 24, r2 = r) => new THREE.CylinderGeometry(r2, r, h, n);
export class Kit { constructor() { this.m = new Map(); } add(mat, g, ...t) { if (t.length) at(g, ...t); g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this; } build(o, cast = true) { for (const [m, L] of this.m) { const q = new THREE.Mesh(mergeGeometries(L), m); q.castShadow = cast && !m.isMeshBasicMaterial; q.receiveShadow = true; o.add(q); } return o; } }
/** HDR scene -> bokeh -> halation -> tone. A cut is a ball crossing the lens. */
export class Post {
  constructor(r, dpr) {
    this.r = r; this.dpr = dpr; const mk = o => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = mk({ depthBuffer: true, samples: 4 }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); this.half = mk(); this.dof = mk(); this.g1 = mk(); this.g2 = mk();
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const u = this.u = { tC: { value: this.main.texture }, tD: { value: this.main.depthTexture }, tH: { value: this.half.texture }, tB: { value: this.dof.texture }, tG: { value: this.g2.texture }, tS: { value: null }, uNF: { value: new THREE.Vector2() }, uF: { value: 10 }, uA: { value: .01 }, uAsp: { value: 1.6 }, uPx: { value: new THREE.Vector2() }, uWipe: { value: 2 }, uT: U.uT, uExp: { value: 1 }, uScrim: { value: new THREE.Vector4() }, uDir: { value: new THREE.Vector2() } };
    const mat = f => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vUv;' + f, uniforms: u, depthTest: false, depthWrite: false });
    const coc = `uniform sampler2D tD;uniform vec2 uNF;uniform float uF,uA,uAsp;float coc(vec2 q){float d=texture2D(tD,q).x,z=uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x));return clamp(uA*(1.-uF/z),-.024,.034);}`;
    this.mHalf = mat(`uniform sampler2D tC;uniform vec2 uPx;${coc}void main(){vec3 s=vec3(0.);float w=0.,c=0.;for(int i=0;i<4;i++){vec2 q=vUv+uPx*(vec2(i&1,i>>1)*2.-1.)*.5;vec3 a=min(texture2D(tC,q).rgb,vec3(24.));float k=1./(1.+max(a.r,max(a.g,a.b))*.12);s+=a*k;w+=k;c+=coc(q)*.25;}gl_FragColor=vec4(s/w,c);}`);
    this.mDof = mat(`uniform sampler2D tH;uniform float uAsp,uA;void main(){vec4 c0=texture2D(tH,vUv);if(uA<.0005){gl_FragColor=vec4(c0.rgb,0.);return;}float R=max(abs(c0.a),min(uA*1.5,.022));vec3 s=c0.rgb;float w=1.,nr=0.;float jt=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*.7;
      for(int i=1;i<64;i++){float f=sqrt(float(i)/64.),a=float(i)*2.39996+jt,rr=f*R;vec4 t=texture2D(tH,vUv+vec2(cos(a)/uAsp,sin(a))*rr);float tr=t.a<0.?-t.a:min(t.a,max(abs(c0.a),t.a*step(t.a,c0.a+.002)));float k=smoothstep(rr-.0025,rr+.0015,tr)*(1.+.35*f);s+=t.rgb*k;w+=k;nr+=t.a<-.0015?k:0.;}gl_FragColor=vec4(s/w,clamp(nr/24.,0.,1.));}`);
    this.mGlow = mat(`uniform sampler2D tS;uniform vec2 uDir;uniform float uAsp;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-9;i<=9;i++){float g=exp(-float(i*i)/30.);vec3 a=texture2D(tS,vUv+uDir*float(i)*.0065*vec2(1./uAsp,1.)).rgb;if(uDir.x>.5)a=min(max(a-1.2,0.)*.5,vec3(3.));s+=a*g;w+=g;}gl_FragColor=vec4(s/w,1.);}`);
    this.mOut = mat(`uniform sampler2D tC,tB,tG;uniform float uT,uExp,uWipe;uniform vec4 uScrim;${coc}${noise}
      void main(){vec3 c=texture2D(tC,vUv).rgb;vec4 b=texture2D(tB,vUv);c=mix(c,b.rgb,max(smoothstep(.0012,.0034,abs(coc(vUv))),b.a));c+=texture2D(tG,vUv).rgb*vec3(1.,.8,.6)*.35;c*=1.-uScrim.w*smoothstep(0.,.6,dot(vUv-.5,uScrim.xy)+uScrim.z);c*=1.-.3*dot(vUv-.5,vUv-.5)*2.;
      if(abs(uWipe)<1.){vec2 q=(vUv*2.-1.)*vec2(uAsp,1.);float R=length(vec2(uAsp,1.))+1.3;vec2 o=vec2(uWipe*(R+uAsp+.3),-.45+uWipe*.4),e=(q-o)/R;float d=length(e);vec3 n=vec3(e,sqrt(max(1.-d*d,0.)));float l=clamp(dot(n,normalize(vec3(-.6,.45,.66)))*.62+.38,0.,1.),g=fbm(q*vec2(5.,120.)+uWipe*40.);vec3 bc=mix(vec3(.26,.135,.05),vec3(1.5,1.13,.66),pow(l,1.25))*(.95+.08*g);bc=mix(bc,vec3(.62,.07,.02)*(.35+l),smoothstep(.004,-.004,abs(length(e-vec2(.1,.12))-.3)-.035)*.92);bc*=1.-.2*smoothstep(.012,.0,abs(e.y*.94+e.x*.2-.11));c=mix(c,bc,smoothstep(1.,.96,d));}
      c*=uExp*.62;c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);c=pow(c,vec3(1./2.2));c+=(hash12(gl_FragCoord.xy+fract(uT*7.)*311.)-.5)*.02;gl_FragColor=vec4(c,1.);}`);
  }
  size(w, h) { const d = this.dpr, W = Math.round(w * d), H = Math.round(h * d); this.main.setSize(W, H); this.half.setSize(W >> 1, H >> 1); this.dof.setSize(W >> 1, H >> 1); this.g1.setSize(W >> 3, H >> 3); this.g2.setSize(W >> 3, H >> 3); this.u.uPx.value.set(1 / W, 1 / H); this.u.uAsp.value = w / h; }
  pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, cam) { const { r, u } = this; u.uNF.value.set(cam.near, cam.far); r.setRenderTarget(this.main); r.render(scene, cam); this.pass(this.mHalf, this.half); this.pass(this.mDof, this.dof); u.tS.value = this.half.texture; u.uDir.value.set(1, 0); this.pass(this.mGlow, this.g1); u.tS.value = this.g1.texture; u.uDir.value.set(0, 1); this.pass(this.mGlow, this.g2); this.pass(this.mOut, null); }
}
