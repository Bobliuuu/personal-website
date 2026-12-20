// A great blue heron, drawn feather by feather. Units: 640 px canvas = one billboard.
import { rng, lerp, smooth } from '/shared/kit.js';
const S = 640, mixv = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export function makeHeron() {
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const line = (pts, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(pts[0], pts[1]); if (pts.length === 8) g.bezierCurveTo(...pts.slice(2)); else for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
  const bez = (p, t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * p[i] + 3 * u * u * t * p[2 + i] + 3 * u * t * t * p[4 + i] + t * t * t * p[6 + i]); };
  function neck(p, w0, w1, cols) { for (let i = 0; i <= 46; i++) { const t = i / 46, [x, y] = bez(p, t), w = lerp(w0, w1, Math.pow(t, .55)); g.fillStyle = cols[0]; g.beginPath(); g.arc(x, y, w, 0, 7); g.fill(); } for (let i = 4; i <= 46; i++) { const t = i / 46, [x, y] = bez(p, t), w = lerp(w0, w1, Math.pow(t, .55)); g.fillStyle = cols[1]; g.beginPath(); g.arc(x + w * .42, y + w * .1, w * .5, 0, 7); g.fill(); } const r = rng(4); for (let i = 5; i < 44; i++) { const [x, y] = bez(p, i / 46); g.fillStyle = `rgba(30,32,40,${.35 + .4 * r()})`; g.beginPath(); g.ellipse(x + 3 + r() * 3, y, 1.5, 4, .2, 0, 7); g.fill(); } }
  function head(x, y, an, s = 1) {
    g.save(); g.translate(x, y); g.rotate(an); g.scale(s, s);
    g.fillStyle = '#d9a648'; g.beginPath(); g.moveTo(8, -7); g.quadraticCurveTo(44, -5, 84, 4); g.quadraticCurveTo(46, 9, 8, 8); g.fill();
    g.strokeStyle = '#6b4a22'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(14, 2); g.lineTo(82, 4); g.stroke(); g.fillStyle = 'rgba(60,50,50,.7)'; g.beginPath(); g.moveTo(10, -7); g.quadraticCurveTo(44, -5, 84, 4); g.quadraticCurveTo(40, -1, 10, -2); g.fill();
    g.fillStyle = '#eef0ee'; g.beginPath(); g.ellipse(-1, 0, 19, 11.5, .05, 0, 7); g.fill();
    g.fillStyle = '#1f222c'; g.beginPath(); g.moveTo(11, -8); g.quadraticCurveTo(-8, -15, -24, -6); g.quadraticCurveTo(-52, 2, -74, 15); g.quadraticCurveTo(-46, 4, -22, 2); g.quadraticCurveTo(-4, -5, 11, -8); g.fill();
    g.fillStyle = '#f2c230'; g.beginPath(); g.arc(6, -2, 3.4, 0, 7); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(6.6, -2, 1.8, 0, 7); g.fill(); g.restore();
  }
  // k.hunch 0..1 (storm), k.look -1..1, k.fly 0..1 with k.flap phase
  function draw(k, t) {
    g.clearRect(0, 0, S, S); const r = rng(9), sway = Math.sin(t * .7) * 3;
    if (k.fly > .02) return fly(k, t);
    const bx = 300, by = 330 + k.hunch * 18;
    // legs
    const leg = (hx, kx, ky, fx, col) => { line([hx, by + 52, kx, ky, fx, S - 6], 5.6, col); g.fillStyle = col; g.beginPath(); g.ellipse(kx, ky, 5.4, 8, 0, 0, 7); g.fill(); line([fx, S - 6, fx + 24, S - 3], 4, col); line([fx, S - 6, fx - 13, S - 3], 3.4, col); };
    leg(292, 284, 478, 292, '#5d5348'); leg(316, 324, 470, 318, '#7a6a55');
    // tail and far wing
    g.fillStyle = '#4c5666'; g.beginPath(); g.moveTo(232, by + 18); g.quadraticCurveTo(170, by + 72, 150, by + 112); g.quadraticCurveTo(200, by + 88, 262, by + 56); g.fill();
    // body
    const bg = g.createLinearGradient(0, by - 70, 0, by + 78); bg.addColorStop(0, '#93a3b4'); bg.addColorStop(.55, '#71808f'); bg.addColorStop(1, '#4a5360'); g.fillStyle = bg;
    g.beginPath(); g.moveTo(370, by - 52); g.quadraticCurveTo(300, by - 88, 226, by - 18); g.quadraticCurveTo(176, by + 40, 160, by + 88); g.quadraticCurveTo(236, by + 84, 300, by + 66); g.quadraticCurveTo(382, by + 38, 394, by - 14); g.quadraticCurveTo(392, by - 44, 370, by - 52); g.fill();
    // wing coverts, then long primaries
    for (let row = 0; row < 6; row++) for (let i = 0; i < 12; i++) { const u = i / 11, v = row / 5, x = lerp(356, 206, u) - v * 18, y = by - 46 + v * 74 + u * 46 - v * u * 22, sh = 118 + r() * 46 - v * 30; g.fillStyle = `rgb(${sh - 16},${sh - 2},${sh + 14})`; g.strokeStyle = 'rgba(34,40,52,.45)'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 25, 8.5, 2.62 + v * .06, 0, 7); g.fill(); g.stroke(); }
    for (let i = 0; i < 9; i++) line([252 - i * 5, by + 14 + i * 5, 214 - i * 3, by + 44 + i * 4, 182, by + 66 + i * 2, 156 + i * 5, by + 92 + i * 1.6], 7 - i * .3, `rgb(${52 + i * 5},${60 + i * 5},${76 + i * 5})`);
    g.fillStyle = '#20232d'; g.beginPath(); g.ellipse(372, by - 24, 17, 26, .5, 0, 7); g.fill();
    // neck: standing S, or folded down into the shoulders when it rains
    const hx = lerp(404, 356, k.hunch) + k.look * 14 + sway, hy = lerp(108, 214, k.hunch) + Math.abs(k.look) * 8;
    neck([372, by - 30, lerp(470, 430, k.hunch), by - 78, lerp(322, 300, k.hunch), lerp(206, 250, k.hunch), hx, hy], 25, 10.5, ['#8b97a6', '#d8dcdd']);
    for (let i = 0; i < 15; i++) line([366 + i * 2.2, by - 26 + i, 372 + i * 2, by + 10, 360 + i * 2, by + 34, 352 + i * 3 + sway, by + 52 + (i * 37 % 26)], 2.1, i % 3 ? '#b9c3cb' : '#e9ecea');
    head(hx + 8, hy - 2, .10 + k.look * .22 + k.hunch * .12);
  }
  function fly(k, t) {
    const f = Math.sin(k.flap), x = 320, y = 330 - f * 14; const wing = (dir, front) => { for (let i = 0; i < 17; i++) { const u = i / 16, a = (front ? -1 : -1) * (1.05 * f + .25) * dir, ex = x - 12 + (front ? -1 : 1) * (30 + u * 40), tipx = ex + (front ? -60 : 40) - u * 150 + 60, len = 250 - u * 112, ty = y - Math.sin(1.1 * f + .22) * len; line([x + 28 - u * 78, y - 8, x + 30 - u * 70, lerp(y, ty, .42) - 16, tipx + 60, lerp(y, ty, .75), tipx, ty + u * 34], 15 - u * 5, front ? `rgb(${lerp(128, 48, 1 - u)},${lerp(142, 56, 1 - u)},${lerp(160, 74, 1 - u)})` : '#465060'); } };
    wing(1, false); line([x - 60, y + 12, x - 130, y + 26, x - 190, y + 30, x - 262, y + 38], 5, '#6d5f4e'); line([x - 60, y + 16, x - 130, y + 32, x - 190, y + 38, x - 250, y + 50], 5, '#5a4e42');
    g.fillStyle = '#78879a'; g.beginPath(); g.ellipse(x, y + 4, 92, 27, .06, 0, 7); g.fill(); g.fillStyle = '#b4bec6'; g.beginPath(); g.ellipse(x + 20, y + 15, 66, 14, .04, 0, 7); g.fill();
    neck([x + 76, y + 2, x + 140, y + 46, x + 150, y - 44, x + 128, y - 22], 20, 12, ['#8b97a6', '#d8dcdd']); head(x + 140, y - 24, .02); wing(1, true);
  }
  return { canvas: c, draw };
}
