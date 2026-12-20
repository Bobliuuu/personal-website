import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { content as C, loop, scroll, pointer, ready, h, dpr, rng, damp, smooth, clamp, lerp, coarse, reduced } from '/shared/kit.js';
import { land, landG, uni, sky, wind, POND, WATER } from './glsl.js';
import './story.js';

const portrait = () => innerHeight > innerWidth, small = Math.min(innerWidth, innerHeight) < 700;
const V = (x, y, z) => new THREE.Vector3(x, y, z), R = rng(27);
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('c'), powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // colours are painted directly in display space
renderer.setClearColor(0xe8b071);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .05, 2400);

/* tileable noise, blurred value noise in four octaves */
const NS = 256, nd = new Uint8Array(NS * NS * 4);
{ const oct = [8, 16, 32, 64].map(f => ({ f, g: Float32Array.from({ length: f * f }, R) })); const s = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) { let v = 0, a = .5; for (const { f, g } of oct) { const X = x / NS * f, Y = y / NS * f, i = X | 0, j = Y | 0, u = s(X - i), w = s(Y - j), q = (m, n) => g[(m % f) + (n % f) * f]; v += a * lerp(lerp(q(i, j), q(i + 1, j), u), lerp(q(i, j + 1), q(i + 1, j + 1), u), w); a *= .5; } const k = (y * NS + x) * 4; nd[k] = nd[k + 1] = nd[k + 2] = v / .9375 * 255; nd[k + 3] = 255; } }
const noiseT = new THREE.DataTexture(nd, NS, NS); noiseT.wrapS = noiseT.wrapT = THREE.RepeatWrapping; noiseT.minFilter = THREE.LinearMipmapLinearFilter; noiseT.magFilter = THREE.LinearFilter; noiseT.generateMipmaps = true; noiseT.needsUpdate = true;

const col = s => new THREE.Color().setStyle(s, THREE.LinearSRGBColorSpace);
const U = { uT: { value: 0 }, uNight: { value: 0 }, uGustAge: { value: 9 }, uGustAt: { value: new THREE.Vector2(999, 999) }, uLamp: { value: 0 }, uLampP: { value: V(0, 0, -700) }, uSun: { value: V(0, .2, -1) }, uCam: { value: V(0, 0, 0) }, uDisc: { value: V(0, 99, 0) }, uPush: { value: V(999, 999, 0) }, uWind: { value: new THREE.Vector2(.82, .57) }, uNoise: { value: noiseT } };
/* the day, painted */
const day = [
  //        zenith     mid       horizon   sun       root      tip       cloud lit  shade     elev az night
  [.00, '#3f86c4', '#8dbfd2', '#f6d3a0', '#ffcf85', '#1c4420', '#c3cf52', '#fff3da', '#c3a3a6', 21, 25, 0],
  [.30, '#3569ab', '#b99ba4', '#f7b878', '#ffb765', '#213d1d', '#d0b548', '#ffe6bd', '#a87a92', 13, 47, 0],
  [.50, '#38549b', '#d0839a', '#ff9f63', '#ff9550', '#1f2f26', '#c08a45', '#ffc295', '#7b5688', 6, -44, 0],
  [.66, '#25347a', '#97528e', '#ff8a60', '#ff7445', '#151f30', '#75624f', '#f88f80', '#4b3c76', 1.6, 2, .06],
  [.78, '#0d1d50', '#2c4a8c', '#8592bd', '#8fb2ff', '#0a1728', '#3a6274', '#6f86ba', '#1e2d60', 30, 24, .75],
  [1.0, '#040a22', '#0c1c46', '#2a4c7e', '#a9c6ff', '#060e1c', '#2f566a', '#33497d', '#0e1a42', 38, 30, 1]];
const keys = ['uZen', 'uMid', 'uHor', 'uSunCol', 'uRoot', 'uTip', 'uLit', 'uShade'];
for (const r of day) for (let i = 1; i < 9; i++) r[i] = col(r[i]); for (const k of keys) U[k] = { value: new THREE.Color() };
function paintDay(p) { let i = 0; while (i < day.length - 2 && p > day[i + 1][0]) i++; const a = day[i], b = day[i + 1], t = smooth(a[0], b[0], p); keys.forEach((k, j) => U[k].value.copy(a[j + 1]).lerp(b[j + 1], t));
  const e = lerp(a[9], b[9], t) * Math.PI / 180, z = lerp(a[10], b[10], t) * Math.PI / 180; U.uSun.value.set(Math.sin(z) * Math.cos(e), Math.sin(e), -Math.cos(z) * Math.cos(e)); U.uNight.value = lerp(a[11], b[11], t); }
const SM = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...(o.u || {}) }, vertexShader: vs, fragmentShader: fs, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? true, blending: o.blending ?? THREE.NormalBlending });
const add = (g, m, o) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; if (o) x.renderOrder = o; scene.add(x); return x; };

/* sky, drawn last behind everything */
add(new THREE.PlaneGeometry(2, 2), SM(`varying vec3 vD;void main(){vec4 f=inverse(projectionMatrix)*vec4(position.xy,1.,1.);vD=(inverse(viewMatrix)*vec4(f.xyz,0.)).xyz;gl_Position=vec4(position.xy,1.,1.);}`,
  sky + `varying vec3 vD;void main(){gl_FragColor=vec4(dither(sky(normalize(vD),1.),gl_FragCoord.xy),1.);}`, { depthWrite: false }), 5).material.depthFunc = THREE.LessEqualDepth;

/* hills */
const ground = add(new THREE.PlaneGeometry(1100, 1100, 330, 330).rotateX(-Math.PI / 2), SM(sky + landG + `uniform vec2 uAt;varying vec3 vW;void main(){vec3 p=position;float l=length(p.xz)/550.;p.xz*=.35+.65*l;p.xz+=uAt;p.y=land(p.xz)-.04;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
  sky + landG + wind + `varying vec3 vW;void main(){vec3 n=landN(vW.xz);vec3 w=windAt(vW.xz);float v=fbm(vW.xz*.05),near=smoothstep(95.,22.,length(vW-uCam));
  vec3 c=mix(uRoot,uTip,.52+.22*v+.16*w.z);c=mix(c,uRoot*.8,near*.8);c*=.66+.5*max(dot(n,uSun),0.);c+=uSunCol*.10*w.z*(1.-near);
  c=mix(c,mix(uRoot,uHor,.25),smoothstep(${(WATER + .35).toFixed(2)},${(WATER + .02).toFixed(2)},vW.y));
  vec3 l=vW-uLampP;c+=uLamp*vec3(1.,.72,.3)*.5*exp(-dot(l,l)/500.);gl_FragColor=vec4(fogged(c,vW),1.);}`, { u: { uAt: { value: new THREE.Vector2() } } }));

/* grass: two rings of wrapped instances that travel with the camera */
function grass(N, S, seg, far) {
  const g = new THREE.InstancedBufferGeometry(), v = [], ix = []; for (let i = 0; i <= seg; i++) { const y = i / seg; if (i < seg) { v.push(-1, y, 0, 1, y, 0); if (i < seg - 1) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); else ix.push(i * 2, i * 2 + 1, i * 2 + 2); } else v.push(0, y, 0); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); const o = new Float32Array(N * 4), n = Math.ceil(Math.sqrt(N)); for (let i = 0; i < N; i++) { o[i * 4] = ((i % n) + R()) / n * S; o[i * 4 + 1] = (((i / n) | 0) + R()) / n * S; o[i * 4 + 2] = R(); o[i * 4 + 3] = R(); }
  g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = N;
  return add(g, SM(uni + landG + wind + `attribute vec4 aO;uniform vec2 uC;varying vec3 vW,vN;varying vec4 vK;
  void main(){float S=${S.toFixed(1)};vec2 p=mod(aO.xy-uC+S*.5,S)-S*.5+uC;float h0=land(p),D=length(p-uCam.xz);
   float clump=texture2D(uNoise,p*.021).r,fine=texture2D(uNoise,p*.11+.5).r;
   float H=(${far ? '.62' : '.5'}+.62*aO.z*aO.z+.75*smoothstep(.42,.8,clump))*(.72+.5*fine);
   float shore=smoothstep(${(WATER + .04).toFixed(2)},${(WATER + .5).toFixed(2)},h0);H*=shore*(1.+1.3*smoothstep(.95,.3,h0-(${WATER.toFixed(2)}))*step(h0,${(WATER + 1).toFixed(2)}));
   float ed=length(p-uC)/(S*.5);H*=smoothstep(.75,2.4,D);H*=1.-smoothstep(${far ? '.5' : '.8'},1.,ed+.12*(aO.w-.5));${far ? 'H*=smoothstep(9.,18.,D);' : ''}
   vec3 w=windAt(p);float a=aO.w*6.2831,y=position.y;vec2 f=vec2(cos(a),sin(a));vec2 lean=w.xy*(.62+.5*aO.z)+f*.30;float L=length(lean);lean*=min(1.,1.15/(L+1e-3));float k=y*y;
   vec3 q=vec3(p.x,h0-.03,p.y);q.xz+=lean*H*k*.85;q.y+=H*(y-k*.36*min(L,1.2));
   vec3 toC=normalize(uCam-q);vec2 sd=normalize(vec2(-toC.z,toC.x)*.75+vec2(-f.y,f.x)*.6);float W=${far ? '(.022+D*.00062)' : '.0135'}*(.75+.6*aO.z)*(1.-.72*k);q.xz+=sd*position.x*W;
   vN=normalize(vec3(sd.y*position.x*.5-lean.x*y,.85,-sd.x*position.x*.5-lean.y*y));vW=q;vK=vec4(y,w.z,aO.z,clump);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
  sky + `varying vec3 vW,vN;varying vec4 vK;void main(){vec3 n=normalize(vN),v=normalize(uCam-vW);float y=clamp(vK.x,0.,1.),gl=clamp(vK.y,0.,1.4);vec3 tip=mix(uTip,uTip*vec3(.62,.86,.72),smoothstep(.25,.6,vK.w)*.75);tip=mix(tip,uTip*vec3(1.16,1.02,.78),vK.z*.5);
   vec3 c=mix(uRoot*.72,tip,smoothstep(0.,.95,y)*.92);c*=.62+.5*max(dot(n,uSun)*.6+.4,0.);
   float tr=pow(max(dot(-v,uSun),0.),5.)*y*y;c+=uSunCol*tip*tr*1.35*(1.-.55*uNight);c+=uSunCol*(.03+.22*smoothstep(.25,1.,gl))*y*y*(1.-.45*uNight);
   vec3 hv=normalize(v+uSun);c+=uSunCol*pow(max(dot(n,hv),0.),26.)*.20*y;vec3 l=vW-uLampP;c+=uLamp*vec3(1.,.70,.28)*(y*.85+.1)*exp(-dot(l,l)/420.);gl_FragColor=vec4(min(fogged(c,vW),vec3(1.15)),1.);}`, { side: THREE.DoubleSide, u: { uC: { value: new THREE.Vector2() } } }));
}
const q = small || coarse ? .42 : 1, nearG = grass(120000 * q | 0, 32, 4, false), farG = grass(210000 * q | 0, 190, 2, true); nearG.S = 32; farG.S = 190;

/* wildflowers, petals on the wind, wandering fireflies */
function sprites(N, S, vs, fs, o = {}) { const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1); g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); const a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = R(); g.setAttribute('aO', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
  const m = add(g, SM(uni + landG + wind + `attribute vec4 aO;uniform vec2 uC;uniform float uAmt;varying vec2 vU;varying vec3 vW;varying vec4 vR;void main(){const float S=${S.toFixed(1)};vU=uv*2.-1.;vR=aO;vec3 q;${vs}vW=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, sky + `uniform float uAmt;varying vec2 vU;varying vec3 vW;varying vec4 vR;void main(){${fs}}`, { side: THREE.DoubleSide, u: { uC: { value: new THREE.Vector2() }, uAmt: { value: 1 } }, ...o }), o.order); m.S = S; return m; }
const bill = `vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);`;
const flowers = sprites(5200 * q | 0, 60, bill + `vec2 p=mod(aO.xy*S-uC+S*.5,S)-S*.5+uC;float n=texture2D(uNoise,p*.017+.2).r;float h0=land(p);vec3 w=windAt(p);float H=(.62+.62*aO.z)*step(.52,n+aO.w*.12)*step(${(WATER + .7).toFixed(2)},h0);
  q=vec3(p.x+w.x*.42*H,h0+H-length(w.xy)*.13*H,p.y+w.y*.42*H);float s=H>0.&&length(p-uCam.xz)>2.2?(.052+.05*fract(aO.z*7.)):0.;q+=(rt*position.x+up*position.y*.8)*s*2.;`,
  `float a=atan(vU.y,vU.x)+vR.w*6.,r=length(vU);float k=.62+.34*abs(cos(a*2.5));if(r>k)discard;float t=floor(fract(vR.z*13.)*4.);vec3 p=t<1.?vec3(1.,.97,.9):t<2.?vec3(1.,.83,.35):t<3.?vec3(.98,.46,.34):vec3(.80,.74,1.);vec3 c=mix(p*.72,p,r/k);c=mix(c,vec3(.95,.66,.16),smoothstep(.26,.2,r));c*=mix(vec3(1.),mix(uMid,uLit,.5),.45)*mix(1.,.55,uNight);c+=uSunCol*.12*(1.-uNight);gl_FragColor=vec4(fogged(c,vW),1.);`);
const petals = sprites(420, 34, `vec3 b=aO.xyz*S;float sp=.6+aO.w;b.xz+=uWind*uT*2.6*sp;b.y-=uT*.42*sp;b.x+=sin(uT*.9+aO.w*40.)*.8;vec3 c=uCam;c.xz=uC;vec3 o=mod(b-c+S*.5,S)-S*.5;q=c+o*vec3(1.,.42,1.);float r=uT*(1.5+2.*aO.w)+aO.x*50.;vec3 u1=normalize(vec3(cos(r),sin(r*.7),sin(r))),u2=normalize(cross(u1,vec3(sin(r*.6),cos(r),.4)));float s=(.035+.035*aO.y)*uAmt*smoothstep(.5,1.6,length(o))*step(land(q.xz),q.y);q+=(u1*position.x*1.6+u2*position.y)*s*2.;`,
  `float r=length(vU*vec2(1.,1.25+.5*vU.x));if(r>1.)discard;vec3 c=mix(vec3(1.,.90,.78),vec3(.93,.30,.17),smoothstep(-120.,-165.,vW.z)*smoothstep(-300.,-230.,vW.z));c*=.72+.4*vU.x*.5+.3*(1.-r);c=mix(c,c*uSunCol*1.1,.4)*mix(1.,.4,uNight);gl_FragColor=vec4(fogged(c,vW),1.);`);
const flies = sprites(260, 46, bill + `vec2 p=mod(aO.xy*S+vec2(sin(uT*.31+aO.w*30.),cos(uT*.27+aO.z*30.))*2.2-uC+S*.5,S)-S*.5+uC;q=vec3(p.x,land(p)+.5+2.6*aO.z*aO.z+.35*sin(uT*.8+aO.x*40.),p.y);q+=(rt*position.x+up*position.y)*(.16+.2*aO.w)*uAmt;`,
  `float r=length(vU);float b=pow(.5+.5*sin(uT*(.9+vR.w)+vR.x*50.),2.5);float g=exp(-r*r*9.)*.55+exp(-r*r*90.)*1.4;gl_FragColor=vec4(mix(vec3(1.,.72,.25),vec3(.9,1.,.45),vR.y)*g*b*uAmt*smoothstep(1.,.6,r),1.);`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, order: 8 });

/* lit solids share one small paint shader */
const solid = (frag = '', o = {}) => SM(`attribute vec3 color;varying vec3 vW,vN,vC;varying vec2 vU;void main(){vU=uv;vC=color;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`,
  sky + `varying vec3 vW,vN,vC;varying vec2 vU;void main(){vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.),v=normalize(uCam-vW),c=vC;float tr=0.,em=0.;${frag}
  float l=dot(n,uSun);vec3 amb=mix(uShade,uMid,n.y*.5+.5);vec3 r=c*(amb*.75+uSunCol*max(l,0.)*.95);r+=uSunCol*pow(1.-max(dot(n,v),0.),3.)*max(dot(-v,uSun),0.)*.8;r+=c*uSunCol*tr;r=mix(r,c,em);gl_FragColor=vec4(fogged(r,vW),1.);}`, { side: THREE.DoubleSide, ...o });
const paint = (g, c) => { g = g.index ? g.toNonIndexed() : g; const k = col(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };

/* his name, standing in the field like hillside letters, tall grass around its feet */
const NAME = { z: -44, w: 42 };
async function name() {
  await document.fonts.load('800 400px "Shippori Mincho"'); const c = document.createElement('canvas'), x = c.getContext('2d'), P = portrait(); c.width = 2048; c.height = P ? 1640 : 620; x.font = '800 500px "Shippori Mincho"'; const fit = 1900 / x.measureText(P ? 'Jerry' : 'Jerry Zhu').width * 500 | 0; x.font = `800 ${fit}px "Shippori Mincho"`; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = '#fff';
  if (P) { x.fillText('Jerry', 1024, 700); x.fillText('Zhu', 1024, 1430); } else x.fillText('Jerry Zhu', 1024, 440);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; const w = P ? 21 : NAME.w, hh = w * c.height / c.width, g = new THREE.PlaneGeometry(w, hh), N = 9, grp = new THREE.Group();
  for (let i = 0; i < N; i++) { const m = SM(`varying vec2 vU;varying vec3 vW;void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`, sky + `uniform sampler2D tM;uniform float uI;varying vec2 vU;varying vec3 vW;void main(){float a=texture2D(tM,vU).a;if(a<.5)discard;float g=fbm(vW.xy*1.7);
      vec3 face=mix(vec3(.93,.27,.16),vec3(.72,.13,.12),smoothstep(.85,.1,vU.y))*(.86+.24*g);face*=1.-.18*smoothstep(.6,.72,fbm(vW.xy*vec2(5.,.8)));face*=1.-.16*smoothstep(.55,.25,vU.y);vec3 side=vec3(.36,.07,.10)+uSunCol*.1*(uI/8.);gl_FragColor=vec4(fogged(uI<.5?face:side,vW),1.);}`, { side: THREE.DoubleSide, u: { tM: { value: t }, uI: { value: i } } }); const k = new THREE.Mesh(g, m); k.position.z = -i * .16; grp.add(k); }
  grp.position.set(0, land(0, NAME.z) + hh * .5 - (P ? .4 : 1.2), NAME.z); scene.add(grp);
}

/* the maple */
const TREE = V(25, 0, -198); TREE.y = land(25, -198);
{ const parts = [], tips = []; const limb = (a, d, len, r, n) => { let p = a.clone(), dir = d.clone(); const pts = [p.clone()]; for (let i = 0; i < 4; i++) { dir.add(V(R() - .5, (R() - .35) * .5, R() - .5).multiplyScalar(.42)).normalize(); p = p.clone().addScaledVector(dir, len / 4); pts.push(p.clone()); }
    const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 7, 1, n > 3 ? 9 : 5), A = g.attributes.position, cv = new THREE.CatmullRomCurve3(pts), rs = n > 3 ? 9 : 5; for (let i = 0; i <= 7; i++) { const c = cv.getPointAt(i / 7), k = r * lerp(1, .62, i / 7) * (n === 5 ? 1 + 1.3 * Math.exp(-i * 1.5) : 1); for (let j = 0; j <= rs; j++) { const q = i * (rs + 1) + j; A.setXYZ(q, c.x + (A.getX(q) - c.x) * k, c.y + (A.getY(q) - c.y) * k, c.z + (A.getZ(q) - c.z) * k); } } parts.push(paint(g, '#4b3430')); if (n <= 2) tips.push(p, pts[2]); if (!n) return;
    const k = n > 3 ? 4 : 3; for (let i = 0; i < k; i++) { const az = i / k * 6.283 + R() * 1.4, o = V(Math.cos(az), .42 + R() * .5, Math.sin(az)); limb(p, dir.clone().multiplyScalar(.75).add(o.multiplyScalar(.85)).normalize(), len * (.7 + R() * .14), r * .6, n - 1); } };
  limb(V(0, -.5, 0), V(-.1, 1, .05), 5.4, .78, 5); const g = mergeGeometries(parts), t = add(g, solid('c*=.75+.5*vnoise(vW*vec3(5.,1.2,5.));')); t.position.copy(TREE);
  const N = 30000 * (q < 1 ? .5 : 1) | 0, L = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1), a = new Float32Array(N * 3), s = new Float32Array(N * 4), c = V(0, 11, 0); L.index = b.index; L.setAttribute('position', b.attributes.position); L.setAttribute('uv', b.attributes.uv);
  for (let i = 0; i < N; i++) { const p = tips[R() * tips.length | 0], o = V(R() - .5, R() - .5, R() - .5).normalize().multiplyScalar(1.55 * Math.cbrt(R())); a.set([p.x + o.x, p.y + o.y * .72, p.z + o.z], i * 3); const n = V(p.x + o.x, p.y - 8.5 + o.y * 2, p.z + o.z).normalize().addScaledVector(o, .34).normalize(); s.set([n.x, n.y, n.z, R()], i * 4); }
  L.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 3)); L.setAttribute('aN', new THREE.InstancedBufferAttribute(s, 4)); L.instanceCount = N;
  const m = add(L, SM(uni + `attribute vec3 aP;attribute vec4 aN;varying vec2 vU;varying vec3 vW,vN;varying float vS;void main(){vU=uv*2.-1.;vS=aN.w;vN=aN.xyz;vec3 q=(modelMatrix*vec4(aP,1.)).xyz;float g=texture2D(uNoise,q.xz*.02-uWind*uT*.05).r;q.xz+=uWind*(g-.3)*.55+.07*sin(uT*2.3+aN.w*60.);float r=aN.w*90.+sin(uT*1.9+aN.w*40.)*.35;vec3 u=normalize(vec3(cos(r),sin(r*1.7)*.6,sin(r))),v=normalize(cross(u,normalize(aN.xyz+.3)));q+=(u*position.x+v*position.y)*(.30+.24*aN.w);vW=q;gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`,
    sky + `varying vec2 vU;varying vec3 vW,vN;varying float vS;void main(){float a=atan(vU.y,vU.x),r=length(vU);if(r>.46+.44*pow(abs(cos(a*2.5)),.7))discard;vec3 v=normalize(uCam-vW);float l=dot(normalize(vN),uSun)*.5+.5;vec3 c=mix(vec3(.50,.06,.10),vec3(.96,.31,.12),smoothstep(.18,.82,l+vS*.25));c=mix(c,vec3(1.,.64,.22),pow(l,4.)*.55+step(.93,vS)*.4);c*=mix(.5,1.06,smoothstep(.1,.8,l));c*=mix(vec3(1.),uLit*1.05,.35);c+=uSunCol*vec3(1.,.5,.2)*pow(max(dot(-v,uSun),0.),4.)*.55*smoothstep(.2,.7,l);gl_FragColor=vec4(fogged(c,vW),1.);}`, { side: THREE.DoubleSide })); m.position.copy(TREE); }

/* windmills on the ridge */
const sails = [];
for (const [x, z, s] of [[-40, -338, 1], [-66, -364, 1.15], [-92, -398, 1.3], [-50, -422, 1.05]]) {
  const y = land(x, z) - .4, prof = [[2.9, 0], [2.75, .5], [2.35, 5], [1.95, 10.4], [2.15, 10.5], [2.15, 10.8]].map(a => new THREE.Vector2(...a));
  const G = [paint(new THREE.LatheGeometry(prof, 12), '#f4e6d2'), paint(new THREE.ConeGeometry(2.45, 2.5, 12).translate(0, 12.05, 0), '#8a4b3c'), paint(new THREE.BoxGeometry(1.15, 2.1, .3).translate(0, 1.2, 2.72), '#4c5a63')];
  for (const [a, b, c] of [[0, 5, 2.3], [.0, 8, 2.12]]) G.push(paint(new THREE.BoxGeometry(.75, 1, .24).translate(a, b, c), '#415566'));
  G.push(paint(new THREE.CylinderGeometry(.2, .2, 2.4, 8).rotateX(Math.PI / 2).translate(0, 11.1, 2.5), '#5a3d31'));
  const m = add(mergeGeometries(G), solid(`float k=vnoise(vW*1.7);c*=.9+.16*k;if(vC.r>.9){float b=smoothstep(.62,.7,vnoise(vW*vec3(.9,.5,.9)+3.));c=mix(c,vec3(.80,.60,.46),b*.4);}if(vC.r>.5&&vC.r<.6)c*=.82+.25*step(.5,fract(vW.y*3.2+k*.3));if(vC.b>.39&&vC.r<.27&&uNight+.25>.3)em=0.;`)); m.position.set(x, y, z); m.scale.setScalar(s); m.rotation.y = .5;
  const S = []; for (let i = 0; i < 4; i++) { const b = []; b.push(new THREE.BoxGeometry(.17, 8.3, .15).translate(0, 4.15, 0)); for (let j = 0; j < 11; j++) b.push(new THREE.BoxGeometry(1.5, .07, .06).translate(.78, 1.5 + j * .65, 0)); b.push(new THREE.BoxGeometry(.07, 6.6, .06).translate(1.5, 4.75, 0), new THREE.BoxGeometry(.05, 6.6, .05).translate(.8, 4.75, 0)); for (const g of b) S.push(paint(g.rotateZ(i * Math.PI / 2), '#6e4c3b'));
    S.push(paint(new THREE.PlaneGeometry(1.4, 5.2).translate(.78, 5.1, -.06).rotateZ(i * Math.PI / 2), '#ffeccb')); }
  const r = add(mergeGeometries(S), solid('if(vC.g>.85)tr=.5*max(dot(-v,uSun),0.);')); r.position.copy(V(0, 11.1, 3.75).multiplyScalar(s).applyAxisAngle(V(0, 1, 0), .5)).add(m.position); r.scale.setScalar(s); r.rotation.y = .5; r.rotation.order = 'YXZ'; r.sp = .32 + R() * .2; sails.push(r);
}

/* the pond and its lanterns. Every reflection is traced against the real sky and the real lanterns. */
const NL = 9, lamps = Array.from({ length: NL }, () => new THREE.Vector4()), LB = []; for (let i = 0; i < NL; i++) LB.push([(i - 4) * 5.6 + (R() - .5) * 4, -506 - R() * 34, .8 + R() * .7]);
add(new THREE.CircleGeometry(POND[2] * 1.5, 64).rotateX(-Math.PI / 2).translate(POND[0], WATER, POND[1]), SM(`varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`,
  sky + `uniform vec4 uL[${NL}];varying vec3 vW;void main(){vec3 v=vW-uCam;float D=length(v);v/=D;vec2 p=vW.xz;float f=1./(1.+D*.035);
  vec2 g=(vec2(texture2D(uNoise,p*.06+uT*.012).r,texture2D(uNoise,p*.06+.5-uT*.010).r)-.5)*.10+(vec2(texture2D(uNoise,p*.23-uT*.03).r,texture2D(uNoise,p*.23+.37+uT*.026).r)-.5)*.085*f;
  vec2 d=p-uDisc.xz;float l=length(d),low=smoothstep(3.2,.3,uDisc.y-(${WATER}));g+=d/(l+.1)*sin(l*3.-uT*7.)*exp(-l*.17)*.10*low;d=p-uGustAt;l=length(d);g+=d/(l+.1)*sin(l*2.4-uGustAge*14.)*exp(-pow((l-uGustAge*6.)*.3,2.))*.15*exp(-uGustAge*.5);
  vec3 n=normalize(vec3(g.x,1.,g.y)),r=reflect(v,n);r.y=abs(r.y);float F=.05+.95*pow(1.-max(dot(-v,n),0.),5.);F=mix(F,1.,.35);
  vec3 c=mix(mix(uRoot,uZen,.35)*.5,sky(normalize(r),1.),F);
  for(int i=0;i<${NL};i++){vec3 w=uL[i].xyz-vW;float t=max(dot(w,r),0.);vec3 q=w-r*t;float s=uL[i].w;float e=dot(q*vec3(1.,.62,1.),q*vec3(1.,.62,1.))/(s*s);c+=vec3(1.,.56,.2)*(exp(-e*5.)*1.15+exp(-e*.55)*.13)*uLamp*2.;}
  gl_FragColor=vec4(dither(fogged(c,vW),gl_FragCoord.xy),1.);}`, { u: { uL: { value: lamps } } }));
const lantG = new THREE.LatheGeometry([[.0, 0], [.30, .0], [.33, .06], [.5, .22], [.58, .5], [.56, .8], [.44, 1.04], [.30, 1.12], [.27, 1.1]].map(a => new THREE.Vector2(...a)), 28); paint(lantG, '#ffffff');
const lanterns = LB.map(([x, z, s]) => { const g = lantG.toNonIndexed(); paint(g, '#ffd9a0'); const m = add(g, solid(`float y=vU.y;float rib=smoothstep(.30,.5,abs(fract(y*11.)-.5));float f=.9+.1*sin(uT*7.+vW.x*9.)*sin(uT*4.3+vW.z);c=mix(vec3(1.,.48,.14),vec3(1.,.90,.58),exp(-pow((y-.42)*2.6,2.)))*f*1.12;c*=1.-.28*rib;c=mix(c,vec3(.22,.10,.07),step(.9,y)+step(y,.06));em=.96;`)); m.scale.setScalar(s); m.base = V(x, WATER, z); return m; });

/* the disc, and the ribbon of air behind it */
const discProf = [[0, .055], [.5, .053], [.78, .043], [.9, .022], [.975, -.02], [1, -.075], [.985, -.125], [.955, -.135], [.935, -.10], [.925, -.045], [.87, -.005], [.5, .02], [0, .024]].map(a => new THREE.Vector2(...a)).reverse();
const disc = add(paint(new THREE.LatheGeometry(discProf, 72), '#ffffff'), solid(`vec2 q=vec2(sin(vU.x*6.2831),cos(vU.x*6.2831));float y=vU.y,top=step(.5,y);float ring=smoothstep(.012,.0,abs(y-.80)-.018)+smoothstep(.008,0.,abs(y-.755)-.004);float a=vU.x*6.2831;float ray=smoothstep(.2,.0,abs(sin(a*3.5))-.12)*step(.84,y)*step(y,.955);c=mix(vec3(1.,.985,.95),vec3(.93,.64,.12),clamp(ring+ray,0.,1.)*top);tr=.5*max(dot(-v,uSun),0.);em=.22;`), 1); disc.scale.setScalar(.42); disc.rotation.order = 'YXZ';
const RN = 60, ribG = new THREE.BufferGeometry(), ribP = new Float32Array((RN + 1) * 6), ribA = new Float32Array((RN + 1) * 4); { const ix = []; for (let i = 0; i < RN; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); for (let i = 0; i <= RN; i++) ribA.set([i / RN, -1, i / RN, 1], i * 4); ribG.setIndex(ix); ribG.setAttribute('position', new THREE.BufferAttribute(ribP, 3)); ribG.setAttribute('a', new THREE.BufferAttribute(ribA, 2)); }
const ribbon = add(ribG, SM(`attribute vec2 a;varying vec2 vA;void main(){vA=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, sky + `varying vec2 vA;uniform float uO;void main(){float k=1.-vA.x;float s=smoothstep(.25,.0,abs(abs(vA.y)-.72))+.22*smoothstep(1.,.2,abs(vA.y));gl_FragColor=vec4(mix(vec3(1.),uLit,.4),s*k*k*smoothstep(0.,.06,vA.x)*uO);}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, u: { uO: { value: .6 } } }), 7);

/* loose calligraphy of wind */
const strk = []; for (let i = 0; i < 9; i++) { const g = new THREE.BufferGeometry(), n = 70, P = new Float32Array((n + 1) * 6), A = new Float32Array((n + 1) * 4), ix = [], curl = R() > .55 ? 1 : 0, f = R() * 6; for (let j = 0; j <= n; j++) { const t = j / n; let x = t * 13, y = Math.sin(t * 5 + f) * .5; if (curl && t > .55) { const u = (t - .55) / .45 * 6.6, r = 1.15 * (1 - u / 9); x = 7.15 + Math.sin(u) * r + u * .22; y += (1 - Math.cos(u)) * r; } const w = .018 * Math.sin(t * Math.PI); P.set([x, y + w, 0, x, y - w, 0], j * 6); A.set([t, 1, t, -1], j * 4); if (j < n) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2); } g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('a', new THREE.BufferAttribute(A, 2));
  const m = add(g, SM(`attribute vec2 a;varying vec2 vA;void main(){vA=a;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}`, sky + `varying vec2 vA;uniform float uK;void main(){float w=smoothstep(uK-.42,uK-.1,vA.x)*smoothstep(uK,uK-.05,vA.x);gl_FragColor=vec4(mix(vec3(1.),uLit,.4),w*.55*(1.-.6*uNight));}`, { transparent: true, depthWrite: false, side: THREE.DoubleSide, u: { uK: { value: 0 } } }), 7); m.k = R() * 2; m.sp = .3 + R() * .2; m.place = () => { m.position.set(cam.position.x - 8 + (R() - .5) * 18, Math.max(cam.position.y, land(cam.position.x, cam.position.z) + 2) + R() * 4.5 - .6, cam.position.z - 9 - R() * 16); m.rotation.set(0, -.25 + R() * .3, (R() - .5) * .12); }; strk.push(m); }

/* geese, obviously */
const geese = (() => { const N = 15, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.9, -.12, 0, .6, .12, 0, .6, 0, 0, -.25, -.35, 0, .3, -1.5, 1, .25, 0, 0, -.25, 1.5, 1, .25, .35, 0, .3], 3)); const a = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const s = i % 2 ? 1 : -1, k = Math.ceil(i / 2); a.set([s * k * 2.1 + R() * .5, (R() - .5) * .7, k * 1.7 + R() * .6, R()], i * 4); } g.setAttribute('aO', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = N;
  return add(g, SM(`attribute vec4 aO;uniform float uT;uniform vec3 uO;varying vec3 vW;void main(){vec3 p=position;float f=sin(uT*5.2+aO.w*1.5+aO.z*.4);p.y*=f*.62+.12;p.x*=1.-.12*abs(f);p+=aO.xyz;p.y+=f*-.06;p=p*1.15+uO;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, sky + `varying vec3 vW;void main(){gl_FragColor=vec4(fogged(mix(uShade*.42,uZen*.3,.5),vW),1.);}`, { side: THREE.DoubleSide, u: { uO: { value: V(0, 40, 0) } } })); })();

/* fireflies that can spell */
const WORDS = ['ultimate', 'acapella', 'dance', 'gardening'], WZ = -694; let words;
async function swarm() {
  await document.fonts.load('600 200px "Shippori Mincho"'); const N = small ? 2400 : 4200, g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1), sh = []; g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); const c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = 1400; c.height = 360;
  for (const w of WORDS) { x.clearRect(0, 0, 1400, 360); x.font = '600 290px "Shippori Mincho"'; x.textAlign = 'center'; x.fillStyle = '#fff'; x.fillText(w, 700, 245, 1360); const d = x.getImageData(0, 0, 1400, 360).data, pts = []; for (let i = 0; i < 1400 * 360; i++) if (d[i * 4 + 3] > 120) pts.push(i); const a = new Float32Array(N * 2); for (let i = 0; i < N; i++) { const k = pts[R() * pts.length | 0]; a[i * 2] = ((k % 1400) - 700) / 1400; a[i * 2 + 1] = (200 - (k / 1400 | 0)) / 1400; } sh.push(a); }
  sh.forEach((a, i) => g.setAttribute('aW' + i, new THREE.InstancedBufferAttribute(a, 2))); const r = new Float32Array(N * 4).map(R); g.setAttribute('aO', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = N;
  words = add(g, SM(uni + landG + `attribute vec4 aO;attribute vec2 aW0,aW1,aW2,aW3;uniform float uK,uS,uOn;varying vec2 vU;varying vec4 vR;varying float vF;void main(){vU=uv*2.-1.;vR=aO;float i=clamp(uK,0.,3.999),f=fract(i);i=floor(i);vec2 w=i<.5?aW0:i<1.5?aW1:i<2.5?aW2:aW3;
    float form=smoothstep(.02,.34,f-aO.x*.1)*(1.-smoothstep(.80,.98,f+aO.y*.06))*uOn;float t=uT*.35+aO.w*40.;vec3 a=vec3((aO.x-.5)*58.+sin(t)*3.,0.,${WZ.toFixed(1)}+(aO.y-.5)*38.+cos(t*.8)*3.);a.y=land(a.xz)+.5+aO.z*aO.z*11.+sin(t*1.3)*.5;
    vec3 b=vec3(w.x*uS,land(vec2(0.,${WZ.toFixed(1)}))+9.4+w.y*uS,${WZ.toFixed(1)});b+=vec3(sin(t*3.),cos(t*2.6),sin(t*2.1))*.075;vec3 q=mix(a,b,form);q+=vec3(sin(form*3.14+aO.w*6.),cos(aO.z*6.),sin(aO.y*9.))*sin(form*3.1416)*3.2;vF=form;
    ${bill}q+=(rt*position.x+up*position.y)*(mix(.36,.33,form)*(.55+.8*aO.z));gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, uni + `uniform float uOn;varying vec2 vU;varying vec4 vR;varying float vF;void main(){float r=length(vU);float b=mix(pow(.5+.5*sin(uT*(1.+vR.w)+vR.x*50.),3.),.72+.28*sin(uT*3.+vR.w*40.),vF);float g=exp(-r*r*8.)*.42+exp(-r*r*50.)*1.05;gl_FragColor=vec4(mix(vec3(1.,.56,.12),vec3(1.,.80,.30),vR.y)*g*b*uOn*smoothstep(1.,.6,r),1.);}`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, u: { uK: { value: 0 }, uS: { value: 30 }, uOn: { value: 0 } } }), 8); }

/* camera, gaze and disc as keyed splines. y is height above the land under it. */
const K = [ // p, cam, look, disc
  [0, [0, 1.0, 2], [0, 5.9, -44], [-9, 5.5, 16]], [.045, [0, 1.15, -3], [0, 6.2, -50], [-3.2, 3.4, -9]], [.10, [1, 7, -17], [1, 8, -70], [1.5, 10.5, -34]], [.17, [5, 15, -52], [4, 9, -130], [9, 10.5, -78]],
  [.235, [2, 4.2, -118], [13, 6, -190], [8.5, 2.2, -133]], [.30, [-5, 2.1, -158], [12, 7.4, -198], [5, 1.5, -169]], [.375, [3, 3.4, -172], [12, 8.5, -202], [19, 5, -183]], [.435, [20, 10, -252], [-12, 9, -350], [10, 10, -272]],
  [.49, [-10, 3.4, -306], [-42, 7.6, -366], [-19, 2.2, -320]], [.555, [-4, 5.4, -318], [-45, 7, -376], [-18, 8, -340]], [.615, [2, 9.5, -420], [0, 1, -520], [-2, 6.5, -440]], [.665, [0, 3.2, -474], [0, 3.0, -530], [3.4, 2.1, -489]], [.735, [0, 3.0, -484], [0, 4.6, -540], [-7, 2.0, -506]],
  [.785, [0, 11, -600], [0, 7, -690], [4, 12, -622]], [.82, [0, 2.1, -651], [0, 6.0, -694], [6, 2.0, -664]], [.90, [0, 2.4, -659], [0, 6.6, -694], [9, 3.4, -676]], [.945, [0, 4.5, -712], [0, 15, -770], [2, 5, -728]], [1, [0, .95, -757], [0, 13.5, -800], [1.5, .50, -762.2]]];
const ev = (p, ch, axis) => { let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++; const g = j => K[clamp(j, 0, K.length - 1)], a = g(i), b = g(i + 1), z = g(i - 1), c = g(i + 2), d = b[0] - a[0], t = clamp((p - a[0]) / d), v = k => k[ch][axis], m = (u, w) => (u[0] === w[0] ? 0 : (v(w) - v(u)) / (w[0] - u[0])) * d, m0 = m(z, b), m1 = m(a, c), t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * v(a) + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * v(b) + (t3 - t2) * m1; };
const at = (p, ch, out) => { const x = ev(p, ch, 0), z = ev(p, ch, 2); return out.set(x, Math.max(land(x, z), WATER) + Math.max(ev(p, ch, 1), .42), z); };

/* finish */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); composer.addPass(new RenderPass(scene, cam)); const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .2, .7, .97); composer.addPass(bloom);
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uS: { value: new THREE.Vector3() }, uC: U.uSunCol, uT: U.uT, uA: { value: 1 }, uN: U.uNight }, vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`, fragmentShader: `uniform sampler2D tDiffuse;uniform vec3 uS,uC;uniform float uT,uA,uN;varying vec2 v;float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  void main(){vec3 c=texture2D(tDiffuse,v).rgb;vec2 d=(v-uS.xy)*vec2(uA,1.);float l=length(d);c+=uC*uS.z*(exp(-l*2.6)*.09+exp(-l*9.)*.12);
  if(uS.z>.01){vec3 g=vec3(0.);vec2 st=(uS.xy-v)/14.*.55,p=v+st*h(gl_FragCoord.xy+fract(uT));for(int i=0;i<14;i++){vec3 s=texture2D(tDiffuse,p).rgb;g+=max(s-vec3(.93,.8,.6),0.);p+=st;}c+=g/14.*uC*uS.z*.34*exp(-l*1.2);}
  c=max(c,0.)*mix(.93,1.,uN);vec3 hi=.70+.30*tanh((c-.70)/.42);c=mix(c,hi,step(.70,c));c=mix(c,c*c*(3.-2.*c),.22);float L=dot(c,vec3(.3,.59,.11));c=mix(vec3(L),c,1.10);vec2 e=v-.5;c*=1.-dot(e,e)*.36;c+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*.018;gl_FragColor=vec4(c,1.);}` }); composer.addPass(grade);
function size() { const r = dpr(small ? 1.5 : 1.5); renderer.setPixelRatio(r); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(r); composer.setSize(innerWidth, innerHeight); bloom.setSize(innerWidth * r / 2, innerHeight * r / 2); cam.aspect = innerWidth / innerHeight; cam.fov = portrait() ? 64 : 48; cam.updateProjectionMatrix(); grade.uniforms.uA.value = cam.aspect; }
addEventListener('resize', size); size();

const ray = new THREE.Raycaster(), hit = p => { ray.setFromCamera(p, cam); const { origin: o, direction: d } = ray.ray; for (let t = .5; t < 90; t *= 1.07) { const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t; if (y < Math.max(land(x, z) + .4, WATER)) return [x, z]; } };
addEventListener('click', e => { if (e.target.closest?.('a')) return; const w = hit(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2)); if (w) { U.uGustAt.value.set(...w); U.uGustAge.value = 0; } });
const look = V(0, 0, 0), dp = V(0, 0, 0), dq = V(0, 0, 0), sv = V(0, 0, 0), m2 = new THREE.Vector2(); let lastPx = 0, lastPy = 0, roll = 0;
await Promise.all([name(), swarm()]);
renderer.compile(scene, cam);
let shown = 0;
loop((t, dt) => {
  const p = scroll.p; U.uT.value = reduced ? 4 : t; paintDay(p);
  at(p, 1, cam.position); at(p, 2, look); const w = reduced ? 0 : 1; cam.position.x += pointer.sx * .35 * w; cam.position.y += (Math.sin(t * .5) * .05 + pointer.sy * .12) * w; cam.up.set(roll = damp(roll, clamp((ev(p + .01, 1, 0) - ev(p - .01, 1, 0)) * .006 * Math.min(1, Math.abs(scroll.v) * 12), -.1, .1), 2, dt), 1, 0); cam.lookAt(look); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position);
  const fx = -cam.matrixWorld.elements[8], fz = -cam.matrixWorld.elements[10], fl = Math.hypot(fx, fz) || 1; for (const m of [nearG, farG, flowers, petals, flies]) m.material.uniforms.uC.value.set(cam.position.x + fx / fl * m.S * .4, cam.position.z + fz / fl * m.S * .4);
  ground.material.uniforms.uAt.value.set(Math.round(cam.position.x / 2) * 2, Math.round(cam.position.z / 2) * 2);
  /* disc */ const land1 = smooth(.985, 1, p); at(p, 3, dp); dp.y += Math.sin(t * 1.3) * .12 * (1 - land1) * w; dp.x += Math.sin(t * .7) * .2 * (1 - land1) * w; const fly = smooth(0, .02, p); dp.lerp(look, 0); disc.position.copy(dp); U.uDisc.value.copy(dp); const bank = clamp((ev(p + .008, 3, 0) - ev(p - .008, 3, 0)) * .05, -.6, .6); disc.rotation.set(.16 + Math.sin(t * .9) * .05 * w + land1 * .5, t * 9 * (1 - land1) * w, 0); disc.rotation.order = 'ZXY'; disc.rotation.z = -bank - .1 + land1 * .2; disc.visible = fly > 0;
  for (let i = 0; i <= RN; i++) { const k = i / RN, pp = Math.max(0, p - k * .019); at(pp, 3, dq); dq.y += Math.sin((t - k) * 1.3) * .12 * w; dq.x += Math.sin((t - k) * .7) * .2 * w; const o = .40 * (1 - k * .6); ribP.set([dq.x - o, dq.y + bank * o, dq.z, dq.x + o, dq.y - bank * o, dq.z], i * 6); } ribG.attributes.position.needsUpdate = true; ribbon.material.uniforms.uO.value = .55 * smooth(.01, .05, p) * (1 - land1);
  /* living things */ for (const s of sails) s.rotation.z = -t * s.sp * w; for (const s of strk) { s.k += dt * s.sp * w; if (s.k > 1.5) { s.k = -R() * .9; s.place(); } s.material.uniforms.uK.value = s.k; }
  const ga = (t * .016) % 1; geese.material.uniforms.uO.value.set(lerp(-70, 90, ga), cam.position.y + 23 + Math.sin(t * .3), cam.position.z - 120); geese.visible = p < .74;
  const lit = smooth(.55, .68, p); U.uLamp.value = lit * (p < .76 ? 1 : 0) || 0; lanterns.forEach((l, i) => { l.position.copy(l.base); l.position.y += Math.sin(t * .8 + i * 2) * .05 + .02; l.rotation.z = Math.sin(t * .6 + i) * .06; l.visible = p > .5 && p < .82; lamps[i].set(l.base.x, l.position.y + .5 * l.scale.x, l.base.z, l.scale.x); });
  const on = smooth(.785, .82, p) * (1 - smooth(.915, .94, p)); words.visible = on > 0; words.material.uniforms.uOn.value = on; words.material.uniforms.uK.value = clamp((p - .803) / .112, 0, .9999) * 4; words.material.uniforms.uS.value = portrait() ? 19 : 46; if (p > .76) { U.uLamp.value = on * .8; U.uLampP.value.set(0, land(0, WZ) + 2, WZ + 2); } else U.uLampP.value.set(0, WATER - 8, -500);
  flies.material.uniforms.uAmt.value = smooth(.62, .8, p); petals.material.uniforms.uAmt.value = 1 - .6 * smooth(.6, .8, p); words && 0;
  /* hand in the grass */ if (pointer.moved && !coarse) { const sp = Math.hypot(pointer.x - lastPx, pointer.y - lastPy); lastPx = pointer.x; lastPy = pointer.y; m2.set(pointer.x, pointer.y); const g = hit(m2); if (g) { U.uPush.value.x = damp(U.uPush.value.x > 900 ? g[0] : U.uPush.value.x, g[0], 12, dt); U.uPush.value.y = damp(U.uPush.value.y > 900 ? g[1] : U.uPush.value.y, g[1], 12, dt); } U.uPush.value.z = damp(U.uPush.value.z, Math.min(1, .45 + sp * 30), 4, dt); }
  U.uGustAge.value += dt; sv.copy(U.uSun.value).multiplyScalar(1000).add(cam.position).project(cam); const vis = sv.z < 1 && Math.abs(sv.x) < 1.5 && Math.abs(sv.y) < 1.6 ? 1 : 0; grade.uniforms.uS.value.set(sv.x * .5 + .5, sv.y * .5 + .5, damp(grade.uniforms.uS.value.z, vis * (1 - U.uNight.value), 4, dt));
  composer.render(dt); if (++shown === 3) ready();
});
