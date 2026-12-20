// See a world the way a visitor does.
// node tools/shot.mjs <slug> [--at 0,.25,.5,.75,1] [--size 1440x900] [--mobile] [--settle 1800] [--one] [--eval "js"] [--clicks "sel1,sel2"]
// Writes .shots/<slug>/sheet.jpg (contact sheet) and full frames; prints errors, fps, overflow, DOM text size.
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { acquire } from './slot.mjs';
const a = process.argv.slice(2), slug = a[0], opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : (a[i + 1]?.startsWith('--') || a[i + 1] === undefined ? true : a[i + 1]); };
const mobile = !!opt('mobile', false), [W, H] = (opt('size', mobile ? '390x844' : '1440x900')).split('x').map(Number), at = String(opt('at', '0,.12,.25,.37,.5,.62,.75,.87,1')).split(',').map(Number), settle = +opt('settle', 1800), base = process.env.BASE || 'http://localhost:5050';
const out = `.shots/${slug}${mobile ? '-m' : ''}`; fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const release = await acquire(3);
const b = await puppeteer.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--enable-unsafe-webgpu', '--no-first-run'], defaultViewport: { width: W, height: H, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile } });
let bad = 0;
try {
  const p = await b.newPage(), seen = new Set(), say = s => { if (!seen.has(s)) { seen.add(s); bad++; console.log(s.slice(0, 1200)); } };
  p.on('console', m => { if (['error', 'warn'].includes(m.type()) && !/GPU stall due to ReadPixels/.test(m.text())) say(`[${m.type()}] ${m.text()}`); }); p.on('pageerror', e => say('[exception] ' + (e.stack || e)));
  p.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) say(`[${r.status()}] ${r.url()}`); }); p.on('request', r => { if (!r.url().startsWith(base) && !/^(data|blob|about)/.test(r.url())) say('[external request] ' + r.url()); });
  const t0 = Date.now(); await p.goto(`${base}/worlds/${slug}/?bare`, { waitUntil: 'load', timeout: 60000 });
  await p.waitForSelector('html[data-ready]', { timeout: 45000 }).then(() => console.log(`ready in ${Date.now() - t0} ms`), () => say('[harness] ready() was never called'));
  if (opt('eval')) console.log('eval:', JSON.stringify(await p.evaluate(opt('eval'))));
  const files = [], fps = [];
  for (const [i, q] of at.entries()) {
    await p.evaluate(q => { const r = document.documentElement; r.style.scrollBehavior = 'auto'; scrollTo(0, q * (r.scrollHeight - innerHeight)); }, q);
    await new Promise(r => setTimeout(r, settle));
    fps.push(await p.evaluate(() => new Promise(r => { let n = 0, s = performance.now(); const f = t => { n++; t - s > 700 ? r(Math.round(n * 1000 / (t - s))) : requestAnimationFrame(f); }; requestAnimationFrame(f); })));
    for (const sel of String(opt('clicks', '') || '').split(',').filter(Boolean)) { await p.click(sel).catch(e => say('[click] ' + sel + ' ' + e.message)); await new Promise(r => setTimeout(r, 700)); }
    const f = `${out}/${String(i).padStart(2, '0')}-${q}.jpg`; await p.screenshot({ path: f, type: 'jpeg', quality: 86 }); files.push(f);
  }
  const info = await p.evaluate(() => ({ height: document.documentElement.scrollHeight, overflowX: document.documentElement.scrollWidth - innerWidth, text: document.body.innerText.length, links: document.links.length, canvases: document.querySelectorAll('canvas').length }));
  console.log('fps at each stop', fps.join(' '), '|', JSON.stringify(info)); if (info.overflowX > 1) say(`[layout] horizontal overflow ${info.overflowX}px`);
  if (files.length > 1) { const cols = mobile ? Math.min(6, files.length) : 3, tw = mobile ? 300 : 640; execFileSync('ffmpeg', ['-v', 'error', '-y', ...files.flatMap(f => ['-i', f]), '-filter_complex', files.map((_, i) => `[${i}]scale=${tw}:-2[s${i}]`).join(';') + ';' + files.map((_, i) => `[s${i}]`).join('') + `xstack=inputs=${files.length}:fill=black:layout=` + files.map((_, i) => { const c = i % cols, r = Math.floor(i / cols); return (c ? Array(c).fill('w0').join('+') : '0') + '_' + (r ? Array(r).fill('h0').join('+') : '0'); }).join('|'), '-q:v', '4', out + '/sheet.jpg']); console.log('sheet', path.resolve(out, 'sheet.jpg')); }
  console.log('frames', path.resolve(out)); console.log(bad ? `PROBLEMS: ${bad}` : 'clean');
} finally { await b.close(); release(); }
