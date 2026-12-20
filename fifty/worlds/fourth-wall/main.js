import * as THREE from 'three';
import { loop, scroll, pointer, ready, h, dpr, damp, smooth, clamp, lerp, reduced, content as C } from '/shared/kit.js';
import { solve, figure, PARTS, Builder } from './build.js';
import { Post } from './post.js';
import { U, FACES, solid, mirrored, dollMat, distMat, distDoll, uFrom, glass, beam } from './mat.js';
import { atlas } from './atlas.js';
import { ROOMS, build, facade, telescope, discGeo, reel } from './house.js';

const job = n => C.experience.find(e => e.company === n), when = e => e.date.join(' to '), feat = C.featured, pj = t => C.projects.find(p => p.title === t), aw = t => C.awards.find(a => a.title === t || a.issuer === t);
const A = (t, u) => h('a', { href: u, target: '_blank', rel: 'noopener' }, t), pts = (e, ...i) => h('ul', i.map(k => h('li', e.points[k]))), J = e => h('h3', `${e.title}, ${e.company}`, h('span', when(e)));
// ---------------- the tour ----------------
const stops = [
  { id: 'hero', room: -1 },
  { room: 3, side: 'l', a: '#ffd27a', t: 'Wipe your feet', body: () => [h('p.lead', 'Somebody came home from practice. Jerry plays varsity ultimate for Waterloo, Open B, and the hall floor has the proof.'), h('p', C.profile.bio[1] + ' ' + C.profile.bio[2]), h('p', `Upstairs he is doing a ${C.education[0].degree}, with joints in pure math, C&O and computational math. Everything else in this house is what happens when he is meant to be asleep.`)] },
  { room: 5, side: 'r', a: '#8fe0c4', t: 'The study', body: () => [J(job('StackAdapt')), pts(job('StackAdapt'), 1, 0, 2, 3)] },
  { room: 1, side: 'l', a: '#ff9a5c', t: 'The boiler room', body: () => [h('p.lead', 'Data goes in cold and comes out as a dashboard. Do not lean on the pipes.'), J(job('Super.com')), pts(job('Super.com'), 1, 0, 2)] },
  { room: 2, side: 'r', a: '#8fd8ff', t: 'The cupboard that hums', body: () => [h('p.lead.deskonly', 'It is three in the morning and the red light is for him.'), J(job('OPENLANE')), pts(job('OPENLANE'), 2, 1, 0)] },
  { room: 0, side: 'r', a: '#9dffc4', t: 'The thing in the basement', body: () => [h('p.lead', 'He keeps building computers inside of language models. Nobody has told him to stop.'), h('ul', [1, 0, 2, 5, 7, 6].map((i, k) => h(k > 3 ? 'li.deskonly' : 'li', A(feat[i].title, feat[i].href), ' ' + feat[i].blurb)))] },
  { room: 4, side: 'r', a: '#ffd65c', t: 'Kitchen, 4 a.m.', body: () => [h('p.lead', 'Most of a hackathon is this: cold pizza, a demo at nine, and one person who swears it compiled.'), h('ul', ['HANQ', 'DAG', 'RAIdology', 'Steglib', 'Foodwise', 'Everything Calendar'].map(t => { const p = pj(t); return h('li', A(p.title, p.link), ` ${p.description}`); }))] },
  { room: 8, side: 'l', a: '#b9c8ff', t: 'Now in every language', body: () => [J(job('Aview International')), pts(job('Aview International'), 0, 1, 3)] },
  { room: 10, side: 'l', a: '#ffb08a', t: 'Looking for small companies, far away', body: () => [J(job('Aviato')), pts(job('Aviato'), 0, 1, 2)] },
  { room: 6, side: 'r', a: '#ffb765', t: 'The library', body: () => [h('p.lead', 'Two of these he wrote. The cups on the mantel are for maths, mostly.'), h('ul', C.publications.slice(0, 2).map(p => h('li', A(p.title, p.url), ` ${p.publisher}, ${p.date}`)), ['Codingame', 'USACO Gold Division', 'DMOJ'].map((t, k) => { const a = aw(t); return h(k ? 'li.deskonly' : 'li', h('b', a.title), ' ' + a.issuer); }), h('li', h('b', aw('Purple Comet Math Meet').issuer), ' ' + aw('Purple Comet Math Meet').description))] },
  { room: 7, side: 'l', a: '#ffb3a8', t: 'Five, six, seven, eight', body: () => [h('p.lead', `Hip hop, breaking and the Haebeat Dance Crew. The mirror is honest, which is the problem with mirrors.`), h('p', 'He also got dance-adjacent levels of cardio running events: co-founding Hackathons Canada, captaining the AWS Cloud Club, and helping put on Hack Canada, GeeseHacks and SpurHacks.')] },
  { room: 9, side: 'r', a: '#ffd08f', t: 'Voices in the attic', body: () => [h('p.lead', 'UW Acapella rehearses up here because the neighbours asked. They sing at the ICCAs.'), h('p', `The clarinet is his too: ${aw('Ontario Provincial Honor Band').issuer.toLowerCase()} in the ${aw('Ontario Provincial Honor Band').title}. It only comes out when the geese have gone south.`)] },
  { room: 11, side: 'l', a: '#d6f08a', t: 'The one room with no screen', body: () => [h('p.lead', 'Jerry loves gardening. Tomatoes do not page you.'), h('p', h('b', 'Also potted here: '), 'a seal detector at ', h('b', 'FruitPunch AI'), ', a Python course for ', h('b', 'Codédex'), ', child-safety NLP at ', h('b', 'Omdena'), ' and floor plans turned into 3D at ', h('b', 'Sysconverge'), '. They came up nicely.')] },
  { id: 'end', room: -1 },
];
const N = stops.length, main = document.getElementById('m');
stops.forEach((s, i) => {
  if (s.id === 'hero') s.in = h('div.in', h('h1', 'Jerry', h('br'), 'Zhu'), h('p.lead', 'Software engineer: data, infra and ML systems. Someone has taken the front off his house, so you may as well look around.'), h('p.small', 'Every light in here works. Click a room.'));
  else if (s.id === 'end') s.in = h('div.in', h('h2', 'Goodnight, house'), h('p.lead', 'The front goes back on, but the bell works.'), h('p.links', h('a', { href: 'mailto:' + C.profile.email }, C.profile.email)), h('p.links', C.links.map(l => A(l.name, l.href)), A('Résumé', C.profile.resume)));
  else { s.btn = h('button.sw', { type: 'button', 'aria-pressed': 'true', onclick: () => flip(s.room) }, h('i'), h('span', ['Turn the light off. Wait a moment.', 'Light switch', 'Light switch', 'Light switch', 'Light switch', 'Light switch', 'Light switch', 'Light switch', 'Light switch', 'Light switch', 'Light switch', 'Light switch'][i - 1])); s.in = h('div.in', h('h2', s.t), ...s.body(), s.btn); s.in.style.setProperty('--a', s.a); }
  main.append(h(`section${s.side === 'r' ? '.r' : ''}${s.id ? '#' + s.id : ''}`, s.in));
});
// ---------------- renderer ----------------
const canvas = document.getElementById('c'), R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); R.autoClear = true; R.outputColorSpace = THREE.LinearSRGBColorSpace;
await Promise.all([document.fonts.load('30px Caprasimo'), document.fonts.load('800 30px "Alegreya Sans"'), document.fonts.load('700 30px "Alegreya Sans"'), document.fonts.load('500 18px "Alegreya Sans"')]);
const scene = new THREE.Scene(); scene.background = new THREE.Color('#070a12'); const cam = new THREE.PerspectiveCamera(30, 1, .5, 90), post = new Post(R, {});
const at = atlas(); U.uAt.value = at.tex;
const casters = []; // {mesh, room, dist}
const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = true; geo.computeBoundingSphere(); scene.add(m); return m; };
for (const b of build(at).build()) { const m = mk(b.geo, b.key === 'mirror' ? mirrored : b.key === 'glass' ? glass : b.key === 'beam' ? beam : solid); if (b.key === 'glass') m.renderOrder = 5; if (b.key === 'beam') m.renderOrder = 6; if (b.key === 'mirror') m.frustumCulled = false; if (b.key.endsWith('|1')) casters.push({ m, room: b.room, dist: distMat }); }
const single = (B, room) => { const g = new THREE.Group(), out = B.build().map(b => { const m = new THREE.Mesh(b.geo, solid); g.add(m); return m; }); scene.add(g); if (room < 12) out.forEach(m => casters.push({ m, room, dist: distMat })); return g; };
const front = single(facade(at), 12), scope = single(telescope(), 10), disc = single(discGeo(), 3), reelA = single(reel(), 8), reelB = single(reel(), 8);
// ---------------- wooden people ----------------
const dolls = [];
function doll(room, dress, pose, mir) {
  const B = new Builder(room * 7 + dolls.length), f = figure(B, dress); B.room = room; PARTS.forEach((k, i) => B.to('p' + i, () => f[k]?.(B)));
  const bs = B.build(), g = new THREE.BufferGeometry(), keys = { position: 3, normal: 3, color: 3, aA: 4, aS: 2, aL: 3, uv: 2 }, acc = {}; let off = 0; const idx = []; for (const k in keys) acc[k] = [];
  bs.forEach(b => { const pi = +b.key.slice(1), n = b.geo.attributes.position.count; for (let i = 0; i < n; i++) b.geo.attributes.aS.array[i * 2 + 1] = pi; for (const k in keys) acc[k].push(b.geo.attributes[k].array); for (const q of b.geo.index.array) idx.push(q + off); off += n; });
  for (const k in keys) { const t = new Float32Array(acc[k].reduce((s, a) => s + a.length, 0)); let o = 0; acc[k].forEach(a => { t.set(a, o); o += a.length; }); g.setAttribute(k, new THREE.BufferAttribute(t, keys[k])); } g.setIndex(idx);
  const P = PARTS.map(() => new THREE.Matrix4()), m = new THREE.Mesh(g, dollMat(P)); m.frustumCulled = false; const r = ROOMS[room]; m.position.set((r.b[0] + r.b[1]) / 2, r.b[2], 0); scene.add(m); casters.push({ m, room, dist: distDoll(P) }); const d = { m, P, room, pose }; if (mir) { d.mm = new THREE.Mesh(g, dollMat(P, 1)); d.mm.frustumCulled = false; d.mm.position.copy(m.position); scene.add(d.mm); } dolls.push(d); return d;
}
const S = Math.sin, K = Math.cos, TAU = Math.PI * 2, sit = (x, z, yaw, y = .5) => ({ p: [x, y + .1, z], yaw, root: [x, 0, z], fl: [.13, .09, .42], fr: [-.13, .09, .42], kno: .05 });
// hall: tossing a disc
doll(3, { shirt: '#e8b23a', pants: '#1c1a18', shorts: 1, shoe: '#f1ece0', hair: '#17110f' }, t => { const u = t * .62 % 1, up = u < .62 ? 4 * (u / .62) * (1 - u / .62) : 0, dip = u > .62 ? S((u - .62) / .38 * Math.PI) : 0; disc.position.set(-4.75 + .9 - .15 + .1, 1.32 + up * .62 - dip * .12, .72); disc.rotation.set(.12, t * 14 * (u < .62 ? 1 : .0), up * .25); return { p: [.75, .83 - dip * .03, .35], yaw: -.25, root: [.75, 0, .35], lean: [.05, 0], hl: [.3, .82, .12], hr: [-.12, 1.17 - dip * .12, .42], fl: [.16, .09, 0], fr: [-.14, .09, .1], look: [-.15, -.28 * up + .12] }; });
// study: typing
doll(5, { shirt: '#f0e7d2', pants: '#31435f', sleeve: 1, hair: '#17110f' }, t => ({ ...sit(-.5, .03, Math.PI, .52), lean: [.16, 0], hl: [.14, .86 + .012 * S(t * 13), .56], hr: [-.14, .86 + .012 * S(t * 11 + 2), .56], look: [S(t * .5) > .3 ? -.35 : .22, .05] }));
// kitchen
doll(4, { shirt: '#7a3b8c', pants: '#333a44', sleeve: 1, hair: '#1a1210' }, t => ({ p: [-.5, .82, -.52], yaw: .1, root: [-.5, 0, -.52], lean: [.34, 0], hl: [.14, .86 + .01 * S(t * 12), .58], hr: [-.14, .86 + .01 * S(t * 14), .58], fl: [.13, .09, 0], fr: [-.13, .09, .04], look: [.1 * S(t * .7), .3] }));
doll(4, { shirt: '#c8503a', pants: '#26303a', sleeve: 1, hair: '#3a2418' }, t => { const s = (S(t * .45) * .5 + .5) ** 3; return { p: [.45, .82, -.5], yaw: -.15, root: [.45, 0, -.5], lean: [.05, 0], hl: [.12, .95, .34], hr: [-.1, lerp(1.02, 1.36, s), lerp(.32, .17, s)], fl: [.12, .09, 0], fr: [-.13, .09, 0], look: [-.3 * (1 - s), -.1 * s + .1] }; });
doll(4, { shirt: '#3f7a5a', pants: '#3a3027', sleeve: 1, hair: '#1a1210' }, t => ({ ...sit(1.72, -.12, -1.75, .5), lean: [.85 + .015 * S(t * 1.6), .1], hl: [.2, .82, .48], hr: [-.2, .82, .44], look: [.5, .5] }));
// boiler: on the valve
doll(1, { shirt: '#35567a', pants: '#35567a', shoe: '#2a2018', hair: '#17110f', head: b => { b.lathe(0, .12, 0, [[.112, 0], [.11, .05], [.08, .1], [0, .12]], { c: '#c8402c', r: .6 }); b.box(0, .12, .12, .15, .015, .1, { c: '#c8402c' }); } }, t => { const a = S(t * .9) * 1.1; return { p: [.05, .82, -.35], yaw: 2.95, root: [.05, 0, -.35], lean: [.12, 0], hl: [-.05 - .1 * K(a), 1.35 - .1 * S(a), .4], hr: [-.05 + .1 * K(a), 1.35 + .1 * S(a), .4], fl: [.17, .09, 0], fr: [-.16, .09, -.1], look: [0, -.12] }; });
// server: on the phone
doll(2, { shirt: '#d8dde0', pants: '#2a3b55', sleeve: 1, hair: '#17110f' }, t => ({ p: [-.15, .82, .1], yaw: 1.05 + .15 * S(t * .4), root: [-.15, 0, .1], lean: [.08, .04], hl: [.16, 1.0 + .03 * S(t * 2.1), .36], hr: [-.1, 1.46, .07], fl: [.13, .09, .05], fr: [-.13, .09, -.04], look: [.12, .1 + .06 * S(t * 1.3)], elb: .9 }));
// den
doll(0, { shirt: '#2a6b5a', pants: '#3b2f4a', hair: '#17110f', sleeve: 1 }, t => ({ ...sit(-.75, .38, Math.PI + .1, .5), lean: [.2 + .02 * S(t * 2), .03 * S(t * 1.2)], hl: [.16, .83 + .012 * S(t * 15), .5], hr: [-.12, .83 + .012 * S(t * 9), .5], look: [.1 * S(t * .8), 0] }));
// screening: one watching, one dubbing
doll(8, { shirt: '#d8a52a', pants: '#3b3a55', sleeve: 1, hair: '#17110f' }, t => ({ ...sit(-1.0, -.1, Math.PI, .42), lean: [-.12, 0], hl: [.26, .55, .25], hr: [-.2, lerp(.6, 1.1, (S(t * .8) * .5 + .5) ** 6), .2], look: [.12, -.1] }));
doll(8, { shirt: '#8a3b4a', pants: '#26303a', sleeve: 1, hair: '#2a1a12' }, t => ({ p: [.95, .82, -.8], yaw: 1.0, root: [.95, 0, -.8], lean: [.08 + .03 * S(t * 2.4), 0], hl: [.28, 1.15 + .12 * S(t * 2.4), .34], hr: [-.1, 1.42, .08], fl: [.12, .09, 0], fr: [-.12, .09, .05], look: [0, -.06 + .05 * S(t * 4)] }));
// library: up the ladder
doll(6, { shirt: '#efe3c8', pants: '#5a2f28', sleeve: 1, hair: '#17110f' }, t => { const s = S(t * .6) * .5 + .5; return { p: [1.28, 1.58, -.62], yaw: 3.05, root: [1.28, .76, -.62], lean: [.1, -.12], hl: [.35, lerp(1.1, 1.36, s), .52], hr: [-.16, 1.05, .28], fl: [.09, .08, .1], fr: [-.09, -.19, .05], look: [.35, -.15 - .15 * s], kno: .5 }; });
// dance: eight counts
const dance = (off, x, z) => t => { const b = (t * 1.9 + off + 8) % 8, i = Math.floor(b), f = smooth(0, .55, b - i), pose = [[[.55, 1.35, .1], [-.55, 1.35, .1], .12, 0, .25], [[.2, 1.75, .1], [-.5, 1.0, .3], -.14, .5, .3], [[.6, 1.0, .2], [-.15, 1.7, .05], .15, -.5, .3], [[.1, 1.1, .4], [-.1, 1.1, .4], 0, 0, .12], [[.62, 1.55, 0], [-.62, .95, 0], -.18, .3, .42], [[.62, .95, 0], [-.62, 1.55, 0], .18, -.3, .42], [[.15, 1.82, 0], [-.15, 1.82, 0], 0, .9, .1], [[.4, .9, -.1], [-.4, .9, -.1], 0, 0, .34]]; const a = pose[(i + 7) % 8], c = pose[i], m = (p, q) => p.map((v, k) => lerp(v, q[k], f)), sx = lerp(a[2], c[2], f), w = lerp(a[4], c[4], f), hop = S((b - i) * Math.PI) * .035; return { p: [x + sx, .83 - w * .22 + hop, z], yaw: lerp(a[3], c[3], f), root: [x + sx * .3, 0, z], lean: [.04, -sx * 1.1], twist: lerp(a[3], c[3], f) * .4, hipt: sx * .7, hl: m(a[0], c[0]), hr: m(a[1], c[1]), fl: [.12 + w * .7, .09 + (i % 2 ? hop : 0), 0], fr: [-.12 - w * .7, .09 + (i % 2 ? 0 : hop), 0], look: [0, -.1], kno: .5 }; };
doll(7, { shirt: '#f4efe4', pants: '#20242e', shoe: '#e2482d', hair: '#17110f' }, dance(0, -.15, .25), 1); doll(7, { shirt: '#c43c6a', pants: '#26304a', shoe: '#fff', hair: '#3a2418' }, dance(.06, -1.15, -.45), 1); doll(7, { shirt: '#2f6b62', pants: '#1c1a18', shoe: '#fff', hair: '#17110f' }, dance(-.07, .95, -.5), 1);
// attic choir
[[.75, .0, .25, '#b5402f', 0], [1.55, -.35, 0, '#31507a', 2], [2.35, -.28, -.3, '#d09a2c', 4]].forEach(([x, z, yaw, c, o]) => doll(9, { shirt: c, pants: '#26242a', sleeve: 1, hair: ['#17110f', '#4a2c1a', '#17110f'][o / 2] }, t => ({ p: [x + .02 * S(t * 2.2 + o), .82, z], yaw: yaw + .08 * S(t * 1.1 + o), root: [x, 0, z], lean: [-.04 + .05 * S(t * 2.2 + o), .05 * S(t * 2.2 + o)], hl: [.36 + .05 * S(t * 1.1 + o), 1.15 + .14 * S(t * 1.1 + o), .26], hr: [-.12, 1.0 + .05 * S(t * 2.2 + o), .22], fl: [.12, .09, 0], fr: [-.12, .09 + .03 * Math.max(0, S(t * 4.4 + o)), .03], look: [.1 * S(t * .9 + o), -.16 + .06 * S(t * 2.2 + o)] })));
// observatory
doll(10, { shirt: '#c9773a', pants: '#2a2f55', sleeve: 1, hair: '#17110f' }, t => ({ p: [.02, .83, .32], yaw: 2.2, root: [.02, .08, .32], lean: [.3, 0], hl: [.02, 1.22, .34], hr: [-.2, 1.1, .38], fl: [.14, .09, .05], fr: [-.14, .09, -.12], look: [0, -.15] }));
// greenhouse
doll(11, { shirt: '#efe6d0', pants: '#4a6a8a', sleeve: 1, hair: '#17110f', head: b => b.lathe(0, .12, 0, [[.26, 0], [.2, .015], [.115, .03], [.11, .12], [.06, .14], [0, .14]], { t: 3, c: '#e0c07a', r: .9 }) }, t => ({ p: [-.35, .82, .35], yaw: -1.2, root: [-.35, 0, .35], lean: [.14, 0], hl: [.18, 1.02, .34], hr: [-.14, 1.12 + .05 * S(t), .42], fl: [.14, .09, 0], fr: [-.14, .09, .08], look: [0, .28] }));
const can = (() => { const B = new Builder(3); B.room = 11; const m = { t: 4, c: '#c8503a', r: .4 }; B.lathe(0, -.12, 0, [[0, 0], [.09, 0], [.1, .02], [.095, .17], [.05, .19], [0, .19]], m); B.tube([[.08, -.08, 0], [.2, .0, 0], [.3, .1, 0]], .014, m); B.tube([[-.07, .05, 0], [-.04, .16, 0], [.06, .15, 0], [.08, .06, 0]], .01, m); return single(B, 11); })();

// ---------------- little screens ----------------
const live = document.createElement('canvas'); live.width = 160; live.height = 112; const lg = live.getContext('2d'), img = lg.createImageData(160, 112), lt = new THREE.CanvasTexture(live); lt.colorSpace = THREE.SRGBColorSpace; lt.magFilter = THREE.NearestFilter; U.uLive.value = lt;
const MAP = ['################', '#......#.......#', '#.##.#.#.###.#.#', '#.#..#.....#.#.#', '#.#.####.#.#...#', '#...#....#.###.#', '###.#.####...#.#', '#...#......#...#', '#.###.##.#.###.#', '#.....#..#.....#', '################'];
const walk = [[1.5, 1.5], [6.5, 1.5], [6.5, 3.5], [10.5, 3.5], [8.5, 3.5], [8.5, 5.5], [5.5, 5.5], [5.5, 7.5], [10.5, 7.5], [10.5, 9.5], [14.5, 9.5], [14.5, 7.5], [12.5, 7.5], [14.5, 7.5], [14.5, 1.5], [8.5, 1.5], [8.5, 3.5], [6.5, 3.5], [6.5, 1.5]]; let cum = [0]; walk.forEach((p, i) => i && cum.push(cum[i - 1] + Math.hypot(p[0] - walk[i - 1][0], p[1] - walk[i - 1][1])));
const where = d => { d = ((d % cum.at(-1)) + cum.at(-1)) % cum.at(-1); const i = cum.findIndex((c, k) => cum[k + 1] >= d), f = (d - cum[i]) / (cum[i + 1] - cum[i]); return [lerp(walk[i][0], walk[i + 1][0], f), lerp(walk[i][1], walk[i + 1][1], f)]; }; let ang = 0;
function raycast(t) {
  const p = where(t * 1.5), q = where(t * 1.5 + .7), ta = Math.atan2(q[1] - p[1], q[0] - p[0]); ang += Math.atan2(S(ta - ang), K(ta - ang)) * .14; const D = img.data, w = 160, H = 96, px = p[0], py = p[1];
  for (let x = 0; x < w; x++) { const a = ang + Math.atan((x / w - .5) * 1.25), dx = K(a), dy = S(a); let mx = px | 0, my = py | 0; const ex = Math.abs(1 / dx), ey = Math.abs(1 / dy), sx = dx < 0 ? -1 : 1, sy = dy < 0 ? -1 : 1; let X = dx < 0 ? (px - mx) * ex : (mx + 1 - px) * ex, Y = dy < 0 ? (py - my) * ey : (my + 1 - py) * ey, side = 0; for (let k = 0; k < 40; k++) { if (X < Y) { X += ex; mx += sx; side = 0; } else { Y += ey; my += sy; side = 1; } if (MAP[my]?.[mx] === '#') break; } const d = Math.max(.1, side ? Y - ey : X - ex), fd = d * K(a - ang), hh = H / fd * .72, u = ((side ? px + dx * d : py + dy * d) % 1 + 1) % 1;
    for (let y = 0; y < H; y++) { const o = (y * w + x) * 4, k = (y - H / 2) / hh + .5; let r, g, b; if (k >= 0 && k < 1) { const tx = u * 16 | 0, ty = k * 16 | 0, edge = tx === 0 || ty === 0 || tx === 8 && ty < 8 || ty === 8, chip = (tx ^ ty * 3 ^ (mx * 7 + my * 5)) % 5, s = (side ? .72 : 1) / (1 + fd * fd * .05); r = (edge ? 30 : 120 + chip * 22) * s; g = (edge ? 60 : 58 + chip * 16) * s; b = (edge ? 70 : 150 - chip * 12) * s; if (tx > 5 && tx < 10 && ty > 5 && ty < 8 && (mx + my) % 3 === 0) { r = 255; g = 190; b = 70; } } else { const rd = H * .36 / Math.abs(y - H / 2), fx = px + dx * rd / K(a - ang), fy = py + dy * rd / K(a - ang), c = ((fx * 2 | 0) + (fy * 2 | 0)) & 1, s = 1 / (1 + rd * rd * .08); if (y > H / 2) { r = (c ? 36 : 60) * s; g = (c ? 90 : 120) * s; b = (c ? 80 : 98) * s; } else { r = 26 * s; g = 22 * s; b = (c ? 50 : 66) * s; } } D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255; } }
  lg.putImageData(img, 0, 0); lg.fillStyle = '#ffcf5c'; const bob = S(t * 7) * 2; lg.fillRect(72, 78 + bob, 16, 18); lg.fillStyle = '#8c5a1c'; lg.fillRect(75, 72 + bob, 10, 8); lg.fillStyle = '#241c30'; lg.fillRect(0, 96, 160, 16); lg.fillStyle = '#9dffc4'; lg.font = '700 9px monospace'; lg.fillText('RUNNING INSIDE QWEN', 6, 107); lg.fillStyle = '#ffb070'; lg.fillRect(128, 101, 26 * (.5 + .5 * S(t)), 6); lt.needsUpdate = true;
}
const film = document.createElement('canvas'); film.width = 432; film.height = 252; const fg = film.getContext('2d'), ft = new THREE.CanvasTexture(film); ft.colorSpace = THREE.SRGBColorSpace; U.uFilm.value = ft; const hi = ['Good evening.', 'Bonsoir.', 'こんばんは。', 'Buenas noches.', '晚上好。', 'Guten Abend.', 'Boa noite.', '안녕하세요.', 'Buonasera.', 'Dobry wieczór.', 'Iyi akşamlar.', 'Habari ya jioni.'];
function cinema(t) { const g = fg, W = 432, H = 252, j = S(t * 31) * .7; g.setTransform(1, 0, 0, 1, 0, j); const sk = g.createLinearGradient(0, 0, 0, H); sk.addColorStop(0, '#5b6680'); sk.addColorStop(.75, '#e8e2d2'); g.fillStyle = sk; g.fillRect(0, -2, W, H + 4); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(310, 92, 40, 0, 7); g.fill(); for (let l = 0; l < 4; l++) { g.fillStyle = ['#a7a9ac', '#7c8088', '#4d525c', '#1f232b'][l]; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 8) g.lineTo(x, 138 + l * 24 + S((x + t * (8 + l * 22)) * .013 * (1 + l * .35) + l) * 13 + S((x + t * (8 + l * 22)) * .05) * 3 * l); g.lineTo(W, H); g.fill(); } const dx = (t * 60) % (W + 160) - 80; g.fillStyle = '#14161c'; g.save(); g.translate(dx, 96 - S(dx / W * Math.PI) * 48); g.rotate(-.12); g.beginPath(); g.ellipse(0, 0, 30, 6.5, 0, 0, 7); g.fill(); g.restore(); const rx = W * .42, ph = t * 9; g.strokeStyle = '#0d0f14'; g.lineWidth = 8; g.lineCap = 'round'; const y0 = 196; g.beginPath(); g.moveTo(rx, y0 - 40); g.lineTo(rx + 5, y0 - 68); g.moveTo(rx, y0 - 40); g.lineTo(rx + S(ph) * 15 + 4, y0 - 20); g.lineTo(rx + S(ph) * 22 - 4, y0 + 2 - Math.max(0, K(ph)) * 10); g.moveTo(rx, y0 - 40); g.lineTo(rx - S(ph) * 15 + 4, y0 - 20); g.lineTo(rx - S(ph) * 22 - 4, y0 + 2 - Math.max(0, -K(ph)) * 10); g.moveTo(rx + 5, y0 - 66); g.lineTo(rx + 22, y0 - 78 - S(ph) * 5); g.stroke(); g.beginPath(); g.arc(rx + 8, y0 - 80, 9, 0, 7); g.fillStyle = '#0d0f14'; g.fill(); g.fillStyle = 'rgba(10,11,16,.65)'; g.fillRect(0, 214, W, 38); g.fillStyle = '#fff6df'; g.font = '700 22px "Alegreya Sans",sans-serif'; g.textAlign = 'center'; g.fillText(hi[(t / 1.7 | 0) % hi.length], W / 2, 240); for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * .35})`; g.fillRect(Math.random() * W, Math.random() * H, 1.5, 1 + Math.random() * 12); } ft.needsUpdate = true; }

// ---------------- light ----------------
const col = (c, k) => new THREE.Color(c).multiplyScalar(k);
ROOMS.forEach((r, i) => { const [x0, x1, y0, y1] = r.b, cx = (x0 + x1) / 2, L = r.lamp, s = r.sec; U.uLp.value[i].set(cx + L[0], y0 + L[1], L[2]); U.uLc.value[i].copy(col(L[3], L[4] * 2.1)); U.uSp.value[i].set(cx + s[0], y0 + s[1], s[2]); U.uSc.value[i].copy(col(s[3], s[4])); U.uB0.value[i].set(x0, y0, -1.7); U.uB1.value[i].set(x1, y1, 1.7); U.uAm.value[i].copy(col(r.am, r.ak * 1.5)); });
U.uMd.value.set(.42, -.5, -.76).normalize();
const sh = new THREE.WebGLRenderTarget(4096, 4096, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true }); U.uSh.value = sh.texture;
const faceCam = new THREE.PerspectiveCamera(90, 1, .04, 14), shScene = new THREE.Scene(); shScene.matrixAutoUpdate = false; const byRoom = ROOMS.map((_, i) => casters.filter(c => c.room === i));
R.autoClear = false;
function bake(i) { // five faces of one lamp
  const list = byRoom[i], keep = list.map(c => [c.m.parent, c.m.material]); uFrom.value.copy(U.uLp.value[i]); faceCam.position.copy(uFrom.value); R.setRenderTarget(sh); R.setClearColor(0xffffff, 1);
  list.forEach(c => { c.m.updateWorldMatrix(true, false); c.m.material = c.dist; }); const vis = scene.children.map(c => c.visible), bg = scene.background; scene.background = null; scene.children.forEach(c => c.visible = false); list.forEach(c => { let q = c.m; while (q !== scene) { q.visible = true; q = q.parent; } });
  FACES.forEach(([d, u], f) => { const k = i * 5 + f, x = k % 8 * 512, y = (k / 8 | 0) * 512; faceCam.up.set(...u); faceCam.lookAt(uFrom.value.x + d[0], uFrom.value.y + d[1], uFrom.value.z + d[2]); sh.viewport.set(x, y, 512, 512); sh.scissor.set(x, y, 512, 512); sh.scissorTest = true; R.setRenderTarget(sh); R.setClearColor(new THREE.Color(99, 99, 99), 1); R.clear(); R.render(scene, faceCam); });
  scene.children.forEach((c, j) => c.visible = vis[j]); scene.background = bg; list.forEach((c, j) => c.m.material = keep[j][1]); R.setRenderTarget(null);
}
const mo = new THREE.WebGLRenderTarget(2048, 2048, { type: THREE.UnsignedByteType }); mo.depthTexture = new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType); U.uMo.value = mo.depthTexture;
function moon() { const c = new THREE.OrthographicCamera(-13, 13, 12, -12, 1, 70); c.position.set(2, 2.5, 0).addScaledVector(U.uMd.value, -34); c.lookAt(2, 2.5, 0); c.updateMatrixWorld(); U.uMoM.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); const hid = [front, ...dolls.map(d => d.m), disc, can]; hid.forEach(m => m.visible = false); const keep = new Map(); scene.traverse(m => { if (m.isMesh) { keep.set(m, m.material); if (m.material !== solid) { m.visible = false; hid.push(m); } else m.material = distMat; } }); R.setRenderTarget(mo); R.clear(); R.render(scene, c); keep.forEach((v, m) => m.material = v); hid.forEach(m => m.visible = true); R.setRenderTarget(null); }

// ---------------- camera ----------------
const lv = U.uLv.value, off = U.uOff.value, user = new Array(12).fill(null); let W, H, port, Q = 1, slow = 0, seen = 0;
function size() { W = innerWidth; H = innerHeight; port = W < 761 && H > W; const q = dpr(1.5) * Q; R.setPixelRatio(1); R.setSize(Math.round(W * q), Math.round(H * q), false); post.size(Math.round(W * q), Math.round(H * q)); cam.aspect = W / H; scroll.k = 6; } addEventListener('resize', size); size();
main.style.height = `${N * 100 * .88}vh`; document.querySelectorAll('section').forEach(s => s.style.height = `${100 * .88 * N / N}vh`);
const V3 = (...a) => new THREE.Vector3(...a);
function shot(s, i, k) { // k: -.5..+.5 drift through the stop
  const asp = W / H; let t, vh, yaw, pitch, fov = 27;
  if (s.id === 'hero') { vh = port ? 14.6 / asp * 1.0 : Math.max(15.6, 24.5 / asp); t = V3(port ? .6 : 2 - vh * asp * .135, port ? 3.2 + vh * .115 : 3.05, 0); yaw = port ? -.1 : -.2; pitch = .05; }
  else if (s.id === 'end') { vh = port ? 14.8 / asp : Math.max(14.6, 24.8 / asp); t = V3(port ? .3 : 1.9 - vh * asp * .135, port ? 3 - vh * .13 : 3.2, 1); yaw = .16; pitch = .035; }
  else { const [x0, x1, y0, y1] = ROOMS[s.room].b, w = x1 - x0, roof = s.room === 9 || s.room === 10, hh = (s.room === 9 || s.room === 10 ? 3.2 : s.room === 11 ? 4.1 : y1 - y0); let vw = port ? Math.min(w * .98, 4.4) : Math.max(w / .655, hh * 1.12 * asp); vh = vw / asp; const cx = (x0 + x1) / 2, sg = s.side === 'l' ? -1 : 1; let fx = cx, fy = y0 + hh * .5 + (roof ? .1 : 0); if (port) { fx = cx + ({ 0: -.5, 1: -.0, 4: -.1, 6: .1, 7: -.1, 9: 1.0, 10: .1 }[s.room] || 0); fy = y0 + hh * .5 - vh * .245; } else fx = cx + sg * (vw * .5 - w * .5 - vw * .005) * 1; t = V3(fx, fy, 1.2); yaw = -sg * .13; pitch = .07; fov = 33; }
  const d = vh / 2 / Math.tan(fov * Math.PI / 360) * (1 - k * (s.id ? .05 : .1)); return { t, yaw: yaw + k * .12, pitch, d, fov };
}
let shutS = 0; const P = V3(), T = V3();
function frameCam(t, dt) {
  const x = scroll.p * (N - 1), i = Math.min(N - 2, Math.floor(x)), f = x - i, e = smooth(.24, .76, f), a = shot(stops[i], i, f < .5 ? f : .5), b = shot(stops[i + 1], i + 1, f > .5 ? f - 1 : -.5), hop = Math.sin(Math.PI * e), gap = a.t.distanceTo(b.t);
  T.lerpVectors(a.t, b.t, e); const d = lerp(a.d, b.d, e) + hop * gap * .62, yaw = lerp(a.yaw, b.yaw, e) + pointer.sx * .05 + (reduced ? 0 : S(t * .23) * .006), pit = lerp(a.pitch, b.pitch, e) - pointer.sy * .025 + hop * .04; cam.fov = lerp(a.fov, b.fov, e);
  P.set(S(yaw) * K(pit), S(pit), K(yaw) * K(pit)).multiplyScalar(d).add(T); cam.position.copy(P); cam.lookAt(T); cam.near = Math.max(.4, d - 9); cam.far = d + 34; cam.updateProjectionMatrix();
  const cur = Math.round(x), room = stops[cur].room; post.focus.value.set(d + (stops[cur].id ? .3 : 1.7) * (1 - hop), lerp(.95, .55, hop), stops[cur].id ? 2.0 : 1.9); post.aoR.value = .55; return { x, cur, room };
}
// ---------------- lights on, lights off ----------------
const t0 = {}; let clock = 0, baked = 0, active = -1;
function flip(r) { const on = (user[r] ?? wanted[r]) > .5; user[r] = on ? 0 : 1; off[r] = on ? 1 : 0; t0[r] = clock; stops.forEach(s => s.room === r && s.btn.setAttribute('aria-pressed', String(!on))); }
const wanted = new Float32Array(12), ray = new THREE.Raycaster(), pl = new THREE.Plane(V3(0, 0, 1), -1.7), hit = V3(); let down = null;
const pick = e => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); if (!ray.ray.intersectPlane(pl, hit)) return -1; return ROOMS.findIndex(r => hit.x > r.b[0] && hit.x < r.b[1] && hit.y > r.b[2] && hit.y < r.b[3]); };
addEventListener('click', e => { if (e.target.closest('a,button')) return; const r = pick(e); if (r >= 0) flip(r); }); addEventListener('pointermove', e => { if (e.pointerType === 'mouse') document.body.style.cursor = !e.target.closest('a,button') && pick(e) >= 0 ? 'pointer' : ''; });
const order = [4, 9, 3, 6, 11, 1, 5, 7, 0, 8, 2, 10];
function lights(st, dt) {
  const ends = stops[st.cur].id; for (let r = 0; r < 12; r++) {
    let w = ends ? 1 : r === st.room ? 1 : .0; if (st.cur === 0 && !reduced && clock < 4) w = clock > .15 + order.indexOf(r) * .2 ? 1 : 0; if (st.cur === N - 1 && false) w = 1;
    if (wanted[r] !== w) { wanted[r] = w; if (!ends || clock < 4) { if (user[r] !== null && r !== st.room) { } t0[r] = clock; } if (!ends) { user[r] = null; off[r] = 0; const s = stops.find(q => q.room === r); s.btn.setAttribute('aria-pressed', 'true'); } }
    const g = user[r] ?? w, q = clock - (t0[r] ?? -9); let k = g; if (g > .5 && q < .55 && !reduced) k = q < .07 ? .55 : q < .16 ? .08 : q < .22 ? .75 : q < .3 ? .25 : 1; lv[r] = damp(lv[r], k, g > .5 ? 26 : 9, dt); }
  const f = 1 + .16 * S(clock * 11) * S(clock * 7.3) + .1 * S(clock * 23); U.uSc.value[1].copy(col(ROOMS[1].sec[3], ROOMS[1].sec[4] * f)); U.uSc.value[6].copy(col(ROOMS[6].sec[3], ROOMS[6].sec[4] * f)); U.uSc.value[8].copy(col(ROOMS[8].sec[3], ROOMS[8].sec[4] * (1 + .12 * S(clock * 37) * S(clock * 13))));
}
// ---------------- go ----------------
const pose = t => { for (const d of dolls) if (active < 0 || d.room === active || clock < .2) solve(d.pose(t), d.P); };
scope.position.set(3.38 + .55, L3y() + 1.42, -.1); function L3y() { return 5.7; } scope.rotation.order = 'YXZ'; const s8 = ROOMS[8], c8 = (s8.b[0] + s8.b[1]) / 2; reelA.position.set(c8 + 1.17, s8.b[2] + 1.56, .39); reelB.position.set(c8 + 1.17, s8.b[2] + 1.56, .75);
{ const B = new Builder(2); B.room = 10; B.lathe(0, 0, 0, [[0, 0], [.3, 0], [.28, .04], [.08, .1], [.06, .9], [.09, .95], [.09, 1.05], [0, 1.05]], { t: 4, c: '#26304a', r: .35 }); B.box(0, 1.0, 0, .3, .05, .08, { t: 4, c: '#e0b24a', r: .2 }); for (const s of [-1, 1]) B.box(s * .16, 1.0, 0, .03, .45, .1, { t: 4, c: '#e0b24a', r: .2 }); single(B, 10).position.set(3.93, 5.78, -.1); }
raycast(0); cinema(0); pose(0); moon(); for (let i = 0; i < 12; i++) bake(i);
let rot = 0, tick = 0, isReady = false;
loop((t, dt) => {
  clock += dt; tick++; if (clock > 2 && ++seen) { slow = slow * .97 + dt * .03; if (seen > 90 && slow > .0215 && Q > .8) { Q -= .1; seen = 0; size(); } } U.uT.value = reduced ? 3 : clock; const T0 = reduced ? 2.2 : clock, st = frameCam(clock, dt); active = stops[st.cur].id ? -1 : st.room; lights(st, dt); pose(T0);
  scope.rotation.set(.82 + .05 * S(T0 * .3), 2.35 + .12 * S(T0 * .21), 0); reelA.rotation.x = T0 * 2.2; reelB.rotation.x = T0 * 1.7; { const r = ROOMS[11].b, d = dolls.at(-1).P[PARTS.indexOf('haR')]; can.position.setFromMatrixPosition(d).add(V3((r[0] + r[1]) / 2, r[2], 0)); can.rotation.set(0, 2.75, -.25 - .1 * S(T0)); can.position.y -= .12; }
  if (active < 0 || active === 0) tick % 3 === 0 && raycast(T0); if (active < 0 || active === 8) tick % 3 === 1 && cinema(T0);
  const z = smooth(N - 1.75, N - 1.12, st.x); front.visible = z > .001; front.position.set(0, (1 - z) ** 1.6 * 17, 1.86 + (1 - z) * 1.6); front.rotation.x = -(1 - z) * .16; U.uShut.value = smooth(.8, 1, z);
  if (active >= 0) bake(active); else bake(rot = (rot + 1) % 12);
  const ends = stops[st.cur].id, sd = stops[st.cur].side; let k = 0; stops.forEach((s, i) => { const o = clamp(1 - Math.abs(st.x - i) * 2.9 + .28), on = o > .01; s.in.classList.toggle('on', on); s.in.style.opacity = o * (s.room >= 0 ? (user[s.room] === 0 ? .86 : clamp(.35 + lv[s.room])) : 1); if (i === st.cur && !s.id) k = o; }); const rt = document.documentElement.style; rt.setProperty('--k', k); if (!port) rt.setProperty('--dir', sd === 'r' ? '270deg' : '90deg'); else rt.setProperty('--dir', '0deg');
  post.fin.uniforms.expo.value = lerp(1.0, 1.12, k); R.setClearColor(0x05070c, 1); R.setRenderTarget(post.main); R.clear(); post.render(scene, cam, clock);
  if (!isReady && clock > .0) { isReady = true; ready(); }
});
