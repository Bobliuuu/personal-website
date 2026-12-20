// A pen that remembers when it drew. Each page becomes one RGBA texture: chalk colour in rgb, the moment it was drawn in alpha.
import { rng } from '/shared/kit.js';
export const COL = { w: '#f4f1e6', y: '#ffd964', r: '#ff9a86', b: '#9fd2f2', g: '#b9e29a' };
const DISP = '"Covered By Your Grace"', HAND = '"Patrick Hand"';
export class Pen {
  constructor(W, H, seed = 1) { this.W = W; this.H = H; this.ops = []; this.t = 0; this.r = rng(seed); this.M = [1, 0, 0, 1, 0, 0]; this.sc = 1; }
  at(x, y, s = 1) { this.M = [s, 0, 0, s, x, y]; this.sc = s; return this; }
  _p(x, y) { const m = this.M; return [m[0] * x + m[4], m[3] * y + m[5]]; }
  wait(n) { this.t += n; return this; }
  // smooth path through points with a hand's wobble
  line(pts, { w = 5, c = 'w', k = 1, curve = false, wob = 1, dash = 0, head = false, twice = false } = {}) {
    let p = pts.map(q => this._p(q[0], q[1])); if (curve && p.length > 2) { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], d = p[i + 1], e = p[Math.min(p.length - 1, i + 2)]; for (let j = 0; j < 14; j++) { const t = j / 14, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(n => .5 * (2 * b[n] + (d[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * d[n] - e[n]) * t2 + (3 * b[n] - a[n] - 3 * d[n] + e[n]) * t3))); } } o.push(p.at(-1)); p = o; }
    const out = []; const ph = this.r() * 9, pa = (1.1 + this.r()) * wob * Math.min(1, this.sc + .2); let L = 0; for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 9)); for (let j = i ? 1 : 0; j <= n; j++) { const t = j / n, l = L + d * t; out.push([a[0] + (b[0] - a[0]) * t + Math.sin(l * .021 + ph) * pa + (this.r() - .5) * .5, a[1] + (b[1] - a[1]) * t + Math.cos(l * .027 + ph * 2) * pa + (this.r() - .5) * .5]); } L += d; }
    const t0 = this.t, dur = (L / 1000) * k + .02; this.ops.push({ kind: 'line', p: out, w: w * Math.max(this.sc, .55), c, t0, t1: t0 + dur, dash }); this.t = t0 + dur;
    if (twice) { this.ops.push({ kind: 'line', p: out.map(q => [q[0] + 2 + this.r(), q[1] + 1.6]), w: w * .6 * this.sc, c, t0, t1: t0 + dur, dash: 0 }); }
    if (head) { const e = out.at(-1), f = out[Math.max(0, out.length - 4)], an = Math.atan2(e[1] - f[1], e[0] - f[0]), s = (typeof head === 'number' ? head : 24) * this.sc, o = this.M, os = this.sc; this.at(0, 0, 1); for (const d of [2.6, -2.6]) this.line([e, [e[0] + Math.cos(an + d) * s, e[1] + Math.sin(an + d) * s]], { w: w * os, c, wob: .2, k }); this.M = o; this.sc = os; }
    return this;
  }
  arc(x, y, rx, ry = rx, a0 = -1.3, a1 = 5.3, o = {}) { const n = 40, p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, g = 1 + .02 * Math.sin(a * 2 + x); p.push([x + Math.cos(a) * rx * g, y + Math.sin(a) * ry * g]); } return this.line(p, o); }
  text(s, x, y, size, { c = 'w', f = 'd', align = 'left', rot = 0, k = 1, w = 0 } = {}) { const [X, Y] = this._p(x, y), S = size * this.sc, dur = s.length * .022 * k + .02; this.ops.push({ kind: 'text', s, x: X, y: Y, S, f: f === 'd' ? DISP : HAND, c, align, rot, w, t0: this.t, t1: this.t + dur }); this.t += dur; return this; }
  // big letters: outline, side-of-the-chalk fill, slab shadow
  block(s, x, y, size, { c = 'w', sh = 'y', align = 'left', depth = 16, fit = 0 } = {}) { const [X, Y] = this._p(x, y); if (fit) { const g = new OffscreenCanvas(8, 8).getContext('2d'); g.font = `100px ${DISP}`; size = Math.min(size, fit / (g.measureText(s).width / 100 + .055 * s.length)); } this.ops.push({ kind: 'block', s, x: X, y: Y, S: size * this.sc, c, sh, align, depth: depth * this.sc, t0: this.t, t1: this.t + .9 }); this.t += .9; return this; }
  hatch(x0, y0, x1, y1, n, o = {}) { for (let i = 0; i < n; i++) { const t = i / n, a = this.r() * 6; this.line([[x0 + (x1 - x0) * t + a, y0], [x0 + (x1 - x0) * t - 26 + a, y1]], { w: 3, k: .6, ...o }); } return this; }

  async bake(scale = 1.28) {
    const W = Math.round(this.W * scale), H = Math.round(this.H * scale), mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return c; }, A = mk(), B = mk(), a = A.getContext('2d', { willReadFrequently: true }), b = B.getContext('2d', { willReadFrequently: true }), T = this.t || 1;
    a.fillStyle = '#000'; a.fillRect(0, 0, W, H); b.fillStyle = '#fff'; b.fillRect(0, 0, W, H); a.scale(scale, scale); b.scale(scale, scale); a.lineCap = b.lineCap = a.lineJoin = b.lineJoin = 'round'; a.globalCompositeOperation = 'lighten'; b.globalCompositeOperation = 'darken';
    const tc = t => { const v = Math.round(4 + t / T * 240); return `rgb(${v},${v},${v})`; };
    for (const o of this.ops) {
      if (o.kind === 'line') { const n = o.p.length; for (let i = 0; i < n - 1; i++) { if (o.dash && Math.floor(i / o.dash) % 2) continue; const u = i / n, pr = o.w * (.86 + .22 * Math.sin(i * .31 + o.t0 * 9) + .1 * Math.sin(i * 1.7)) * Math.min(1, .55 + i * .2, .45 + (n - i) * .18); a.strokeStyle = COL[o.c]; a.lineWidth = pr; b.strokeStyle = tc(o.t0 + (o.t1 - o.t0) * u); b.lineWidth = pr + 5; for (const g of [a, b]) { g.beginPath(); g.moveTo(...o.p[i]); g.lineTo(...o.p[i + 1]); g.stroke(); } } }
      else {
        for (const g of [a, b]) { g.save(); g.translate(o.x, o.y); if (o.rot) g.rotate(o.rot); g.font = `${o.S}px ${o.f || DISP}`; g.textBaseline = 'alphabetic'; }
        const big = o.S > 200, tr_ = o.kind === 'block' ? o.S * (big ? .05 : .075) : 0, w = a.measureText(o.s).width + tr_ * o.s.length, x0 = o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0; const gr = b.createLinearGradient(x0, 0, x0 + w, 0); for (let i = 0; i <= 12; i++) gr.addColorStop(i / 12, tc(o.t0 + (o.t1 - o.t0) * i / 12));
        b.fillStyle = gr; b.fillRect(x0 - 8, -o.S * 1.05, w + 16 + (o.depth || 0), o.S * 1.45);
        if (o.kind === 'text') { a.fillStyle = COL[o.c]; if (o.w) { a.strokeStyle = COL[o.c]; a.lineWidth = o.w; a.strokeText(o.s, x0, 0); } a.fillText(o.s, x0, 0); }
        else { // block capitals built on a scratch canvas
          const each = (g, f, dx = 0, dy = 0) => { let x = x0 + dx; for (const ch of o.s) { g[f](ch, x, dy); x += a.measureText(ch).width + tr_; } }; const M = mk(), m = M.getContext('2d'), N = mk(), n = N.getContext('2d'), tr = a.getTransform(); for (const g of [m, n]) { g.setTransform(tr); g.font = a.font; g.lineJoin = 'round'; }
          const fat = o.S * (big ? .030 : .022), r = rng(7); // slab shadow, hatched
          n.fillStyle = n.strokeStyle = '#fff'; n.lineWidth = fat; for (let d = 1; d <= o.depth; d += 2) { each(n, 'fillText', d, d * .9); each(n, 'strokeText', d, d * .9); } n.globalCompositeOperation = 'destination-out'; n.lineWidth = fat + 5; each(n, 'fillText'); each(n, 'strokeText');
          n.globalCompositeOperation = 'source-in'; n.fillStyle = COL[o.sh]; n.fillRect(-9999, -9999, 19998, 19998);
          m.fillStyle = m.strokeStyle = '#fff'; m.lineWidth = fat; each(m, 'strokeText'); each(m, 'fillText'); m.globalCompositeOperation = 'source-in'; m.fillStyle = big ? '#4d4b45' : '#c9c6bb'; m.fillRect(-9999, -9999, 19998, 19998); m.globalCompositeOperation = 'source-atop'; m.strokeStyle = COL[o.c]; // side-of-chalk strokes
          for (let i = 0; i < w / 7 + 30; i++) { m.globalAlpha = Math.min(1, .30 + .45 * r() + (o.S < 200 ? .25 : 0)); m.lineWidth = (3 + 5 * r()) * Math.min(1, o.S / 260 + .3); m.beginPath(); const X = x0 + i * 7 + r() * 5; m.moveTo(X + o.S * .22, -o.S); m.lineTo(X - o.S * .14, o.S * .35); m.stroke(); } m.globalAlpha = 1;
          m.globalCompositeOperation = 'source-over'; const E = mk(), e = E.getContext('2d'); e.setTransform(tr); e.font = a.font; e.lineJoin = 'round'; e.strokeStyle = COL[o.c]; e.lineWidth = fat + Math.max(5, o.S * .022); each(e, 'strokeText'); e.globalCompositeOperation = 'destination-out'; e.lineWidth = fat - 1; each(e, 'strokeText'); each(e, 'fillText');
          a.save(); a.resetTransform(); a.drawImage(N, 0, 0); a.drawImage(M, 0, 0); if (big) a.drawImage(E, 0, 0); a.restore();
        }
        a.restore(); b.restore();
      }
    }
    const d = a.getImageData(0, 0, W, H), e = b.getImageData(0, 0, W, H).data, u = d.data; for (let i = 3; i < u.length; i += 4) u[i] = e[i - 1]; await new Promise(r => setTimeout(r)); return { data: new Uint8Array(u.buffer), W, H };
  }
  // where the chalk is at moment q (0..1), in page units
  tip(q) { const t = q * this.t; for (const o of this.ops) if (t <= o.t1) { const u = Math.max(0, (t - o.t0) / (o.t1 - o.t0)); if (o.kind === 'line') return o.p[Math.min(o.p.length - 1, Math.floor(u * o.p.length))]; const w = o.s.length * o.S * .42, x0 = o.align === 'center' ? -w / 2 : o.align === 'right' ? -w : 0; return [o.x + x0 + w * u, o.y - o.S * (.35 + .3 * Math.sin(u * o.s.length * 5))]; } return null; }
}
