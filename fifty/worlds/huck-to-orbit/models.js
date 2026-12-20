// Everything solid. One lit shader for all of it, fed by the same atmosphere as the sky.
import * as THREE from 'three';
import * as BGU from 'three/addons/utils/BufferGeometryUtils.js';
import { noise } from '/shared/glsl.js';
import { rng, clamp, lerp, smooth, coarse } from '/shared/kit.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const L = { // shared lighting uniforms
  uSunDir: { value: V(0, 0, -1) }, uSunCol: { value: V(0, 0, 0) }, uZen: { value: V(0, 0, 0) }, uHorS: { value: V(0, 0, 0) }, uHorA: { value: V(0, 0, 0) }, uGnd: { value: V(0, 0, 0) },
  uLamp: { value: [V(0, 0, 0), V(0, 0, 0), V(0, 0, 0), V(0, 0, 0)] }, uLampI: { value: 0 }, uFogD: { value: 0 }, uT: { value: 0 }, uOrg: { value: V(0, 0, 0) }, uAur: { value: 0 }, uHeat: { value: 0 },
};
const litV = /* glsl */`
varying vec3 vObj,vN,vRel,vCol; varying vec2 vUv; varying float vId; uniform vec3 uOrg; uniform float uT;
#ifdef ADIM
attribute vec3 aDim;
#endif
attribute vec4 aW;
void main(){ vec3 p=position,n=normal; vUv=uv; vId=0.; vCol=vec3(1);
#ifdef USE_COLOR
 vCol=color;
#endif
#ifdef USE_INSTANCING_COLOR
 vCol*=instanceColor;
#endif
#ifdef USE_INSTANCING
 vId=fract(float(gl_InstanceID)*.61803+.13);
#endif
 { VERT }
 vObj=p;
#ifdef ADIM
 vObj=p*aDim;
#endif
 vec4 q=vec4(p,1.);
#ifdef USE_INSTANCING
 q=instanceMatrix*q; mat3 im=mat3(instanceMatrix); n=im*(n/vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2])));
#endif
 vec4 w=modelMatrix*q; vN=normalize(mat3(modelMatrix)*n); vRel=w.xyz-cameraPosition; gl_Position=projectionMatrix*viewMatrix*w; }`;
export const litLib = noise + /* glsl */`
varying vec3 vObj,vN,vRel,vCol; varying vec2 vUv; varying float vId; uniform float uT,uLampI,uFogD,uAur,uHeat; uniform vec3 uSunDir,uSunCol,uZen,uHorS,uHorA,uGnd,uLamp[4],uOrg;
vec3 env(vec3 d,float r){ float s=.5+.5*dot(normalize(d.xz+1e-4),normalize(uSunDir.xz)); vec3 hz=mix(uHorA,uHorS,pow(s,mix(3.,1.2,r))); float w=mix(.02,.5,r); vec3 up=mix(hz,uZen,pow(smoothstep(0.,1.,d.y+ .1*r),.55)); return mix(uGnd,up,smoothstep(-w,w,d.y)); }
float ggx(float nh,float a){float a2=a*a;float k=nh*nh*(a2-1.)+1.;return a2/(3.14159*k*k+1e-6);}
vec3 shade(vec3 alb,vec3 N,vec3 Vw,float rough,float metal,float trans,float ao){
 vec3 F0=mix(vec3(.04),alb,metal); float nv=max(dot(N,Vw),.02),a=rough*rough; vec3 F=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.); vec3 df=alb*(1.-metal);
 vec3 R=reflect(-Vw,N); vec3 am=env(N,1.)*.6+(uZen+uHorS*.5+uHorA*.5)*.28; vec3 c=(df*am*1.35+env(R,rough)*F*(1.-.35*rough))*ao;
 float nl=dot(N,uSunDir); vec3 H=normalize(uSunDir+Vw); float nh=max(dot(N,H),0.); vec3 Fs=F0+(1.-F0)*pow(1.-max(dot(Vw,H),0.),5.);
 c+=uSunCol*(df*(max(nl,0.)+trans*max(-nl*.8+.2,0.))+min(ggx(nh,max(a,.02))*Fs*.25/max(nv,.12),vec3(14.))*max(nl,0.));
 if(uLampI>0.)for(int i=0;i<4;i++){ vec3 l=uLamp[i]-vRel; float d2=dot(l,l); l/=sqrt(d2); float at=uLampI/(d2+60.); float n2=dot(N,l); vec3 h=normalize(l+Vw); c+=vec3(1.,.95,.86)*at*(df*(max(n2,0.)+trans*max(-n2*.8+.15,0.))+min(ggx(max(dot(N,h),0.),max(a,.06))*F0*.25/max(nv,.15),vec3(9.))*max(n2,0.)); }
 c+=uAur*(df*.16+F*.9*smoothstep(-.2,.3,R.y)*smoothstep(.7,.3,R.y))*vec3(.14,1.,.45)*(.25+.75*max(-R.z,0.));
 return c; }
vec3 bump(vec3 N,float h,float k){ vec3 dx=dFdx(vRel),dy=dFdy(vRel); float a=dFdx(h),b=dFdy(h); vec3 r1=cross(dy,N),r2=cross(N,dx); float det=dot(dx,r1); vec3 g=sign(det)*(a*r1+b*r2); vec3 q=abs(det)*N-k*g; float l=dot(q,q); return l>1e-24&&l<1e24?q/sqrt(l):N; }
vec3 fog(vec3 c){ float d=length(vRel); vec3 v=vRel/d; return mix(c,env(vec3(v.x,max(v.y,.02),v.z),.4)*.8,1.-exp(-d*uFogD)); }
`;
export function lit(o = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...L, ...(o.uniforms || {}) }, side: o.side ?? THREE.FrontSide, vertexColors: !!o.vertexColors, transparent: !!o.transparent, depthWrite: o.depthWrite ?? true, defines: o.defines || {},
    vertexShader: litV.replace('{ VERT }', '{' + (o.vert || '') + '}').replace('void main', (o.vertPre || '') + '\nvoid main'),
    fragmentShader: litLib + (o.pre || '') + /* glsl */`
 void main(){ vec3 N=normalize(vN); vec3 Vw=-normalize(vRel); if(dot(N,Vw)<0.&&${o.side === THREE.DoubleSide ? 'true' : 'false'})N=-N; vec3 alb=vCol*vec3(${(o.color || [1, 1, 1]).map(x => x.toFixed(3))}); float rough=${(o.rough ?? .6).toFixed(3)},metal=${(o.metal ?? 0).toFixed(3)},trans=${(o.trans ?? 0).toFixed(3)},ao=1.,alpha=1.; vec3 em=vec3(0);
 ${o.frag || ''}
 vec3 c=shade(alb,N,Vw,rough,metal,trans,ao)+em; c=${o.nofog ? 'c' : 'fog(c)'}; if(!(dot(c,c)<1e7))c=vec3(0.); gl_FragColor=vec4(max(c,0.),clamp(alpha,0.,1.)); }` });
  return m;
}
const paint = (g, c, f) => { const n = g.attributes.position.count, a = new Float32Array(n * 3), p = g.attributes.position; for (let i = 0; i < n; i++) { const k = f ? f(p.getX(i), p.getY(i), p.getZ(i)) : c; a.set(k, i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const merge = gs => BGU.mergeGeometries(gs.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); if (!g.attributes.color) paint(g, [1, 1, 1]); return g; }));
const box = (w, h, d, x = 0, y = 0, z = 0, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c || [1, 1, 1]);
const cyl = (a, b, h, s, x = 0, y = 0, z = 0, c) => paint(new THREE.CylinderGeometry(a, b, h, s).translate(x, y, z), c || [1, 1, 1]);
/** sweep circles (with per-ring x/y squash) along points */
function tube(pts, rad, seg = 12, colorAt) {
  const P = [], N = [], U = [], C = [], I = [], n = pts.length; let up = V(0, 1, 0);
  for (let i = 0; i < n; i++) {
    const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(), s = V(0, 0, 0).crossVectors(up, t).normalize(), u = V(0, 0, 0).crossVectors(t, s), r = [].concat(rad[i]), rx = r[0], ry = r[1] ?? r[0];
    for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2, c = Math.cos(a), k = Math.sin(a), q = pts[i].clone().addScaledVector(s, c * rx).addScaledVector(u, k * ry); P.push(q.x, q.y, q.z); const nn = s.clone().multiplyScalar(c / Math.max(rx, 1e-4)).addScaledVector(u, k / Math.max(ry, 1e-4)).normalize(); N.push(nn.x, nn.y, nn.z); U.push(j / seg, i / (n - 1)); C.push(...(colorAt ? colorAt(i / (n - 1), c, k) : [1, 1, 1])); if (i < n - 1 && j < seg) { const b = i * (seg + 1) + j; I.push(b, b + 1, b + seg + 1, b + 1, b + seg + 2, b + seg + 1); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const curve = (pts, n) => new THREE.CatmullRomCurve3(pts.map(p => V(...p))).getPoints(n);
const flip = g => { const i = g.index; if (i) for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } return g; };

/* ------------------------------------------------ the disc, true size: 274 mm */
export function makeDisc() {
  const p = [[0, .0305], [.03, .0304], [.06, .0301], [.072, .0299], [.0735, .0303], [.075, .0299], [.082, .0296], [.0835, .0301], [.085, .0296], [.092, .0291], [.0935, .0297], [.095, .0291], [.102, .0284], [.1035, .029], [.105, .0282], [.113, .0268], [.121, .0243], [.128, .0205], [.1335, .015], [.1365, .0085], [.137, .003], [.1355, 0], [.1325, -.0006], [.130, .001], [.1292, .006], [.1285, .012], [.126, .0175], [.121, .0208], [.11, .0236], [.09, .0258], [.06, .0272], [.03, .0277], [0, .0278]];
  const g = new THREE.LatheGeometry(p.map(a => new THREE.Vector2(...a)).reverse(), 160); g.translate(0, -.014, 0);
  const S = 2048, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.translate(S / 2, S / 2); const u = S / 2 / .137;
  const ring = (r, w, st) => { x.beginPath(); x.arc(0, 0, r * u, 0, 7); x.lineWidth = w * u; x.strokeStyle = st; x.stroke(); };
  const arc = (txt, r, size, a0, col, sp = 0, inward) => { x.font = `800 ${size * u}px Anybody`; x.fontStretch = 'expanded'; x.fillStyle = col; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = [...txt].map(ch => x.measureText(ch).width + sp * u), tot = w.reduce((a, b) => a + b, 0); let a = a0 - (inward ? -1 : 1) * tot / 2 / (r * u); for (const [i, ch] of [...txt].entries()) { const s = (inward ? -1 : 1) * w[i] / (r * u); a += s / 2; x.save(); x.rotate(a); x.translate(0, -r * u); if (inward) x.rotate(Math.PI); x.fillText(ch, 0, 0); x.restore(); a += s / 2; } };
  x.clearRect(-S, -S, 2 * S, 2 * S);
  const gold = '#f2b01e', ink = '#16181c';
  // stamp: a horizon, a rising arc of altitude lines, one goose
  x.save(); x.beginPath(); x.arc(0, 0, .066 * u, 0, 7); x.clip(); x.fillStyle = ink; x.fillRect(-S, -S, 2 * S, 2 * S);
  x.fillStyle = gold; x.beginPath(); x.arc(0, .012 * u, .03 * u, 0, 7); x.fill();
  x.fillStyle = ink; for (let i = 0; i < 7; i++) x.fillRect(-S, (.014 + i * .0052) * u, 2 * S, (.0007 + i * .00055) * u);
  x.strokeStyle = '#f7f5ee'; for (let i = 0; i < 9; i++) { x.lineWidth = (.0016 - i * .00013) * u; x.beginPath(); x.ellipse(0, .12 * u, (.085 + i * .0105) * u, (.088 + i * .0098) * u, 0, Math.PI, 0); x.stroke(); }
  x.restore(); ring(.068, .0016, gold);
  arc('JERRY ZHU', .0965, .0205, 0, ink, .0022); arc('HIGHER THAN INTENDED', .0965, .0082, Math.PI, ink, .002, true);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { x.save(); x.rotate(s * (1.36 + i * .085)); x.fillStyle = i === 1 ? gold : ink; x.beginPath(); x.moveTo(-.002 * u, -.104 * u); x.lineTo(.006 * u, -.0965 * u); x.lineTo(-.002 * u, -.089 * u); x.lineTo(.001 * u, -.0965 * u); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true;
  const m = new THREE.Mesh(g, lit({
    nofog: true, trans: .42, rough: .34, side: THREE.DoubleSide, uniforms: { uMap: { value: t }, uMud: { value: 1 }, uSpin: { value: 0 } }, pre: `uniform sampler2D uMap; uniform float uMud,uSpin;`,
    frag: /* glsl */`float r=length(vObj.xz); vec2 uv=vObj.xz/.274+.5; uv.y=1.-uv.y; alb=vec3(.86,.86,.83);
 if(N.y*0.+vObj.y>-.004&&r<.13&&vObj.y> .0095-.02*smoothstep(.1,.13,r)){ vec4 s=texture2D(uMap,uv); alb=mix(alb,s.rgb/max(s.a,.01),s.a); if(s.a>.5&&s.r>.6&&s.b<.2){metal=.75;rough=.28;} }
 float an=atan(vObj.z,vObj.x); float sc=vnoise(vec2(an*3.,r*900.))*vnoise(vec2(an*19.,r*300.)); rough+=sc*.22; float ed=smoothstep(.126,.136,r); alb*=1.-ed*.18*vnoise(vec2(an*60.,vObj.y*900.));
 float mud=fbm(vec3(vObj.xz*26.,vObj.y*60.+3.)); float sp=smoothstep(.93,.96,vnoise(vObj.xz*420.))+smoothstep(.60-.12*ed,.66-.1*ed,mud+.12*ed); sp=clamp(sp,0.,1.)*uMud; float mh=mud; alb=mix(alb,vec3(.075,.05,.032)*(.6+mh),sp); rough=mix(rough,.55,sp); trans*=1.-sp; metal*=1.-sp;
 N=bump(N,sp*.0012+mud*sp*.002,1.); em=uHeat*vec3(1.,.28,.06)*(.25+2.2*pow(1.-max(dot(N,Vw),0.),2.))*(.7+.6*mud);` }));
  return m;
}

/* ------------------------------------------------ field */
export const POLES = [[-25, -62], [24, -62], [-29, 34], [31, 30]], PH = 23;
const streets = /* glsl */`
float ln(float x,float w,float aa){return smoothstep(w+aa,w-aa,abs(x));}
`;
export function makeGround(city = true) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 1).rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(6400, 6400, 1, 1).rotateX(-Math.PI / 2), lit({
    transparent: true, uniforms: { uCity: { value: 1 }, uPitch: { value: 1 } }, pre: streets + `uniform float uCity;`,
    frag: /* glsl */`
 vec2 p=vObj.xz; float d=length(vRel); float aa=max(d*.0011,.004); vec2 a=abs(p); alpha=smoothstep(3200.,1500.,length(p));
 float n1=fbm(p*.22),n2=d<160.?fbm(p*2.3+7.):.5,n3=d<40.?vnoise(p*23.):.5,n4=d<14.?vnoise(p*91.):.5;
 float inF=smoothstep(1.5,-1.5,max(a.x-24.,a.y-56.));
 // turf
 float str=smoothstep(-.1,.1,sin(p.y*.5236)); vec3 grass=mix(vec3(.030,.062,.018),vec3(.046,.088,.024),str)*(.7+.6*n2)*(.75+.5*n3); grass=mix(grass,vec3(.02,.034,.014)*(.6+n1),1.-inF);
 float wear=exp(-dot(p*vec2(.05,.026),p*vec2(.05,.026))); float mud=smoothstep(.475,.36,n1*.7+n2*.42-wear*.20+.04)*smoothstep(90.,50.,max(a.x*1.6,a.y)); 
 vec3 dirt=vec3(.030,.022,.016)*(.45+.9*n2)*(.6+.8*n3); alb=mix(grass,dirt,mud); rough=mix(.95,.80,mud); ao=mix(1.,.65+.35*n3,mud);
 float li=max(ln(a.x-18.5,.055,aa)*step(a.y,50.06),max(ln(a.y-50.,.055,aa),ln(a.y-32.,.055,aa))*step(a.x,18.56)); li*=.35+.65*smoothstep(.35,.6,n3*.5+n2*.6); li*=1.-mud*.7; alb=mix(alb,vec3(.62),li*inF);
 float hgt=(n2*.05+n3*.018+n4*.006)*mix(.4,1.4,mud); vec3 Ng=d<60.?bump(N,hgt,1.):N;
 float pud=smoothstep(.635,.665,mud*.55+(1.-n2)*.42-n3*.05)*mud*smoothstep(300.,60.,d);
 N=normalize(mix(Ng,N,pud));
 // streets and town
 if(inF<1.&&d<3000.){ float out1=smoothstep(70.,84.,max(a.x*1.35,a.y)); vec2 q=mat2(.966,.259,-.259,.966)*p; vec2 cs=vec2(118.,74.); vec2 ci=floor(q/cs),cf=(fract(q/cs)-.5)*cs; vec2 e=cs*.5-abs(cf); float rd=min(e.x,e.y); float road=smoothstep(4.6+aa,4.2-aa,rd)*out1; float walk=smoothstep(7.4+aa,7.-aa,rd)*out1*(1.-road);
  vec3 yard=mix(vec3(.022,.038,.016),vec3(.05,.045,.034),smoothstep(.45,.7,vnoise(p*.31)))*(.6+.8*vnoise(p*1.7)); alb=mix(alb,yard,out1); alb=mix(alb,vec3(.13),walk); alb=mix(alb,vec3(.028,.030,.034)*(.8+.4*n2),road); rough=mix(rough,.38,road); ao=mix(ao,1.,out1);
  float dash=ln(rd,.09,aa)*step(.5,fract((e.x<e.y?cf.y:cf.x)*.16)); alb=mix(alb,vec3(.5,.42,.2),dash*road*.7);
  float s1=e.x<e.y?cf.y:cf.x; float sl=(fract(s1/24.6)-.5)*24.6; float gl=exp(-(sl*sl+(rd-5.)*(rd-5.))*.016); em+=vec3(1.,.60,.26)*gl*out1*uCity*(alb*3.2+.002);
  // parking lot by the pitch
 }
 if(pud>.02){ vec3 rn=normalize(vec3((vnoise(p*7.+uT*.6)-.5)*.03,1.,(vnoise(p*7.3-uT*.5)-.5)*.03)); vec3 R=reflect(-Vw,rn); float fr=.03+.97*pow(1.-max(dot(rn,Vw),0.),4.); vec3 rc=mix(env(R,.0),uZen,.25+.6*smoothstep(.05,.45,R.y)); for(int i=0;i<4;i++){ vec3 l=normalize(uLamp[i]-vRel); vec3 rl=R; float az=length(normalize(rl.xz)-normalize(l.xz)); float el=rl.y-l.y; rc+=uLampI*.0012*vec3(1.,.93,.8)*(exp(-az*az*900.-el*el*900.)*26.+exp(-az*az*260.-el*el*14.)*1.3); }
  float ra=atan(R.x,-R.z); float tr=smoothstep(.19,.165,R.y+.06-.07*vnoise(vec2(ra*13.,1.))-.02*vnoise(vec2(ra*60.,2.))); vec3 tc=vec3(.012,.018,.007)*uLampI*.0011+uZen*.12; tc+=vec3(1.,.75,.45)*smoothstep(.62,.7,vnoise(vec2(ra*70.,3.)))*smoothstep(.0,.012,R.y)*smoothstep(.05,.03,R.y)*.5*uCity; rc=mix(rc,tc,tr); alb=mix(alb,alb*.35,pud); rough=mix(rough,.1,pud); em+=rc*fr*pud*.8; }
` }));
  m.renderOrder = -50; return m;
}
export function makeGrass() {
  const N = coarse ? 16000 : 46000, R = rng(3), blade = new THREE.BufferGeometry(), P = [], I = [], S = 4;
  for (let i = 0; i <= S; i++) { const t = i / S, w = (1 - t * t) * .5 + .01; P.push(-w, t, 0, w, t, 0); if (i < S) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  blade.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 2 ? 1 : 0), 3)); blade.setAttribute('uv', new THREE.Float32BufferAttribute(P.filter((_, i) => i % 3 < 2), 2)); blade.setIndex(I);
  const g = new THREE.InstancedBufferGeometry(); g.index = blade.index; for (const k in blade.attributes) g.setAttribute(k, blade.attributes[k]); const a = new Float32Array(N * 4), b = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { const r = Math.pow(R(), .62) * 15 + .25, th = R() * 6.2832; a.set([Math.cos(th) * r, Math.sin(th) * r - 3, R() * 6.2832, .035 + R() * .085 + (R() > .9 ? .08 : 0)], i * 4); b.set([R(), R(), R()], i * 3); }
  g.setAttribute('aG', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aR', new THREE.InstancedBufferAttribute(b, 3)); g.instanceCount = N;
  const m = new THREE.Mesh(g, lit({
    side: THREE.DoubleSide, trans: .75, rough: .34, vertPre: noise + 'attribute vec4 aG; attribute vec3 aR; varying float vH;',
    vert: /* glsl */`float cl=vnoise(aG.xy*.22*1.)*0.+fbm(aG.xy*.22); float wr=exp(-dot(aG.xy*vec2(.05,.026),aG.xy*vec2(.05,.026))); float md=smoothstep(.475,.36,cl*.7+fbm(aG.xy*2.3+7.)*.42-wr*.20+.04); float hh=aG.w*(1.-md*.94)*(1.+1.1*smoothstep(4.,1.2,length(aG.xy-vec2(0.,1.))))*(.7+.8*vnoise(aG.xy*1.3)); float t=position.y; float ca=cos(aG.z),sa=sin(aG.z); float bend=(.35+aR.x*.8)*hh+sin(uT*1.6+aG.x*1.3+aG.y*.9)*.006; vec3 q=vec3(position.x*(.0035+.004*aR.y),t*hh,t*t*bend); p=vec3(ca*q.x+sa*q.z+aG.x,q.y,-sa*q.x+ca*q.z+aG.y); n=normalize(vec3(sa,.5,ca)); vH=t; vCol=mix(vec3(.04,.085,.02),vec3(.22,.30,.07),t*.7+aR.z*.3)*(aR.y>.9?vec3(1.7,1.25,.8):vec3(1.)); vId=aR.x;`,
    pre: 'varying float vH;', frag: 'ao=.25+.75*vH; trans*=vH;' })); m.frustumCulled = false; return m;
}
export function makePoles() {
  const gs = [], lens = [];
  gs.push(cyl(.16, .3, PH, 12, 0, PH / 2, 0, [.35, .36, .38])); gs.push(box(.7, .5, .7, 0, .25, 0, [.4, .4, .38]));
  for (let i = 0; i < 26; i++) gs.push(box(.5, .03, .03, 0, 2 + i * .8, .2, [.3, .3, .32]));
  for (let r = 0; r < 3; r++) { const y = PH - .4 + r * 1.15; gs.push(box(5.6, .12, .14, 0, y, 0, [.3, .31, .33])); for (let i = 0; i < 5; i++) { const x = (i - 2) * 1.12; const h = cyl(.43, .24, .42, 20, 0, 0, 0, [.22, .23, .25]); h.rotateX(Math.PI / 2 + .42).translate(x, y - .18, .32); gs.push(h); const fin = new THREE.TorusGeometry(.44, .035, 6, 24); fin.rotateX(.42).translate(x, y - .26, .51); gs.push(paint(fin, [.5, .5, .5])); gs.push(box(.05, .34, .05, x, y - .1, .12, [.3, .3, .3])); const l = new THREE.CircleGeometry(.40, 24); l.rotateX(.42).translate(x, y - .275, .535); lens.push(l); } }
  for (const s of [-1, 1]) { const b = box(.08, 2.6, .08, s * 2.2, PH + .75, -.05, [.3, .3, .32]); gs.push(b); }
  gs.push(box(5.4, .06, .8, 0, PH - 1.15, -.35, [.2, .2, .22])); for (let i = 0; i < 7; i++) gs.push(cyl(.02, .02, 1, 5, -2.7 + i * .9, PH - .65, -.74, [.6, .5, .12])); gs.push(box(5.4, .03, .03, 0, PH - .15, -.74, [.6, .5, .12]));
  const G = merge(gs), LG = merge(lens), grp = new THREE.Group();
  const mat = lit({ vertexColors: true, rough: .5, metal: .55, frag: 'alb*=.7+.6*fbm(vObj*3.); rough+=.25*vnoise(vObj*9.);' });
  const on = { value: 1 }, lm = new THREE.ShaderMaterial({ uniforms: { uOn: on, uT: L.uT }, vertexShader: 'varying vec2 vUv;varying vec3 vP,vR;void main(){vUv=uv;vP=position;vec4 w=modelMatrix*vec4(position,1.);vR=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying vec2 vUv;varying vec3 vP,vR;uniform float uOn;void main(){float r=length(vUv-.5)*2.;float rib=.75+.25*sin(atan(vUv.y-.5,vUv.x-.5)*28.);float c=exp(-r*r*5.)*9.+rib*1.6*(1.-r*.55);gl_FragColor=vec4(vec3(1.,.93,.78)*c*uOn+vec3(.02),1.);}` });
  const coneG = new THREE.CylinderGeometry(1.8, 17, 46, 40, 1, true).translate(0, -23, 0);
  const coneM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uOn: on, uT: L.uT }, vertexShader: 'varying vec3 vP,vN2,vR;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vR=w.xyz-cameraPosition;vN2=mat3(modelMatrix)*normalize(vec3(position.x,0.,position.z));gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: noise + `varying vec3 vP,vN2,vR;uniform float uOn,uT;void main(){float l=-vP.y/46.;float e=abs(dot(normalize(vN2),normalize(vR)));float n=fbm(vP*vec3(.12,.07,.12)+vec3(0.,uT*.12,uT*.05));float a=pow(e,2.2)*exp(-l*3.6)*(1.-l)*(.45+n)*smoothstep(0.,.02,l)*smoothstep(1.,7.,length(vR));gl_FragColor=vec4(vec3(1.,.92,.76)*a*.40*uOn,1.);}` });
  const halo = new THREE.SpriteMaterial({ map: glow(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, color: new THREE.Color(1, .9, .72), toneMapped: false, depthTest: true }); halo.fog = false;
  POLES.forEach(([x, z]) => { const p = new THREE.Group(); p.position.set(x, 0, z); p.rotation.y = Math.atan2(-x, -z); p.add(new THREE.Mesh(G, mat), new THREE.Mesh(LG, lm)); const c = new THREE.Mesh(coneG, coneM); c.position.set(0, PH + .6, .5); c.rotation.x = -.98; c.renderOrder = 5; p.add(c); const s = new THREE.Sprite(halo); s.position.set(0, PH + .5, 1.2); s.scale.setScalar(26); s.renderOrder = 6; p.add(s); grp.add(p); });
  return { grp, on, halo };
}
function glow() { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), g = x.createRadialGradient(128, 128, 0, 128, 128, 128); for (let i = 0; i <= 12; i++) { const t = i / 12; g.addColorStop(t, `rgba(255,255,255,${Math.pow(1 - t, 3.2) * .8})`); } x.fillStyle = g; x.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); }

/* ------------------------------------------------ trees, houses, campus */
const inst = (g, m, list) => { const k = new THREE.InstancedMesh(g, m, list.length), o = new THREE.Object3D(); const dims = new Float32Array(list.length * 3); list.forEach((a, i) => { o.position.set(a.x, a.y || 0, a.z); o.rotation.set(0, a.r || 0, 0); o.scale.set(a.sx ?? 1, a.sy ?? 1, a.sz ?? 1); o.updateMatrix(); k.setMatrixAt(i, o.matrix); if (a.c) k.setColorAt(i, new THREE.Color(...a.c)); dims.set([a.sx ?? 1, a.sy ?? 1, a.sz ?? 1], i * 3); }); g.setAttribute('aDim', new THREE.InstancedBufferAttribute(dims, 3)); k.frustumCulled = false; return k; };
export function makeTown() {
  const R = rng(21), grp = new THREE.Group(), toP = (qx, qz) => [.966 * qx + .259 * qz, -.259 * qx + .966 * qz];
  const houses = [], blocks = [], trees = [], ang = Math.atan2(.259, .966);
  const clear = (x, z, m = 0) => Math.max(Math.abs(x) * 1.35, Math.abs(z)) > 92 + m;
  for (let i = -13; i <= 13; i++) for (let j = -20; j <= 20; j++) {
    const cx = (i + .5) * 118, cz = (j + .5) * 74, [bx, bz] = toP(cx, cz), dist = Math.hypot(bx, bz); if (dist > 1500) continue; const campus = R() < smooth(620, 150, dist) * .75 + .06;
    if (campus) { const n = 1 + (R() * 3 | 0); for (let k = 0; k < n; k++) { const w = (96 / n) * (.62 + R() * .25), d = 34 + R() * 20, h = 8 + R() * R() * 46 * smooth(900, 100, dist) + R() * 8, [x, z] = toP(cx - 48 + 96 * (k + .5) / n, cz + (R() - .5) * 8); if (!clear(x, z, 26)) continue; const c = R() < .5 ? [.30, .19, .14] : R() < .6 ? [.33, .32, .29] : [.16, .18, .20]; blocks.push({ x, z, r: ang, sx: w, sy: h, sz: d, c }); if (R() < .6) blocks.push({ x: x + 3, z, y: h, r: ang, sx: w * .4, sy: 3.4, sz: d * .4, c: [.2, .2, .2] }); } }
    else for (let k = 0; k < 14; k++) { const row = k % 2 ? 1 : -1, [x, z] = toP(cx - 46 + (k >> 1) * 15.3 + (R() - .5) * 2, cz + row * (19 + R() * 3)); if (!clear(x, z)) continue; const s = .85 + R() * .4, t = R(); houses.push({ x, z, r: ang + (row > 0 ? Math.PI : 0) + (R() - .5) * .04, sx: 9 * s, sy: 6.2 * (.8 + R() * .5), sz: 10.5 * s, c: t < .3 ? [.36, .20, .15] : t < .6 ? [.42, .40, .36] : t < .8 ? [.24, .27, .30] : [.45, .38, .27] }); }
    for (let k = 0; k < 9; k++) { const [x, z] = toP(cx + (R() - .5) * 104, cz + (R() - .5) * 60); if (clear(x, z, 4)) trees.push([x, z, .8 + R() * .8]); }
  }
  for (let k = 0; k < 230; k++) { const a = k / 230 * 6.2832, r = 1 + R() * .28, x = Math.sign(Math.cos(a)) * Math.min(Math.abs(Math.cos(a)) * 92, 58) * r, z = Math.sign(Math.sin(a)) * Math.min(Math.abs(Math.sin(a)) * 118, 84) * r; trees.push([x, z, .8 + R() * .9]); }
  const roof = new THREE.BufferGeometry(); const q = [[-.56, .62, -.54], [.56, .62, -.54], [.56, .62, .54], [-.56, .62, .54], [0, 1, -.54], [0, 1, .54]], f = [[0, 4, 5], [0, 5, 3], [1, 5, 4], [1, 2, 5], [0, 1, 4], [3, 5, 2], [0, 2, 1], [0, 3, 2]]; const rp = []; f.forEach(t => t.forEach(i => rp.push(...q[i]))); roof.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); roof.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(rp.length / 3 * 2).fill(0), 2)); roof.computeVertexNormals(); paint(roof, [.16, .15, .15]);
  const house = merge([box(1, .64, 1, 0, .32, 0), roof, box(.1, .34, .1, .26, .86, .18, [.5, .3, .25]), box(.5, .36, .22, -.18, .18, .6, [.8, .8, .8])]);
  const win = (w, h, fw, fh) => /* glsl */`if(abs(N.y)<.3){ vec3 an=abs(N); float u=dot(vObj,vec3(N.z,0.,-N.x)*1.); vec2 g=vec2(u/${w},vObj.y/${h}); vec2 id=floor(g),fr=fract(g)-.5; float h=hash13(vec3(id,vId*91.+floor(dot(N,vec3(3.,0.,7.))*2.))); float w=step(abs(fr.x),${fw})*step(abs(fr.y),${fh}); `;
  grp.add(inst(house, lit({ vertexColors: true, defines: { ADIM: 1 }, rough: .8, pre: 'uniform float uLit;', uniforms: { uLit }, frag: win('2.6', '2.7', '.2', '.26') + ` w*=step(vObj.y,5.2); alb*=.8+.3*step(.5,fract(vObj.y*4.)); alb=mix(alb,vec3(.03),w); rough=mix(rough,.1,w); em+=w*step(.58,h)*uLit*mix(vec3(1.,.62,.28),vec3(.9,.85,.7),fract(h*7.))*(1.1+.9*fract(h*13.)); } else { alb*=.7+.5*step(.5,fract(vObj.z*1.4))*.4+.3*vnoise(vObj.xz*3.); }` }), houses));
  grp.add(inst(merge([box(1, 1, 1, 0, .5, 0), box(1.02, .03, 1.02, 0, 1.0, 0, [.7, .7, .7])]), lit({ vertexColors: true, defines: { ADIM: 1 }, rough: .7, pre: 'uniform float uLit;', uniforms: { uLit }, frag: win('1.9', '3.3', '.36', '.28') + ` float fl=hash13(vec3(id.y,vId*31.,floor(id.x/4.))); alb=mix(alb,vec3(.025,.03,.035),w); rough=mix(rough,.08,w); em+=w*step(.50,fl*.6+h*.4)*uLit*mix(vec3(1.,.78,.5),vec3(.75,.9,1.),step(.7,fl))*(.6+1.1*h); } else { float gv=vnoise(vObj.xz*.7); alb=vec3(.10)*(.6+.8*gv); vec2 c=abs(fract(vObj.xz*.11)-.5); if(hash12(floor(vObj.xz*.11)+vId)>.72)alb=mix(alb,vec3(.3),step(max(c.x,c.y),.22)); }` }), blocks));
  // tree: lumpy crown made of displaced shells; full detail only round the pitch
  for (const [det, list] of [[3, trees.slice(-230)], [1, trees.slice(0, -230)]]) {
  const R2 = rng(5), crown = []; for (let i = 0; i < (det > 1 ? 7 : 5); i++) { const s = 1.4 + R2() * 1.3; let b = new THREE.IcosahedronGeometry(s, det); b.deleteAttribute('normal'); b.deleteAttribute('uv'); b = BGU.mergeVertices(b); b.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(b.attributes.position.count * 2), 2)); const pp = b.attributes.position; for (let k = 0; k < pp.count; k++) { const v = V().fromBufferAttribute(pp, k), n = Math.sin(v.x * 5.1 + i) * Math.sin(v.y * 4.7 + 2) * Math.sin(v.z * 5.3 + 1) + .5 * Math.sin(v.x * 11) * Math.sin(v.z * 12 + v.y * 9); v.multiplyScalar(1 + n * .16); pp.setXYZ(k, v.x, v.y, v.z); } b.translate((R2() - .5) * 3.6, 4.2 + R2() * 4, (R2() - .5) * 3.6); b.computeVertexNormals(); crown.push(paint(b, [1, 1, 1])); }
  crown.push(cyl(.14, .26, 5, 7, 0, 2.5, 0, [.8, .6, .45])); const tg = merge(crown);
  const tm = inst(tg, lit({ vertexColors: true, rough: .85, trans: .25, frag: `float n=vnoise(vObj*4.3),n2=vnoise(vObj*11.); alb*=mix(vec3(.028,.045,.016),vec3(.085,.085,.022),vId)*(.35+1.1*n*n2+.35*n); float n3=vnoise(vObj*31.); alb*=.45+1.1*n3; N=bump(N,n*.25+n2*.1+n3*.05,1.); ao=smoothstep(1.,9.,vObj.y)*.75+.2; trans=.25*n3;` }), list.map(([x, z, s]) => ({ x, z, r: x * 7, sx: s, sy: s * (1 + (x * 13 % 1) * .2), sz: s }))); grp.add(tm);
  }
  return grp;
}
export const uLit = { value: 1 };

/* ------------------------------------------------ geese */
export function makeGeese(n = 13) {
  const br = [.27, .20, .145], dk = [.018, .016, .015], wh = [.78, .75, .68], parts = [];
  parts.push(tube(curve([[0, .02, .62], [0, .03, .46], [0, 0, .2], [0, -.02, -.05], [0, .0, -.25], [0, .035, -.38]], 26), Array.from({ length: 27 }, (_, i) => { const t = i / 26, r = .150 * Math.pow(Math.sin(Math.PI * clamp(t * .955 + .004)), .66) * (1 - .22 * t) + .010; return [r, r * .95]; }), 18, (t, c, k) => t < .10 ? dk : t < .2 ? wh : k < -.2 ? [.5, .45, .38] : br));
  parts.push(tube(curve([[0, .02, -.30], [0, .055, -.44], [0, .10, -.62], [0, .135, -.82], [0, .15, -.94]], 18), Array.from({ length: 19 }, (_, i) => lerp(.075, .034, smooth(0, 8, i)) + (i > 14 ? .014 * Math.sin((i - 14) / 4 * 3.14) : 0)), 12, t => t < .06 ? br : dk));
  parts.push(tube(curve([[0, .15, -.90], [0, .165, -.97], [0, .155, -1.03], [0, .14, -1.08], [0, .13, -1.15]], 14), [.034, .044, .05, .052, .05, .047, .042, .036, .029, .024, .02, .018, .015, .011, .004].map(r => [r * .85, r]), 12, (t, c, k) => t > .55 ? [.01, .01, .01] : k < .35 && t > .12 && t < .42 && Math.abs(c) > .1 ? wh : dk));
  const tail = new THREE.ConeGeometry(.115, .30, 12, 1).scale(1, 1, .14).rotateX(-Math.PI / 2).translate(0, .028, .68); parts.push(paint(tail, null, (x, y, z) => z > .7 ? dk : [.10, .09, .08]));
  const body = merge(parts);
  // wings: cambered grid with scalloped flight feathers
  const P = [], C = [], U = [], I = [], nx = 34, nz = 8; for (const s of [-1, 1]) { const base = P.length / 3; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const u = i / nx, v = j / nz, span = u * .86, sweep = -.10 * Math.sin(u * 2.2) + .30 * u * u, lead = -.20 + sweep, chord = (.36 - .10 * u) * Math.pow(1 - Math.pow(u, 5), .5) + .015, fing = v === 1 ? (u > .45 ? .07 * Math.abs(Math.sin(u * nx * 1.5708)) * u : .018 * Math.abs(Math.sin(u * nx * 1.57))) : 0; P.push(s * (.07 + span), .055 + .045 * Math.sin(v * 3.14) * (1 - u * .5) + .02 * Math.sin(u * 3.14), lead + chord * v - fing * -1 * -1); U.push(u, v); const bar = .75 + .35 * ((i * 3 + j * 5) % 4) / 4; C.push(...(v > .55 ? [.045 * bar, .038 * bar, .032 * bar] : [.23 * bar, .17 * bar, .12 * bar])); if (i < nx && j < nz) { const a = base + i * (nz + 1) + j, b = a + nz + 1; I.push(...(s > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); } } }
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); wing.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); wing.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); wing.setIndex(I); wing.computeVertexNormals();
  const g = merge([body, wing]), vert = /* glsl */`float ph=uT*(6.2+vId*1.1)+vId*40.; float sp=max(abs(p.x)-.07,0.); float w=step(.0701,abs(p.x))*step(abs(p.z+.05),.6)*step(.02,p.y)*step(.05,sp+.051); float fl=sin(ph-sp*1.5); float an=fl*.62*smoothstep(0.,.5,sp)+.05; float y=sp*sin(an)*1.; p.y+=w*y*1.15; p.x-=w*sign(p.x)*sp*(1.-cos(an))*.8; p.y+=.035*sin(ph+3.3); n=normalize(n+vec3(-sign(p.x)*cos(ph-sp*1.5)*.0-sign(p.x)*an*.7*w,0.,0.));`;
  const k = new THREE.InstancedMesh(g, lit({ vertexColors: true, rough: .72, trans: .22, side: THREE.DoubleSide, vert, frag: 'alb*=.75+.5*vnoise(vObj*vec3(60.,20.,90.)); alb*=.85+.3*step(.5,fract(vObj.z*26.+.5*vnoise(vObj.xy*30.)));', nofog: false }), n); k.frustumCulled = false;
  const o = new THREE.Object3D(), R = rng(4); for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, r = (i + 1) >> 1; o.position.set(s * r * 1.15 + (R() - .5) * .3, (R() - .5) * .5, r * 1.35 + (R() - .5) * .4); o.rotation.set(0, (R() - .5) * .08, (R() - .5) * .1); o.updateMatrix(); k.setMatrixAt(i, o.matrix); } return k;
}

/* ------------------------------------------------ airliner */
function airfoil(rc, tc, span, sweep, dih, th, s = 1) { const A = [[0, 0], [.06, .5], [.22, .95], [.45, 1], [.75, .5], [1, .04], [.75, -.2], [.45, -.45], [.2, -.45], [.05, -.3]], P = [], I = [], n = A.length, M = 12; for (let i = 0; i <= M; i++) { const u = i / M, c = lerp(rc, tc, u), tip = i === M ? .6 : 1; for (const [x, y] of A) P.push(s * u * span, u * dih + y * th * c * tip + (u > .93 ? (u - .93) * 9 : 0), u * sweep + x * c); if (i < M) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n; I.push(...(s > 0 ? [a, a + n, b, b, a + n, b + n] : [a, b, a + n, b, b + n, a + n])); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); g.computeVertexNormals(); return g; }
export function makePlane() {
  const W = [.80, .81, .80], Y = [.75, .42, .03], K = [.03, .03, .035], n = 60, pts = [], rad = []; for (let i = 0; i <= n; i++) { const t = i / n, z = -19 + 38 * t; pts.push(V(0, smooth(.7, 1, t) * 1.2, z)); rad.push(1.98 * Math.min(Math.pow(clamp(t / .13), .52), Math.pow(clamp((1 - t) / .36), .72)) + .05); }
  const fus = tube(pts, rad, 36, t => t > .80 ? (((t * 38) % 2.4) < 1.2 ? K : Y) : W); const gs = [fus];
  for (const s of [-1, 1]) { gs.push(paint(airfoil(6.4, 1.7, 17, 8.6, 1.3, .055, s).translate(s * 1.2, -.9, -5), W)); gs.push(paint(airfoil(3.2, 1.2, 6.4, 3.4, .6, .05, s).translate(s * .4, 1.2, 13.3), W)); const e = new THREE.LatheGeometry([[.5, 2.3], [.75, 1.5], [1.0, .2], [1.06, -.9], [1.0, -1.45], [.88, -1.5], [.8, -1.2], [.78, -.5]].map(a => new THREE.Vector2(...a)), 28).rotateX(Math.PI / 2).translate(s * 5.9, -1.75, -3.6); gs.push(paint(e, null, (x, y, z) => z < -4.9 ? [.6, .6, .62] : W)); const fan = new THREE.CircleGeometry(.8, 24).rotateY(Math.PI).translate(s * 5.9, -1.75, -4.2); gs.push(paint(fan, K)); gs.push(box(.22, .9, 2.6, s * 5.9, -.85, -2.6, W)); }
  const fin = airfoil(5.2, 2, 6.6, 4.6, 0, .05, 1).rotateZ(Math.PI / 2).translate(0, 1.6, 11.6); gs.push(paint(fin, null, (x, y, z) => ((y + z * .35) % 2.2) < 1.1 ? K : Y));
  const g = merge(gs);
  const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#16181c'; x.font = '800 96px Anybody'; x.fontStretch = 'expanded'; x.textBaseline = 'middle'; x.fillText('CONTENT DELIVERY AIRWAYS', 6, 68); const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
  return new THREE.Mesh(g, lit({ vertexColors: true, side: THREE.DoubleSide, rough: .28, uniforms: { uTx: { value: t } }, pre: 'uniform sampler2D uTx;', nofog: true, frag: /* glsl */`float r=length(vObj.xy); if(r<2.2&&abs(vObj.z)<19.){ float sd=abs(vObj.x)/max(r,.1); if(sd>.6){ vec2 g=vec2(fract(vObj.z/.53)-.5,(vObj.y-.42)/.5); if(abs(vObj.z+1.)<13.5&&abs(g.x)<.24&&abs(g.y)<.36){alb=vec3(.02,.03,.04);rough=.06;em=vec3(1.,.7,.4)*.12;} if(abs(g.y)>1.6&&abs(g.y)<1.0)alb*=.8; float u=vObj.x<0.?(vObj.z+13.)/17.:(5.-vObj.z+0.)/17.+.0; u=vObj.x<0.?(vObj.z+14.5)/15.:(0.5-vObj.z)/15.; vec2 tu=vec2(u,(vObj.y-.85)/.94); if(tu.x>0.&&tu.x<1.&&tu.y>0.&&tu.y<1.){float a=texture2D(uTx,tu).a;alb=mix(alb,vec3(.015),a);} if(vObj.y<-.55&&vObj.y>-.75)alb=vec3(.75,.42,.03); } if(vObj.z<-16.2&&vObj.y>.35&&vObj.y<1.0&&r>.5){alb=vec3(.01);rough=.04;} float sm=min(abs(fract(vObj.z/3.1)-.5),1.); alb*=.93+.07*smoothstep(.0,.012,sm); } alb*=.92+.1*fbm(vObj*.9);` }));
}
/** A long ribbon with soft noisy edges: contrails, jet streaks. */
export function makeTrail(len, w, seed) {
  const g = new THREE.PlaneGeometry(1, len, 1, 60).translate(0, -len / 2, 0).rotateX(-Math.PI / 2).scale(1, 1, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.abs(p.getZ(i)));
  return new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...L, uA: { value: 1 }, uW: { value: w }, uS: { value: seed }, uLen: { value: len } }, vertexShader: `varying vec2 q;varying vec3 vR;uniform float uW,uLen;void main(){float l=position.z/uLen;q=vec2(position.x*2.,position.z);vec4 w=modelMatrix*vec4(0.,0.,position.z,1.);vec3 ax=normalize(mat3(modelMatrix)*vec3(0.,0.,1.));vec3 v=normalize(w.xyz-cameraPosition);vec3 s=normalize(cross(ax,v)+1e-5);w.xyz+=s*position.x*uW*(1.+l*9.);vR=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: noise + `varying vec2 q;varying vec3 vR;uniform float uA,uS,uT,uLen;uniform vec3 uSunCol,uZen,uHorS,uSunDir;void main(){float l=clamp(q.y/uLen,0.,.999);float n=fbm(vec3(q.x*1.6+uS,q.y*.13-uT*2.,uS+l*3.));float e=smoothstep(1.,.15,abs(q.x)+(.75-n)*1.1);float a=e*smoothstep(0.,.015,l)*pow(1.-l,1.3)*uA;float f=pow(max(dot(normalize(vR),uSunDir),0.),6.);gl_FragColor=vec4(uSunCol*(.16+.5*f)*(.6+n*.7)+uZen*.8+uHorS*.35,a*.85);}` }));
}

/* ------------------------------------------------ weather balloon */
export function makeBalloon() {
  const grp = new THREE.Group(), pr = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * Math.PI, s = Math.sin(a); pr.push(new THREE.Vector2(Math.max(.001, 3.1 * s * (t < .5 ? 1 : 1 - .16 * Math.pow((t - .5) * 2, 2))), 3.1 * -Math.cos(a) * (t < .5 ? 1.22 : 1.02) - 0)); }
  const env = new THREE.Mesh(new THREE.LatheGeometry(pr, 90), lit({ transparent: true, depthWrite: false, side: THREE.DoubleSide, nofog: true, rough: .2, frag: /* glsl */`float f=pow(1.-abs(dot(N,Vw)),1.8); float an=atan(vObj.z,vObj.x); float w=fbm(vec3(cos(an)*2.4,vObj.y*.7,sin(an)*2.4)); float fold=pow(abs(sin(an*14.+w*3.)),8.)*smoothstep(-1.2,-3.4,vObj.y); alb=vec3(.86,.83,.76); trans=.9; N=bump(N,fold*.05+w*.06,1.); alpha=.20+.62*f+fold*.3+w*.10; alpha=clamp(alpha,0.,.94); em=uSunCol*.05*pow(max(dot(-Vw,uSunDir),0.),8.);` })); env.position.y = 9.2; env.renderOrder = 8; grp.add(env);
  const gs = [tube([V(0, .5, 0), V(0, 6.1, 0)], [.008, .008], 5, () => [.8, .8, .75]), box(.42, .32, .3, 0, .1, 0, [.86, .85, .80]), box(.44, .03, .32, 0, .27, 0, [.75, .42, .03]), box(.44, .03, .32, 0, -.06, 0, [.75, .42, .03]), cyl(.006, .006, .7, 5, .1, -.4, .05, [.7, .7, .7]), cyl(.004, .004, .34, 5, -.28, .12, 0, [.6, .6, .6]).rotateZ(.5), box(.05, .02, .05, .3, .36, 0, [.1, .1, .1])];
  for (let i = 0; i < 3; i++) gs.push(new THREE.ConeGeometry(.3, .3, 14, 1, true).translate(0, 4.4, 0).scale(1, 1, 1)); gs.splice(-2); paint(gs[gs.length - 1], [.8, .16, .05]);
  const c = document.createElement('canvas'); c.width = 512; c.height = 380; const x = c.getContext('2d'); x.fillStyle = '#f4f1e6'; x.fillRect(0, 0, 512, 380); x.fillStyle = '#16181c'; x.font = '800 54px Anybody'; x.fillText('FOUND ME?', 28, 78); x.font = '500 25px Anybody'; ['This box is harmless and', 'mostly polystyrene. It was', 'reading about text-to-SQL.', '', 'Please return to J. Zhu,', 'University of Waterloo.'].forEach((s, i) => x.fillText(s, 28, 130 + i * 38)); x.strokeStyle = '#16181c'; x.lineWidth = 5; x.strokeRect(10, 10, 492, 360); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace;
  const m = lit({ vertexColors: true, rough: .85, side: THREE.DoubleSide, nofog: true, uniforms: { uTx: { value: t } }, pre: 'uniform sampler2D uTx;', frag: 'if(vObj.z>.1499&&abs(vObj.x)<.2&&vObj.y<.255&&vObj.y>-.04){alb=texture2D(uTx,vec2(vObj.x/.4+.5,(vObj.y+.04)/.295)).rgb*.9;} else alb*=.85+.25*step(.45,vnoise(vObj*90.));' });
  grp.add(new THREE.Mesh(merge(gs), m)); return grp;
}

/* ------------------------------------------------ satellite */
export function makeSat() {
  const F = [.95, .62, .2], S = [.55, .56, .6], K = [.05, .05, .06], gs = [box(1.5, 1.9, 1.5, 0, 0, 0, F), box(1.62, .07, 1.62, 0, .96, 0, S), box(1.62, .07, 1.62, 0, -.96, 0, S)], R = rng(8);
  for (const s of [-1, 1]) { gs.push(cyl(.05, .05, 1.1, 10, 0, 0, 0, S).rotateZ(Math.PI / 2).translate(s * 1.25, 0, 0)); for (let i = 0; i < 4; i++) { gs.push(box(1.62, 2.1, .045, s * (2.6 + i * 1.72), 0, 0, [.02, .035, .12])); gs.push(box(.05, 1.6, .07, s * (1.74 + i * 1.72), 0, 0, S)); } gs.push(box(.35, .06, .06, s * 1.65, .6, 0, S).rotateZ(0)); }
  const dish = []; for (let i = 0; i <= 18; i++) { const r = i / 18 * 1.05; dish.push(new THREE.Vector2(r + .001, r * r * .42)); } const dg = new THREE.LatheGeometry(dish, 48).rotateX(Math.PI / 2).translate(0, .1, .95); gs.push(paint(dg, [.8, .8, .8])); gs.push(cyl(.02, .02, .75, 6, 0, 0, 0, S).rotateX(Math.PI / 2).translate(0, .1, 1.3)); gs.push(cyl(.09, .05, .14, 12, 0, 0, 0, K).rotateX(Math.PI / 2).translate(0, .1, 1.68));
  for (let i = 0; i < 3; i++) { const a = i * 2.094; gs.push(tube([V(Math.cos(a) * .85, .1 + Math.sin(a) * .85, 1.25), V(0, .1, 1.64)], [.014, .014], 5, () => S)); }
  gs.push(cyl(.16, .30, .34, 20, .35, -1.15, .35, K)); gs.push(cyl(.10, .18, .2, 16, -.4, -1.1, -.3, K)); gs.push(box(.4, .34, .5, -.4, 1.15, .2, S)); gs.push(cyl(.17, .17, .5, 18, .38, 1.25, -.2, K)); gs.push(cyl(.012, .012, 1.8, 5, .6, 1.8, .6, S)); gs.push(cyl(.012, .012, 1.2, 5, -.65, 1.5, -.6, S));
  for (let i = 0; i < 26; i++) gs.push(box(.05 + R() * .22, .05 + R() * .22, .05, (R() - .5) * 1.2, (R() - .5) * 1.6, .76, R() < .5 ? S : K));
  return new THREE.Mesh(merge(gs), lit({ vertexColors: true, side: THREE.DoubleSide, nofog: true, rough: .4, metal: .6, frag: /* glsl */`bool foil=vCol.r>.9&&vCol.b<.3; bool cell=vCol.b>.11&&vCol.r<.03; if(foil){ vec3 q=vObj*5.; float n=abs(vnoise(q*1.7)-.5)+abs(vnoise(q*3.9+4.)-.5)*.6+abs(vnoise(q*9.)-.5)*.25; N=bump(N,n*.16,1.); metal=1.; rough=.2; alb=vec3(1.,.66,.26); } else if(cell&&abs(N.z)>.5){ vec2 g=vec2(abs(vObj.x)-1.79,vObj.y+1.05); vec2 c=fract(g/vec2(.2,.21)); float l=step(.04,c.x)*step(.04,c.y)*step(c.x,.96)*step(c.y,.96); float bus=step(.06,abs(fract(c.x*3.)-.5)); float h=hash12(floor(g/vec2(.2,.21))); alb=mix(vec3(.5),mix(vec3(.012,.02,.09),vec3(.03,.035,.14),h),l)*mix(1.,bus,.0)+l*(1.-bus)*.06; rough=.13; metal=.35; N=normalize(N+vec3((h-.5)*.05,(fract(h*9.)-.5)*.05,0.)); } else { alb*=.8+.3*vnoise(vObj*14.); }` }));
}

/* ------------------------------------------------ gloved hand, polygonised from an SDF */
export function makeHand() {
  const caps = [], add = (a, b, r0, r1, k = .012, id = 0) => caps.push({ a, b, r0, r1, k, id });
  // disc lies in the xz plane centred at origin, rim radius .137; the hand takes its +x edge. thumb below, fingers on top.
  add([.30, -.085, .035], [.205, -.036, .012], .036, .044, .03); add([.215, -.035, -.022], [.195, -.028, .05], .030, .030, .03);
  const f = [[-.036, .009], [-.012, .0098], [.013, .0096], [.037, .0085]]; f.forEach(([z, r], i) => { const l = [.0, .008, .004, -.010][i]; add([.205, -.020, z * .95], [.172 - l * .3, .030, z * 1.1], r + .004, r + .002, .014, 1); add([.172 - l * .3, .030, z * 1.1], [.132 - l, .031 - .001 * i, z * 1.25], r + .002, r + .0005, .004, 1); add([.132 - l, .031, z * 1.25], [.110 - l, .0215, z * 1.3], r + .0005, r - .001, .004, 1); });
  add([.215, -.040, -.03], [.165, -.040, -.046], .019, .016, .02, 2); add([.165, -.040, -.046], [.118, -.0255, -.044], .0155, .0125, .006, 2);
  add([.30, -.085, .035], [.40, -.145, .06], .034, .037, .02, 3); add([.385, -.135, .055], [.75, -.40, .15], .047, .075, .012, 4);
  const sm = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
  const sdf = (x, y, z) => { let d = 9; for (const c of caps) { const ax = x - c.a[0], ay = y - c.a[1], az = z - c.a[2], bx = c.b[0] - c.a[0], by = c.b[1] - c.a[1], bz = c.b[2] - c.a[2], h = clamp((ax * bx + ay * by + az * bz) / (bx * bx + by * by + bz * bz)), q = Math.hypot(ax - bx * h, ay - by * h, az - bz * h) - lerp(c.r0, c.r1, h); d = d > 8 ? q : sm(d, q, c.k); } const cuff = Math.hypot(x - .333, y + .105, z - .043); d -= .004 * Math.exp(-Math.pow((x * .84 - y * .54 - .336) / .006, 2)) * (cuff < .07 ? 1 : 0); return d; };
  const lo = [.08, -.46, -.09], hi = [.80, .06, .25], s = .0046, nx = Math.ceil((hi[0] - lo[0]) / s), ny = Math.ceil((hi[1] - lo[1]) / s), nz = Math.ceil((hi[2] - lo[2]) / s), D = new Float32Array(nx * ny * nz); const at = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const x = lo[0] + i * s, y = lo[1] + j * s, z = lo[2] + k * s; D[at(i, j, k)] = Math.abs(y + (x - .1) * .62 - .02) > .25 ? 1 : sdf(x, y, z); }
  const idx = new Int32Array(nx * ny * nz).fill(-1), P = [], I = []; const E = [[0, 0, 0, 1, 0, 0], [0, 0, 0, 0, 1, 0], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 1, 0], [1, 0, 0, 1, 0, 1], [0, 1, 0, 1, 1, 0], [0, 1, 0, 0, 1, 1], [0, 0, 1, 1, 0, 1], [0, 0, 1, 0, 1, 1], [1, 1, 0, 1, 1, 1], [1, 0, 1, 1, 1, 1], [0, 1, 1, 1, 1, 1]];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) { let n = 0, x = 0, y = 0, z = 0; for (const e of E) { const a = D[at(i + e[0], j + e[1], k + e[2])], b = D[at(i + e[3], j + e[4], k + e[5])]; if ((a < 0) !== (b < 0)) { const t = a / (a - b); x += e[0] + (e[3] - e[0]) * t; y += e[1] + (e[4] - e[1]) * t; z += e[2] + (e[5] - e[2]) * t; n++; } } if (n) { idx[at(i, j, k)] = P.length / 3; P.push(lo[0] + (i + x / n) * s, lo[1] + (j + y / n) * s, lo[2] + (k + z / n) * s); } }
  const quad = (a, b, c, d, f) => f ? I.push(a, b, c, a, c, d) : I.push(a, c, b, a, d, c);
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const d0 = D[at(i, j, k)] < 0; if (d0 !== D[at(i + 1, j, k)] < 0) quad(idx[at(i, j - 1, k - 1)], idx[at(i, j, k - 1)], idx[at(i, j, k)], idx[at(i, j - 1, k)], d0); if (d0 !== D[at(i, j + 1, k)] < 0) quad(idx[at(i - 1, j, k - 1)], idx[at(i - 1, j, k)], idx[at(i, j, k)], idx[at(i, j, k - 1)], d0); if (d0 !== D[at(i, j, k + 1)] < 0) quad(idx[at(i - 1, j - 1, k)], idx[at(i, j - 1, k)], idx[at(i, j, k)], idx[at(i - 1, j, k)], d0); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); const N = new Float32Array(P.length); for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], e = .002, v = V(sdf(x + e, y, z) - sdf(x - e, y, z), sdf(x, y + e, z) - sdf(x, y - e, z), sdf(x, y, z + e) - sdf(x, y, z - e)).normalize(); N.set([v.x, v.y, v.z], i); } g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return new THREE.Mesh(g, lit({ rough: .6, nofog: true, frag: /* glsl */`float ax=vObj.x*.84-vObj.y*.54; if(ax<.345){ float palm=step(vObj.y,-.012)*step(ax,.30); alb=vec3(.022,.023,.026); rough=.62; float mesh=step(.35,length(fract(vObj.xz*260.)-.5)); alb*=.75+.5*mesh; if(palm>.5||(vObj.y>.0&&vObj.y<.03&&vObj.x<.135)){ vec2 h=vObj.xz*150.; h.x+=.5*step(1.,mod(h.y,2.)); float dt=smoothstep(.36,.28,length(fract(h)-.5)); alb=mix(alb,vec3(.10,.10,.11),dt); rough=.45; N=bump(N,dt*.0008,1.);} float st=abs(ax-.318); if(st<.013){alb=vec3(.62,.36,.03);rough=.5;} float pip=min(abs(abs(vObj.z-.0)-.0),1.); } else if(ax<.395){ alb=vec3(.50,.30,.19); rough=.5; } else { alb=vec3(.020,.020,.022); float w=vnoise(vec3(vObj.x*14.,vObj.y*26.,vObj.z*20.)); N=bump(N,w*.012+.0006*sin(vObj.y*2600.),1.); if(abs(ax-.425)<.009||abs(ax-.448)<.0035)alb=vec3(.66,.39,.03); rough=.85; } alb*=.8+.4*vnoise(vObj*180.);` }));
}

/* ------------------------------------------------ droplets off the rim */
export function makeSpray(n = 260) {
  const R = rng(12), g = new THREE.InstancedBufferGeometry(), b = new THREE.IcosahedronGeometry(1, 2); g.setAttribute('position', b.attributes.position); g.setAttribute('normal', b.attributes.normal); g.setAttribute('uv', b.attributes.uv); const a = new Float32Array(n * 4), c = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const th = R() * 6.2832, sp = .5 + R() * 1.6; a.set([Math.cos(th), Math.sin(th), sp, R()], i * 4); c.set([R() * 1.0, .0005 + Math.pow(R(), 5) * .0026, R() < .30 ? 1 : 0, R()], i * 4); }
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(c, 4)); g.instanceCount = n;
  const m = new THREE.Mesh(g, lit({ rough: .05, nofog: true, uniforms: { uAmt: { value: 1 }, uTilt: { value: new THREE.Matrix3() } }, vertPre: 'attribute vec4 aA,aB; uniform float uAmt; uniform mat3 uTilt; varying float vM;', pre: 'varying float vM;', vert: /* glsl */`float ti=fract(uT*.16+aB.x); float tt=ti*1.5; vec3 o=uTilt*(vec3(aA.x,0.,aA.y)*.137+vec3(aA.x-aA.y*.9,.1*(aA.w-.5),aA.y+aA.x*.9)*aA.z*tt*.42); o.y-=.36*tt*tt; float s=aB.y*uAmt*smoothstep(0.,.03,ti)*smoothstep(1.,.8,ti); vM=aB.z; p=position*s*(aB.z>.5?1.+.5*sin(position*3.+aB.w*20.):vec3(1.))+o;`, frag: 'if(vM>.5){alb=vec3(.07,.045,.028);rough=.5;}else{ vec3 rf=refract(-Vw,N,.75); alb=vec3(.02); em=env(rf,.1)*.75; for(int i=0;i<4;i++){ float k=max(dot(normalize(uLamp[i]-vRel),rf),0.); em+=uLampI*.0016*pow(k,30.)*vec3(1.,.93,.8); } }' })); m.frustumCulled = false; return m;
}

/* ------------------------------------------------ aurora: curtains in kilometres, draped over the planet */
export function makeAurora() {
  const P = [], A = [], I = [], SEG = 520, R = rng(31);
  for (let c = 0; c < 7; c++) { const base = P.length / 3, d0 = [520, 700, 860, 1040, 1260, 1480, 430][c], ph = R() * 9, amp = 60 + R() * 90, x0 = c === 6 ? 300 : 0;
    for (let i = 0; i <= SEG; i++) { const u = i / SEG, x = (u - .5) * (c === 6 ? 900 : 3000) + x0, w = x / 240 + ph, z = -d0 - amp * Math.sin(w * .9) - 42 * Math.sin(w * 2.7 + 1.3) - 17 * Math.sin(w * 6.9 + c) - 7 * Math.sin(w * 17 + c * 2), xx = x + 34 * Math.cos(w * 2.7 + 1.3) + 14 * Math.cos(w * 6.9); for (let k = 0; k < 2; k++) { P.push(xx, 0, z); A.push(u, k, c, w); } if (i < SEG) { const a = base + i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(A, 4)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uT: L.uT, uH: { value: 100 }, uA: { value: 0 }, uShift: { value: new THREE.Vector2() } },
    vertexShader: /* glsl */`attribute vec4 aC; uniform float uT,uH; uniform vec2 uShift; varying vec4 vC; varying vec3 vP; void main(){ vC=aC; vec3 q=position; q.xz+=uShift; q.z+=26.*sin(uT*.13+aC.w*1.1)+9.*sin(uT*.31+aC.w*4.1); q.x+=16.*cos(uT*.17+aC.w*2.1); float d=length(q.xz); float a=d/6371.; vec2 dir=q.xz/d; float al=mix(96.,310.+60.*sin(aC.w*.7),aC.y); float r=6371.+al; vec3 w=vec3(dir.x*sin(a)*r,al*cos(a)-6371.*(1.-cos(a))-uH,dir.y*sin(a)*r); vP=w; gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*w,1.); gl_Position.z=0.; }`,
    fragmentShader: noise + /* glsl */`varying vec4 vC; varying vec3 vP; uniform float uT,uA,uH; void main(){ float h=vC.y; float L2=length(vP); vec3 d=vP/L2; float b=(6371.+uH)*d.y,c=uH*(12742.+uH); float q=b*b-c; if(b<0.&&q>0.&&L2>c/(-b+sqrt(q)))discard;
     float w=vC.w; float ray=vnoise(vec2(w*26.+sin(uT*.2+w)*.8,uT*.35))*.6+vnoise(vec2(w*71.-uT*.4,uT*.5+h))*.4; ray=pow(ray,2.2)*3.; float band=smoothstep(.25,.75,vnoise(vec2(w*.9-uT*.05,vC.z*7.+uT*.03))); float lo=smoothstep(0.,.035,h); float g=lo*exp(-h*6.5)*1.3+lo*exp(-pow((h-.05)/.035,2.))*1.0; float r=smoothstep(.12,.5,h)*exp(-h*2.2)*.6; float bl=lo*exp(-h*3.)*.28; float edge=smoothstep(0.,.06,vC.x)*smoothstep(1.,.94,vC.x);
     vec3 col=vec3(.10,1.,.38)*g+vec3(.95,.08,.22)*r+vec3(.20,.22,.95)*bl+vec3(1.,.15,.55)*lo*exp(-pow((h-.012)/.012,2.))*.7; gl_FragColor=vec4(col*ray*band*edge*uA,1.); }` })); m.frustumCulled = false; m.renderOrder = -90; return m;
}
