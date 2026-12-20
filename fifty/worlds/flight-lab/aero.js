/* Physics: a small disc flight model, a 2D Navier-Stokes slice for the schlieren mirror, and 3D streaklines. */
import * as THREE from 'three';
import { noise } from '/shared/glsl.js';
import { V } from './lib.js';

/** Lift, drag and pitching moment as functions of angle of attack; the spin turns pitch into roll. */
export function fly({ v = 15, up = 8, tilt = 0, nose = 6, spin = 1, h = 1.2, inv = false, steps = 900, dt = .005, kp = 1 }) {
  const A = .057, m = .175, rho = 1.23, g = 9.81, I = .00235, w = 50 * spin, D = Math.PI / 180;
  const vel = V(Math.cos(up * D) * v, Math.sin(up * D) * v, 0), pos = V(0, h, 0), n = V(-Math.sin(nose * D), Math.cos(nose * D), 0).applyAxisAngle(V(1, 0, 0), tilt * D); if (inv) n.negate(); const out = [];
  for (let i = 0; i < steps; i++) {
    const s = vel.length(), vd = vel.clone().divideScalar(s), sn = vd.dot(n), a = -Math.asin(Math.max(-1, Math.min(1, sn))), q = .5 * rho * s * s * A, cl = .1 + 1.4 * a, cd = .08 + 2.72 * (a + .07) ** 2, cm = (-.05 + .43 * a) * .14 * kp;
    const L = n.clone().addScaledVector(vd, -sn).normalize(); const f = L.multiplyScalar(q * cl).addScaledVector(vd, -q * Math.min(cd, 1.3)); vel.addScaledVector(f, dt / m); vel.y -= g * dt;
    const fw = vd.clone().addScaledVector(n, -sn).normalize(), side = V(0, 0, 0).crossVectors(n, fw); n.addScaledVector(side, q * cm * .27 / (I * w) * dt).normalize();
    pos.addScaledVector(vel, dt); out.push({ p: pos.clone(), n: n.clone(), v: s, a: a / D, t: i * dt }); if (pos.y < .12 && i > 40) break;
  } return out;
}
const tri = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); tri.frustumCulled = false; const ts = new THREE.Scene(); ts.add(tri); const tc = new THREE.Camera();
const mk = (f, u) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'precision highp float;varying vec2 u;' + f });
const run = (r, m, t) => { tri.material = m; r.setRenderTarget(t); r.render(ts, tc); };
const rt = (w, h, type = THREE.HalfFloatType, f = THREE.LinearFilter) => new THREE.WebGLRenderTarget(w, h, { type, minFilter: f, magFilter: f, depthBuffer: false });

/* profile of a disc, cut through the middle: thin dome, thick rim, hollow below */
export const prof = `uniform float al;vec2 ro(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
float disc2(vec2 p){p=ro(p,al);float x=abs(p.x);float y=.085-.075*x*x*x*x;float pl=abs(p.y-y)/sqrt(1.+.09*pow(x,6.))-.016;pl=max(pl,x-.965);vec2 q=vec2(x,p.y)-vec2(.958,-.075);vec2 r=abs(q)-vec2(.02,.085);float rim=length(max(r,0.))+min(max(r.x,r.y),0.)-.026;return min(pl,rim);}`;
export class Tunnel2D {
  constructor(r) {
    this.r = r; const W = 448, H = 280, DW = 1280, DH = 800; this.v = [rt(W, H), rt(W, H)]; this.p = [rt(W, H), rt(W, H)]; this.d = [rt(DW, DH), rt(DW, DH)]; this.q = rt(W, H); this.al = { value: .1 }; this.dal = { value: 0 }; this.t = { value: 0 };
    const U = () => ({ v: { value: null }, p: { value: null }, d: { value: null }, al: this.al, dal: this.dal, t: this.t, dt: { value: 1 / 60 }, px: { value: new THREE.Vector2(1 / W, 1 / H) } });
    const pre = 'uniform sampler2D v,p,d;uniform float dt,t,dal;uniform vec2 px;' + prof + 'const vec2 S=vec2(4.8,3.);vec2 w(vec2 u){return(u-vec2(.42,.5))*S;}';
    this.mV = mk(noise + pre + `void main(){vec2 x=w(u);vec2 c=texture2D(v,u).xy;vec2 b=u-c*dt/S;vec2 n=texture2D(v,b).xy;
      float L=texture2D(v,u-vec2(px.x,0.)).y,R=texture2D(v,u+vec2(px.x,0.)).y,B=texture2D(v,u-vec2(0.,px.y)).x,T=texture2D(v,u+vec2(0.,px.y)).x;float cu=R-L-T+B;
      float cl=abs(texture2D(v,u-vec2(px.x*2.,0.)).y-c.y-texture2D(v,u+vec2(-px.x,px.y)).x+texture2D(v,u-px).x),cr=abs(c.y-texture2D(v,u+vec2(px.x*2.,0.)).y+texture2D(v,u+px).x-texture2D(v,u+vec2(px.x,-px.y)).x);float ct=abs(texture2D(v,u+px).y-texture2D(v,u+vec2(-px.x,px.y)).y-texture2D(v,u+vec2(0.,2.*px.y)).x+c.x),cb=abs(texture2D(v,u+vec2(px.x,-px.y)).y-texture2D(v,u-px).y-c.x+texture2D(v,u-vec2(0.,2.*px.y)).x);
      vec2 N=vec2(cr-cl,ct-cb);N/=length(N)+1e-3;n+=vec2(N.y,-N.x)*cu*.045;
      float e=disc2(x);vec2 sol=vec2(-x.y,x.x)*dal;n=mix(sol,n,smoothstep(-.004,.02,e));float ed=max(smoothstep(.04,0.,u.x),max(smoothstep(.03,0.,u.y),smoothstep(.97,1.,u.y)));n=mix(n,vec2(1.7,(vnoise(vec2(u.y*7.,t*.7))-.5)*.05),ed);gl_FragColor=vec4(n*.9995,0.,1.);}`, U());
    this.mD = mk(pre + `void main(){float L=texture2D(v,u-vec2(px.x,0.)).x,R=texture2D(v,u+vec2(px.x,0.)).x,B=texture2D(v,u-vec2(0.,px.y)).y,T=texture2D(v,u+vec2(0.,px.y)).y;gl_FragColor=vec4(.5*((R-L)+(T-B)),0.,0.,1.);}`, U());
    this.mP = mk(pre + `void main(){float L=texture2D(p,u-vec2(px.x,0.)).x,R=texture2D(p,u+vec2(px.x,0.)).x,B=texture2D(p,u-vec2(0.,px.y)).x,T=texture2D(p,u+vec2(0.,px.y)).x;float q=(L+R+B+T-texture2D(d,u).x)*.25;gl_FragColor=vec4(u.x>.995?0.:q,0.,0.,1.);}`, U());
    this.mG = mk(pre + `void main(){vec2 g=vec2(texture2D(p,u+vec2(px.x,0.)).x-texture2D(p,u-vec2(px.x,0.)).x,texture2D(p,u+vec2(0.,px.y)).x-texture2D(p,u-vec2(0.,px.y)).x)*.5;gl_FragColor=vec4(texture2D(v,u).xy-g,0.,1.);}`, U());
    // smoke: r = fine rake, g = broad warm layer. Catmull-Rom sampling keeps filaments thin
    this.mS = mk(noise + pre + `uniform vec2 dp;vec4 cr(vec2 uv){vec2 s=1./dp,P=uv*s,c=floor(P-.5)+.5,f=P-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(c-1.)*dp,t3=(c+2.)*dp,t12=(c+w2/w12)*dp;vec4 r=texture2D(d,vec2(t12.x,t0.y))*w12.x*w0.y+texture2D(d,vec2(t0.x,t12.y))*w0.x*w12.y+texture2D(d,t12)*w12.x*w12.y+texture2D(d,vec2(t3.x,t12.y))*w3.x*w12.y+texture2D(d,vec2(t12.x,t3.y))*w12.x*w3.y;return r/(w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y);}
      void main(){vec2 x=w(u);vec2 c=texture2D(v,u).xy;vec2 m=texture2D(v,u-c*dt*.5/S).xy;vec4 q=cr(u-m*dt/S);q=clamp(q*.9988,0.,1.4);float y=x.y;float st=smoothstep(.75,.98,sin(y*96.)*.5+.5)*step(abs(y),1.3);float band=smoothstep(.16,.0,abs(y+.02));if(u.x<.012)q=vec4(st*(.8+.4*vnoise(vec2(y*9.,t*3.))),band,0.,1.);if(disc2(x)<0.)q*=.9;gl_FragColor=q;}`, { ...U(), dp: { value: new THREE.Vector2(1 / DW, 1 / DH) } });
    this.n = 0;
  }
  step() {
    const r = this.r, s = (m, o) => { for (const k in o) m.uniforms[k].value = o[k]; return m; }; this.t.value += 1 / 60; let [a, b] = this.v;
    run(r, s(this.mV, { v: a.texture }), b);[a, b] = [b, a]; run(r, s(this.mD, { v: a.texture }), this.q); let [p0, p1] = this.p; for (let i = 0; i < 22; i++) { run(r, s(this.mP, { p: p0.texture, d: this.q.texture }), p1);[p0, p1] = [p1, p0]; } this.p = [p0, p1];
    run(r, s(this.mG, { v: a.texture, p: p0.texture }), b); this.v = [b, a]; const [d0, d1] = this.d; run(r, s(this.mS, { v: b.texture, d: d0.texture }), d1); this.d = [d1, d0]; this.n++;
  }
}

/* velocity around a tilted disc in 3D: slip along the body, circulation, rolled-up tip vortices, a wake that lets go */
export const flow3 = noise + `uniform vec3 nrm;uniform float stall,tm;
float body(vec3 p){float h=dot(p,nrm);vec3 q=p-nrm*h;float r=length(q);vec2 d=vec2(max(r-.86,0.),h-.01);return length(d*vec2(1.,.92))-.14;}
vec3 bgrad(vec3 p){const vec2 e=vec2(.02,0.);return normalize(vec3(body(p+e.xyy)-body(p-e.xyy),body(p+e.yxy)-body(p-e.yxy),body(p+e.yyx)-body(p-e.yyx)));}
vec3 curl(vec3 p){const float e=.12;float a=vnoise(p+vec3(0.,e,0.)),b=vnoise(p-vec3(0.,e,0.)),c=vnoise(p+vec3(0.,0.,e)),d=vnoise(p-vec3(0.,0.,e)),f=vnoise(p+31.+vec3(e,0.,0.)),g=vnoise(p+31.-vec3(e,0.,0.)),h=vnoise(p+31.+vec3(0.,0.,e)),i=vnoise(p+31.-vec3(0.,0.,e));return vec3((a-b)-(h-i),(c-d),(f-g))/(2.*e);}
vec3 vel(vec3 p){vec3 u=vec3(1.,0.,0.);float d=body(p);vec3 n=bgrad(p);float un=dot(u,n);float lee=smoothstep(-.1,.5,un);float att=un<0.?1.:mix(1.,0.,lee*stall);
 vec3 v=u-n*un*exp(-max(d,0.)*3.6)*att;v*=1.+.42*exp(-max(d,0.)*3.)*(1.-abs(un))*(1.-.6*stall*step(0.,dot(p,nrm)));
 float lift=clamp(-nrm.x*3.2,-1.2,1.2)*(1.-.55*stall);float aft=smoothstep(-1.,2.2,p.x);
 for(int s=0;s<2;s++){float sg=s==0?1.:-1.;vec2 c=vec2(sg*(.92-.1*aft),-.18*aft*lift-nrm.x*-.0);vec2 r=vec2(p.z,p.y)-c;float q=dot(r,r);float g=lift*.55*aft*sg/(q+.035);vec2 w=vec2(r.y,-r.x)*g*-1.;v.z+=w.x*.55;v.y+=w.y*.55;}
 v.y-=lift*.2*exp(-p.z*p.z*1.2)*aft*exp(-p.y*p.y*.5);
 float wk=smoothstep(.1,1.5,p.x+.55)*exp(-pow(length(vec2(p.z*.8,p.y-.12*stall))/(.35+.28*max(p.x,0.)*(.3+stall)),2.));v+=curl(p*vec3(1.7,2.4,2.4)-vec3(tm*1.3,0.,0.))*wk*(.18+1.5*stall);v.x*=1.-.75*stall*wk;
 if(d<.03)v+=n*(.03-d)*14.;return v;}`;
export class Streaks {
  constructor(r, NL = 1152, NS = 200) {
    this.r = r; this.NL = NL; this.NS = NS; this.s = [0, 1].map(() => rt(NS, NL, THREE.FloatType, THREE.NearestFilter)); this.nrm = { value: V(-.1, 1, 0).normalize() }; this.stall = { value: 0 }; this.tm = { value: 0 }; this.mode = { value: 0 };
    this.m = mk(flow3 + `uniform sampler2D s;uniform vec2 N;uniform float mode,dt;vec3 src(float l){float nc=64.,c=mod(l,nc),r=floor(l/nc);float nr=N.y/nc;float z=(c/(nc-1.)-.5),y=(r/(nr-1.)-.5);vec3 a=vec3(-3.1,y*1.15+.02,z*3.1);vec3 b=vec3(-3.1,z*3.2,y*1.1);return mix(a,b,mode);}
     void main(){vec2 f=floor(gl_FragCoord.xy);if(f.x<.5){vec3 p=src(f.y);p.yz+=(vec2(vnoise(vec2(tm*1.4,f.y)),vnoise(vec2(tm*1.4+9.,f.y)))-.5)*.02;gl_FragColor=vec4(p,1.);return;}vec4 q=texelFetch(s,ivec2(f)-ivec2(1,0),0);vec3 a=vel(q.xyz);vec3 b=vel(q.xyz+a*dt*.5);gl_FragColor=vec4(q.xyz+b*dt,length(b));}`, { s: { value: null }, N: { value: new THREE.Vector2(NS, NL) }, nrm: this.nrm, stall: this.stall, tm: this.tm, mode: this.mode, dt: { value: .042 } });
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = NL * (NS - 2);
    this.mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { s: { value: null }, res: { value: new THREE.Vector2(1, 1) }, w: { value: .006 }, al: { value: .5 }, cA: { value: new THREE.Color('#ffd9a8') }, cB: { value: new THREE.Color('#8fb4d8') }, cM: { value: new THREE.Color('#e8eef0') }, sheet: { value: 0 }, nrm: this.nrm },
      vertexShader: `uniform sampler2D s;uniform float w,sheet;varying float a,sp,e,ln;varying vec3 wp;const int NS=${NS};void main(){int l=gl_InstanceID/(NS-2),i=gl_InstanceID-l*(NS-2);vec4 A=texelFetch(s,ivec2(i,l),0),B=texelFetch(s,ivec2(i+1,l),0),Z=texelFetch(s,ivec2(max(i-1,0),l),0),C=texelFetch(s,ivec2(min(i+2,NS-1),l),0);vec4 P=position.x<.5?A:B;vec3 d=position.x<.5?B.xyz-Z.xyz:C.xyz-A.xyz;vec3 p=(modelMatrix*vec4(P.xyz,1.)).xyz;vec3 D=normalize(mat3(modelMatrix)*d+1e-6);vec3 vd=cameraPosition-p;vec3 sd=normalize(cross(D,vd));float u=(float(i)+position.x)/float(NS);float str=length(B.xyz-A.xyz)/.042;p+=sd*position.y*w*(.7+1.6*u);a=(1.-smoothstep(.55,1.,u))*smoothstep(0.,.04,u)/(clamp(str,.35,3.));a*=step(length(B.xyz-A.xyz),.5);sp=P.w;e=position.y;ln=fract(float(l)*.618);wp=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float al;uniform vec3 cA,cB,cM;varying float a,sp,e,ln;varying vec3 wp;void main(){float x=1.-e*e;vec3 c=mix(cM,sp>1.08?cA:cB,clamp(abs(sp-1.08)*2.1,0.,1.));float k=a*x*al*(.5+.8*ln);gl_FragColor=vec4(c*k,k*.55);}` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
  step(n = 1) { for (let i = 0; i < n; i++) { const [a, b] = this.s; this.tm.value += 1 / 60; this.m.uniforms.s.value = a.texture; run(this.r, this.m, b); this.s = [b, a]; } this.mat.uniforms.s.value = this.s[0].texture; }
}
