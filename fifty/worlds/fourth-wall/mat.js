import * as THREE from 'three';
import { noise } from '/shared/glsl.js';
export const NR = 13; // 12 rooms + outdoors
const arr = (n, f) => Array.from({ length: n }, f);
export const U = {
  uT: { value: 0 }, uLv: { value: new Float32Array(NR) }, uOff: { value: new Float32Array(NR) }, uLp: { value: arr(NR, () => new THREE.Vector3()) }, uLc: { value: arr(NR, () => new THREE.Color()) }, uSp: { value: arr(NR, () => new THREE.Vector3(0, -99, 0)) }, uSc: { value: arr(NR, () => new THREE.Color(0, 0, 0)) },
  uB0: { value: arr(NR, () => new THREE.Vector3()) }, uB1: { value: arr(NR, () => new THREE.Vector3()) }, uAm: { value: arr(NR, () => new THREE.Color()) },
  uAt: { value: null }, uLive: { value: null }, uFilm: { value: null }, uSh: { value: null }, uMo: { value: null }, uMoM: { value: new THREE.Matrix4() }, uMd: { value: new THREE.Vector3() }, uMc: { value: new THREE.Color('#7f9dff').multiplyScalar(1.5) }, uMoon: { value: 1 }, uFade: { value: 1 }, uShut: { value: 0 },
};
export const FACES = [[[1, 0, 0], [0, 1, 0]], [[-1, 0, 0], [0, 1, 0]], [[0, 0, 1], [0, 1, 0]], [[0, 0, -1], [0, 1, 0]], [[0, -1, 0], [0, 0, 1]]];
const vert = (doll, mir) => /* glsl */`
in vec4 aA;in vec2 aS;in vec3 aL;out vec3 vP,vL,vN,vC,vO;out vec2 vU;flat out vec4 vA;flat out vec2 vS;
${doll ? 'uniform mat4 uP[17];' : ''}
void main(){vec3 p=position,n=normal;${doll ? 'mat4 m=uP[int(aS.y+.5)];p=(m*vec4(p,1.)).xyz;n=mat3(m)*n;' : ''}
 vec4 w=modelMatrix*vec4(p,1.);vN=normalize(mat3(modelMatrix)*n);vP=w.xyz;vL=w.xyz;vC=color;vO=aL;vU=uv;vA=aA;vS=aS;${mir ? 'w.z=-3.4-w.z;' : ''}gl_Position=projectionMatrix*viewMatrix*w;}`;
const frag = mir => /* glsl */`
in vec3 vP,vL,vN,vC,vO;in vec2 vU;flat in vec4 vA;flat in vec2 vS;out vec4 o;
uniform float uT,uMoon,uFade;uniform float uLv[${NR}],uOff[${NR}];uniform vec3 uLp[${NR}],uLc[${NR}],uSp[${NR}],uSc[${NR}],uB0[${NR}],uB1[${NR}],uAm[${NR}];
uniform sampler2D uAt,uLive,uFilm,uSh,uMo;uniform mat4 uMoM;uniform vec3 uMd,uMc;
${noise}
#define PI 3.14159265
#define CAM ${mir ? 'vec3(cameraPosition.xy,-3.4-cameraPosition.z)' : 'cameraPosition'}
uniform float uShut;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float shTile(int r,vec3 d){vec3 a=abs(d);int f;vec3 D,Up;if(a.y>=a.x&&a.y>=a.z){if(d.y>0.)return 1e3;f=4;D=vec3(0,-1,0);Up=vec3(0,0,1);}else if(a.x>a.z){f=d.x>0.?0:1;D=vec3(sign(d.x),0,0);Up=vec3(0,1,0);}else{f=d.z>0.?2:3;D=vec3(0,0,sign(d.z));Up=vec3(0,1,0);}
 float k=dot(d,D);vec2 q=vec2(dot(d,cross(D,Up)),dot(d,Up))/k*.5+.5;int i=r*5+f;return textureLod(uSh,(vec2(i%8,i/8)+clamp(q,.003,.997))/8.,0.).x;}
float lampShadow(int r,vec3 v,vec3 n,float d){vec3 t=normalize(cross(n,vec3(.31,.77,.55))),b=cross(n,t);float a=ign(gl_FragCoord.xy)*6.283,s=0.;for(int i=0;i<9;i++){float R=sqrt((float(i)+.5)/9.)*.075*d*.5,q=a+float(i)*2.4;vec3 w=v+(t*cos(q)+b*sin(q))*R;s+=step(d-.035-R*.5,shTile(r,w));}return s/9.;}
float moonSh(vec3 p){vec3 q=(uMoM*vec4(p,1.)).xyz*.5+.5;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)return 1.;float s=0.,a=ign(gl_FragCoord.xy)*6.283;for(int i=0;i<6;i++){float R=sqrt((float(i)+.5)/6.)*.0016;s+=step(q.z-.0018,textureLod(uMo,q.xy+R*vec2(cos(a+float(i)*2.4),sin(a+float(i)*2.4)),0.).x);}return s/6.;}
float cookie(vec3 p){vec3 x=normalize(cross(uMd,vec3(0,1,0))),y=cross(x,uMd);vec2 q=vec2(dot(p,x),dot(p,y))-vec2(-1.5,4.2);q=mat2(.985,.17,-.17,.985)*q;vec2 hw=vec2(8.4,8.2);vec2 e=smoothstep(hw+.3,hw-.3,abs(q));vec2 g=vec2(5.6,4.1),m=abs(mod(q+g*vec2(.5,.0),g)-g*.5);vec2 c=smoothstep(.1,.42,g*.5-m);return e.x*e.y*c.x*c.y;}
vec2 wuv(vec3 n,vec3 p){vec3 a=abs(n);return a.y>a.x&&a.y>a.z?p.xz:(a.x>a.z?p.zy:p.xy);}
float aa(float d){float w=fwidth(d)+1e-5;return smoothstep(-w,w,d);}
void main(){
 int ty=int(vA.x+.5),rm=int(vA.z+.5);vec3 N=normalize(gl_FrontFacing${mir ? '==false' : ''}?vN:-vN),V=normalize(CAM-vP),c=vC,E=vec3(0);float ro=vA.y,me=0.,sd=vS.x,tr=0.;vec3 O=vO;float lv=uLv[rm];float bump=0.;float dist=length(CAM-vP);float fine=smoothstep(26.,7.,dist);
 vec2 W=wuv(vN,vP);
 if(ty==1){vec3 q=O*vec3(1.1,11.,11.)+sd*7.;float g=vnoise(q+vnoise(q*.4)*2.),f=vnoise(O*vec3(5.,90.,90.)+sd);float ring=sin((O.y*9.+O.z*6.+vnoise(O*vec3(.7,2.,2.)+sd)*3.)*4.);c*=.72+.42*g+.05*ring+.16*(f-.5)*fine;ro+=.12*(f-.5);bump=f*.0022+g*.002;}
 else if(ty==2){int pt=int(vS.y+.5);float n=fbm(W*3.+sd);c*=.93+.14*n;
  if(pt==1){float s=abs(fract(W.x*3.2)-.5);c=mix(c*.74,c,aa(s-.22));c=mix(vec3(.9,.8,.55)*dot(c,vec3(.6)),c,aa(abs(s-.22)-.018));}
  else if(pt==2){vec2 g=W*vec2(2.6,2.1);g.x+=.5*mod(floor(g.y),2.);vec2 i=floor(g),f=fract(g)-.5;float an=atan(f.x,f.y),r=length(f);float fl=r-.2-.09*cos(an*5.);float st=max(abs(f.x+.1*sin(f.y*9.))-.014,abs(f.y)-.5);float lf=length(vec2(abs(f.x)-.2,f.y+.28)*mat2(.8,.6,-.6,.8)*vec2(1.,2.3))-.12;c=mix(c*1.55,c,aa(min(fl,min(st,lf))));c=mix(c*.6,c,aa(r-.06));}
  else if(pt==3){vec2 g=abs(fract(W*vec2(2.8,2.))-.5);float d=abs(g.x+g.y-.5);c=mix(c*1.45,c,aa(d-.02));c=mix(c*1.6,c,aa(length(fract(W*vec2(2.8,2.))-.5)-.06));}
  else if(pt==4){vec2 b=W*vec2(3.4,7.);b.x+=.5*mod(floor(b.y),2.);vec2 f=abs(fract(b)-.5);float m=min((.5-f.x)/3.4,(.5-f.y)/7.)*10.;float h=hash12(floor(b)+sd);c*=mix(.55,.82+.36*h,smoothstep(.04,.12,m));bump=smoothstep(.0,.14,m)*.012+.004*vnoise(W*40.);}
  else if(pt==5){float s=fract(W.y*5.5);c*=.86+.14*smoothstep(0.,.08,s);c*=1.-.45*smoothstep(.07,.0,s);bump=s*.012;}
  else if(pt==6){vec2 g=fract(W*vec2(2.5))-.5;vec2 i=floor(W*2.5);float h=hash12(i);vec2 f=g-(hash22(i)-.5)*.5;float an=atan(f.y,f.x);float r=length(f);float star=r-.05*(.6+.5*h)*(1.+.7*cos(an*5.));c=mix(vec3(1.,.85,.5)*.55,c,aa(star));}
  else if(pt==7){vec2 g=W*1.4;vec2 f=abs(fract(g)-.5);c*=.8+.2*smoothstep(.49,.47,max(f.x,f.y));bump=.02*smoothstep(.5,.44,max(f.x,f.y))+.012*sin(W.x*60.)*step(.3,hash12(floor(g)))*smoothstep(.49,.45,max(f.x,f.y));}
  bump+=.0016*fbm(W*26.);}
 else if(ty==3){vec2 q=W*130.;float w=sin(q.x)*sin(q.y);c*=.86+.24*fbm(W*9.+sd)+.1*w*fine;bump=w*.0012*fine;tr=.0;c+=vC*.35*pow(1.-max(dot(N,V),0.),3.);if(vS.y>.5&&vS.y<1.5){float s=abs(fract(O.x*5.)-.5);c=mix(c,vec3(.85,.78,.62),.8*aa(s-.36));}}
 else if(ty==4){me=1.;float s=vnoise(O*vec3(8.,160.,160.)+sd);c*=.82+.3*s*fine+.18*vnoise(O*5.+sd);ro=clamp(ro+.22*(vnoise(O*9.+sd)-.5),.08,1.);}
 else if(ty==5){float S=vS.y>0.?vS.y:5.;vec2 b=W*S,f=abs(fract(b)-.5);float m=(.5-max(f.x,f.y))/S*10.;float ck=mod(floor(b.x)+floor(b.y),2.);c=mix(vec3(.28),c*(sd<5.?1.:mix(.18,1.,ck))*(.9+.16*hash12(floor(b))),smoothstep(.03,.08,m));ro=mix(.9,ro,smoothstep(.03,.1,m));bump=smoothstep(0.,.14,m)*.008;}
 else if(ty==6){vec2 b=W*vec2(2.3,5.2);b.x+=.5*mod(floor(b.y),2.);vec2 f=abs(fract(b)-.5);float m=min((.5-f.x)/2.3,(.5-f.y)/5.2)*10.;float h=hash12(floor(b));c=mix(vec3(.23,.21,.2),c*(.6+.75*h)*(.8+.4*vnoise(W*23.)),smoothstep(.07,.14,m));bump=smoothstep(.04,.2,m)*.014;}
 else if(ty==7){E=c*vA.w*(vS.y>.5?1.:lv);c*=.5;}
 else if(ty==8){vec4 t=texture(uAt,vU);c=t.rgb*vC;if(vA.w>0.){E=t.rgb*vA.w*(vS.y>.5?1.:lv);c*=.05;}bump=0.;}
 else if(ty==9){if(vS.y<.5){vec2 u=vU;vec2 q=u-.5;u+=q*dot(q,q)*.12;vec3 t=texture(uLive,u).rgb;float sl=.75+.25*sin(u.y*100.*6.283);E=t*vA.w*mix(1.,sl,fine)*mix(.06,1.,lv);E*=smoothstep(.5,.47,max(abs(u.x-.5),abs(u.y-.5)));}else E=texture(uFilm,vU).rgb*vA.w*lv;c=vec3(.01);ro=.25;}
 else if(ty==10){float v=abs(vU.x-.5);float ve=smoothstep(.05,.0,v)+.6*smoothstep(.12,.0,abs(fract(vU.y*7.-v*3.)-.5)*.5)*step(.06,v);c*=.75+.35*vnoise(vP*9.)+.28*ve;tr=.55;}
 else if(ty==11){float b=step(.35,fract(uT*(.4+2.6*hash11(sd*9.1))+hash11(sd)*7.));E=c*vA.w*mix(.12,1.,b)*mix(.25,1.,lv);}
 else if(ty==12){float b=uOff[rm]*(1.-smoothstep(.02,.25,lv))*smoothstep(0.,.06,abs(fract(uT*.19+vS.y)-.5)-.015);if(b<.02)discard;E=vec3(1.,.82,.3)*b*2.5;c=vec3(0);}
 else if(ty==13){float S=vS.y>0.?vS.y:5.5;vec2 b=vec2(vP.x*.55,vP.z*S);float row=floor(b.y);b.x+=hash11(row+3.)*3.;vec2 i=vec2(floor(b.x),row);float h=hash12(i),e=min(min(fract(b.y),1.-fract(b.y))/S,min(fract(b.x),1.-fract(b.x))/.55);vec3 q=vec3(vP.x*1.2,vP.z*15.+h*40.,h*9.);float g=vnoise(q+vnoise(q*.5)*2.);c*=(.62+.4*h)*(.75+.5*g);c*=mix(.25,1.,smoothstep(.002,.012,e));ro+=.2*(g-.5);bump=smoothstep(0.,.014,e)*.006;}
 else if(ty==15){vec2 b=vec2(W.x*2.4,O.x*3.6);b.x+=.5*mod(floor(b.y),2.);b.x+=.08*hash12(floor(b)*1.3);vec2 f=fract(b);float h=hash12(floor(b));c*=.55+.7*h;c*=.35+.65*smoothstep(0.,.1,min(f.x,1.-f.x)*1.)*smoothstep(0.,.14,f.y);c*=.85+.3*vnoise(vec3(W*18.,1.));bump=f.y*.01;}
 else if(ty==16){c*=.5+.9*vnoise(vP*22.)*vnoise(vP*7.+3.)*2.;bump=.02*vnoise(vP*22.);}
 else if(ty==0){c*=.93+.13*vnoise(vP*vec3(7.,30.,7.)+sd);}
 if(bump!=0.&&fine>0.){vec3 dx=dFdx(vP),dy=dFdy(vP);float hx=dFdx(bump),hy=dFdy(bump);vec3 r1=cross(dy,N),r2=cross(N,dx);float dt=dot(dx,r1);vec3 g=(r1*hx+r2*hy)*sign(dt);N=normalize(mix(N,normalize(abs(dt)*N-g*1.),.9*fine));}
 vec3 f0=mix(vec3(.04),c,me),dc=c*(1.-me),S=E;ro=clamp(ro,.07,1.);float a2=ro*ro;a2*=a2;float nv=max(dot(N,V),.03);
 #define SPEC(L) {vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);float d=nh*nh*(a2-1.)+1.;float kk=(ro+1.)*(ro+1.)/8.;spec=a2/(PI*d*d)/(4.*(nv*(1.-kk)+kk)*(nl*(1.-kk)+kk))*(f0+(1.-f0)*pow(1.-vh,5.))*nl;}
 vec3 spec;
 if(rm<12){
  vec3 l=uLp[rm]-vL;float d=length(l);l/=d;float nl=max(dot(N,l),0.),tl=tr*max(dot(-N,l),0.);
  if(lv>.003){float s=(nl+tl>0.)?lampShadow(rm,vL-uLp[rm]+N*.02,l,d):0.;float at=lv/(d*d+.18)*mix(.4,1.,smoothstep(.35,-.3,l.y*-1.+.0));at=lv/(d*d+.18);SPEC(l);S+=uLc[rm]*at*s*(dc*(nl+tl)/PI+min(spec,vec3(6.)));}
  vec3 m=uSp[rm]-vL;float e=length(m);m/=e;nl=max(dot(N,m)*.8+.2,0.)*1.;SPEC(m);S+=uSc[rm]*mix(.1,1.,lv)/(e*e+.35)*(dc*nl/PI+min(spec,vec3(3.)));
  // one honest bounce: a box of light with dark corners
  vec3 a=vP-uB0[rm],b=uB1[rm]-vP;vec3 k=smoothstep(vec3(-.15),vec3(.95),min(a,b)+abs(N)*.8);float oc=mix(.35,1.,k.x)*mix(.35,1.,k.y)*mix(.45,1.,smoothstep(-.1,1.,a.z+abs(N.z)*.8));
  float up=.75-.25*N.y;S+=uAm[rm]*lv*oc*(dc*up+f0*.35*(1.-ro*.6)*(.4+.6*(1.-nv)));
 }else{
  for(int r=0;r<12;r++){float q=uLv[r];if(q<.01)continue;vec3 mn=uB0[r],mx=uB1[r];vec3 C=vec3(clamp(vP.x,mn.x,mx.x),clamp(vP.y,mn.y,mx.y),mx.z);C=mix(C,vec3((mn.xy+mx.xy)*.5,mx.z),.45);vec3 l=C-vP;float d2=dot(l,l);l/=sqrt(d2);float A=(mx.x-mn.x)*(mx.y-mn.y),nl=max(dot(N,l),0.),f=r==11?1.:max(-l.z,0.);SPEC(l);S+=uAm[r]*q*(r==11?1.:1.-.8*uShut)*A*f/(d2*1.5+A*.35)*(dc*nl+min(spec,vec3(2.)));}
  {vec3 l=vec3(-13.,2.5,11.)-vP;float d2=dot(l,l);l/=sqrt(d2);float nl=max(dot(N,l),0.);SPEC(l);S+=vec3(1.,.5,.2)*34./(d2+20.)*(dc*nl/PI+min(spec,vec3(2.)))*uMoon;}
 }
 {float nl=max(dot(N,-uMd),0.);float ck=uMoon*cookie(vP);if(nl*ck>.001||tr>0.){float s=moonSh(vP+N*.03);SPEC(-uMd);S+=uMc*ck*s*(dc*(nl+tr*.2)/PI*2.+min(spec,vec3(4.)));}
  S+=dc*vec3(.045,.050,.080)*(.5+.5*N.y*.6+.3*N.z)*(rm<12?.32:1.)*uMoon;S+=f0*vec3(.05,.07,.12)*pow(1.-nv,4.)*(rm<12?.2:1.);}
 o=vec4(S*uFade,1.);}`;
const depthF = `in vec3 vP;out vec4 o;uniform vec3 uFrom;void main(){o=vec4(distance(vP,uFrom),0,0,1);}`;
const depV = doll => `in vec2 aS;out vec3 vP;${doll ? 'uniform mat4 uP[17];' : ''}void main(){vec3 p=position;${doll ? 'p=(uP[int(aS.y+.5)]*vec4(p,1.)).xyz;' : ''}vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const base = { glslVersion: THREE.GLSL3, vertexColors: true, side: THREE.DoubleSide };
export const solid = new THREE.ShaderMaterial({ ...base, vertexShader: vert(0), fragmentShader: frag(0), uniforms: U });
export const mirrored = new THREE.ShaderMaterial({ ...base, vertexShader: vert(0, 1), fragmentShader: frag(1), uniforms: U });
export const dollMat = (P, mir = 0) => new THREE.ShaderMaterial({ ...base, vertexShader: vert(1, mir), fragmentShader: frag(mir), uniforms: { ...U, uP: { value: P } } });
export const uFrom = { value: new THREE.Vector3() };
export const distMat = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: depV(0), fragmentShader: depthF, uniforms: { uFrom } });
export const distDoll = P => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: depV(1), fragmentShader: depthF, uniforms: { uFrom, uP: { value: P } } });
export const glass = new THREE.ShaderMaterial({ ...base, transparent: true, depthWrite: false, vertexShader: vert(0), uniforms: U, fragmentShader: `in vec3 vP,vN,vC;in vec2 vU;flat in vec4 vA;flat in vec2 vS;out vec4 o;uniform float uT,uMoon,uFade;uniform float uLv[${NR}];uniform vec3 uAm[${NR}];${noise}
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float f=pow(1.-abs(dot(N,V)),4.);int r=int(vA.z+.5);float st=smoothstep(.45,.75,fbm(vec2(dot(vP,vec3(.8,.35,.5))*1.4,vP.y*.25)+vS.x));float dirt=fbm(vP.xy*5.+vP.z*3.);vec3 c=vec3(.5,.65,1.)*(.05+.8*f+.06*st)*uMoon+vC*uAm[r]*uLv[r]*(.10*dirt+.35*f);o=vec4(c*uFade,.04+.25*f+.06*dirt);}` });
export const beam = new THREE.ShaderMaterial({ ...base, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: vert(0), uniforms: U, fragmentShader: `in vec3 vP,vN,vC;in vec2 vU;flat in vec4 vA;flat in vec2 vS;out vec4 o;uniform float uT,uFade;uniform float uLv[${NR}];uniform sampler2D uFilm;${noise}
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float e=pow(abs(dot(N,V)),1.6);int r=int(vA.z+.5);float n=.45+.9*fbm(vP*2.6+vec3(uT*.07,-uT*.05,0));float fl=vS.y>.5?.8+.2*sin(uT*37.)*sin(uT*13.):1.;float a=e*n*fl*uLv[r]*vA.w*smoothstep(0.,.05,vU.y)*pow(1.-vU.y,vS.y>.5?.5:1.4);o=vec4(vC*a*uFade,0.);}` });
