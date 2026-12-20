// node tools/clip.mjs <slug,slug|all> [--p .02,.3,.55,.85]  -> media/<slug>.jpg + media/<slug>.mp4, recorded on a Mac mini. Stops come from media/shots.json.
import fs from 'node:fs'; import { run } from './remote.mjs'; import { worlds } from '../worlds.js';
const a = process.argv.slice(2), i = a.indexOf('--p'), picks = fs.existsSync('media/shots.json') ? JSON.parse(fs.readFileSync('media/shots.json')) : {};
const q = (a[0] === 'all' ? worlds.map(w => w.slug) : a[0].split(',')).filter(s => fs.existsSync(`worlds/${s}/index.html`));
await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) { const s = q.shift(); const { log } = await run('clip', s, { p: i >= 0 ? a[i + 1].split(',').map(Number) : picks[s] || [0, .3, .56, .84], settle: { 'drone-show': 170, 'never-ending-stair': 100 }[s] }, 'media').catch(e => ({ log: 'FAIL ' + e.message })); console.log(s, log.trim().split('\n').slice(0, 3).join(' | ')); } })); process.exit(0);
