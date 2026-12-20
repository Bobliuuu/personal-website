// Each storey is authored as seen from (1,1,1). On that line of sight, a point and the same point + t(1,1,1) coincide: every join below depends on it.
import * as THREE from 'three';
import { Kit, M } from './build.js';
import { content as C } from '/shared/kit.js';
const tile = col => ({ top: { col, mat: M.tile } }), F = "Forum", A = "'Alegreya Sans'";
const letter = (txt, size, o = {}) => (x, w, h) => { x.fillStyle = '#000'; x.textBaseline = 'middle'; x.textAlign = o.align || 'left'; x.font = `${size}px ${o.f || F}`; const L = [].concat(txt), lh = size * (o.lh || .92); L.forEach((t, i) => x.fillText(t, x.textAlign === 'center' ? w / 2 : x.textAlign === 'right' ? w : 0, h / 2 + (i - (L.length - 1) / 2) * lh, w)); };
const seg = (a, b, k = 'roll') => ({ a, b, k });

/* 1. The stair: 24 steps down, and you are back at the first. n=4, a=b=8, rise 1/6, so the loop closes at t=4. */
export function stair(dusk) {
  const k = new Kit(3), P1 = '#ee8a78', P2 = '#f6b79c', W = '#fbe6d2', BL = '#1f5fa8', G = '#e0a83c', r = 1 / 6, cell = i => i <= 8 ? [i, 0] : i <= 16 ? [8, i - 8] : i <= 20 ? [24 - i, 8] : [4, 28 - i];
  const gl = dusk, base = -17;
  for (let i = 0; i < 24; i++) { const [x, z] = cell(i), y = i * r, bot = i < 8 ? -2 : i > 20 ? 2 : base; k.box(x, bot, z, 1, y - bot - .07, 1, i < 8 || i > 20 ? P2 : P1); const dx = i < 8 || (i >= 16 && i < 20); k.box(x, y - .05, z, 1, .05, 1, W, { top: { col: i % 2 ? W : '#f3cfb3', mat: M.tile } }); if (i >= 15) k.box(x, y - r, z, 1.004, r - .05, 1.004, BL, { mat: M.tile }); if (dx) k.box(x - .02, y - .16, z + 1, 1.04, .10, .03, BL, { mat: M.tile }); else k.box(x + 1, y - .16, z - .02, .03, .10, 1.04, BL, { mat: M.tile }); }
  // court, trimmed so it never shows past the near flight
  for (let x = 1; x < 8; x++) for (let z = 1; z < 8; z++) if (z - x <= 3) k.box(x, -2.5, z, 1, .5, 1, P1, { top: { col: (x + z) % 2 ? '#2f8f94' : '#f4dcc4', mat: M.tile } });
  k.box(4.5, -2, 2.5, 1.6, .28, 1.6, W); k.box(4.62, -1.8, 2.62, 1.36, .1, 1.36, '#6a4634', { mat: M.leaf }); k.tree(5.3, -1.72, 3.3, 1.25, '#3f8a5a', '#f2b23a');
  k.pot(2.2, -2, 1.6, 1.1, BL); k.pot(6.9, -2, 1.6, .9, G);
  for (let i = 0; i < 3; i++) k.win('z', 2.2 + i * 2, -1.5, 1.0, .62, 1.1, { arch: true, glow: gl, frame: W }); k.win('x', 5, 2.1, 6.9, .62, 1.0, { arch: true, glow: gl, frame: W });
  // the tower under it
  k.box(4.02, base, .02, 4.96, 12.5, 8.96, P1);
  for (const y of [-1.9, -8.2]) { k.box(4, y, 9, 5, .26, .16, W); k.box(9, y, 0, .16, .26, 9.16, W); k.box(4, y - .14, 9, 5, .14, .08, BL, { mat: M.tile }); k.box(9, y - .14, 0, .08, .14, 9.08, BL, { mat: M.tile }); }
  k.text('x', 9, -7.75, 8.65, 8.4, 5.5, letter(['JERRY', 'ZHU'], 3.02, { lh: .88 }), { fill: '#ffeeda' });
  k.win('z', 5.9, -6.9, 9, 1.2, 2.5, { door: BL, arch: true, frame: W }); k.box(5.2, -7.4, 9, 2.6, .5, 1.1, P2, tile('#f4dcc4')); k.box(5.6, -7.75, 10.1, 1.8, .35, .5, P2, tile('#f4dcc4')); k.box(5.6, -8.0, 10.6, 1.8, .25, .5, P2, tile('#f4dcc4')); k.lantern(5.2, -5.3, 9.2); k.lantern(7.75, -5.3, 9.2);
  k.awning(5.4, -3.6, 9, 'z', 2.2, 1.0, '#fbe6d2', G); k.win('z', 5.0, -2.9 + .9, 9, .01, .01, { frame: P1 });
  k.win('z', 4.7, -11.6, 9, .9, 1.7, { shut: BL, glow: gl, frame: W }); k.win('z', 7.2, -11.6, 9, .9, 1.7, { shut: BL, glow: gl, frame: W }); for (let i = 0; i < 3; i++) k.win('x', 9, -12, 8 - i * 2.8, 1.2, 2.3, { arch: true, glow: gl, frame: W });
  k.vine(9, -1.7, 2.4, 'x', 2.2, 1.6, '#3f8a5a'); k.vine(4, -8.2, 9, 'z', 1.2, 1.6, '#3f8a5a');
  // two pennants on the outer flight
  for (const z of [1.5, 4.5, 7.5]) { const y = (8 + Math.floor(z)) * r; k.cyl(9.1, y - .6, z, .035, .035, 2.2, G, M.brass, 8); k.ball(9.1, y + 1.66, z, .07, G, M.brass); }
  const path = []; for (let i = 24; i > 0; i--) { const p = j => { const [x, z] = cell(j === 24 ? 0 : j); return [x + .5, (j === 24 ? 0 : j) * r, z + .5]; }; path.push(seg(p(i), p(i - 1), 'hop')); }
  // the seam: step 24 is step 0, four units further along your line of sight
  path[0].a = [4.5, 4, 4.5]; path[0].b = cell(23).length ? [4.5, 23 * r, 5.5] : 0;
  return { k, lamps: dusk ? [[4.9, -4.6, 10.2, 9], [8, -4.8, 10.2, 9], [5.3, -.6, 3.4, 9], [2.2, -.8, 2, 7]] : [], path, pivot: [4.5, -2.2, 4.5], pace: 1.9, balls: 3, r: .27 };
}

/* 2. The bridge: the right half stands six units nearer and six higher. */
export function bridge() {
  const k = new Kit(5), V1 = '#f3ecfb', V2 = '#8a63c4', V3 = '#b79be0', T = '#f0617a', N = '#4b2f86', t = 6, b = -16;
  const half = (x0, x1) => { const w = x1 - x0; k.box(x0, -.5, 0, w, .5, 2, V1, { top: { col: '#f7f1dc', mat: M.tile } }); k.box(x0, -.16, 2, w, .16, .1, T, { mat: M.tile }); const n = w / 4; k.arch('z', x0, b, 0, w, 15.5, 2, V1, Array.from({ length: n }, (_, i) => [i * 4 + .55, 2.9, 13.6, { trim: V3 }])); for (let i = 0; i <= w; i += .5) if (i < w) k.box(x0 + i + .14, 0, 1.86, .22, .42, .1, V1); k.box(x0, .42, 1.82, w, .1, .18, V1); for (let i = 0; i < n; i++) k.box(x0 + i * 4 + 3.75 - .2, -7.5, 2, .9 * (i < n - 1 ? 1 : .5), .2, .14, V3); };
  const tower = (x, sx, name, when, col, right) => {
    k.box(x, b, -1, 5, 21.5, 4.6, col); k.box(x - .15, 5.5, -1.15, 5.3, .3, 4.9, V1); k.box(x - .0, 3.9, 3.6, 5, .12, .08, T, { mat: M.tile }); k.box(x + 5, 3.9, -1, .08, .12, 4.68, T, { mat: M.tile });
    for (let i = 0; i < 5; i++) { k.box(x + .1 + i * 1.05, 5.8, 3.35, .5, .55, .35, V1); k.box(x + 4.7, 5.8, -1 + i * 1.0, .35, .55, .5, V1); }
    k.text('z', x + .3, 1.9, 3.6, 4.4, 1.5, letter(name, 1.18, { align: 'center' }), { fill: '#fff6ea' }); k.text('z', x + .3, 1.15, 3.6, 4.4, .6, letter(when, .42, { align: 'center', f: A }), { fill: '#fff6ea' });
    for (let i = 0; i < 2; i++) { k.win('z', x + .8 + i * 2.2, -2.6, 3.6, 1.0, 2.0, { arch: true, frame: V1, shut: N, glass: '#33204f' }); k.win('z', x + .8 + i * 2.2, -7, 3.6, 1.0, 2.0, { arch: true, frame: V1, glass: '#33204f' }); } k.box(x + .4, -2.95, 3.6, 4.2, .12, .7, V1); k.rail(x + .45, -2.83, 4.22, 4.1, 'x', N, .4);
    k.win('x', x + 5, -2.6, 2.6, 1.0, 2, { arch: true, frame: V1, glass: '#33204f' }); k.win('x', x + 5, -7, 2.6, 1, 2, { arch: true, frame: V1, glass: '#33204f' }); };
  half(-8, 0); tower(-13, 0, 'StackAdapt', C.experience[0].date.join(' – '), V3);
  k.dome(-10.5, 6.3, 1.3, 1.85, '#f0617a'); k.arch('x', -8.06, 0, .25, 1.5, 2.5, .1, V1, [[.15, 1.2, 2.2]]); k.box(-8.02, 0, .4, .04, 1.9, 1.2, '#33204f', { mat: M.dark }); k.geo(new THREE.CircleGeometry(.6, 20, 0, Math.PI).rotateY(Math.PI / 2), '#33204f', M.dark, new THREE.Matrix4().makeTranslation(-7.975, 1.6, 1));
  k.at(t, t, t, () => { half(0, 8); tower(8, 0, 'Super.com', C.experience[4].date.join(' – '), V2); for (let i = 0; i < 4; i++) k.box(8.6 + i * .5, 6.0 + i * .7, -.5 + i * .5, 3.8 - i, .7, 3.6 - i, i % 2 ? T : V1); k.cyl(10.5, 8.7, 1.3, .05, .03, 1.6, '#e0b04a', M.brass, 8); k.ball(10.5, 10.3, 1.3, .12, '#e0b04a', M.brass); k.cypress(1.0, 0, .45, 1.9); k.cypress(5.0, 0, .45, 2.3); k.pot(3, 0, .4, 1.1, T); k.lantern(7.3, 0, .35, N); });
  k.cypress(-5, 0, .45, 2.2); k.pot(-2.4, 0, .45, 1.1, T); k.pot(-7.2, 0, .4, .9, N); k.vine(-3, -.2, 2.05, 'z', 2.4, 1.5);
  return { k, path: [seg([-9, 0, 1.15], [0, 0, 1.15]), seg([t, t, t + 1.15], [t + 8.6, t, t + 1.15])], pivot: [.4, -1, 1], pace: 2.6, balls: 2, r: .34, clip: 1 };
}

/* 3. The canal: level water that arrives at the top of its own waterfall. Closes at t=8. */
export function canal() {
  const k = new Kit(9), G1 = '#bfe6d2', G2 = '#57a88c', G3 = '#e9f6ea', RO = '#d94f5c', OC = '#f1b24a', L = 8, b = -15;
  const ch = (x, z, dir) => { if (dir === 'x') { k.box(x, -.5, z, 1, .32, 1, G1); k.box(x, -.5, z, 1, .62, .14, G3); k.box(x, -.5, z + .86, 1, .62, .14, G3); } else { k.box(x, -.5, z, 1, .32, 1, G1); k.box(x, -.5, z, .14, .62, 1, G3); k.box(x + .86, -.5, z, .14, .62, 1, G3); } };
  for (let i = 0; i < L; i++) ch(i, 0, 'x'); for (let i = 1; i < L; i++) ch(L, i, 'z'); k.box(L, -.5, 0, 1, .32, 1, G1); k.box(L, -.5, 0, 1, .62, .14, G3); k.box(L + .86, -.5, 0, .14, .62, 1, G3);
  k.arch('x', L, b, 0, 8, 14.5, 1, G1, [[.5, 2.0, 12.9, { trim: RO }], [3.0, 2.0, 12.9, { trim: RO }], [5.5, 2.0, 12.9, { trim: RO }]]); k.box(L + 1, -.72, 0, .1, .16, 9, RO, { mat: M.tile }); k.arch('z', 0, b, 0, 8, 14.5, .9, G2, [[.7, 1.6, 12.6], [3.2, 1.6, 12.6], [5.7, 1.6, 12.6]].map(a => [a[0], a[1], a[2], { trim: G3 }])); k.box(0, b, -.6, 9, 14.4, .5, '#3d8873');
  // the fall tower: its cap is the far end of the canal, as far as you can tell
  k.box(L + .0, b, L, 1, b * -1 + L - .5, 1, G2); for (let y = -2; y < 7; y += 1.5) k.box(L - .04, y, L + .0, 1.08, .12, 1.04, G3); k.box(L, L - .5, L, 1, .32, 1, G1); k.box(L, L - .5, L, 1, .62, .14, G3); k.box(L, L - .5, L, .14, .62, 1, G3); k.box(L + .86, L - .5, L, .14, .62, 1, G3); k.box(L, L - .5, L + .86, .28, .62, .14, G3); k.box(L + .72, L - .5, L + .86, .28, .62, .14, G3);
  // basin and mill
  k.box(L - 1.6, -1.6, L + 1, 4.2, 1.1, 2.6, G1); k.box(L - 1.6, -.5, L + 1, 4.2, .5, .16, G3); k.box(L - 1.6, -.5, L + 3.44, 4.2, .5, .16, G3); k.box(L + 2.44, -.5, L + 1, .16, .5, 2.6, G3); k.box(L - 1.6, b, L + 1.1, 4, -b - 1.6, 2.3, G2); k.box(L + 1, -.5, L + .0, .6, .4, 1.0, G3);
  k.box(1.4, b, L + 1, 5, 15.6 - .2, 5, '#f2d7bd'); k.box(1.2, .4, L + .8, 5.4, .22, 5.4, RO); for (let i = 0; i < 7; i++) k.box(1.2 + i * .36, .62 + i * .3, L + .8, 5.4 - i * .72, .3, 5.4, i % 2 ? '#c8404d' : RO, { mat: M.tile });
  k.box(2.0, 1.2, L + 4.2, .7, 2.4, .7, '#f2d7bd'); k.box(1.9, 3.6, L + 4.1, .9, .16, .9, G3);
  k.text('z', 1.7, -2.4, L + 6, 4.4, 1.6, letter('Aview', 1.75, { align: 'center' }), { fill: '#c23a49' }); k.win('z', 2.0, -5.6, L + 6, 1.0, 1.9, { arch: true, shut: G2, frame: G3 }); k.win('z', 4.6, -5.6, L + 6, 1.0, 1.9, { arch: true, shut: G2, frame: G3 }); k.win('z', 3.2, -9.6, L + 6, 1.4, 2.6, { arch: true, door: G2, frame: G3 }); k.win('x', 6.4, -5.8, L + 5, 1.0, 1.9, { arch: true, frame: G3 }); k.box(1.4, -10, L + 6, 5, .4, 1.6, G1, tile(G3)); k.pot(2.1, -9.6, L + 6.7, 1.4, RO); k.pot(5.6, -9.6, L + 6.7, 1.2, OC); k.box(1.4, b, L + 6, 5, 5, 1.6, G2);
  k.vine(L + 1, -.6, 7.6, 'x', 1.6, 1.4); k.vine(5.2, .4, L + 6, 'z', 1.1, 2.0); k.cypress(.8, 0, 1.6, .1);
  // terrace glimpsed inside the triangle
  for (let x = 1; x < 8; x++) for (let z = 1; z < 8; z++) if (x - z > -1) k.box(x, -6, z, 1, .5, 1, G2, { top: { col: (x + z) % 2 ? G3 : '#9fd3bd', mat: M.tile } }); k.tree(5.6, -5.5, 3.2, 1.7, '#e88aa0', '#fbe3a1'); k.cypress(7, -5.5, 2, 3.4); k.cypress(3, -5.5, 1.8, 2.8);
  return { k, path: [], pivot: [6.2, -2.4, 6.2], water: { L }, balls: 0, r: .3 };
}

/* 4. The night lift: along, along, up one floor, and out onto the floor you left. Closes at t=7. */
export function lift() {
  const k = new Kit(13), B1 = '#5563c4', B2 = '#39408f', B3 = '#9aa0ea', PK = '#e46a9b', AM = '#ffc56b', L = 7, b = -16;
  const way = (x, z, dir) => { k.box(x, -.45, z, 1, .45, 1, B1, { top: { col: (x + z) % 2 ? '#c9cbf7' : '#8f95e2', mat: M.tile } }); dir === 'x' ? k.box(x, -.16, z + 1, 1, .12, .05, PK, { mat: M.tile }) : k.box(x + 1, -.16, z, .05, .12, 1, PK, { mat: M.tile }); };
  for (let i = 0; i < L; i++) way(0, i, 'z'); for (let i = 0; i < L; i++) way(i, L, 'x');
  k.arch('x', 0, b, 0, 7, 15.55, 1, B2, [[.9, 1.5, 13.5, { trim: B3 }], [3.2, 1.5, 13.5, { trim: B3 }]]); k.box(-.6, b, 0, .55, 15.4, 8, '#2c3277');
  k.arch('z', 0, b, L, 7, 15.55, 1, B1, [[.6, 1.5, 13.6, { trim: PK }], [2.75, 1.5, 13.6, { trim: PK }], [4.9, 1.5, 13.6, { trim: PK }]]);
  for (let i = 0; i < 3; i++) k.lantern(1.35 + i * 2.15, -3.2, L + 1.12); for (let i = 1; i < 8; i += 2) { k.cyl(i - .5, 0, L + .1, .03, .03, .9, '#23285f', M.brass, 6); k.ball(i - .5, .98, L + .1, .11, AM, M.glow); } for (let i = 1; i < 7; i += 2) { k.cyl(.12, 0, i, .03, .03, .9, '#23285f', M.brass, 6); k.ball(.12, .98, i, .11, AM, M.glow); }
  // shaft
  k.box(L, b, L, 1, -b - .45, 1, B2); for (const [x, z] of [[0, 0], [.9, 0], [0, .9], [.9, .9]]) k.box(L + x, -.45, L + z, .1, L + .0, .1, B3, { mat: M.brass }); for (let y = 0; y < L; y += 1.4) { k.box(L, y, L + .9, 1, .07, .1, B3, { mat: M.brass }); k.box(L + .9, y, L, .1, .07, 1, B3, { mat: M.brass }); }
  k.box(L, L - .45, L, 1, .05, 1, B3, { mat: M.brass });
  // night watch house on the right
  k.box(L + 2.2, b, 2.2, 5.0, 17.4, 4.8, B1); k.box(L + 2.0, 1.4, 2.0, 5.4, .3, 5.2, B3); k.dome(L + 4.7, 2.0, 4.6, 1.9, PK); for (let i = 0; i < 2; i++) for (let j = 0; j < 4; j++) { k.win('z', L + 3.0 + i * 2.1, -2.2 - j * 3.1, 7.0, 1.0, 1.8, { arch: !j, glow: (i * 3 + j * 5) % 4 !== 1, frame: B3 }); k.win('x', L + 7.2, -2.2 - j * 3.1, 6.2 - i * 2.2, 1.0, 1.8, { arch: !j, glow: (i + j * 3) % 3 !== 1, frame: B3 }); }
  k.box(L + 1, -5.5, 4, 1.3, .4, 1.2, B3); for (let x = 1; x < 7; x++) for (let z = 1; z < 7; z++) if (z > x) k.box(x, -7.8, z, 1, .3, 1, B2, { top: { col: (x + z) % 2 ? '#4a52ad' : '#6f77d2', mat: M.tile } }); k.tree(2.6, -7.5, 4.4, 1.8, '#3b7f8c', AM); k.cypress(1.8, -7.5, 2.3, 3.6, '#2b6b7c');
  return { k, path: [seg([.5, 0, .5], [.5, 0, 7.5]), seg([.5, 0, 7.5], [7.5, 0, 7.5]), seg([7.5, 0, 7.5], [7.5, 7, 7.5], 'lift')], lamps: [[1.4, 1.6, 4, 12], [4, 1.6, 8.4, 14], [7.5, 2.5, 8.6, 10], [3.6, -3, 9.4, 12]], pivot: [5.4, -2.2, 5.4], pace: 1.9, balls: 1, r: .33, lift: true };
}

/* 5. The house of doors: one front, sixteen pieces, none of them where they seem. */
export function doors() {
  const k = new Kit(17), O = ['#d8452e', '#e8673f', '#d8452e', '#ea7a4b'], W = '#fff0dc', cols = ['#1d6fb8', '#f2b632', '#2f9b7a', '#f5e7c8', '#6c4bb0', '#f2b632', '#1d6fb8', '#2f9b7a'], spots = [];
  for (let j = 0; j < 4; j++) { const s = 3 + j * 3, y = -3.2 * j, D = j * 3.2, t = j * 2.6;
    // left front (z face) and right front (x face) of each terrace are separate pieces at different depths
    const left = () => { k.box(0, y - 3.2, s - 3, s - 3 || 3, 3.2, 3, O[j], { top: { col: W, mat: M.tile } }); }, right = () => { k.box(s - 3, y - 3.2, 0, 3, 3.2, s, O[(j + 1) % 4], { top: { col: W, mat: M.tile } }); };
    k.at(t, t, t, () => { if (j) left(); k.at(1.1, 1.1, 1.1, () => right());
      const trim = (a, fn) => k.at(a, a, a, fn);
      trim(j ? 0 : 1.1, () => { k.box(0, y - .22, s, j ? s - 3 : 3, .22, .14, W); const u = j === 0 ? .9 : (s - 3) * .5 - .6 + (j % 2 ? .4 : -.6); k.win('z', u, y - 3.2, s, 1.15, 2.35, { arch: true, door: cols[j * 2], frame: W }); spots.push([u + .6 + t + (j ? 0 : 1.1), y - 2 + t + (j ? 0 : 1.1), s + t + (j ? 0 : 1.1), 'z', 1.15, 2.35]); for (let i = 0; i < j; i++) { const q = i * 3 + .7; if (Math.abs(q - u) > 1.6) k.win('z', q, y - 2.1, s, .8, 1.15, { frame: W, shut: cols[(j + i) % 8] }); } });
      trim(1.1, () => { k.box(s - .0, y - .22, 0, .14, .22, s + .14, W); if (j) k.box(s - 3, y - .22, s, 3, .22, .14, W); const u = s * .5 - .5 + (j % 2 ? -.8 : .6) * (j ? 1 : .3); k.win('x', s, y - 3.2, s - u, 1.15, 2.35, { arch: true, door: cols[j * 2 + 1], frame: W }); spots.push([s + t + 1.1, y - 2 + t + 1.1, s - u - .6 + t + 1.1, 'x', 1.15, 2.35]); for (let i = 0; i <= j; i++) { const q = i * 3 + .9; if (Math.abs(q - u) > 1.6) k.win('x', s, y - 2.1, s - q, .8, 1.15, { frame: W, shut: cols[(j * 3 + i) % 8] }); }
        if (j) { for (let i = 0; i < 8; i++) k.box(s - 2.2 + 0 * i, y - 3.2 + 0, s + .0, 0.001, .001, .001, W); } });
    });
    k.at(t + 1.1, t + 1.1, t + 1.1, () => { const e = s - .5; k.pot(e - .1, y, s - .5, 1.2, cols[(j + 2) % 8]); k.pot(e, y, .6 + j, 1, cols[(j + 5) % 8]); if (j) { k.rail(s - .06, y, 0, s * .4, 'z', W, .5); if (j > 1) k.cypress(s - 1.2, y, s - 1.2, 2.2); } }); if (j) k.at(t, t, t, () => { k.pot(.8 + j, y, s - .6, 1.1, cols[(j + 4) % 8]); k.cypress(.7, y, s - .8, 1.8 + j * .2); k.vine(.2, y - .2, s, 'z', 1.3, 1.5); });
  }
  k.at(1.1, 1.1, 1.1, () => { k.cyl(1.5, 0, 1.5, .9, .9, 1.4, W); k.dome(1.5, 1.6, 1.5, 1.05, '#1d6fb8'); k.win('x', 2.4, .2, 1.8, .55, .95, { arch: true, frame: W }); });
  // wide skirt fading into the haze
  k.at(10.4, 10.4, 10.4, () => { k.box(0, -27, 12, 12, 14.2, 3, O[1], { top: { col: W, mat: M.tile } }); k.at(1.1, 1.1, 1.1, () => k.box(12, -27, 0, 3, 14.2, 15, O[2], { top: { col: W, mat: M.tile } })); });
  return { k, path: [], pivot: [4.6, -2.4, 4.6], balls: 0, r: .3, spots };
}

/* 6. The garden: along, along, up the ladder, back, back. Closes at t=3. */
export function garden() {
  const k = new Kit(23), W = '#f7f2e6', L1 = '#d8cdf0', Y = '#ecc53c', GR = '#86b94f', GD = '#4d8a3f', PK = '#e98bb0', b = -15, s = 2;
  const lawn = (x, y, z, w, d) => { k.box(x, y - .6, z, w, .6, d, W); k.box(x + .16, y - .02, z + .16, w - .32, .1, d - .32, GR, { mat: M.leaf }); };
  // low terrace: an L, paved, with beds
  k.box(0, b, 0, 12, -b - .5, 2, W); k.box(10, b, 2, 2, -b - .5, 10, W); for (let i = 0; i < 12; i += 1) for (let j = 0; j < 2; j++) k.box(i, -.5, j, 1, .5, 1, W, { top: { col: (i + j) % 2 ? L1 : W, mat: M.tile } }); for (let i = 2; i < 12; i++) for (let j = 0; j < 2; j++) k.box(10 + j, -.5, i, 1, .5, 1, W, { top: { col: (i + j) % 2 ? L1 : W, mat: M.tile } });
  k.box(0, -.18, 2, 10, .12, .06, Y, { mat: M.tile }); k.box(12, -.18, 0, .06, .12, 12, Y, { mat: M.tile }); k.arch('x', 12, b, 1, 10, 13, .3, W, [[1, 2, 11, { trim: Y }], [4, 2, 11, { trim: Y }], [7, 2, 11, { trim: Y }]]);
  // sunken lawn inside
  for (let x = 2; x < 10; x++) for (let z = 2; z < 11; z++) if (z - x <= 2) k.box(x, -4.2, z, 1, .4, 1, GD, { mat: M.leaf, top: { col: (x + z) % 2 ? GR : '#93c45a', mat: M.leaf } }); k.tree(6.2, -3.8, 4.6, 2.1, GD, Y); k.tree(8.6, -3.8, 8, 1.5, '#6aa14a', PK); k.cypress(3.2, -3.8, 2.7, 2.6, GD); k.cypress(9.3, -3.8, 3.2, 3.4, GD);
  for (let i = 0; i < 3; i++) k.win('z', 2.6 + i * 2.6, -3.2, 2.0, .9, 1.9, { arch: true, frame: L1, glass: '#54447a' });
  // high terrace, six nearer: where the ladder lets you out
  const u = 6; k.at(u, u, u, () => { k.box(0, -.5, 2, 2, .5, 4, W); for (let j = 0; j < 2; j++) for (let i = 2; i < 6; i++) k.box(j, -.5, i, 1, .5, 1, W, { top: { col: (i + j) % 2 ? L1 : W, mat: M.tile } }); for (let i = 2; i < 6; i++) for (let j = 4; j < 6; j++) k.box(i, -.5, j, 1, .5, 1, W, { top: { col: (i + j) % 2 ? L1 : W, mat: M.tile } }); k.box(2, -.18, 2, .06, .12, 2, Y, { mat: M.tile }); k.box(0, -2.2, 2, 2, 1.7, 4, L1); k.box(0, -21, 4, 6, 14.98, 2, L1); k.box(5.7, -6, 4, .3, 5.4, 2, L1); k.box(0, -.18, 6, 6, .12, .06, Y, { mat: M.tile }); k.box(6, -.18, 4, .06, .12, 2, Y, { mat: M.tile });
    k.arch('z', 0, -6, 6, 6, 5.4, .12, L1, [[.6, 1.9, 4.4, { trim: Y }], [3.4, 1.9, 4.4, { trim: Y }]]); k.text('z', .4, -8, 6.02, 5.4, 1.4, letter('green room', 1.1, { align: 'center' }), { fill: '#fffaf0' }); k.vine(.2, -.1, 6.1, 'z', 1.6, 2, GD, PK); k.vine(3, -.1, 6.1, 'z', .9, 1.4, GD, PK); k.pot(.4, 0, 5.6, 1.2, Y); k.pot(5.6, 0, 4.4, 1, PK);
    // ladder rungs up the face
    for (let i = 0; i < 18; i++) k.box(6.05, -6 + i * .34, 4.7, .05, .05, .6, '#9a6a3a', { mat: M.wood }); for (const z of [4.66, 5.3]) k.box(6.04, -6, z, .07, 6.5, .07, '#9a6a3a', { mat: M.wood }); });
  k.hedge(2.2, 0, .04, 1.0, .34, .34, GD, ['#f2d46b', PK]); k.hedge(4.2, 0, .04, .9, .34, .34, GD, [PK, '#fff']); k.hedge(6.1, 0, .04, 1.9, .34, .38, GD, ['#f2d46b', '#fff', PK]); k.hedge(9.4, 0, .04, 2.5, .36, .42, GD, [PK, '#f2d46b']); k.hedge(11.62, 0, .5, .34, 2.2, .3, GD, ['#f2d46b', '#fff']); k.hedge(11.62, 0, 4.4, .34, 4.6, .3, GD, [PK, '#fff', '#f2d46b']); k.vine(12.02, -.2, 10, 'x', 3, 2.4, GD, '#f2d46b'); k.vine(12.02, -.2, 4.4, 'x', 2, 1.6, GD, PK); for (let i = 0; i < 4; i++) k.hedge(4.4 + i * 1.25, -3.8, 8.6, .9, .9, .5 + .2 * (i % 2), i % 2 ? GD : '#6aa14a', [['#f2d46b'], [PK], ['#e2573c'], ['#fff']][i]); k.tree(4.6, -3.8, 6.6, 1.2, '#7fae4b', '#e2573c');
  // small stage with a microphone, a disc on the grass, a clarinet in its stand
  k.cyl(1.0, 0, 1.0, .8, .8, .12, PK, 0, 32); k.cyl(1, .12, 1, .16, .16, .04, '#33324a', M.brass); k.cyl(1, .12, 1, .025, .025, 1.05, '#33324a', M.brass, 8); k.ball(1, 1.24, 1, .1, '#b8b8c8', M.brass); k.cyl(3.6, 0, .5, .12, .06, .06, '#33324a', M.brass); k.cyl(3.6, .04, .5, .055, .04, 1.15, '#1c1a26', M.dark, 12); k.cyl(3.6, .04, .5, .11, .05, .16, '#1c1a26', M.dark, 14); for (let i = 0; i < 7; i++) k.cyl(3.6, .25 + i * .12, .5, .06, .06, .02, '#e6e6ee', M.brass, 12); k.pot(5.4, 0, .5, 1.1, Y); k.pot(8.6, 0, .5, 1.3, PK); k.cyl(7.2, -3.72, 7.1, .42, .40, .07, '#fffdf5', M.cloth, 32); k.cyl(7.2, -3.65, 7.1, .26, .26, .012, Y, M.cloth, 32);
  // watering can
  k.cyl(11.4, 0, 3.2, .24, .22, .36, '#3f86b8', M.brass, 20); k.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[11.4, .1, 3.4], [11.4, .25, 3.75], [11.4, .55, 3.95]].map(a => new THREE.Vector3(...a))), 8, .045, 8), '#3f86b8', M.brass); k.geo(new THREE.TorusGeometry(.2, .025, 8, 20), '#3f86b8', M.brass, new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(11.4, .36, 3.2));
  return { k, path: [seg([1, 0, 1], [11, 0, 1]), seg([11, 0, 1], [11, 0, 11]), seg([11, 0, 11], [12.0, 0, 11], 'roll'), seg([12.25, 0, 11], [12.25, 6, 11], 'lift'), seg([12, 6, 11], [7, 6, 11]), seg([7, 6, 11], [7, 6, 7])], pivot: [6.6, -.6, 6.6], pace: 2.6, balls: 2, r: .34 };
}
