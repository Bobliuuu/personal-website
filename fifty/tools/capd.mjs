// Capture service for a Mac mini, started by a macq row. One headless browser, two pages at a time, jobs from ~/fifty-spool.
import puppeteer from 'puppeteer-core'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn, execSync } from 'node:child_process'; import { shot, clip } from './capture.mjs';
process.chdir(path.join(os.homedir(), 'fifty'));
if (!/mini/i.test(os.hostname()) && !/mini/i.test(execSync('scutil --get ComputerName').toString())) { console.error('This only runs on a Mac mini.'); process.exit(2); }
const S = path.join(os.homedir(), 'fifty-spool'), LANES = 3, IDLE = 12 * 60e3; for (const d of ['in', 'out']) fs.mkdirSync(`${S}/${d}`, { recursive: true }); fs.rmSync(S + '/quit', { force: true });
const exe = execSync('find ~/fifty-chrome -name chrome-headless-shell -type f | head -1', { shell: '/bin/bash' }).toString().trim();
const web = spawn(process.execPath, ['tools/serve.mjs', '5050'], { stdio: 'ignore' }); process.on('exit', () => web.kill()); for (const s of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(s, () => process.exit(0));
let b; const start = async () => (b = await puppeteer.launch({ executablePath: exe, headless: 'shell', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--hide-scrollbars', '--mute-audio', '--no-first-run', '--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding'] })); await start();
let busy = 0, last = Date.now(), n = 0; setInterval(() => fs.writeFileSync(S + '/alive', String(Date.now())), 2000);
const limit = (f, ms) => { let t; return Promise.race([f, new Promise((_, j) => (t = setTimeout(() => j(new Error(`capture passed ${ms / 1000} s`)), ms)))]).finally(() => clearTimeout(t)); };
for (;;) {
  const quit = fs.existsSync(S + '/quit'); if ((quit || Date.now() - last > IDLE) && !busy) break;
  const f = !quit && busy < LANES && fs.readdirSync(S + '/in').filter(x => x.endsWith('.json')).sort()[0];
  if (f) { const j = JSON.parse(fs.readFileSync(`${S}/in/${f}`)), out = `${S}/out/${j.id}`; fs.unlinkSync(`${S}/in/${f}`); fs.mkdirSync(out, { recursive: true }); busy++; n++; const L = [], log = s => L.push(s);
    (async () => { try { if (!b.connected) await start(); await limit((j.kind === 'clip' ? clip : shot)(b, j.slug, j.o, out, log), j.kind === 'clip' ? 420e3 : 240e3); } catch (e) { L.push('[harness] ' + e.message, 'PROBLEMS: harness'); } fs.writeFileSync(out + '/log.txt', L.join('\n') + '\n'); fs.writeFileSync(out + '/done', ''); busy--; last = Date.now(); })(); continue; }
  await new Promise(r => setTimeout(r, 300));
}
await b.close().catch(() => {}); fs.rmSync(S + '/alive', { force: true }); console.log(`captures: ${n}`); fs.writeFileSync((process.env.MACQ_OUT || S) + '/captures.txt', String(n)); process.exit(0);
