import * as THREE from 'three';
import { content, loop, scroll, pointer, ready, h, dpr, clamp, lerp, smooth, damp, reduced, coarse, params } from '/shared/kit.js';
import { vert, marksFrag, bayFrag, poolFrag, paintFrag } from './shaders.js';
import { makeHeron } from './heron.js';
const V2 = (x = 0, y = 0) => new THREE.Vector2(x, y), V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), V4 = (...a) => new THREE.Vector4(...a), hex = s => V3(...[1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16) / 255));
const { profile: P, experience: X, featured, projects, awards, publications, links } = content;
const job = c => X.find(e => e.company === c), $ = s => document.querySelector(s);
let W = innerWidth, H = innerHeight, tall = H > W * 1.05;

/* ---- renderer ---- */
const R = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance' }); R.autoClear = false;
const cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const scn = new THREE.Scene(); scn.add(quad);
const pass = (m, rt) => { quad.material = m; R.setRenderTarget(rt); R.render(scn, cam2); };
const mat = (frag, uniforms) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
const U = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }]));
const uT = { value: 0 }, uRes = { value: V2(1, 1) };

/* ---- letters cut by a stick: a soft V groove with a raised lip ---- */
const ROWS = 8, AT = document.createElement('canvas'); AT.width = 2048; AT.height = 2048; const ag = AT.getContext('2d');
function carve(row, rows, lines, { weight = 1, align = 'left' } = {}) {
  const y0 = row * 256, hh = rows * 256; ag.save(); ag.beginPath(); ag.rect(0, y0, 2048, hh); ag.clip(); ag.globalCompositeOperation = 'lighter'; ag.lineJoin = ag.lineCap = 'round'; ag.textBaseline = 'alphabetic'; ag.textAlign = align;
  const lh = hh / lines.length; lines.forEach((s, i) => {
    let fs = lh * .86; ag.font = `${fs}px "Poiret One"`; const tr = .045; const wd = () => [...s].reduce((a, c) => a + ag.measureText(c).width + fs * tr, 0); let w = wd(); if (w > 1900) { fs *= 1900 / w; ag.font = `${fs}px "Poiret One"`; w = wd(); }
    let x0 = align === 'center' ? 1024 - w / 2 : 70; const y = y0 + lh * (i + .74), b = fs * .046 * weight, stroke = () => { let x = x0; for (const c of s) { ag.strokeText(c, x, y); x += ag.measureText(c).width + fs * tr; } };
    for (let k = 0; k < 9; k++) { ag.strokeStyle = 'rgb(28,0,0)'; ag.lineWidth = b * (1.9 - k * .2); stroke(); }
    for (let k = 0; k < 5; k++) { ag.strokeStyle = 'rgb(0,44,0)'; ag.lineWidth = b * (3.3 - k * .3); stroke(); }
  }); ag.restore();
}
const heron = makeHeron(); const tHeron = new THREE.CanvasTexture(heron.canvas); tHeron.premultiplyAlpha = true; tHeron.generateMipmaps = true;
const tText = new THREE.CanvasTexture(AT); tText.flipY = false; tText.anisotropy = 8; tText.generateMipmaps = true; tText.minFilter = THREE.LinearMipmapLinearFilter;

/* ---- the day ---- */
const KEY = [
  { s: 0, name: 'dawn', sun: [-.30, .088, -1], sunC: '#ffb27a', si: 1.02, top: '#7f97b0', hor: '#f6cdb0', fog: '#eccfc2', cloud: '#e9c3bd', deep: '#3c5c6c', shal: '#8fb0ae', sand: '#c79c7c', amb: '#a9a7b8', fogD: .85, ca: .55, storm: 0, night: 0, gold: .35, moon: 0, swell: .30 },
  { s: .12, sun: [-.6, .55, -.7], sunC: '#ffd9a8', si: .80, top: '#5f9fc4', hor: '#e6e6dc', fog: '#dfe4df', cloud: '#fff5ea', deep: '#1d6a80', shal: '#63b8b0', sand: '#dfbb8e', amb: '#9fb0bd', fogD: .30, ca: .40, storm: 0, night: 0, gold: .1, moon: 0, swell: .34 },
  { s: .22, sun: [-.42, .80, -.35], sunC: '#fff1d2', si: .66, top: '#2f86c0', hor: '#cfe6ea', fog: '#d4e9ea', cloud: '#ffffff', deep: '#0d6c88', shal: '#4cc4b8', sand: '#eac996', amb: '#9db4c2', fogD: .12, ca: .30, storm: 0, night: 0, gold: 0, moon: 0, swell: .36 },
  { s: .42, sun: [.40, .80, -.35], sunC: '#fff0cf', si: .66, top: '#2f80b8', hor: '#d3e4e4', fog: '#d4e9ea', cloud: '#f6f4ee', deep: '#0d6480', shal: '#4bbcb0', sand: '#e9c693', amb: '#9db2c0', fogD: .14, ca: .40, storm: 0, night: 0, gold: 0, moon: 0, swell: .40 },
  { s: .495, sun: [.30, .5, -.8], sunC: '#cfd6d2', si: .22, top: '#2a333c', hor: '#8d9a9a', fog: '#7f8d8e', cloud: '#5f6a70', deep: '#1b3a3c', shal: '#5b8a80', sand: '#8f7a62', amb: '#7c888e', fogD: .55, ca: 1.15, storm: 1, night: 0, gold: 0, moon: 0, swell: 1.75 },
  { s: .58, sun: [.30, .5, -.8], sunC: '#dcdccf', si: .30, top: '#37424a', hor: '#a3aca8', fog: '#8d9a98', cloud: '#6f7a7e', deep: '#1f4446', shal: '#639087', sand: '#97826a', amb: '#86929a', fogD: .5, ca: 1.0, storm: .9, night: 0, gold: 0, moon: 0, swell: 1.6 },
  { s: .79, sun: [.50, .125, -1], sunC: '#ff9a48', si: 1.18, top: '#4f6f96', hor: '#ffc27c', fog: '#f0a978', cloud: '#e98f6c', deep: '#2b4b63', shal: '#8c9c92', sand: '#cf9a66', amb: '#8f86a0', fogD: .26, ca: .55, storm: 0, night: 0, gold: 1, moon: 0, swell: .28 },
  { s: .875, sun: [.50, .075, -1], sunC: '#ff7c3e', si: 1.12, top: '#49598a', hor: '#ff9f68', fog: '#df8670', cloud: '#d56f68', deep: '#2b3d5c', shal: '#7f8590', sand: '#b9825c', amb: '#7c7396', fogD: .26, ca: .55, storm: 0, night: 0, gold: 1, moon: 0, swell: .28 },
  { s: .935, sun: [.20, .150, -1], sunC: '#a9c4e8', si: .30, top: '#081226', hor: '#1d3654', fog: '#1b304a', cloud: '#22364f', deep: '#04121f', shal: '#1a4a58', sand: '#4a5568', amb: '#2c3c5c', fogD: .22, ca: .30, storm: 0, night: 1, gold: 0, moon: 1, swell: .44 },
  { s: 1, sun: [.16, .165, -1], sunC: '#b4cdf0', si: .32, top: '#060e20', hor: '#193250', fog: '#182c46', cloud: '#1e3149', deep: '#03101c', shal: '#1a4a58', sand: '#465166', amb: '#2a3a5a', fogD: .18, ca: .25, storm: 0, night: 1, gold: 0, moon: 1, swell: .46 },
].map(k => ({ ...k, sun: V3(...k.sun).normalize(), ...Object.fromEntries(['sunC', 'top', 'hor', 'fog', 'cloud', 'deep', 'shal', 'sand', 'amb'].map(n => [n, hex(k[n])])) }));

const bayU = { uT, uRes, ...U({ uCam: V3(), uR: V3(1, 0, 0), uU: V3(), uF: V3(), uTan: .5, uSun: V3(), uSunC: V3(), uTop: V3(), uHor: V3(), uFog: V3(), uCloud: V3(), uDeep: V3(), uShal: V3(), uSand: V3(), uAmb: V3(), uFogD: 0, uCloudA: 0, uStorm: 0, uNight: 0, uGold: 0, uMoon: 0, uShore: 0, uSwell: .3, uWet: 1, uFlash: 0, uWash: 0, uText: tText, uMarks: null, uHeron: tHeron, uSpan: V2(16, 10), uRectA: V4(0, 0, 1, 1), uRectB: V4(0, 0, 1, 1), uRowA: V2(), uRowB: V2(), uInk: V2(), uHp: V4(2, 0, -2, 2), uHv: 1, uProps: V4(), uSteps: V3(), uClear: V4(), uDisc: V3() }) };
const mBay = mat(bayFrag, bayU);
const poolU = { uT, uRes, ...U({ uC: V2(), uW: 3, uPool: Array.from({ length: 8 }, () => V4()), uPtr: V2(), uFoam: 0, uFoamD: 1, uPk: 0 }) }, mPool = mat(poolFrag, poolU);
const paintU = { uT, uRes, ...U({ uTex: null, uPaint: 1, uWhite: 0, uVig: .5, uDark: 0 }) }, mPaint = mat(paintFrag, paintU);
const mk = () => new THREE.WebGLRenderTarget(1024, 640, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: false }); let mA = mk(), mB = mk();
const marksU = { uT, uRes, ...U({ uPrev: null, uSeg: V4(), uOn: 0, uDt: 0, uShore: 0, uSpan: V2(16, 10), uCen: V2() }) }, mMarks = mat(marksFrag, marksU);
let rt, q = 1, slow = 0, seen = 0;  // q drops a notch if the machine is struggling

/* ---- what the sea has been asked to write ---- */
const JOBS = [['StackAdapt', 3], ['Super.com', 3], ['Aview International', 4], ['Aviato', 3], ['Omdena', 2]].map(([c, n], i) => ({ e: job(c), n, i, x: 16 + i * 13, s: .222 + i * .057 }));
const NAMEZ = { x: 0, z: 0 };
const short = { 'Aview International': 'Aview' };
const lines = [];  // DOM notes pinned to the sand
const ui = $('#ui');
function note(cls, at, ...kids) { const el = h('div.note' + cls, ...kids); ui.append(el); lines.push({ el, ...at }); return el; }
const li = (e, n) => e.points.slice(0, n).map(p => h('p', p));
note('.hero', { hero: 1 }, h('h1.sr', P.name), h('p.lead', P.tagline), h('p', `${P.school}, class of ${P.class}. The tide is going out; have a look at what it leaves.`));
note('.bio', { bio: 1 }, ...P.bio.slice(1).map(b => h('p', b)), h('p.hint', coarse ? 'Draw on the sand with a finger. The sea will mark your work.' : 'Press and drag to write on the sand. The sea will mark your work.'));
JOBS.forEach(j => note('.job', { j }, h('h2', h('span.sr', j.e.company + ', '), j.e.title), h('p.when', j.e.date.join(' to ') + ', ' + j.e.location.split(' · ')[0]), ...li(j.e, j.n)));
const sre = job('OPENLANE'); note('.job.storm', { storm: 1 }, h('h2', h('span.sr', 'OPENLANE, '), sre.title), h('p.when', sre.date.join(' to ') + ', ' + sre.location.split(' · ')[0]), ...li(sre, 3).reverse());
/* pools */
const poolEls = featured.map((f, i) => { const el = h('a.pool', { href: f.href, target: '_blank', rel: 'noopener' }, h('strong', f.title), h('span', f.blurb), f.stat && h('em', f.stat.replace('★ ', '') + (f.stat.endsWith(' 1') ? ' star' : ' stars') + ' on GitHub')); ui.append(el); return el; });
const shellbed = h('div.shells', h('h2', 'Smaller pools, from hackathons'), h('p', ...projects.filter(p => p.winner).slice(0, 9).flatMap((p, i) => [i ? ', ' : '', h('a', { href: p.link, target: '_blank', rel: 'noopener', title: p.description }, p.title)]), '. All nine won something.')); ui.append(shellbed);
/* gold hour */
const pick = t => awards.find(a => a.title === t || a.issuer === t);
note('.gold', { gold: 1 }, h('h2', 'Off the clock'), h('p', 'Varsity ultimate for Waterloo, Open B. UW Acapella at the ICCAs. UW Hip Hop, UW Breakers and Haebeat, which explains the footprints. First clarinet in the Ontario Provincial Honor Band. A garden, which does not like salt.'));
note('.tides', { tides: 1 }, h('h2', 'High water marks'), h('dl', ...[['Kaggle', pick('Kaggle')], ['Codingame', pick('Codingame')], ['USACO', pick('USACO Gold Division')], ['Hack the North', pick('Hack The North')], ['Purple Comet', pick('Purple Comet Math Meet')]].flatMap(([n, a]) => [h('dt', n), h('dd', n === 'Kaggle' ? a.issuer.split(' and ')[0] : n === 'USACO' ? 'Gold Division, ' + a.issuer.toLowerCase() : n === 'Codingame' ? a.issuer : n === 'Purple Comet' ? '1st in Canada, 10th internationally' : 'Finalist, ' + a.date)])), h('p.pub', 'Also washed up: ', ...publications.flatMap((p, i) => [i ? ', ' : '', h('a', { href: p.url, target: '_blank', rel: 'noopener', title: p.title }, ['Talk to your data (IEEE)', 'Imbalanced classification (IEEE)', 'Reading error logs with AI (Rootly)'][i])]), '.'));
note('.night', { night: 1 }, h('p.lead', 'Low water again. Leave a message before it turns.'), h('p.mail', h('a', { href: 'mailto:' + P.email }, P.email)), h('p.links', ...links.map(l => h('a', { href: l.href, target: '_blank', rel: 'noopener' }, l.name)), h('a', { href: P.resume }, 'Résumé')), h('p.hint', 'Stir the water.'));
const clock = $('#clock i'), clockT = $('#clock b');

function size() { for (const n of lines) n.w = null;
  W = innerWidth; H = innerHeight; tall = H > W * 1.05; const d = (tall ? dpr(1.5) : Math.min(dpr(1.25), 1.25)) * q; R.setPixelRatio(1); R.setSize(Math.round(W * d), Math.round(H * d), false); uRes.value.set(Math.round(W * d), Math.round(H * d)); rt?.dispose(); rt = new THREE.WebGLRenderTarget(uRes.value.x, uRes.value.y, { type: THREE.HalfFloatType, depthBuffer: false });
  ag.globalCompositeOperation = 'source-over'; ag.fillStyle = '#000'; ag.fillRect(0, 0, 2048, 2048);
  carve(0, 2, tall ? ['Jerry', 'Zhu'] : ['Jerry Zhu'], { weight: 1.15 }); JOBS.forEach((j, i) => carve(2 + i, 1, [short[j.e.company] || j.e.company], { weight: 1.1 })); carve(7, 1, ['OPENLANE'], { weight: 1.15 }); tText.needsUpdate = true;
  const pw = tall ? 1.75 : 4.6; poolU.uW.value = pw;
  featured.forEach((f, i) => { const v = poolU.uPool.value[i]; if (tall) v.set((i % 2 ? .12 : -.12), i * 3.7, 1.02, i * 1.3); else { const r = Math.floor(i / 2), side = i % 2; v.set(side ? .95 + .25 * Math.sin(r * 2.) : -3.05 + .3 * Math.cos(r * 1.7), r * 3.9 + (side ? 1.25 : -.45), 1.16 + .08 * Math.sin(i * 3), i * 1.3); } });
}
const textW = () => (tall ? 5.3 : 9.4);

/* ---- sea level as a pure function of scroll, so the story also runs backwards ---- */
const REST = -1.1, marksAt = [[.0, 1], [.105, 1]];
const crossings = [.155, ...JOBS.slice(0).map(j => j.s - .0285), JOBS.at(-1).s + .0285];
function tide(s) { // extra reach of the sea, metres up the beach
  let w = 0; const amp = tall ? 9.5 : 7.4; for (const c of crossings) { const d = s - c; const k = d < 0 ? smooth(-.0115, -.001, d) : 1 - smooth(.001, .0185, d); w = Math.max(w, k); } return w * amp; }
const camK = [ // s, x, y, z, pitch, fov   (pitch degrees below horizon)
  [0, 0, 2.25, 6.3, 13.2, 46], [.085, .9, 2.5, 6.0, 15.5, 46], [.14, 8, 7.2, 4.3, 74, 46], [.17, 10, 7.6, 3.2, 86, 46], [.200, 16, 7.6, 2.6, 86, 46], [.470, 70, 7.6, 2.6, 86, 46], [.512, 78, 2.0, 6.7, 11.5, 50], [.585, 79, 1.85, 6.5, 10.5, 50],
  [.782, 100, 2.3, 6.6, 14, 46], [.875, 103, 1.9, 6.2, 12, 46], [.92, 106, 2.5, 6.4, 11, 48], [1, 106, 2.7, 5.8, 12.2, 48]];
const samp = (K, s, i) => { let a = 0; while (a < K.length - 2 && s > K[a + 1][0]) a++; const t = clamp((s - K[a][0]) / (K[a + 1][0] - K[a][0])); return lerp(K[a][i], K[a + 1][i], t * t * (3 - 2 * t)); };
const jobX = s => { // dwell at every job, glide between
  let x = JOBS[0].x, n = JOBS.length; for (let i = 0; i < n; i++) { const a = JOBS[i]; if (s < a.s) { break; } x = a.x; if (i < n - 1) x = lerp(a.x, JOBS[i + 1].x, smooth(a.s + .012, JOBS[i + 1].s - .022, s)); } return x; };
const cam = { p: V3(), r: V3(1, 0, 0), u: V3(), f: V3(), tan: .5 };
const proj = (x, y, z) => { const dx = x - cam.p.x, dy = y - cam.p.y, dz = z - cam.p.z, f = dx * cam.f.x + dy * cam.f.y + dz * cam.f.z, r = dx, u = dy * cam.u.y + dz * cam.u.z; return [W / 2 + r / f / cam.tan * H / 2, H / 2 - u / f / cam.tan * H / 2, f]; };
const ground = (nx, ny) => { const d = V3().copy(cam.f).addScaledVector(cam.r, nx * cam.tan * W / H).addScaledVector(cam.u, ny * cam.tan); if (d.y > -.02) return null; const t = -cam.p.y / d.y; return t > 60 ? null : [cam.p.x + d.x * t, cam.p.z + d.z * t]; };

let flash = 0, nextFlash = 2, last = null, pk = 0, look = 0, lookT = 0, held = 0;
const fadeFor = (s, a, b, c, d) => smooth(a, b, s) * (1 - smooth(c, d, s));
const show = (el, o) => { o = clamp(o); if (el._o !== o) { el._o = o; el.style.opacity = o.toFixed(3); el.style.visibility = o < .02 ? 'hidden' : 'visible'; } return o > .02; };
const place = (el, x, y) => { el.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; };

function frame(t, dt) {
  const s = scroll.p; uT.value = reduced ? 12 : t + 20;
  // --- palette of the hour
  let a = 0; while (a < KEY.length - 2 && s > KEY[a + 1].s) a++; const A = KEY[a], B = KEY[a + 1], k = smooth(0, 1, (s - A.s) / (B.s - A.s)), u = bayU;
  const v = (n, un) => u[un].value.lerpVectors(A[n], B[n], k), f = n => lerp(A[n], B[n], k);
  v('sun', 'uSun').normalize(); v('sunC', 'uSunC').multiplyScalar(f('si')); v('top', 'uTop'); v('hor', 'uHor'); v('fog', 'uFog'); v('cloud', 'uCloud'); v('deep', 'uDeep'); v('shal', 'uShal'); v('sand', 'uSand'); v('amb', 'uAmb');
  if (tall && u.uSun.value.y < .3 && s > .9) u.uSun.value.set(.10, .25, -1).normalize();
  u.uFogD.value = f('fogD'); u.uCloudA.value = f('ca'); u.uStorm.value = f('storm'); u.uNight.value = f('night'); u.uGold.value = f('gold'); u.uMoon.value = smooth(.6, 1, f('moon')); u.uSwell.value = f('swell');
  // --- camera
  const pitch = samp(camK, s, 4) * Math.PI / 180 - (reduced ? 0 : pointer.sy * .012), fov = samp(camK, s, 5) * (tall ? 1.16 : 1); let cx = samp(camK, s, 1); if (s > .2 && s < .47) cx = jobX(s); if (s >= .186 && s <= .2) cx = lerp(samp(camK, .186, 1), JOBS[0].x, smooth(.186, .2, s)); if (s >= .47 && s < .512) cx = lerp(JOBS.at(-1).x, 78, smooth(.47, .512, s));
  cam.p.set(cx + (reduced ? 0 : pointer.sx * .10), samp(camK, s, 2) * (tall && s > .13 && s < .48 ? 1.12 : 1) + (reduced ? 0 : Math.sin(t * .5) * .025), samp(camK, s, 3) + (tall ? .55 : 0)); cam.tan = Math.tan(fov * Math.PI / 360); cam.f.set(0, -Math.sin(pitch), -Math.cos(pitch)); cam.u.set(0, Math.cos(pitch), -Math.sin(pitch));
  u.uCam.value.copy(cam.p); u.uR.value.copy(cam.r); u.uU.value.copy(cam.u); u.uF.value.copy(cam.f); u.uTan.value = cam.tan;
  // --- sea
  const idle = reduced ? 0 : (Math.sin(t * .62) * .5 + .5) * .75 + .25 * Math.sin(t * .37 + 1), td = tide(s), inJobs = fadeFor(s, .15, .19, .46, .49), stormy = fadeFor(s, .47, .50, .585, .60);
  const rest = lerp(lerp(-.55, -1.15, inJobs), -.9, stormy) - (s > .7 && s < .91 ? 1.0 : 0) + (s > .9 ? .25 : 0); const shore = rest + idle * lerp(.55, .30, inJobs) + td + stormy * .5 * Math.sin(t * .9); u.uShore.value = shore;
  u.uWet.value = Math.max(damp(u.uWet.value, shore + .6, shore + .6 > u.uWet.value ? 12 : .35, dt), rest + lerp(.9, 5.2, inJobs)); u.uWash.value = smooth(1.5, 6, td);
  // --- ink
  const tw = textW(), heroOn = 1 - smooth(.10, .15, s); let jb = null; for (const j of JOBS) if (s > j.s - .0285 && s < j.s + .0285) jb = j;
  if (heroOn > 0) { u.uRectA.value.set(...(tall ? [-.93, .75, 4.9, 2.3] : [-2.38, 1.5, 5.0, 1.72])); u.uRowA.value.set(0, 2 / ROWS); u.uInk.value.x = heroOn; }
  else if (s > .48 && s < .62) { const w = tall ? 3.3 : 5.7; u.uRectA.value.set(78.5 - (tall ? .98 : w * .5), 2.0, w, w / 8 * (tall ? 1.8 : 1.6)); u.uRowA.value.set(7 / ROWS, 1 / ROWS); u.uInk.value.x = smooth(.49, .505, s); } else u.uInk.value.x = 0;
  if (jb) { u.uRectB.value.set(jb.x - (tall ? 1.66 : 4.55), tall ? -.15 : -.1, tw, tw / 8); u.uRowB.value.set((2 + jb.i) / ROWS, 1 / ROWS); u.uInk.value.y = 1; } else u.uInk.value.y = 0;
  // --- furniture of the beach
  u.uProps.value.set(s < .15 ? 3.9 : s < .48 ? 6.0 : s < .7 ? 4.4 : 1.2, fadeFor(s, .17, .21, .43, .46), 0, 0); u.uSteps.value.set(tall ? 102.3 : 104.4, tall ? 2.6 : 2.9, fadeFor(s, .74, .76, .93, .94));
  u.uDisc.value.set(tall ? 101.6 : 101.3, tall ? 3.9 : 3.1, fadeFor(s, .74, .76, .93, .94));
  let cl = null; for (const n of lines) if ((n.j && n.j === jb) || (n.bio && s > .14 && s < .2)) cl = n; if (cl) { cl.w ??= [cl.el.offsetWidth, cl.el.offsetHeight]; const px = 2 * cam.tan * cam.p.y / H, [X, Y] = cl.xy || [0, 0], x = cam.p.x + (X - W / 2) * px, g0 = ground(0, 1 - Y / H * 2), g1 = ground(0, 1 - (Y + cl.w[1]) / H * 2); if (g0 && g1) u.uClear.value.set(x, g0[1], x + cl.w[0] * px, g1[1]); } else u.uClear.value.set(0, 0, 0, 0);
  // --- heron
  lookT -= dt; if (lookT < 0) { look = Math.random() * 2 - 1; lookT = 1.5 + Math.random() * 3; } held = damp(held, look, 3.5, dt); const hp = u.uHp.value, fl = smooth(.835, .845, s), fp = clamp((s - .835) / .06);
  if (s < .2) hp.set(tall ? .95 : 2.95, -.12, -1.9, tall ? 1.75 : 2.15); else if (s < .7) hp.set(tall ? 79.1 : 81.6, -.12, -1.0, tall ? 1.6 : 2.0); else if (fl > 0) hp.set(101.1 + fp * 9.5, -.2 + fp * 3.0, -3.2 - fp * 4, 2.6); else hp.set(tall ? 99.9 : 100.1, -.15, -2.0, 2.1);
  u.uHv.value = s < .13 || (s > .485 && s < .62) || (s > .74 && s < .905) ? 1 : 0; if (u.uHv.value) { heron.draw({ hunch: stormy, look: held, fly: fl, flap: t * 5.2 }, t); tHeron.needsUpdate = true; }
  // --- lightning
  if (stormy > .5 && !reduced) { nextFlash -= dt; if (nextFlash < 0) { flash = 1; nextFlash = 3.5 + Math.random() * 5; } } flash *= Math.exp(-dt * 5.5); u.uFlash.value = flash * stormy * (.6 + .4 * Math.sin(t * 60));
  // --- finger
  const touching = pointer.moved && (s < .58 || s > .74), g = touching ? ground(pointer.x, pointer.y) : null, draw = g && (pointer.down || u.uNight.value > .5); marksU.uOn.value = draw ? 1 : 0; if (g) { const l = last || g; marksU.uSeg.value.set(l[0], l[1], g[0], g[1]); last = g; } else last = null;
  marksU.uPrev.value = mA.texture; marksU.uDt.value = dt; marksU.uShore.value = shore; marksU.uCen.value.set(cam.p.x, 1.5); if (u.uNight.value > .5 && !pointer.down) { marksU.uOn.value = draw && Math.hypot(marksU.uSeg.value.z - marksU.uSeg.value.x, marksU.uSeg.value.w - marksU.uSeg.value.y) > .004 ? 1 : 0; }
  pass(mMarks, mB); [mA, mB] = [mB, mA]; u.uMarks.value = mA.texture;

  // --- pools, between two sheets of foam
  const pin = .603, pout = .762, inPool = s > pin && s < pout, p01 = clamp((s - pin - .012) / (pout - pin - .030)); const span = tall ? 8 * 3.7 - .7 : 3 * 3.9 + 1.1 + 2.9; const pc = poolU.uC.value, aspect = H / W;
  if (inPool) { const stops = tall ? 9 : 5, q = p01 * (stops - 1), qi = Math.floor(q), y = (qi + smooth(.22, .78, q - qi)) * (tall ? 3.7 : 3.9); pc.set(pointer.sx * .06 * (reduced ? 0 : 1), y + (tall ? .55 : .32)); poolU.uFoam.value = Math.max(1 - smooth(pin, pin + .016, s), smooth(pout - .016, pout, s)); poolU.uFoamD.value = s > .7 ? -1 : 1; pk = damp(pk, pointer.moved ? 1 : 0, 2, dt); poolU.uPk.value = pk; poolU.uPtr.value.set(pc.x + pointer.sx * poolU.uW.value, pc.y - pointer.sy * poolU.uW.value * aspect); }
  const sheet = Math.max(smooth(pin - .016, pin, s) * (1 - smooth(pin, pin + .006, s)), (1 - smooth(pout, pout + .016, s)) * smooth(pout - .006, pout, s)); paintU.uWhite.value = sheet; paintU.uPaint.value = inPool ? 0 : 1; paintU.uVig.value = lerp(.42, .8, Math.max(stormy, u.uNight.value));
  pass(inPool ? mPool : mBay, rt); paintU.uTex.value = rt.texture; pass(mPaint, null);

  // --- words
  for (const n of lines) {
    if (n.hero) { const [x, y] = tall ? [22, H * .075] : [W * .075, H * .09]; if (show(n.el, 1 - smooth(.06, .10, s))) place(n.el, x, y); }
    else if (n.bio) { const o = fadeFor(s, .163, .172, .183, .192); if (show(n.el, o)) { n.xy = [tall ? 22 : W * .30, H * (tall ? .38 : .40)]; place(n.el, ...n.xy); } }
    else if (n.j) { const on = n.j === jb, o = on ? (s < n.j.s ? smooth(-.012, -.003, s - n.j.s) : 1 - smooth(.012, .020, s - n.j.s)) : 0; if (show(n.el, o)) { const [x, y] = proj(u.uRectB.value.x + .034 * tw, 0, u.uRectB.value.y + tw / 8 + (tall ? .16 : .02)); n.xy = [x, y]; place(n.el, x, y); } }
    else if (n.storm) { if (show(n.el, fadeFor(s, .508, .522, .580, .592))) place(n.el, tall ? 22 : W * .07, H * .07); }
    else if (n.gold) { if (show(n.el, fadeFor(s, .782, .795, .815, .826))) place(n.el, tall ? 22 : W * .07, H * (tall ? .07 : .085)); }
    else if (n.tides) { if (show(n.el, fadeFor(s, .842, .855, .880, .892))) place(n.el, tall ? 22 : W * .07, H * .07); }
    else if (n.night) { if (show(n.el, smooth(.945, .965, s))) place(n.el, tall ? 22 : W * .07, H * (tall ? .155 : .11)); }
  }
  const psc = W / 2 / poolU.uW.value, clear = 1 - smooth(.0, .5, poolU.uFoam.value);
  poolEls.forEach((el, i) => { const q = poolU.uPool.value[i], x = W / 2 + (q.x - pc.x) * psc, y = H / 2 + (q.y - pc.y) * psc, r = q.z * psc; const on = inPool ? clear * smooth(-r * 1.2, r * .3, y) * (1 - smooth(H * (tall ? .62 : .80), H * (tall ? .80 : .98), y)) : 0; if (show(el, on)) tall ? place(el, 26, y + r * .92) : place(el, x + r * 1.18, y - 62); });
  if (show(shellbed, inPool ? clear * smooth(.86, .95, p01) : 0)) place(shellbed, tall ? 26 : W * .24, H * (tall ? .30 : .34));
  document.body.dataset.ink = u.uNight.value > .5 || stormy > .4 || inPool ? 'pale' : 'dark';
  // brass tide clock: one lap, high water to high water
  clock.style.transform = `rotate(${(s * 360 * 2 + idle * 3).toFixed(2)}deg)`; const mins = Math.round((5.4 + s * 18.1) * 60), hh = Math.floor(mins / 60) % 24; clockT.textContent = `${String(hh).padStart(2, '0')}:${String(mins % 60 - mins % 5).padStart(2, '0')}`;
}
addEventListener('resize', size);
await Promise.all([document.fonts.load('100px "Poiret One"'), document.fonts.load('20px "Averia Serif Libre"')]); size();
let first = true; loop((t, dt) => { frame(t, dt); if (t > 2 && q > .6) { seen++; if (dt > .024) slow++; if (seen > 90) { if (slow > 55) { q *= .82; size(); } seen = slow = 0; } } if (first) { first = false; requestAnimationFrame(ready); } });
