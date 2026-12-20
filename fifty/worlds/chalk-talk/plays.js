import { content, h, smooth, lerp } from '/shared/kit.js';
import { Pen } from './pen.js';
const { profile: P, experience: X, featured, projects, awards, publications, links } = content;
const job = c => X.find(e => e.company === c), aw = i => awards.find(a => a.issuer.startsWith(i) || a.title.startsWith(i));
const ext = { target: '_blank', rel: 'noopener' };
const notes = (e, n, from = 0) => h('div.notes', h('h2', e.title), h('p.when', h('span.sr', e.company + '. '), e.date.join(' to ') + ', ' + e.location.split(' · ')[0]), ...e.points.slice(from, from + n).map(p => h('p', p)));
// tokens: marks that get up and run. pts = [time 0..1, x, y]
const run = (g, c, ...pts) => ({ g, c, pts });
const field = (p, x0, y0, x1, y1, ez, o = {}) => { p.line([[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0 - 6]], { w: 5, k: .35, ...o }); for (const e of ez) p.line(e, { w: 4, k: .35, ...o }); };
const tag = (p, s, x, y, size = 34, o = {}) => p.text(s, x, y, size, { f: 'd', c: 'y', ...o });

// every job page: where title, drawing and notes live, landscape and portrait
const place = {
  L: { title: [70, 150, 1], play: [760, 60, 1], notes: [74, 330, 620] },
  R: { title: [900, 150, 1], play: [40, 70, 1], notes: [904, 330, 620] },
  T: { title: [50, 170, .92], play: [66, 272, .95], notes: [54, 1030, 810] },
};
function jobPage({ side, play, title, sub, dom, seed }) {
  return tall => { const W = tall ? 900 : 1600, H = tall ? 1700 : 900, p = new Pen(W, H, seed), L = place[tall ? 'T' : side]; p.at(...L.title); p.block(title, 0, 0, 150, { sh: 'b', depth: 8 }); p.line([[4, 26], [p_w(title), 20]], { w: 5, c: 'y', k: .5 }); p.text(sub, 4, 78, 46, { c: 'y' }); p.at(...L.play); const toks = play(p) || []; const [ox, oy, s] = L.play;
    return { pen: p, dom: [pin(dom(), ...L.notes)], toks: toks.map(t => ({ ...t, s, pts: t.pts.map(q => [q[0], ox + q[1] * s, oy + q[2] * s]) })) }; };
}
const p_w = s => s.length * 52;
export const pin = (el, x, y, w) => { el.style.cssText += `left:${x}px;top:${y}px;width:${w}px`; return el; };
const loose = s => s; // coach's shorthand stays plain text

/* 1. vertical stack */
const vert = jobPage({ side: 'L', seed: 11, title: 'StackAdapt', sub: 'The play: vert stack', dom: () => notes(job('StackAdapt'), 4), play(p) {
  field(p, 150, 10, 690, 770, [[[150, 140], [690, 136]]]); p.text('END ZONE', 420, 92, 40, { align: 'center', c: 'w' });
  p.line([[425, 600], [425, 200]], { w: 3, c: 'b', dash: 2, k: .5 }); [215, 290, 365, 440].forEach((y, i) => { p.arc(412, y, 21); p.line([[458, y - 15], [486, y + 15]], { c: 'r', k: .4 }); p.line([[486, y - 15], [458, y + 15]], { c: 'r', k: .4 }); });
  p.line([[412, 515], [360, 470], [255, 380], [232, 250], [250, 112]], { curve: true, c: 'y', w: 6, head: 28 }); tag(p, 'break side!', 172, 560, 42, { rot: -.06 });
  p.line([[436, 690], [330, 640], [205, 470], [240, 130]], { curve: true, c: 'w', w: 3, dash: 3 }); p.line([[560, 690], [470, 694]], { c: 'b', w: 4, head: 18 }); p.text('dump', 548, 742, 34, { c: 'b' });
  tag(p, '35% less', 512, 226, 42, { rot: .05 }); tag(p, 'fetch latency', 510, 262, 31, { rot: .05 }); p.line([[522, 244], [500, 262], [300, 300]], { curve: true, c: 'y', w: 3, head: 16 });
  return [run('o', 'w', [0, 412, 515], [.2, 412, 515], [.35, 360, 470], [.55, 245, 330], [.75, 250, 100], [1, 250, 100]), run('x', 'r', [0, 472, 515], [.24, 472, 515], [.42, 400, 470], [.62, 300, 340], [.8, 316, 150], [1, 316, 150]), run('o', 'w', [0, 436, 690], [1, 436, 690]), run('x', 'r', [0, 480, 640], [.5, 490, 644], [1, 480, 640]), run('o', 'w', [0, 596, 690], [1, 590, 680]), run('d', 'y', [0, 400, 686], [.36, 400, 686], [.5, 240, 560], [.62, 205, 380], [.76, 226, 104], [1, 226, 104])]; } });

/* 2. horizontal stack */
const ho = jobPage({ side: 'R', seed: 12, title: 'Super.com', sub: 'The play: ho stack, four lanes', dom: () => notes(job('Super.com'), 3), play(p) {
  field(p, 20, 10, 790, 770, [[[20, 130], [790, 134]]]); p.text('WAREHOUSE', 405, 88, 44, { align: 'center' });
  for (const x of [212, 405, 598]) p.line([[x, 160], [x + 4, 520]], { c: 'b', w: 3, dash: 2, k: .4 });
  ['Estuary', 'Snowpipe', 'Airflow'].forEach((s, i) => { const x = [306, 500, 694][i]; p.line([[x, 330], [x - 10, 260], [x + 6, 150]], { curve: true, c: 'y', w: 6, head: 24 }); p.text(s, x, 426, 38, { align: 'center', c: 'y' }); });
  p.text('Fivetran', 116, 426, 38, { align: 'center', c: 'r' }); p.line([[48, 404], [190, 420]], { c: 'r', w: 6 }); p.line([[52, 424], [184, 400]], { c: 'r', w: 5 });
  p.line([[116, 360], [60, 470], [100, 560]], { curve: true, c: 'r', w: 4, head: 20 }); p.text('clear out', 46, 606, 34, { c: 'r' });
  p.line([[300, 660], [390, 690], [480, 660]], { curve: true, c: 'w', w: 3, dash: 3 }); tag(p, 'costs down 20%', 516, 600, 40, { rot: -.05 }); p.line([[552, 606], [520, 640], [432, 640]], { curve: true, c: 'y', w: 3, head: 14 });
  return [run('o', 'r', [0, 116, 350], [.2, 116, 350], [.5, 62, 470], [1, 100, 560]), run('o', 'w', [0, 306, 350], [.4, 306, 350], [.65, 300, 170], [1, 306, 90]), run('o', 'w', [0, 500, 350], [.3, 500, 350], [.55, 494, 170], [1, 500, 96]), run('o', 'w', [0, 694, 350], [.5, 694, 350], [.75, 690, 170], [1, 694, 90]), run('o', 'w', [0, 220, 668], [1, 220, 668]), run('o', 'w', [0, 405, 700], [1, 405, 690]), run('o', 'w', [0, 590, 668], [1, 590, 668]), run('d', 'y', [0, 240, 650], [.12, 240, 650], [.26, 405, 676], [.34, 405, 676], [.56, 480, 170], [.62, 494, 160], [1, 494, 78])]; } });

/* 3. the cup */
const cup = jobPage({ side: 'L', seed: 13, title: 'OPENLANE', sub: 'Defence: zone, hold the cup', dom: () => notes(job('OPENLANE'), 3), play(p) {
  field(p, 30, 10, 770, 770, [[[30, 126], [770, 122]]]); p.text('PRODUCTION', 400, 84, 44, { align: 'center' });
  p.arc(400, 640, 150, 130, Math.PI * 1.06, Math.PI * 1.94, { c: 'r', w: 7, twice: true }); p.text('the cup', 566, 700, 38, { c: 'r' }); p.line([[560, 688], [530, 650], [528, 610]], { curve: true, c: 'r', w: 3, head: 14 });
  p.arc(400, 350, 290, 60, Math.PI * 1.05, Math.PI * 1.95, { c: 'b', w: 4, dash: 3 }); p.text('wall: RBAC, Istio, Helm', 400, 400, 36, { align: 'center', c: 'b' });
  p.arc(400, 196, 60, 34, 0, 6.2, { c: 'b', w: 4 }); p.text('deep: Grafana, Splunk', 474, 208, 34, { c: 'b' });
  tag(p, '100+ critical incidents', 44, 476, 40, { rot: -.04 }); tag(p, 'in the cup, resolved', 48, 512, 34, { rot: -.04 }); p.line([[130, 530], [190, 650], [340, 660]], { curve: true, c: 'y', w: 4, head: 18 });
  const sw = [[0, 0], [.22, -120], [.5, 0], [.72, 120], [1, 0]], T = (g, c, x, y, k = 1, lag = 0, dy = 0) => run(g, c, ...sw.map(([t, d]) => [Math.min(1, t + (t > 0 && t < 1 ? lag : 0)), x + d * k, y + Math.abs(d) * dy]));
  return [T('x', 'r', 270, 570, 1, .05), T('x', 'r', 352, 516, 1, .04), T('x', 'r', 448, 516, 1, .04), T('x', 'r', 530, 570, 1, .05), T('x', 'r', 170, 316, .5, .1), T('x', 'r', 400, 292, .5, .1), T('x', 'r', 630, 316, .5, .1), run('o', 'w', [0, 400, 690], [1, 400, 690]), run('o', 'w', [0, 250, 700], [1, 250, 700]), run('o', 'w', [0, 550, 734], [1, 550, 734]), T('d', 'y', 400, 660, 1.2, 0, .12)]; } });

/* 4. the huck: side view, the whole width of the board */
const man = (p, x, y, s, pose, c = 'w') => { const q = pose.map(l => l.map(([a, b]) => [x + a * s, y + b * s])); p.arc(x + pose.h[0] * s, y + pose.h[1] * s, 17 * s, 19 * s, -1.2, 5.2, { c, w: 5, k: .5 }); q.forEach(l => p.line(l, { c, w: 6, curve: l.length > 2, k: .6 })); };
const THROW = Object.assign([[[0, -92], [-6, -60], [4, -20]], [[4, -20], [34, 8], [58, 52]], [[4, -20], [-22, 14], [-34, 54]], [[-2, -80], [-34, -66], [-52, -46]], [[-2, -80], [40, -72], [84, -62]]], { h: [4, -114] });
const LAY = Object.assign([[[0, 0], [-46, 12], [-92, 22]], [[-92, 22], [-140, 12], [-186, 26]], [[-92, 22], [-134, 34], [-178, 48]], [[-8, 2], [36, -14], [82, -24]], [[-8, 4], [24, 14], [52, 4]]], { h: [22, -6] });
const huck = tall => { const W = tall ? 900 : 1600, H = tall ? 1700 : 900, p = new Pen(W, H, 14), e = job('Aview International'), gy = tall ? 800 : 800;
  p.at(tall ? 50 : 70, tall ? 160 : 150, tall ? .92 : 1).block('Aview', 0, 0, 160, { sh: 'b', depth: 8 }); p.line([[4, 26], [280, 20]], { w: 5, c: 'y', k: .5 }); p.text('The play: just huck it', 4, 78, 46, { c: 'y' }); p.at(0, 0, 1);
  const a = tall ? [[150, 700], [250, 480], [450, 350], [640, 470], [700, 730]] : [[230, 700], [420, 400], [800, 262], [1190, 380], [1390, 730]];
  p.line([[30, gy], [W - 30, gy + 4]], { w: 5, k: .25 }); for (let i = 0; i < (tall ? 22 : 44); i++) { const x = 46 + i * 37; p.line([[x, gy + 4], [x + 5, gy - 8 - (i * 7 % 9)]], { w: 3, c: 'g', k: .5 }); }
  man(p, tall ? 96 : 160, gy - 54 * (tall ? .95 : 1.1), tall ? .95 : 1.1, THROW); p.line(a, { curve: true, c: 'y', w: 7, dash: 4, k: .9 }); p.line([a.at(-1), [a.at(-1)[0] + 3, a.at(-1)[1] + 8]], { c: 'y', w: 7, head: 30 });
  const S = tall ? [['video in', 170, 440, 'l'], ['dubbed, 30+ languages', 230, 310, 'l'], ['AI edit, review', 560, 360, 'l'], ['8× throughput', 600, 610, 'l']] : [['video in', 130, 470], ['dubbed: 30+ languages', 500, 232], ['AI edit, review', 985, 250], ['out the door,', 1300, 400]];
  S.forEach(([s, x, y], i) => p.text(`${i + 1}. ${s}`, x, y, tall ? 38 : 44, { c: i === 3 ? 'y' : 'w', w: i === 3 ? 1 : 0 })); if (!tall) p.text('8× throughput', 1330, 450, 48, { c: 'y', w: 1 });
  man(p, tall ? 640 : 1306, gy - (tall ? 52 : 58), tall ? .95 : 1.15, LAY, 'w'); p.line([[tall ? 560 : 1150, gy - 14], [tall ? 600 : 1210, gy - 22]], { c: 'w', w: 3 }); p.line([[tall ? 540 : 1126, gy - 34], [tall ? 586 : 1190, gy - 44]], { c: 'w', w: 3 });
  const n = 12, pts = []; for (let i = 0; i <= n; i++) { const u = i / n * (a.length - 1), k = Math.min(a.length - 2, Math.floor(u)), f = u - k, g = j => a[Math.max(0, Math.min(a.length - 1, j))]; pts.push([.12 + i / n * .68, ...[0, 1].map(m => { const [A, B, C, D] = [g(k - 1)[m], g(k)[m], g(k + 1)[m], g(k + 2)[m]]; return .5 * (2 * B + (C - A) * f + (2 * A - 5 * B + 4 * C - D) * f * f + (3 * B - A - 3 * C + D) * f * f * f); })]); }
  const el = notes(e, 4); if (!tall) el.classList.add('cols'); return { pen: p, dom: [pin(el, tall ? 54 : 462, tall ? 880 : 392, tall ? 800 : 720)], toks: [{ g: 'd', c: 'y', s: 1.5, pts: [[0, ...a[0]], ...pts, [1, ...a.at(-1)]] }] }; };

/* 5. give and go */
const give = jobPage({ side: 'R', seed: 15, title: 'Aviato', sub: 'The play: give and go', dom: () => { const e = notes(job('Aviato'), 3), o = job('Omdena'); e.append(h('p.also', 'Same season, at Omdena: ' + o.title.toLowerCase() + ' on child safety and road inspection projects.')); return e; }, play(p) {
  field(p, 120, 10, 680, 770, [[[120, 130], [680, 126]]]); p.text('ACQUISITION', 400, 86, 44, { align: 'center' });
  const z = [[300, 700], [500, 590], [270, 470], [520, 350], [290, 240], [420, 100]]; z.slice(0, -1).forEach((a, i) => { const b = z[i + 1]; p.line([a, [(a[0] + b[0]) / 2 + (i % 2 ? -26 : 26), (a[1] + b[1]) / 2 - 18], b], { curve: true, c: 'y', w: 5, dash: 3, head: 20 }); });
  for (let i = 0; i < 4; i++) { const a = z[i], b = z[i + 2]; p.line([[a[0] + (i % 2 ? 40 : -40), a[1]], [a[0] + (i % 2 ? 66 : -66), (a[1] + b[1]) / 2], [b[0] + (i % 2 ? 40 : -40), b[1] + 20]], { curve: true, c: i % 2 ? 'b' : 'w', w: 4, head: 16 }); }
  tag(p, '20+ sources in', 334, 752, 40); tag(p, '4× quicker', 566, 470, 40, { rot: -.06 }); tag(p, '85% right', 134, 350, 40, { rot: .06 }); p.arc(204, 338, 84, 34, 0, 6.6, { c: 'y', w: 4 });
  return [run('o', 'w', [0, 260, 700], [.16, 260, 700], [.36, 230, 470], [.5, 232, 462], [.72, 252, 236], [1, 252, 226]), run('o', 'b', [0, 540, 590], [.3, 540, 590], [.52, 560, 350], [.68, 556, 340], [.9, 440, 104], [1, 440, 96]), run('x', 'r', [0, 330, 640], [.2, 330, 630], [.44, 310, 420], [.8, 330, 200], [1, 330, 190]), run('x', 'r', [0, 470, 540], [.3, 470, 540], [.6, 480, 320], [1, 500, 140]), run('d', 'y', [0, 290, 690], [.08, 290, 690], [.2, 500, 590], [.3, 500, 590], [.42, 270, 470], [.5, 270, 470], [.6, 520, 350], [.68, 520, 350], [.78, 290, 240], [.84, 290, 240], [.95, 410, 100], [1, 410, 100])]; } });

/* 6. depth chart: seven on, one off the bench */
const chart = tall => { const W = tall ? 900 : 1600, H = tall ? 1700 : 900, p = new Pen(W, H, 16); p.at(tall ? 50 : 70, tall ? 150 : 128, tall ? .84 : 1).block('Starting seven', 0, 0, 112, { sh: 'b', depth: 7 }); p.text('and one off the bench. All open source.', 4, 74, 38, { c: 'y' }); p.at(0, 0, 1);
  const pos = tall ? [[80, 320], [480, 370], [60, 620], [490, 670], [80, 910], [470, 960], [60, 1240], [490, 1290]] : [[70, 360], [440, 310], [810, 290], [1210, 340], [80, 660], [440, 640], [800, 660], [1210, 690]]; const w = tall ? 330 : 322, dom = [];
  if (tall) { p.line([[30, 240], [870, 244]], { c: 'b', w: 3, dash: 3, k: .4 }); p.line([[30, 1186], [870, 1182]], { c: 'b', w: 3, dash: 3, k: .4 }); } else { p.line([[40, 584], [1560, 576]], { c: 'b', w: 3, dash: 3, k: .3 }); p.line([[1174, 600], [1172, 880]], { c: 'r', w: 4, k: .3 }); p.text('bench', 1196, 630, 34, { c: 'r' }); p.text('cutters', 1440, 560, 34, { c: 'b' }); p.text('handlers', 44, 562, 34, { c: 'b' }); }
  const toks = featured.map((f, i) => { const [x, y] = pos[i]; p.arc(x + 22, y + 4, 24, 24, -1.3, 5.2, { c: i === 7 ? 'r' : 'w', w: 6, k: .7 }); p.text(String(i + 1), x + 22, y + 18, 38, { align: 'center', c: i === 7 ? 'r' : 'y' }); const tw = f.title.length * 15.5; p.line([[x + 62, y + 26], [x + 70 + tw, y + 22]], { c: i === 7 ? 'r' : 'y', w: 4, k: .5 });
    if (!tall && i < 7) p.line([[x + 22, y - 26], [x + 20 + (i % 2 ? 34 : -20), y - 62], [x + 44 + (i % 2 ? 40 : -30), y - 84]], { curve: true, c: 'y', w: 3, head: 14, k: .4 });
    dom.push(pin(h('a.card', { href: f.href, ...ext }, h('strong', f.title), h('span', f.blurb), f.stat && h('em', f.stat.replace('★ ', '') + (f.stat.endsWith(' 1') ? ' GitHub star' : ' GitHub stars'))), x + 62, y - 34, w - (tall ? 10 : 24))); return null; }).filter(Boolean);
  return { pen: p, dom, toks }; };

/* 7. cross training */
const cross = tall => { const W = tall ? 900 : 1600, H = tall ? 1700 : 900, p = new Pen(W, H, 17); p.at(tall ? 50 : 70, tall ? 150 : 128, tall ? .84 : 1).block('Cross training', 0, 0, 112, { sh: 'r', depth: 7 }); p.text('for when the fields are closed', 4, 72, 40, { c: 'y' });
  const G = tall ? [[40, 270, .92], [470, 270, .92], [40, 610, .92], [470, 610, .92]] : [[70, 240, 1], [500, 240, 1], [70, 570, 1], [500, 570, 1]], dom = [];
  // clarinet
  p.at(...G[0]); p.line([[30, 190], [300, 30]], { w: 6 }); p.line([[42, 208], [312, 50]], { w: 6 }); p.line([[12, 222], [2, 196], [30, 190]], { w: 6 }); p.line([[12, 222], [42, 208]], { w: 6 }); p.line([[300, 30], [334, 14], [342, 24], [312, 50]], { w: 6 }); for (let i = 0; i < 8; i++) p.arc(74 + i * 28, 178 - i * 16.6, 8, 8, 0, 6.6, { w: 4, c: 'y', k: .5 }); for (let i = 0; i < 3; i++) p.line([[96 + i * 62, 150 - i * 37], [110 + i * 62, 124 - i * 37], [134 + i * 62, 122 - i * 37]], { w: 4, c: 'b', curve: true }); p.text('squeak', 214, 160, 34, { c: 'r', rot: -.5 });
  // acapella: five lines, four voices
  p.at(...G[1]); for (let i = 0; i < 5; i++) p.line([[0, 50 + i * 28], [370, 46 + i * 28]], { w: 3, k: .4 }); p.line([[44, 190], [26, 168], [50, 110], [64, 34], [42, 22], [34, 70], [60, 128], [44, 158], [24, 130], [40, 108]], { curve: true, w: 5 }); [[110, 134, 'w'], [156, 106, 'y'], [202, 120, 'r'], [248, 78, 'b'], [294, 92, 'w'], [338, 64, 'y']].forEach(([x, y, c]) => { p.arc(x, y, 13, 9, 0, 6.8, { w: 6, c, k: .6 }); p.line([[x + 13, y - 2], [x + 14, y - 66]], { w: 4, c }); }); p.line([[169, 40], [215, 54]], { w: 7, c: 'y' });
  // dance: the eight count
  p.at(...G[2]); const st = [[50, 150], [110, 180], [96, 90], [170, 110], [190, 170], [250, 140], [236, 60], [310, 80]]; st.forEach(([x, y], i) => { p.arc(x, y, 14, 24, 0, 6.6, { w: 5, c: i % 2 ? 'b' : 'w', k: .5 }); p.text(String(i + 1), x + 18, y - 16, 28, { c: 'y' }); }); p.line(st.map(s => [s[0], s[1]]), { curve: true, c: 'r', w: 3, dash: 3, head: 16 });
  // garden
  p.at(...G[3]); p.line([[0, 196], [370, 198]], { w: 5, k: .4 }); for (const [x, hh, c] of [[60, 60, 'g'], [150, 110, 'g'], [240, 150, 'g']]) { p.line([[x, 196], [x + 6, 196 - hh * .5], [x - 2, 196 - hh]], { curve: true, c, w: 5 }); for (let i = 1; i < 4; i++) { const y = 196 - hh * i / 4, d = i % 2 ? 1 : -1; p.line([[x + 2, y], [x + d * 22, y - 18], [x + d * 40, y - 8], [x + d * 22, y + 2], [x + 2, y]], { curve: true, c, w: 4, k: .5 }); } } p.arc(238, 34, 16, 16, 0, 6.6, { c: 'y', w: 6 }); for (let i = 0; i < 8; i++) p.line([[238 + 20 * Math.cos(i * .785), 34 + 20 * Math.sin(i * .785)], [238 + 34 * Math.cos(i * .785), 34 + 34 * Math.sin(i * .785)]], { c: 'r', w: 6 }); p.line([[300, 90], [330, 60], [366, 74], [350, 116], [312, 118], [300, 90], [276, 76]], { w: 5 }); for (let i = 0; i < 4; i++) p.line([[268 - i * 6, 92 + i * 14], [262 - i * 6, 104 + i * 14]], { c: 'b', w: 4 });
  p.at(0, 0, 1); const cap = ['First clarinet, Ontario Provincial Honor Band.', 'UW Acapella. Sang at the ICCAs.', 'UW Hip Hop, UW Breakers, Haebeat Dance Crew.', 'Gardening: the only pipeline that runs on rain.']; G.forEach(([x, y, s], i) => dom.push(pin(h('p.cap', cap[i]), x + 4, y + 214 * s, 380 * s)));
  const sx = tall ? 60 : 990, sy = tall ? 960 : 150; p.line([[sx - 26, sy - 60], [sx - 30, sy + (tall ? 660 : 700)]], { c: 'b', w: 4, k: .3 }); p.text('Stat sheet', sx, sy, 72, { c: 'y', w: 1.5 });
  const wins = projects.filter(q => q.winner).slice(0, 8);
  dom.push(pin(h('div.stats', h('dl', ...[['Kaggle', aw('Competition Expert').issuer.split(' and ')[0]], ['Codingame', aw('Master').issuer], ['USACO', 'Gold Division, ' + aw('USACO').issuer.toLowerCase()], ['Purple Comet', '1st in Canada, 10th internationally'], ['Hack the North', 'Finalist, top 12 of 1000+']].flatMap(([a, b]) => [h('dt', a), h('dd', b)])), h('p', h('b', 'Hackathon wins: '), ...wins.flatMap((w, i) => [i ? ', ' : '', h('a', { href: w.link, title: w.description, ...ext }, w.title)]), '.'), h('p', h('b', 'Game film: '), ...publications.flatMap((q, i) => [i ? ', ' : '', h('a', { href: q.url, title: q.title, ...ext }, ['Talk to your data', 'Imbalanced classes', 'Error logs with AI'][i] + ` (${q.publisher})`)]), '.')), sx, sy + 24, tall ? 780 : 540));
  return { pen: p, dom, toks: [] }; };

/* 0 and 8 */
const hero = tall => { const W = tall ? 900 : 1600, H = tall ? 1700 : 900, p = new Pen(W, H, 10);
  if (tall) { p.block('Jerry', 70, 420, 400, { depth: 24, sh: 'y' }); p.block('Zhu', 130, 780, 440, { depth: 26, sh: 'y' }); } else p.block('Jerry Zhu', 800, 540, 470, { align: 'center', depth: 26, sh: 'y', fit: 1380 });
  const y = tall ? 890 : 640; p.line(tall ? [[80, y], [400, y - 14], [800, y - 4]] : [[250, y], [800, y - 18], [1340, y - 8]], { curve: true, c: 'w', w: 8, twice: true });
  const m = tall ? [[90, 1330], [420, 1480], [720, 1300], [790, 1080]] : [[120, 800], [520, 770], [1000, 830], [1500, 330]]; p.line(m, { curve: true, c: 'r', w: 6, dash: 4, head: 34 });
  const xs = tall ? [[180, 1500], [560, 1330], [700, 1520]] : [[330, 830], [700, 830], [1230, 800], [1460, 610], [150, 250]]; xs.forEach(([x, yy]) => { p.line([[x - 24, yy - 24], [x + 24, yy + 24]], { c: 'b', w: 7 }); p.line([[x + 24, yy - 24], [x - 24, yy + 24]], { c: 'b', w: 7 }); }); (tall ? [[300, 1300], [640, 1440]] : [[150, 730], [1150, 720], [1400, 190], [90, 520]]).forEach(([x, yy]) => p.arc(x, yy, 28, 28, -1.2, 5.3, { c: 'w', w: 7 }));
  return { pen: p, dom: [pin(h('div.lead', h('h1.sr', P.name), h('p', P.tagline + '.'), h('p.small', 'Seven plays, one whistle. Take a knee.')), tall ? 84 : 300, tall ? 930 : 668, tall ? 740 : 900)], toks: [{ g: 'd', c: 'y', s: 1.5, pts: [[0, ...m[0]], [.1, ...m[0]], [.35, ...m[1]], [.6, ...m[2]], [.85, ...m[3]], [1, ...m[3]]] }] }; };
const end = tall => { const W = tall ? 900 : 1600, H = tall ? 1700 : 900, p = new Pen(W, H, 18); if (tall) { p.block('Your', 70, 360, 330, { depth: 20, sh: 'r' }); p.block('move.', 70, 660, 330, { depth: 20, sh: 'r' }); } else p.block('Your move.', 90, 400, 360, { depth: 24, sh: 'r' }); p.line(tall ? [[80, 740], [800, 726]] : [[100, 470], [1100, 452]], { c: 'y', w: 8, twice: true });
  if (!tall) { p.line([[1180, 700], [1260, 560], [1420, 520], [1480, 380]], { curve: true, c: 'y', w: 5, dash: 3, head: 26 }); p.arc(1170, 730, 30, 30, -1.2, 5.2, { w: 7 }); p.line([[1330, 640], [1380, 690]], { c: 'b', w: 7 }); p.line([[1380, 640], [1330, 690]], { c: 'b', w: 7 }); }
  return { pen: p, dom: [pin(h('div.end', h('p', h('a.mail', { href: 'mailto:' + P.email }, P.email)), h('p.links', ...links.map(l => h('a', { href: l.href, ...ext }, l.name)), h('a', { href: P.resume }, 'Résumé')), h('p.small', 'There is chalk on the ledge. Press and drag anywhere on the board to draw.')), tall ? 84 : 104, tall ? 800 : 510, tall ? 740 : 980)], toks: [] }; };
export const pages = [hero, vert, ho, cup, huck, give, chart, cross, end];
