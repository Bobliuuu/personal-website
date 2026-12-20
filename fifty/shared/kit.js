// Plumbing only. No look, no layout: every world owns its own art direction.
export { content } from './content.js';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const map = (x, a, b, c, d) => c + (d - c) * clamp((x - a) / (b - a));
export function rng(seed = 1) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const params = new URLSearchParams(location.search);
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const coarse = matchMedia('(pointer: coarse)').matches;
/** Device pixel ratio with a ceiling; heavy shaders should pass 1 or 1.25. */
export const dpr = (max = 1.75) => Math.min(devicePixelRatio || 1, coarse ? Math.min(max, 1.5) : max);

/** Smoothed document scroll. `p` 0..1 eased, `raw` 0..1 exact, `v` velocity in p/s. */
export const scroll = { p: 0, raw: 0, v: 0, k: 7 };
const readScroll = () => { const h = document.documentElement.scrollHeight - innerHeight; scroll.raw = h > 0 ? clamp(scrollY / h) : 0; };
addEventListener('scroll', readScroll, { passive: true }); addEventListener('resize', readScroll);

/** Pointer in -1..1 (y up), eased as sx, sy. */
export const pointer = { x: 0, y: 0, sx: 0, sy: 0, down: false, moved: false };
addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = 1 - e.clientY / innerHeight * 2; pointer.moved = true; }, { passive: true });
addEventListener('pointerdown', () => (pointer.down = true)); addEventListener('pointerup', () => (pointer.down = false)); addEventListener('pointercancel', () => (pointer.down = false));

/** One rAF loop. fn(t seconds, dt seconds clamped to 1/20). Pauses in hidden tabs. */
export function loop(fn) {
  let last = 0, t = 0; readScroll(); scroll.p = scroll.raw;
  const tick = now => {
    requestAnimationFrame(tick);
    const dt = Math.min((now - (last || now)) / 1000, 0.05); last = now;
    if (document.hidden) return;
    t += dt;
    const before = scroll.p;
    scroll.p = reduced ? scroll.raw : damp(scroll.p, scroll.raw, scroll.k, dt);
    if (Math.abs(scroll.p - scroll.raw) < 1e-5) scroll.p = scroll.raw;
    scroll.v = dt ? (scroll.p - before) / dt : 0;
    pointer.sx = damp(pointer.sx, pointer.x, 5, dt); pointer.sy = damp(pointer.sy, pointer.y, 5, dt);
    fn(t, dt);
  };
  requestAnimationFrame(tick);
}

/** Call once everything is loaded and the first frame is drawn. The harness waits for it. */
export function ready() { document.documentElement.dataset.ready = '1'; }

/** Tiny DOM helper: h('a.cls#id', {href}, 'text', node) */
export function h(sel, attrs, ...kids) {
  if (attrs && (attrs instanceof Node || typeof attrs !== 'object' || Array.isArray(attrs))) { kids.unshift(attrs); attrs = null; }
  const [, tag, rest] = sel.match(/^([\w-]*)(.*)$/); const el = document.createElement(tag || 'div');
  for (const m of rest.matchAll(/([.#])([\w-]+)/g)) m[1] === '.' ? el.classList.add(m[2]) : (el.id = m[2]);
  for (const k in attrs || {}) { const v = attrs[k]; if (v == null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k === 'style' && typeof v === 'object') for (const p in v) el.style.setProperty(p, v[p]); else el.setAttribute(k, v === true ? '' : v); }
  el.append(...kids.flat().filter(k => k != null && k !== false)); return el;
}

/** Lazily started WebAudio. Sound is OFF until the visitor presses your sound button. */
export function audio() { let ctx; return { get on() { return !!ctx && ctx.state === 'running'; }, async start() { ctx ??= new AudioContext(); await ctx.resume(); return ctx; }, stop() { return ctx?.suspend(); }, get ctx() { return ctx; } }; }
