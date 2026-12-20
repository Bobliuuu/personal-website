// Everything on the far side of the glass: procedurally built country, in recyclable 240 m chunks.
import * as THREE from 'three';
import { noise, dither } from '/shared/glsl.js';
import { rng } from '/shared/kit.js';
export const CW = 240, GY = -1.35;

// ---------------------------------------------------------------- mesh builder
export class B {
  constructor() { this.p = []; this.n = []; this.c = []; this.a = []; this.i = []; this.v = 0; }
  quad(a, b, c, d, col, aux = [0, 0, 0, 0], uv = null) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const W = Math.hypot(ux, uy, uz), H = Math.hypot(vx, vy, vz), q = uv || [[0, 0], [W, 0], [W, H], [0, H]];
    [a, b, c, d].forEach((P, k) => { this.p.push(...P); this.n.push(nx, ny, nz); this.c.push(...col); this.a.push(q[k][0], q[k][1], aux[2], aux[3]); });
    const v = this.v; this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4;
  }
  tri(a, b, c, col, aux = [0, 0, 0, 0]) { this.quad(a, b, c, c, col, aux); }
  /** axis box: x,z centre; y base. type applies to walls only */
  box(x, y, z, w, hh, d, col, type = 0, seed = 0, roof = null) {
    const X = w / 2, Z = d / 2, a = [0, 0, type, seed], b = [0, 0, type, seed + .37], r = roof || col.map(k => k * .8);
    this.quad([x - X, y, z + Z], [x + X, y, z + Z], [x + X, y + hh, z + Z], [x - X, y + hh, z + Z], col, a);
    this.quad([x + X, y, z + Z], [x + X, y, z - Z], [x + X, y + hh, z - Z], [x + X, y + hh, z + Z], col, b);
    this.quad([x - X, y, z - Z], [x - X, y, z + Z], [x - X, y + hh, z + Z], [x - X, y + hh, z - Z], col, b);
    this.quad([x - X, y + hh, z + Z], [x + X, y + hh, z + Z], [x + X, y + hh, z - Z], [x - X, y + hh, z - Z], r);
  }
  /** tapered tube along y */
  cyl(x, y, z, r0, r1, hh, col, seg = 8, type = 0, seed = 0, cap = true) {
    for (let k = 0; k < seg; k++) {
      const a = k / seg * 6.2832, b = (k + 1) / seg * 6.2832, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), v = this.v, c = Math.PI * 2 * r0 / seg;
      [[cb, sb, r0, y, k + 1, 0], [ca, sa, r0, y, k, 0], [ca, sa, r1, y + hh, k, hh], [cb, sb, r1, y + hh, k + 1, hh]].forEach(q => { this.p.push(x + q[0] * q[2], q[3], z + q[1] * q[2]); const ny = (r0 - r1) / hh, l = Math.hypot(1, ny); this.n.push(q[0] / l, ny / l, q[1] / l); this.c.push(...col); this.a.push(q[4] * c, q[5], type, seed); });
      this.i.push(v, v + 1, v + 2, v, v + 2, v + 3); this.v += 4;
      if (cap && r1 > .02) this.tri([x + ca * r1, y + hh, z + sa * r1], [x, y + hh + r1 * .2, z], [x + cb * r1, y + hh, z + sb * r1], col);
    }
  }
  beam(a, b, t, col, type = 0, seed = 0) { // thin square strut between two points
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(), u = Math.abs(d.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), s = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(t), w = new THREE.Vector3().crossVectors(s, d).normalize().multiplyScalar(t);
    const P = (o, i, j) => [o[0] + s.x * i + w.x * j, o[1] + s.y * i + w.y * j, o[2] + s.z * i + w.z * j], x = [0, 0, type, seed];
    this.quad(P(a, -1, 1), P(a, 1, 1), P(b, 1, 1), P(b, -1, 1), col, x); this.quad(P(a, 1, 1), P(a, 1, -1), P(b, 1, -1), P(b, 1, 1), col, x); this.quad(P(a, -1, -1), P(a, -1, 1), P(b, -1, 1), P(b, -1, -1), col, x); this.quad(P(a, 1, -1), P(a, -1, -1), P(b, -1, -1), P(b, 1, -1), col, x);
  }
  blob(x, y, z, r, col, R, det = 1, type = 2) { const g = ICO[det], P = g.pos, s = R() * 9, f = new THREE.Vector3(); const v = this.v;
    for (let k = 0; k < P.length; k += 3) { f.set(P[k], P[k + 1], P[k + 2]); const w = 1 + .24 * Math.sin(f.x * 4.1 + s) * Math.sin(f.y * 3.7 + s * 2) + .16 * Math.sin(f.z * 7.3 + s * 3 + f.x * 5); this.p.push(x + f.x * r * w, y + f.y * r * w * .86, z + f.z * r * w); this.n.push(f.x, f.y, f.z); const t = .7 + .4 * (f.y * .5 + .5); this.c.push(col[0] * t, col[1] * t, col[2] * t); this.a.push(f.x * r + x, f.y * r + y, type, s); }
    for (const q of g.idx) this.i.push(v + q); this.v += P.length / 3; }
  /** camera-facing card for halos (type 5) and steam (type 6) */
  card(x, y, z, w, hh, col, type, seed = 0) { this.quad([x - w / 2, y - hh / 2, z], [x + w / 2, y - hh / 2, z], [x + w / 2, y + hh / 2, z], [x - w / 2, y + hh / 2, z], col, [0, 0, type, seed], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute('aux', new THREE.Float32BufferAttribute(this.a, 4)); g.setIndex(this.i); return g; }
}
const ICO = [0, 1, 2].map(d => { const g = new THREE.IcosahedronGeometry(1, d), m = new Map(), pos = [], idx = [], P = g.attributes.position.array; for (let k = 0; k < P.length; k += 3) { const key = [P[k], P[k + 1], P[k + 2]].map(v => v.toFixed(4)).join(); if (!m.has(key)) { m.set(key, pos.length / 3); pos.push(P[k], P[k + 1], P[k + 2]); } idx.push(m.get(key)); } return { pos, idx }; });

// ---------------------------------------------------------------- shared shading
export const env = { uTime: { value: 0 }, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uFog: { value: new THREE.Color() }, uFogD: { value: .004 }, uAmb: { value: 1 }, uSnow: { value: 0 }, uStars: { value: 0 }, uWin: { value: 1 }, uCity: { value: 0 }, uTrain: { value: 1 }, uScroll: { value: 0 }, uMtn: { value: .5 }, uMoon: { value: 0 }, uLake: { value: 0 } };
const solidVert = /* glsl */`attribute vec3 color; attribute vec4 aux; varying vec3 vC,vN,vW; varying vec4 vA; uniform float uTime; uniform float uFlip;
void main(){vC=color;vA=aux;vN=normal;vec4 w=modelMatrix*vec4(position,1.);
 if(uFlip>.5){float d=max(0.,-w.y-1.5);w.x+=sin(w.z*.35+uTime*1.4)*.12*min(d,4.)+sin(d*2.2+uTime*2.)*.16;w.y=-2.9-(w.y);}
 vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const solidFrag = noise + /* glsl */`varying vec3 vC,vN,vW; varying vec4 vA; uniform vec3 uTop,uHor,uGlow,uFog; uniform float uFogD,uAmb,uSnow,uWin,uTime,uTrain,uFlip; uniform vec4 uLamp[8]; uniform vec3 uLampC; uniform sampler2D uMap; uniform float uMapOn;
void main(){vec3 n=normalize(vN);float T=vA.z;vec3 alb=vC;float dist=length(vW-vec3(0.,1.2,1.2));vec3 emi=vec3(0.);
 if(T>1.5&&T<2.5){float k=vnoise(vW.xy*3.2+vA.w*7.)*.6+vnoise(vW.zy*7.+vA.w)*.5;alb*=.45+k;n=normalize(n+(vec3(vnoise(vW.xy*5.),vnoise(vW.yz*5.+3.),vnoise(vW.zx*5.+8.))-.5)*.9);}
 if(T>6.5&&T<7.5){float b=step(.93,fract(vA.y*3.4));float br=hash12(floor(vec2(vA.x*1.7+b,vA.y*3.4)));alb*=.8+.3*br-.25*b;}
 if(T>7.5&&T<8.5){alb*=.75+.35*step(.5,fract(vA.x*.9))-.1*vnoise(vA.xy*2.);}
 if(T<.5){alb*=.82+.36*vnoise(vW.xz*1.7+vW.y);}
 if(n.y>.35)alb=mix(alb,vec3(.78,.84,.95),uSnow*smoothstep(.3,.75,n.y+.25*vnoise(vW.xz*.9)));
 if(T>1.5&&T<2.5)alb=mix(alb,vec3(.7,.78,.92),uSnow*.75*smoothstep(.1,.7,n.y+.4*vnoise(vW.xz*2.)));
 vec3 amb=mix(uHor*.35+uGlow*.12,uTop*.9+uHor*.35,n.y*.5+.5)*uAmb;
 float rim=pow(max(0.,dot(n,normalize(vec3(.5,.35,-.8)))),1.5);
 vec3 col=alb*(amb+uGlow*rim*.9);
 // light thrown by our own carriage windows
 float lw=smoothstep(.16,.42,abs(fract(vW.x/2.5+.5)-.5))*smoothstep(-26.,-3.,vW.z)*smoothstep(-.5,-2.,vW.z)*(max(0.,n.y)*.8+max(0.,n.z)*.75);
 col+=alb*vec3(1.,.62,.3)*lw*.85*uTrain;
 for(int i=0;i<8;i++){vec3 L=uLamp[i].xyz-vW;float d2=dot(L,L);col+=alb*uLampC*uLamp[i].w*max(0.,dot(n,L)/sqrt(d2)*.75+.25)/(1.+d2*.42);}
 if(T>9.5){float pud=smoothstep(.46,.6,fbm(vW.xz*vec2(.55,.9)+3.));vec3 V=normalize(vW-vec3(0.,1.34,1.2));vec3 nn=normalize(vec3((vnoise(vW.xz*9.)-.5)*mix(.14,.015,pud),1.,(vnoise(vW.xz*11.+5.)-.5)*mix(.30,.02,pud)));vec3 Rr=reflect(V,nn);float fr=.04+.96*pow(1.-max(0.,-dot(V,nn)),5.);col*=mix(1.,.45,pud)*(1.-uSnow*.15);float wt=1.-uSnow*.85;
  col+=mix(uHor,uTop,smoothstep(0.,.5,Rr.y))*fr*mix(.35,.9,pud)*wt;for(int i=0;i<8;i++){vec3 L=uLamp[i].xyz-vW;vec3 l=normalize(L);vec2 e=vec2(dot(l,normalize(cross(Rr,vec3(0.,1.,0.)))),l.y-Rr.y);col+=uLampC*uLamp[i].w*wt*(exp(-e.x*e.x*900.-e.y*e.y*mix(14.,500.,pud))*mix(.5,1.6,pud))*step(0.,dot(l,Rr));}}
 if(T>.5&&T<1.5){ // lit windows: aux.w picks grid + density
  vec2 cell=mix(vec2(2.4,3.),vec2(1.9,2.9),step(.5,fract(vA.w*3.7)));vec2 g=vA.xy/cell,id=floor(g),f=fract(g);float rr=hash12(id+floor(vA.w*91.)+3.);
  float w=smoothstep(.2,.24,f.x)*smoothstep(.8,.76,f.x)*smoothstep(.26,.3,f.y)*smoothstep(.82,.78,f.y);float dens=fract(vA.w);
  float mull=1.-.75*smoothstep(.035,.0,abs(f.x-.5))*step(dist,160.);
  vec3 wc=mix(vec3(1.,.56,.2),mix(vec3(1.,.8,.5),vec3(.62,.8,1.),step(.86,hash12(id+9.))),hash12(id+4.));
  float on=step(1.-dens*.72,rr);float cur=.55+.45*smoothstep(.1,.9,f.y+hash12(id+1.)*.7-.3);
  col=mix(col,col*.35+uHor*.06,w);emi+=w*on*mull*wc*cur*uWin*(.7+1.3*hash12(id+21.));}
 if(T>2.5&&T<3.5)emi+=vC*vA.w;
 if(T>3.5&&T<4.5){vec4 m=texture2D(uMap,vA.xy);col=mix(col,m.rgb*(amb*1.4+.05),uMapOn);for(int i=0;i<8;i++){vec3 L=uLamp[i].xyz-vW;float d2=dot(L,L);col+=m.rgb*uLampC*uLamp[i].w*.55/(1.+d2*.2);}emi+=m.rgb*.16*vA.w;}
 float f=1.-exp(-pow(dist*uFogD,1.25));f*=mix(1.,exp(-max(0.,vW.y)*.018),.55);
 vec3 fc=mix(uFog,uHor,smoothstep(60.,500.,dist)*.6)+uGlow*.12*smoothstep(80.,600.,dist);
 col=mix(col,fc,f)+emi*mix(1.,.25,f);
 if(uFlip>.5)col*=.62;
 gl_FragColor=vec4(col,1.);}`;
const glowVert = /* glsl */`attribute vec3 color; attribute vec4 aux; varying vec3 vC; varying vec4 vA; varying vec3 vW; uniform float uFlip;
void main(){vC=color;vA=aux;vec4 w=modelMatrix*vec4(position,1.);if(uFlip>.5){w.y=-2.9-w.y;}vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const glowFrag = noise + /* glsl */`varying vec3 vC,vW; varying vec4 vA; uniform float uTime,uFogD,uFlip; uniform vec3 uHor;
void main(){vec2 q=vA.xy*2.-1.;float d=length(q);float a;if(vA.z<5.5){a=pow(max(0.,1.-d),3.2)*.75+pow(max(0.,1.-d),14.)*1.1;}
 else {vec2 p=vA.xy;p.x+=(p.y*p.y)*-.25;float s=fbm(vec3(p.x*3.+vA.w,p.y*2.4-uTime*.16,vA.w*3.+uTime*.05));float w=mix(.1,.5,p.y);a=smoothstep(.35,.9,s+.25-.5*abs(p.x-.5)/w)*smoothstep(0.,.12,p.y)*smoothstep(1.,.45,p.y);a*=.8;}
 float dist=length(vW);gl_FragColor=vec4(vC*a*mix(.35,1.,exp(-dist*uFogD*.8))*(uFlip>.5?.45:1.),1.);}`;
export function solidMat(extra = {}) { return new THREE.ShaderMaterial({ vertexShader: solidVert, fragmentShader: solidFrag, uniforms: { ...env, uFlip: { value: 0 }, uLamp: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uLampC: { value: new THREE.Color(1.0, .66, .34) }, uMap: { value: null }, uMapOn: { value: 0 }, ...extra }, side: THREE.DoubleSide }); }
export function glowMat() { return new THREE.ShaderMaterial({ vertexShader: glowVert, fragmentShader: glowFrag, uniforms: { ...env, uFlip: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide }); }

// ---------------------------------------------------------------- vocabulary of things
const G = (r, g, b) => [r, g, b];
function pine(b, x, y, z, s, R, col = [.05, .1, .085]) { const t = .8 + R() * .5, n = 5; b.cyl(x, y, z, s * .035, s * .02, s * .3, [.09, .06, .05], 5, 0, 0, false); for (let k = 0; k < n; k++) { const q = k / n, w = s * .23 * (1 - q * .82) * (.85 + R() * .3); const c = col.map(v => v * t * (.7 + q * .6)), y0 = y + s * (.13 + q * .78), seg = 8, hh = s * .3 * (1 - q * .35), rot = R() * 6; for (let j = 0; j < seg; j++) { const a = rot + j / seg * 6.2832, d = rot + (j + 1) / seg * 6.2832, m = (a + d) / 2, w1 = w * (.8 + R() * .35), w2 = w * .6; b.tri([x + Math.cos(a) * w2, y0 + hh * .12, z + Math.sin(a) * w2], [x, y0 + hh, z], [x + Math.cos(m) * w1, y0 - hh * .08, z + Math.sin(m) * w1], c, [0, 0, 2, R()]); b.tri([x + Math.cos(m) * w1, y0 - hh * .08, z + Math.sin(m) * w1], [x, y0 + hh, z], [x + Math.cos(d) * w2, y0 + hh * .12, z + Math.sin(d) * w2], c, [0, 0, 2, R()]); } } }
function tree(b, x, y, z, s, R, col = [.1, .12, .06], det = 1) { b.cyl(x, y, z, s * .05, s * .03, s * .5, [.09, .07, .06], 5, 0, 0, false); for (let k = 0; k < 5; k++) { const a = R() * 6.28, q = R() * s * .24; b.blob(x + Math.cos(a) * q, y + s * (.5 + R() * .36), z + Math.sin(a) * q, s * (.17 + R() * .11), col.map(v => v * (.7 + R() * .6)), R, det); } }
function bare(b, x, y, z, s, R) { const go = (p, d, l, t, n) => { const e = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l]; b.beam(p, e, t, [.13, .11, .12]); if (n) for (let k = 0; k < 3; k++) go(e, [d[0] + (R() - .5) * 1.3, Math.abs(d[1]) * .8 + .2 + R() * .2, d[2] + (R() - .5) * .7], l * .62, t * .55, n - 1); }; go([x, y, z], [0, 1, 0], s * .34, s * .018, 3); }
function house(b, gl, x, z, R, o = {}) { const w = o.w || 7 + R() * 4, d = 7, hh = o.h || 4.6 + R() * 1.6, y = GY + (o.y || 0), cols = [[.36, .2, .15], [.42, .36, .3], [.24, .23, .26], [.3, .16, .13], [.4, .4, .42]], c = o.c || cols[R() * 5 | 0], roof = [.1, .09, .1], s = Math.floor(R() * 90) + (o.lit ?? .55); b.box(x, y, z, w, hh, d, c, 1, s);
  const X = w / 2 + .4, Z = d / 2 + .4, t = hh + 2.6 + R(); if (R() < .5) { b.quad([x - X, y + hh - .2, z + Z], [x + X, y + hh - .2, z + Z], [x + X, y + t, z], [x - X, y + t, z], roof); b.tri([x + X - .4, y + hh, z + Z], [x + X - .4, y + hh, z - Z], [x + X - .4, y + t, z], c); b.tri([x - X + .4, y + hh, z - Z], [x - X + .4, y + hh, z + Z], [x - X + .4, y + t, z], c); }
  else { b.tri([x - X, y + hh, z + Z - .3], [x + X, y + hh, z + Z - .3], [x, y + t, z + Z - .3], c, [0, 0, 7, 0]); b.quad([x - X, y + hh - .2, z + Z], [x, y + t, z + Z], [x, y + t, z - Z], [x - X, y + hh - .2, z - Z], roof); b.quad([x, y + t, z + Z], [x + X, y + hh - .2, z + Z], [x + X, y + hh - .2, z - Z], [x, y + t, z - Z], roof); }
  b.box(x + w * .28, y + t - 1.6, z - .6, .8, 2.3, .8, [.28, .15, .12], 7); if (R() < .35) gl.card(x + w * .28 - 1, y + t + 4, z - .4, 5, 8, [.05, .05, .06], 6, R() * 9);
  if (R() < .6) { b.box(x - w * .2, y, z + d / 2 + .05, 1.1, 2.2, .1, [.2, .08, .06]); b.box(x - w * .2, y + 2.45, z + d / 2 + .12, .25, .25, .2, [1, .7, .35], 3, 3); gl.card(x - w * .2, y + 2.5, z + d / 2 + .3, 4, 4, [.5, .28, .1], 5); } }
function lamp(b, gl, x, z, hh = 6, col = [1, .62, .28], k = 1) { b.cyl(x, GY, z, .09, .05, hh, [.08, .08, .09], 6); b.beam([x, GY + hh, z], [x + 1.1, GY + hh + .25, z], .04, [.08, .08, .09]); b.box(x + 1.2, GY + hh + .12, z, .6, .12, .24, col, 3, 4); gl.card(x + 1.2, GY + hh + .1, z + .2, 9 * k, 9 * k, col.map(v => v * .55), 5); }
function ground(b, R, col, o = {}) { const zs = [-3.2, -7, -12, -20, -34, -60, -110, -200, -380, -800], N = 24, hgt = o.h || (() => 0), H = (i, z) => hgt((i % N) / N * 6.2832, z); for (let r = 0; r < zs.length - 1; r++) for (let i = 0; i < N; i++) { const x0 = i / N * CW, x1 = (i + 1) / N * CW, c = (typeof col === 'function' ? col(zs[r], i / N) : col).map(v => v * (.85 + R() * .3)), P = (x, i, z) => [x, GY + H(i, z), z]; if (o.water && zs[r] < o.water) continue; b.quad(P(x0, i, zs[r]), P(x1, i + 1, zs[r]), P(x1, i + 1, zs[r + 1]), P(x0, i, zs[r + 1]), c); } }
function trackside(b, gl, R, o = {}) { // ballast, fence, telegraph with sagging wires
  b.quad([0, GY + .04, -1.6], [CW, GY + .04, -1.6], [CW, GY - .1, -3.4], [0, GY - .1, -3.4], [.2, .19, .19]); b.beam([0, GY + .14, -2.7], [CW, GY + .14, -2.7], .05, [.35, .3, .28]);
  const z = -9.5, n = 5; for (let k = 0; k < n; k++) { const x = (k + .5) * CW / n; b.cyl(x, GY, z, .13, .09, 7.6, [.11, .08, .07], 6); for (const y of [6.2, 5.5]) { b.box(x, GY + y + .1, z, .12, .12, 2.2, [.1, .08, .07]); } b.box(x, GY + 6.2, z, 1.6, .12, .12, [.1, .08, .07]); b.box(x, GY + 5.5, z, 1.3, .12, .12, [.1, .08, .07]);
    for (const [dx, y] of [[-.7, 6.35], [.7, 6.35], [-.5, 5.65], [.5, 5.65]]) { b.cyl(x + dx, GY + y - .05, z, .05, .05, .16, [.3, .4, .4], 5); const L = CW / n, S = 10; for (let i = 0; i < S; i++) { const f = i / S, g = (i + 1) / S, sag = t => -4 * 1.15 * t * (1 - t); b.beam([x + dx + f * L, GY + y + sag(f), z], [x + dx + g * L, GY + y + sag(g), z], .012, [.05, .05, .06]); } } }
  if (o.fence !== 0) for (let k = 0; k < CW / 3; k++) { const x = k * 3; b.box(x, GY, -7, .1, 1.05, .1, [.16, .13, .11]); if (o.fence !== 2) { b.beam([x, GY + .95, -7], [x + 3, GY + .95, -7], .03, [.16, .13, .11]); b.beam([x, GY + .55, -7], [x + 3, GY + .55, -7], .03, [.16, .13, .11]); } } }
function tufts(b, R, n, z0, z1, hh, col) { for (let k = 0; k < n; k++) { const x = R() * CW, z = z0 + (z1 - z0) * R(), s = hh * (.5 + R()); for (let j = 0; j < 4; j++) { const dx = (R() - .5) * s * .9, X = x + (R() - .5) * .5; b.tri([X - .04, GY, z], [X + .04, GY, z], [X + dx, GY + s, z + (R() - .5) * .3], col.map(v => v * (.6 + R() * .8))); } } }

// ---------------------------------------------------------------- regions
const regions = {
  suburbs(b, gl, R) {
    ground(b, R, [.1, .12, .07]); trackside(b, gl, R); tufts(b, R, 300, -3.6, -8, .5, [.17, .17, .09]);
    for (let k = 0; k < 26; k++) b.blob(R() * CW, GY + .5, -11 - R() * 2, .9 + R() * .7, [.08, .11, .06], R, 1);
    for (const [z, n, s] of [[-25, 12, 1], [-47, 14, 1], [-78, 15, 1.1], [-118, 15, 1.2]]) for (let k = 0; k < n; k++) if (R() < .88) house(b, gl, (k + .5) * CW / n + R() * 3, z + R() * 4, R);
    for (let k = 0; k < 46; k++) tree(b, R() * CW, GY, -15 - R() * 130, 6 + R() * 6, R, R() < .3 ? [.22, .12, .05] : [.1, .12, .06], R() < .3 ? 1 : 0);
    for (let k = 0; k < 9; k++) lamp(b, gl, (k + .5) * CW / 9, -36 - (k % 2) * 24, 6.5);
    for (let k = 0; k < 5; k++) { const w = 16 + R() * 10, hh = 24 + R() * 40; b.box(R() * CW, GY, -240 - R() * 160, w, hh, 14, [.16, .15, .17], 1, Math.floor(R() * 90) + .7); }
    const x = 130, z = -92; for (const s of [-1, 1]) { b.beam([x + s * 4, GY, z], [x + s * .8, GY + 34, z], .12, [.1, .1, .12]); } for (let k = 0; k < 8; k++) { const y = k * 4, w = 4 - k * .42; b.beam([x - w, GY + y, z], [x + w - .4, GY + y + 4, z], .07, [.1, .1, .12]); b.beam([x + w, GY + y, z], [x - w + .4, GY + y + 4, z], .07, [.1, .1, .12]); } for (const y of [22, 27, 32]) b.beam([x - 8, GY + y, z], [x + 8, GY + y, z], .12, [.1, .1, .12]);
  },
  refinery(b, gl, R) {
    ground(b, R, [.13, .11, .1]); trackside(b, gl, R, { fence: 2 });
    for (let k = 0; k < CW / 3; k++) for (let j = 0; j < 4; j++) b.beam([k * 3, GY + .4 + j * .5, -7], [k * 3 + 3, GY + .4 + j * .5, -7], .012, [.2, .2, .22]);
    const steel = [.24, .23, .24], rust = [.28, .15, .1];
    for (let k = 0; k < 8; k++) { const x = (k + .5) * 30 + R() * 8, z = -52 - R() * 60, r = 6 + R() * 6, hh = 7 + R() * 6; b.cyl(x, GY, z, r, r, hh, R() < .4 ? rust : [.34, .33, .34], 22, 8); for (let j = 0; j < 10; j++) { const a = .5 + j * .22; b.beam([x + Math.cos(a) * r * 1.02, GY + j * hh / 10, z + Math.sin(a) * r * 1.02], [x + Math.cos(a + .22) * r * 1.02, GY + (j + 1) * hh / 10, z + Math.sin(a + .22) * r * 1.02], .08, steel); } b.box(x, GY + hh + .4, z + r, .4, .4, .4, [1, .6, .25], 3, 5); gl.card(x, GY + hh + .6, z + r + .3, 10, 10, [.55, .3, .1], 5); }
    for (let k = 0; k < 11; k++) { const x = R() * CW, z = -110 - R() * 130, hh = 22 + R() * 34, r = 1.2 + R() * 1.8; b.cyl(x, GY, z, r, r * .9, hh, steel, 10, 8); for (let y = 5; y < hh; y += 5) { b.cyl(x, GY + y, z, r + 1.1, r + 1.1, .25, [.16, .15, .16], 10); const a = R() * 3, lx = x + Math.cos(a) * (r + 1), lz = z + Math.sin(a) * (r + 1) + 1; b.box(lx, GY + y + 1.3, lz, .35, .35, .35, R() < .8 ? [1, .66, .3] : [.6, .9, 1], 3, 6); gl.card(lx, GY + y + 1.4, lz + .5, 7, 7, [.5, .3, .12], 5); } if (R() < .45) gl.card(x - 9, GY + hh + 15, z, 30, 34, [.3, .17, .1], 6, R() * 9); }
    for (let k = 0; k < 2; k++) { const x = 60 + k * 120 + R() * 20, z = -190 - R() * 50, hh = 70; b.cyl(x, GY, z, 3, 1.9, hh, [.3, .26, .25], 14, 8); gl.card(x - 12, GY + hh + 22, z, 46, 52, [.34, .19, .12], 6, R() * 9); for (const y of [.5, .97]) { b.box(x, GY + hh * y, z + 2.6, .7, .7, .5, [1, .08, .04], 3, 6); gl.card(x, GY + hh * y, z + 3.4, 11, 11, [.8, .06, .03], 5); } }
    { const x = 150, z = -150, hh = 52; for (const s of [-1, 1]) b.beam([x + s * 2.4, GY, z], [x + s * .7, GY + hh, z], .12, steel); for (let k = 0; k < 13; k++) b.beam([x - 2.2 + k * .12, GY + k * 4, z], [x + 2.1 - k * .12, GY + k * 4 + 4, z], .08, steel); b.cyl(x, GY, z, .5, .5, hh + 2, steel, 8); for (let k = 0; k < 4; k++) b.blob(x - k * 1.1, GY + hh + 3.2 + k * 1.5, z, 1.5 - k * .2, [1, .42 - k * .06, .1], R, 1, 3); gl.card(x - 1, GY + hh + 5, z + 2, 70, 70, [1.0, .36, .09], 5); gl.card(x - 1, GY + hh + 5, z + 2, 16, 18, [1, .6, .25], 5); }
    for (const [z, y] of [[-30, 4.6], [-34, 6.2]]) { for (let j = 0; j < 4; j++) { for (let k = 0; k < 8; k++) b.beam([k * 30, GY + y + (j % 2) * .6, z - j * .7], [k * 30 + 30, GY + y + (j % 2) * .6, z - j * .7], .16 + (j % 3) * .06, j === 1 ? rust : steel); } for (let k = 0; k < 20; k++) { b.box(k * 12 + 3, GY, z, .25, y + .4, .25, steel); b.box(k * 12 + 3, GY + y - .3, z - 1, .25, .2, 3, steel); if (k % 4 === 0 && z > -32) { b.box(k * 12 + 3, GY + y - .6, z + .2, .5, .16, .3, [1, .7, .34], 3, 5); gl.card(k * 12 + 3, GY + y - .7, z + .5, 8, 8, [.5, .28, .1], 5); } } }
    for (let k = 0; k < 7; k++) b.box(R() * CW, GY, -75 - R() * 40, 12 + R() * 14, 6 + R() * 7, 10, rust, 1, Math.floor(R() * 90) + .35);
  },
  lake(b, gl, R) {
    ground(b, R, z => z > -8 ? [.12, .12, .09] : [.07, .08, .07], { water: -8 }); trackside(b, gl, R, { fence: 0 }); tufts(b, R, 620, -4, -12.5, 1.25, [.2, .17, .1]);
    for (let k = 0; k < 36; k++) b.blob(R() * CW, GY - .12, -11.5 - R() * 2.5, .3 + R() * .6, [.15, .15, .16], R, 1, 0);
    const far = (z0, n, y, s) => { for (let k = 0; k < n; k++) { const x = R() * CW, z = z0 - R() * 30; pine(b, x, GY + y * R(), z, s * (.6 + R() * .7), R, [.055, .08, .08]); } };
    for (let i = 0; i < 3; i++) { const x = 30 + i * 82 + R() * 20, z = -95 - R() * 90, w = 15 + R() * 13; for (let k = 0; k < 16; k++) { const a = R() * 6.28, q = Math.sqrt(R()); pine(b, x + Math.cos(a) * w * q, GY + 1.1 * (1 - q), z + Math.sin(a) * 6 * q, 7 + R() * 8, R, [.05, .08, .075]); } b.blob(x, GY - 2.2, z, 5, [.14, .14, .14], R, 2, 0); for (let k = 0; k < 9; k++) b.blob(x + (R() - .5) * w * 2, GY - .5, z + 4 + R() * 3, 1.6 + R(), [.16, .16, .17], R, 1, 0); if (i !== 1) { house(b, gl, x + 5, z + 8, R, { w: 6, h: 3, lit: .85, c: [.22, .13, .1] }); b.box(x + 5, GY + .2, z + 15, 1.6, .2, 9, [.16, .12, .1]); } }
    far(-330, 120, 5, 15); for (let k = 0; k < 30; k++) { const x = R() * CW, y = .8 + R() * 6; b.box(x, GY + y, -322, .9, .6, .5, [1, .68, .32], 3, 3.2); gl.card(x, GY + y, -320, 9, 9, [.5, .3, .12], 5); }
    for (let k = 0; k < 2; k++) { const x = 70 + k * 110, z = -36 - k * 18; b.box(x, GY - .05, z, 3.6, .55, 1.2, [.24, .1, .08]); b.box(x - 1.4, GY + .4, z, .7, .2, 1.1, [.3, .2, .14]); b.cyl(x + 1.2, GY + .5, z, .03, .03, 1.5, [.1, .1, .1], 5); b.box(x + 1.2, GY + 2, z, .2, .26, .2, [1, .72, .36], 3, 6); gl.card(x + 1.2, GY + 2.1, z + .2, 6, 6, [.7, .42, .16], 5); b.blob(x - .2, GY + .95, z, .34, [.06, .06, .09], R, 1, 0); b.blob(x - .2, GY + 1.45, z, .18, [.12, .09, .08], R, 1, 0); }
  },
  forest(b, gl, R) {
    const hg = (a, z) => Math.max(0, (-z - 30) * .045) * (1 + .35 * Math.sin(a * 2 + z)); ground(b, R, [.055, .07, .05], { h: hg }); trackside(b, gl, R, { fence: 0 }); tufts(b, R, 420, -4, -11, .8, [.1, .13, .07]);
    for (let k = 0; k < 30; k++) { const z = -11 - R() * 8; pine(b, R() * CW, GY, z, 4 + R() * 5, R, [.05, .1, .08]); }
    for (let k = 0; k < 150; k++) { const z = -16 - Math.pow(R(), 1.5) * 190, x = R() * CW; pine(b, x, GY + hg(x / CW * 6.2832, z) - .2, z, 11 + R() * 12, R, [.045, .085, .075]); }
    for (let k = 0; k < 22; k++) { const x = R() * CW, z = -12 - R() * 14, s = 9 + R() * 6; b.cyl(x, GY, z, .16, .08, s, [.5, .5, .5], 7, 0, 0, false); for (let j = 0; j < 6; j++) b.box(x, GY + R() * s * .8, z + .12, .3, .1, .1, [.08, .08, .08]); bare(b, x, GY + s * .6, z, s * .6, R); }
    for (let k = 0; k < 2; k++) { const x = 60 + k * 120; house(b, gl, x, -46 - k * 20, R, { w: 6, h: 3.2, lit: .95, c: [.2, .12, .08], y: 1 }); gl.card(x, GY + 4, -40 - k * 20, 26, 22, [.34, .19, .07], 5); }
    for (let k = 0; k < 9; k++) gl.card(R() * CW, GY + 2 + R() * 3, -18 - R() * 70, 60, 9, [.018, .032, .036], 5);
  },
  snow(b, gl, R) {
    const hg = (a, z) => z > -18 ? 0 : (1 + Math.sin(a + z * .02)) * Math.min(1, (-z - 18) / 50) * 2.6 + Math.max(0, -z - 160) * .05 * (1 + .4 * Math.sin(a * 2 + 1)); const Y = (x, z) => GY + hg(x / CW * 6.2832, z); ground(b, R, [.62, .68, .8], { h: hg }); trackside(b, gl, R);
    tufts(b, R, 110, -4, -12, .7, [.3, .26, .2]); for (let k = 0; k < 34; k++) { const x = R() * CW, z = -16 - R() * 130; R() < .45 ? bare(b, x, Y(x, z) - .2, z, 8 + R() * 6, R) : pine(b, x, Y(x, z) - .3, z, 7 + R() * 8, R, [.06, .1, .1]); }
    for (let k = 0; k < 90; k++) { const x = R() * CW, z = -190 - R() * 90; pine(b, x, Y(x, z) - .5, z, 10 + R() * 8, R, [.06, .09, .1]); }
    const x = 120, z = -62, y = Y(x, z) - GY - .4; house(b, gl, x, z, R, { w: 11, h: 5, lit: .9, c: [.4, .38, .36], y }); b.box(x + 22, GY + y, z - 6, 13, 6, 9, [.34, .08, .06], 8); b.quad([x + 15, GY + y + 5.8, z - 1], [x + 29, GY + y + 5.8, z - 1], [x + 29, GY + y + 10, z - 6], [x + 15, GY + y + 10, z - 6], [.2, .1, .1]); b.cyl(x + 33, GY + y, z - 6, 2, 2, 12, [.4, .4, .43], 14, 8); gl.card(x, GY + y + 3, z + 6, 34, 20, [.4, .22, .08], 5);
    for (let k = 0; k < 4; k++) lamp(b, gl, k * 60 + 20, -30, 5, [1, .7, .38], .8); house(b, gl, 30, -120, R, { lit: .9, y: Y(30, -120) - GY }); house(b, gl, 205, -140, R, { lit: .8, y: Y(205, -140) - GY });
  },
  city(b, gl, R) {
    ground(b, R, [.1, .1, .11]); trackside(b, gl, R, { fence: 2 }); const br = [.3, .15, .11];
    for (let k = 0; k < 60; k++) b.box(k * 4 + 2, GY, -7.4, 4, 1.5 + (k % 7 === 0 ? .25 : 0), .3, [.2, .13, .11], 7);
    let x = 4; while (x < CW - 12) { const w = 12 + R() * 14, hh = 8 + R() * 15, z = -27 - R() * 6; b.box(x + w / 2, GY, z, w - 1, hh, 13, R() < .6 ? br : [.27, .25, .25], 1, Math.floor(R() * 90) + .62); b.box(x + w / 2, GY + hh, z + 6.3, w - .6, .5, .7, [.25, .2, .18]); if (R() < .5) { b.cyl(x + w * .4, GY + hh + 2, z, 1.5, 1.5, 2.8, [.2, .13, .1], 12, 8); b.cyl(x + w * .4, GY + hh + 4.8, z, 1.7, .1, 1.2, [.13, .1, .1], 12); for (const q of [-1, 1]) b.box(x + w * .4 + q, GY + hh, z, .15, 2, .15, [.1, .1, .1]); } x += w + (R() < .3 ? 9 : 1); }
    for (let k = 0; k < 18; k++) { const z = -60 - R() * 90; b.box(R() * CW, GY, z, 12 + R() * 14, 16 + R() * 34, 14, [.2 + R() * .12, .19, .2], 1, Math.floor(R() * 90) + .5 + R() * .3); }
    for (let k = 0; k < 13; k++) { const z = -190 - R() * 240, w = 18 + R() * 16, hh = 60 + R() * 100, X = R() * CW; b.box(X, GY, z, w, hh, w * .8, [.15, .16, .2], 1, Math.floor(R() * 90) + .45 + R() * .4); b.box(X, GY + hh, z, w * .6, 7, w * .5, [.13, .13, .16]); if (R() < .5) { b.cyl(X, GY + hh + 7, z, .3, .1, 18, [.1, .1, .1], 5); b.box(X, GY + hh + 25, z, 1, 1, 1, [1, .1, .05], 3, 5); gl.card(X, GY + hh + 25, z + 1, 14, 14, [.7, .06, .03], 5); } }
    for (let k = 0; k < 12; k++) lamp(b, gl, (k + .5) * 20, -17.5, 6.5, [1, .7, .4]); for (let k = 0; k < 18; k++) tree(b, k * 13.3 + R() * 4, GY, -13 - R() * 2.5, 5 + R() * 2.5, R, [.1, .12, .07], 1);
    for (let k = 0; k < 14; k++) { const X = R() * CW, red = R() < .5; b.box(X, GY + .3, -19.8, 4, .9, 1.7, [.1 + R() * .2, .1, .13]); b.box(X - .2, GY + 1.2, -19.8, 2.1, .6, 1.5, [.05, .06, .08]); gl.card(X + (red ? 2 : -2), GY + .75, -18.8, 3.4, 2.6, red ? [.8, .05, .03] : [.8, .75, .6], 5); }
  },
  tunnel(b, gl, R) {
    b.quad([0, -2, -3.7], [CW, -2, -3.7], [CW, 6, -3.7], [0, 6, -3.7], [.17, .16, .16], [0, 0, 7, 0]); b.quad([0, GY, -1], [CW, GY, -1], [CW, GY, -3.7], [0, GY, -3.7], [.1, .1, .1]);
    for (let k = 0; k < 4; k++) for (let i = 0; i < 20; i++) { const f = y => .1 * Math.sin(y * 3.14 * 1), L = 12; b.beam([i * L, 1.9 + k * .13 + (k === 2 ? .04 : 0), -3.55], [i * L + L / 2, 1.82 + k * .13, -3.55], .03 + (k % 2) * .015, [[.16, .08, .06], [.07, .07, .08], [.1, .12, .1], [.06, .06, .07]][k]); b.beam([i * L + L / 2, 1.82 + k * .13, -3.55], [i * L + L, 1.9 + k * .13 + (k === 2 ? .04 : 0), -3.55], .03 + (k % 2) * .015, [[.16, .08, .06], [.07, .07, .08], [.1, .12, .1], [.06, .06, .07]][k]); }
    for (let i = 0; i < 20; i++) { const x = i * 12 + 3; b.box(x, -2, -3.6, .5, 8, .22, [.13, .12, .12]); b.box(x + 6, 1.15, -3.52, .5, .16, .12, [1, .8, .5], 3, 7); gl.card(x + 6, 1.15, -3.4, 5.5, 5.5, [.8, .5, .22], 5); }
  },
};
let cache = {};
export function chunkGeo(name, v) { const key = name + v; if (!cache[key]) { const b = new B(), gl = new B(); regions[name](b, gl, rng(name.length * 977 + v * 331 + name.charCodeAt(0))); cache[key] = [b.geo(), gl.geo()]; } return cache[key]; }
export const regionNames = Object.keys(regions);

// ---------------------------------------------------------------- sky, water, weather
export function makeSky() { return new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { ...env, uInv: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Matrix4() } }, vertexShader: `varying vec3 vD;uniform mat4 uInv,uCam;void main(){vec4 v=uInv*vec4(position.xy,1.,1.);vD=(uCam*vec4(v.xyz/v.w,0.)).xyz;gl_Position=vec4(position.xy,1.,1.);}`,
  fragmentShader: noise + dither + /* glsl */`varying vec3 vD;uniform vec3 uTop,uHor,uGlow,uFog;uniform float uTime,uStars,uScroll,uMtn,uMoon,uCity,uSnow;
  void main(){vec3 d=normalize(vD);float y=d.y;vec3 c=mix(uHor,uTop,smoothstep(-.02,.42,y));float az=d.x/max(.2,-d.z);c+=uGlow*exp(-abs(y+.01)*8.5)*(.55+.45*exp(-pow((az-.35)*1.2,2.)));
  float cx=az*2.+uScroll*.00035;vec2 q=vec2(cx,y*9.);float cl=fbm(q*vec2(1.,1.5)+vec2(uTime*.006,0.));float cl2=fbm(q*vec2(2.1,4.)+5.);float m=smoothstep(.42,.75,cl*.65+cl2*.4)*smoothstep(.02,.16,y);vec3 cc=mix(uTop*.75+uHor*.25,uHor+uGlow*.75,smoothstep(.75,.35,cl)*exp(-y*3.5));c=mix(c,cc,m*.72);
  vec2 sg=d.xy/max(.2,-d.z)*95.;vec2 id=floor(sg);float s=step(.985,hash12(id))*smoothstep(.35,.0,length(fract(sg)-.5-(hash22(id)-.5)*.5));c+=s*uStars*(1.-m)*(.5+.5*sin(uTime*2.+hash12(id+3.)*40.))*smoothstep(.02,.2,y)*vec3(.8,.9,1.);
  vec2 mp=vec2(az+.42,y/max(.3,-d.z)-.26);float ml=length(mp);float disc=smoothstep(.034,.032,ml);c+=uMoon*(disc*(vec3(1.,.96,.86)*(.8+.35*vnoise(mp*70.)))*1.5*(1.-m*.6)+vec3(.45,.55,.75)*(.02/(ml*ml*16.+.06))*.8*(.5+m));
  for(int i=0;i<3;i++){float fi=float(i);float px=az*(3.2-fi*.7)+uScroll*(.0006+.0007*fi)+fi*7.;float hgt=(.085-.022*fi)*uMtn*(.35+fbm(vec2(px,fi*3.))*1.3)+.006;float k=smoothstep(hgt+.002,hgt-.002,y);vec3 mc=mix(uFog,mix(uTop,uHor,.45)*.62,.25+.25*fi);mc=mix(mc,vec3(.6,.7,.88)*(.35+uHor),uSnow*.4*smoothstep(hgt-.03,hgt,y)*smoothstep(.4,.6,vnoise(vec2(px*14.,y*200.))));c=mix(c,mc,k);}
  if(uCity>.01){for(int i=0;i<2;i++){float fi=float(i);float px=az*(34.+fi*9.)+uScroll*(.006+.004*fi);float id=floor(px);float hb=(.04+.17*pow(hash11(id+fi*50.),2.4)*exp(-pow(az*.8+.1,2.)*1.2))*uCity*(1.-fi*.35);float in1=step(y,hb);vec2 wv=vec2(fract(px)*6.,y*420.);float lit=step(.62,hash12(floor(wv)+id*13.+fi))*step(.25,fract(wv.x))*step(.35,fract(wv.y));vec3 bc=mix(uFog,uTop,.5)*.75+lit*vec3(1.,.66,.34)*.36;c=mix(c,bc,in1*step(.0,y)*uCity);}}
  gl_FragColor=vec4(dither(c,gl_FragCoord.xy),1.);}` })); }
export function makeWater() { const m = new THREE.Mesh(new THREE.PlaneGeometry(1600, 900).rotateX(-Math.PI / 2).translate(0, GY - .1, -462.5), new THREE.ShaderMaterial({ transparent: true, uniforms: env, vertexShader: `varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: noise + /* glsl */`varying vec3 vW;uniform vec3 uTop,uHor,uGlow,uFog;uniform float uTime,uScroll,uMoon,uFogD;
  void main(){vec2 p=vec2(vW.x+uScroll,vW.z);vec3 v=normalize(vW-vec3(0.,1.2,1.2));float d=length(vW);float e=.08;vec2 q=p*vec2(.55,1.5)+vec2(uTime*.35,uTime*.22);float a=fbm(q)+.5*vnoise(p*vec2(2.2,6.)+uTime),b=fbm(q+vec2(e,0.))+.5*vnoise(p*vec2(2.2,6.)+vec2(e,0.)+uTime),c=fbm(q+vec2(0.,e))+.5*vnoise(p*vec2(2.2,6.)+vec2(0.,e)+uTime);vec3 n=normalize(vec3((a-b)*1.1,1.,(a-c)*1.3));vec3 r=reflect(v,n);r.y=abs(r.y);float fr=.06+.94*pow(1.-max(0.,-dot(v,n)),5.);
  vec3 s=mix(uHor,uTop,smoothstep(-.02,.42,r.y))+uGlow*exp(-r.y*8.5);float az=r.x/max(.2,-r.z);float mo=exp(-pow((az+.42)*5.,2.))*smoothstep(.75,1.15,a*1.05+.1)*uMoon;s+=mo*vec3(.9,.95,1.)*1.2;
  float f=1.-exp(-pow(d*uFogD*.7,1.3));gl_FragColor=vec4(mix(s*fr+uTop*.03+mo*.3,uFog,f*.6),mix(clamp(fr*1.15,.35,.96),1.,f*.4));}` })); m.renderOrder = 2; return m; }
export function makeWeather(n = 1400) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const R = rng(5), s = new Float32Array(n * 4); for (let k = 0; k < n * 4; k++) s[k] = R(); g.setAttribute('seed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
  const u = { uTime: env.uTime, uX: env.uScroll, uRain: { value: 0 }, uFlake: { value: 0 }, uV: { value: 0 }, uCol: { value: new THREE.Color() } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: /* glsl */`attribute vec4 seed;uniform float uTime,uX,uRain,uFlake,uV;varying vec2 vU;varying float vK,vA;void main(){vU=vec2(position.x+.5,position.y);float fl=step(seed.w,uFlake);vK=fl;float z=-1.8-seed.z*seed.z*34.;float sp=mix(13.+seed.x*5.,1.1+seed.x*1.2,fl);float y=mod(seed.y*16.-uTime*sp,16.)-3.;float wid=26.-z*2.2;float x=mod(seed.x*wid*3.-uX*1.+mix(0.,sin(uTime*.9+seed.y*30.)*1.2,fl),wid)-wid*.5;
   vec3 c=vec3(x,y,z);vec2 vel=vec2(-uV*.9,-sp);float tr=mix(.032,.02,fl);vec2 dir=normalize(vel+vec2(0.,-.001));vec2 perp=vec2(-dir.y,dir.x);float sz=mix(.011,.035+seed.w*.06,fl);float len=mix(length(vel)*tr,sz+length(vel)*tr*.6,fl);c.xy+=perp*position.x*sz*mix(1.,1.,fl)+dir*(position.y-.5)*len;vA=mix(step(seed.w*1.,uRain)*.3,.85,fl)*step(.001,max(uRain,uFlake));gl_Position=projectionMatrix*viewMatrix*vec4(c,1.);}`,
    fragmentShader: `varying vec2 vU;varying float vK,vA;uniform vec3 uCol;void main(){float a=smoothstep(.5,0.,abs(vU.x-.5))*smoothstep(0.,.3,vU.y)*smoothstep(1.,.7,vU.y);gl_FragColor=vec4(uCol,a*vA);}` })); m.frustumCulled = false; m.renderOrder = 6; m.userData.u = u; return m; }

// ---------------------------------------------------------------- stations
export function station(o) {
  const b = new B(), gl = new B(), R = rng(o.seed), g = new THREE.Group(), lamps = [], L = 30, py = -.18, iron = o.iron || [.1, .16, .13], Z0 = -1.75, Z1 = -8.2;
  b.quad([-L, py, Z0], [L, py, Z0], [L, py, Z1], [-L, py, Z1], o.floor || [.2, .19, .19], [0, 0, 10, 0]); b.quad([-L, py - 1.4, Z0], [L, py - 1.4, Z0], [L, py, Z0], [-L, py, Z0], [.2, .19, .19], [0, 0, 7, 0]); b.quad([-L, py + .006, Z0 - .12], [L, py + .006, Z0 - .12], [L, py + .006, Z0 - .3], [-L, py + .006, Z0 - .3], [.75, .68, .5]);
  for (let k = 0; k < 40; k++) { const x = -L + k * 1.5; b.quad([x, py + .004, -2.2], [x + .03, py + .004, -2.2], [x + .03, py + .004, Z1], [x, py + .004, Z1], [.09, .085, .085]); }
  const post = (x, z, hh) => { b.cyl(x, py, z, .13, .09, .5, iron, 8); b.cyl(x, py + .5, z, .055, .05, hh - .5, iron, 8); b.cyl(x, py + hh - .35, z, .05, .1, .12, iron, 8); };
  const hang = (x, z, y) => { b.box(x, y + .16, z, .03, .5, .03, iron); b.cyl(x, y + .04, z, .22, .04, .14, iron, 12); b.blob(x, y, z, .085, [1, .78, .46], R, 1, 3); b.a[b.a.length - 1] = 1; for (let q = b.a.length - 1, c = 0; c < 42; c++, q -= 4) b.a[q] = 5; lamps.push(new THREE.Vector4(x, y - .05, z, o.lampK || 1.7)); gl.card(x, y, z + .12, 2.6, 2.6, [.62, .38, .16], 5); };
  if (o.kind === 'canopy' || o.kind === 'halt') {
    const X = o.kind === 'halt' ? 4.6 : 13, n = o.kind === 'halt' ? 2 : 5, cx = o.cx || 0; for (let k = 0; k <= n; k++) { const x = cx - X + k * 2 * X / n; post(x, -5.9, 3.3); for (const s of [-1, 1]) { const N = 6; for (let i = 0; i < N; i++) { const t = i / N, u = (i + 1) / N, P = q => [x + s * .75 * (1 - Math.cos(q * 1.57)), py + 2.5 + .78 * Math.sin(q * 1.57), -5.9]; b.beam(P(t), P(u), .022, iron); } } }
    b.quad([cx - X - 1, py + 3.35, -3.6], [cx + X + 1, py + 3.35, -3.6], [cx + X + 1, py + 4.1, -6.2], [cx - X - 1, py + 4.1, -6.2], [.12, .12, .13]); b.quad([cx - X - 1, py + 4.1, -6.2], [cx + X + 1, py + 4.1, -6.2], [cx + X + 1, py + 3.4, -8], [cx - X - 1, py + 3.4, -8], [.12, .12, .13]); b.quad([cx - X - 1, py + 3.33, -3.65], [cx + X + 1, py + 3.33, -3.65], [cx + X + 1, py + 4.0, -6.2], [cx - X - 1, py + 4.0, -6.2], [.36, .33, .28], [0, 0, 8, 0]);
    for (let k = 0; k < (X + 1) * 2 / .3; k++) { const x = cx - X - 1 + k * .3; b.quad([x + .015, py + 3.08, -3.6], [x + .285, py + 3.08, -3.6], [x + .285, py + 3.38, -3.6], [x + .015, py + 3.38, -3.6], o.trim || [.3, .28, .23]); b.tri([x + .015, py + 3.08, -3.6], [x + .285, py + 3.08, -3.6], [x + .15, py + 2.96, -3.6], o.trim || [.3, .28, .23]); }
    for (let k = 0; k < n; k++) hang(cx - X + (k + .5) * 2 * X / n, -4.7, py + 2.95);
  } else for (let k = -3; k <= 3; k++) { const x = k * 4.4 + 2, z = -6.4; post(x, z, 3.2); b.beam([x, py + 3.2, z], [x, py + 3.3, z + .8], .025, iron); hang(x, z + .85, py + 3.05); }
  if (o.building) { const bx = o.bx ?? 6, w = 12, z = -8.9; b.box(bx, py, z, w, 3.6, 1.6, o.wall || [.3, .17, .13], 7); for (let k = 0; k < 4; k++) { const x = bx - 4.5 + k * 3, dr = k === 1; b.box(x, py + (dr ? 0 : .85), z + .82, 1.3, dr ? 2.35 : 1.55, .08, [.36, .33, .28]); b.box(x, py + (dr ? .1 : .95), z + .86, 1.1, dr ? 2.15 : 1.35, .06, [1, .64, .3], 3, 1.1); for (const q of [-.28, .28]) b.box(x + q, py + .9, z + .9, .04, 1.5, .03, [.3, .27, .22]); b.box(x, py + 1.7, z + .9, 1.2, .05, .03, [.3, .27, .22]); gl.card(x, py + 1.5, z + 1.1, 4.6, 4.2, [.3, .17, .06], 5); } b.box(bx, py + 3.6, z, w + .6, .25, 2.2, [.16, .14, .14]); lamps.push(new THREE.Vector4(bx - 1.5, py + 1.4, z + 1.6, 1.2), new THREE.Vector4(bx + 3, py + 1.4, z + 1.6, 1.2)); }
  // bench, bin, flower tubs, waiting figures
  const bench = x => { for (let k = 0; k < 4; k++) b.box(x, py + .44 + (k > 1 ? .12 + (k - 2) * .18 : 0), -6.3 + (k > 1 ? -.3 : k * .18 - .1), 1.7, .05, k > 1 ? .05 : .13, [.3, .17, .09]); for (const s of [-.7, .7]) { b.box(x + s, py, -6.3, .06, .45, .4, iron); b.box(x + s, py + .4, -6.58, .06, .5, .05, iron); } };
  bench(o.bench ?? 3.4); bench((o.bench ?? 3.4) - 9); const tub = x => { b.cyl(x, py, -5.4, .22, .3, .42, [.3, .16, .11], 12); for (let k = 0; k < 5; k++) b.blob(x + (R() - .5) * .36, py + .5 + R() * .14, -5.4 + (R() - .5) * .3, .13, o.snow ? [.5, .55, .6] : [.1, .17, .08], R, 1); if (!o.snow) for (let k = 0; k < 12; k++) b.blob(x + (R() - .5) * .6, py + .56 + R() * .18, -5.25 + R() * .25, .035, R() < .5 ? [.7, .16, .12] : [.75, .55, .2], R, 0, 0); }; tub(o.tub ?? 5.4); tub(-6.4);
  const person = (x, z, s, c, um) => { b.cyl(x, py, z, .1 * s, .1 * s, .5 * s, [.05, .05, .07], 8); b.cyl(x, py + .35 * s, z, .27 * s, .17 * s, 1.0 * s, c, 12); b.blob(x, py + 1.36 * s, z, .17 * s, c, R, 1, 0); b.blob(x, py + 1.6 * s, z, .115 * s, [.2, .13, .1], R, 1, 0); b.blob(x, py + 1.66 * s, z - .02, .122 * s, [.04, .03, .03], R, 1, 0); if (um) { b.cyl(x + .2, py + 1.1 * s, z, .012, .012, 1.0, [.1, .1, .1], 5); const y = py + 1.95 * s; for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, d = (k + 1) / 10 * 6.283, r = .62; b.tri([x + .2 + Math.cos(a) * r, y, z + Math.sin(a) * r], [x + .2 + Math.cos(d) * r, y, z + Math.sin(d) * r], [x + .2, y + .3, z], um.map(v => v * (k % 2 ? 1 : .8))); } } else { b.box(x + .34, py, z, .34, .46, .16, [.26, .13, .08]); } };
  for (const q of o.people || []) person(...q);
  // the sign: enamel, two posts
  const sx = o.sx ?? -1.2, sz = -4.9, sw = o.sw ?? 3.5, sh = .74, sy = py + 1.5; for (const s of [-1, 1]) { b.cyl(sx + s * (sw / 2 - .12), py, sz - .06, .05, .05, sy + sh - py + .12, iron, 8); b.blob(sx + s * (sw / 2 - .12), sy + sh + .16, sz - .06, .075, iron, R, 1, 0); } b.box(sx, sy - .04, sz - .03, sw + .08, sh + .08, .05, [.5, .46, .36]); lamps.push(new THREE.Vector4(sx, sy + 1.2, sz + .9, 1.5)); while (lamps.length < 8) lamps.push(new THREE.Vector4(0, 0, 0, 0)); if (lamps.length > 8) { const s = lamps.pop(); lamps.length = 7; lamps.push(s); }
  const mat = solidMat(), gm = glowMat(), m = new THREE.Mesh(b.geo(), mat), gg = new THREE.Mesh(gl.geo(), gm); gg.renderOrder = 4; g.add(m, gg);
  const s = new B(); s.quad([sx - sw / 2, sy, sz], [sx + sw / 2, sy, sz], [sx + sw / 2, sy + sh, sz], [sx - sw / 2, sy + sh, sz], [1, 1, 1], [0, 0, 4, 1], [[0, 0], [1, 0], [1, 1], [0, 1]]); const sm = solidMat({ uMap: { value: o.tex }, uMapOn: { value: 1 } }); sm.uniforms.uLamp = mat.uniforms.uLamp; g.add(new THREE.Mesh(s.geo(), sm));
  g.traverse(q => (q.frustumCulled = false)); const world = lamps.map(v => v.clone());
  return { g, lamps, setX(x) { g.position.x = x; g.visible = Math.abs(x) < 70; if (g.visible) mat.uniforms.uLamp.value.forEach((v, k) => v.set(world[k].x + x, world[k].y, world[k].z, world[k].w)); } };
}
export function underground(posterTex, nameTex) {
  const b = new B(), gl = new B(), R = rng(3), g = new THREE.Group(), py = -.18, ZW = -5.6, L = 34, lamps = [];
  b.quad([-L, py, -1.75], [L, py, -1.75], [L, py, ZW], [-L, py, ZW], [.23, .22, .21]); b.quad([-L, py - 1.4, -1.75], [L, py - 1.4, -1.75], [L, py, -1.75], [-L, py, -1.75], [.16, .15, .15], [0, 0, 7, 0]); b.quad([-L, py + .006, -1.87], [L, py + .006, -1.87], [L, py + .006, -2.05], [-L, py + .006, -2.05], [.8, .62, .2]);
  // glazed tile wall, individually tinted, curved into a vault
  const tw = .3, th = .15, cols = [[.50, .52, .47], [.46, .49, .44], [.53, .54, .5]]; for (let j = 0; j < 24; j++) { const y = py + j * th; for (let i = 0; i < L * 2 / tw; i++) { const x = -L + i * tw + (j % 2 ? tw / 2 : 0), band = j === 4 || j === 5 || j === 21; const c = (band ? [.07, .24, .2] : cols[R() * 3 | 0]).map(v => v * (.9 + R() * .2)); const z = t => ZW + Math.pow(Math.max(0, t - 2.6) / 1.3, 2) * .9; b.quad([x + .006, y + .006, z(y)], [x + tw - .006, y + .006, z(y)], [x + tw - .006, y + th - .006, z(y + th) + R() * .003], [x + .006, y + th - .006, z(y + th) + R() * .003], c, [0, 0, 9, 0]); } }
  b.quad([-L, py, ZW - .02], [L, py, ZW - .02], [L, py + 3, ZW - .02], [-L, py + 3, ZW - .02], [.12, .12, .12]); b.quad([-L, py + 3.5, ZW + 1.2], [L, py + 3.5, ZW + 1.2], [L, py + 3.6, -1.5], [-L, py + 3.6, -1.5], [.3, .29, .27]);
  for (let k = -5; k <= 5; k++) { const x = k * 5 + 1.2; b.box(x, py + 3.1, -3.7, 2.4, .07, .22, [1, .93, .78], 3, 3.2); gl.card(x, py + 3.05, -3.5, 6, 2.6, [.34, .28, .18], 5); if (Math.abs(k) < 4) lamps.push(new THREE.Vector4(x, py + 2.9, -3.4, 1.5)); }
  while (lamps.length < 8) lamps.push(new THREE.Vector4(0, 0, 0, 0)); lamps.length = 8;
  const mat = solidMat({ uLampC: { value: new THREE.Color(1, .9, .72) } }), pos = []; const put = (tex, x, y, w, hh) => { b.box(x, y - .05, ZW + .03, w + .12, hh + .1, .06, [.12, .1, .08]); const s = new B(), z = ZW + .07; s.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + hh, z], [x - w / 2, y + hh, z], [1, 1, 1], [0, 0, 4, .6], [[0, 0], [1, 0], [1, 1], [0, 1]]); const m = solidMat({ uMap: { value: tex }, uMapOn: { value: 1 }, uLampC: mat.uniforms.uLampC }); m.uniforms.uLamp = mat.uniforms.uLamp; g.add(new THREE.Mesh(s.geo(), m)); };
  posterTex.forEach((t, k) => { const x = (k - (posterTex.length - 1) / 2) * 2.05; put(t, x, py + .95, 1.36, 1.9); pos.push(new THREE.Vector3(x, py + .95, ZW + .07)); });
  b.box(-11, py, ZW + .5, 2, .45, .5, [.28, .16, .09]); b.box(11, py, ZW + .5, 2, .45, .5, [.28, .16, .09]);
  const gg = new THREE.Mesh(gl.geo(), glowMat()); gg.renderOrder = 4; g.add(new THREE.Mesh(b.geo(), mat), gg); g.traverse(q => (q.frustumCulled = false)); const world = lamps.map(v => v.clone());
  return { g, pos, w: 1.36, setX(x) { g.position.x = x; g.visible = Math.abs(x) < 60; mat.uniforms.uLamp.value.forEach((v, k) => v.set(world[k].x + x, world[k].y, world[k].z, world[k].w)); } };
}
