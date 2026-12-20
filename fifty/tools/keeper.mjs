// The one process that talks to the Mac minis: node tools/keeper.mjs (run from fifty/).
// Each mini serves captures from a macq row at priority 800: above background benchmarks, below skydive (900). When skydive queues, the row steps aside.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { promisify } from 'node:util'; import { execFile } from 'node:child_process';
const x = promisify(execFile), HOSTS = { mini: 'jerry@100.94.63.70', pro: 'jerryzhu@100.71.5.47' }, Q = path.resolve('.shots/.q'), R = path.resolve('.shots/.r'), sleep = ms => new Promise(r => setTimeout(r, ms)), KEEP = 6, OPT = { maxBuffer: 1 << 26, timeout: 90e3 };
const mux = ['-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-o', 'ControlMaster=auto', '-o', 'ControlPath=/tmp/fk-%C', '-o', 'ControlPersist=20m'], key = ['-i', os.homedir() + '/.ssh/id_ed25519_main', '-J', 'pb-demo'];
const on = (h, cmd) => x('ssh', [...mux, ...key, HOSTS[h], cmd], OPT).then(r => r.stdout), q = cmd => x('ssh', [...mux, 'pb-demo', cmd], OPT).then(r => r.stdout), rs = a => x('rsync', ['-az', '-e', ['ssh', ...mux, ...key].join(' '), ...a], OPT), say = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);
fs.mkdirSync(Q, { recursive: true }); fs.mkdirSync(R, { recursive: true }); const sent = new Map(), first0 = Date.now();
const waiting = () => fs.readdirSync(Q).filter(f => f.endsWith('.json')).map(f => JSON.parse(fs.readFileSync(`${Q}/${f}`))).sort((a, b) => a.t - b.t);
async function rows() {
  const all = JSON.parse(await q('~/.local/bin/macq list --json')), live = all.filter(r => ['queued', 'running'].includes(r.status));
  for (const h in HOSTS) {
    const mine = live.filter(r => r.host === h && r.name.startsWith('fifty-capture')), first = live.some(r => r.host === h && r.status === 'queued' && r.prio > 800), run = mine.find(r => r.status === 'running');
    if (first && run) { say(h, 'stepping aside for skydive'); await on(h, 'touch fifty-spool/quit'); }
    const bad = all.filter(r => r.host === h && r.name.startsWith('fifty-capture') && r.ended * 1000 > first0 && ['done', 'failed'].includes(r.status)).slice(-2); if (bad.length === 2 && bad.every(r => r.status === 'failed')) { say(h, 'STOPPED: two rows failed in a row'); continue; }
    if (waiting().length && !mine.some(r => r.status === 'queued') && (first || !run)) say((await q(`~/.local/bin/macq submit --name fifty-capture-${h}-${Math.floor(Date.now() / 1000)} --hosts ${h} --ram 8 --hours 3 --prio 800 --why 'website screenshots for jerry, moved off the laptop on request 2026-12-19; yields to skydive' -- /opt/homebrew/bin/node /Users/${HOSTS[h].split('@')[0]}/fifty/tools/capd.mjs`)).trim());
  }
}
async function serve(h) {
  for (;;) {
    try {
      const [age, quit, ...done] = (await on(h, 'echo $(( $(date +%s) - $(stat -f %m fifty-spool/alive 2>/dev/null || echo 0) )); ls fifty-spool/quit 2>/dev/null | wc -l; cd fifty-spool/out && ls -d */done 2>/dev/null; true')).trim().split(/\s+/), up = +age < 12 && !+quit;
      for (const d of done) { const id = d.split('/')[0]; if (sent.get(id) !== h) continue; await rs([`${HOSTS[h]}:fifty-spool/out/${id}/`, `${R}/${id}/`, '--exclude', 'done']); fs.rmSync(`${Q}/${id}.json`, { force: true }); fs.writeFileSync(`${R}/${id}/done`, h); await on(h, `rm -rf fifty-spool/out/${id}`); sent.delete(id); say(h, 'done', id); }
      if (+age > 30) for (const [id, w] of sent) if (w === h) { await on(h, `rm -rf fifty-spool/in/*-${id}.json fifty-spool/out/${id}`); sent.delete(id); }
      if (up) for (const j of waiting()) { if ([...sent.values()].filter(w => w === h).length >= KEEP) break; if (sent.has(j.id)) continue; sent.set(j.id, h); try { await rs(['-R', `worlds/${j.slug}`, 'fonts', 'shared', 'worlds.js', `${HOSTS[h]}:fifty/`]); await on(h, `rm -rf fifty-spool/out/${j.id}; cat > fifty-spool/in/.${j.id} <<'J'\n${JSON.stringify(j)}\nJ\nmv fifty-spool/in/.${j.id} fifty-spool/in/${String(j.t)}-${j.id}.json`); } catch (e) { sent.delete(j.id); throw e; } }
    } catch (e) { say(h, 'error', String(e.stderr || e.message).slice(0, 200)); await sleep(5000); }
    await sleep(1500);
  }
}
for (const h in HOSTS) serve(h); for (;;) { await rows().catch(e => say('queue error', String(e.stderr || e.message).slice(0, 200))); await sleep(20e3); }
