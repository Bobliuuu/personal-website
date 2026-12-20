// node tools/clip.mjs <slug|all> [--p .02,.3,.55,.85]  -> media/<slug>.jpg + media/<slug>.mp4 (four-shot silent trailer)
// Time is virtual once the world is ready, so clips are smooth no matter how busy the machine is.
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import { spawn } from 'node:child_process'; import { acquire } from './slot.mjs'; import { worlds } from '../worlds.js';
const a = process.argv.slice(2), arg = k => { const i = a.indexOf('--' + k); return i < 0 ? null : a[i + 1]; }, picks = fs.existsSync('media/shots.json') ? JSON.parse(fs.readFileSync('media/shots.json')) : {};
const W = 1280, H = 800, FPS = 30, SHOT = 1.6, base = 'http://localhost:5050';
const todo = (a[0] === 'all' ? worlds.map(w => w.slug) : a[0].split(',')).filter(s => fs.existsSync(`worlds/${s}/index.html`));
async function one(slug) {
  const release = await acquire(5), b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--no-first-run'], defaultViewport: { width: W, height: H, deviceScaleFactor: 1 } });
  try {
    const p = await b.newPage();
    await p.evaluateOnNewDocument(() => { const raf = requestAnimationFrame.bind(window), caf = cancelAnimationFrame.bind(window), now = performance.now.bind(performance), dn = Date.now; let on = false, vt = 0, d0 = 0, q = new Map(), id = 1e9;
      window.requestAnimationFrame = f => { if (!on) return raf(t => on ? q.set(id++, f) : f(t)); q.set(id, f); return id++; }; window.cancelAnimationFrame = i => q.delete(i) || caf(i); performance.now = () => on ? vt : now(); Date.now = () => on ? d0 + vt : dn();
      window.__go = () => { vt = now(); d0 = dn() - vt; on = true; };
      window.__step = ms => new Promise(r => raf(() => { vt += ms; for (const x of document.getAnimations()) { if (x.playState === 'running') x.pause(); try { x.currentTime += ms; } catch {} } const c = [...q.values()]; q.clear(); for (const f of c) try { f(vt); } catch (e) { console.error(e); } raf(() => r()); })); });
    await p.goto(`${base}/worlds/${slug}/?bare`, { waitUntil: 'load', timeout: 60000 }); await p.waitForSelector('html[data-ready]', { timeout: 60000 }); await new Promise(r => setTimeout(r, 2200)); await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; __go(); });
    const ps = (arg('p')?.split(',').map(Number)) || picks[slug] || [0, .3, .56, .84], ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', FPS, '-c:v', 'mjpeg', '-i', '-', '-vf', 'scale=960:600:flags=lanczos', '-c:v', 'libx264', '-crf', '25', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', `media/${slug}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] });
    const step = (q, ms) => p.evaluate(async (q, ms) => { scrollTo(0, q * (document.documentElement.scrollHeight - innerHeight)); dispatchEvent(new Event('scroll')); await __step(ms); }, q, ms);
    for (const [k, c] of ps.entries()) { for (let i = 0; i < 60; i++) await step(c, 33); for (let i = 0; i < SHOT * FPS; i++) { await step(Math.min(1, c + .012 * i / (SHOT * FPS)), 1000 / FPS); const img = await p.screenshot({ type: 'jpeg', quality: 93, optimizeForSpeed: true }); if (!k && i === 10) fs.writeFileSync(`media/${slug}.tmp.jpg`, img); if (!ff.stdin.write(img)) await new Promise(r => ff.stdin.once('drain', r)); } }
    ff.stdin.end(); await new Promise((r, j) => ff.on('close', c => c ? j(new Error('ffmpeg ' + c)) : r()));
    await new Promise(r => spawn('ffmpeg', ['-v', 'error', '-y', '-i', `media/${slug}.tmp.jpg`, '-vf', 'scale=960:-2:flags=lanczos', '-q:v', '3', `media/${slug}.jpg`]).on('close', r)); fs.unlinkSync(`media/${slug}.tmp.jpg`); console.log('ok', slug, (fs.statSync(`media/${slug}.mp4`).size / 1e6).toFixed(2) + ' MB');
  } catch (e) { console.log('FAIL', slug, e.message); process.exitCode = 1; } finally { await b.close(); release(); }
}
const q = [...todo]; await Promise.all(Array.from({ length: 3 }, async () => { while (q.length) await one(q.shift()); }));
