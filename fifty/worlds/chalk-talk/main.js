import * as THREE from 'three';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { loop, scroll, pointer, ready, h, dpr, clamp, lerp, smooth, damp, map, audio, reduced, coarse, rng } from '/shared/kit.js';
import { noise } from '/shared/glsl.js';
import { pages } from './plays.js'; import { COL } from './pen.js';
import { chalk, eraser, whistle, tape, disc, frame as woodFrame, wallTex, gobo } from './props.js';
const $ = s => document.querySelector(s), V3 = (...a) => new THREE.Vector3(...a), lin = c => new THREE.Color(c);
let tall = innerHeight > innerWidth * 1.05; const BW = tall ? 9 : 16, BH = tall ? 17 : 9, ROWS = tall ? 8 : 5;
await Promise.all([document.fonts.load('60px "Covered By Your Grace"'), document.fonts.load('30px "Patrick Hand"')]);

const R = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.12;
const C3 = new CSS3DRenderer({ element: $('#css') }), scene = new THREE.Scene(), cs = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 120); scene.background = lin('#0e1211');
{ const pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .05).texture; scene.environmentIntensity = .16; }

/* ---------------- pages ---------------- */
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
const P = pages.map((mk, i) => { const p = mk(tall); const el = h('section.page', { style: `width:${BW * 100}px;height:${BH * 100}px` }, ...p.dom); const o = new CSS3DObject(el); o.scale.setScalar(.01); o.position.z = .02; cs.add(o); p.el = el; p.o = o; p.tex = blank; p.kids = p.dom.flatMap(d => d.matches('.notes,.stats,.end,.lead') ? [...d.children] : [d]); p.on = null; return p; });
async function bake(i) { const { data, W, H } = await P[i].pen.bake(tall ? 1.3 : 1.36); const t = new THREE.DataTexture(data, W, H, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; P[i].tex = t; }

/* ---------------- slate ---------------- */
const userC = document.createElement('canvas'); userC.width = BW * 110; userC.height = BH * 110; const ug = userC.getContext('2d'); ug.lineCap = 'round'; const uTex = new THREE.CanvasTexture(userC); uTex.flipY = false;
const chalkGL = /* glsl */`${noise}
float toothN(vec2 p){return vnoise(p*95.)*.55+vnoise(p*212.+7.)*.45;}
float grain(float d,vec2 p){float n=toothN(p);return smoothstep(n-.20,n+.26,d*1.12)*(.80+.28*vnoise(p*31.));}`;
const B = { tA: { value: blank }, tB: { value: blank }, tG: { value: blank }, tU: { value: uTex }, qB: { value: 0 }, eE: { value: 0 }, uT: { value: 0 }, uBd: { value: new THREE.Vector2(BW, BH) }, uRows: { value: ROWS }, uUser: { value: 1 } };
const slate = new THREE.MeshStandardMaterial({ roughness: .82, color: '#ffffff' });
slate.onBeforeCompile = s => { Object.assign(s.uniforms, B); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=uv;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vB;uniform sampler2D tA,tB,tG,tU;uniform float qB,eE,uT,uRows,uUser;uniform vec2 uBd;${chalkGL}
float wiped(vec2 v,float e){float y=v.y*uRows;float r=floor(y);float x=mod(r,2.)<.5?v.x:1.-v.x;float edge=.018*(vnoise(vec2(v.x*40.,v.y*60.))-.5)+.03*pow(abs(fract(y)-.5)*2.,3.);return smoothstep(x+edge-.012,x+edge+.012,(e*uRows-r)*1.12-.06);}`)
    .replace('#include <map_fragment>', `
vec2 v=vec2(vB.x,1.-vB.y); vec2 p=v*uBd;
float m1=fbm(p*.42),m2=fbm(p*vec2(1.6,3.3)+20.);
vec3 base=mix(vec3(.020,.028,.027),vec3(.036,.048,.044),m1);
// years of wiping: broad arcs of dust that never quite left
vec2 c1=p-vec2(uBd.x*.28,uBd.y*1.5),c2=p-vec2(uBd.x*.8,-uBd.y*.55);
float arc=fbm(vec2(length(c1)*5.5,atan(c1.y,c1.x)*2.2))*smoothstep(.35,.75,fbm(p*.33+4.))+fbm(vec2(length(c2)*6.5,atan(c2.y,c2.x)*2.6+9.))*smoothstep(.40,.8,fbm(p*.29+40.));
base+=vec3(.034,.037,.035)*pow(clamp(arc,0.,1.6),1.7)*(.6+.6*toothN(p));
base+=vec3(.03)*smoothstep(.80,.0,(uBd.y-p.y))*vnoise(vec2(p.x*7.,p.y*2.)); // dust gathers low
float scr=smoothstep(.985,1.,vnoise(vec2(p.x*.7+p.y*9.,p.y*.4-p.x*13.)))*.02; base+=scr;
float er=wiped(v,eE);
// ghosts
vec2 sm=vec2(.004*(vnoise(p*7.)-.5),0.);
vec3 gh=textureLod(tG,v+sm,2.4).rgb*.035*(.4+m2); vec3 ga=textureLod(tA,v+sm*2.,2.2).rgb*.5+textureLod(tA,v+vec2(.012,.003),3.).rgb*.28+textureLod(tA,v-vec2(.02,-.004),3.).rgb*.22; ga*=.085*(.35+1.3*m2)*(.6+.5*toothN(p));
base+=gh*mix(.4,1.,er)+ga*er;
vec4 A=texture2D(tA,v),C=texture2D(tB,v); float da=max(max(A.r,A.g),A.b),db=max(max(C.r,C.g),C.b);
float ka=grain(da,p)*(1.-er)*step(.02,da); vec3 alb=mix(base,pow(A.rgb/max(da,.01),vec3(2.2))*.86,ka);
float on=1.-smoothstep(qB-.004,qB+.006,C.a*1.0416-.016); float kb=grain(db,p)*on*er*step(.02,db); kb=qB<=0.?0.:kb;
float halo=on*er*textureLod(tB,v+vec2(0.,-.004),3.2).g*.035*step(.001,qB); alb+=halo*toothN(p);
alb=mix(alb,pow(C.rgb/max(db,.01),vec3(2.2))*.88,kb);
vec4 U=texture2D(tU,v); float du=U.a; float ku=grain(du,p)*step(.02,du)*uUser; alb=mix(alb,pow(U.rgb/max(du,.01),vec3(2.2))*.9,ku);
float chalky=max(max(ka,kb),ku); diffuseColor.rgb=alb;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.56+.25*m1+arc*.12,1.,chalky);')
    .replace('#include <normal_fragment_maps>', `{float e1=.012;float h0=toothN(p);vec3 nn=normalize(vec3((h0-toothN(p+vec2(e1,0.)))*.10,-(h0-toothN(p+vec2(0.,e1)))*.10,1.));normal=normalize(normal+vec3(nn.xy,0.)*(.6+chalky*1.6));}`); };
const board = new THREE.Mesh(new THREE.PlaneGeometry(BW, BH), slate); board.receiveShadow = true; scene.add(board);

/* ---------------- room ---------------- */
scene.add(woodFrame(BW, BH));
wallTex.repeat.set(7, 5); const wall = new THREE.Mesh(new THREE.PlaneGeometry(70, 50), new THREE.MeshStandardMaterial({ map: wallTex, bumpMap: wallTex, bumpScale: 3, roughness: .55 })); wall.position.set(0, 0, -.14); wall.receiveShadow = true; scene.add(wall);
const ledgeY = -BH / 2 - .30, pr = new THREE.Group(); scene.add(pr); const rr = rng(8), bx = tall ? 3.6 : 7.2;
const lay = (m, x, z, ry = 0) => { m.rotation.set(0, ry, Math.PI / 2); m.position.set(x, ledgeY + .085, z); pr.add(m); return m; };
[['#f4f1e6', 1.0], ['#ffd964', .62], ['#f4f1e6', .34], ['#ff9a86', .8], ['#9fd2f2', .5], ['#f4f1e6', .22]].forEach(([c, l], i) => lay(chalk(c, l), (tall ? .2 : 3.1) + i * (tall ? .55 : .74) * (i > 3 ? .9 : 1) + rr() * .2, .36 + rr() * .42, (rr() - .5) * .9));
for (let i = 0; i < 26; i++) { const c = chalk(['#f4f1e6', '#ffd964', '#ff9a86'][i % 3], .03 + rr() * .06, .016 + rr() * .02); c.position.set((rr() - .5) * BW * .92, ledgeY + .02, .2 + rr() * .75); c.rotation.set(rr() * 3, rr() * 3, rr() * 3); pr.add(c); }
const wh = whistle(); wh.scale.setScalar(tall ? .95 : 1.15); wh.position.set(tall ? -3.7 : 6.3, ledgeY + (tall ? .28 : .33), .62); wh.rotation.set(0, tall ? .1 : -.25, 0); pr.add(wh);
const tp = tape(); tp.scale.setScalar(tall ? .66 : .95); tp.position.set(tall ? 3.95 : -1.6, ledgeY, .62); pr.add(tp);
const dc = disc(); dc.scale.setScalar(tall ? .72 : .84); dc.position.set(tall ? -1.5 : -5.9, ledgeY + (tall ? 1.02 : 1.28), tall ? .50 : .62); dc.rotation.set(1.28, .25, 0); pr.add(dc);
const er = eraser(); er.scale.setScalar(tall ? 1.05 : 1.0); scene.add(er); const erHome = V3(tall ? 2.35 : 1.4, ledgeY + .34, .62);
const stick = chalk('#fbf8ee', .95, .085), stickP = new THREE.Group(); stick.rotation.x = Math.PI / 2 - .55; stickP.add(stick); scene.add(stickP); const stickHome = V3(tall ? -.2 : 2.6, ledgeY + .3, .7);
scene.traverse(o => { if (o.isMesh && o.material.envMapIntensity !== undefined) o.material.envMapIntensity = 1; });

/* ---------------- light ---------------- */
const sun = new THREE.SpotLight('#ffd2a0', 1, 0, .48, .35, 0); sun.map = gobo; gobo.colorSpace = THREE.SRGBColorSpace; sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; sun.shadow.camera.near = 8; sun.shadow.camera.far = 60; scene.add(sun, sun.target);
const lamp = new THREE.SpotLight('#ffcf92', 0, 0, .62, 1, 0); lamp.position.set(0, BH / 2 + 5, 9); lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0008; lamp.shadow.normalBias = .03; scene.add(lamp, lamp.target);
const hemi = new THREE.HemisphereLight('#cfe0ea', '#6a5238', 1); scene.add(hemi); const fill = new THREE.DirectionalLight('#bcd4e6', .3); fill.position.set(6, 2, 14); scene.add(fill);
//         sunI sunCol     sun x,y,z        hemi  hemiCol   lamp
const LIT = [[7.2, '#ffd3a2', -15, 7, 20, 1.15, '#9fb4c4', 0], [4.2, '#ffdcae', -10, 9, 22, 1.7, '#b9c6cc', 0], [3.8, '#ffe3bd', -5, 11, 24, 1.8, '#bccacf', 0], [.25, '#7f9cc8', 8, 12, 22, .42, '#5f7a98', 3.6], [5.2, '#ffb067', 15, 6, 22, 1.1, '#a7a9ba', 0], [4.0, '#ff9a5c', 17, 4.5, 20, 1.25, '#a89cb4', .6], [2.0, '#d98a78', 18, 3.5, 18, 1.2, '#9196b4', 1.7], [.6, '#8c86b8', 18, 3, 18, .85, '#7482a8', 3.0], [.35, '#6f8ac0', -12, 12, 20, .32, '#4a6080', 3.8]].map(l => l.map((v, i) => i === 1 || i === 6 ? lin(v) : v));

/* ---------------- tokens: X and O that get up and run ---------------- */
const ac = document.createElement('canvas'); ac.width = 768; ac.height = 256; { const g = ac.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 768, 256); g.lineCap = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 27; g.beginPath(); for (let a = -1.2; a < 5.35; a += .1) g.lineTo(128 + Math.cos(a) * (78 + 3 * Math.sin(a * 2)), 128 + Math.sin(a) * 80); g.stroke(); g.beginPath(); g.moveTo(312, 58); g.quadraticCurveTo(380, 120, 458, 202); g.moveTo(452, 54); g.quadraticCurveTo(392, 130, 316, 204); g.stroke(); g.beginPath(); g.ellipse(640, 128, 66, 66, 0, 0, 7); g.fillStyle = '#999'; g.fill(); g.lineWidth = 18; g.stroke(); g.lineWidth = 8; g.beginPath(); g.arc(640, 128, 34, 0, 7); g.stroke(); }
const aT = new THREE.CanvasTexture(ac); aT.generateMipmaps = true; const MAXT = 150, tg = new THREE.InstancedBufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); tg.setIndex([0, 1, 2, 0, 2, 3]); const iA = new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 4), 4), iB = new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 4), 4), iC = new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 3), 3); for (const a of [iA, iB, iC]) a.setUsage(THREE.DynamicDrawUsage); tg.setAttribute('iA', iA); tg.setAttribute('iB', iB); tg.setAttribute('iC', iC);
const tokU = { uA: { value: aT }, uL: { value: 1 }, uBd: B.uBd }; const tok = new THREE.Mesh(tg, new THREE.ShaderMaterial({ uniforms: tokU, transparent: true, depthWrite: false, vertexShader: `attribute vec4 iA,iB;attribute vec3 iC;varying vec2 vU,vP;varying vec3 vC;varying float vA;uniform vec2 uBd;void main(){float c=cos(iA.w),s=sin(iA.w);vec2 q=mat2(c,s,-s,c)*position.xy*iA.z;vec3 w=vec3(iA.xy+q,.012);vP=vec2(w.x+uBd.x*.5,uBd.y*.5-w.y);vU=vec2((iB.x+position.x*.5+.5)/3.,position.y*.5+.5);vC=iC;vA=iB.y;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, fragmentShader: `uniform sampler2D uA;uniform float uL;varying vec2 vU,vP;varying vec3 vC;varying float vA;${chalkGL}void main(){float d=texture2D(uA,vU).r;float a=grain(d,vP)*step(.03,d)*vA;gl_FragColor=vec4(vC*uL,a);
#include <colorspace_fragment>
}` })); tok.frustumCulled = false; scene.add(tok);
const sampleT = (pts, u) => { let i = 0; while (i < pts.length - 2 && u > pts[i + 1][0]) i++; const a = pts[i], b = pts[i + 1], k = smooth(0, 1, (u - a[0]) / Math.max(1e-4, b[0] - a[0])); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k)]; };
const cols = Object.fromEntries(Object.entries(COL).map(([k, v]) => [k, lin(v)])), GI = { o: 0, x: 1, d: 2 };
function drawTokens(toks, u, vis, t) { let n = 0; const jt = Math.floor(t * 10); for (const k of toks) for (let g = 0; g < 6; g++) { if (n >= MAXT) break; const uu = u - g * .016; if (g && uu < 0) continue; const [x, y] = sampleT(k.pts, clamp(uu)); if (g) { const [x1, y1] = sampleT(k.pts, clamp(u - (g - 1) * .016)); if (Math.hypot(x - x1, y - y1) < 5) continue; } const j = (a) => ((Math.sin((jt + n * 7 + a) * 127.1) * 43758.5) % 1) * .5; iA.setXYZW(n, x / 100 - BW / 2 + (g ? 0 : j(1) * .02), BH / 2 - y / 100 + (g ? 0 : j(2) * .02), (k.g === 'd' ? .20 : .30) * (k.s || 1), g ? 0 : j(3) * .16 + (k.g === 'd' ? t * 2 : 0)); iB.setXYZW(n, GI[k.g], vis * (g ? .20 / g : 1), 0, 0); const c = cols[k.c]; iC.setXYZ(n, c.r, c.g, c.b); n++; } tg.instanceCount = n; iA.needsUpdate = iB.needsUpdate = iC.needsUpdate = true; }

/* ---------------- dust ---------------- */
const ND = coarse ? 260 : 620, dp = new Float32Array(ND * 3), dv = new Float32Array(ND * 3), dl = new Float32Array(ND), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('life', new THREE.BufferAttribute(dl, 1)); let di = 0; const NM = Math.floor(ND * .35);
for (let i = 0; i < NM; i++) { dp[i * 3] = (Math.random() - .5) * BW * 1.1; dp[i * 3 + 1] = (Math.random() - .5) * BH * 1.2; dp[i * 3 + 2] = .4 + Math.random() * 5; dl[i] = .3 + Math.random() * .4; } di = NM;
const puff = (x, y, z, n, sp = .5) => { for (let k = 0; k < n; k++) { const i = di; di = di + 1 >= ND ? NM : di + 1; dp[i * 3] = x + (Math.random() - .5) * .12; dp[i * 3 + 1] = y + (Math.random() - .5) * .12; dp[i * 3 + 2] = z + Math.random() * .08; dv[i * 3] = (Math.random() - .5) * sp; dv[i * 3 + 1] = -Math.random() * sp * .4; dv[i * 3 + 2] = Math.random() * sp * .7; dl[i] = 1; } };
const dustM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uS: { value: 1 }, uC: { value: lin('#fff0d8') } }, vertexShader: 'attribute float life;varying float vL;uniform float uS;void main(){vL=life;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=uS*(.030+.05*(1.-life))/-m.z;}', fragmentShader: 'varying float vL;uniform vec3 uC;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uC,smoothstep(.5,.0,d)*vL*.34);}' }); const dust = new THREE.Points(dg, dustM); dust.frustumCulled = false; scene.add(dust);

/* ---------------- sound, only after the whistle ---------------- */
const au = audio(); let scratch, chk; const btn = $('#whistle');
async function blow() { const c = await au.start(); if (!scratch) { const b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .4 + (Math.random() * 2 - 1) * .6; d[i] = l * (Math.random() < .5 ? 1 : .55); } const s = c.createBufferSource(); s.buffer = b; s.loop = true; const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = .8; scratch = c.createGain(); scratch.gain.value = 0; s.connect(f).connect(scratch).connect(c.destination); s.start(); chk = f; }
  const t = c.currentTime, g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.13, t + .02); g.gain.setValueAtTime(.13, t + .16); g.gain.linearRampToValueAtTime(0, t + .2); g.gain.linearRampToValueAtTime(.15, t + .27); g.gain.setValueAtTime(.15, t + .85); g.gain.linearRampToValueAtTime(0, t + .97); const tr = c.createOscillator(), tg = c.createGain(); tr.frequency.value = 33; tg.gain.value = .06; tr.connect(tg).connect(g.gain); for (const f of [2230, 2490]) { const o = c.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(f * .9, t); o.frequency.exponentialRampToValueAtTime(f, t + .04); o.connect(g); o.start(t); o.stop(t + 1); } tr.start(t); tr.stop(t + 1); g.connect(c.destination); btn.setAttribute('aria-pressed', 'true'); btn.textContent = 'Chalk is audible now. Tweet again?'; kick = 1; }
btn.addEventListener('click', blow); let kick = 0;

/* ---------------- draw on it yourself ---------------- */
const ray = new THREE.Raycaster(), pl = new THREE.Plane(V3(0, 0, 1), 0), hit = V3(); let lastU = null, userInk = 0, uCol = ['#fbf8ee', '#ffd964', '#ff9a86', '#9fd2f2'], uci = 0, uMove = 0;
addEventListener('pointerdown', e => { if (e.target.closest?.('a,button')) return; lastU = null; drawing = true; uci = (uci + 1) % 4; }); addEventListener('pointerup', () => (drawing = false)); addEventListener('pointercancel', () => (drawing = false)); let drawing = false;
addEventListener('pointermove', e => { if (!drawing) return; ray.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam); if (!ray.ray.intersectPlane(pl, hit)) return; const x = (hit.x + BW / 2) * 110, y = (BH / 2 - hit.y) * 110; if (lastU) { const d = Math.hypot(x - lastU[0], y - lastU[1]); ug.strokeStyle = uCol[uci]; ug.lineWidth = clamp(11 - d * .05, 5.5, 10); ug.beginPath(); ug.moveTo(...lastU); ug.lineTo(x, y); ug.stroke(); uTex.needsUpdate = true; userInk = 1; uMove = Math.min(1, d / 30); if (Math.random() < .6) puff(hit.x, hit.y, .05, 1, .3); } lastU = [x, y]; });

/* ---------------- staging ---------------- */
const N = P.length, ends = [0]; [.085, .115, .115, .115, .125, .11, .12, .12, .095].forEach(w => ends.push(ends.at(-1) + w)); const tot = ends.at(-1); ends.forEach((e, i) => (ends[i] = e / tot));
// yaw, pitch (deg), zoom (1 = board fills the frame), look x, y
const CAM = tall ? [[10, 5, .98, 0, -1.2], [5, 2, 1.0, 0, 0], [-5, 2, 1.0, 0, 0], [5, -2, 1.0, 0, 0], [0, 0, 1, 0, 0], [-5, 2, 1.0, 0, 0], [4, 0, 1.0, 0, 0], [-4, 0, 1.0, 0, 0], [7, 6, .98, 0, -1.2]] : [[25, 6.5, .985, .12, -.62], [9, 2, 1.0, 0, -.2], [-10, 2, 1.0, 0, -.2], [8, -3, 1.0, 0, -.2], [0, 0, 1.0, 0, -.2], [-10, 3, 1.0, 0, -.2], [5, 1, 1.02, 0, -.15], [-6, 1, 1.02, 0, -.15], [-24, 7, .99, .1, -.7]];
const Rz = { x: 0, y: 0 }; const size = () => { const w = innerWidth, hh = innerHeight; R.setPixelRatio(dpr(1.6)); R.setSize(w, hh, false); C3.setSize(w, hh); cam.aspect = w / hh; cam.updateProjectionMatrix(); dustM.uniforms.uS.value = hh * R.getPixelRatio() * 1.7; }; addEventListener('resize', size); size();
const track = (p, i) => { p.rows ??= p.kids.map(k => { let y = k.offsetHeight / 2, n = k; while (n && n !== p.el) { y += n.offsetTop; n = n.offsetParent; } return y / (BH * 100); }); };
const tipV = V3(), prevTip = V3(), tgt = V3(), eV = V3(); const fol = [0, 0]; let heroQ = reduced ? 1 : .56, eraV = 0, lastE = 0, camS = null, lastI = -1;
function frame(t, dt) {
  const s = scroll.p; let i = 0; while (i < N - 1 && s >= ends[i + 1]) i++; const u = (s - ends[i]) / (ends[i + 1] - ends[i]); const cur = P[i], prev = P[i - 1];
  const e = i ? smooth(.0, .22, u) * .5 + clamp(u / .22) * .5 : 1; if (i === 0) heroQ = Math.min(1, heroQ + dt / 5.2); const q = i ? clamp((u - .17) / .40) : heroQ; B.uT.value = t;
  B.tA.value = prev ? prev.tex : blank; B.tB.value = cur.tex; B.tG.value = P[i - 2]?.tex || P[N - 1 - (i % 2)]?.tex || blank; B.qB.value = q; B.eE.value = e; B.uUser.value = userInk;
  if (i !== lastI && lastI >= 0) { userInk = 0; ug.clearRect(0, 0, userC.width, userC.height); uTex.needsUpdate = true; } lastI = i;
  // words on the slate
  P.forEach((p, j) => { const on = j === i ? q > 0 : j === i - 1 ? e < 1 : false; if (p.on !== on) { p.on = on; p.o.visible = on; } if (!on) return; track(p); p.kids.forEach((k, n) => { let a; if (j === i) { const f = i === 0 ? 0 : .30 + .62 * n / p.kids.length; a = i === 0 ? 1 : clamp((q - f) / .12); k.style.clipPath = a >= 1 ? 'none' : `inset(-20% ${((1 - a) * 100).toFixed(1)}% -20% -5%)`; k.style.opacity = 1; } else { const rw = p.rows[n] * ROWS; k.style.clipPath = 'none'; k.style.opacity = 1 - smooth(Math.floor(rw) + .15, Math.floor(rw) + .85, e * ROWS); } }); });
  // marks run the play once it is drawn
  const vis = cur.toks.length ? smooth(.8, .97, q) * 1 : 0; drawTokens(cur.toks, reduced ? .6 : (t * .17) % 1.12, vis, t);
  // camera: at a lean for the big moments, square on for reading
  const c = CAM[i], pc = CAM[i - 1] || c, k = i ? smooth(0, .34, u) : 1, g = n => lerp(pc[n], c[n], k); let yaw = g(0), pit = g(1), zm = g(2), lx = g(3), ly = g(4); zm -= i ? .10 * Math.sin(Math.PI * clamp(u / .34)) : 0; yaw += (u - .5) * 4; if (i === 0) { yaw -= u * 14; zm -= u * .1; }
  if (i === 4 && !tall) { const f = smooth(.24, .34, u) * (1 - smooth(.44, .56, u)); fol[0] = damp(fol[0], clamp(tipV.x, -4.6, 4.6), 3, dt); fol[1] = damp(fol[1], clamp(tipV.y, -2, 1.8), 3, dt); zm = lerp(zm, 1.55, f); lx = lerp(lx, fol[0], f); ly = lerp(ly, fol[1], f); yaw = lerp(yaw, fol[0] * 2.8, f); }
  const fitW = BW + (tall ? .5 : 1.5), fitH = BH + (tall ? 1.6 : 1.9), th = Math.tan(cam.fov * Math.PI / 360), d = Math.max(fitW / cam.aspect, fitH) / 2 / th / zm; const px = reduced ? 0 : pointer.sx, py = reduced ? 0 : pointer.sy; yaw += px * 1.6; pit += -py * 1.1 + (reduced ? 0 : Math.sin(t * .4) * .15); const ya = yaw * Math.PI / 180, pa = -pit * Math.PI / 180;
  tgt.set(lx, ly, 0); cam.position.set(lx + Math.sin(ya) * Math.cos(pa) * d, ly + Math.sin(pa) * d + (c[1] > 4 ? 0 : 0), Math.cos(ya) * Math.cos(pa) * d); kick = damp(kick, 0, 6, dt); cam.position.x += Math.sin(t * 90) * kick * .05; cam.lookAt(tgt); cam.updateMatrixWorld();
  // light
  const L = LIT[i], M = LIT[i - 1] || L, kl = i ? smooth(0, .4, u) : 1, l = n => lerp(M[n], L[n], kl); sun.intensity = l(0) * (tall ? .8 : 1); sun.color.lerpColors(M[1], L[1], kl); sun.position.set(l(2), l(3) + Math.sin(t * .13) * .2, l(4)); hemi.intensity = l(5); hemi.color.lerpColors(M[6], L[6], kl); lamp.intensity = l(7) * (1 + .015 * Math.sin(t * 13) * Math.sin(t * 3.1)); lamp.position.x = Math.sin(t * .8) * .12; fill.intensity = .12 + .12 * l(5); const lv = clamp(.42 + hemi.intensity * .22 + sun.intensity * .05 + lamp.intensity * .10, .6, 1); tokU.uL.value = lv; $('#css').style.filter = lv < .985 ? `brightness(${(.45 + .55 * lv).toFixed(2)})` : 'none';
  // the eraser does its rounds
  if (i && u < .235) { const r = Math.min(ROWS - .001, e * ROWS), ro = Math.floor(r), f = clamp((r - ro) * 1.12 - .06), dir = ro % 2; eV.set(((dir ? 1 - f : f) - .5) * BW, BH / 2 - (ro + .5) / ROWS * BH, .0); const lift = smooth(0, .03, u) * (1 - smooth(.215, .235, u)); er.position.lerpVectors(erHome, eV, lift); er.position.z += Math.sin(lift * Math.PI) * 1.4; er.rotation.set(lerp(-Math.PI / 2, 0, lift), 0, lerp(.1, (dir ? -1 : 1) * .12 + Math.PI / 2 * (tall ? .0 : 0), lift)); const sp = Math.abs(e - lastE) / Math.max(dt, .001); if (sp > .02) puff(eV.x, eV.y - .2, .12, Math.min(5, 1 + sp * 4), .9); eraV = damp(eraV, clamp(sp * 1.5), 12, dt); } else { er.position.copy(erHome); er.rotation.set(-Math.PI / 2, 0, .1); eraV = damp(eraV, 0, 10, dt); } lastE = e;
  // the chalk does the talking
  const away = i === 0 ? smooth(.62, .98, u) : i < N - 1 ? 1 : 1 - smooth(.10, .30, u); dc.visible = away < .999; { const x0 = tall ? -1.5 : i ? 6.1 : -6.0, y0 = ledgeY + (tall ? 1.02 : 1.16); dc.position.set(x0 + away * (tall ? 6 : 13), y0 + Math.sin(away * 2.2) * 3.2, (tall ? .5 : .60) + away * 9); dc.rotation.set(1.28 - away * 1.1, .25 + away * .4, away * .5); dc.rotateY(away * 22); }
  const tp2 = q > 0 && q < .999 ? cur.pen.tip(q * .9965) : null; if (tp2) { tipV.set(tp2[0] / 100 - BW / 2, BH / 2 - tp2[1] / 100, .02); const mv = tipV.distanceTo(prevTip); stickP.position.lerp(tipV, stickP.position.distanceTo(tipV) > 6 ? .25 : .7); stickP.rotation.set(0, 0, damp(stickP.rotation.z, -.5 + Math.sin(tipV.x * 2) * .12, 8, dt)); stick.rotation.x = Math.PI / 2 - .62; if (mv > .02 && Math.random() < .8) puff(tipV.x, tipV.y, .05, 1, .25); uMove = Math.max(uMove, clamp(mv * 1.4)); prevTip.copy(tipV); } else { stickP.position.lerp(stickHome, 1 - Math.exp(-6 * dt)); stickP.rotation.z = damp(stickP.rotation.z, -1.5, 6, dt); stick.rotation.x = damp(stick.rotation.x, 0, 6, dt); stickP.position.y = Math.max(stickP.position.y, ledgeY + .09); }
  uMove *= Math.exp(-dt * 9); if (scratch) { scratch.gain.value = uMove * .10 + eraV * .05; chk.frequency.value = 900 + uMove * 2200 + Math.sin(t * 31) * 200; }
  for (let n = 0; n < ND; n++) { if (n < NM) { dp[n * 3] += Math.sin(t * .2 + n) * .0016; dp[n * 3 + 1] += Math.cos(t * .17 + n * 1.7) * .0013; continue; } if (dl[n] <= 0) continue; dl[n] -= dt * .42; dv[n * 3] *= .985; dv[n * 3 + 1] -= dt * .20; dv[n * 3 + 2] *= .98; for (let a = 0; a < 3; a++) dp[n * 3 + a] += dv[n * 3 + a] * dt; if (dl[n] < 0) dl[n] = 0; } dg.attributes.position.needsUpdate = dg.attributes.life.needsUpdate = true;
  btn.style.opacity = i === 0 ? 1 - smooth(.5, .8, u) : 0; btn.style.visibility = i === 0 && u < .8 ? 'visible' : 'hidden';
  R.render(scene, cam); C3.render(cs, cam);
}
/* chalk grain for real text */
{ const c = document.createElement('canvas'); c.width = c.height = 320; const g = c.getContext('2d'), d = g.createImageData(320, 320), r = rng(3); for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = r() < .13 ? 80 + r() * 90 : 205 + r() * 50; g.putImageData(d, 0, 0); document.documentElement.style.setProperty('--grain', `url(${c.toDataURL()})`); }
await bake(0); let first = true; loop((t, dt) => { frame(t, dt); if (first) { first = false; requestAnimationFrame(ready); } }); for (let i = 1; i < N; i++) await bake(i);
addEventListener('resize', () => { if ((innerHeight > innerWidth * 1.05) !== tall) location.reload(); });
