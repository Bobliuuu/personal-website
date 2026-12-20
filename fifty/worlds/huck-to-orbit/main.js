import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { content as C, loop, scroll, pointer, ready, h, dpr, clamp, lerp, smooth, damp, map, reduced, audio, coarse } from '/shared/kit.js';
import { dither, hash } from '/shared/glsl.js';
import { makeSky, transmit, inscatter } from './sky.js';
import * as M from './models.js';

await document.fonts.load('800 80px Anybody'); await document.fonts.load('500 30px Anybody');
const $ = s => document.querySelector(s), cv = $('#c'), page = $('#page');
/* ================= words ================= */
const job = (i, pts, extra) => { const e = C.experience[i]; return h('div.job', h('h3', `${e.title}, ${e.company}`, h('time', e.date.join(' to '))), ...pts.map(k => h('p', e.points[k] + '.')), extra); };
const ft = t => C.featured.find(p => p.title === t), pj = t => C.projects.find(p => p.title === t);
const A = (href, t) => h('a', { href, target: href.startsWith('http') ? '_blank' : null, rel: 'noopener' }, t);
const alt = (n, u) => h('h2', n, h('small', u));
const P = C.profile, say = { el: null };
const defs = [
  [-.1, .052, '', [h('h1', { 'aria-label': P.name }, h('span', P.first), h('span', P.last)), h('p.lead', 'threw a disc straight up and would like to know where it went.'), h('p.hint', coarse ? 'Press and hold the sky to wind up, let go to throw. Scrolling works too.' : 'Hold the mouse down to wind up, let go to throw. Scrolling works too.')]],
  [.085, .148, 'r', [alt('23', 'm'), h('p.lead', `${P.headline.split('·')[0].trim().replace('@', 'at ')}. Plays varsity ultimate for the Waterloo Warriors, which explains the arm.`), h('p', P.bio[0] + ' Studying ' + P.headline.split('·')[1].trim().replace('@UWaterloo', 'at Waterloo') + `, class of ${P.class}.`)]],
  [.185, .268, '', [alt('140', 'm'), h('p.lead', 'Goose airspace. They have asked that this be a one-time thing.'), job(13, [0, 2]), job(15, [0]), h('button', { type: 'button', onclick: honk }, 'Apologise to the geese'), (say.el = h('p.hint', { 'aria-live': 'polite' }))]],
  [.305, .372, 'r', [alt('3,000', 'm'), h('p.lead', 'Up among the clouds, which is where the cloud jobs are kept.'), job(10, [1, 2]), job(6, [0])]],
  [.405, .462, '', [alt('5,000', 'm'), h('p.lead', 'Climb faster than the Earth turns and the sun comes back up.'), job(0, [1, 2, 0])]],
  [.492, .556, 'r', [alt('10,500', 'm'), h('p.lead', 'The jet stream. Everything here is about moving things faster.'), job(5, [0, 3]), job(4, [1, 2])]],
  [.588, .648, '', [alt('33', 'km'), h('p.lead', 'Thin air. A good place to read.'), h('ul.sats', C.publications.map(p => h('li', h('span', `${p.publisher}, ${p.date.split(',')[1].trim()}`), A(p.url, p.title))))]],
  [.682, .745, 'r', [alt('210', 'km'), h('p.lead', 'Some things glow for no practical reason.'), h('p', `Acapella with UW Acapella (ICCAs). UW Hip Hop, UW Breakers and Haebeat Dance Crew. ${C.awards[12].issuer} in the ${C.awards[12].title}.`), h('p', 'And a garden, which is the slowest thing he does and possibly the most advanced.')]],
  [.848, .898, '', [alt('400', 'km'), h('p.lead', 'Things he launched that are still up there.'), h('ul.sats', C.featured.map(p => h('li', A(p.href, p.title), h('span', p.blurb))))]],
  [.764, .820, 'r', [alt('300', 'km'), h('p.lead', 'First light. You can see every prize from here, and how small they are.'), h('ul.sats', [1, 4, 8, 10, 5].map(i => { const a = C.awards[i]; return h('li', h('b', a.title), h('span', a.issuer + ', ' + a.date)); }))]],
  [.912, .952, '', [h('h2', 'falling'), h('p.lead', 'Hackathon projects, in the order they go past.'), h('div.debris', ['RAIdology', 'Steglib', 'Eve', 'MelodicMind', 'iSpotHate', 'Foodwise', 'HANQ'].map((t, i) => { const a = A(pj(t).link, t); a.style.setProperty('--w', 150 - i * 15 + '%'); return a; }))]],
  [.978, 1.2, 'top', [alt('0', 'm'), h('p.lead', 'Caught it. Your throw.'), h('p.big', A('mailto:' + P.email, P.email)), h('p.row', C.links.slice(0, 6).map(l => A(l.href, l.name)), A(P.resume, 'Résumé'))]],
];
const panels = defs.map(([a, b, c, kids]) => { const el = h('section.s' + (c ? '.' + c.split(' ').join('.') : ''), kids); page.append(el); return { a, b, el, side: a < 0 ? 'l soft' : a > .97 ? 'l soft' : c === 'r' ? 'rr' : 'l', o: -1, h: el.querySelector('h1,h2') }; });

/* ================= flight plan ================= */
// p, altitude m, sun elevation deg, exposure, yaw, pitch, fov, dist, sx, sy, tiltX, tiltZ, cov, X, Z
const K = [
  [0, 1.0, -2.2, 1, -8, 9, 40, .72, .44, .13, 62, -22, .50, 0, 0],
  [.05, 1.9, -2.3, 1, -8, 9, 40, .80, .36, .04, 50, -18, .50, 0, 0],
  [.075, 9, -2.5, 1, 14, 16, 42, .9, -.1, -.1, 40, 10, .50, 9, -38],
  [.115, 22.6, -2.7, 1, 58, 5, 46, 1.15, -.62, -.42, 30, 16, .50, 20.5, -52],
  [.155, 36, -2.8, 1, 22, -13, 46, 1.3, .2, .1, 30, -10, .5, 16, -20],
  [.205, 138, -2.8, 1, 0, -19, 46, 1.5, .52, -.16, 34, -14, .50, 10, 150],
  [.262, 185, -2.7, 1, -6, -16, 46, 1.5, .50, -.20, 30, -12, .52, 10, 140],
  [.30, 1300, -2.2, 1, -4, 12, 46, 1.4, -.3, -.1, 38, 14, .56, 10, 100],
  [.335, 2700, -1.1, 1, -6, 5, 46, 1.2, -.50, -.14, 36, 16, .68, 0, 0],
  [.372, 3500, -.9, 1, -10, 1, 46, 1.2, -.46, -.12, 32, 12, .68, 0, 0],
  [.40, 4700, -.8, 1, -10, -3, 44, 1.1, .34, -.10, 26, -12, .58, 0, 0],
  [.462, 5300, -.45, 1, -14, -4, 44, 1.1, .50, -.18, 34, -16, .58, 0, 0],
  [.50, 10000, .6, 1, 46, -5, 44, 1.5, -.60, -.50, 30, 18, .58, 0, 0],
  [.556, 11500, .4, 1, 38, -6, 44, 1.5, -.62, -.48, 30, 18, .58, 0, 0],
  [.60, 31000, -.5, 1, 10, -7, 46, 1.5, .52, -.42, 30, -14, .56, 0, 0],
  [.648, 36000, -2.4, 1, 4, -8, 46, 1.5, .50, -.42, 30, -14, .56, 0, 0],
  [.695, 205000, -27, 1, 0, -14, 52, 1.3, -.50, -.30, 24, 18, .5, 0, 0],
  [.745, 230000, -30, 1, -10, -15, 52, 1.3, -.50, -.26, 24, 18, .5, 0, 0],
  [.780, 300000, -17.25, 1, 15, -15, 46, 1.2, -.46, .02, 20, 16, .5, 0, 0],
  [.820, 300000, -15.9, 1, 14, -16, 46, 1.2, -.44, .0, 20, 16, .5, 0, 0],
  [.858, 400000, 30, 1, 120, -23, 50, 1.6, .60, -.56, 34, -16, .5, 0, 0],
  [.896, 400000, 34, 1, 132, -24, 50, 1.6, .58, -.54, 34, -16, .5, 0, 0],
  [.925, 78000, 9, 1, 20, -12, 50, 1.0, .40, -.06, -18, -26, .55, 0, 0],
  [.950, 9000, 8, 1, 8, -24, 54, 1.0, .40, .06, -14, -20, .58, 10, 60],
  [.965, 900, 6.5, 1, -4, -13, 50, 1.0, .25, .04, 0, -8, .46, 4, 40],
  [.982, 2.2, 3.2, 1, -2, 7, 40, 1.1, .30, .04, 12, 8, .46, 0, 12],
  [1, 2.0, 3.7, 1, -2, 7, 40, 1.08, .30, .04, 12, 8, .46, 0, 12],
];
const st = new Array(15).fill(0);
function plan(p) { let i = 0; while (i < K.length - 2 && p > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], t = clamp((p - a[0]) / (b[0] - a[0])), a0 = K[Math.max(0, i - 1)], b1 = K[Math.min(K.length - 1, i + 2)]; for (let j = 1; j < 15; j++) { const f = j === 1 ? Math.log : x => x, g = j === 1 ? Math.exp : x => x, A0 = f(a[j]), B0 = f(b[j]), w = b[0] - a[0]; const lim = (d, e) => d * e <= 0 ? 0 : 2 * d * e / (d + e); const s = (B0 - A0) / w, sa = i ? (A0 - f(a0[j])) / (a[0] - a0[0]) : 0, sb = i < K.length - 2 ? (f(b1[j]) - B0) / (b1[0] - b[0]) : 0, m0 = lim(s, sa) * w, m1 = lim(s, sb) * w, t2 = t * t, t3 = t2 * t; st[j] = g((2 * t3 - 3 * t2 + 1) * A0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * B0 + (t3 - t2) * m1); } return st; }

/* ================= stage ================= */
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, powerPreference: 'high-performance' }); R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, .05, 9000);
const sky = makeSky(R); scene.add(sky.comp); const U = sky.u, L = M.L; U.uT = L.uT;
const discG = new THREE.Group(), disc = M.makeDisc(); discG.add(disc); scene.add(discG);
const spray = M.makeSpray(coarse ? 140 : 260); scene.add(spray);
const gnd = new THREE.Group(), ground = M.makeGround(), grass = M.makeGrass(), poles = M.makePoles(), town = M.makeTown(); gnd.add(ground, grass, poles.grp, town); scene.add(gnd);
const geese = M.makeGeese(); scene.add(geese);
const plane = new THREE.Group(), jet = M.makePlane(); plane.add(jet); for (const s of [-1, 1]) { const t = M.makeTrail(620, 1.1, s * 3); t.position.set(s * 5.9, -1.6, 3); plane.add(t); } plane.rotation.order = 'YXZ'; scene.add(plane);
const streaks = []; for (let i = 0; i < 14; i++) { const t = M.makeTrail(90 + i * 9 % 50, .05 + (i % 5) * .05, i * 7.3); t.renderOrder = 7; scene.add(t); streaks.push(t); }
const balloon = M.makeBalloon(); scene.add(balloon);
const sat = M.makeSat(), sat2 = new THREE.Mesh(sat.geometry, sat.material), sat3 = new THREE.Mesh(sat.geometry, sat.material); scene.add(sat, sat2, sat3);
const aurora = M.makeAurora(); scene.add(aurora);
const hand = M.makeHand(); scene.add(hand);
const plasma = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uT: L.uT, uA: { value: 0 } }, vertexShader: 'varying vec3 vP,vN,vR;void main(){vP=position;vec3 p=position;float b=max(p.y,0.);p.y=b*b*3.6+b*1.2+min(p.y,0.)*.35;p.xz*=1.+.12*b-.75*b*b;vec4 w=modelMatrix*vec4(p*vec3(.2,.2,.2),1.);vR=w.xyz-cameraPosition;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: hash + 'float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash13(i),hash13(i+vec3(1,0,0)),f.x),mix(hash13(i+vec3(0,1,0)),hash13(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash13(i+vec3(0,0,1)),hash13(i+vec3(1,0,1)),f.x),mix(hash13(i+vec3(0,1,1)),hash13(i+vec3(1,1,1)),f.x),f.y),f.z);}varying vec3 vP,vN,vR;uniform float uT,uA;void main(){float a=atan(vP.z,vP.x);float n=vn(vec3(cos(a)*3.,vP.y*2.2-uT*7.,sin(a)*3.))*.6+vn(vec3(cos(a)*9.,vP.y*5.-uT*13.,sin(a)*9.))*.4;float f=1.-abs(dot(normalize(vN),normalize(vR)));float h=max(vP.y,0.);float k=mix(pow(f,1.5),1.,.12)*pow(1.-h,1.6)*smoothstep(.2,.8,n+.25*(1.-h));vec3 c=mix(vec3(1.,.82,.55),vec3(1.,.22,.04),smoothstep(0.,.55,h+(1.-n)*.35));gl_FragColor=vec4(c*k*uA*5.,1.);}' })); plasma.renderOrder = 9; scene.add(plasma);

const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), comp = new EffectComposer(R, rt); comp.addPass(new RenderPass(scene, cam));
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .28, .75, 1.1); comp.addPass(bloom);
const grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, uE: { value: 1 }, uT: { value: 0 }, uA: { value: 1 }, uSat: { value: 1 } }, vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: hash + dither + /* glsl */`varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uE,uT,uA,uSat;
vec3 tm(vec3 x){ const mat3 I=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),O=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); x=I*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(O*x,0.,1.); }
void main(){ vec3 c=texture2D(tDiffuse,vUv).rgb; vec2 q=vUv-.5; c*=1.-dot(q,q)*.55; c=tm(c); float l=dot(c,vec3(.25,.6,.15)); c=mix(vec3(l),c,uSat); c=mix(c,c*c*(3.-2.*c),.18); c=pow(c,vec3(1./2.2)); float g=hash12(gl_FragCoord.xy+fract(uT*7.)*311.)-.5; c+=g*.028*(1.-l*.6); gl_FragColor=vec4(dither(c,gl_FragCoord.xy),1.); }` }); comp.addPass(grade);

let W = 1, H = 1, portrait = false;
function size() { W = innerWidth; H = innerHeight; portrait = W / H < .8; const d = dpr(1.5); R.setPixelRatio(d); R.setSize(W, H, false); comp.setPixelRatio(d); comp.setSize(W, H); bloom.setSize(W * d * .5, H * d * .5); cam.aspect = W / H; sky.size(W, H); ruler(); }
addEventListener('resize', size);

/* ================= altitude tape ================= */
const rc = $('#ruler'), rx = rc.getContext('2d'), altB = $('#alt b'); let rk = -1;
function ruler() { const d = Math.min(2, devicePixelRatio || 1), b = rc.parentElement; rc.width = b.clientWidth * d; rc.height = b.clientHeight * d; rk = -1; }
function drawRuler(m) { const l = Math.log10(Math.max(m, 1)); if (Math.abs(l - rk) < 5e-4) return; rk = l; const w = rc.width, hh = rc.height, d = w / rc.parentElement.clientWidth, S = hh * .42; rx.clearRect(0, 0, w, hh); rx.strokeStyle = '#fff'; for (let e = -1; e < 7; e++) for (let i = 10; i < 100; i++) { const major = i === 10, mid = i % 10 === 0, n = major ? 24 : mid ? 13 : i % 5 === 0 ? 8 : 5; if (!mid && i > 50 && i % 5) continue; const y = hh / 2 - (e + Math.log10(i / 10) - l) * S; if (y < 0 || y > hh) continue; const f = 1 - Math.abs(y / hh - .5) * 2; rx.globalAlpha = f * (mid ? .9 : .5); rx.lineWidth = (major ? 2 : 1) * d; rx.beginPath(); rx.moveTo(w, y); rx.lineTo(w - n * d, y); rx.stroke(); } rx.globalAlpha = 1; rx.fillStyle = '#ffc53a'; rx.beginPath(); rx.moveTo(w - 27 * d, hh / 2); rx.lineTo(w - 33 * d, hh / 2 - 4 * d); rx.lineTo(w - 33 * d, hh / 2 + 4 * d); rx.fill(); altB.textContent = m < 1000 ? `${m < 10 ? m.toFixed(1) : Math.round(m)} m` : m < 20000 ? `${(Math.round(m / 10) * 10).toLocaleString('en')} m` : `${(m / 1000).toFixed(0)} km`; }

/* ================= throwing ================= */
const th = { down: 0, pow: 0, run: null, x: 0, y: 0 }, gauge = $('#gauge'), gf = gauge.querySelector('.f');
const maxS = () => document.documentElement.scrollHeight - innerHeight;
addEventListener('pointerdown', e => { if (e.button || e.target.closest('a,button,nav,.s p,.s li') || e.target === document.documentElement) return; th.down = performance.now(); th.x = e.clientX; th.y = e.clientY; th.run = null; });
addEventListener('pointermove', e => { if (th.down && e.pointerType !== 'mouse' && Math.hypot(e.clientX - th.x, e.clientY - th.y) > 12) th.down = 0; });
const cancel = () => { th.run = null; th.down = 0; }; addEventListener('wheel', cancel, { passive: true }); addEventListener('touchmove', () => { if (th.run) cancel(); }, { passive: true }); addEventListener('pointercancel', cancel); addEventListener('keydown', cancel);
addEventListener('pointerup', () => { if (!th.down) return; const k = th.pow; th.down = 0; if (k < .06) return; const p0 = scroll.raw, full = k > .9, to = full ? .872 : Math.min(.872, p0 + .05 + k * .62); th.run = { t: 0, p0, to, d: reduced ? .01 : 2.2 + (to - p0) * 20, back: !full && to < .42 && p0 < .1 }; });
addEventListener('contextmenu', e => { if (coarse) e.preventDefault(); });
const honks = ['Honk.', 'Honk honk. (They are drafting a letter.)', 'One of them nodded. The rest did not.', 'HONK. Apology logged, not accepted.', 'They would like the disc.']; let hk = 0, hkT = -9;
function honk() { say.el.textContent = honks[hk++ % honks.length]; hkT = L.uT.value; if (snd.on) for (let i = 0; i < 3; i++) goose(i * .19 + Math.random() * .08); }

/* ================= wind ================= */
const snd = audio(); let wind, wg, bp; const sb = $('#snd');
sb.onclick = async () => { if (snd.on) { snd.stop(); sb.textContent = 'Wind: off'; return; } const c = await snd.start(); if (!wind) { const b = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .97 + (Math.random() * 2 - 1) * .12; d[i] = l; } wind = c.createBufferSource(); wind.buffer = b; wind.loop = true; bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .7; wg = c.createGain(); wg.gain.value = 0; wind.connect(bp).connect(wg).connect(c.destination); wind.start(); } sb.textContent = 'Wind: on'; };
function goose(dl) { const c = snd.ctx, t = c.currentTime + dl, o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(330, t); o.frequency.linearRampToValueAtTime(470 + Math.random() * 60, t + .05); o.frequency.linearRampToValueAtTime(300, t + .2); f.type = 'bandpass'; f.frequency.value = 1150; f.Q.value = 3; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .025); g.gain.exponentialRampToValueAtTime(.001, t + .24); o.connect(f).connect(g).connect(c.destination); o.start(t); o.stop(t + .26); }

/* ================= frame ================= */
const v = new THREE.Vector3(), F = new THREE.Vector3(), Rt = new THREE.Vector3(), Up = new THREE.Vector3(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), T3 = [0, 0, 0], D = Math.PI / 180, viewRot = new THREE.Matrix4();
const dirs = { z: new THREE.Vector3(0, 1, 0), s: new THREE.Vector3(), a: new THREE.Vector3(), g: new THREE.Vector3() }, acc = { z: [0, 0, 0], s: [0, 0, 0], a: [0, 0, 0] };
const shade = $('#shade'); let shSide = '', expo = -1, spin = 0, first = true, heat = 0;
const face = (o, deg) => { const c = Math.cos(deg * D), n = Math.sin(deg * D), x = o.position.x, z = o.position.z; o.position.x = x * c - z * n; o.position.z = x * n + z * c; o.rotation.y -= deg * D; };
const bell = (p, a, b, c, d) => smooth(a, b, p) * (1 - smooth(c, d, p));
function frame(t, dt) {
  if (th.run) { const r = th.run; r.t += dt / r.d; const k = clamp(r.t), e = r.back ? Math.sin(Math.PI * k) ** 1 * 1 : k < .5 ? 2 * k * k * (1.4 - .8 * k) : 1 - Math.pow(1 - k, 2) * 2 * .7 / .7 * .99 ** 0; const ee = r.back ? e : 1 - Math.pow(1 - k, 2.2) * (1 - 0) * Math.pow(1 - k * 0, 1); scrollTo(0, (r.p0 + (r.to - r.p0) * ee) * maxS()); if (k >= 1) th.run = null; }
  const p = scroll.p, s = plan(p), time = reduced ? 3 : t; L.uT.value = time; grade.uniforms.uT.value = reduced ? 0 : t;
  let [, alt_, sunE, , yaw, pitch, fov, dist, sx, sy, tx, tz, cov, X, Z] = s; const km = alt_ / 1000;
  if (portrait) { fov = Math.min(60, fov * 1.22); dist *= 1.5; sx *= .30; const u = smooth(.05, .075, p) * (1 - smooth(.955, .98, p)); sx = lerp(sx, p > .5 ? -.42 : -.1, 1 - u); sy = lerp(p > .5 ? -.16 : .2, .56, u); yaw += bell(p, .08, .10, .15, .17) * -14; }
  // wind-up
  th.pow = th.down ? damp(th.pow, clamp((performance.now() - th.down - 160) / 1500), 14, dt) : damp(th.pow, 0, 9, dt); const w = th.pow;
  // sun and air
  const az = 12 * D, se = sunE * D; L.uSunDir.value.set(Math.sin(az) * Math.cos(se), Math.sin(se), -Math.cos(az) * Math.cos(se)); U.uSun.value.copy(L.uSunDir.value); const sd = L.uSunDir.value;
  transmit(km, sd.y, T3, 24); L.uSunCol.value.fromArray(T3).multiplyScalar(6.4); U.uSunCol.value.fromArray(T3);
  transmit(3.5, sd.y, T3, 24); U.uCloudSun.value.fromArray(T3).multiplyScalar(20); { const c = U.uCloudSun.value, l = c.x * .5 + c.y * .4 + c.z * .1; c.lerp(v.set(l, l * .8, l * .78), .28); }
  dirs.s.set(sd.x, .20, sd.z).normalize(); dirs.a.set(-sd.x, .16, -sd.z).normalize(); const hp = -Math.sqrt(Math.max(0, 1 - (6371 / (6371 + km)) ** 2)); if (km > 5) { dirs.s.y = hp + .02; dirs.a.y = hp + .02; dirs.s.normalize(); dirs.a.normalize(); }
  for (const k of 'zsa') { inscatter(km, dirs[k], sd, acc[k], 9); } const bl = .0016; L.uZen.value.fromArray(acc.z).multiplyScalar(20).addScalar(bl * .6); L.uZen.value.z += bl; L.uHorS.value.fromArray(acc.s).multiplyScalar(20).addScalar(bl); L.uHorA.value.fromArray(acc.a).multiplyScalar(20).addScalar(bl); L.uHorA.value.z += bl * .7;
  U.uCloudAmb.value.copy(L.uZen.value).multiplyScalar(.62).addScaledVector(L.uHorA.value, .3).addScaledVector(L.uHorS.value, .10);
  const lum = c => c.x * .3 + c.y * .55 + c.z * .15, day = lum(L.uSunCol.value), skyL = lum(L.uHorS.value) * .34 + lum(L.uZen.value) * .4 + lum(L.uHorA.value) * .26;
  const aur = bell(p, .655, .69, .745, .77), night = smooth(.012, .0035, skyL + day * .05), dawn = smooth(.95, .97, p);
  let e = .20 / (skyL + day * .16 + .0105); e = Math.min(e, 15); e *= lerp(1, .8, bell(p, .40, .42, .55, .58)); e *= lerp(1, 2.4, bell(p, .575, .6, .64, .67)) * lerp(1, 2.1, bell(p, .76, .775, .82, .84)) * lerp(1, 1.5, bell(p, .84, .855, .9, .92)) * lerp(1, 2.7, smooth(.94, .98, p)); expo = first ? e : damp(expo, e, 9, dt);
  // bake exposure into everything: work in display-referred light so bloom thresholds mean something
  const X1 = expo; for (const k of ['uSunCol', 'uZen', 'uHorS', 'uHorA']) L[k].value.multiplyScalar(X1); sky.comp.material.uniforms.uE && 0; U.uE.value = X1;
  const lampsOn = (1 - dawn) * (1 - smooth(.3, .4, p)); poles.on.value = lampsOn * .95; poles.grp.visible = town.visible = ground.visible = alt_ < 3000; poles.halo.opacity = .30 * lampsOn; L.uLampI.value = lampsOn * 1500 * smooth(700, 120, alt_); M.uLit.value = 1 - dawn * .9; ground.material.uniforms.uCity.value = 1 - dawn * .95; U.uCity.value = (p > .95 ? .1 : 1) * (km > 60 ? .022 * 1 : .06);
  U.uTown.value.set(1, .56, .25).multiplyScalar(.30 / X1 * (1 - dawn)); L.uGnd.value.copy(L.uZen.value).multiplyScalar(.12); if (km > 3.4 && km < 60) L.uGnd.value.copy(U.uCloudSun.value).multiplyScalar(.05 * X1).addScaledVector(L.uZen.value, .5); if (km > 60) L.uGnd.value.set(.015, .03, .06); if (alt_ < 60) L.uGnd.value.addScaledVector(v.set(.10, .12, .05), lampsOn * .5);
  U.uH.value = km; U.uCov.value = cov; U.uCloud.value = km < 60 ? 1 : 0; U.uWind.value.set(t * .004 + p * 3, p * 9); U.uTravel.value = p * 2.3 + t * .0016 + 1.05; U.uStars.value = smooth(.35, .04, skyL * X1 * 1.0) * (p < .4 ? .25 : 1) * 1.0 / X1 * 1.0; if (km < 20) U.uStars.value *= .5; U.uDisk.value = 1; L.uFogD.value = alt_ < 3000 ? lerp(.00055, .0012, smooth(60, 1500, alt_)) * (1 - dawn * .7) : 0;
  // camera
  yaw += pointer.sx * (reduced ? 0 : 2.2); pitch += pointer.sy * (reduced ? 0 : 1.2); if (!reduced) { yaw += Math.sin(t * .31) * .35; pitch += Math.sin(t * .43 + 1) * .25; }
  const cy = Math.cos(yaw * D), syw = Math.sin(yaw * D), cp = Math.cos(pitch * D), sp = Math.sin(pitch * D); F.set(syw * cp, sp, -cy * cp); Rt.set(cy, 0, syw); Up.crossVectors(Rt, F); cam.fov = fov + w * 5; cam.updateProjectionMatrix(); const tv = Math.tan(cam.fov * D / 2), thh = tv * cam.aspect;
  v.copy(F).addScaledVector(Rt, sx * thh).addScaledVector(Up, sy * tv).normalize(); cam.position.copy(v).multiplyScalar(-dist); const floor = -alt_ + .2; if (cam.position.y < floor) cam.position.y = floor; cam.up.copy(Up); viewRot.makeBasis(Rt, Up, v.copy(F).negate()); cam.quaternion.setFromRotationMatrix(viewRot); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  // sky matrices carry rotation only
  viewRot.copy(cam.matrixWorld).setPosition(0, 0, 0); U.uInv.value.multiplyMatrices(viewRot, cam.projectionMatrixInverse);
  // disc
  spin += dt * (reduced ? 0 : 1) * (.22 + Math.min(Math.abs(scroll.v) * 60, 9) + w * -.8) + (th.run ? dt * 5 : 0); if (p > .974) spin = damp(spin, Math.round((spin - .5) / 6.2832) * 6.2832 + .5, 4, dt);
  const wob = (reduced || p > .972) ? 0 : 1; e1.set((tx + Math.sin(t * 1.1) * 2.2 * wob) * D, 0, (tz + Math.cos(t * .83) * 2.4 * wob) * D, 'YXZ'); e1.y = yaw * -D * .8; discG.quaternion.setFromEuler(e1); discG.position.set(0, wob * Math.sin(t * .9) * .006, 0); if (w > .01) { discG.position.x += Math.sin(t * 61) * .0016 * w; discG.position.y += Math.cos(t * 53) * .0016 * w - .02 * w; discG.position.z += .05 * w; } disc.rotation.y = -spin;
  disc.material.uniforms.uMud.value = 1 - smooth(.3, .5, p) * .75; heat = bell(p, .905, .922, .935, .948); L.uHeat.value = heat; plasma.visible = heat > .01; plasma.material.uniforms.uA.value = heat; plasma.quaternion.copy(discG.quaternion);
  spray.visible = p < .09; spray.material.uniforms.uAmt.value = 1 - smooth(.05, .09, p); spray.material.uniforms.uTilt.value.setFromMatrix4(v4.makeRotationFromQuaternion(discG.quaternion));
  // ground
  gnd.position.set(-X, -alt_, -Z); gnd.visible = alt_ < 3000; grass.visible = alt_ < 45; M.POLES.forEach(([x, z], i) => L.uLamp.value[i].set(x - X, M.PH + .6 - alt_, z - Z)); for (let i = 0; i < 4; i++) L.uLamp.value[i].sub(cam.position); grass.position.set(0, 0, 0);
  // geese pass, keeping formation and an eye on you
  const gp = (p - .232) / .04; geese.visible = Math.abs(gp) < 2.2; if (geese.visible) { geese.position.set(portrait ? .3 : 2.3 + gp * .6, .2 - gp * 1.6 + Math.sin(t * .5) * .06 + (portrait ? .8 : 0), portrait ? -15 : -12.2); geese.rotation.set(.04, .42 + Math.sin(t * .2) * .03, .03 + (t - hkT < 1.6 ? Math.sin((t - hkT) * 9) * .07 * (1.6 - t + hkT) : 0)); face(geese, -3); }
  const jp = (p - .524) / .04; plane.visible = Math.abs(jp) < 1.35; if (plane.visible) { plane.position.set(portrait ? -2 : -15 + jp * 3, 7.5 - jp * 9 + Math.sin(t * .6) * .3 + (portrait ? 12 : 0), portrait ? -110 : -58); plane.rotation.set(-.02, -1.02, .10 + Math.sin(t * .5) * .012); face(plane, 43); }
  streaks.forEach((m, i) => { const a = bell(p, .478, .505, .555, .58); m.visible = a > .01; if (!m.visible) return; const r = (i * .618) % 1, sp2 = 30 + (i % 4) * 14, L0 = 260, o = ((time * sp2 + i * 43) % L0); m.position.set(-110 + o * .95, (r - .5) * 13 - 1.4, -7 - (i * 5 % 21)); m.rotation.y = -Math.PI / 2 - .12; m.material.uniforms.uA.value = a * .16; });
  const bp_ = (p - .62) / .04; balloon.visible = Math.abs(bp_) < 1.4; if (balloon.visible) { balloon.position.set(portrait ? .2 : 2.2, -6.6 - bp_ * 3.4 + (portrait ? 4 : 0), portrait ? -21 : -17); balloon.rotation.set(.03 * Math.sin(t * .7), .35 + Math.sin(t * .13) * .3, .035 * Math.sin(t * .9)); face(balloon, 7); }
  const sp1 = (p - .873) / .034; sat.visible = sat2.visible = sat3.visible = Math.abs(sp1) < 2; if (sat.visible) { sat.position.set(portrait ? .6 : 3.3, -2.6 - sp1 * 3 + (portrait ? 3 : 0), portrait ? -19 : -12); sat.rotation.set(.35 + t * .012, -.62 + t * .03, .30); sat2.position.set(22, 11 - sp1 * 8, -62); sat2.rotation.set(.2, .9 - t * .02, -.3); sat3.position.set(-34, 4 - sp1 * 11, -90); sat3.rotation.set(.7, .3 + t * .03, .9); face(sat, 126); face(sat2, 126); face(sat3, 126); }
  aurora.visible = aur > .004; aurora.material.uniforms.uA.value = aur * .85; aurora.material.uniforms.uH.value = km; aurora.material.uniforms.uShift.value.set((p - .71) * -2600, (p - .70) * 900); L.uAur.value = aur * .5;
  hand.visible = p > .955; if (hand.visible) { const a = 1 - smooth(.966, .981, p); hand.position.set(.5 * a, -.75 * a, .1 * a).applyQuaternion(discG.quaternion); hand.quaternion.copy(discG.quaternion); hand.scale.setScalar(1); hand.position.addScaledVector(Up, 0); }
  grade.uniforms.uE.value = 1; grade.uniforms.uSat.value = 1.06;
  sky.render(cam, viewRot, Math.abs(scroll.v) * 14); comp.render(dt);
  // words
  for (const q of panels) { const f = .016, o = smooth(q.a, q.a + f, p) * (1 - smooth(q.b - f * .4, q.b + f * .6, p)); if (Math.abs(o - q.o) > .002 || o > 0) { q.el.style.opacity = o; q.el.style.visibility = o > .02 ? 'visible' : 'hidden'; const m = (p - (Math.max(q.a, 0) + Math.min(q.b, 1)) / 2) / (q.b - q.a); q.el.style.transform = `translateY(${(reduced ? 0 : clamp(m, -.7, .7) * (p > .9 && p < .97 ? -60 : 46)).toFixed(1)}px)`; q.o = o; } }
  let sc = 0, side = 0; for (const q of panels) if (q.o > sc) { sc = q.o; side = q.side; } shade.style.opacity = sc.toFixed(3); if (side !== shSide && sc > 0) { shSide = side; shade.className = side; }
  drawRuler(alt_); const show = w > .015; gauge.style.opacity = show ? 1 : 0; if (show) { v.set(0, 0, 0).project(cam); const r = (.137 / dist) / tv * H * .5 * 1.28; gauge.style.width = gauge.style.height = r * 2.3 + 'px'; gauge.style.transform = `translate(${(v.x * .5 + .5) * W - r * 1.15}px,${(.5 - v.y * .5) * H - r * 1.15}px)`; gf.style.strokeDashoffset = 327 * (1 - w); }
  if (wg) { wg.gain.value = damp(wg.gain.value, (.25 + Math.min(Math.abs(scroll.v) * 6, 1.3) + bell(p, .49, .51, .55, .57) * .8) * Math.exp(-km / 14), 3, dt); bp.frequency.value = 260 + Math.min(Math.abs(scroll.v) * 2400, 1100) + Math.sin(t * .7) * 70; }
  if (first) { first = false; ready(); }
}
const v4 = new THREE.Matrix4(); U.uE = { value: 1 }; sky.comp.material.uniforms.uE = U.uE;
sky.comp.material.fragmentShader = sky.comp.material.fragmentShader.replace('uniform float uStars', 'uniform float uE,uStars').replace('gl_FragColor=vec4(o,1.)', 'gl_FragColor=vec4(min(o*uE,vec3(40.)),1.)');
size(); R.compile(scene, cam); loop(frame);
