// See a world the way a visitor does. The browser runs on a Mac mini; this machine only receives the pictures.
// node tools/shot.mjs <slug> [--at 0,.25,.5] [--size 1440x900] [--mobile] [--reduced] [--settle 1800] [--eval "js"]
//   [--clicks "sel,x:y"]  click selectors or points (0..1 of the viewport) at every stop   [--drag "x0:y0:x1:y1" [--hold]]  press, drag, (keep held for the picture)
import fs from 'node:fs'; import path from 'node:path'; import { run } from './remote.mjs';
const a = process.argv.slice(2), slug = a[0], opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : (a[i + 1]?.startsWith('--') || a[i + 1] === undefined ? true : a[i + 1]); };
if (!slug || !fs.existsSync(`worlds/${slug}/index.html`)) { console.error('no such world: ' + slug); process.exit(1); }
const mobile = !!opt('mobile', false), [W, H] = opt('size', mobile ? '390x844' : '1440x900').split('x').map(Number), list = v => typeof v === 'string' ? v.split(',').filter(Boolean) : [];
const o = { W, H, mobile, reduced: !!opt('reduced', false), settle: +opt('settle', 1800), at: String(opt('at', '0,.12,.25,.37,.5,.62,.75,.87,1')).split(',').map(Number), clicks: list(opt('clicks')), drag: list(opt('drag')).map(d => d.split(':').map(Number)), hold: !!opt('hold', false) }; if (typeof opt('eval') === 'string') o.eval = opt('eval');
const out = `.shots/${slug}${mobile ? '-m' : ''}`; fs.rmSync(out, { recursive: true, force: true });
const { log, h } = await run('shot', slug, o, out); console.log(log.trim()); if (fs.existsSync(out + '/sheet.jpg')) console.log('sheet', path.resolve(out, 'sheet.jpg')); console.log('frames', path.resolve(out), `(captured on ${h})`); process.exit(0);
