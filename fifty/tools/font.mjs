// node tools/font.mjs fraunces [more ids]  -> fonts/<id>/*.woff2 + fonts/<id>/font.css  (Fontsource ids, open licences)
import { execFileSync } from 'node:child_process'; import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
for (const id of process.argv.slice(2)) {
  if (fs.existsSync(`fonts/${id}/font.css`) && fs.readFileSync(`fonts/${id}/font.css`, 'utf8').includes('src:')) { console.log('have', id, fs.readdirSync('fonts/' + id).join(' ')); continue; }
  let done = false;
  for (const pkg of [`@fontsource-variable/${id}`, `@fontsource/${id}`]) {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'font-'));
    try { execFileSync('npm', ['pack', pkg, '--silent'], { cwd: d, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { continue; }
    execFileSync('tar', ['xf', fs.readdirSync(d)[0]], { cwd: d });
    const files = d + '/package/files/', variable = pkg.includes('variable'), all = fs.readdirSync(files).filter(f => /-latin-/.test(f) && !/latin-ext/.test(f) && f.endsWith('.woff2'));
    const keep = variable ? ([/-full-/, /-standard-/, /-wght-/, /./].map(r => all.filter(f => r.test(f))).find(l => l.length) || []) : all;
    fs.mkdirSync('fonts/' + id, { recursive: true });
    const name = JSON.parse(fs.readFileSync(d + '/package/metadata.json')).family; let css = `/* ${name}: see fonts/${id}/LICENSE */\n`;
    for (const f of keep) { fs.copyFileSync(files + f, `fonts/${id}/${f}`); const w = variable ? '100 900' : f.match(/-(\d{3})-/)[1]; css += `@font-face{font-family:"${name}";font-style:${/italic/.test(f) ? 'italic' : 'normal'};font-weight:${w};font-display:block;src:url(/fonts/${id}/${f}) format("woff2")}\n`; }
    if (fs.existsSync(d + '/package/LICENSE')) fs.copyFileSync(d + '/package/LICENSE', `fonts/${id}/LICENSE`);
    fs.writeFileSync(`fonts/${id}/font.css`, css); console.log(css); done = true; break;
  }
  if (!done) { console.error('NOT FOUND', id); process.exitCode = 1; }
}
