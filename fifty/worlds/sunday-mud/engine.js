// Renderer, light, mud. Everything on screen is computed here from noise, type and a few canvases.
import * as THREE from 'three';
import { noise, dither } from '/shared/glsl.js';
import { dpr, coarse } from '/shared/kit.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const canvas = document.getElementById('gl');
export const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
R.autoClear = true; R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setClearColor(0x000000, 1);
const HF = THREE.HalfFloatType, RGBA = THREE.RGBAFormat;
export const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(42, 1, .05, 400), mcam = new THREE.PerspectiveCamera(), lcam = new THREE.OrthographicCamera(-5, 5, 5, -5, 1, 60);
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HF, format: RGBA, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });

// ---------- shared uniforms ----------
export const G = {
  uT: { value: 0 }, uLP: { value: [0, 1, 2, 3, 4].map(() => V(0, 9, -40)) }, uLC: { value: [0, 1, 2, 3, 4].map(() => V()) }, uSunDir: { value: V(-.36, .25, -.83).normalize() }, uSun: { value: 0 }, uAmb: { value: 1 }, uFog: { value: .012 },
  uPass: { value: 0 }, uShadow: { value: null }, uShM: { value: new THREE.Matrix4() }, uMirror: { value: null }, uMirM: { value: new THREE.Matrix4() }, uCloud: { value: null }, uDet: { value: null }, uRain: { value: 1 }, uDry: { value: 0 }, uSplatY: { value: 0 },
};
export const lib = noise + /* glsl */`
uniform float uT,uSun,uAmb,uFog,uRain;uniform vec3 uLP[5],uLC[5],uSunDir;uniform int uPass;uniform sampler2D uShadow,uCloud,uDet;uniform mat4 uShM;
vec3 sky(vec3 d){float y=max(d.y,0.);vec2 q=d.xz/(y+.16);float c=texture2D(uCloud,q*.07+uT*.0016).r,c2=texture2D(uCloud,q*.17-uT*.0022).r;float m=c*.72+c2*.28;
 vec3 st=mix(vec3(.098,.083,.066),vec3(.018,.021,.027),smoothstep(0.,.5,y))*(.45+1.15*m);
 float s=max(dot(d,uSunDir),0.);vec3 blue=mix(vec3(.62,.6,.52),vec3(.1,.22,.42),smoothstep(.0,.6,y));float cov=smoothstep(.40,.60,m);
 vec3 cl=mix(vec3(1.5,1.2,.82)*(.6+.9*pow(s,6.)),vec3(.17,.17,.2),smoothstep(.5,.8,m)*(1.-.5*pow(s,4.)));
 vec3 su=mix(blue+vec3(1.,.62,.25)*pow(s,10.)*1.1+vec3(14.,10.,5.)*smoothstep(.9990,.9997,s)*(1.-cov),cl,cov)+vec3(1.,.7,.35)*pow(s,40.)*1.4;
 su=mix(vec3(.85,.66,.42)*(.65+.8*pow(s,3.)),su,smoothstep(0.,.14,y));
 return mix(st,su,uSun);}
vec3 halo(vec3 P,vec3 d,float k){vec3 a=vec3(0);for(int i=0;i<5;i++){float c=max(dot(d,normalize(uLP[i]-P)),0.);a+=uLC[i]*(pow(c,k*60.)*7.*k+pow(c,24.)*.05);}return a;}
float ggx(vec3 N,vec3 V,vec3 L,float r){vec3 H=normalize(V+L);float a=r*r,nh=max(dot(N,H),0.),d=nh*nh*(a*a-1.)+1.,nl=max(dot(N,L),0.),nv=max(dot(N,V),.05),k=a*.5;return a*a/(3.1416*d*d)*nl/(4.*(nl*(1.-k)+k)*(nv*(1.-k)+k));}
float shadow(vec3 P,float b){vec4 q=uShM*vec4(P,1.);vec3 s=q.xyz*.5+.5;if(s.x<.01||s.x>.99||s.y<.01||s.y>.99||s.z>1.)return 1.;float o=0.,h=hash12(gl_FragCoord.xy)*6.283;for(int i=0;i<8;i++){float a=h+float(i)*2.4,r=sqrt((float(i)+.5)/8.)*.0032;o+=step(s.z-b,texture2D(uShadow,s.xy+vec2(cos(a),sin(a))*r).r);}return o/8.;}
vec3 fogc(vec3 c,vec3 P){vec3 v=P-cameraPosition;float l=length(v);vec3 d=v/l;float t=exp(-l*uFog);vec3 f=mix(vec3(.052,.047,.041),vec3(.75,.58,.38)*(.5+.9*pow(max(dot(d,uSunDir),0.),4.)),uSun);return mix(f,c,t);}
vec3 lit(vec3 P,vec3 N,vec3 V,vec3 alb,float rough,float f0,float sh,float trans){
 vec3 up=mix(vec3(.05,.055,.066),vec3(.34,.4,.5),uSun),dn=mix(vec3(.02,.016,.012),vec3(.16,.11,.06),uSun);vec3 o=alb*mix(dn,up,N.y*.5+.5)*uAmb;float nv=max(dot(N,V),0.);
 for(int i=0;i<5;i++){vec3 L=uLP[i]-P;float d2=dot(L,L);L/=sqrt(d2);float s=i==0?sh:1.;vec3 E=uLC[i]*900./(d2+60.)*s;float nl=dot(N,L);o+=alb*E*(max(nl,0.)+trans*max(.4-nl,0.)*.35)*.318*3.+E*ggx(N,V,L,rough)*(f0+(1.-f0)*pow(1.-max(dot(V,normalize(V+L)),0.),5.))*1.15;}
 vec3 S=vec3(4.2,3.2,2.0)*uSun*sh;o+=alb*S*max(dot(N,uSunDir),0.)*.318+S*ggx(N,V,uSunDir,rough)*(f0+(1.-f0)*pow(1.-nv,5.));
 vec3 Rr=reflect(-V,N);Rr.y=abs(Rr.y)+.02;float F=f0+(1.-f0)*pow(1.-nv,5.);o+=sky(normalize(Rr))*F*(1.-rough*.75)*1.6;return o;}
`;
/** One material factory: `frag` fills alb, rough, f0, emi, N and may discard. */
export function mk(o) {
  const m = new THREE.ShaderMaterial({ uniforms: { ...G, ...(o.u || {}) }, side: o.side ?? THREE.FrontSide, transparent: !!o.alpha, depthWrite: o.alpha ? false : true, defines: o.def || {},
    vertexShader: /* glsl */`#include <common>
#ifdef USE_SKINNING
uniform highp sampler2D boneTexture;uniform mat4 bindMatrix,bindMatrixInverse;
mat4 bone(float i){int s=textureSize(boneTexture,0).x,j=int(i)*4,x=j%s,y=j/s;return mat4(texelFetch(boneTexture,ivec2(x,y),0),texelFetch(boneTexture,ivec2(x+1,y),0),texelFetch(boneTexture,ivec2(x+2,y),0),texelFetch(boneTexture,ivec2(x+3,y),0));}
#endif
${o.rest ? 'attribute vec3 rest;' : ''}${o.attr || ''}varying vec3 vP,vN,vO;varying vec2 vU;varying vec4 vI;uniform float uT;
${o.vpar || ''}
void main(){vec3 p=position,n=normal;vU=uv;vI=vec4(0);vO=${o.rest ? 'rest' : 'position'};
${o.vert || ''}
#ifdef USE_SKINNING
mat4 s=bindMatrixInverse*(bone(skinIndex.x)*skinWeight.x+bone(skinIndex.y)*skinWeight.y+bone(skinIndex.z)*skinWeight.z+bone(skinIndex.w)*skinWeight.w)*bindMatrix;p=(s*vec4(p,1.)).xyz;n=mat3(s)*n;
#endif
mat4 M=modelMatrix;
#ifdef USE_INSTANCING
M=M*instanceMatrix;
#endif
vec4 w=M*vec4(p,1.);vP=w.xyz;vN=normalize(mat3(M)*n);gl_Position=projectionMatrix*viewMatrix*w;${o.vend || ''}}`,
    fragmentShader: lib + /* glsl */`varying vec3 vP,vN,vO;varying vec2 vU;varying vec4 vI;${o.fpar || ''}
void main(){if(uPass==2&&vP.y<-.02)discard;vec3 N=normalize(vN);${o.side === THREE.DoubleSide ? 'if(!gl_FrontFacing)N=-N;' : ''}vec3 V=normalize(cameraPosition-vP);vec3 alb=vec3(.5),emi=vec3(0);float rough=.5,f0=.04,trans=0.,al=1.;
${o.cut || ''}
if(uPass==1){gl_FragColor=vec4(1);return;}
{${o.frag || ""}}
vec3 c=lit(vP,N,V,alb,rough,f0,${o.noShadow ? '1.' : 'shadow(vP+N*.02,.0012)'},trans)+emi;c=fogc(c,vP);gl_FragColor=vec4(c,al);}` });
  return m;
}

// ---------- fullscreen helper ----------
const fsS = new THREE.Scene(), fsC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsM = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))); fsM.frustumCulled = false; fsS.add(fsM);
export const fs = (frag, u = {}, o = {}) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vU;' + frag, ...o });
export function pass(m, target) { fsM.material = m; R.setRenderTarget(target); R.render(fsS, fsC); }

// ---------- textures grown once ----------
const rep = { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter };
const pn = noise + `float pv(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
#define H(a) hash12(mod(i+a,n)+n*.37)
return mix(mix(H(vec2(0)),H(vec2(1,0)),f.x),mix(H(vec2(0,1)),H(vec2(1,1)),f.x),f.y);}
float pf(vec2 u,float n){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*pv(u*n,n);n*=2.;a*=.52;}return s;}
vec2 wor(vec2 u,float n){vec2 p=u*n,i=floor(p),f=fract(p);float a=9.,b=9.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),o=hash22(mod(i+g,n)+n*.71);float d=length(g+o-f);if(d<a){b=a;a=d;}else b=min(b,d);}return vec2(a,b);}`;
export const cloud = rt(1024, 1024, rep), base = rt(coarse ? 1024 : 2048, coarse ? 1024 : 2048, { ...rep, anisotropy: 8 }), det = rt(1024, 1024, { ...rep, anisotropy: 8 }), splat = rt(512, 512, { wrapS: THREE.ClampToEdgeWrapping });
export const ctx2d = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c.getContext('2d'); };
/** boot print, toe towards +x, length 1. style changes the stud layout */
export function print(g, x, y, L, ang, style = 0, mirror = 1, outline = .35, studs = 1, ch = v => `rgb(${v * 255 | 0},0,0)`) {
  g.save(); g.translate(x, y); g.rotate(ang); g.scale(L, L * mirror); const W = .18;
  if (outline) { g.fillStyle = ch(outline); g.beginPath(); g.moveTo(-.48, 0); g.bezierCurveTo(-.49, -W * .7, -.36, -W * .72, -.2, -W * .58); g.bezierCurveTo(-.05, -W * .46, .08, -W * .86, .24, -W * .98); g.bezierCurveTo(.42, -W * 1.02, .5, -W * .4, .495, W * .1); g.bezierCurveTo(.48, W * .72, .3, W * .95, .14, W * .82); g.bezierCurveTo(-.02, W * .66, -.1, W * .58, -.24, W * .68); g.bezierCurveTo(-.4, W * .76, -.48, W * .5, -.48, 0); g.fill(); }
  if (studs) { g.fillStyle = ch(studs); const P = [[-.41, -.085], [-.41, .085], [-.29, -.085], [-.29, .085], [.06, -.135], [.06, .115], [.2, -.15], [.2, .125], [.34, -.145], [.33, .12], [.44, -.01]];
    for (const [a, b] of P) { g.save(); g.translate(a, b); if (style === 1) { g.rotate(b > 0 ? .5 : -.5); g.beginPath(); g.ellipse(0, 0, .034, .013, 0, 0, 7); g.fill(); } else if (style === 2) { g.beginPath(); g.moveTo(.026, 0); g.lineTo(-.016, .024); g.lineTo(-.016, -.024); g.fill(); } else { g.beginPath(); g.arc(0, 0, .02, 0, 7); g.fill(); } g.restore(); } }
  g.restore();
}
export const tex = (c, o = {}) => { const t = new THREE.CanvasTexture(c); t.anisotropy = 12; t.colorSpace = THREE.NoColorSpace; Object.assign(t, o); return t; };
export function grow(rand) {
  const n = 1024, g = ctx2d(n, n); g.fillStyle = '#000'; g.fillRect(0, 0, n, n); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) { const x = rand() * n, y = rand() * n, a = rand() * 6.3, s = rand() * 3 | 0, m = rand() < .5 ? 1 : -1, d = .35 + rand() * .65; for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) if (Math.abs(x + ox - n / 2) < n * .58 && Math.abs(y + oy - n / 2) < n * .58) print(g, x + ox, y + oy, 52, a, s, m, .22 * d, d); }
  g.lineCap = 'round'; for (let i = 0; i < 12; i++) { const x = rand() * n, y = rand() * n, a = rand() * 6.3, l = 60 + rand() * 130; for (let k = -3; k <= 3; k++) for (const ox of [-n, 0, n]) for (const oy of [-n, 0, n]) { g.strokeStyle = `rgba(150,0,0,${.25 + rand() * .4})`; g.lineWidth = 2 + rand() * 4; const px = x + ox - Math.sin(a) * k * 5, py = y + oy + Math.cos(a) * k * 5; g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a) * l * .5 + 6, py + Math.sin(a) * l * .5, px + Math.cos(a + .1) * l, py + Math.sin(a + .1) * l); g.stroke(); } }
  const pt = tex(g.canvas, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping }), px = 1 / n;
  pass(fs(`${pn}void main(){vec2 u=vU;float a=pf(u,5.);a=smoothstep(.16,.84,a);gl_FragColor=vec4(a,pf(u+.3,9.),0.,1.);}`), cloud);
  // base tile, 6 m: r metres of height, g mud tone, b grit
  pass(fs(`${pn}uniform sampler2D p;void main(){vec2 u=vU;float h=(pf(u,4.)-.5)*.085;h+=(pf(u+.37,17.)-.5)*.034;float t=0.,w=0.;for(int y=-2;y<3;y++)for(int x=-2;x<3;x++){float k=exp(-float(x*x+y*y)*.35);t+=k*texture2D(p,u+vec2(x,y)*${px}).r;w+=k;}t/=w;float tw=textureLod(p,u,3.2).r;
   h+=-.026*smoothstep(0.,.9,t)+.011*smoothstep(.02,.3,tw)*(1.-smoothstep(0.,.3,t));gl_FragColor=vec4(h,pf(u+.11,6.),pf(u+.61,40.),1.);}`, { p: { value: pt } }), base);
  // detail tile, .8 m: r height, gb gradient
  const dh = `float D(vec2 u){vec2 w=vec2(pf(u+.2,6.),pf(u+.7,6.))*.06;vec2 a=wor(u+w,11.),b=wor(u+w*.6,29.);float c=smoothstep(.0,.55,a.y-a.x)*.5+smoothstep(0.,.5,b.y-b.x)*.22;vec2 e=wor(u+.31,17.);float peb=smoothstep(.22,.0,e.x)*step(.8,hash12(floor((u+.31)*17.)));return c*.8+pf(u,22.)*.6+peb*.35+pf(u+.5,90.)*.16;}`;
  pass(fs(`${pn}${dh}void main(){vec2 u=vU,e=vec2(1./1024.,0.);float h=D(u);gl_FragColor=vec4(h,(D(u+e)-D(u-e))*512.,(D(u+e.yx)-D(u-e.yx))*512.,1.);}`), det);
  // how a fistful of mud hits a lens: value = moment of impact
  pass(fs(`${noise}void main(){vec2 u=(vU-.5)*vec2(1.6,1.);float t=1.;for(int i=0;i<34;i++){float f=float(i);vec2 c=(hash22(vec2(f,3.1))-.5)*vec2(1.9,1.25);float r=mix(.03,.36,pow(hash11(f+7.),1.6));vec2 d=u-c;float a=atan(d.y,d.x);float e=r*(.72+.5*vnoise(vec2(a*2.6,f*3.))+.5*pow(vnoise(vec2(a*7.,f*5.)),5.));float k=length(d)/e;t=min(t,max(hash11(f+2.)*.72,0.)+.28*smoothstep(.1,1.,k)+step(1.,k));}gl_FragColor=vec4(t,fbm(u*9.),fbm(u*31.),1.);}`), splat);
  pt.dispose(); G.uCloud.value = cloud.texture; G.uDet.value = det.texture;
}
const tmpA = {}, blurM = fs(`uniform sampler2D t;uniform vec2 d;void main(){vec4 s=vec4(0);float w=0.;for(int i=-12;i<13;i++){float f=float(i)/12.,k=exp(-f*f*3.);s+=k*texture2D(t,vU+d*f);w+=k;}gl_FragColor=s/w;}`, { t: { value: null }, d: { value: new THREE.Vector2() } });
const bakeM = fs(`${noise}uniform sampler2D a,b;uniform vec3 dep;uniform vec2 sz;void main(){vec4 s=texture2D(a,vU),w=texture2D(b,vU);vec2 q=(vU-.5)*sz;float n=.75+.5*vnoise(q*5.)+.35*(vnoise(q*23.)-.5);
 float r=smoothstep(.12,.88,s.r);float fx=-dep.x*r+dep.x*.62*n*smoothstep(.03,.5,w.r)*(1.-smoothstep(.02,.6,s.r));fx-=.012*s.g;
 float bl=s.b;float rv=-dep.y*bl+dep.y*.5*n*smoothstep(.03,.45,w.b)*(1.-smoothstep(.02,.35,s.b));gl_FragColor=vec4(fx,rv,max(r,0.),s.b);}`, { a: { value: null }, b: { value: null }, dep: { value: V() }, sz: { value: new THREE.Vector2() } });
/** turn a canvas (red: gouged now, green: light dents, blue: gouged when revealed) into a heightfield patch */
export function bake(c, size, depth = .05, depth2 = .05, edge = .012, wide = .07) {
  const w = c.width, h = c.height, t = tex(c), A = rt(w, h), B = rt(w, h), C = rt(w >> 1, h >> 1), D = rt(w >> 1, h >> 1), o = rt(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 8 });
  const bl = (src, dst, x, y) => { blurM.uniforms.t.value = src; blurM.uniforms.d.value.set(x, y); pass(blurM, dst); };
  bl(t, A, edge / size[0], 0); bl(A.texture, B, 0, edge / size[1]); bl(t, C, wide / size[0], 0); bl(C.texture, D, 0, wide / size[1]);
  Object.assign(bakeM.uniforms, { a: { value: B.texture }, b: { value: D.texture } }); bakeM.uniforms.dep.value.set(depth, depth2, 0); bakeM.uniforms.sz.value.set(...size); pass(bakeM, o); for (const x of [t, A, B, C, D]) x.dispose(); return o.texture;
}
const blank = new THREE.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;

// ---------- the ground ----------
const digs = [rt(1024, 1024), rt(1024, 1024)];
export const M = { uBase: { value: base.texture }, uH: { value: blank }, uPatch: { value: new THREE.Vector4(0, 0, 8, 8) }, uDig: { value: digs[0].texture }, uWater: { value: -.02 }, uRevA: { value: new THREE.Vector4(1, 1, 1, 1) }, uRevX: { value: new THREE.Vector4(1e3, 1e3, 1e3, 0) }, uFocus: { value: V() }, uAmp: { value: 1 }, uGrass: { value: 1 }, uPad: { value: 0 }, uSee: { value: V(1, 1, 1) },
  uD0: { value: blank }, uD1: { value: blank }, uD2: { value: blank }, uR0: { value: new THREE.Vector4() }, uR1: { value: new THREE.Vector4() }, uR2: { value: new THREE.Vector4() }, uLine: { value: new THREE.Vector4(1e3, 1, 0, 0) }, uMirror: G.uMirror, uMirM: G.uMirM };
export const hfn = /* glsl */`uniform sampler2D uBase,uH,uDig;uniform vec4 uPatch,uRevA,uRevX;uniform float uAmp,uPad;uniform vec3 uSee;uniform vec4 uR0,uR1,uR2;
float fl1(vec2 q,vec4 r){if(r.z<=0.)return 0.;vec2 k=abs(q-r.xy)-r.zw*.5;return smoothstep(.09,-.01,max(k.x,k.y)/max(uPad,.2));}
float flat3(vec2 q){return uPad<.05?0.:max(fl1(q,uR0),max(fl1(q,uR1),fl1(q,uR2)));}
float rev(float x){if(uRevX.w>.5)return 1.-smoothstep(uRevX.x-.16,uRevX.x+.04,x);return x<uRevX.x?uRevA.x:x<uRevX.y?uRevA.y:x<uRevX.z?uRevA.z:uRevA.w;}
float bh(vec2 q,float l){return (textureLod(uBase,q/6.,l).r+textureLod(uBase,q.yx/23.+.3,l).r*.9)*uAmp;}
vec4 ph(vec2 q,float l){vec2 u=(q-uPatch.xy)/uPatch.zw+.5;u.y=1.-u.y;vec2 e=smoothstep(vec2(0),vec2(.02),u)*smoothstep(vec2(0),vec2(.02),1.-u);return textureLod(uH,u,l)*e.x*e.y;}
vec2 dg(vec2 q){vec2 u=(q-uPatch.xy)/uPatch.zw+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)return vec2(0);return textureLod(uDig,u,0.).rg;}
float H(vec2 q,float l){vec4 p=ph(q,l);float r=rev(q.x);float f=1.-.985*flat3(q);return bh(q,l)*(1.-.65*max(p.b,p.a*r))*f+min(p.r,p.r*f)+p.g*r*f+dg(q).r*f;}`;
const groundMat = new THREE.ShaderMaterial({ uniforms: { ...G, ...M },
  vertexShader: `uniform vec3 uFocus;varying vec3 vP;${hfn}void main(){vec2 a=position.xz;vec2 q=sign(a)*(abs(a)*2.6+pow(abs(a),vec2(5.))*90.)+uFocus.xz;float far=max(abs(a.x),abs(a.y));vP=vec3(q.x,H(q,far*3.),q.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragmentShader: lib + hfn + /* glsl */`uniform sampler2D uMirror,uD0,uD1,uD2;uniform mat4 uMirM;uniform vec4 uLine;uniform float uWater,uGrass;varying vec3 vP;
vec3 rip(vec2 q){vec2 g=vec2(0);float s=0.;for(int k=0;k<3;k++){float f=k==0?9.:k==1?14.:5.;vec2 p=q*f+float(k)*7.3,i=floor(p);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 c=i+vec2(x,y);vec2 o=hash22(c+float(k)*31.);float rate=1.1+o.x,T=uT*rate+o.y*9.,id=floor(T),a=fract(T);vec2 o2=hash22(c+id*1.7);if(o2.x>uRain*.95)continue;vec2 d=p-c-o2;float r=length(d),w=r-a*1.25;g+=d/max(r,.001)*sin(w*26.)*exp(-w*w*70.)*(1.-a)*(1.-a);s+=smoothstep(.16,.0,r)*smoothstep(.12,0.,a);}}return vec3(g,s);}
vec4 dec(sampler2D t,vec4 r,vec2 q){vec2 u=(q-r.xy)/r.zw+.5;if(u.x<0.||u.y<0.||u.x>1.||u.y>1.||r.z==0.)return vec4(0);vec4 c=texture2D(t,vec2(u.x,1.-u.y));return vec4(pow(c.rgb,vec3(2.2)),c.a);}
void main(){vec2 q=vP.xz;vec3 V=cameraPosition-vP;float dist=length(V);V/=dist;float fw=dist*.0011/max(V.y,.08);float l=clamp(log2(fw/.003),0.,7.),lp=clamp(log2(fw*240.),0.,6.);float e=max(.004,fw*.8);
 float h=H(q,lp),hx=H(q+vec2(e,0),lp)-H(q-vec2(e,0),lp),hz=H(q+vec2(0,e),lp)-H(q-vec2(0,e),lp);vec4 p=ph(q,lp);float rv=rev(q.x),slick=clamp(p.b*.75+p.a*rv*.8+dg(q).g,0.,1.);
 vec4 b=textureLod(uBase,q/6.,l);vec4 d1=texture2D(uDet,q/.8),d2=texture2D(uDet,q.yx/.31+.4);float near=exp(-fw*26.);float rug=(1.-slick*.82);
 float pad=0.;{vec4 R4[3];R4[0]=uR0;R4[1]=uR1;R4[2]=uR2;for(int i=0;i<3;i++){if(R4[i].z<=0.||uPad<.05)continue;vec2 k=abs(q-R4[i].xy)-R4[i].zw*.5;k.x+=((vnoise(vec2(float(i)*9.+step(R4[i].x,q.x)*5.,q.y*26./uPad))-.6)*.3+(vnoise(q*vec2(6.,90.))-.5)*.12)*uPad;k.y+=((vnoise(vec2(q.x*5./uPad,3.))-.6)*.14+(vnoise(q*16./uPad)-.5)*.05)*uPad;pad=max(pad,uSee[i]*smoothstep(.07*uPad,-.02*uPad,max(k.x,k.y)));}}
 vec2 gr=vec2(hx,hz)/(2.*e)*(1.-.8*pad)+(d1.gb*vec2(1)*.0052+d2.bg*.0013)*rug*(.35+.65*near)*(1.-.9*pad);vec3 N=normalize(vec3(-gr.x,1.,-gr.y));
 float occ=clamp(.55+(h+d1.r*.01*rug-bh(q,4.5))*9.,.25,1.);
 // raking shadow through the relief, from the brightest light
 vec3 L=normalize(mix(uLP[0]-vP,uSunDir,step(.5,uSun)));float sh=shadow(vP+vec3(0,.02,0),.0015);{float j=hash12(gl_FragCoord.xy);float mx=0.;vec2 sd=normalize(L.xz);float sl=max(L.y/length(L.xz),.16);for(int i=1;i<9;i++){float s=(float(i)-j)*.026;mx=max(mx,(H(q+sd*s,max(lp,1.))-h-sl*s-.002)/(.006+s*.07));}sh*=1.-.85*clamp(mx,0.,1.);}
 vec3 mud=mix(vec3(.062,.036,.019),vec3(.15,.094,.052),b.g*.75+d1.r*.22);mud=mix(mud,vec3(.19,.135,.085),smoothstep(.55,.95,d2.r)*.35*rug);mud*=mix(1.,.72,slick);
 float gs=smoothstep(.5,.66,fbm(q*1.1+4.))*uGrass*(1.-slick)*smoothstep(-.02,.02,h);mud=mix(mud,vec3(.035,.045,.014)*(.6+d2.r),gs*.8);
 float rough=mix(.6,.34,smoothstep(.3,.8,b.b+slick*.5));rough=mix(rough,.25,slick*.7);
 // sprayed paint: sits on the high grit, misses the pits
 vec4 pc=vec4(0);vec4 a=dec(uD0,uR0,q);a.a*=uSee.x;pc=mix(pc,vec4(a.rgb,1.),a.a);a=dec(uD1,uR1,q);a.a*=uSee.y;pc=mix(pc,vec4(a.rgb,1.),a.a);a=dec(uD2,uR2,q);a.a*=uSee.z;pc=mix(pc,vec4(a.rgb,1.),a.a);
 float ln=max(smoothstep(.05,.035,abs(q.y-uLine.x)+(d1.r-.5)*.03)*uLine.z,smoothstep(.05,.035,abs(q.x-uLine.y)+(d1.r-.5)*.03)*uLine.w);ln*=smoothstep(.30,.55,b.b+b.g*.4);
 mud=mix(mud,vec3(.034,.021,.012)*(.75+.5*fbm(q*vec2(3.,22.))),pad*.92);rough=mix(rough,.7,pad);sh=mix(sh,1.,pad*.75);float cover=pc.a*mix(smoothstep(-.35,.25,d2.r*.55+d1.r*.45-.18*slick+.1)*.96,.9+.1*d2.r,pad);mud=mix(mud,pc.rgb*(.82+.25*d2.r),cover);mud=mix(mud,vec3(.72,.69,.6)*(.6+.5*d1.r),ln*.82);rough=mix(rough,.42,max(cover,ln*.7));
 float deep=smoothstep(-.06,-.03,h);
 vec3 c=lit(vP,N,V,mud*mix(occ,1.,pad)*mix(.5,1.,deep),mix(.8,rough,deep),mix(.045,.012,pad)*mix(.12,1.,deep),sh,0.)+mud*cover*pad*.35;
 // standing water
 float wl=uWater+(b.g-.5)*.012;float dw=wl-h-d1.r*.005*rug;float wm=smoothstep(0.,.0045,dw)*(1.-cover*.8)*(1.-pad);
 if(wm>0.){vec3 r=rip(q)*exp(-dist*.11);vec2 wn=r.xy*.16+(vec2(vnoise(q*7.+uT*.7),vnoise(q*7.+9.-uT*.6))-.5)*.02;vec3 W=normalize(vec3(-wn.x,1.,-wn.y));float F=.02+.98*pow(1.-max(dot(W,V),0.),5.);vec3 Rr=reflect(-V,W);Rr.y=abs(Rr.y);
  vec3 wp=vec3(q.x,wl,q.y);vec4 m=uMirM*vec4(wp+vec3(wn.x,0.,wn.y)*min(dist,6.)*.35,1.);vec2 mu=m.xy/m.w*.5+.5;vec4 mr=texture2D(uMirror,mu);vec3 rc=mr.rgb+halo(vP,Rr,14.)*.34;
  vec3 bed=mix(c*vec3(.75,.66,.52),vec3(.06,.037,.02)*(uAmb*.35+uSun*1.6),1.-exp(-dw*38.));vec3 S=uSun*vec3(9.,7.,4.5)*pow(max(dot(Rr,uSunDir),0.),900.);c=mix(c,bed*(1.-F)+rc*F*1.15+S+r.z*(.35+uSun)*.5,wm);}
 else c*=1.-.35*smoothstep(-.008,0.,dw);
 gl_FragColor=vec4(fogc(c,vP),1.);}` });
const N = coarse ? 260 : 400, gp = new THREE.PlaneGeometry(2, 2, N, N); gp.rotateX(-Math.PI / 2);
export const ground = new THREE.Mesh(gp, groundMat); ground.frustumCulled = false; scene.add(ground);
const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 24, 16), new THREE.ShaderMaterial({ uniforms: G, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}', fragmentShader: lib + 'varying vec3 d;void main(){if(uPass==1)discard;gl_FragColor=vec4(sky(normalize(d)),1.);}' })); dome.frustumCulled = false; dome.renderOrder = -5; scene.add(dome);

// the visitor's own slide
const digM = fs(`${noise}uniform sampler2D t;uniform vec4 s;uniform vec2 sz;uniform float w,dt,k;void main(){vec2 q=vU*sz,e=1./vec2(1024.);vec4 o=texture2D(t,vU);float av=(texture2D(t,vU+vec2(e.x,0)).r+texture2D(t,vU-vec2(e.x,0)).r+texture2D(t,vU+vec2(0,e.y)).r+texture2D(t,vU-vec2(0,e.y)).r)*.25;o.r=mix(o.r,av,.04);o*=1.-dt*.045;
 vec2 a=s.xy*sz,b=s.zw*sz,d=b-a;float L=length(d);if(k>0.&&L>1e-4){float h=clamp(dot(q-a,d)/(L*L),0.,1.);vec2 c=q-a-d*h;float x=dot(c,vec2(-d.y,d.x)/L),r=length(c)/w;float rg=.5+.5*sin(x/w*19.+vnoise(q*6.)*2.5);float g=1.-smoothstep(.62,1.,r);float tr=-w*.34*(g*(.72+.28*rg)-1.15*exp(-pow((r-1.18)/.2,2.))*(.6+.8*vnoise(q*16.)));o.r=mix(o.r,min(o.r*step(r,1.)+(r>1.?max(o.r,tr):0.),tr)*step(r,1.)+max(o.r,tr)*step(1.,r),k*smoothstep(1.7,1.4,r));o.g=max(o.g,g*k);}gl_FragColor=o;}`, { t: { value: null }, s: { value: new THREE.Vector4() }, sz: { value: new THREE.Vector2(8, 8) }, w: { value: .1 }, dt: { value: 0 }, k: { value: 0 } });
let di = 0; export function dig(s, k, w, dt, clear) { if (clear) { for (const d of digs) { R.setRenderTarget(d); R.clear(); } return; } const u = digM.uniforms; u.t.value = digs[di].texture; u.s.value.set(...s); u.sz.value.set(M.uPatch.value.z, M.uPatch.value.w); u.w.value = w; u.dt.value = dt; u.k.value = k; di ^= 1; pass(digM, digs[di]); M.uDig.value = digs[di].texture; }

// ---------- frame ----------
let main, mir, sh, bl = []; export const size = { w: 1, h: 1, d: 1 };
sh = new THREE.WebGLRenderTarget(coarse ? 1024 : 2048, coarse ? 1024 : 2048, { depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); G.uShadow.value = sh.depthTexture;
const down = fs(`uniform sampler2D t;uniform vec2 e;uniform float f;void main(){vec3 c=texture2D(t,vU).rgb*4.;c+=texture2D(t,vU+e).rgb+texture2D(t,vU-e).rgb+texture2D(t,vU+vec2(e.x,-e.y)).rgb+texture2D(t,vU+vec2(-e.x,e.y)).rgb;c/=8.;if(f>.5){float l=max(max(c.r,c.g),c.b);c*=smoothstep(.7,2.2,l);c=min(c,vec3(14.));}gl_FragColor=vec4(c,1.);}`, { t: { value: null }, e: { value: new THREE.Vector2() }, f: { value: 0 } });
const up = fs(`uniform sampler2D t;uniform vec2 e;void main(){vec3 c=vec3(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture2D(t,vU+e*vec2(x,y)).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(c/16.,1.);}`, { t: { value: null }, e: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
export const P = { uSplat: { value: 0 }, uWash: { value: 0 }, uLens: { value: 1 }, uGlow: { value: 1 }, uFade: { value: 0 }, uShade: { value: new THREE.Vector4(0, 0, 0, 0) } };
const comp = fs(`${lib}${dither}uniform sampler2D t,z,b,sp;uniform mat4 iVP;uniform vec2 px;uniform float uSplat,uWash,uLens,uGlow,uFade,asp;uniform vec4 uShade;uniform vec3 cp;
vec3 scat(vec3 o,vec3 d,float l,vec3 p){vec3 q=o-p;float b=dot(d,q),c=1./sqrt(max(dot(q,q)-b*b,.12));return vec3(c*(atan((l+b)*c)-atan(b*c)));}
vec2 drops(vec2 u,out float m){m=0.;vec2 o=vec2(0);for(int k=0;k<2;k++){float f=k==0?5.:11.;vec2 p=u*vec2(asp,1.)*f+float(k)*3.7,i=floor(p);float sl=uT*(k==0?.0:.0);vec2 h=hash22(i+float(k)*17.);float life=fract(uT*(.05+.05*h.x)+h.y*7.);if(hash12(i+3.+floor(uT*(.05+.05*h.x)+h.y*7.))>.2||length((i+.5)/f/vec2(asp,1.)-.5-float(k)*3.7/f/vec2(asp,1.))<.36)continue;vec2 c=i+.3+.4*h;c.y-=smoothstep(.55,1.,life)*.25;vec2 d=p-c;d.x*=1.12;float r=.07+.1*h.x*h.x;d.x*=1.+.25*(vnoise(p*6.)-.5);r*=smoothstep(0.,.03,life)*(1.-smoothstep(.85,1.,life));float x=length(d)/max(r,1e-3);if(x<1.){float e=smoothstep(1.,.35,x);o-=d/f*1.5*e;m=max(m,e);}}return o;}
void main(){vec2 u=vU;float dm=0.;vec2 o=drops(u,dm)*uLens;float cov=0.;vec4 S=vec4(1);
 if(uSplat>0.){S=texture2D(sp,u);float run=(S.g-.5)*.5+.35*vnoise(vec2(u.x*24.,u.y*2.));float th=uSplat;cov=smoothstep(0.,.035,th-S.r);if(uWash>0.){float w=uWash*1.75-.3-(1.-u.y)*.35-run*.9;cov*=1.-smoothstep(0.,.12,w);}o+=(1.-cov)*smoothstep(.12,0.,abs(th-S.r))*(S.gb-.5)*.06;}
 u=clamp(u+o,0.001,.999);vec3 c=texture2D(t,u).rgb;float d=texture2D(z,u).r;vec4 w=iVP*vec4(vec3(u,d)*2.-1.,1.);vec3 wp=w.xyz/w.w,v=wp-cp;float l=min(length(v),120.);v=normalize(v);
 float rn=.72+.5*vnoise(vec3(wp.xz/max(l,1.)*9.,uT*1.3));for(int i=0;i<5;i++)c+=uLC[i]*scat(cp,v,l,uLP[i])*.15*uGlow*rn;
 vec3 bm=texture2D(b,u).rgb;c+=bm*.11;c*=1.+dm*.12*uLens;
 if(cov>0.){float hh=S.g*.7+S.b*.3;vec3 m=mix(vec3(.018,.011,.006),vec3(.1,.062,.034),hh)*(.5+uAmb*.4+uSun)+bm*.05;vec2 e=vec2(dFdx(hh),dFdy(hh));m+=vec3(.5,.44,.36)*smoothstep(.02,.12,dot(e,vec2(.5,.8))*3.)*.22;c=mix(c,m,cov);}
 vec2 q=vU-.5;c*=1.-dot(q,q)*.62;c*=1.-uShade.w*(1.-smoothstep(.0,1.,length((vU-uShade.xy)/vec2(uShade.z,uShade.z*asp*.62))));
 c*=mix(1.12,.6,uSun);c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,1.06);c=pow(clamp(c,0.,1.),vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.28);c+=(hash12(gl_FragCoord.xy+fract(uT)*91.)-.5)*.028*(1.-g*.5);c*=1.-uFade;gl_FragColor=vec4(dither(c,gl_FragCoord.xy),1.);}`,
  { ...G, ...P, t: { value: null }, z: { value: null }, b: { value: null }, sp: { value: splat.texture }, iVP: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, asp: { value: 1 }, cp: { value: V() } });
export const Q = { v: 1 };
export function resize() {
  const d = dpr(1.5), w = innerWidth, h = innerHeight; R.setPixelRatio(d); R.setSize(w, h, false); Object.assign(size, { w, h, d }); const W = Math.round(w * d * Q.v), H = Math.round(h * d * Q.v); for (const t of [main, mir, ...bl]) t?.dispose(); main?.depthTexture?.dispose();
  main = rt(W, H, { depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); mir = rt(W >> 1, H >> 1, { depthBuffer: true, samples: 2 }); G.uMirror.value = mir.texture; bl = []; for (let i = 1; i < 7; i++) bl.push(rt(Math.max(2, W >> i), Math.max(2, H >> i)));
  cam.aspect = w / h; comp.uniforms.asp.value = w / h;
}
const Bi = new THREE.Matrix4(), ld = V(), tg = V();
/** focus: where shadows matter; span: metres the shadow map covers */
export function frame(focus, span, mirror = true) {
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(); ld.copy(G.uSun.value > .5 ? G.uSunDir.value : tg.copy(G.uLP.value[0]).sub(focus).normalize()); if (ld.y < .22) { ld.y = .22; ld.normalize(); }
  lcam.left = -span; lcam.right = span; lcam.top = span; lcam.bottom = -span; lcam.position.copy(focus).addScaledVector(ld, 30); lcam.up.set(0, 1, 0); lcam.lookAt(focus); lcam.updateProjectionMatrix(); lcam.updateMatrixWorld(); G.uShM.value.multiplyMatrices(lcam.projectionMatrix, lcam.matrixWorldInverse);
  const fx = scene.getObjectByName('fx'); ground.visible = dome.visible = false; if (fx) fx.visible = false; G.uPass.value = 1; G.uShadow.value = null; R.setRenderTarget(sh); R.render(scene, lcam); G.uShadow.value = sh.depthTexture; dome.visible = true;
  if (mirror) { const wl = M.uWater.value; mcam.copy(cam, false); mcam.position.y = 2 * wl - cam.position.y; cam.getWorldDirection(tg); tg.y *= -1; mcam.up.set(0, 1, 0); tg.add(mcam.position); mcam.lookAt(tg); mcam.updateMatrixWorld(); mcam.projectionMatrix.copy(cam.projectionMatrix); mcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); G.uMirM.value.multiplyMatrices(mcam.projectionMatrix, mcam.matrixWorldInverse); G.uPass.value = 2; R.setRenderTarget(mir); R.render(scene, mcam); }
  G.uPass.value = 0; ground.visible = true; if (fx) fx.visible = true; M.uFocus.value.copy(focus); R.setRenderTarget(main); R.render(scene, cam);
  let src = main.texture; bl.forEach((t, i) => { down.uniforms.t.value = src; down.uniforms.e.value.set(1 / t.width, 1 / t.height); down.uniforms.f.value = i ? 0 : 1; pass(down, t); src = t.texture; });
  R.autoClear = false; for (let i = bl.length - 1; i > 0; i--) { up.uniforms.t.value = bl[i].texture; up.uniforms.e.value.set(1 / bl[i].width, 1 / bl[i].height); pass(up, bl[i - 1]); } R.autoClear = true;
  const u = comp.uniforms; u.t.value = main.texture; u.z.value = main.depthTexture; u.b.value = bl[0].texture; u.cp.value.copy(cam.position); u.iVP.value.copy(Bi.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).invert(); pass(comp, null);
}
