// Scissors, glue, gouache. Every piece of scenery is a drawn outline: the same path is cut from plywood and painted.
import * as THREE from 'three';
import { rng } from '/shared/kit.js';

export const F = { slab: '"Vast Shadow"', tall: '"Six Caps"', text: '"Old Standard TT"', hand: '"Caveat Brush"' };
const R = rng(71);
export const C = { prussian: '#163a52', sea: '#2c7f86', foam: '#e8efdc', vermilion: '#d8452b', rose: '#d97c86', ochre: '#dfa63a', gold: '#e2b04a', goldDk: '#7c4c17', goldLt: '#fbe3a0', ivory: '#f3e4bd', bottle: '#1d4b45', plum: '#4a1f3a', ink: '#231a1c', leaf: '#4f8a4b', mint: '#a9cdb0', night: '#1b2450' };

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };

// One big sheet of brushwork, laid over everything in soft light so flat colour reads as paint.
export const brush = (() => {
  const c = canvas(1024, 1024), g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 1500; i++) {
    const x = R() * 1024, y = R() * 1024, a = -.35 + R() * .5 + (R() < .2 ? 1.4 : 0), L = 60 + R() * 190, W = 8 + R() * 26, v = R() < .5 ? 0 : 255;
    for (const ox of [0, -1024, 1024]) {
      if (x + ox < -300 || x + ox > 1324) continue; g.save(); g.translate(x + ox, y); g.rotate(a);
      for (let b = 0; b < 9; b++) { g.strokeStyle = `rgba(${v},${v},${v},${.018 + R() * .05})`; g.lineWidth = 1 + R() * 3; const yy = (b / 9 - .5) * W; g.beginPath(); g.moveTo(R() * 14, yy); g.quadraticCurveTo(L / 2, yy + (R() - .5) * 8, L * (.7 + R() * .3), yy + (R() - .5) * 4); g.stroke(); } g.restore();
    }
  }
  const d = g.getImageData(0, 0, 1024, 1024); for (let i = 0; i < d.data.length; i += 4) { const n = (R() - .5) * 22; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; } g.putImageData(d, 0, 0); return c;
})();

export const ply = (() => {
  const c = canvas(1024, 1024), g = c.getContext('2d'); g.fillStyle = '#c99b62'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 260; i++) { const y = R() * 1024; g.strokeStyle = `rgba(${R() < .6 ? '104,62,26' : '245,212,158'},${.05 + R() * .16})`; g.lineWidth = .6 + R() * 3; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y + Math.sin(x * .006 + i) * 7 + Math.sin(x * .017 + i * 3) * 3); g.stroke(); }
  for (let k = 0; k < 4; k++) { const x = R() * 1024, y = R() * 1024; for (let r = 4; r < 46; r += 4) { g.strokeStyle = `rgba(90,48,18,${.34 - r * .006})`; g.lineWidth = 1.6; g.beginPath(); g.ellipse(x, y, r * 2.4, r, 0, 0, 7); g.stroke(); } }
  return c;
})();
export const tex = (c, rep) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; };
const plyTex = tex(ply, [.16, .16]);
export const plyMat = new THREE.MeshStandardMaterial({ map: plyTex, roughness: .85 });
const edgeMat = new THREE.MeshStandardMaterial({ color: '#c79a62', roughness: .9 });

/** A painter's handle: draws in world units, y up. */
export function easel(w, h, x0, y0, ppu) {
  const c = canvas(w * ppu, h * ppu), g = c.getContext('2d'); g.setTransform(ppu, 0, 0, -ppu, -x0 * ppu, (y0 + h) * ppu); g.lineJoin = g.lineCap = 'round';
  return { c, g };
}
export function txt(g, s, x, y, size, font, o = {}) {
  g.save(); g.translate(x, y); if (o.rot) g.rotate(o.rot); const K = 100; g.scale(1 / K, -1 / K); g.textAlign = o.align || 'center'; g.textBaseline = 'alphabetic'; g.letterSpacing = (o.track || 0) * K + 'px';
  let px = size * K; g.font = `${o.style || ''} ${o.weight || 400} ${px}px ${font}`; let sx = 1; const w = g.measureText(s).width; if (o.max && w > o.max * K) { if (o.squash) sx = o.max * K / w; else { px *= o.max * K / w; g.font = `${o.style || ''} ${o.weight || 400} ${px}px ${font}`; } } g.scale(sx * (o.sx || 1), 1);
  if (o.stroke) { g.strokeStyle = o.stroke; g.lineWidth = (o.sw || .04) * K; g.lineJoin = 'round'; g.strokeText(s, 0, 0); } if (o.drop) { g.fillStyle = o.drop; g.fillText(s, (o.dx ?? .03) * K, (o.dy ?? .03) * K); }
  g.fillStyle = o.color || C.ink; g.fillText(s, 0, 0); g.restore(); return Math.min(w / K, o.max || 1e9);
}
/** Wrapped text. Returns the y under the last line. */
export function para(g, s, x, y, maxW, size, font, o = {}) {
  const K = 100; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.letterSpacing = '0px'; g.font = `${o.style || ''} ${o.weight || 400} ${size * K}px ${font}`;
  const lines = []; let l = ''; for (const w of s.split(/\s+/)) { const t = l ? l + ' ' + w : w; if (g.measureText(t).width > maxW * K && l) { lines.push(l); l = w; } else l = t; } lines.push(l); g.restore();
  if (!o.dry) lines.forEach((t, i) => txt(g, t, x, y - size * .8 - i * size * (o.lh || 1.24), size, font, o)); return y - lines.length * size * (o.lh || 1.24);
}
/** Soft shading inside the current clip. */
export const blob = (g, x, y, r, col, a = 1) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.length === 7 ? col + '00' : col); g.save(); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore(); };
export const grad = (g, y0, y1, stops) => { const q = g.createLinearGradient(0, y0, 0, y1); stops.forEach((s, i) => q.addColorStop(Array.isArray(s) ? s[0] : i / (stops.length - 1), Array.isArray(s) ? s[1] : s)); return q; };
export const shape = (g, f, fill, stroke, lw = .03) => { g.beginPath(); f(g); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
export const poly = (...p) => g => { g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); };
export const rect = (x, y, w, h) => poly(x, y, x + w, y, x + w, y + h, x, y + h);
export const disc = (x, y, r) => g => { g.moveTo(x + r, y); g.arc ? (g instanceof THREE.Path ? g.absarc(x, y, r, 0, Math.PI * 2, false) : g.arc(x, y, r, 0, Math.PI * 2)) : 0; };
/** Closed smooth outline through points [x,y,...]. */
export const smoothLoop = pts => g => { const n = pts.length / 2, P = i => [pts[((i + n) % n) * 2], pts[((i + n) % n) * 2 + 1]]; const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let s = m(P(n - 1), P(0)); g.moveTo(...s); for (let i = 0; i < n; i++) { const e = m(P(i), P(i + 1)); g.quadraticCurveTo(P(i)[0], P(i)[1], e[0], e[1]); } };
/** Dry brush strokes scattered in a box. */
export function strokes(g, x, y, w, h, n, cols, o = {}) {
  for (let i = 0; i < n; i++) { g.strokeStyle = cols[(R() * cols.length) | 0]; g.globalAlpha = (o.a || .3) * (.4 + R() * .6); g.lineWidth = (o.lw || .05) * (.4 + R()); const px = x + R() * w, py = y + R() * h, a = (o.ang || 0) + (R() - .5) * (o.jit ?? .4), L = (o.len || .6) * (.4 + R()); g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + Math.cos(a) * L / 2, py + Math.sin(a) * L / 2 + (R() - .5) * (o.bend || .05), px + Math.cos(a) * L, py + Math.sin(a) * L); g.stroke(); } g.globalAlpha = 1;
}
/** Gilt scrollwork: a spiral stem with leaves, drawn three times for relief. */
export function scrollwork(g, x, y, s, flip = 1, rot = 0, cols = [C.goldDk, C.gold, C.goldLt]) {
  const draw = (dx, dy, col, k) => { g.save(); g.translate(x + dx, y + dy); g.rotate(rot); g.scale(s * flip, s); g.strokeStyle = g.fillStyle = col;
    for (let i = 0; i < 60; i++) { const t = i / 60, a = t * 8.2, r = .5 * (1 - t) ** 1.15 + .035, x1 = .5 - r * Math.cos(a), y1 = r * Math.sin(a), t2 = (i + 1) / 60, a2 = t2 * 8.2, r2 = .5 * (1 - t2) ** 1.15 + .035; g.lineWidth = (.11 * (1 - t) + .035) * k; g.beginPath(); g.moveTo(x1, y1); g.lineTo(.5 - r2 * Math.cos(a2), r2 * Math.sin(a2)); g.stroke(); }
    g.beginPath(); g.arc(.5, 0, .085 * k, 0, 7); g.fill();
    for (const [a, r, l] of [[.7, .46, .34], [1.6, .42, .4], [2.5, .36, .34], [3.5, .27, .26]]) { g.save(); g.translate(.5 - r * Math.cos(a), r * Math.sin(a)); g.rotate(Math.PI - a - .9); g.scale(l * (.7 + .3 * k), l * (.7 + .3 * k)); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(.2, .5, .7, .45, 1, .1); g.bezierCurveTo(.7, .12, .4, -.05, 0, 0); g.fill(); g.restore(); } g.restore(); };
  draw(.025 * s, -.04 * s, cols[0], 1.3); draw(0, 0, cols[1], 1); draw(-.012 * s, .018 * s, cols[2], .35);
}
export const star = (x, y, r, k = .42, n = 5) => g => { for (let i = 0; i < n * 2; i++) { const a = Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); };

/** Cut one piece: outline(path) is both the saw line and the edge of the paint. Returns a Mesh. */
export function cut({ w, h, x0 = -w / 2, y0 = 0, ppu = 130, outline, holes = [], paint, depth = .07, gouache = .55, rough = .88, emissive, pencil }) {
  const { c, g } = easel(w, h, x0, y0, ppu);
  g.save(); g.beginPath(); outline(g); g.clip(); paint(g); g.restore();
  if (gouache) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'overlay'; g.globalAlpha = gouache; const ox = R() * 1024 | 0, oy = R() * 1024 | 0; for (let x = -ox; x < c.width; x += 1024) for (let y = -oy; y < c.height; y += 1024) g.drawImage(brush, x, y); g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  g.beginPath(); outline(g); g.strokeStyle = 'rgba(40,20,12,.4)'; g.lineWidth = .035; g.stroke();
  const sh = new THREE.Shape(); outline(sh); for (const f of holes) { const p = new THREE.Path(); f(p); sh.holes.push(p); }
  const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 14 }), p = geo.attributes.position, uv = geo.attributes.uv, n = geo.attributes.normal, idx = [[], [], []];
  for (let i = 0; i < p.count; i += 3) { const nz = n.getZ(i), k = nz > .5 ? 0 : nz < -.5 ? 2 : 1; idx[k].push(i, i + 1, i + 2); if (k === 0) for (let j = i; j < i + 3; j++) uv.setXY(j, (p.getX(j) - x0) / w, (p.getY(j) - y0) / h); }
  geo.setIndex([...idx[0], ...idx[1], ...idx[2]]); geo.clearGroups(); geo.addGroup(0, idx[0].length, 0); geo.addGroup(idx[0].length, idx[1].length, 1); geo.addGroup(idx[0].length + idx[1].length, idx[2].length, 2);
  const map = tex(c), face = new THREE.MeshStandardMaterial({ map, roughness: rough, ...(emissive ? { emissive: '#fff', emissiveMap: map, emissiveIntensity: emissive } : {}) });
  const m = new THREE.Mesh(geo, [face, edgeMat, plyMat]); m.castShadow = m.receiveShadow = true; m.userData = { c, g, map, w, h, x0, y0 }; return m;
}
/** Jagged torn/wobbly paper rectangle. */
export const paper = (x, y, w, h, j = .018) => { const pts = [], r = rng((w * 991 + h * 77) | 0); const e = (x1, y1, x2, y2, n) => { for (let i = 0; i < n; i++) pts.push(x1 + (x2 - x1) * i / n + (r() - .5) * j, y1 + (y2 - y1) * i / n + (r() - .5) * j); }; e(x, y, x + w, y, 9); e(x + w, y, x + w, y + h, 7); e(x + w, y + h, x, y + h, 9); e(x, y + h, x, y, 7); return poly(...pts); };
/** Foxed, creased playbill stock. */
export function stock(g, x, y, w, h, col) {
  g.fillStyle = col; g.fillRect(x, y, w, h); for (let i = 0; i < 26; i++) blob(g, x + R() * w, y + R() * h, .05 + R() * .4, '#6d4218', .03 + R() * .06);
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) blob(g, cx, cy, Math.min(w, h) * .5, '#5c3210', .2);
  g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = .012; g.beginPath(); g.moveTo(x, y + h * .5); g.lineTo(x + w, y + h * .505); g.stroke(); g.strokeStyle = 'rgba(60,30,10,.16)'; g.beginPath(); g.moveTo(x, y + h * .5 - .014); g.lineTo(x + w, y + h * .505 - .014); g.stroke();
}
export const rule = (g, x, y, w, col = C.ink) => { g.fillStyle = col; g.fillRect(x - w / 2, y, w, .028); g.fillRect(x - w / 2, y - .035, w, .01); };
export const ornament = (g, x, y, w, col = C.ink) => { g.strokeStyle = col; g.lineWidth = .014; g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - .16, y); g.moveTo(x + .16, y); g.lineTo(x + w / 2, y); g.stroke(); shape(g, star(x, y, .08, .4, 4), col); for (const s of [-1, 1]) { shape(g, disc(x + s * .13, y, .018), col); shape(g, disc(x + s * w / 2, y, .02), col); } };
export { R, canvas };
