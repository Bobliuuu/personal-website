// One photographic studio: a big softbox, a hard sun, coloured paper on the floor.
import * as THREE from 'three';
import { noise } from '/shared/glsl.js';
export const SP = 40, TOP = 2.4, HALF = 5;
export const L = new THREE.Vector3(-.62, .60, -.50).normalize();
export const S = { uPap: { value: Array.from({ length: 10 }, () => new THREE.Color()) }, uBg: { value: new THREE.Color() }, uSh: { value: null }, uShM: { value: new THREE.Matrix4() }, uL: { value: L }, uT: { value: 0 }, uBox: { value: new THREE.Vector2() } };
export const common = /* glsl */`${noise}
#define PI 3.14159265
uniform vec3 uBg,uL;uniform vec3 uPap[10];uniform sampler2D uSh;uniform mat4 uShM;uniform float uT;uniform vec2 uBox;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 paper(float x){float i=clamp(floor(x/${SP}.+.5),0.,9.);return uPap[int(i)];}
float box(vec2 q,vec2 h,float s){vec2 d=abs(q)-h;return smoothstep(s,-s,max(d.x,d.y));}
vec3 env(vec3 d){float y=d.y;vec3 c=mix(uBg*.55,mix(uBg*.75,vec3(.62,.60,.58),.35)*.62,smoothstep(-.1,.5,y));c=mix(c,vec3(.30,.29,.28),smoothstep(.35,1.,y)*.8);
 if(y>.02){vec2 q=d.xz/y;c+=vec3(1.,.97,.92)*3.4*box(q-vec2(-.75,-1.3),vec2(.95,.42),.10);{vec2 b=mat2(.82,.57,-.57,.82)*(q-uBox);c+=vec3(1.,.96,.9)*(2.1*box(b-vec2(-.10,0.),vec2(.07,2.2),.09)+.9*box(b-vec2(.19,0.),vec2(.025,2.2),.05));}c+=vec3(1.,.95,.88)*1.5*box(q-vec2(1.9,.5),vec2(.28,1.5),.14);c+=vec3(.9,.95,1.)*.5*box(q-vec2(-.2,2.4),vec2(1.6,.3),.2);}
 return c;}
float shadow(vec3 p,float r){vec3 q=(uShM*vec4(p,1.)).xyz*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.;float a=ign(gl_FragCoord.xy)*6.283,b=0.,n=0.;for(int i=0;i<6;i++){float R=sqrt((float(i)+.5)/6.)*.016*r;float z=texture(uSh,q.xy+R*vec2(cos(a+float(i)*2.4),sin(a+float(i)*2.4))).x;if(z<q.z-.001){b+=q.z-z;n++;}}
 float w=n>0.?clamp(b/n*.30,.0006,.02)*r:.0006;float s=0.;for(int i=0;i<16;i++){float R=sqrt((float(i)+.5)/16.)*w;s+=step(q.z-.0012-R*.2,texture(uSh,q.xy+R*vec2(cos(a+float(i)*2.4),sin(a+float(i)*2.4))).x);}return s/16.;}
`;
const base = { glslVersion: THREE.GLSL3, side: THREE.DoubleSide };
export const propMat = new THREE.ShaderMaterial({ ...base, vertexColors: true, uniforms: S, vertexShader: `in vec4 aA;in vec2 aS;in vec3 aL;out vec3 vP,vN,vC,vO;flat out vec4 vA;flat out vec2 vS;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vC=color;vO=aL;vA=aA;vS=aS;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `in vec3 vP,vN,vC,vO;flat in vec4 vA;flat in vec2 vS;out vec4 o;${common}
void main(){int ty=int(vA.x+.5);vec3 N=normalize(gl_FrontFacing?vN:-vN),V=normalize(cameraPosition-vP),c=vC;float ro=vA.y,me=0.;
 if(ty==1){vec3 q=vO*vec3(.9,9.,9.)+vS.x*7.;float g=vnoise(q+vnoise(q*.4)*2.),f=vnoise(vO*vec3(4.,80.,80.));c*=.7+.45*g+.2*(f-.5);}
 else if(ty==4){me=1.;c*=.86+.2*vnoise(vO*vec3(6.,120.,120.));ro+=.12*(vnoise(vO*8.)-.5);}
 else if(ty==3){float h=vnoise(vec3(vO.x*1.5,vO.yz*160.));c*=.75+.4*h;}
 else if(ty==16){c*=.7+.6*vnoise(vP*60.);}
 else c*=.95+.1*vnoise(vP*9.);
 ro=clamp(ro,.05,1.);float nl=max(dot(N,uL),0.),s=nl>0.?shadow(vP+N*.02,1.):0.;vec3 f0=mix(vec3(.045),c,me),R=reflect(-V,N);float fr=pow(1.-max(dot(N,V),0.),5.);vec3 F=f0+(1.-f0)*fr*(1.-ro*.7)*(ty==1?.25:1.);
 vec3 H=normalize(uL+V);float a=ro*ro;a*=a;float nh=max(dot(N,H),0.),d=nh*nh*(a-1.)+1.,sp=a/(PI*d*d)*.25;
 vec3 e=vec3(0);if(ro>.5)e=mix(env(N),env(R),.35);else{for(int i=0;i<4;i++){vec3 j=hash33(vec3(gl_FragCoord.xy,float(i)*7.))-.5;e+=env(normalize(R+j*ro*1.4));}e*=.25;}
 vec3 am=mix(uBg*.42,vec3(.5,.5,.52),N.y*.5+.5)*.85;vec3 k=c*(1.-me)*(am+vec3(3.1,2.95,2.7)*nl*s)+F*e+F*min(sp,12.)*nl*s*vec3(3.1,2.95,2.7);
 k*=mix(.55,1.,smoothstep(-.1,1.6,vP.y));o=vec4(k,1.);}` });
export const groundMat = new THREE.ShaderMaterial({ ...base, uniforms: S, vertexShader: `out vec3 vP;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `in vec3 vP;out vec4 o;${common}
void main(){float fx=vP.x/${SP}.+.5,f=fract(fx),e=min(f,1.-f)*${SP}.;vec3 c=paper(vP.x);float fib=vnoise(vP.xz*vec2(50.,46.))*.5+vnoise(vP.xz*vec2(9.,120.))*.5;c*=.965+.07*fib;float curl=smoothstep(.7,0.,f*${SP}.);
 float s=shadow(vP+vec3(0,.01,0),1.6);float lip=smoothstep(.0,.05,f*${SP}.)*smoothstep(.55,.0,f*${SP}.);vec3 am=mix(vec3(.62),c,.25)*.60;vec3 k=c*(am+vec3(1.12,1.08,1.0)*s)*(1.-.35*lip);k*=1.+.25*smoothstep(.06,.0,f*${SP}.)*step(.02,fx);
 float far=length((vP.xz-cameraPosition.xz)*vec2(.6,1.));k*=mix(1.,.82,smoothstep(18.,60.,far));o=vec4(k,1.);}` });
export const depthMat = new THREE.ShaderMaterial({ ...base, vertexShader: `void main(){gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`, fragmentShader: `out vec4 o;void main(){o=vec4(1);}` });
