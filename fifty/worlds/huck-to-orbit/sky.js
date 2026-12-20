// Physical sky from the grass to 420 km: Rayleigh + Mie + ozone, a ray-marched cloud deck, and the planet itself.
import * as THREE from 'three';
import { hash, dither } from '/shared/glsl.js';
import { rng, clamp } from '/shared/kit.js';

export const RE = 6371, RA = 6471;
const BR = [5.802e-3, 13.558e-3, 33.1e-3], BMs = 3.996e-3, BMe = 4.44e-3, OZ = [0.65e-3, 1.881e-3, 0.085e-3];

/* ---------- CPU twin, used to light the meshes with the same air ---------- */
const exitDist = (h, mu) => { const b = (RE + h) * mu, c = (h + RE - RA) * (RE + h + RA); return -b + Math.sqrt(Math.max(0, b * b - c)); };
const hitsGround = (h, mu) => { const b = (RE + h) * mu, c = h * (2 * RE + h); return mu < 0 && b * b - c > 0 ? -b - Math.sqrt(b * b - c) : -1; };
const altAt = (h, mu, t) => { const r0 = RE + h, b = r0 * mu, r = Math.sqrt(r0 * r0 + 2 * b * t + t * t); return (2 * RE * h + h * h + 2 * b * t + t * t) / (r + RE); };
export function transmit(h, mu, out = [0, 0, 0], n = 20) {
  const mh = -Math.sqrt(Math.max(0, 1 - (RE / (RE + h)) ** 2)), soft = clamp((mu - mh + 0.0035) / 0.009);
  if (soft <= 0) { out[0] = out[1] = out[2] = 0; return out; }
  const m = Math.max(mu, mh + 1e-4), T = exitDist(h, m); let r = 0, mi = 0, o = 0;
  for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, t = (a * a + b * b) * .5 * T, dt = (b * b - a * a) * T, k = Math.max(0, altAt(h, m, t)); r += Math.exp(-k / 8) * dt; mi += Math.exp(-k / 1.2) * dt; o += Math.max(0, 1 - Math.abs(k - 25) / 15) * dt; }
  for (let i = 0; i < 3; i++) out[i] = soft * Math.exp(-BR[i] * r - BMe * mi - OZ[i] * o);
  return out;
}
const tmp = [0, 0, 0];
export function inscatter(h, dir, sun, out = [0, 0, 0], n = 10) {
  h = Math.max(h, .001); const mu = dir.y, g = hitsGround(h, mu); let T = g > 0 ? g : exitDist(h, mu), t0 = 0; out[0] = out[1] = out[2] = 0;
  if (h > 100) { const b = (RE + h) * mu, c = (h + RE - RA) * (RE + h + RA), d = b * b - c; if (b > 0 || d < 0) return out; t0 = -b - Math.sqrt(d); if (g < 0) T = -b + Math.sqrt(d); }
  const nu = dir.dot(sun), pr = .0597 * (1 + nu * nu), pm = .1194 * (1 - .64) * (1 + nu * nu) / ((2 + .64) * Math.pow(1.64 - 1.6 * nu, 1.5)); let r = 0, m = 0, o = 0;
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, q = (a * a + b * b) * .5, t = t0 + q * (T - t0), dt = (b * b - a * a) * (T - t0), k = Math.max(0, altAt(h, mu, t)), dr = Math.exp(-k / 8), dm = Math.exp(-k / 1.2), rr = RE + k;
    r += dr * dt * .5; m += dm * dt * .5; o += Math.max(0, 1 - Math.abs(k - 25) / 15) * dt * .5;
    const mus = ((RE + h) * sun.y + t * nu) / rr; transmit(k, mus, tmp, 8);
    for (let j = 0; j < 3; j++) out[j] += Math.exp(-BR[j] * r - BMe * m - OZ[j] * o) * (tmp[j] * (BR[j] * dr * (pr + .02) + BMs * dm * pm)) * dt;
    r += dr * dt * .5; m += dm * dt * .5; o += Math.max(0, 1 - Math.abs(k - 25) / 15) * dt * .5;
  }
  return out;
}

/* ---------- tiling 3D noise ---------- */
function noise3D(N = 64) {
  const R = rng(7), data = new Uint8Array(N ** 3 * 4);
  const cells = f => Float32Array.from({ length: f ** 3 * 3 }, () => R());
  const worley = (pts, f, x, y, z) => { const cx = Math.floor(x * f), cy = Math.floor(y * f), cz = Math.floor(z * f), fx = x * f, fy = y * f, fz = z * f; let best = 9; for (let k = -1; k < 2; k++) for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const a = (cx + i + f) % f, b = (cy + j + f) % f, c = (cz + k + f) % f, o = (a + f * (b + f * c)) * 3, dx = cx + i + pts[o] - fx, dy = cy + j + pts[o + 1] - fy, dz = cz + k + pts[o + 2] - fz, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; } return Math.max(0, 1 - Math.sqrt(best)); };
  const vals = f => Float32Array.from({ length: f ** 3 }, () => R()), s5 = t => t * t * t * (t * (t * 6 - 15) + 10);
  const vn = (v, f, x, y, z) => { x *= f; y *= f; z *= f; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = s5(x - X), w = s5(y - Y), q = s5(z - Z), g = (i, j, k) => v[((X + i) % f) + f * (((Y + j) % f) + f * ((Z + k) % f))], L = (a, b, t) => a + (b - a) * t; return L(L(L(g(0, 0, 0), g(1, 0, 0), u), L(g(0, 1, 0), g(1, 1, 0), u), w), L(L(g(0, 0, 1), g(1, 0, 1), u), L(g(0, 1, 1), g(1, 1, 1), u), w), q); };
  const w4 = cells(4), w8 = cells(8), w16 = cells(16), v4 = vals(4), v8 = vals(8), v16 = vals(16), v32 = vals(32); let o = 0;
  for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const a = x / N, b = y / N, c = z / N, A = worley(w4, 4, a, b, c), B = worley(w8, 8, a, b, c), C = worley(w16, 16, a, b, c), v = vn(v4, 4, a, b, c) * .53 + vn(v8, 8, a, b, c) * .27 + vn(v16, 16, a, b, c) * .13 + vn(v32, 32, a, b, c) * .07;
    data[o++] = 255 * clamp(A * .6 + B * .28 + C * .12); data[o++] = 255 * clamp((v - .2) / .6); data[o++] = 255 * clamp(B * .6 + C * .4); data[o++] = 255 * vn(v32, 32, a, b, c);
  }
  const t = new THREE.Data3DTexture(data, N, N, N); t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t;
}

const common = /* glsl */`
precision highp float; precision highp sampler3D;
const float RE=6371.,RA=6471.; const vec3 BR=vec3(5.802,13.558,33.1)*1e-3; const float BMs=3.996e-3,BMe=4.44e-3; const vec3 OZ=vec3(.65,1.881,.085)*1e-3;
float alt(float h,float b,float t){float r0=RE+h;float q=2.*RE*h+h*h+2.*b*t+t*t;return q/(sqrt(RE*RE+q)+RE);}
float muH(float h){return -sqrt(max(0.,h*(2.*RE+h)))/(RE+h);}
`;
const lutFrag = common + /* glsl */`
varying vec2 vUv;
void main(){float h=vUv.y*vUv.y*100.,mh=muH(h),mu=mh+vUv.x*vUv.x*(1.-mh);float b=(RE+h)*mu,c=(h-100.)*(RE+h+RA),T=-b+sqrt(max(0.,b*b-c));vec3 o=vec3(0);
 for(int i=0;i<48;i++){float a=float(i)/48.,e=float(i+1)/48.,t=(a*a+e*e)*.5*T,dt=(e*e-a*a)*T,k=max(0.,alt(h,b,t));o+=vec3(exp(-k/8.),exp(-k/1.2),max(0.,1.-abs(k-25.)/15.))*dt;}
 gl_FragColor=vec4(exp(-BR*o.x-BMe*o.y-OZ*o.z),1.);}`;

export const skyFrag = common + hash + /* glsl */`
varying vec2 vUv; uniform sampler2D uLUT,uWx; uniform sampler3D uN;
uniform mat4 uInv; uniform vec3 uSun; uniform float uJ,uH,uT,uCov,uCloud,uCity,uTravel; uniform vec2 uWind,uRes; uniform vec3 uCloudSun,uCloudAmb,uTown;
vec3 sunT(float h,float mu){float mh=muH(h);float s=smoothstep(-.0035,.0055,mu-mh);if(s<=0.)return vec3(0);float m=max(mu-mh,0.);return s*texture2D(uLUT,vec2(sqrt(m/(1.-mh)),sqrt(clamp(h,0.,100.)/100.))).rgb;}
const float CB=2.1,CT=4.5;
float cloud(vec3 p,float k,bool hi){ // p km, k altitude km
 float hf=(k-CB)/(CT-CB); if(hf<0.||hf>1.)return 0.;
 vec2 q=p.xz+uWind; float c=texture2D(uWx,q/96.).r;
 c=smoothstep(1.-uCov,1.-uCov+.42,c); if(c<=.01)return 0.;
 vec4 n=texture(uN,vec3(q,k*1.15)*.27); float tw=c*(.35+1.05*n.r*n.g*1.6);
 float top=mix(.16,1.,min(tw*tw*tw,1.)); float g=smoothstep(0.,.10,hf)*smoothstep(top,top*.35,hf);
 float d=c*g; if(d<=.02)return 0.; d-=(1.-n.r)*.50*(1.-d*.55);
 if(hi){float m=texture(uN,vec3(q.yx,k*1.2+uT*.004)*.93).b; d-=(1.-m)*.17;}
 return clamp(d*2.6,0.,1.);}
vec3 planet(vec3 n,vec3 v,out float gl){ // n = up at the ground point, rotated by travel
 float a=uTravel,ca=cos(a),sa=sin(a); vec3 q=vec3(n.x,ca*n.y-sa*n.z,sa*n.y+ca*n.z);
 float l=texture(uN,q*1.37+.13).g*.58+texture(uN,q*3.1+.4).g*.27+texture(uN,q*9.3).g*.11+texture(uN,q*31.).g*.06; float land=smoothstep(.50,.525,l);
 float dry=texture(uN,q*2.2+.7).g; float det=texture(uN,q*47.).g;
 vec3 g=mix(vec3(.030,.070,.026),vec3(.25,.17,.085),smoothstep(.42,.62,dry))*(.6+.8*det); vec3 sea=vec3(.004,.026,.075)+vec3(.0,.012,.014)*smoothstep(.43,.52,l);
 gl=1.-land; float nl=dot(n,uSun); vec3 s=sunT(.2,nl); vec3 alb=mix(sea,g,land);
 vec2 w=vec2(texture(uN,q*2.+vec3(.2)).g,texture(uN,q*2.+vec3(.6)).g)-.5; vec3 cq=q+vec3(w.x,w.y,-w.x)*.16;
 float cl=texture(uN,cq*2.3).g*.5+texture(uN,cq*6.1).g*.27+texture(uN,cq*17.).g*.15+texture(uN,cq*53.).g*.11; cl=smoothstep(.49,.66,cl);
 vec3 c=mix(alb,vec3(.82),cl*.92)*s*max(nl,0.)*6.4;
 vec3 hf=normalize(uSun-v); c+=s*gl*(1.-cl)*(pow(max(dot(n,hf),0.),220.)*26.+pow(max(dot(n,hf),0.),24.)*.5);
 c+=mix(alb,vec3(.6),cl)*vec3(.0035,.006,.013);
 float night=smoothstep(.02,-.12,nl); if(night>0.&&uCity>0.){ float pop=smoothstep(.50,.72,texture(uN,q*5.3+.21).g)*land; float web=texture(uN,q*41.).a,w2=texture(uN,q*97.+.3).a; float cty=pow(web,5.)*2.6+pow(w2,7.)*4.; float road=smoothstep(.04,.0,abs(texture(uN,q*23.).g-.5))*.55; c+=night*uCity*(1.-cl*.82)*(pop*(cty+road*.6)+land*pow(w2,14.)*3.)*vec3(1.,.56,.20)*1.25; }
 return c;}
void main(){
 vec4 f=uInv*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(f.xyz/f.w); float h=max(uH,.0008); float b=(RE+h)*d.y; float nu=dot(d,uSun); float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))+uJ);
 float cg=h*(2.*RE+h),dg=b*b-cg; float tg=(b<0.&&dg>0.)?cg/(-b+sqrt(dg)):-1.; // stable root
 float ca=(h-100.)*(RE+h+RA),da=b*b-ca; float t0=0.,t1=0.; if(da>0.){t1=-b+sqrt(da);if(h>100.)t0=max(0.,-b-sqrt(da));} if(t1<0.)t1=t0=0.; if(tg>0.)t1=tg;
 vec3 gnd=vec3(0); if(tg>0.){ vec3 n=normalize(vec3(d.x*tg,RE+h+d.y*tg,d.z*tg)); float gl; vec3 far=planet(n,d,gl);
   vec2 q=d.xz*tg; float nearA=smoothstep(7.,3.,h); vec3 nr=vec3(.004,.006,.007)*(.5+texture(uN,vec3(q*.6,.2)).g);
   if(nearA>0.){ float dn=texture(uN,vec3(q*.09+.1,.4)).g; float fade=smoothstep(60.,4.,tg); vec2 ce=floor(q*9.),fr=fract(q*9.)-.5; vec2 rj=(hash22(ce)-.5)*.6; float on=step(.86-dn*.55,hash12(ce+3.)); float px=max(.10,tg*.018); float lam=on*exp(-dot(fr-rj,fr-rj)/(px*px)*2.)*(.02/(px*px)+.2); nr+=lam*fade*mix(vec3(1.,.55,.2),vec3(1.,.8,.55),hash12(ce+9.))*1.4*uCity; nr+=vec3(1.,.5,.2)*smoothstep(.45,.8,dn)*.02*uCity; nr+=uTown*.012; { vec2 fq=mat2(.94,.34,-.34,.94)*q; vec2 fc=floor(fq*vec2(1.1,1.9)); float fh=hash12(fc),fe=min(min(fract(fq.x*1.1),1.-fract(fq.x*1.1))/1.1,min(fract(fq.y*1.9),1.-fract(fq.y*1.9))/1.9); vec3 fcol=fh<.3?vec3(.16,.13,.05):fh<.62?vec3(.05,.09,.03):fh<.8?vec3(.09,.06,.035):vec3(.03,.055,.022); fcol*=.75+.5*texture(uN,vec3(fq*2.,.6)).g; fcol=mix(vec3(.02,.035,.016),fcol,smoothstep(.0,.03+tg*.002,fe)); nr+=fcol*(sunT(.1,uSun.y)*max(uSun.y,0.)*7.+uCloudAmb*.9); }
   } gnd=mix(far,nr,nearA); }
 // cloud deck
 float tc=1e9,ac=0.; vec3 cc=vec3(0);
 if(uCloud>0.&&h<60.){ float rb=(RE+h)*(RE+h); float ta=-1.,te=-1.;
   float cB=(h-CB)*(RE+h+RE+CB),cT=(h-CT)*(RE+h+RE+CT),dB=b*b-cB,dT=b*b-cT;
   if(h<CB){ if(d.y>-.03&&(tg<0.||false)){ta=-b+sqrt(max(dB,0.));te=-b+sqrt(max(dT,0.));} }
   else if(h>CT){ if(b<0.&&dT>0.){ta=cT/(-b+sqrt(dT)); te=dB>0.?cB/(-b+sqrt(dB)):-b+sqrt(dT);} }
   else {ta=0.; te=(b<0.&&dB>0.)?cB/(-b+sqrt(dB)):-b+sqrt(max(dT,0.));}
   if(te>ta&&ta>=0.&&ta<170.){ te=min(te,ta+46.); float T=1.,wsum=0.,tw=0.; const int N=40; vec3 sd=uSun; sd.y=max(sd.y,.055); sd=normalize(sd); float ph=.62*(1.-.36)/pow(1.36-1.2*nu,1.5)+.38*(1.-.04)/pow(1.04+.4*nu,1.5); ph=ph*.42+.22;
     for(int i=0;i<N;i++){ float a0=(float(i)+jit)/float(N),a1=1./float(N); float s=a0*mix(a0,1.,.16); float t=ta+(te-ta)*s; float dt=(te-ta)*a1*(mix(2.*a0,1.,.16)+.0); vec3 p=d*t; float k=alt(h,b,t); float lod=step(t,16.);
       float e=cloud(p,k,lod>.5); if(e>.004){ float tau=0.,sl=.09; vec3 lp=p; float lk=k; for(int j=0;j<3;j++){lp+=sd*sl;lk+=sd.y*sl+.0;tau+=cloud(lp,lk,false)*sl;sl*=2.6;} float L=exp(-tau*7.)+.28*exp(-tau*1.6); float pow_=1.-exp(-e*5.); float hf=clamp((k-CB)/(CT-CB),0.,1.);
         vec3 S=uCloudSun*L*ph*mix(.55,1.,pow_)+uCloudAmb*(.32+.95*hf)+uTown*(1.-hf)*.11; float dT_=exp(-e*dt*13.); cc+=T*(1.-dT_)*S; wsum+=T*(1.-dT_); tw+=T*(1.-dT_)*t; T*=dT_; if(T<.01)break; } }
     ac=1.-T; if(wsum>0.){tc=tw/wsum;cc/=wsum;} float hz=smoothstep(170.,60.,ta); ac*=hz; }
 }
 vec3 L=vec3(0); vec3 od=vec3(0); vec3 Tc=vec3(1); bool got=false; const int N=26; float pr=.0597*(1.+nu*nu),pm=.1194*.36*(1.+nu*nu)/(2.64*pow(1.64-1.6*nu,1.5));
 if(t1>t0)for(int i=0;i<N;i++){ float a=(float(i))/float(N),e=float(i+1)/float(N); float q0=a*a,q1=e*e; if(h>30.){q0=mix(q0,a,smoothstep(30.,100.,h));q1=mix(q1,e,smoothstep(30.,100.,h));} float t=t0+(t1-t0)*mix(q0,q1,.5),dt=(q1-q0)*(t1-t0); float k=max(0.,alt(h,b,t)); vec3 den=vec3(exp(-k/8.),exp(-k/1.2),max(0.,1.-abs(k-25.)/15.));
   vec3 hd=den*dt*.5; od+=hd; vec3 Tr=exp(-BR*od.x-BMe*od.y-OZ*od.z); if(!got&&t>tc){got=true;Tc=Tr;} float vis=got?1.-ac:1.; float mus=((RE+h)*uSun.y+t*nu)/(RE+k); vec3 sT=sunT(k,mus);
   L+=vis*Tr*dt*(sT*(BR*den.x*pr+BMs*den.y*pm)+BR*den.x*.016*sunT(k+14.,mus+.05)); od+=hd; }
 vec3 Tr=exp(-BR*od.x-BMe*od.y-OZ*od.z); if(!got&&tc<1e8)Tc=Tr; L*=20.;
 float open=1.; if(tg>0.){L+=gnd*Tr*(1.-ac);open=0.;} L+=cc*Tc*ac; float la=open*(1.-ac)*dot(Tr,vec3(.3,.4,.3));
 if(!(dot(L,L)<1e9))L=vec3(0.); gl_FragColor=vec4(clamp(L,0.,60.),clamp(la,0.,1.));}`;

const compFrag = /* glsl */`precision highp float; varying vec2 vUv; uniform sampler2D uSky; uniform mat4 uInv; uniform vec3 uSun,uSunCol; uniform float uStars,uT,uTravel,uDisk; uniform vec2 uPx;
${hash}
vec4 sk(vec2 u){vec2 s=1./uPx;u=u*uPx-.5;vec2 i=floor(u),f=fract(u);f=f*f*(3.-2.*f)*.5+f*.5;return texture2D(uSky,(i+f+.5)*s);}
void main(){ vec4 c=sk(vUv); vec4 f=uInv*vec4(vUv*2.-1.,1.,1.); vec3 d=normalize(f.xyz/f.w); vec3 o=c.rgb;
 if(uStars>0.&&c.a>.02){ float ca=cos(uTravel),sa=sin(uTravel); vec3 q=vec3(d.x,ca*d.y-sa*d.z,sa*d.y+ca*d.z); float band=exp(-pow(dot(q,normalize(vec3(.5,.62,-.6)))*3.2,2.)); for(int l=0;l<3;l++){ float S=l==0?75.:l==1?160.:310.; vec3 p=q*S,ip=floor(p); vec3 r=hash33(ip+float(l)*17.); vec3 sp=normalize(ip+.2+.6*r); float dd=length(q-sp)*S; float br=hash13(ip+3.3); float th=l==0?.965:l==1?.95-.05*band:.955-.16*band; if(br>th){ float m=pow((br-th)/(1.-th),l==0?2.:4.); float tw=.8+.2*sin(uT*(2.+r.x*5.)+r.y*40.); vec3 cl=mix(vec3(1.,.78,.6),vec3(.68,.82,1.),r.z); float w=l==0?.055:l==1?.085:.14; o+=cl*exp(-dd*dd/(w*w))*(.12+m*(l==0?4.2:1.6))*uStars*c.a*tw; } } o+=vec3(.010,.011,.016)*band*(.6+.8*vnoise(q*9.)*vnoise(q*23.))*uStars*c.a*2.; }
 float m=dot(d,uSun); float ang=acos(clamp(m,-1.,1.)); o+=uSunCol*uDisk*smoothstep(.0105,.0085,ang)*c.a*60.;
 gl_FragColor=vec4(o,1.);}`.replace('void main', /* glsl */`float vnoise(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z);}
void main`);

const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), sc = new THREE.Scene(); sc.add(fsq); fsq.frustumCulled = false;
const vert = `varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,1.,1.);}`;
export const pass = (r, m, t) => { fsq.material = m; r.setRenderTarget(t); r.render(sc, cam); r.setRenderTarget(null); };

export function makeSky(renderer) {
  const HF = { type: THREE.HalfFloatType, depthBuffer: false };
  const lut = new THREE.WebGLRenderTarget(256, 128, HF); pass(renderer, new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: lutFrag, depthTest: false }), lut);
  const wx = new THREE.WebGLRenderTarget(512, 512, { ...HF, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), n3 = noise3D();
  pass(renderer, new THREE.ShaderMaterial({ vertexShader: vert, uniforms: { uN: { value: n3 } }, fragmentShader: 'precision highp sampler3D;varying vec2 vUv;uniform sampler3D uN;void main(){gl_FragColor=vec4(texture(uN,vec3(vUv*2.,.17)).g*.62+texture(uN,vec3(vUv.yx*5.+.3,.71)).r*.55);}', depthTest: false }), wx);
  const rt = new THREE.WebGLRenderTarget(8, 8, HF);
  const ta = new THREE.WebGLRenderTarget(8, 8, HF), tb = new THREE.WebGLRenderTarget(8, 8, HF); let flip = 0, fr = 0, fresh = true; const VP = new THREE.Matrix4(), PV = new THREE.Matrix4();
  const u = { uJ: { value: 0 }, uLUT: { value: lut.texture }, uWx: { value: wx.texture }, uN: { value: n3 }, uInv: { value: new THREE.Matrix4() }, uSun: { value: new THREE.Vector3(0, 0, -1) }, uH: { value: 0 }, uT: { value: 0 }, uCov: { value: .5 }, uCloud: { value: 1 }, uCity: { value: 1 }, uTravel: { value: 0 }, uWind: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() }, uCloudSun: { value: new THREE.Vector3() }, uCloudAmb: { value: new THREE.Vector3() }, uTown: { value: new THREE.Vector3() }, uSky: { value: rt.texture }, uSunCol: { value: new THREE.Vector3() }, uStars: { value: 0 }, uDisk: { value: 1 }, uPx: { value: new THREE.Vector2() } };
  const mSky = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: skyFrag, uniforms: u, depthTest: false, depthWrite: false });
  const tu = { uCur: { value: rt.texture }, uOld: { value: null }, uInv: u.uInv, uPrev: { value: PV }, uK: { value: 1 }, uPx: u.uPx };
  const mT = new THREE.ShaderMaterial({ vertexShader: vert, uniforms: tu, depthTest: false, depthWrite: false, fragmentShader: `varying vec2 vUv;uniform sampler2D uCur,uOld;uniform mat4 uInv,uPrev;uniform float uK;uniform vec2 uPx;void main(){vec4 c=texture2D(uCur,vUv);vec4 f=uInv*vec4(vUv*2.-1.,1.,1.);vec4 o=uPrev*vec4(normalize(f.xyz/f.w),0.);vec2 p=o.xy/o.w*.5+.5;vec4 lo=c,hi=c,av=c;for(int i=0;i<4;i++){vec2 e=vec2(i<2?float(i*2-1):0.,i<2?0.:float(i*2-5))/uPx;vec4 s=texture2D(uCur,vUv+e*1.5);lo=min(lo,s);hi=max(hi,s);av+=s;}av/=5.;float k=uK;if(p.x<0.||p.y<0.||p.x>1.||p.y>1.||o.w<0.)k=1.;vec4 h=texture2D(uOld,p);vec4 w=(hi-lo)*.75+.002;h=clamp(h,lo-w,hi+w);gl_FragColor=mix(h,mix(c,av,.5),k);}` });
  const comp = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: compFrag, uniforms: u, depthTest: false, depthWrite: false })); comp.frustumCulled = false; comp.renderOrder = -100;
  return { u, comp, size(w, h) { const k = Math.min(1, 430 / h, 720 / w); const a = Math.round(w * k), b = Math.round(h * k); rt.setSize(a, b); ta.setSize(a, b); tb.setSize(a, b); fresh = true; u.uPx.value.set(a, b); }, render(cam, rot, speed) { u.uJ.value = (fr = (fr + 1) % 32) * .618034; pass(renderer, mSky, rt); const A = flip ? ta : tb, B = flip ? tb : ta; flip ^= 1; tu.uOld.value = A.texture; tu.uK.value = fresh ? 1 : Math.min(1, .09 + speed); pass(renderer, mT, B); u.uSky.value = B.texture; fresh = false; VP.copy(rot).invert().premultiply(cam.projectionMatrix); PV.copy(VP); } };
}
export { dither };
