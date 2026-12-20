// The capture routines. They take a browser that already exists; only tools/capd.mjs (on a Mac mini) ever launches one.
import fs from 'node:fs'; import os from 'node:os'; import { spawn, execFileSync } from 'node:child_process';
const base = 'http://localhost:5050', ffmpeg = os.homedir() + '/fifty/bin/ffmpeg', wait = ms => new Promise(r => setTimeout(r, ms));
async function open(b, slug, o, say, init) {
  const ctx = await b.createBrowserContext(), p = await ctx.newPage(); await p.setViewport({ width: o.W, height: o.H, deviceScaleFactor: o.mobile ? 2 : 1, isMobile: !!o.mobile, hasTouch: !!o.mobile });
  if (o.reduced) await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  p.on('console', m => { if (['error', 'warn'].includes(m.type()) && !/GPU stall due to ReadPixels/.test(m.text())) say(`[${m.type()}] ${m.text()}`); }); p.on('pageerror', e => say('[exception] ' + (e.stack || e))); p.on('error', e => say('[crash] ' + e.message));
  p.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) say(`[${r.status()}] ${r.url()}`); }); p.on('request', r => { if (!r.url().startsWith(base) && !/^(data|blob|about)/.test(r.url())) say('[external request] ' + r.url()); }); p.on('dialog', d => d.dismiss());
  if (init) await p.evaluateOnNewDocument(init);
  const t0 = Date.now(); await p.goto(`${base}/worlds/${slug}/?bare`, { waitUntil: 'load', timeout: 60000 }); const ok = await p.waitForSelector('html[data-ready]', { timeout: 60000 }).then(() => 1, () => 0); if (!ok) say('[harness] ready() was never called');
  return { ctx, p, ms: Date.now() - t0 };
}
export async function shot(b, slug, o, out, log) {
  let bad = 0; const seen = new Set(), say = s => { if (!seen.has(s)) { seen.add(s); bad++; log(s.slice(0, 1200)); } };
  const { ctx, p, ms } = await open(b, slug, o, say); log(`ready in ${ms} ms`);
  try {
    if (o.eval) log('eval: ' + JSON.stringify(await p.evaluate(o.eval)));
    const files = [], fps = [];
    for (const [i, q] of o.at.entries()) {
      await p.evaluate(q => { const r = document.documentElement; r.style.scrollBehavior = 'auto'; scrollTo(0, q * (r.scrollHeight - innerHeight)); }, q); await wait(o.settle);
      fps.push(await p.evaluate(() => new Promise(r => { let n = 0, s = performance.now(); const f = t => { n++; t - s > 700 ? r(Math.round(n * 1000 / (t - s))) : requestAnimationFrame(f); }; requestAnimationFrame(f); })));
      for (const d of o.drag || []) { await p.mouse.move(d[0] * o.W, d[1] * o.H); await p.mouse.down(); for (let k = 1; k <= 24; k++) { await p.mouse.move((d[0] + (d[2] - d[0]) * k / 24) * o.W, (d[1] + (d[3] - d[1]) * k / 24) * o.H); await wait(16); } if (!o.hold) await p.mouse.up(); await wait(300); }
      for (const c of o.clicks || []) { if (/^[\d.]+:[\d.]+$/.test(c)) { const [x, y] = c.split(':').map(Number); await p.mouse.click(x * o.W, y * o.H); } else await p.click(c).catch(e => say('[click] ' + c + ' ' + e.message)); await wait(700); }
      const f = `${out}/${String(i).padStart(2, '0')}-${q}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 86 }); files.push(f); if (o.hold) await p.mouse.up();
    }
    const info = await p.evaluate(() => ({ height: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText.length, links: document.links.length, canvases: document.querySelectorAll('canvas').length }));
    log(`fps at each stop ${fps.join(' ')} | ${JSON.stringify(info)}`); if (info.overflowX > 1) say(`[layout] horizontal overflow ${info.overflowX}px`);
    if (files.length > 1) { const cols = o.mobile ? Math.min(6, files.length) : 3, tw = o.mobile ? 300 : 640; execFileSync(ffmpeg, ['-v', 'error', '-y', ...files.flatMap(f => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}]scale=${tw}:-2[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${files.length}:fill=black:layout=` + files.map((_, i) => { const c = i % cols, r = Math.floor(i / cols); return (c ? Array(c).fill('w0').join('+') : '0') + '_' + (r ? Array(r).fill('h0').join('+') : '0'); }).join('|'), '-q:v', '4', out + '/sheet.jpg']); }
    log(bad ? `PROBLEMS: ${bad}` : 'clean');
  } finally { await ctx.close().catch(() => {}); }
}
// Four-shot silent trailer. Time is virtual once the world is ready, so clips are smooth on a busy machine.
export async function clip(b, slug, o, out, log) {
  const FPS = 30, SHOT = 1.6, { ctx, p } = await open(b, slug, { W: 1280, H: 800 }, s => log(s.slice(0, 300)), () => { const raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window), now = performance.now.bind(performance), dn = Date.now; let on = false, vt = 0, d0 = 0, q = new Map(), id = 1e9;
    window.requestAnimationFrame = f => { if (!on) return raf(t => on ? q.set(id++, f) : f(t)); q.set(id, f); return id++; }; window.cancelAnimationFrame = i => q.delete(i) || caf(i); performance.now = () => on ? vt : now(); Date.now = () => on ? d0 + vt : dn(); window.__go = () => { vt = now(); d0 = dn() - vt; on = true; };
    window.__step = ms => new Promise(r => raf(() => { vt += ms; for (const x of document.getAnimations()) { if (x.playState === 'running') x.pause(); try { x.currentTime += ms; } catch {} } const c = [...q.values()]; q.clear(); for (const f of c) try { f(vt); } catch (e) { console.error(e); } raf(() => r()); })); });
  try {
    await wait(5000); await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; __go(); });
    const ff = spawn(ffmpeg, ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=960:600:flags=lanczos', '-c:v', 'libx264', '-crf', '26', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `${out}/${slug}.mp4`], { stdio: ['pipe', 'ignore', 'ignore'] });
    const step = (q, ms) => p.evaluate(async (q, ms) => { scrollTo(0, q * (document.documentElement.scrollHeight - innerHeight)); dispatchEvent(new Event('scroll')); await __step(ms); }, q, ms);
    for (const [k, c] of o.p.entries()) { for (let i = 0; i < (o.settle || 70); i++) await step(c, 33); for (let i = 0; i < SHOT * FPS; i++) { await step(Math.min(1, c + .012 * i / (SHOT * FPS)), 1000 / FPS); const img = await p.screenshot({ type: 'jpeg', quality: 92, optimizeForSpeed: true }); if (!k && i === 10) fs.writeFileSync(`${out}/${slug}.big.jpg`, img); if (!ff.stdin.write(img)) await new Promise(r => ff.stdin.once('drain', r)); } }
    ff.stdin.end(); await new Promise((r, j) => ff.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r())); execFileSync(ffmpeg, ['-v', 'error', '-y', '-i', `${out}/${slug}.big.jpg`, '-vf', 'scale=960:-2:flags=lanczos', '-q:v', '3', `${out}/${slug}.jpg`]); fs.unlinkSync(`${out}/${slug}.big.jpg`); log(`clip ${(fs.statSync(`${out}/${slug}.mp4`).size / 1e6).toFixed(2)} MB`);
  } finally { await ctx.close().catch(() => {}); }
}
