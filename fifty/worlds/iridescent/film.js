// Soap: the spectrum, the fluid that moves the soap, and the shaders that look at it.
import * as THREE from 'three';
import { noise } from '/shared/glsl.js';

/** Interference colour against optical path difference (0..3000 nm), integrated over the visible band. */
export function spectrumLUT() {
  const N = 1024, d = new Float32Array(N * 4), g = (l, m, a, b) => Math.exp(-.5 * ((l - m) / (l < m ? a : b)) ** 2), M = [[3.2406, -1.5372, -.4986], [-.9689, 1.8758, .0415], [.0557, -.204, 1.057]]; let white = [0, 0, 0]; const bands = [];
  for (let l = 390; l <= 720; l += 4) { const X = 1.056 * g(l, 599.8, 37.9, 31) + .362 * g(l, 442, 16, 26.7) - .065 * g(l, 501.1, 20.4, 26.2), Y = .821 * g(l, 568.8, 46.9, 40.5) + .286 * g(l, 530.9, 16.3, 31.1), Z = 1.217 * g(l, 437, 11.8, 36) + .681 * g(l, 459, 26, 13.8), rgb = M.map(r => r[0] * X + r[1] * Y + r[2] * Z); bands.push([l, rgb]); white = white.map((w, i) => w + rgb[i]); }
  for (let i = 0; i < N; i++) { const opd = i / (N - 1) * 3000, c = [0, 0, 0]; for (const [l, rgb] of bands) { const s = Math.sin(Math.PI * opd / l) ** 2; for (let k = 0; k < 3; k++) c[k] += rgb[k] * s; } for (let k = 0; k < 3; k++) c[k] /= white[k]; const L = c[0] * .3 + c[1] * .6 + c[2] * .1, mn = Math.min(...c), sat = 1.28; let f = sat; if (L + (mn - L) * sat < 0) f = L / (L - mn + 1e-6); for (let k = 0; k < 3; k++) d[i * 4 + k] = Math.max(0, L + (c[k] - L) * f); d[i * 4 + 3] = 1; }
  const t = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}

const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export class Pass { constructor(R) { this.R = R; this.s = new THREE.Scene(); this.c = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.s.add(this.q); } draw(m, t) { this.q.material = m; this.R.setRenderTarget(t); this.R.render(this.s, this.c); } }
export const mat = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, ...o });

/** Boussinesq flow in a ring: thick film sinks, thin film rises. r = thickness with the name in it, g = plain (both in micrometres). */
export class Film {
  constructor(R, mask, N = 1024, V = 256) {
    const rt = (n, t = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(n, n, { type: t, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }); this.R = R; this.P = new Pass(R);
    this.v = [rt(V), rt(V)]; this.p = [rt(V), rt(V)]; this.d = rt(V); this.h = [rt(N), rt(N)]; this.t = 0; const t = v => ({ value: v });
    const ring = 'float ring(vec2 u){return length(u-.5)*2.;}';
    this.mv = mat(`varying vec2 u;uniform sampler2D v,h,m;uniform float dt,t,amp;uniform vec4 ptr;uniform vec2 pv;${noise}${ring}
    void main(){vec2 a=texture2D(v,u).xy;vec2 w=texture2D(v,u-a*dt).xy;float H=texture2D(h,u).g;float base=.010+.92*pow(1.-u.y,1.5);w.y-=(H-base)*dt*1.5;
    float e=.01;vec2 q=u*3.2;float z=t*.12;float n1=fbm(vec3(q.x,q.y+e,z)),n2=fbm(vec3(q.x,q.y-e,z)),n3=fbm(vec3(q.x+e,q.y,z)),n4=fbm(vec3(q.x-e,q.y,z));w+=vec2(n1-n2,n4-n3)/(2.*e)*dt*.11*amp;
    float g=ring(u);w.y+=smoothstep(.8,.97,g)*dt*.22*(vnoise(vec2(atan(u.y-.5,u.x-.5)*7.,t*.5))-.35);
    float pd=length(u-ptr.xy);w+=pv*exp(-pd*pd*260.)*ptr.z;w*=exp(-dt*.55);w*=smoothstep(1.02,.94,g);gl_FragColor=vec4(clamp(w,-.6,.6),0.,1.);}`, { v: t(null), h: t(null), m: t(mask), dt: t(0), t: t(0), amp: t(1), ptr: t(new THREE.Vector4()), pv: t(new THREE.Vector2()) });
    this.md = mat(`varying vec2 u;uniform sampler2D v;uniform float px;void main(){gl_FragColor=vec4(.5*(texture2D(v,u+vec2(px,0.)).x-texture2D(v,u-vec2(px,0.)).x+texture2D(v,u+vec2(0.,px)).y-texture2D(v,u-vec2(0.,px)).y),0.,0.,1.);}`, { v: t(null), px: t(1 / V) });
    this.mp = mat(`varying vec2 u;uniform sampler2D p,d;uniform float px;void main(){gl_FragColor=vec4((texture2D(p,u+vec2(px,0.)).x+texture2D(p,u-vec2(px,0.)).x+texture2D(p,u+vec2(0.,px)).x+texture2D(p,u-vec2(0.,px)).x-texture2D(d,u).x)*.25,0.,0.,1.);}`, { p: t(null), d: t(this.d.texture), px: t(1 / V) });
    this.mg = mat(`varying vec2 u;uniform sampler2D v,p;uniform float px;void main(){vec2 w=texture2D(v,u).xy-.5*vec2(texture2D(p,u+vec2(px,0.)).x-texture2D(p,u-vec2(px,0.)).x,texture2D(p,u+vec2(0.,px)).x-texture2D(p,u-vec2(0.,px)).x);gl_FragColor=vec4(w,0.,1.);}`, { v: t(null), p: t(null), px: t(1 / V) });
    this.mh = mat(`varying vec2 u;uniform sampler2D v,h,m;uniform float dt,t,init,name;${noise}${ring}
    void main(){vec2 w=texture2D(v,u).xy;vec2 c=u-w*dt;vec4 H=texture2D(h,c);vec4 M=texture2D(m,u);float g=ring(u);float base=.010+.92*pow(1.-u.y,1.5);float b=base+(fbm(vec3(u*5.,t*.05))-.5)*.5;
    float lt=.135+.20*smoothstep(.66,.40,u.y)+.05*(fbm(vec3(u*4.,t*.08))-.5);float dark=.018;float tg=mix(b,mix(dark,lt,M.r),clamp(M.g*1.15,0.,1.));
    if(init>.5){gl_FragColor=vec4(mix(b,tg,name),b,0.,1.);return;}
    H.g+=(b-H.g)*dt*.14;H.r+=(tg-H.r)*dt*mix(.14,3.4*name,max(M.r,M.g));float ed=smoothstep(.86,1.,g);H.rg+=ed*dt*.5*(vnoise(vec2(atan(u.y-.5,u.x-.5)*16.,t*.7))-.45);gl_FragColor=vec4(clamp(H.rg,.004,1.6),0.,1.);}`, { v: t(null), h: t(null), m: t(mask), dt: t(0), t: t(0), init: t(1), name: t(1) });
    this.P.draw(this.mh, this.h[0]); this.P.draw(this.mh, this.h[1]); this.mh.uniforms.init.value = 0; this.ptr = this.mv.uniforms.ptr.value; this.pv = this.mv.uniforms.pv.value;
  }
  get tex() { return this.h[0].texture; }
  step(dt) {
    this.t += dt; const { P, v, p, h, mv, md, mp, mg, mh } = this; mv.uniforms.v.value = v[0].texture; mv.uniforms.h.value = h[0].texture; mv.uniforms.dt.value = mh.uniforms.dt.value = dt; mv.uniforms.t.value = mh.uniforms.t.value = this.t; P.draw(mv, v[1]); v.reverse();
    md.uniforms.v.value = v[0].texture; P.draw(md, this.d); for (let i = 0; i < 16; i++) { mp.uniforms.p.value = p[0].texture; P.draw(mp, p[1]); p.reverse(); } mg.uniforms.v.value = v[0].texture; mg.uniforms.p.value = p[0].texture; P.draw(mg, v[1]); v.reverse();
    mh.uniforms.v.value = v[0].texture; mh.uniforms.h.value = h[0].texture; P.draw(mh, h[1]); h.reverse(); this.ptr.z *= .8;
  }
}

/** The garden, out of focus, as a full panorama. tod: 0 late afternoon, 1 sunset, 2 blue hour. */
export const gardenFS = `varying vec2 u;uniform float tod;${noise}
vec3 ramp(vec3 a,vec3 b,vec3 c){return tod<1.?mix(a,b,tod):mix(b,c,tod-1.);}
const vec3 SUN=vec3(.36,.235,-.90);
vec3 cy(float az,float k,float y){return vec3(sin(az)*k,cos(az)*k,y)+20.;}
float top(float az){return .30+.26*fbm(cy(az,1.7,2.))+.10*fbm(cy(az,6.,7.))+.12*smoothstep(1.1,.3,abs(az-.95))-.75*smoothstep(1.7,2.6,abs(az));}
vec3 disc(vec2 p,float k,float seed,float thr,out float cov){vec2 q=p*k,i0=floor(q);vec3 s=vec3(0.);cov=0.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){vec2 i=i0+vec2(x,y);vec2 wi=vec2(mod(i.x,floor(6.28318*k)),i.y);vec2 r=hash22(wi+seed);float on=step(thr,hash12(wi*1.7+seed*3.));float R=.34+.5*r.x*r.y;float d=length(q-i-.15-.7*r);float a=smoothstep(R,R*.70,d)*(.8+.3*smoothstep(R*.4,R*.8,d))*on;s+=a*(.3+.9*hash12(wi+seed*9.));cov=max(cov,a);}return s;}
void main(){float az=(u.x-.5)*6.28318,el=(u.y-.5)*3.14159;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));vec3 S=normalize(SUN-vec3(0.,.13*tod,0.));float sd=max(dot(d,S),0.);
 vec3 zen=ramp(vec3(.30,.52,.86),vec3(.24,.26,.56),vec3(.035,.07,.22)),hor=ramp(vec3(.95,.80,.58),vec3(1.4,.62,.36),vec3(.18,.20,.40));
 vec3 sky=mix(hor,zen,pow(clamp(el/1.1,0.,1.),.6));sky+=ramp(vec3(1.,.8,.45),vec3(1.4,.5,.2),vec3(.10,.08,.16))*pow(sd,9.)*1.5;float cl=fbm(cy(az,1.6,el*5.));sky=mix(sky,hor*1.25+.1,smoothstep(.5,.78,cl)*.55*smoothstep(0.,.3,el));
 sky+=vec3(.12,.15,.19)*smoothstep(1.6,2.6,abs(az))*smoothstep(-.1,.5,el)*(1.-.4*tod)*1.2; // open sky behind the camera lights the film
 float sunV=1.-smoothstep(1.,1.8,tod);sky+=vec3(60.,42.,20.)*smoothstep(.9986,.9993,sd)*sunV;
 float md=dot(d,normalize(vec3(-.42,.42,-.8)));sky+=vec3(1.6,1.7,1.9)*smoothstep(.9990,.99935,md)*smoothstep(1.4,2.,tod);sky+=vec3(.2,.24,.36)*pow(max(md,0.),60.)*smoothstep(1.2,2.,tod);
 float T=top(az)+.02*fbm(cy(az,22.,el*22.));float tree=smoothstep(T+.05,T-.06,el);vec3 leaf=mix(vec3(.006,.022,.018),vec3(.030,.070,.032),fbm(cy(az,9.,el*11.)));leaf*=ramp(vec3(1.),vec3(.9,.6,.5),vec3(.14,.28,.6));leaf+=ramp(vec3(.5,.40,.10),vec3(.7,.28,.05),vec3(.02,.03,.07))*pow(sd,16.)*.8*fbm(cy(az,16.,el*16.));
 vec3 c=mix(sky,leaf,tree);float cv;vec2 p=vec2(az*max(.35,cos(el)),el);
 vec3 gold=ramp(vec3(1.5,1.25,.5),vec3(1.8,.7,.22),vec3(.25,.3,.55));float near=.05+pow(sd,14.)*1.7;
 vec3 b=disc(p,7.,1.,.6,cv);c+=b*leaf*1.1*tree;b=disc(p,19.,5.,.80,cv);c+=b*gold*near*.42*tree*smoothstep(.02,.2,el);b=disc(p+.3,31.,8.,.74,cv);c+=b*gold*near*.6*tree*smoothstep(.04,.2,el);
 // flower border
 float bd=smoothstep(.03,-.03,el+.0)*smoothstep(-.34,-.2,el)*(1.-smoothstep(1.7,2.4,abs(az)));vec3 fl=fbm(cy(az,3.,1.))>.5?vec3(1.,.22,.35):vec3(1.,.62,.12);fl=mix(fl,vec3(1.),step(.62,fbm(cy(az,5.,el*8.+9.))));fl*=ramp(vec3(1.),vec3(.95,.55,.45),vec3(.16,.2,.42));b=disc(p,13.,21.,.66,cv);c+=b*fl*bd*.17;b=disc(p+.5,21.,31.,.6,cv);c+=b*fl*bd*.07;
 // lawn
 float lw=smoothstep(-.12,-.3,el);vec3 gr=mix(vec3(.012,.040,.014),vec3(.055,.105,.028),fbm(cy(az,7.,el*16.)))*ramp(vec3(1.2),vec3(1.2,.7,.5),vec3(.12,.24,.5));gr+=gold*.15*pow(max(dot(normalize(vec3(d.x,0.,d.z)),normalize(vec3(S.x,0.,S.z))),0.),5.)*smoothstep(-.9,-.2,el);float back=smoothstep(1.7,2.6,abs(az));gr=mix(gr,hor*.62+vec3(.05,.08,.10),back*smoothstep(-1.1,-.15,el));c=mix(c,gr,lw);c=mix(c,hor*.8+.08,back*smoothstep(.16,0.,abs(el+.05)));b=(1.-back)*disc(p,17.,41.,.6,cv);c+=b*gr*.5*lw;
 // a lit kitchen window at blue hour
 float ho=smoothstep(1.15,1.8,tod);vec2 w=abs(vec2(az+.95,el-.10))-vec2(.085,.055);c+=vec3(2.6,1.35,.42)*ho*smoothstep(.02,-.012,max(w.x,w.y))*(.35+.65*step(.008,abs(abs(az+.95)-.0)));w=abs(vec2(az-1.9,el-.12))-vec2(.07,.05);c+=vec3(2.2,1.2,.4)*ho*smoothstep(.02,-.012,max(w.x,w.y));
 gl_FragColor=vec4(max(c,0.),1.);}`;

export const common = `uniform sampler2D lut,env,flm,bg;uniform vec2 res;uniform float T,gain;uniform vec3 sunD;
vec3 E(vec3 d,float l){return textureLod(env,vec2(atan(d.x,-d.z)/6.28318+.5,asin(clamp(d.y,-1.,1.))/3.14159+.5),l).rgb;}
vec3 I(float um,float nv){float ct=sqrt(1.-(1.-nv*nv)/1.77);float o=2.*1.33*um*1000.*ct;return texture2D(lut,vec2(clamp(o/3000.,.0005,.9995),.5)).rgb;}
float F(float nv){return .05+.95*pow(1.-nv,4.);}`;
