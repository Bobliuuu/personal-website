// How light behaves on the way down. Every surface in this world shades through here.
import * as THREE from 'three';
import { hash, dither } from '/shared/glsl.js';
import { rng } from '/shared/kit.js';
// noise lives in textures: the seabed asks for it dozens of times a pixel
const half = THREE.DataUtils.toHalfFloat, rn = rng(99), tex = (T, n, s) => { const d = new Uint16Array(n); for (let i = 0; i < n; i++) d[i] = half(rn()); const t = new T(d, ...s); t.format = THREE.RedFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
const n3 = tex(THREE.Data3DTexture, 64 ** 3, [64, 64, 64]), n2 = tex(THREE.DataTexture, 256 ** 2, [256, 256]);
const noise = hash + `uniform highp sampler3D uN3;uniform highp sampler2D uN2;
float vnoise(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return textureLod(uN2,(i+f+.5)/256.,0.).r;}
float vnoise(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(uN3,(i+f+.5)/64.,0.).r;}
float fbm(vec2 p){float a=.5,s=0.;mat2 r=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){s+=a*vnoise(p);p=r*p*2.03+17.1;a*=.5;}return s;}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*vnoise(p);p=p.yzx*2.03+vec3(17.1,9.2,4.7);a*=.5;}return s;}
`;
export const SUN = new THREE.Vector3(.34, .82, -.46).normalize();
export const U = { uT: { value: 0 }, uLamp: { value: 1 }, uBio: { value: 0 }, uCam: { value: new THREE.Vector3() }, uLampPos: { value: new THREE.Vector3() }, uLampDir: { value: new THREE.Vector3(0, 0, -1) }, uSun: { value: SUN }, uAir: { value: 0 }, uVis: { value: 1 }, uN3: { value: n3 }, uN2: { value: n2 } };
export const chunk = noise + dither + /* glsl */`
uniform float uT,uLamp,uBio,uAir,uVis;uniform vec3 uCam,uLampPos,uLampDir,uSun;
float wv(vec2 p){float s=0.;s+=.17*sin(p.x*.42+p.y*.22+uT*.9);s+=.11*sin(p.x*-.31+p.y*.71+uT*1.17+1.3);s+=.07*sin(p.x*1.13+p.y*.55+uT*1.6+sin(p.y*.4));s+=.04*sin(p.x*-1.7+p.y*1.9+uT*2.1);s+=.022*sin(p.x*3.3+p.y*2.1+uT*2.9);return s;}
vec3 wn(vec2 p){float e=.06,h=wv(p);vec2 g=vec2(wv(p+vec2(e,0))-h,wv(p+vec2(0,e))-h)/e;float a=vnoise(p*2.6+vec2(uT*.8,-uT*.5)),b=vnoise(p*2.6+vec2(uT*.8+.18,-uT*.5)),c=vnoise(p*2.6+vec2(uT*.8,.18-uT*.5));float a2=vnoise(p*8.+uT),b2=vnoise(p*8.+uT+vec2(.2,0)),c2=vnoise(p*8.+uT+vec2(0,.2));g+=vec2(b-a,c-a)*.8+vec2(b2-a2,c2-a2)*.35;return normalize(vec3(-g.x,1.,-g.y));}
float caus(vec2 p){float t=uT*.42;vec2 q=p+vec2(vnoise(p*.7+t),vnoise(p*.7-t+9.))*1.6;float a=abs(vnoise(q*1.1+t*.6)*2.-1.),b=abs(vnoise(q*1.5-t*.7+31.)*2.-1.);return pow(1.-a,7.)*.9+pow(1.-b,9.)*.7;}
vec3 down(float y){float d=max(-y,0.);return exp(-d*vec3(.085,.030,.0205));}
vec3 lampAt(vec3 p){vec3 v=p-uLampPos;float d=length(v),c=dot(v/d,uLampDir);float s=pow(smoothstep(.86,.992,c),1.5)+.10*smoothstep(.3,1.,c);return vec3(1.,.9,.74)*uLamp*s*95./(d*d+7.)*exp(-d*vec3(.042,.020,.024));}
vec3 scat(vec3 dir,float y){vec3 a=down(y);float up=dir.y*.5+.5;return a*mix(vec3(.0,.05,.10),vec3(.10,.62,.74),pow(up,1.7))+a*vec3(.5,.62,.42)*pow(max(dot(dir,uSun),0.),5.)*.55*exp(y*.02);}
vec3 fogT(float d){return exp(-d*vec3(mix(.030,.062,uVis),.024*uVis,.0195*uVis));}
vec3 finish(vec3 c,vec3 p){if(uAir>.5)return c;vec3 v=p-uCam;float d=length(v);vec3 T=fogT(d);return c*T+scat(v/d,uCam.y)*(1.-T);}
vec3 lit(vec3 alb,vec3 N,vec3 p,float gloss){vec3 V=normalize(uCam-p),a=down(p.y);float nl=dot(N,uSun);float dep=exp(min(p.y,0.)*.035);
 vec3 c=alb*a*(vec3(.62,.80,.78)*(N.y*.5+.5)*.85+vec3(1.25,1.2,1.)*max(nl*.85+.15,0.)*(.35+(p.y>-60.?dep*1.9*caus(p.xz*.8-uSun.xz/uSun.y*p.y*.8):0.)));
 vec3 L=normalize(uLampPos-p),H=normalize(L+V);vec3 la=lampAt(p);c+=alb*la*(max(dot(N,L),0.)*.92+.08)+la*gloss*pow(max(dot(N,H),0.),8.+90.*gloss)*.9;
 H=normalize(uSun+V);c+=a*gloss*dep*pow(max(dot(N,H),0.),30.)*.9;return c;}
`;
const V0 = /* glsl */`varying vec3 vW,vN,vO;varying vec2 vUv;varying float vI;
#ifdef AID
attribute float aId;
#endif
`;
export function mat({ vert = '', head = '', frag, uniforms = {}, aid, ...o }) {
  return new THREE.ShaderMaterial({ ...o, defines: aid ? { AID: 1 } : {}, uniforms: { ...U, ...uniforms },
    vertexShader: chunk + V0 + head + `void main(){vec3 pos=position,nor=normal;vUv=uv;vO=position;vI=0.;
#ifdef AID
vI=aId;
#endif
#ifdef USE_INSTANCING
mat4 M=modelMatrix*instanceMatrix;
#else
mat4 M=modelMatrix;
#endif
vec4 w;bool done=false;${vert}
if(!done)w=M*vec4(pos,1.);vW=w.xyz;vN=done?nor:normalize(mat3(M)*nor);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: chunk + 'varying vec3 vW,vN,vO;varying vec2 vUv;varying float vI;' + head.replace(/attribute /g, '') + `void main(){vec3 N=normalize(vN+1e-5);if(!gl_FrontFacing)N=-N;vec3 V=normalize(uCam-vW);${frag}}` });
}
