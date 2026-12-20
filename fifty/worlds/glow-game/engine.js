// The dark, and up to twelve small lights in it.
import * as THREE from 'three';
import { noise, dither } from '/shared/glsl.js';
import { dpr, coarse } from '/shared/kit.js';
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), NL = 12;
export const canvas = document.getElementById('gl');
export const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setClearColor(0, 1);
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
export const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .05, 600), mcam = new THREE.PerspectiveCamera();
const arr = (n, f) => Array.from({ length: n }, f);
export const G = { uT: { value: 0 }, uLP: { value: arr(NL, () => V(0, -50, 0)) }, uLC: { value: arr(NL, () => V()) }, uCap: { value: arr(8, () => new THREE.Vector4(0, 0, 0, 0)) }, uDawn: { value: 0 }, uFog: { value: .022 }, uPass: { value: 0 }, uFocus: { value: V() }, uPond: { value: new THREE.Vector4(34, -3.2, 9, 4.6) }, uBeam: { value: V() }, uBeamP: { value: V(0, .68, 0) }, uBeamD: { value: V(0, 0, 1) }, uStar: { value: 1 } };
export const lib = noise + /* glsl */`
#define NL ${NL}
uniform float uT,uDawn,uFog,uStar;uniform vec3 uLP[NL],uLC[NL],uFocus,uBeam,uBeamP,uBeamD;uniform vec4 uCap[8],uPond;uniform int uPass;
// long shadows: a person is a soft upright capsule
float capsh(vec3 P,vec3 L){float s=1.;for(int i=0;i<8;i++){vec4 c=uCap[i];if(c.w<.01)continue;vec2 d=L.xz-P.xz;float t=clamp(dot(c.xz-P.xz,d)/max(dot(d,d),1e-4),0.,1.);float y=mix(P.y,L.y,t);float r=length(P.xz+d*t-c.xz);float w=.17*(y>c.y+1.35?.55:1.)*(y<c.y+.75?.7:1.);float h=smoothstep(c.y+1.9,c.y+1.75,y)*smoothstep(-.2,0.,y-c.y);s*=1.-c.w*h*(1.-smoothstep(w*.75,w*1.35+t*(1.-t)*.35,r))*step(.004,t)*step(t,.985);}return s;}
float pond(vec2 p){vec2 q=(p-uPond.xy)/uPond.zw;return length(q)+.16*(vnoise(p*.9)-.5)+.07*(vnoise(p*3.1)-.5);}
vec3 beam(vec3 P){vec3 d=P-uBeamP;float l=length(d);d/=max(l,.01);float a=dot(d,uBeamD);return uBeam*smoothstep(.86,.985,a)*(26./(l*l+6.));}
vec3 amb(vec3 N){return mix(vec3(.0011,.0015,.0024),vec3(.03,.036,.05),uDawn)*(.6+.4*N.y);}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(vec3(.0052,.0058,.0085),vec3(.0012,.0017,.0034),smoothstep(0.,.5,y));float az=atan(d.x,-d.z);
 c+=vec3(.022,.0115,.0045)*exp(-y*9.)*(.35+exp(-pow((az+.25)*1.5,2.)));
 c=mix(c,mix(vec3(.2,.105,.085),vec3(.028,.045,.1),smoothstep(0.,.45,y))*(.35+.9*exp(-y*2.5)),uDawn*.62);
 vec2 g=vec2(az*9.,asin(clamp(d.y,-1.,1.))*9.);float st=0.;for(int k=0;k<3;k++){float f=k==0?2.1:k==1?5.2:11.;vec3 q=d*f*9.;vec3 i=floor(q);vec3 h=hash33(i+float(k)*9.);vec3 e=q-i-.2-.6*h;float m=pow(h.x,k==0?5.:3.)*(k==0?1.:k==1?.4:.16);st+=m*smoothstep(.0055*f+.02,0.,length(e))*(.72+.28*sin(uT*(1.+h.y*3.)+h.z*40.))*step(.5,h.z);}
 float mw=fbm(d*vec3(3.,3.,3.)+vec3(0,d.x*1.4,0));c+=vec3(.0042,.0048,.0078)*1.5*smoothstep(.42,.8,mw)*exp(-pow((d.x*.6+d.y*.8-.55)*2.6,2.))*3.;
 return c+vec3(1.,.95,.86)*st*2.1*smoothstep(.03,.2,d.y)*(1.-uDawn*.75)*uStar;}
vec3 fogc(vec3 c,vec3 P){float l=length(P-cameraPosition);return mix(mix(vec3(.0022,.0026,.004),vec3(.05,.04,.045),uDawn*.7),c,exp(-l*uFog));}
vec3 lit(vec3 P,vec3 N,vec3 V,vec3 alb,float rough,float trans,float shs){vec3 o=alb*amb(N);float sh=rough*rough;for(int i=0;i<NL;i++){if(uLC[i].x+uLC[i].y+uLC[i].z<.0005)continue;vec3 L=uLP[i]-P;float d2=dot(L,L);L/=sqrt(d2);vec3 E=uLC[i]/(d2+.06);if(shs>.5)E*=capsh(P,uLP[i]);float nl=dot(N,L);vec3 H=normalize(L+V);float nh=max(dot(N,H),0.),q=nh*nh*(sh*sh-1.)+1.,F=.04+.96*pow(1.-max(dot(V,H),0.),5.);o+=E*(alb*(max(nl,0.)+trans*max(-nl+.25,0.)*.6)+max(nl,0.)*F*sh*sh/(q*q)*.22/max(.1,max(dot(N,V),0.)*max(nl,.1)+.05));}
 vec3 B=beam(P);vec3 bl=normalize(uBeamP-P);o+=alb*B*max(dot(N,bl)+trans*.3,0.);return o;}
`;
export function mk(o) {
  return new THREE.ShaderMaterial({ uniforms: { ...G, ...(o.u || {}) }, side: o.side ?? THREE.FrontSide, transparent: !!o.add, depthWrite: !o.add, blending: o.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: lib + /* glsl */`#ifdef USE_SKINNING
uniform highp sampler2D boneTexture;uniform mat4 bindMatrix,bindMatrixInverse;
mat4 bone(float i){int s=textureSize(boneTexture,0).x,j=int(i)*4,x=j%s,y=j/s;return mat4(texelFetch(boneTexture,ivec2(x,y),0),texelFetch(boneTexture,ivec2(x+1,y),0),texelFetch(boneTexture,ivec2(x+2,y),0),texelFetch(boneTexture,ivec2(x+3,y),0));}
#endif
${o.rest ? 'attribute vec3 rest;' : ''}${o.attr || ''}varying vec3 vP,vN,vO;varying vec2 vU;varying vec4 vI;
void main(){vec3 p=position,n=normal;vU=uv;vI=vec4(0);vO=${o.rest ? 'rest' : 'position'};
#ifdef USE_SKINNING
mat4 s=bindMatrixInverse*(bone(skinIndex.x)*skinWeight.x+bone(skinIndex.y)*skinWeight.y+bone(skinIndex.z)*skinWeight.z+bone(skinIndex.w)*skinWeight.w)*bindMatrix;p=(s*vec4(p,1.)).xyz;n=mat3(s)*n;
#endif
mat4 M=modelMatrix;
#ifdef USE_INSTANCING
M=M*instanceMatrix;
#endif
vec4 w=M*vec4(p,1.);n=mat3(M)*n;${o.vert || ''}
vP=w.xyz;vN=normalize(n);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: lib + /* glsl */`varying vec3 vP,vN,vO;varying vec2 vU;varying vec4 vI;${o.fpar || ''}
void main(){if(uPass==2&&vP.y<0.)discard;vec3 N=normalize(vN);${o.side === THREE.DoubleSide ? 'if(!gl_FrontFacing)N=-N;' : ''}vec3 V=normalize(cameraPosition-vP);vec3 alb=vec3(.5),emi=vec3(0);float rough=.5,trans=0.;
{${o.frag}}
gl_FragColor=vec4(fogc(lit(vP,N,V,alb,rough,trans,${o.shadow ? '1.' : '0.'})+emi,vP),1.);}` });
}
const fsS = new THREE.Scene(), fsC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsM = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))); fsM.frustumCulled = false; fsS.add(fsM);
const fs = (frag, u = {}, o = {}) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vU;' + frag, ...o });
const pass = (m, t) => { fsM.material = m; R.setRenderTarget(t); R.render(fsS, fsC); };
const dome = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 20), new THREE.ShaderMaterial({ uniforms: G, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}', fragmentShader: lib + /* glsl */`varying vec3 d;void main(){vec3 n=normalize(d);vec3 c=sky(n);float az=atan(n.x,-n.z),e=n.y;
 // far hills, a town, and a highway with somewhere to be
 float h=.018+.022*vnoise(vec2(az*3.,1.))+.012*vnoise(vec2(az*11.,4.))+.003*vnoise(vec2(az*90.,4.));float m=smoothstep(h+.0012,h,e);c=mix(c,vec3(.0015,.0018,.0026)+uDawn*vec3(.014,.015,.02),m);
 for(int k=0;k<2;k++){float f=k==0?170.:90.;vec2 q=vec2(az*f,e*f*1.4);vec2 i=floor(q);vec2 r=hash22(i+float(k)*7.);float on=step(.8,r.x)*step(i.y,f*.02)*step(0.,i.y)*exp(-pow((az+.25)*2.2,2.));c+=on*smoothstep(.2,.0,length(q-i-.3-.4*r))*mix(vec3(1.,.55,.2),vec3(.8,.9,1.),step(.8,r.y))*(.16+.5*r.y*r.y)*(.85+.15*sin(uT*3.*r.x+r.y*50.));}
 float hy=.0155+.004*sin(az*2.);for(int k=0;k<2;k++){float s=k==0?1.:-1.;float x=az*62.+s*uT*.42;float i=floor(x);float r=hash11(i+float(k)*77.);vec2 q=vec2((fract(x)-.2-.6*r)/62.,e-hy-float(k)*.0022);float l=smoothstep(.0021,0.,length(q*vec2(1.,1.5)))*step(.45,r);c+=l*(k==0?vec3(1.5,1.35,1.05):vec3(1.2,.08,.03));}
 gl_FragColor=vec4(c,1.);}` })); dome.frustumCulled = false; dome.renderOrder = -9; scene.add(dome);
let main, mir, bl = []; export const size = { w: 1, h: 1 }, mirror = { value: null }, mirM = { value: new THREE.Matrix4() }, wet = { on: false };
const down = fs(`uniform sampler2D t;uniform vec2 e;void main(){vec3 c=texture2D(t,vU).rgb*4.;c+=texture2D(t,vU+e).rgb+texture2D(t,vU-e).rgb+texture2D(t,vU+vec2(e.x,-e.y)).rgb+texture2D(t,vU+vec2(-e.x,e.y)).rgb;gl_FragColor=vec4(min(c/8.,vec3(30.)),1.);}`, { t: { value: null }, e: { value: new THREE.Vector2() } });
const up = fs(`uniform sampler2D t;uniform vec2 e;void main(){vec3 c=vec3(0);for(int y=-1;y<2;y++)for(int x=-1;x<2;x++)c+=texture2D(t,vU+e*vec2(x,y)).rgb*(x==0?2.:1.)*(y==0?2.:1.);gl_FragColor=vec4(c/16.*.85,1.);}`, { t: { value: null }, e: { value: new THREE.Vector2() } }, { blending: THREE.AdditiveBlending, transparent: true });
export const P = { uMist: { value: 1 }, uBloom: { value: 1 }, uExp: { value: 1 } };
const comp = fs(`${lib}${dither}uniform sampler2D t,z,b;uniform mat4 iVP;uniform float uMist,uBloom,uExp;uniform vec3 cp;
float scat(vec3 o,vec3 d,float l,vec3 p){vec3 q=o-p;float b=dot(d,q),c=1./sqrt(max(dot(q,q)-b*b,.035));return c*(atan((l+b)*c)-atan(b*c));}
void main(){vec3 c=texture2D(t,vU).rgb;float d=texture2D(z,vU).r;vec4 w=iVP*vec4(vec3(vU,d)*2.-1.,1.);vec3 wp=w.xyz/w.w,v=wp-cp;float l=min(length(v),70.);v=normalize(v);float n=1.;if(uMist>0.)n=.5+1.*fbm(vec3(v.xy*3.2+cp.x*.1,uT*.07)+vec3(uT*.02,0.,0.));
 vec3 s=vec3(0);for(int i=0;i<NL;i++)if(uLC[i].x+uLC[i].y+uLC[i].z>.0005)s+=uLC[i]*scat(cp,v,l,uLP[i]);c+=s*vec3(1.,.8,.58)*.0029*uMist*n;
 if(uBeam.x>0.)for(int i=0;i<18;i++){float f=(float(i)+fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))))/18.*min(l,26.);vec3 q=cp+v*f;c+=beam(q)*.0009*min(l,26.)*(.4+.9*vnoise(q*1.3+vec3(uT*.25,0.,0.)))*uMist*exp(-q.y*.35);}
 c+=texture2D(b,vU).rgb*.052*uBloom;c*=uExp;vec2 q=vU-.5;c*=1.-dot(q,q)*.5;c=1.-exp(-c*1.5);float g=dot(c,vec3(.3,.59,.11));c=mix(vec3(g),c,1.08);c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(hash12(gl_FragCoord.xy+fract(uT)*91.)-.5)*.018;gl_FragColor=vec4(dither(c,gl_FragCoord.xy),1.);}`, { ...G, ...P, t: { value: null }, z: { value: null }, b: { value: null }, iVP: { value: new THREE.Matrix4() }, cp: { value: V() } });
export const Q = { v: 1 }; export function resize() { const d = dpr(1.5), w = innerWidth, h = innerHeight, W = Math.round(w * d * Q.v), H = Math.round(h * d * Q.v); R.setPixelRatio(d); R.setSize(w, h, false); Object.assign(size, { w, h }); for (const t of [main, mir, ...bl]) t?.dispose(); main?.depthTexture?.dispose(); main = rt(W, H, { depthBuffer: true, samples: 4, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType) }); mir = rt(W >> 1, H >> 1, { depthBuffer: true }); mirror.value = mir.texture; bl = []; for (let i = 1; i < 8; i++) bl.push(rt(Math.max(2, W >> i), Math.max(2, H >> i))); cam.aspect = w / h; }
const d3 = V(), M4 = new THREE.Matrix4(); export const hideInMirror = [];
export function frame() {
  cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  if (wet.on) { mcam.copy(cam, false); mcam.position.y = -cam.position.y; cam.getWorldDirection(d3); d3.y *= -1; mcam.up.set(0, 1, 0); mcam.lookAt(d3.add(mcam.position)); mcam.updateMatrixWorld(); mcam.projectionMatrix.copy(cam.projectionMatrix); mirM.value.multiplyMatrices(mcam.projectionMatrix, mcam.matrixWorldInverse); G.uPass.value = 2; for (const o of hideInMirror) o.visible = false; const s = mirror.value; mirror.value = null; R.setRenderTarget(mir); R.render(scene, mcam); mirror.value = s; for (const o of hideInMirror) o.visible = true; G.uPass.value = 0; }
  R.setRenderTarget(main); R.render(scene, cam); let src = main.texture; for (const t of bl) { down.uniforms.t.value = src; down.uniforms.e.value.set(1 / t.width, 1 / t.height); pass(down, t); src = t.texture; }
  R.autoClear = false; for (let i = bl.length - 1; i > 0; i--) { up.uniforms.t.value = bl[i].texture; up.uniforms.e.value.set(1 / bl[i].width, 1 / bl[i].height); pass(up, bl[i - 1]); } R.autoClear = true;
  const u = comp.uniforms; u.t.value = main.texture; u.z.value = main.depthTexture; u.b.value = bl[0].texture; u.cp.value.copy(cam.position); u.iVP.value.copy(M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).invert(); pass(comp, null);
}
