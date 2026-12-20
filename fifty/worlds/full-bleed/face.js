// Faces, drawn as brush shapes. Units: head space, metres; x across, y up. Every mark is a filled polygon, so it stays ink-sharp.
const { sin, cos, PI, hypot } = Math, mx = (a, b, t) => a + (b - a) * t;
const spline = (P, n = 10) => { const o = [], g = i => P[Math.max(0, Math.min(P.length - 1, i))]; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < n; j++) { const t = j / n, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2); o.push(b.map((_, k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); } o.push(P.at(-1)); return o; };
const brush = P => { const c = spline(P), L = [], R = []; c.forEach((p, i) => { const a = c[Math.max(0, i - 1)], b = c[Math.min(c.length - 1, i + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l, w = Math.max(.0001, p[2]) / 2; L.push([p[0] + nx * w, p[1] + ny * w]); R.push([p[0] - nx * w, p[1] - ny * w]); }); return L.concat(R.reverse()); };
const oval = (x, y, rx, ry, n = 22) => Array.from({ length: n }, (_, i) => [x + cos(i / n * PI * 2) * rx, y + sin(i / n * PI * 2) * ry]);
const clip = (poly, top) => poly.map(([x, y]) => [x, Math.min(y, top(x))]);
export const MOODS = {
  calm: { open: .8, brow: -.12, by: 0, iris: 1, mouth: 'line' }, focus: { open: .62, brow: .42, by: -.006, iris: .86, mouth: 'set' }, shout: { open: .95, brow: .5, by: -.003, iris: .62, mouth: 'shout' }, grin: { open: .74, brow: .3, by: .001, iris: .95, mouth: 'grin' },
  shock: { open: 1.28, brow: -.35, by: .012, iris: .42, mouth: 'small' }, happy: { closed: 1, brow: -.25, by: .006, mouth: 'laugh' }, sing: { closed: 1, brow: -.3, by: .008, mouth: 'sing' }, cold: { open: .46, brow: .16, by: -.004, iris: .9, mouth: 'smirk' }, tired: { open: .42, brow: -.3, by: .0, iris: .9, mouth: 'wobble' } };
/** Returns [[polygon, value]]: 0 ink, 1 white, .5 tone. `lash` 0..1 makes eyes longer lashed. */
export function face(mood, { lash = 0, brow: bw = 1, scar = 0 } = {}) { const m = MOODS[mood], out = [], ink = p => out.push([p, 0]), white = p => out.push([p, 1]), tone = p => out.push([p, .5]);
  for (const s of [1, -1]) { const X = x => s * (.035 + x), y0 = -.004, f = pts => pts.map(([x, y, w]) => [X(x), y0 + y, w]);
    if (m.closed) ink(brush(f([[-.0165, -.004, .001], [-.008, .006, .0042], [.004, .0075, .005], [.0165, -.002, .0035], [.0215, -.006, .0005]])));
    else { const o = m.open, top = x => .0125 * o + x * .12 - Math.pow((x + .001) / .0185, 2) * .0085 * o + m.brow * -(.0165 - x) * .13, bot = x => -.0125 * Math.min(1.1, o * .6 + .45) + Math.pow(x / .018, 2) * .0055, xs = Array.from({ length: 13 }, (_, i) => -.0165 + i / 12 * .034);
      white([...xs.map(x => [X(x), y0 + top(x)]), ...xs.slice().reverse().map(x => [X(x), y0 + bot(x)])]);
      const r = .0118 * m.iris, ir = oval(0, 0, r * .88, r * 1.22), cut = p => p.map(([x, y]) => { const u = x - .0005; return [X(u), y0 + Math.max(bot(u) + .0004, Math.min(top(u), y + .0005))]; });
      ink(cut(ir)); tone(cut(oval(0, -.0042 * m.iris, r * .6, r * .62))); ink(cut(oval(0, .0008, r * .36, r * .5)));
      white(oval(X(0) - .0042 * m.iris, y0 + .0052 * m.iris * Math.min(1, o + .1), .0034 * m.iris, .004 * m.iris)); white(oval(X(0) + .0042 * m.iris, y0 - .0058 * m.iris, .0016, .0018));
      ink(brush(f([[-.0185, top(-.0165) - .0035, .0012], [-.0135, top(-.0135) + .0004, .0036], [-.002, top(-.002) + .0012, .0062], [.0105, top(.0105) + .001, .0066], [.0178, top(.017) - .0008, .0052], [.0235 + lash * .004, top(.017) + .0022 + lash * .004, .0004]])));
      if (lash) ink(brush(f([[.0155, top(.015) + .001, .003], [.0255, top(.017) + .0075, .0002]])));
      ink(brush(f([[.0005, bot(.0005) - .0006, .0003], [.009, bot(.009) - .0004, .0017], [.0168, bot(.0165) + .001, .0024], [.019, top(.017) - .003, .0012]]))); ink(brush(f([[-.011, top(-.011) + .0078, .0002], [.002, top(.002) + .0072, .0012], [.014, top(.014) + .006, .0003]]))); }
    const a = m.brow, by = .0285 + m.by; ink(brush(f([[-.021, by - a * .017 - .0012, .002 * bw], [-.013, by - a * .0105, .0066 * bw], [.003, by + a * .002 + .0035, .0062 * bw], [.016, by + a * .0085 + .0022, .0036 * bw], [.0255, by + a * .010 - .0045, .0004]]))); }
  // nose: a tick and a shadow; mouth by mood
  ink(brush([[.0015, -.0435, .0004], [.0068, -.0475, .0026], [.001, -.0505, .0006]])); tone([[.0015, -.026], [.0072, -.046], [.0022, -.048]]);
  const M = -.0745, tooth = (a, b, y, h) => white([[a, y], [b, y], [b * .92, y - h], [a * .92, y - h]]);
  ({ line: () => { ink(brush([[-.0135, M, .0006], [-.004, M - .0012, .0024], [.0125, M + .0008, .0008]])); ink(brush([[-.004, M - .0115, .0003], [.004, M - .0118, .0012]])); },
    set: () => { ink(brush([[-.0165, M - .0035, .0008], [-.008, M + .001, .0034], [.004, M, .0026], [.015, M - .0035, .0014]])); ink(brush([[-.005, M - .0125, .0003], [.005, M - .0128, .0016]])); },
    smirk: () => ink(brush([[-.015, M - .0015, .0006], [.002, M - .002, .0026], [.0175, M + .0045, .0012], [.0192, M + .007, .0003]])), wobble: () => ink(brush([[-.014, M, .0006], [-.007, M + .0025, .0024], [0, M - .001, .0024], [.007, M + .002, .0024], [.014, M - .0015, .0006]])),
    small: () => ink(oval(.001, M - .002, .0058, .0085)),
    grin: () => { ink([...spline([[-.022, M + .0065], [-.01, M + .0008], [.008, M + .0005], [.0245, M + .0085]]), ...spline([[.0245, M + .0085], [.014, M - .012], [-.004, M - .0145], [-.022, M + .0065]])]); white([...spline([[-.0195, M + .0035], [-.009, M - .0008], [.008, M - .001], [.0218, M + .0055]]), ...spline([[.0218, M + .0055], [.012, M - .0085], [-.004, M - .0108], [-.0195, M + .0035]])]); ink(brush([[-.016, M - .0015, .0005], [0, M - .0055, .0011], [.018, M, .0005]])); },
    laugh: () => { ink([...spline([[-.021, M + .006], [0, M + .003], [.021, M + .006]]), ...spline([[.021, M + .006], [.012, M - .018], [0, M - .0235], [-.012, M - .018], [-.021, M + .006]])]); tone(oval(0, M - .0145, .0095, .0055)); tooth(-.0175, .0175, M + .0032, .0042); },
    sing: () => { ink(oval(0, M - .006, .0128, .0165)); tone(oval(0, M - .0145, .0075, .0048)); tooth(-.0085, .0085, M + .007, .003); },
    shout: () => { ink([...spline([[-.0215, M + .011], [-.008, M + .0145], [.01, M + .0142], [.0225, M + .0118]]), ...spline([[.0225, M + .0118], [.0195, M - .013], [.006, M - .0245], [-.009, M - .0238], [-.019, M - .012], [-.0215, M + .011]])]); white([[-.0185, M + .0095], [-.008, M + .012], [.01, M + .0118], [.0195, M + .0098], [.0185, M + .0038], [-.0178, M + .0032]]); tone(oval(.0, M - .0135, .0115, .0062)); white([[-.0115, M - .0185], [.011, M - .0192], [.009, M - .0212], [-.0075, M - .0212]]); } })[m.mouth]();
  if (m.mouth === 'laugh' || m.mouth === 'sing') for (const s of [1, -1]) for (let k = 0; k < 3; k++) ink(brush([[s * (.05 + k * .006) - .002, -.036, .0003], [s * (.05 + k * .006) + .002, -.028, .0012]]));
  if (scar) { white([[-.052, -.028], [-.03, -.033], [-.0295, -.044], [-.0515, -.039]]); ink(brush([[-.052, -.028, .0012], [-.03, -.033, .0012], [-.0295, -.044, .0012], [-.0515, -.039, .0012], [-.052, -.028, .0012]])); ink(brush([[-.0455, -.0295, .0008], [-.045, -.0405, .0008]])); ink(brush([[-.0365, -.0315, .0008], [-.036, -.0425, .0008]])); }
  return out; }
/** Face square covered by a texture cell. */
export const CELL = { x: -.085, y: -.135, w: .17, h: .2 };
