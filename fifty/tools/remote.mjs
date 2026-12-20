// A capture request is a file in .shots/.q; tools/keeper.mjs takes it to a Mac mini and brings the pictures back.
// Nothing here opens a browser on this machine. Asking again for the same capture keeps its place in line.
import fs from 'node:fs'; import crypto from 'node:crypto'; import path from 'node:path';
const Q = path.resolve('.shots/.q'), R = path.resolve('.shots/.r'), sleep = ms => new Promise(r => setTimeout(r, ms));
export async function run(kind, slug, o, dest) {
  fs.mkdirSync(Q, { recursive: true }); fs.mkdirSync(R, { recursive: true });
  const id = slug + '-' + crypto.createHash('sha1').update(JSON.stringify([kind, slug, o])).digest('hex').slice(0, 10), f = `${Q}/${id}.json`, out = `${R}/${id}`, t0 = Date.now();
  // a result that landed while nobody was waiting counts only if the world has not changed since it was taken
  const changed = Math.max(...fs.readdirSync(`worlds/${slug}`, { recursive: true }).map(x => fs.statSync(`worlds/${slug}/${x}`).mtimeMs)); if (fs.existsSync(out + '/done') && fs.statSync(out + '/done').mtimeMs < changed + 5000) fs.rmSync(out, { recursive: true });
  if (!fs.existsSync(f) && !fs.existsSync(out + '/done')) { fs.writeFileSync(f + '.tmp', JSON.stringify({ id, kind, slug, o, t: t0 })); fs.renameSync(f + '.tmp', f); }
  let told = false; while (!fs.existsSync(out + '/done')) { if (!told && Date.now() - t0 > 20e3) { const all = fs.readdirSync(Q).filter(x => x.endsWith('.json')), ahead = all.filter(x => { try { return JSON.parse(fs.readFileSync(`${Q}/${x}`)).t < t0; } catch { return false; } }).length; console.log(`in line, ${ahead} ahead (skydive goes first on the minis)`); told = true; } if (Date.now() - t0 > 570e3 && kind === 'shot') { console.log('STILL IN LINE. Your place is kept: run the same command again to keep waiting.'); process.exit(4); } await sleep(700); }
  const log = fs.readFileSync(out + '/log.txt', 'utf8'), h = fs.readFileSync(out + '/done', 'utf8'); fs.mkdirSync(dest, { recursive: true }); for (const x of fs.readdirSync(out)) if (!['log.txt', 'done'].includes(x)) fs.copyFileSync(`${out}/${x}`, `${dest}/${x}`); fs.rmSync(out, { recursive: true }); return { log, h };
}
