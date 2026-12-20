import * as THREE from 'three';
import { content, loop, scroll, pointer, ready, h, dpr, clamp, lerp, smooth, damp, reduced, coarse } from '/shared/kit.js';
import { vert, holeFrag, downFrag, upFrag, gradeFrag } from './hole.glsl.js'; import { makeGarden } from './garden.js';
const { profile: P, experience: X, featured, projects, awards, publications, links } = content, job = c => X.find(e => e.company === c), $ = s => document.querySelector(s), ext = { target: '_blank', rel: 'noopener' };
const V3 = (...a) => new THREE.Vector3(...a), V2 = (...a) => new THREE.Vector2(...a); let W = innerWidth, H = innerHeight, tall = H > W * 1.05;
await Promise.all([document.fonts.load('600 100px "Bodoni Moda"'), document.fonts.load('italic 500 40px "Bodoni Moda"'), document.fonts.load('400 16px Jost')]);
const R = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.autoClear = false; R.shadowMap.autoUpdate = false;

/* ---- words that live out there ---- */
const tx = (w, hh, f) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, w, hh); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center'; f(g, w, hh); const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; };
const JOBS = [['StackAdapt', 4], ['Super.com', 3], ['Aview International', 4], ['OPENLANE', 3], ['Aviato', 3], ['Omdena', 3]].map(([c, n]) => ({ e: job(c), n, s: c.replace(' International', '') }));
const tBand = tx(8192, 272, (g, w, hh) => { g.font = '600 224px "Bodoni Moda"'; JOBS.forEach((j, i) => { const x = (5.5 - i) / 6 * w; g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeText(j.s, x, hh * .55); g.fillText(j.s, x, hh * .55); g.save(); g.translate((i + 1) / 6 * w % w, hh / 2); for (const k of [-1, 0, 1]) { g.beginPath(); g.arc(k * 62, 0, k ? 7 : 13, 0, 7); g.fill(); } g.restore(); }); g.fillRect(0, 3, w, 4); g.fillRect(0, hh - 7, w, 4); });
const tName = tx(4096, 1024, (g, w, hh) => { g.font = `600 ${tall ? 660 : 620}px "Bodoni Moda"`; g.letterSpacing = tall ? '0px' : '30px'; g.strokeStyle = '#fff'; g.lineWidth = 15; g.strokeText('JERRY ZHU', w / 2, hh * .54); g.fillText('JERRY ZHU', w / 2, hh * .54); });

/* ---- passes ---- */
const cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scn = new THREE.Scene(); quad.frustumCulled = false; scn.add(quad);
const U = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { value: v }])), mat = (f, u, o = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vert, fragmentShader: f, uniforms: u, depthTest: false, depthWrite: false, ...o });
const pass = (m, rt) => { quad.material = m; R.setRenderTarget(rt); R.render(scn, cam2); };
const uT = { value: 0 }, flares = Array.from({ length: 6 }, () => new THREE.Vector4()), hu = { uT, ...U({ uRes: V2(), uTan: .5, uRel: 0, uBand: 0, uBandPhi: 0, uName: 1, uGlow: 1, uInner: 0, uCam: V3(), uR: V3(), uU: V3(), uF: V3(), uTxBand: tBand, uTxName: tName, uFlare: flares, uNameR: new THREE.Vector4(), uSteps: 120 }) };
const mHole = mat(holeFrag, hu), mDown = mat(downFrag, U({ uTex: null, uPx: V2(), uThr: 0 })), mUp = mat(upFrag, U({ uTex: null, uAdd: null, uPx: V2() })), mGrade = mat(gradeFrag, { uT, ...U({ uTex: null, uBloom: null, uRes: V2(), uPx: V2(), uWhite: 0, uB: .5, uIris: 0 }) });
const mBlit = mat(`precision highp float;in vec2 vUv;out vec4 o;uniform float uA;void main(){o=vec4(.955,.965,.95,uA);}`, U({ uA: 0 }), { transparent: true });
let rt, mips = [], q = 1, gard, gcam = new THREE.PerspectiveCamera(42, 1, .05, 120);
function size() { W = innerWidth; H = innerHeight; tall = H > W * 1.05; R.setPixelRatio(dpr(1.5)); R.setSize(W, H, false); const s = (tall ? 1.15 : .80) * q, w = Math.round(W * s), hh = Math.round(H * s); rt?.dispose(); mips.forEach(m => { m.a.dispose(); m.b.dispose(); }); const mk = (a, b) => new THREE.WebGLRenderTarget(a, b, { type: THREE.HalfFloatType, depthBuffer: false }); rt = mk(w, hh); mips = []; for (let i = 1; i < 6; i++) mips.push({ a: mk(w >> i, hh >> i), b: mk(w >> i, hh >> i) }); hu.uRes.value.set(w, hh); mGrade.uniforms.uPx.value.set(1 / w, 1 / hh); gcam.aspect = W / H; gcam.updateProjectionMatrix(); if (gard) R.shadowMap.needsUpdate = true; }
addEventListener('resize', size); size();

/* ---- the calm words, in the visitor's frame ---- */
const ui = $('#ui'), notes = [], note = (cls, a, b, ...kids) => { const el = h('section.n' + cls, ...kids); ui.append(el); notes.push({ el, a, b }); return el; };
note('.hero', -1, .052, h('h1.sr', P.name), h('p', P.tagline + '. ', h('br'), `${P.school}, class of ${P.class}.`), h('p.hint', coarse ? 'Tap near the hole to feed it.' : 'Click near the hole to feed it.'));
const J0 = .095, JW = .081; JOBS.forEach((j, i) => note('.job.j' + i, J0 + i * JW - .026, J0 + i * JW + .032, h('h2', j.e.title), h('p.when', h('b', j.e.company), '. ', j.e.date.join(' to ') + ', ' + j.e.location.split(' · ')[0]), ...j.e.points.slice(0, j.n).map(p => h('p', p))));
[[0, 4, .592, .642], [4, 8, .650, .700]].forEach(([a, b, s, e], k) => note('.skim', s, e, h('h2', k ? 'More things still glowing' : 'Things set spinning'), h('div.mk', ...featured.slice(a, b).map(f => h('a', { href: f.href, ...ext }, h('strong', f.title), h('span', f.blurb), f.stat && h('em', f.stat.replace('★ ', '') + (f.stat.trim() === '★ 1' ? ' star' : ' stars') + ', the GitHub kind'))))));
const aw = k => awards.find(a => a.title.startsWith(k) || a.issuer.startsWith(k));
note('.ring', .724, .782, h('h2', 'Light goes all the way round here'), h('p', 'So the thin bright line dead ahead is the back of your own head. These came back around too.'), h('dl', ...[['Kaggle', aw('Kaggle').issuer.split(' and ')[0]], ['Codingame', aw('Codingame').issuer], ['USACO', 'Gold Division, ' + aw('USACO').issuer.toLowerCase()], ['Hack the North', 'Finalist, top 12 of 1000+'], ['Purple Comet', '1st in Canada, 10th internationally']].flatMap(([a, b]) => [h('dt', a), h('dd', b)])), h('p', 'Published: ', ...publications.flatMap((p, i) => [i ? ', ' : '', h('a', { href: p.url, title: p.title, ...ext }, ['Talk to your data', 'Imbalanced classes', 'Error logs with AI'][i] + ' (' + p.publisher + ')')]), '. Hackathon wins: ', ...projects.filter(p => p.winner).slice(0, 7).flatMap((p, i) => [i ? ', ' : '', h('a', { href: p.link, title: p.description, ...ext }, p.title)]), '.'));
note('.look', .803, .838, h('p', 'Everything that ever happened, getting smaller behind you.'));
note('.in1.ink', .895, .938, h('h2', 'Oh. It is quiet in here.'), h('p', 'Nobody expected a garden. Jerry keeps one outside too, along with varsity ultimate for Waterloo, a first clarinet, UW Acapella, and three dance crews.'), h('p.hint', 'That disc on the path got in somehow.'));
note('.in2.ink', .952, 1.1, h('h2', 'Messages do get out.'), h('p.mail', h('a', { href: 'mailto:' + P.email }, P.email)), h('p.links', ...links.map(l => h('a', { href: l.href, ...ext }, l.name)), h('a', { href: P.resume }, 'Résumé')));

/* ---- flight plan: scroll, azimuth, inclination, distance, look offset x/y (as fraction of view), roll, fov ---- */
const T = tall, D = T ? 1.32 : 1, DJOB = T ? 2.0 : 1;
const PLAN = [
  [0, 0, 4.6, 17.5 * D, T ? 0 : .0, T ? .02 : .17, -5, 42], [.05, 4, 6, 16 * D, T ? 0 : -.06, T ? 0 : .13, -6, 42],
  [J0, 30, 9, 15 * DJOB, T ? 0 : -.30, T ? -.50 : .0, 7, 44], [J0 + JW, 90, -14, 16 * DJOB, T ? 0 : .34, T ? -.50 : -.05, 12, 44], [J0 + 2 * JW, 150, 3, 13.5 * DJOB, T ? 0 : -.36, T ? -.50 : .22, -22, 46], [J0 + 3 * JW, 210, 52, 21 * DJOB, T ? 0 : .42, T ? -.50 : 0, 0, 44], [J0 + 4 * JW, 270, 15, 14.5 * DJOB, T ? 0 : -.36, T ? -.50 : .12, 26, 44], [J0 + 5 * JW, 330, 27, 18 * DJOB, T ? 0 : .42, T ? -.50 : .06, -14, 44],
];
const cam = { p: V3(), r: V3(), u: V3(), f: V3(), tan: .5 }, A = V3(), B = V3(), C = V3(); let boost = [0, 0];
const ease = t => t * t * (3 - 2 * t), rad = Math.PI / 180;
function aim(s, t) {
  const px = reduced ? 0 : pointer.sx, py = reduced ? 0 : pointer.sy;
  if (s < .575) { let i = 0; while (i < PLAN.length - 2 && s > PLAN[i + 1][0]) i++; const a = PLAN[i], b = PLAN[i + 1]; let k = clamp((s - a[0]) / (b[0] - a[0])); k = i < 1 ? k : smooth(.22, .80, k); const g = n => lerp(a[n], b[n], k); const az = (g(1) + px * 5 + (reduced ? 0 : t * .25)) * rad, inc = (g(2) + py * 3) * rad, d = g(3) * (s > J0 + 5 * JW ? 1 : 1); A.set(Math.sin(az) * Math.cos(inc), Math.sin(inc), Math.cos(az) * Math.cos(inc)).multiplyScalar(d); look(A, V3(), V3(0, 1, 0), g(6) * rad, g(7), g(4), g(5)); hu.uInner.value = az; return; }
  if (s < .712) { const k = clamp((s - .575) / .137), a = .5 + k * 1.25 + t * .004, r = lerp(8.9, 5.2, k); A.set(Math.cos(a) * r, lerp(.62, .40, k) + py * .06, Math.sin(a) * r); B.set(Math.cos(a + .92) * r * (T ? .72 : .86), T ? -.15 : -.35, Math.sin(a + .92) * r * (T ? .72 : .86)); look(A, B, V3(0, 1, 0), lerp(-7, 8, k) * rad, 58, px * .05, T ? .29 : -.08); return; }
  if (s < .795) { const k = clamp((s - .712) / .083), r = lerp(1.62, 1.50, ease(k)), a = 2.2 + k * .9 + t * .006; A.set(Math.cos(a) * r, .10 + .05 * py, Math.sin(a) * r); const f = V3(-Math.sin(a), 0, Math.cos(a)), up = A.clone().normalize(); B.copy(A).add(f); look(A, B, up, lerp(16, 4, k) * rad, 74, px * .06, T ? .16 : .02); return; }
  { const k = clamp((s - .795) / .065), r = 1.0 + .50 * Math.pow(1 - k, 2.2) + .0016, a = 3.1 + k * .2; A.set(Math.cos(a) * r, .16 * (1 - k), Math.sin(a) * r); const f = V3(-Math.sin(a), 0, Math.cos(a)), up = A.clone().normalize(); C.copy(f).lerp(up, smooth(0, .45, k)).normalize(); B.copy(A).add(C); look(A, B, f.multiplyScalar(-smooth(0, .5, k)).add(up.multiplyScalar(1 - smooth(0, .5, k))).normalize(), 4 * rad, lerp(74, 62, k), 0, 0); }
}
function look(p, to, up, roll, fov, ox, oy) { cam.p.copy(p); cam.f.copy(to).sub(p).normalize(); cam.r.crossVectors(cam.f, up).normalize(); cam.u.crossVectors(cam.r, cam.f); const c = Math.cos(roll), s = Math.sin(roll), r = cam.r.clone(); cam.r.multiplyScalar(c).addScaledVector(cam.u, s); cam.u.multiplyScalar(c).addScaledVector(r, -s); cam.tan = Math.tan(fov * rad / 2); cam.f.addScaledVector(cam.r, ox * cam.tan * W / H).addScaledVector(cam.u, oy * cam.tan).normalize(); cam.r.crossVectors(cam.f, cam.u).normalize(); cam.u.crossVectors(cam.r, cam.f); }

/* ---- feed it ---- */
let fi = 0; addEventListener('click', e => { if (e.target.closest?.('a') || scroll.p > .71) return; const nx = e.clientX / innerWidth * 2 - 1, ny = 1 - e.clientY / innerHeight * 2; C.copy(cam.f).addScaledVector(cam.r, nx * cam.tan * W / H).addScaledVector(cam.u, ny * cam.tan).normalize(); let t = -cam.p.y / C.y; if (!(t > 0) || t > 60) t = -cam.p.dot(C); B.copy(cam.p).addScaledVector(C, t); const r = clamp(Math.hypot(B.x, B.z), 3.3, 9.5); flares[fi].set(r, Math.atan2(B.z, B.x), 0, 1.35); fi = (fi + 1) % 6; });
let ambient = 0;

function frame(t, dt) {
  const s = scroll.p; uT.value = reduced ? 8 : t + 11; const inG = s > .872;
  for (const f of flares) if (f.w > 0) { f.z += dt; f.w = Math.max(0, f.w - dt * (f.z < .6 ? 0 : .13)); } ambient -= dt; if (ambient < 0 && !reduced) { ambient = 5; flares[5].set(3.6 + Math.random() * 4, Math.random() * 6.28, 0, .75); }
  if (s < .88) {
    aim(s, t); for (const [a, b] of [['uCam', 'p'], ['uR', 'r'], ['uU', 'u'], ['uF', 'f']]) hu[a].value.copy(cam[b]); hu.uTan.value = cam.tan; hu.uRel.value = smooth(.572, .592, s) * (1 - smooth(.705, .715, s)); hu.uSteps.value = s > .71 ? 230 : s > .572 ? 150 : 118;
    hu.uName.value = 1 - smooth(.045, .062, s); hu.uBand.value = smooth(.052, .075, s) * (1 - smooth(.560, .575, s)) * (T ? .22 : 1); // each employer's name drifts past behind the hole while you read
    const ji = clamp((s - J0) / JW, -.6, 5.6), jn = Math.round(ji); hu.uBandPhi.value = 1 / 12 + (T ? .0 : [.012, -.012, .016, -.012, .012, -.014][clamp(jn, 0, 5)] * 0) + (reduced ? 0 : t * .25 / 360) ; // band fixed to the sky; the camera does the travelling
    { const L = T ? [0, 0, 0, 0, 0, 0] : [34, -34, 30, -30, 34, -38], a = clamp(Math.floor(ji), 0, 5), b = Math.min(5, a + 1); hu.uBandPhi.value = lerp(L[a], L[b], smooth(.2, .8, clamp(ji - a))) / 360; } const nz = -15; hu.uNameR.value.set(T ? 0 : (reduced ? -.4 : Math.sin(t * .11) * .9 - .2 - pointer.sx * 1.1), T ? 7.0 : 4.5, nz, T ? 8.9 : 31); if (T) hu.uNameR.value.x = .35;
    pass(mHole, rt); let src = rt; mips.forEach((m, i) => { mDown.uniforms.uTex.value = src.texture; mDown.uniforms.uPx.value.set(.5 / m.a.width, .5 / m.a.height); mDown.uniforms.uThr.value = i ? 0 : .55; pass(mDown, m.a); src = m.a; }); for (let i = mips.length - 2; i >= 0; i--) { mUp.uniforms.uTex.value = i === mips.length - 2 ? mips[i + 1].a.texture : mips[i + 1].b.texture; mUp.uniforms.uAdd.value = mips[i].a.texture; mUp.uniforms.uPx.value.set(1 / mips[i + 1].a.width, 1 / mips[i + 1].a.height); pass(mUp, mips[i].b); }
    mGrade.uniforms.uTex.value = rt.texture; mGrade.uniforms.uBloom.value = mips[0].b.texture; mGrade.uniforms.uB.value = .22; mGrade.uniforms.uWhite.value = Math.pow(smooth(.846, .872, s), 2); pass(mGrade, null);
  } else if (gard) {
    const k = clamp((s - .88) / .12), z = lerp(2.9, -3.0, ease(k)), x = gard.path(z) + lerp(.0, -.25, k), y = gard.gy(x, z) + lerp(T ? 1.0 : .78, T ? 1.5 : 1.25, k); gard.uT.value = t; gcam.fov = T ? 56 : lerp(44, 40, k); gcam.updateProjectionMatrix(); gcam.position.set(x + pointer.sx * .12, y + (reduced ? 0 : Math.sin(t * .6) * .012), z); const z2 = z - 7; gcam.lookAt(gard.path(z2) * .7 + pointer.sx * .5 + (T ? 0 : lerp(.7, 1.2, k)), y + lerp(T ? -.15 : -.28, T ? .9 : .75, k) + pointer.sy * .12, z2); gard.sun.lookAt(gcam.position); R.setRenderTarget(null); R.toneMapping = THREE.NoToneMapping; R.clear(); R.render(gard.scene, gcam); mBlit.uniforms.uA.value = 1 - smooth(.882, .905, s); if (mBlit.uniforms.uA.value > .002) pass(mBlit, null);
  }
  for (const n of notes) { const w = .010, o = clamp(Math.min((s - n.a) / w, (n.b - s) / w)); if (n.o !== o) { n.o = o; n.el.style.opacity = o; n.el.style.visibility = o < .02 ? 'hidden' : 'visible'; n.el.style.setProperty('--k', (1 - o).toFixed(3)); } }
  document.body.classList.toggle('lit', s > .868);
}
let first = true, slow = 0, seen = 0; loop((t, dt) => { frame(t, dt); if (first) { first = false; requestAnimationFrame(ready); setTimeout(() => { gard = makeGarden(tall); R.shadowMap.needsUpdate = true; R.compileAsync(gard.scene, gcam);  }, 900); } if (t > 4 && q > .55 && scroll.p < .88) { seen++; if (dt > .0245) slow++; if (seen > 90) { if (slow > 55) { q *= .84; size(); } seen = slow = 0; } } });
