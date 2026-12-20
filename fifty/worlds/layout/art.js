// Everything printed, painted, moulded or trapped in a raindrop is drawn here on 2D canvases.
import { rng } from '/shared/kit.js';
import { CanvasTexture, SRGBColorSpace, LinearFilter, LinearMipmapLinearFilter } from 'three';
const F = '"Saira Extra Condensed"', cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
const tex = (c, srgb = true) => { const t = new CanvasTexture(c); if (srgb) t.colorSpace = SRGBColorSpace; t.anisotropy = 8; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; return t; };

export function nameTex(portrait) {
  const [c, g] = cv(portrait ? 1024 : 2048, portrait ? 1150 : 640); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const fit = (s, w, y, hMax) => { let z = 800; g.font = `900 ${z}px ${F}`; const m = g.measureText(s); const cap = m.actualBoundingBoxAscent; const sx = w / m.width, sy = hMax / cap; g.save(); g.translate(c.width / 2, y); g.scale(sx, sy); g.fillText(s, 0, 0); g.restore(); };
  if (portrait) { fit('JERRY', 990, 560, 540); fit('ZHU', 990, 1140, 540); } else fit('JERRY ZHU', 2010, 630, 620);
  return tex(c, false);
}
const arc = (g, s, r, a0, flip, ls = 0) => { const w = [...s].map(ch => g.measureText(ch).width + ls), tot = w.reduce((a, b) => a + b, 0); let a = a0 - (flip ? -1 : 1) * tot / 2 / r; [...s].forEach((ch, i) => { const half = w[i] / 2 / r * (flip ? -1 : 1); a += half; g.save(); g.rotate(a); g.translate(0, flip ? r : -r); g.fillText(ch, 0, 0); g.restore(); a += half; }); };
export function discTex(lines) {
  const [c, g] = cv(2048, 2048); g.translate(1024, 1024); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 5; for (const r of [735, 722, 420]) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
  for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2; g.save(); g.rotate(a); g.fillRect(-2, -412, 4, i % 5 ? 14 : 34); g.restore(); }
  g.font = `900 218px ${F}`; arc(g, lines[0], 596, 0, false, 16); g.font = `800 132px ${F}`; arc(g, lines[1], 640, 0, true, 12); g.font = `600 70px ${F}`; arc(g, lines[2], 510, 0, true, 10);
  // centre mark: a disc seen at seven instants
  g.lineWidth = 9; for (let i = 0; i < 7; i++) { g.save(); g.translate(0, -150 + i * 50); g.beginPath(); g.ellipse(0, 0, 205, 12 + i * 9, -.22 + i * .05, 0, 7); g.stroke(); g.restore(); }
  return tex(c, false);
}
/** A blade of artificial turf with line paint on it. */
export function bladeTex(word, seed) {
  const W = 2048, H = 340, [c, g] = cv(W, H), R = rng(seed); const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2f6d24'); gr.addColorStop(.47, '#3f8a2d'); gr.addColorStop(.5, '#1f4f1b'); gr.addColorStop(.53, '#47953a'); gr.addColorStop(1, '#2a6420'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { g.strokeStyle = R() < .5 ? `rgba(10,40,12,${R() * .35})` : `rgba(170,220,110,${R() * .22})`; g.lineWidth = .6 + R() * 2; const y = R() * H; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * .3, y + R() * 5, W * .6, y - R() * 5, W, y + R() * 4); g.stroke(); }
  const [p, q] = cv(W, H); q.fillStyle = '#f4f3ea'; q.textBaseline = 'middle'; q.textAlign = 'left'; let z = 330; q.font = `800 ${z}px ${F}`; const wd = q.measureText(word).width; if (wd > W * .56) z *= W * .56 / wd; q.font = `800 ${z}px ${F}`; q.fillText(word, W * .19, H * .545);
  q.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { q.globalAlpha = R() * .9; const y = R() * H, l = 10 + R() * 130; q.fillRect(R() * W, y, l, .6 + R() * 1.5); } for (let i = 0; i < 420; i++) { q.globalAlpha = .5 + R() * .5; q.beginPath(); q.ellipse(R() * W, R() * H, 1 + R() * 9, 1 + R() * 2.6, 0, 0, 7); q.fill(); }
  g.shadowColor = 'rgba(0,20,0,.5)'; g.shadowBlur = 3; g.shadowOffsetY = 2; g.drawImage(p, 0, 0); g.shadowColor = 'transparent';
  for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(245,243,232,${R() * .8})`; g.beginPath(); g.arc(R() * W, R() * H, R() * 2.4, 0, 7); g.fill(); }
  return tex(c);
}
export function soleTex(labels, pts) {
  const [c, g] = cv(2048, 800); g.fillStyle = '#e2a514'; g.fillRect(0, 0, 2048, 800); const R = rng(4);
  g.strokeStyle = 'rgba(96,58,0,.5)'; g.lineWidth = 4; for (let i = -30; i < 60; i++) { g.beginPath(); for (let x = 0; x <= 2048; x += 32) { const y = i * 26 + Math.sin(x * .006 + i * .08) * 70; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; labels.forEach((l, i) => { const [x, y] = pts[i]; g.font = `800 62px ${F}`; const w = g.measureText(l).width + 30; g.fillStyle = '#0d1410'; g.fillRect(x - w / 2, y - 37, w, 74); g.fillStyle = '#f6c443'; g.fillText(l, x, y + 4); });
  for (let i = 0; i < 1500; i++) { g.fillStyle = R() < .6 ? `rgba(40,24,0,${R() * .35})` : `rgba(255,240,190,${R() * .3})`; g.fillRect(R() * 2048, R() * 800, 1 + R() * 26, 1 + R()); }
  return tex(c);
}
export function groundPaint() {
  const [c, g] = cv(2048, 1152); g.fillStyle = '#fff'; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
  g.save(); g.font = `900 640px ${F}`; const m = g.measureText('YOUR PULL'); g.translate(60, 560); g.scale(1900 / m.width, 1); g.fillText('YOUR PULL', 0, 0); g.restore(); g.fillRect(60, 640, 1900, 26);
  return tex(c, false);
}
// What each raindrop is looking at.
const S = 640, pics = [
  (g, R) => { bg(g, '#06231d', '#0f6a50'); for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) { const w = Math.max(0, 1 - Math.abs(x + y - 8) / 5.5); g.fillStyle = `rgb(${40 + 215 * w},${90 + 130 * w},${60 + 30 * w})`; rr(g, 74 + x * 56, 74 + y * 56, 44, 44, 7); g.fillStyle = `rgba(0,0,0,.35)`; g.fillRect(84 + x * 56, 92 + y * 56, 24, 3); g.fillRect(84 + x * 56, 100 + y * 56, 16, 3); } },
  (g) => { bg(g, '#1a0d08', '#7c2c10'); for (let i = 0; i < 9; i++) { const s = 1 - i * .1, w = 560 * s * s, h = 420 * s * s; g.strokeStyle = `rgba(255,${150 + i * 12},${70 + i * 18},${.35 + i * .07})`; g.lineWidth = 10 * s; g.strokeRect(320 - w / 2, 320 - h / 2, w, h); } g.fillStyle = '#ffdc9a'; g.font = `800 104px ${F}`; g.textAlign = 'center'; g.fillText('C:\\>DOOM', 320, 352); },
  (g, R) => { bg(g, '#0b1733', '#2f61b8'); for (let k = 0; k < 4; k++) for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) { g.fillStyle = `hsla(${205 - R() * 170},85%,${42 + R() * 34}%,.94)`; rr(g, 90 + k * 46 + x * 56, 100 + k * 34 + y * 56, 50, 50, 4); } },
  (g) => { bg(g, '#2b0a2a', '#9c2c6a'); for (let i = 0; i < 9; i++) { g.save(); g.translate(320, 320); g.rotate(i * .13); const s = 500 * .78 ** i; g.fillStyle = ['#ffd6c2', '#e6537b', '#48143f'][i % 3]; rr(g, -s / 2, -s / 2, s, s, s * .22); g.restore(); } },
  (g) => { bg(g, '#101418', '#3c4a52'); for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { const on = y === 6; g.fillStyle = on ? '#ffc93c' : 'rgba(255,255,255,.17)'; g.beginPath(); g.arc(100 + x * 49, 100 + y * 49, on ? 21 : 13, 0, 7); g.fill(); } },
  (g, R) => { bg(g, '#2b86c5', '#d9f0f6'); for (let i = 0; i < 9; i++) { const s = .5 + i * .16; g.save(); g.translate(110 + (i * 211) % 430, 120 + i * 48); g.rotate(-.35 + R() * .4); g.scale(s, s); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(110, 0); g.lineTo(-70, -52); g.lineTo(-36, 0); g.fill(); g.fillStyle = '#b9cfda'; g.beginPath(); g.moveTo(110, 0); g.lineTo(-64, 46); g.lineTo(-36, 0); g.fill(); g.fillStyle = '#e2503c'; g.beginPath(); g.moveTo(110, 0); g.lineTo(-36, 0); g.lineTo(-46, 22); g.fill(); g.restore(); } },
  (g) => { bg(g, '#1e1208', '#8a4a18'); g.lineWidth = 11; g.lineCap = 'round'; const L = [[320, '#ffe3b0'], [200, '#ff9d45'], [440, '#f2c14e'], [100, '#d8603a'], [540, '#ffb98a']]; L.forEach(([x, c], i) => { g.strokeStyle = c; g.beginPath(); if (i) { const y = 130 + i * 70; g.moveTo(320, y); g.bezierCurveTo(320, y + 60, x, y + 20, x, y + 90); g.lineTo(x, 560); } else { g.moveTo(320, 60); g.lineTo(320, 580); } g.stroke(); for (let y = i ? 235 + i * 70 : 110; y < 560; y += 92) { g.fillStyle = '#1e1208'; g.beginPath(); g.arc(x, y, 19, 0, 7); g.fill(); g.stroke(); } }); },
  (g) => { bg(g, '#101d10', '#3f7a35'); g.fillStyle = '#cfe8b0'; rr(g, 90, 130, 460, 330, 16); g.fillStyle = '#16301a'; rr(g, 110, 168, 420, 274, 6); g.fillStyle = '#16301a'; g.font = `700 30px ${F}`; g.textAlign = 'left'; g.fillText('bobliu-os', 118, 160); g.fillStyle = '#d7ffab'; g.font = `700 46px ${F}`; ['fork()  ok', 'vfs  ok', 'libc  ok', 'lua  ok', 'sh $ _'].forEach((t, i) => g.fillText(t, 136, 220 + i * 50)); },
];
const bg = (g, a, b) => { const q = g.createRadialGradient(320, 250, 30, 320, 320, 430); q.addColorStop(0, b); q.addColorStop(1, a); g.fillStyle = q; g.fillRect(0, 0, S, S); }, rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
export const dropTex = i => { const [c, g] = cv(S, S); pics[i](g, rng(i + 5)); return tex(c); };
