// Runs captures on the Mac minis. Nothing here opens a browser on this machine.
// Each mini serves captures from a macq row at priority 800: above background benchmarks, below skydive (900), and it steps aside when skydive is waiting.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { promisify } from 'node:util'; import { execFile } from 'node:child_process';
const x = promisify(execFile), HOSTS = { mini: 'jerry@100.94.63.70', pro: 'jerryzhu@100.71.5.47' }, sleep = ms => new Promise(r => setTimeout(r, ms));
const mux = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-o', 'ControlMaster=auto', '-o', 'ControlPath=/tmp/fifty-%C', '-o', 'ControlPersist=20m'], key = ['-i', os.homedir() + '/.ssh/id_ed25519_main', '-J', 'pb-demo'];
export const on = (h, cmd) => x('ssh', [...mux, ...key, HOSTS[h], cmd], { maxBuffer: 1 << 26 }).then(r => r.stdout); const q = cmd => x('ssh', [...mux, 'pb-demo', cmd], { maxBuffer: 1 << 26 }).then(r => r.stdout);
export const sync = (h, what, del) => x('rsync', ['-aRz', ...(del ? ['--delete'] : []), '--exclude', '.DS_Store', '-e', ['ssh', ...mux, ...key].join(' '), ...what, `${HOSTS[h]}:fifty/`]);
const alive = h => on(h, 'echo $(( $(date +%s) - $(stat -f %m fifty-spool/alive 2>/dev/null || echo 0) )) $(ls fifty-spool/in 2>/dev/null | wc -l) $(ls fifty-spool/quit 2>/dev/null | wc -l)').then(s => { const [a, n, k] = s.trim().split(/\s+/).map(Number); return { h, up: a < 12 && !k, n }; }, () => ({ h, up: false, n: 99, gone: true }));
async function tend() { // keep one row per mini in the queue, and make way for skydive
  const lock = os.tmpdir() + '/fifty-tend-lock'; try { if (Date.now() - fs.statSync(lock).mtimeMs < 45e3) return; fs.rmdirSync(lock); } catch {} try { fs.mkdirSync(lock); } catch { return; } // mkdir is atomic: one client tends at a time
  const all = JSON.parse(await q('~/.local/bin/macq list --json')), rows = all.filter(r => ['queued', 'running'].includes(r.status));
  for (const h in HOSTS) { const mine = rows.filter(r => r.host === h && r.name === 'fifty-capture'), first = rows.some(r => r.host === h && r.status === 'queued' && r.prio > 800);
    if (first && mine.some(r => r.status === 'running')) await on(h, 'touch fifty-spool/quit').catch(() => {});
    if (fs.existsSync('.shots/STOP-' + h)) continue; const past = all.filter(r => r.host === h && r.name === 'fifty-capture' && +String(r.id).replace('m', '') > 3690 && ['done', 'failed'].includes(r.status)).slice(-2); if (past.length === 2 && past.every(r => r.status === 'failed')) { fs.writeFileSync('.shots/STOP-' + h, 'two failed rows in a row'); continue; }
    if (!mine.some(r => r.status === 'queued') && (first || !mine.length)) await q(`~/.local/bin/macq submit --name fifty-capture --hosts ${h} --ram 8 --hours 3 --prio 800 --why 'website screenshots for jerry, moved off the laptop on request 2026-12-19; yields to skydive' -- /opt/homebrew/bin/node /Users/${HOSTS[h].split('@')[0]}/fifty/tools/capd.mjs`); }
}
export async function run(kind, slug, o, dest) {
  const id = `${Date.now()}-${process.pid}-${slug}`, t0 = Date.now(); let told = false, h;
  for (;;) { await tend().catch(() => {}); const a = (await Promise.all(Object.keys(HOSTS).map(alive))).filter(s => s.up).sort((p, r) => p.n - r.n)[0]; if (a) { h = a.h; break; } if (!told) { console.log('waiting for a turn on a Mac mini (skydive goes first)...'); told = true; } if (Date.now() - t0 > 540e3) { console.log('STILL QUEUED after 9 min: no mini is free yet. Run the same command again to keep waiting.'); process.exit(4); } await sleep(8000); }
  await sync(h, [`worlds/${slug}`, 'fonts', 'shared', 'worlds.js'], false);
  await on(h, `cat > fifty-spool/in/.${id} <<'J'\n${JSON.stringify({ id, kind, slug, o })}\nJ\nmv fifty-spool/in/.${id} fifty-spool/in/${id}.json`);
  for (;;) { const s = await on(h, `for i in $(seq 60); do [ -f fifty-spool/out/${id}/done ] && echo yes && break; sleep .5; done`).catch(() => ''); if (/yes/.test(s)) break; if (Date.now() - t0 > 570e3 && kind === 'shot') { console.log('STILL WAITING on ' + h + ' after 9.5 min (it may have stepped aside for skydive). Run again.'); await on(h, `rm -f fifty-spool/in/${id}.json`).catch(() => {}); process.exit(4); } await tend().catch(() => {}); }
  fs.mkdirSync(dest, { recursive: true }); await x('rsync', ['-az', '-e', ['ssh', ...mux, ...key].join(' '), `${HOSTS[h]}:fifty-spool/out/${id}/`, dest + '/']); await on(h, `rm -rf fifty-spool/out/${id}`); fs.rmSync(dest + '/done', { force: true });
  const log = fs.readFileSync(dest + '/log.txt', 'utf8'); fs.rmSync(dest + '/log.txt'); return { log, h };
}
