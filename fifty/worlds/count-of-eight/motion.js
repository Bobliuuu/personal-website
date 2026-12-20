// Choreography as a pure function of time: pose(move, t) gives sixteen joints. Trails are the same function asked about the past.
const { sin, cos, PI, abs, hypot, max, min, sqrt, floor } = Math, TAU = PI * 2;
export const mixv = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => hypot(...a), nrm = a => mul(a, 1 / (len(a) || 1));
const ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Two bone reach from a towards b, bending along hint. Returns [mid, end]. */
function reach(a, b, l1, l2, hint) { let d = sub(b, a), L = len(d); const M = (l1 + l2) * .995; if (L > M) { d = mul(d, M / L); L = M; } L = max(L, abs(l1 - l2) + .01); const n = nrm(d), x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = sqrt(max(0, l1 * l1 - x * x)), q = nrm(sub(hint, mul(n, dot(hint, n)))); return [add(add(a, mul(n, x)), mul(q, h)), add(a, mul(n, L))]; }

/* ---------- the name, one line of light per word ---------- */
const WORDS = [[[.15, 1.85], [.7, 2.05], [1.2, 1.95], [1.12, 1.1], [1.02, 0], [.82, -.82], [.36, -1.02], [.1, -.62], [.55, -.08], [1.35, .28], [1.85, .62], [2.02, .95], [1.78, 1.1], [1.55, .7], [1.64, .16], [2.0, .03], [2.4, .4], [2.66, .98], [2.74, 1.16], [2.88, .96], [3.2, .96], [3.14, .45], [3.26, .06], [3.56, .3], [3.82, .98], [3.9, 1.16], [4.04, .96], [4.36, .96], [4.3, .45], [4.42, .06], [4.74, .4], [4.98, 1.02], [4.93, .42], [5.2, .06], [5.55, .3], [5.78, 1.02], [5.72, .2], [5.56, -.68], [5.2, -1.02], [4.96, -.7], [5.45, -.2], [6.2, .3]],
  [[7.05, 1.75], [7.45, 2.0], [8.0, 1.9], [8.5, 1.98], [8.3, 1.55], [7.65, .75], [7.1, .04], [7.6, .14], [8.15, -.02], [8.6, .3], [9.0, 1.15], [9.12, 1.82], [8.94, 2.08], [8.8, 1.6], [8.78, .7], [8.76, .0], [8.86, .62], [9.16, 1.03], [9.42, .8], [9.4, .22], [9.62, .04], [9.9, .45], [10.06, 1.02], [10.02, .36], [10.28, .04], [10.64, .3], [10.82, 1.02], [10.8, .3], [11.0, .04], [11.5, .45]]];
const cr = (P, t) => { const n = P.length - 1, f = min(.99999, max(0, t)) * n, i = floor(f), u = f - i, a = P[max(0, i - 1)], b = P[i], c = P[i + 1], d = P[min(n, i + 2)]; return [0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * u + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * u * u + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * u * u * u)); };
export const NAME = WORDS.map(W => Array.from({ length: 420 }, (_, i) => { const [x, y] = cr(W, i / 419); return [(x - 5.75) * .5, 1.02 + y * .5, .12 * sin(x * 1.3)]; }));
const NL = NAME.flat(); export const pen = u => { const f = min(.99999, max(0, u)) * (NL.length - 1), i = floor(f); return mixv(NL[i], NL[i + 1], f - i); };

/* ---------- floor pattern for the overhead count: [x, z, foot, turn] ---------- */
export const STEPS = [[-1.5, .75, 0, .2], [-1.0, .35, 1, .5], [-.95, -.35, 0, 1.2], [-.25, -.55, 1, 1.7], [.1, .05, 0, 2.4], [.75, .35, 1, 1.0], [1.15, -.3, 0, .3], [1.6, .3, 1, -.3]];
const stepAt = (t, foot) => { const T = ((t % 10) + 10) % 10, k = STEPS.map((s, i) => [...s, i]).filter(s => s[2] === foot); let a = k[0], b = k[0]; for (const s of k) if (T >= s[4] + .55) { a = s; b = s; } else { b = s; break; } if (T > 8.8) { b = k[0]; a = k.at(-1); const u = ss(8.8 + foot * .3, 9.7 + foot * .3, T); return [a[0] + (b[0] - a[0]) * u, sin(u * PI) * .16, a[1] + (b[1] - a[1]) * u]; } const u = a === b ? 0 : ss(b[4] + .1, b[4] + .55, T); return [a[0] + (b[0] - a[0]) * u, sin(u * PI) * .22, a[1] + (b[1] - a[1]) * u]; };
export const LX = k => -9.1 + k * 2.6;

/** Pixel stick: the bar at s in 0..1 along its walk, [bottom, top]. */
export const bar = s => { const a = -1.0 + s * 2.0, x = sin(a) * 3.2, z = 1.3 - cos(a) * 1.9, w = sin(s * TAU * 2) * .1; return [[x - w * .4, .62 + .08 * sin(s * 9), z], [x + w * .4, 2.0 + .1 * sin(s * 7 + 1), z]]; };

const lerpFoot = (h, s) => h * (.28 + (s ? .16 : .06)) + (1 - h) * .04;
// each move returns root, facing, lean, hands, feet in body space (x right, y up, z forward) unless w: world
const M = {
  write(t) { const P = pen(t), x = P[0] - .3; return { p: [x, .93, -.36], y: .12 * sin(t * 40), l: [.12, 0, .12], hr: P, hl: [x - .42, 1.0 + .08 * sin(t * 50), -.15], fl: [x - .2, .0, -.45], fr: [x + .18, 0, -.28], w: 1 }; },
  ribbon(t) { const y = t * 2.1, b = sin(t * 4.2); return { p: [.45 * sin(t * .7), .9 + .05 * b, .3 * cos(t * .7)], y, l: [.1 * sin(t * 1.3), 0, .14 * cos(t * 1.1)], hr: [.78, 1.42 + .62 * sin(t * 1.9), .22 + .2 * cos(t * 2.3)], hl: [-.78, 1.42 - .62 * sin(t * 1.9 + .6), .22 - .2 * cos(t * 2.0)], fl: [-.14, 0, .05], fr: [.2 + .1 * b, .22 * max(0, b), -.12] }; },
  lasso(t) { const a = t * 7.4; return { p: [0, .9 + .03 * sin(t * 3.7), 0], y: t * .5, l: [.06 * cos(a), 0, .06 * sin(a)], hr: [.28 + .34 * cos(a), 1.95, .34 * sin(a)], hl: [-.5, 1.1, .28], fl: [-.26, 0, .12], fr: [.28, 0, -.1] }; },
  steps(t) { const a = stepAt(t, 0), b = stepAt(t, 1), c = mul(add(a, b), .5); return { p: [c[0], .86 - .04 * abs(sin(t * PI)), c[2]], y: .6 * sin(t * .6), l: [.05, 0, .06 * sin(t * PI)], hr: [c[0] + .62, 1.25 + .2 * sin(t * PI), c[2] + .3], hl: [c[0] - .62, 1.25 - .2 * sin(t * PI), c[2] + .3], fl: a, fr: b, w: 1 }; },
  stick(t) { const s = min(1, max(0, t)), [a, b] = bar(s), m = mixv(a, b, .5), e = -1.0 + s * 2.0, back = [sin(e) * .38, 0, -cos(e) * .38], st = sin(s * 40); return { p: [m[0] + back[0], .9, m[2] + back[2]], y: -e, l: [.04, 0, 0], hr: mixv(a, b, .62), hl: mixv(a, b, .3), fl: [m[0] + back[0] - .1 + .14 * st, max(0, .09 * cos(s * 40)), m[2] + back[2]], fr: [m[0] + back[0] + .1 - .14 * st, max(0, -.09 * cos(s * 40)), m[2] + back[2]], w: 1 }; },
  skirt(t) { const u = .5 + .5 * sin(t * 1.1); return { p: [.2 * sin(t * .5), .82 + .08 * u, 0], y: t * 3.3 + .5 * sin(t * 1.1), l: [0, 0, .05], hr: [.5 + .25 * (1 - u), 1.25 + .72 * u, .1], hl: [-.5 - .25 * (1 - u), 1.25 + .72 * u, .1], fl: [0, .0, 0], fr: [.12, .34 * u, .14] }; },
  orb(t) { const a = t * 6.2, y = t * .13, r = .74, q = [cos(a) * r * cos(y), .98 + sin(a) * r, cos(a) * r * sin(y)]; return { p: [-.3 * sin(y), .82, -.55], y: 0, l: [.16, 0, 0], hr: q, hl: [-.45, .95, -.3], fl: [-.24 - .3 * sin(y), 0, -.45], fr: [.26 - .3 * sin(y), 0, -.6], w: 1 }; },
  leap(x) { const f = (x + 9.1) / 2.6 - floor((x + 9.1) / 2.6 + .5), h = max(0, cos(f * PI)) ** 1.2, o = .78 * h; return { p: [x, .9 + .52 * h, 0], y: PI / 2, l: [-.12 * h, 0, 0], hr: [.34 + .2 * h, 1.5 + .75 * h, .62], hl: [-.34 - .2 * h, 1.35 + .5 * h, -.55], fl: [-.06, .52 * h + lerpFoot(h, 0), .2 + o], fr: [.06, .52 * h + lerpFoot(h, 1), -.2 - o] }; },
  groove(t) { const a = t * 4.4, s = sin(a), c = cos(a), q = sin(a * .5), h = max(0, s), g = max(0, -s); return { p: [.16 * q, .84 + .05 * cos(a * 2), 0], y: .28 * q, l: [.07 + .05 * c, 0, .12 * q], hr: [.48 + .22 * c, 1.42 + .62 * s, .26], hl: [-.48 - .22 * cos(a + 1.2), 1.42 + .62 * sin(a + 2.2), .26], fl: [-.2 - .2 * g, .2 * g, .08], fr: [.2 + .2 * h, .2 * h, -.02] }; },
  bow(t) { const u = .5 + .5 * sin(t * .55); return { p: [0, .9 - .06 * u, 0], y: .25 * sin(t * .3), l: [.12 + .5 * u, 0, 0], hr: [.75 - .3 * u, 1.25 + .5 * (1 - u), .25 + .2 * u], hl: [-.75 + .3 * u, 1.2 - .25 * u, .1 - .25 * u], fl: [-.12, 0, .1], fr: [.16, 0, -.16] }; }
};
export const J = ['pelvis', 'chest', 'neck', 'head', 'shL', 'elL', 'haL', 'shR', 'elR', 'haR', 'hipL', 'knL', 'ftL', 'hipR', 'knR', 'ftR'], I = Object.fromEntries(J.map((n, i) => [n, i]));
export const BONES = [['pelvis', 'chest', .125], ['chest', 'neck', .12], ['neck', 'head', .055], ['shL', 'shR', .075], ['hipL', 'hipR', .1], ['shL', 'elL', .046], ['elL', 'haL', .036], ['shR', 'elR', .046], ['elR', 'haR', .036], ['hipL', 'knL', .082], ['knL', 'ftL', .052], ['hipR', 'knR', .082], ['knR', 'ftR', .052]].map(([a, b, r]) => [I[a], I[b], r]);
export function pose(move, t) {
  const m = M[move](t), c = cos(m.y), s = sin(m.y), rot = v => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c], W = v => add([m.p[0], 0, m.p[2]], rot(v)), H = v => m.w ? v : W(v);
  const lean = v => { const [lx, , lz] = m.l, y = v[1]; return rot([v[0] + y * sin(lz), y * cos(lx) * cos(lz), v[2] + y * sin(lx)]); }, P = m.p, at = v => add(P, lean(v));
  const o = new Array(16); o[0] = P; o[1] = at([0, .3, 0]); o[2] = at([0, .52, 0]); o[3] = at([0, .71, .03]); o[4] = at([-.19, .47, 0]); o[7] = at([.19, .47, 0]); o[10] = add(P, rot([-.095, -.03, 0])); o[13] = add(P, rot([.095, -.03, 0]));
  const back = rot([0, -.5, -1]), fwd = rot([0, .1, 1]); [o[5], o[6]] = reach(o[4], H(m.hl), .29, .3, add(back, rot([-.6, 0, 0]))); [o[8], o[9]] = reach(o[7], H(m.hr), .29, .3, add(back, rot([.6, 0, 0]))); [o[11], o[12]] = reach(o[10], add(H(m.fl), [0, .06, 0]), .45, .45, add(fwd, rot([-.25, 0, 0]))); [o[14], o[15]] = reach(o[13], add(H(m.fr), [0, .06, 0]), .45, .45, add(fwd, rot([.25, 0, 0]))); return o;
}
