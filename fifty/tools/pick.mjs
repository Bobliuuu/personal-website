// node tools/pick.mjs slug=0,.3,.5,.9 ... : remember trailer stops, best still first
import fs from 'node:fs'; const f = 'media/shots.json', s = JSON.parse(fs.readFileSync(f)); for (const a of process.argv.slice(2)) { const [k, v] = a.split('='); s[k] = v.split(',').map(Number); } fs.writeFileSync(f, '{\n' + Object.entries(s).map(([k, v]) => `"${k}":${JSON.stringify(v)}`).join(',\n') + '\n}\n');
