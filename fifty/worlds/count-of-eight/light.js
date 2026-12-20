// Light that stays where it was. Lines are camera facing strips, sheets are the surface a moving bar sweeps out.
// Every stroke is drawn four times: in the air, in the floor, in the mirror, and in the mirror's floor.
import { THREE } from './stage.js';
export const MZ = -4.2;
const VS = sheet => `attribute vec4 cw;attribute vec2 st;${sheet ? '' : 'attribute vec3 tan3;'}varying vec2 q;varying vec4 vc;varying vec3 wp;void main(){vec4 w=modelMatrix*vec4(position,1.);wp=w.xyz;vec4 a=viewMatrix*w;q=st;vc=cw;${sheet ? '' : 'vec3 d=normalize((modelViewMatrix*vec4(tan3,0.)).xyz+vec3(1e-7));vec3 n=normalize(cross(d,normalize(a.xyz))+vec3(1e-7));a.xyz+=n*st.y*max(cw.w,-a.z*.0016);'}gl_Position=projectionMatrix*a;}`;
const CLIP = 'if(mir>.5&&(wp.y>3.05||wp.y<-3.05))discard;float f=k*(flo>.5?exp(-abs(wp.y)*.75):1.);';
const FL = `varying vec2 q;varying vec4 vc;varying vec3 wp;uniform float k,mir,flo;void main(){${CLIP}float x=q.y*q.y,soft=flo>.5?.35:1.;float core=exp(-x*46.*soft),halo=exp(-x*7.)*.07*(1.-x);float l=max(vc.r,max(vc.g,vc.b));vec3 c=vc.rgb*(core*soft+halo)+vec3(1.,.96,.9)*l*pow(core,3.)*.55*soft;gl_FragColor=vec4(c*f,1.);}`;
const FS = `varying vec2 q;varying vec4 vc;varying vec3 wp;uniform float k,mir,flo,comb;uniform sampler2D map;void main(){${CLIP}vec3 c=vc.rgb;if(comb>.5){float v=q.y,s=.5+.5*sin(v*88.),g=.45+.55*sin(v*23.+1.)*sin(v*41.);c*=(.16+.84*s*s*s)*(.35+g*.65)*smoothstep(0.,.03,v)*smoothstep(1.,.97,v);c+=vc.rgb*1.6*(smoothstep(.96,.985,v)+smoothstep(.03,.01,v));}else{vec3 t=texture2D(map,q).rgb;c*=t;}gl_FragColor=vec4(c*f,1.);}`;
const COPIES = [[1, 0, 0], [.42, 0, 1], [.5, 1, 0], [.13, 1, 1]];
export class Strokes {
  constructor(parent, E, N, o = {}) {
    this.E = E; this.N = N; this.sheet = !!o.sheet; const n = E * N; this.P = new Float32Array(n * 3); this.Q = this.sheet ? new Float32Array(n * 3) : null; this.C = new Float32Array(n * 4);
    const g = this.g = new THREE.BufferGeometry(), A = (k, s) => { const a = new THREE.BufferAttribute(new Float32Array(n * 2 * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }; this.ap = A('position', 3); this.ac = A('cw', 4); if (!this.sheet) this.at = A('tan3', 3); const st = new Float32Array(n * 4), ix = [];
    for (let e = 0; e < E; e++) for (let i = 0; i < N; i++) { const k = (e * N + i) * 4; st[k] = st[k + 2] = i / (N - 1); st[k + 1] = this.sheet ? 0 : -1; st[k + 3] = 1; if (i < N - 1) { const v = (e * N + i) * 2; ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); } } g.setAttribute('st', new THREE.BufferAttribute(st, 2)); g.setIndex(ix);
    this.group = new THREE.Group(); parent.add(this.group); this.ms = COPIES.map(([k, mir, flo], i) => { const u = { k: { value: k }, mir: { value: mir }, flo: { value: flo } }; if (this.sheet) { u.comb = { value: o.map ? 0 : 1 }; u.map = { value: o.map ?? null }; } const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS(this.sheet), fragmentShader: this.sheet ? FS : FL, transparent: true, depthWrite: false, depthTest: i === 0, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false, ...(o.max ? { blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } : {}) }), me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = i ? 4 - i : 9; if (flo) me.scale.y = -1; if (mir) { me.scale.z = -1; me.position.z = 2 * MZ; } this.group.add(me); return me; }); this.k = COPIES.map(c => c[0]);
  }
  set(e, i, p, r, g, b, w) { const a = (e * this.N + i), j = a * 3, c = a * 4; this.P[j] = p[0]; this.P[j + 1] = p[1]; this.P[j + 2] = p[2]; this.C[c] = r; this.C[c + 1] = g; this.C[c + 2] = b; this.C[c + 3] = w; }
  edge(e, i, p) { const j = (e * this.N + i) * 3; this.Q[j] = p[0]; this.Q[j + 1] = p[1]; this.Q[j + 2] = p[2]; }
  flush() {
    const { P, Q, C, E, N } = this, ap = this.ap.array, ac = this.ac.array, at = this.at?.array; for (let e = 0; e < E; e++) for (let i = 0; i < N; i++) { const a = e * N + i, j = a * 3, v = a * 6, c = a * 4, w = a * 8; for (let k = 0; k < 3; k++) { ap[v + k] = P[j + k]; ap[v + 3 + k] = Q ? Q[j + k] : P[j + k]; } for (let k = 0; k < 4; k++) ac[w + k] = ac[w + 4 + k] = C[c + k]; if (at) { const b = i < N - 1 ? 3 : 0, d = i ? 3 : 0; for (let k = 0; k < 3; k++) at[v + k] = at[v + 3 + k] = P[j + b + k] - P[j - d + k]; } }
    this.ap.needsUpdate = this.ac.needsUpdate = true; if (this.at) this.at.needsUpdate = true;
  }
  show(w) { this.group.visible = w > .002; if (w > .002) this.ms.forEach((m, i) => (m.material.uniforms.k.value = this.k[i] * w)); }
}
