// The only shared UI: a whisper-quiet pill, bottom-left, to move between worlds. ?bare hides it.
import { worlds } from '/worlds.js';
const q = new URLSearchParams(location.search);
if (!q.has('bare') && self === top) {
  const slug = location.pathname.split('/').filter(Boolean).pop(), i = worlds.findIndex(w => w.slug === slug), n = worlds.length;
  const go = d => `/worlds/${worlds[(i + d + n) % n].slug}/`;
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:2147483000';
  host.attachShadow({ mode: 'open' }).innerHTML = `<style>nav{display:flex;gap:2px;align-items:center;font:500 11px/1 ui-monospace,Menlo,monospace;color:#fff;background:rgb(12 12 14/.55);border:1px solid rgb(255 255 255/.16);border-radius:99px;padding:3px;opacity:.5;transition:opacity .25s}nav:hover,nav:focus-within{opacity:1}a{color:inherit;text-decoration:none;min-width:26px;height:26px;display:grid;place-items:center;border-radius:99px;padding:0 4px;box-sizing:border-box}a:hover{background:rgb(255 255 255/.16)}a:focus-visible{outline:2px solid #fff}</style><nav aria-label="Worlds"><a href="${go(-1)}" aria-label="Previous world">‹</a><a href="/#${slug}" aria-label="All worlds">${String(i + 1).padStart(2, '0')}/${n}</a><a href="${go(1)}" aria-label="Next world">›</a></nav>`;
  document.body.append(host);
  addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey || /input|textarea/i.test(e.target.tagName)) return; if (e.key === '[') location = go(-1); if (e.key === ']') location = go(1); if (e.key === 'Escape' && !e.defaultPrevented) location = '/#' + slug; });
}
