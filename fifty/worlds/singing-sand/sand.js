// The sand: 262,144 grains per plate, pushed around by the real mode shape, piling up where the plate is still.
import * as THREE from 'three';
import { noise } from '/shared/glsl.js';
import { common, S, TOP, HALF } from './studio.js';
const N = 512, DN = 1024, vs = `out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene().add(quad), oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false;
export const shared = { uM: { value: null }, uTx: { value: null } };
const tile = `uniform int uN;vec2 tuv(vec2 p,int s){float c=uN==1?1.:3.;return (vec2(float(s%3),float(s/3))*step(1.5,float(uN))+p*.5+.5)/c;}`;
const field = `uniform sampler2D uTx;uniform mediump sampler2DArray uM;uniform int uLay[9],uSdf[9];float fld(vec2 p,int s){vec2 q=p*.5+.5;return uLay[s]<0?min(texture(uTx,vec2(q.x,q.y*2.-.5)).x*1.15,1.):abs(texture(uM,vec3(q,float(uLay[s]))).x);}float sdf(vec2 p,int s){return texture(uM,vec3(p*.5+.5,float(uSdf[s]))).x;}`;
export class Sand {
  constructor(R, seed) {
    this.R = R; const f = () => new THREE.WebGLRenderTarget(N, N, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }); this.a = f(); this.b = f();
    const d = () => new THREE.WebGLRenderTarget(DN, DN, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }); this.d0 = d(); this.d1 = d();
    this.u = { uP: { value: null }, uD: { value: this.d0.texture }, ...shared, uLay: { value: new Int32Array(9).fill(1) }, uSdf: { value: new Int32Array(9) }, uAmp: { value: new Float32Array(9) }, uN: { value: 1 }, dt: { value: .016 }, seed: { value: seed }, init: { value: 1 }, gust: { value: 0 }, touch: { value: new THREE.Vector4(9, 9, 0, 0) } };
    const g3 = { glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false };
    this.sim = new THREE.ShaderMaterial({ ...g3, uniforms: this.u, vertexShader: vs, fragmentShader: `precision highp float;in vec2 v;out vec4 o;${noise}${tile}${field}
      uniform sampler2D uP,uD;uniform float dt,seed,init,gust,uAmp[9];uniform vec4 touch;
      void main(){ivec2 ip=ivec2(gl_FragCoord.xy);int id=ip.y*${N}+ip.x,s=id%uN;vec4 P=texelFetch(uP,ip,0);vec3 r=hash33(vec3(vec2(ip),fract(seed)*917.)),r2=hash33(vec3(vec2(ip.yx)+31.,fract(seed*1.7)*613.));
       if(init>.5){vec2 q=r.xy*2.-1.;for(int i=0;i<5;i++){if(sdf(q,s)>-.01)q=hash22(q*517.+float(i)*9.+vec2(ip))*2.-1.;}o=vec4(q,0,0);return;}
       vec2 p=P.xy;float A=uAmp[s],u=fld(p,s);float e=.0075;vec2 g=vec2(fld(p+vec2(e,0),s)-fld(p-vec2(e,0),s),fld(p+vec2(0,e),s)-fld(p-vec2(0,e),s))/(2.*e);
       float k=A*u;float a=r.x*6.2832;vec2 j=vec2(cos(a),sin(a))*sqrt(r.y);float go=step(r.z,clamp(k*3.,0.,1.));
       p+=j*k*go*.052*sqrt(dt*60.);p-=g*u*A*go*dt*.11;if(uLay[s]<0&&u>.12)p-=g/(length(g)+1e-4)*A*dt*(.16+.42*r2.y)*smoothstep(.12,.6,u);p+=j*gust*.03;
       float D=texture(uD,tuv(p,s)).x;float q=3./float(${DN});vec2 gd=vec2(texture(uD,tuv(p+vec2(q,0),s)).x-texture(uD,tuv(p-vec2(q,0),s)).x,texture(uD,tuv(p+vec2(0,q),s)).x-texture(uD,tuv(p-vec2(0,q),s)).x);
       float cap=uN==1?2.6:1.6;p-=gd*step(cap,D)*(.10+.9*r2.x)*.00055*min(1.,A*2.+gust);
       vec2 tv=p-touch.xy;float tl=length(tv);p+=normalize(tv+1e-4)*touch.z*smoothstep(.22,0.,tl)*.03*r2.y;
       float h=go*k*r2.z*.10+gust*r2.z*.35+touch.z*smoothstep(.22,0.,tl)*r2.z*.3;
       if(sdf(p,s)>-.006){if(r2.x<.9)p=P.xy-(p-P.xy)*.5;else{p=r.xy*1.9-.95;}if(sdf(p,s)>-.004)p=P.xy*.985;}
       o=vec4(p,mix(P.z*.8,h,step(P.z*.8,h)),1.);}` });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * N * 3), 3)); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.splat = new THREE.Points(geo, new THREE.ShaderMaterial({ ...g3, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: this.u, vertexShader: `uniform sampler2D uP;${tile}void main(){vec4 P=texelFetch(uP,ivec2(gl_VertexID%${N},gl_VertexID/${N}),0);gl_Position=vec4(tuv(P.xy,gl_VertexID%uN)*2.-1.,0.,1.);gl_PointSize=1.;}`, fragmentShader: `out vec4 o;void main(){o=vec4(1,0,0,1);}` })); this.splat.frustumCulled = false; this.ss = new THREE.Scene().add(this.splat);
    this.blur = new THREE.ShaderMaterial({ ...g3, uniforms: { T: { value: null }, d: { value: new THREE.Vector2() } }, vertexShader: vs, fragmentShader: `in vec2 v;out vec4 o;uniform sampler2D T;uniform vec2 d;void main(){float s=0.;for(int i=-3;i<=3;i++)s+=texture(T,v+d*float(i)).x*(i==0?.22:abs(i)==1?.19:abs(i)==2?.13:.07);o=vec4(s);}` });
    this.look = { uP: this.u.uP, uD: this.u.uD, uN: this.u.uN, ...S, uC: { value: new THREE.Color('#f4e6c8') }, uC2: { value: new THREE.Color('#c99a5c') }, uPos: { value: Array.from({ length: 9 }, () => new THREE.Vector4(0, 0, 0, HALF)) }, uRot: { value: 0 }, uPx: { value: 900 }, uR: { value: .021 }, uGl: { value: 0 } };
    this.pts = new THREE.Points(geo, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.look, vertexShader: `uniform sampler2D uP,uD;uniform vec4 uPos[9];uniform float uRot,uPx,uR;uniform vec3 uC,uC2;out vec3 vC,vW;out vec4 vK;flat out vec3 vR;${noise}${tile}
      void main(){ivec2 ip=ivec2(gl_VertexID%${N},gl_VertexID/${N});vec4 P=texelFetch(uP,ip,0);int s=gl_VertexID%uN;vec3 r=hash33(vec3(vec2(ip),3.));float D=texture(uD,tuv(P.xy,s)).x;vec4 q=uPos[s];float cr=cos(uRot),sr=sin(uRot);vec2 x=mat2(cr,-sr,sr,cr)*vec2(P.x,-P.y)*q.w;
       float pile=min(D*.024,.17)*(.15+.85*r.x);float R=uR*(.62+.8*r.y*r.y+.12*r.z);vec3 w=vec3(q.x+x.x,${TOP}+R*.8+pile+P.z*q.w*.9,q.z+x.y);vec4 m=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*m;gl_PointSize=max(1.15,2.*R*uPx*projectionMatrix[1][1]*.5/-m.z);
       float Dl=0.;vec2 ld=vec2(uLx,uLz)/q.w;for(int i=1;i<4;i++){vec2 o2=mat2(cr,sr,-sr,cr)*ld;Dl=max(Dl,min(texture(uD,tuv(P.xy+vec2(o2.x,-o2.y)*float(i)*.05,s)).x*.024,.17)-float(i)*.035);}
       float oc=smoothstep(-.02,.06,Dl-pile);vK=vec4(1.-oc,clamp(pile/max(min(D*.024,.17),.01),0.,1.),R,P.z);vC=mix(uC,uC2,r.z*r.z*.7)*(.78+.36*r.x);vec3 r4=hash33(vec3(vec2(ip),8.));if(r4.x>.965)vC=mix(uC2,vec3(.20,.11,.06),r4.y);vW=w;vR=r*6.28;}`.replace('uLx', '-.62').replace('uLz', '-.50'), fragmentShader: `in vec3 vC,vW;in vec4 vK;flat in vec3 vR;out vec4 o;uniform float uGl;${common}
      void main(){vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;float sz=1./max(fwidth(q.x),1e-4);float d=dot(q,q);float fa=smoothstep(8.,22.,sz);float an=atan(q.y,q.x);float ed=1.-fa*(.12+.12*sin(an*3.+vR.x)+.08*sin(an*5.+vR.y));if(d>ed*ed)discard;vec3 n=vec3(q,sqrt(max(0.,1.-d)));
       if(fa>0.){vec3 bn=n;float m=-1.;for(int i=0;i<7;i++){vec3 f=normalize(hash33(vec3(float(i)*3.1,vR.xy))*2.-1.+vec3(0,0,.55));float t=dot(n,f);if(t>m){m=t;bn=f;}}n=normalize(mix(n,bn,.88*fa));}
       vec3 N=normalize(n.x*vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])+n.y*vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1])+n.z*vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]));vec3 V=normalize(cameraPosition-vW);
       float nl=dot(N,uL),w=max(0.,nl*.75+.25);float s=vK.x*shadow(vW+vec3(0,.02,0),1.);float ao=mix(.42,1.,vK.y);vec3 am=mix(uBg*.5,vec3(.60,.60,.63),N.y*.5+.5)*.8*ao;vec3 k=vC*(am+vec3(3.0,2.85,2.6)*w*s);
       vec3 H=normalize(uL+V);k+=fa*s*pow(max(dot(N,H),0.),90.)*5.+fa*env(reflect(-V,N))*(.05+.5*pow(1.-max(dot(N,V),0.),5.))*ao;k+=fa*vC*vC*pow(max(dot(-V,uL)*.5+.5,0.),2.)*.6*(1.-d)*s;o=vec4(k,1.);}` })); this.pts.frustumCulled = false;
  }
  pass(m, t) { quad.material = m; this.R.setRenderTarget(t); this.R.render(sc, oc); }
  reset() { this.u.init.value = 1; this.u.seed.value = Math.random(); this.u.uP.value = this.a.texture; this.pass(this.sim, this.b); [this.a, this.b] = [this.b, this.a]; this.u.init.value = 0; this.density(); }
  density() { this.u.uP.value = this.a.texture; this.R.setRenderTarget(this.d1); this.R.setClearColor(0, 0); this.R.clear(); this.R.render(this.ss, oc); const b = this.blur.uniforms, q = 1 / DN; b.T.value = this.d1.texture; b.d.value.set(q, 0); this.pass(this.blur, this.d0x ??= this.d0.clone()); b.T.value = this.d0x.texture; b.d.value.set(0, q); this.pass(this.blur, this.d0); }
  step(dt) { this.u.dt.value = dt; this.u.seed.value = Math.random(); this.u.uP.value = this.a.texture; this.pass(this.sim, this.b); [this.a, this.b] = [this.b, this.a]; this.density(); }
}
export const plateMat = look => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...S, uM: shared.uM, uD: { value: null }, uSdf: { value: 0 }, uN: { value: 1 }, uSlot: { value: 0 }, uHas: { value: 1 }, uMet: { value: new THREE.Color(look.c) }, uRo: { value: look.r ?? .2 }, uKind: { value: look.kind ?? 0 }, uBr: { value: look.br ?? 0 }, uSz: { value: look.sz ?? HALF } }, vertexShader: `in vec2 aQ;in float aTop;out vec3 vP,vN;out vec2 vQ;out float vT;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vQ=aQ;vT=aTop;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `in vec3 vP,vN;in vec2 vQ;in float vT;out vec4 o;${common}${tile}uniform mediump sampler2DArray uM;uniform sampler2D uD;uniform int uSdf,uSlot,uKind,uBr;uniform vec3 uMet;uniform float uRo,uHas,uSz;
 void main(){vec3 N=normalize(gl_FrontFacing?vN:-vN),V=normalize(cameraPosition-vP);vec2 p=vQ;float r=length(p),e=texture(uM,vec3(p*.5+.5,float(uSdf))).x;vec3 c=uMet;float fine=smoothstep(30.,9.,length(cameraPosition-vP));
 float sh=shadow(vP+N*.03,1.);float nl=max(dot(N,uL),0.);vec3 k;float occ=0.,dust=0.;
 if(vT>.5&&uHas>.5){vec2 ld=vec2(-.62,.50)/uSz;float ro=0.;mat2 im=mat2(1);float m=0.;for(int i=0;i<5;i++)m=max(m,(min(texture(uD,tuv(p+ld*(float(i)*.045+.004),uSlot)).x*.024,.17)-float(i)*.03)*16.);occ=clamp(m,0.,.82);dust=min(texture(uD,tuv(p,uSlot)).x*.35,1.);}
 vec2 wp=p*uSz;
 if(uKind==1){ // varnished spruce and maple
  float g=abs(p.x+.012*vnoise(p*vec2(3.,9.)))*46.;float l=fract(g);float gr=smoothstep(.0,.7,l)*smoothstep(1.,.82,l);float fl=vnoise(vec2(p.y*26.+sin(p.x*9.)*1.2,p.x*3.));c*=mix(.62,1.05,gr*.7+.3*vnoise(wp*30.))*(.8+.45*fl);c*=1.-.35*smoothstep(.1,.0,abs(p.x)*9.)*.4;float pf=abs(e+.055);c=mix(vec3(.03,.018,.01),c,smoothstep(.004,.007,abs(pf-.006)));c*=mix(1.,.55,smoothstep(-.14,0.,e));
  vec3 R=reflect(-V,N);vec3 ev=vec3(0);for(int i=0;i<6;i++){vec3 j=hash33(vec3(gl_FragCoord.xy,float(i)))-.5;ev+=env(normalize(R+j*.10));}ev/=6.;float F=.045+.955*pow(1.-max(dot(N,V),0.),5.);vec3 am=mix(uBg*.4,vec3(.55),N.y*.5+.5);k=c*(am+vec3(3.1,2.95,2.7)*nl*sh*(1.-occ))+ev*F*(1.-occ*.6);
 }else if(uKind==2){ // enamel
  vec3 R=reflect(-V,N);float F=.045+.955*pow(1.-max(dot(N,V),0.),5.);vec3 ev=vec3(0);for(int i=0;i<4;i++)ev+=env(normalize(R+(hash33(vec3(gl_FragCoord.xy,float(i)))-.5)*.05))*.25;float sp=vnoise(wp*70.);c*=1.-.5*smoothstep(.90,.97,sp)*.5;c=mix(c,vec3(.02),smoothstep(-.022,-.017,e)*step(.5,vT));vec3 am=mix(uBg*.4,vec3(.6),N.y*.5+.5);k=c*(am+vec3(3.1,2.95,2.7)*nl*sh*(1.-occ))+ev*F*(1.-occ*.6);
 }else{vec2 bd=uBr==1?normalize(vec2(-p.y,p.x)+1e-4):uBr==2?normalize(vec2(1.,.35)):vec2(1.,0.);float co=uBr==1?r*uSz:dot(wp,vec2(-bd.y,bd.x));float al=uBr==1?atan(p.y,p.x)*1.3:dot(wp,bd)*.4;float sc=vnoise(vec2(co*95.,al*2.))*.6+vnoise(vec2(co*31.,al*3.+7.))*.4;vec3 B=vec3(-bd.y,0.,-bd.x),T=vec3(bd.x,0,-bd.y);if(vT<.5){B=normalize(cross(N,vec3(0,1,0)));}
  vec3 ev=vec3(0);vec3 R0=reflect(-V,N);for(int i=0;i<10;i++){float j=(float(i)+ign(gl_FragCoord.xy))/10.-.5;vec3 n=normalize(N+B*(j*uRo*.75+(sc-.5)*.085*fine)+T*(ign(gl_FragCoord.yx+float(i)*5.)-.5)*.03);ev+=env(reflect(-V,n));}ev/=10.;
  float sw=fbm(wp*.55+3.);c*=.86+.22*sw;c*=mix(1.,.85+.3*sc,.8*fine);float sm=smoothstep(.52,.75,fbm(wp*1.1+vec2(4.,9.)));ev=mix(ev,env(N)*.8+.1,sm*.18);vec2 hb=normalize((uL+V).xz);vec3 H=normalize(uL+V);float tb=dot(H,B),tt=dot(H,T),nh=max(dot(N,H),0.);float sp=exp(-((tb*tb)/(uRo*uRo*.5)+(tt*tt)/.004)/max(nh*nh,.01));
  float fr=pow(1.-max(dot(N,V),0.),5.);vec3 F=c+(1.-c)*fr;k=F*ev*(1.-occ*.72)+F*sp*1.6*nl*sh*(1.-occ)+c*.10*nl*sh;k*=1.+.35*smoothstep(.016,.008,abs(e+.013))*vT;}
 k=mix(k,vec3(.8,.72,.56)*(.5+1.6*nl*sh*(1.-occ)),dust*.16*(uKind==2?0.:1.));if(any(isnan(k))||any(isinf(k)))k=uMet*.4;o=vec4(k,1.);}` });
