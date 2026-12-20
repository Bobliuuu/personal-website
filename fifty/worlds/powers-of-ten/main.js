import { content, clamp, lerp, smooth, damp, reduced, coarse, dpr, scroll, pointer, loop, ready, h } from '/shared/kit.js';
import { HEAD, LV } from './levels.js';
import * as plate from './plates.js';
const cv = document.querySelector('canvas'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }), main = document.querySelector('main'), far = document.querySelector('#far');
const $ = n => content.experience.find(e => e.company.startsWith(n)), L = Math.log10; let P = innerWidth / innerHeight < .8;
const SUN = [-.14249, -.04564], ARM = [.175, -.125], Z0 = 20.98;
// name, metres per unit, scale at which it starts and finishes arriving, scale below which the next thing has covered it
const N = { galaxy: 1e21, stars: 1, orrery: 1e12, earth: 1.2742e7, lakes: 1.3e6, near: 1e5, campus: 1.5e3, field: 110, hand: 1, disc: 1, blade: 5.5e-3, cells: 5e-5, nucleus: 1.15e-5, beads: 2.9e-8, dna: 3.4e-9, atom: 3.4e-10, silicon: 5.43e-10, fin: 5e-8, metal: 1e-6, metal2: 3e-5, die: 1.2e-2, board: 1.2e-2, desk: .3 };
const down = [['galaxy', 99, 98, 19.3], ['stars', 20.3, 19.4, 13.3], ['orrery', 14.4, 13.4, 8.0], ['stars', 8.9, 8.4, 6.9], ['earth', 9.3, 8.8, 5.9], ['lakes', 6.9, 6.4, 5.0], ['near', 5.75, 5.2, 3.4], ['campus', 4.0, 3.45, 1.95], ['field', 2.8, 2.4, -.28], ['hand', 1.35, .75, -1.35], ['disc', -.25, -.5, -1.4], ['blade', -1.0, -1.35, -3.4], ['cells', -3.0, -3.35, -5.3], ['nucleus', -4.6, -4.85, -6.75], ['beads', -6.25, -6.7, -8.3], ['dna', -7.85, -8.25, -9.65], ['atom', -9.25, -9.6, -99]];
const up = [['desk', -1.9, 99], ['board', -2.5, -1.25], ['die', -4.1, -1.25], ['metal2', -5.7, -3.95], ['metal', -7.0, -5.5], ['fin', -8.0, -6.85], ['silicon', -99, -7.85], ['atom', -99, -9.3]];
const upFade = { board: [-1.25, -.85], die: [-1.25, -.85], metal2: [-3.95, -3.5], metal: [-5.5, -5.1], fin: [-6.85, -6.45], silicon: [-8.0, -7.6], atom: [-9.35, -8.95] };

// ---- gl
const VS = '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}';
const par = gl.getExtension('KHR_parallel_shader_compile'), progs = {};
function build(name, src) { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, src]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); (p.sh ??= []).push(o); } gl.linkProgram(p); progs[name] = { p, u: {}, ok: 0 }; }
function prog(name, wait) { const g = progs[name]; if (!g.ok) { if (!wait && par && !gl.getProgramParameter(g.p, par.COMPLETION_STATUS_KHR)) return null; if (!gl.getProgramParameter(g.p, gl.LINK_STATUS)) { console.error(name, g.p.sh.map(s => gl.getShaderInfoLog(s)).join('\n').slice(0, 900)); g.bad = 1; } g.ok = 1; } return g.bad ? null : g; }
const U = (g, n) => g.u[n] ??= [gl.getUniformLocation(g.p, n)], set = (g, n, ...v) => { const l = U(g, n)[0]; if (l) gl['uniform' + v.length + 'f'](l, ...v); };
const sh = { ...LV }; for (const n in sh) build(n, HEAD + sh[n]);
build('post', `#version 300 es
precision highp float;out vec4 o;uniform sampler2D t;uniform vec2 res;uniform float v,time,hold,lit;uniform vec2 cen;float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 u=gl_FragCoord.xy/res,d=u-.5-cen;vec3 c=vec3(0.);float j=hs(gl_FragCoord.xy);if(abs(v)>.004){for(int i=0;i<9;i++){float s=1.-v*(float(i)+j)/9.*.5;c+=texture(t,.5+cen+d*s).rgb;}c/=9.;}else c=texture(t,u).rgb;
c=mix(c,c*c*(3.-2.*c),.12);float r=length((u-.5)*vec2(1.,.92));c*=1.-smoothstep(.36,.95,r)*(.55+hold*.6);c*=mix(.42,1.,smoothstep(0.,.13,1.-u.y+abs(u.x-.5)*.12)*(1.-lit)+lit);c+=(hs(gl_FragCoord.xy+fract(time)*91.)-.5)*.022;o=vec4(c,1.);}`);
function tex(img, o = {}) { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!o.pre); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const w = o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, o.rep === 2 ? gl.REPEAT : gl.CLAMP_TO_EDGE); const a = gl.getExtension('EXT_texture_filter_anisotropic'); a && gl.texParameterf(gl.TEXTURE_2D, a.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t; }
const T = {}, fbo = gl.createFramebuffer(), rt = gl.createTexture(); gl.bindVertexArray(gl.createVertexArray());
let W, H, M, qual = 1, slow = 0, aspK = 0; function size() { P = innerWidth / innerHeight < .8; const r = dpr(coarse ? 1.4 : 1.6) * qual; W = cv.width = Math.round(innerWidth * r); H = cv.height = Math.round(innerHeight * r); M = Math.min(W, H); aspK = Math.max(0, L(Math.hypot(W, H) / M * .5 / .95)); gl.bindTexture(gl.TEXTURE_2D, rt); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt, 0); }

// ---- words. Each one lives at one scale and is flown past like everything else.
const dates = e => `${e.title}, ${e.date[0]} to ${e.date[1] === 'Present' ? 'now' : e.date[1]}`, job = (n, t, name) => [h('h2', name || n), h('p.role', dates($(n))), ...t.map(x => h('p', x))];
const aw = n => content.awards.find(a => a.issuer.startsWith(n) || a.title.startsWith(n));
const caps = [
  { z: Z0, at: [0, .27], pat: [0, .235], w: 1200, pw: 380, ink: '#fff', hush: 'transparent', cls: '.ctr', kids: [h('h1', { 'aria-label': 'Jerry Zhu' }, h('span', 'Jerry '), h('span', 'Zhu')), h('p', { style: 'margin-top:2.1em' }, content.profile.tagline), h('p.role', { style: 'margin-top:.3em' }, 'He is in there somewhere. Scroll to get closer.')] },
  { z: 17.2, at: [-.19, .02], pat: [0, 0], w: 540, ink: '#f4ecdf', hush: '#03040c', kids: [h('h2', 'One of these is the sun.'), h('p', 'Around it goes a planet, and on the planet is a software engineer passionate about AI/ML, DevOps, and full-stack software development. Drag the sky around, or hold still to lean in.')] },
  { z: 12.72, at: [.27, .25], pat: [0, .31], w: 470, ink: '#f9d79d', hush: '#050b20', kids: [h('h2', 'Five laps of the sun'), h('p', 'That is what one degree costs. BMath, Computer Science with co-op, University of Waterloo, 2022 to April 2027, with joints in Pure Math, Combinatorics and Optimization, and Computational Math.')] },
  { z: 7.47, at: [.31, .05], pat: [0, .29], w: 430, ink: '#eef6ff', hush: '#04070f', kids: job('Aview', ['Everybody down there speaks something. He trained a neural TTS dubbing model for 30+ languages, and built the agentic video pipeline that carried it, at 8× the throughput.']) },
  { z: 5.93, at: [-.27, .20], pat: [0, .28], w: 440, ink: '#0f2a2c', hush: '#c9dcae', ho: .95, kids: job('StackAdapt', ['Toronto is the notch on the north shore of the small lake. GraphQL queries across Go and Ruby on Rails, 35% faster to fetch, and pipelines that sort audiences by the million records.']) },
  { z: 4.72, at: [.27, -.08], pat: [0, .25], w: 440, ink: '#fbf6e4', hush: '#16240f', ho: .88, kids: job('OPENLANE', ['From up here, infrastructure looks finished. He automated 10+ deploy pipelines and resolved 100+ critical incidents so that it would keep looking that way.']) },
  { z: 3.05, at: [-.27, -.1], pat: [0, -.22], w: 440, ink: '#fff7e6', hush: '#1d2a12', ho: .9, kids: [h('h2', 'Campus, late September'), h('p', 'Captain of Canada’s first AWS cloud club. Also the Data Science Club, the Computer Science Club, aerial robotics, improv, cheese, and tea.')] },
  { z: 1.96, at: [.24, .23], pat: [0, .25], w: 430, ink: '#fbffef', hush: '#143010', ho: .85, kids: [h('h2', 'Varsity ultimate'), h('p', 'Waterloo Warriors, Open B. The orange dots are cones. The one standing still in the middle is about to throw.')] },
  { z: .1, at: [.30, .16], pat: [0, .30], w: 380, ink: '#fbffef', hush: '#122a0e', ho: .9, kids: [h('h2', { style: 'font-size:52px' }, 'Hands, mostly full'), h('p', 'He also sings with UW Acapella, dances with UW Hip Hop, UW Breakers and Haebeat, and was first clarinet in the Ontario Provincial Honor Band.')] },
  { z: -1.86, at: [.24, .25], pat: [0, .26], w: 400, ink: '#1d3a0b', hush: '#f3f1e8', ho: .95, kids: [h('h2', 'And he loves gardening'), h('p', 'There is always some on the disc.')] },
  { z: -3.82, at: [-.27, .14], pat: [0, .27], w: 430, ink: '#d6fbff', hush: '#010a12', ho: .9, kids: job('Super.com', ['Small rooms, each doing one thing properly. He built and audited 50+ dbt models, moved ingestion to Estuary, Snowpipe and Airflow, and took 20% off the warehouse bill.']) },
  { z: -5.02, at: [0, 0], pat: [0, 0], w: 470, ink: '#e8ecff', hush: '#060a1e', ho: .86, kids: job('Aviato', ['It is all in here. The hard part is finding it. Semantic search over startup data from 20+ sources, answering 4× faster.']) },
  { z: -7.56, at: [.25, .22], pat: [0, .27], w: 450, ink: '#ffe9e2', hush: '#0a0614', ho: .85, kids: [h('h2', { style: 'font-size:60px' }, 'Beads on a string'), h('ul', h('li', h('b', 'Omdena'), h('span', 'Led ML for child protection and road inspection')), h('li', h('b', 'Sysconverge'), h('span', 'Read building plans with 90% accuracy')), h('li', h('b', 'FruitPunch AI'), h('span', 'Told endangered seals apart, 86% of the time')))] },
  { z: -8.5, at: [-.27, -.17], pat: [0, .28], w: 420, ink: '#eafcff', hush: '#04141c', ho: .85, kids: job('Codédex', ['Learning to read, one letter at a time. A founding intern on the Python curriculum, now used by 100,000+ people.']) },
  { z: -9.78, at: [0, .27], pat: [0, .27], w: 520, ink: '#ffe6cc', hush: '#070610', cls: '.ctr', kids: [h('h2', 'Mostly nothing'), h('p', 'One atom, drawn as the places an electron might be. This is as small as we go. Hold on to it, because it belongs to something.')] },
  { z: -8.72, up: 1, at: [.23, .2], pat: [0, .25], w: 440, ink: '#ffe9c4', hush: '#12060f', ho: .9, kids: [h('h2', 'Silicon'), h('p', 'A great many of them, standing very still in rows. Somebody asked them to.')] },
  { z: -7.12, up: 1, at: [.2, .01], pat: [0, .02], w: 560, cls: '.paper', ink: '#f2fbff', hush: '#071217', ho: .93, kids: [h('h2', { style: 'font-size:52px' }, 'A switch, and three papers'), ...content.publications.map(p => h('a', { href: p.url }, p.title, h('span', `${p.publisher}, ${p.date}`)))] },
  { z: -4.42, up: 1, at: [-.2, 0], pat: [0, 0], w: 540, ink: '#fff0dc', hush: '#0b0912', ho: .94, kids: [h('h2', { style: 'font-size:60px' }, 'Wins, wired in'), h('ul', h('li', h('b', 'Hack The North'), h('span', 'Finalist, top 12 of 1000+')), h('li', h('b', 'Purple Comet'), h('span', '1st in Canada, 10th internationally')), h('li', h('b', 'picoCTF'), h('span', '5th in Canada')), h('li', h('b', 'USACO'), h('span', 'Gold Division')), h('li', h('b', 'Codingame'), h('span', 'Master, top 0.5%')), h('li', h('b', 'Kaggle'), h('span', 'Competition Expert')))] },
];
for (const c of caps) { c.el = h('section.cap' + (c.cls || ''), { style: { '--w': c.w + 'px', '--pw': (c.pw || 318) + 'px', '--ink': c.ink, '--hush': c.hush, '--ho': c.ho ?? .82 } }, h('div', ...c.kids)); main.append(c.el); }
const ZD = () => P ? L(.0089) : L(.0103), hot = { i: -1 };
const BL = Array.from({ length: 8 }, (_, i) => ({ d: [(i % 4 - 1.5) * .232, (i < 4 ? .155 : -.155), .111, .148], f: content.featured[i] }));
for (const [i, b] of BL.entries()) { b.el = h('a.blk', { href: b.f.href, onpointerenter: () => hot.i = i, onpointerleave: () => hot.i = -1, onfocus: () => { hot.i = i; go('die'); }, onblur: () => hot.i = -1 }, h('span', h('b', b.f.title), h('em', b.f.blurb))); main.append(b.el); }
const letter = h('section.cap#letter', h('div', h('h2', 'You made it back.'), h('a.m', { href: 'mailto:' + content.profile.email }, content.profile.email), h('nav', content.links.map(l => h('a', { href: l.href }, l.name)), h('a', { href: content.profile.resume }, 'Résumé')), h('button', { type: 'button', onclick: () => again() }, 'Now look closely at the laptop.'))); main.append(letter);
const veil = h('div.veil'); document.body.append(veil);

// ---- the path: dwell at each caption, travel between
let path = []; const ZE = () => P ? L(.3 * 1.42) : L(.3 * 2.12);
function route() { const stops = [...caps.map(c => ({ z: c.z, u: c.up ? 1 : 0, c })), { z: ZD(), u: 1, die: 1 }, { z: ZE(), u: 1, end: 1 }]; path = []; let t = 0; stops.forEach((s, i) => { const d = s.u ? -1 : 1, w = s.end ? 0 : .085; const dw = i === 0 ? .6 : s.end ? .35 : s.die ? 1.2 : .85; const a = i === 0 ? s.z : s.z + d * w, b = s.end ? s.z : s.z - d * w; if (i) { const q = path[path.length - 1]; t += .55 + Math.abs(a - q.z) * .26; } path.push({ t, z: a, u: s.u }); t += dw; path.push({ t, z: b, u: s.u }); s.t = t - dw / 2; if (s.c) s.c.t = s.t; if (s.die) route.die = s.t; }); path.forEach(k => k.t /= t); caps.forEach(c => c.t /= t); route.die /= t; }
function sample(p) { let i = 1; while (i < path.length - 1 && path[i].t < p) i++; const a = path[i - 1], b = path[i], x = clamp((p - a.t) / (b.t - a.t)), dwell = i % 2 === 1; if (dwell) return [lerp(a.z, b.z, x), a.u]; const e = lerp(x, smooth(0, 1, x), .9); if (!a.u && b.u) return [lerp(a.z, b.z, e), e > .0 ? 1 : 0]; return [lerp(a.z, b.z, e), a.u]; }
const go = s => { const p = s === 'die' ? route.die : s; scrollTo({ top: p * (document.documentElement.scrollHeight - innerHeight), behavior: reduced ? 'auto' : 'smooth' }); };
for (const c of caps) c.el.addEventListener('focusin', () => { if (Math.abs(scroll.raw - c.t) > .02) go(c.t); }); letter.addEventListener('focusin', () => { if (scroll.raw < .985) go(1); });
main.addEventListener('scroll', () => { main.scrollTop = 0; main.scrollLeft = 0; });

// ---- hands: drag to look around, hold to lean in
const pan = { x: 0, y: 0, vx: 0, vy: 0, gx: 0, gy: 0, on: 0, id: 0 }, lean = { v: 0, want: 0, t: 0 }; let seen = 0;
cv.addEventListener('pointerdown', e => { pan.on = 1; pan.gx = e.clientX - pan.x; pan.gy = e.clientY - pan.y; pan.sx = e.clientX; pan.sy = e.clientY; lean.t = setTimeout(() => lean.want = 1, 220); cv.classList.add('held'); try { cv.setPointerCapture(e.pointerId); } catch {} });
cv.addEventListener('pointermove', e => { if (!pan.on) return; if (Math.hypot(e.clientX - pan.sx, e.clientY - pan.sy) > 7) clearTimeout(lean.t); const R = M / (W / innerWidth) * .42, dx = e.clientX - pan.gx, dy = e.clientY - pan.gy, l = Math.hypot(dx, dy), s = l ? R * Math.tanh(l / R) / l : 0; pan.x = dx * s; pan.y = dy * s; pan.vx = pan.vy = 0; });
const rel = () => { pan.on = 0; lean.want = 0; clearTimeout(lean.t); cv.classList.remove('held'); }; for (const e of ['pointerup', 'pointercancel', 'lostpointercapture']) cv.addEventListener(e, rel);
let dive = 0, diving = 0; function again() { if (reduced) { scrollTo(0, 0); return; } diving = 1; }

// ---- readout
const grp = s => s.replace(/\B(?=(\d{3})+(?!\d))/g, ','); let lastFar = '';
function readout(Z) { const v = 10 ** Z; let s; if (v >= 100) { const e = Math.floor(L(v)) - 2, n = Math.round(v / 10 ** e); s = grp(String(n) + '0'.repeat(Math.max(0, e))); } else if (v >= 1) s = v.toFixed(v < 10 ? 2 : 1); else { const d = Math.ceil(-L(v)) + 2, f = v.toFixed(Math.min(d, 20)).split('.')[1]; s = '0.' + f.replace(/(\d{3})(?=\d)/g, '$1 '); }
  if (s === lastFar) return; lastFar = s; const m = v >= 1 ? s.match(/^([^0]*?[1-9][\d.]*?)((?:,?0)*(?:,000)*)$/) : s.match(/^([0. ]*)(.*)$/); far.replaceChildren(h('i', 'This page is'), ...(v >= 100 && m ? [m[1], h('s', m[2])] : v < 1 && m ? [h('s', m[1]), m[2]] : [s]), h('i', `metres ${P ? 'wide' : 'tall'}`)); }

// ---- draw
let dsk; const loadDesk = () => { dsk = plate.desk(P, P ? (coarse ? 520 : 640) : 620); T.desk && gl.deleteTexture(T.desk); T.desk = tex(dsk.cv, { pre: 1 }); const [c, x] = (() => { const c = document.createElement('canvas'); c.width = 1060; c.height = 680; return [c, c.getContext('2d')]; })(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `900 ${P ? 200 : 210}px Epilogue`; x.letterSpacing = '-13px'; x.fillText('Jerry Zhu', 523, 575); T.over = tex(c); dsk.P = P; };
const colA = [[1.0, .72, .42], [.48, .55, 1.0]], colB = [[1.05, .80, .42], [.85, .34, .16]];
const X = {
  galaxy: (g, k, Z) => { const s = 1 - smooth(19.9, 21.0, Z); return [ARM[0] * s, ARM[1] * s - (P ? .06 : .115) * (1 - s)]; },
  orrery: (g, k, Z) => { set(g, 'sun', ...SUN); const s = smooth(11.0, 12.5, Z); return [SUN[0] * s, SUN[1] * s]; },
  earth: () => { bind('earth'); }, field: () => { bind('turf'); }, lakes: () => { bind('region'); }, near: () => { bind('region'); },
  hand: g => { bind('hand'); set(g, 'ext', 0, 0, 1.8, 1.8); }, disc: g => { bind('disc'); set(g, 'ext', 0, 0, .24, .24); },
  atom: (g, k, Z, u) => { const s = u ? smooth(-9.75, -9.35, Z) : 0; set(g, 'ca', ...colA[0].map((v, i) => lerp(v, colB[0][i], s))); set(g, 'cb', ...colA[1].map((v, i) => lerp(v, colB[1][i], s))); set(g, 'lat', u); },
  die: g => { const l = U(g, 'blk[0]')[0]; gl.uniform4fv(l, BL.flatMap(b => b.d)); set(g, 'hot', hot.i); set(g, 'flip', P ? 1 : 0); }, board: g => set(g, 'flip', P ? 1 : 0),
  desk: (g, k, Z) => { bind('desk'); bind('over', 1); set(g, 'scr', ...plate.SCR); set(g, 'dsz', ...dsk.B); set(g, 'gz', 10 ** (Z0 - 21)); const s = smooth(-1.15, ZE() + .05, Z), F = P ? [0, -.10] : [.60, .20]; return [lerp(F[0] * s, plate.SCR[0], dive), lerp(F[1] * s, plate.SCR[1], dive)]; },
};
const bind = (n, u = 0) => { gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, T[n]); };
let offD = [0, 0];
function draw(name, fade, Z, t, u, wait) {
  if (fade <= .002) return; const src = name === 'metal2' ? 'metal' : name === 'hand' || name === 'disc' ? 'image' : name, g = prog(src, wait); if (!g) return; gl.useProgram(g.p); const k = 10 ** Z / N[name]; set(g, 'res', W, H); set(g, 'cen', pan.x * W / innerWidth, -pan.y * W / innerWidth); set(g, 'k', k); set(g, 'fade', fade); set(g, 'time', t); set(g, 'Z', Z); set(g, 'clipR', 0, 0, 0, 0); gl.uniform1i(U(g, 't0')[0], 0); gl.uniform1i(U(g, 't1')[0], 1);
  const o = X[name]?.(g, k, Z, u) || [0, 0]; set(g, 'off', ...o); if (name === 'desk') offD = o; gl.drawArrays(gl.TRIANGLES, 0, 3);
}
const vis = (z, a, b) => Math.exp(-Math.pow(Math.abs(z) / (z > 0 ? a : b), 4));
function words(Z, u, t) {
  const px = innerWidth / W, m = M * px, cx = innerWidth / 2 + pan.x, cy = innerHeight / 2 + pan.y;
  for (const c of caps) { const d = Z - c.z, dd = c.up ? -d : d, on = u === (c.up ? 1 : 0) || (c === caps[14] && Z < -9.6); let a = on ? vis(dd, .27, .25) : 0; if (c === caps[0]) a = on ? vis(Math.min(0, d), 1, .3) : 0; if (dive) a = c === caps[0] ? smooth(.82, .96, dive) : 0; if (a < .01) { if (c.v) { c.v = 0; c.el.style.visibility = 'hidden'; } continue; } const s = dive ? 1 : 10 ** -(d * .8), [x, y] = P ? c.pat : c.at; c.v = 1; c.el.style.visibility = 'visible'; c.el.classList.toggle('live', a > .5); c.el.style.opacity = a; c.el.style.transform = `translate(${x * innerWidth * s + pan.x}px,${y * innerHeight * s + pan.y}px) scale(${s})`; }
  const kd = 10 ** Z / N.die, da = u ? vis(Z - ZD(), .3, .24) : 0;
  for (const b of BL) { if (da < .02) { if (b.v) { b.v = 0; b.el.style.visibility = 'hidden'; } continue; } b.v = 1; let [x, y, w, q] = b.d; if (P) [x, y, w, q] = [-y, x, q, w]; const s = m / kd, hh = q * 2 * s, ww = w * 2 * s, sc = ww / (P ? 156 : 260); b.el.style.visibility = 'visible'; b.el.style.opacity = da; b.el.classList.toggle('live', da > .5); b.el.style.width = (P ? 156 : 260) + 'px'; b.el.style.height = hh / sc + 'px'; b.el.style.transform = `translate(${cx + (x - w) * s}px,${cy - (y + q) * s}px) scale(${sc})`; }
  const la = u ? smooth(ZE() - .16, ZE() - .03, Z) * (1 - smooth(0, .25, dive)) : 0; letter.style.visibility = la > .01 ? 'visible' : 'hidden'; letter.style.opacity = la; letter.classList.toggle('live', la > .6);
  if (la > .01) { const s = m / (10 ** Z / N.desk), pp = dsk.paper, fit = pp[2] * s * .80 / letter.offsetWidth; letter.style.transform = `translate(${(pp[0] - offD[0]) * s + pan.x}px,${-(pp[1] - offD[1]) * s + pan.y}px) rotate(${-pp[4]}rad) scale(${fit})`; }
}
function pass(Z, u, t, v, wait) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, W, H); gl.clearColor(.006, .008, .02, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const A = aspK; if (!u) { for (const [n, a, b, c] of down) if (Z < a && Z > c - A) draw(n, smooth(a, b, Z), Z, t, 0, wait); } else for (const [n, lo, hi] of up) { const f = upFade[n]; if (Z > lo - A && (!f || Z < f[1])) draw(n, f ? 1 - smooth(f[0], f[1], Z) : 1, Z, t, 1, wait); }
  if (dive > .8) draw('galaxy', smooth(.82, 1, dive), Z0, t, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disable(gl.BLEND); const g = prog('post', 1); gl.useProgram(g.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rt); gl.uniform1i(U(g, 't')[0], 0); set(g, 'res', W, H); set(g, 'v', v); set(g, 'time', t); set(g, 'hold', lean.v); const li = u ? 0 : (1 - smooth(-.72, -.52, Z)) * smooth(-3.25, -3.0, Z); set(g, 'lit', li); far.classList.toggle('ink', li > .5); set(g, 'cen', pan.x / innerWidth, -pan.y / innerHeight); gl.drawArrays(gl.TRIANGLES, 0, 3);
}
size(); route(); addEventListener('resize', () => { size(); route(); if (dsk && dsk.P !== P) loadDesk(); });
const stage = document.fonts.load('900 40px Epilogue'), coast = fetch('./coast.json').then(r => r.json()); let frame = 0, lastZ = Z0, vs = 0;
const jobs = [() => T.earth = tex(plate.earth(co.world, coarse ? 2048 : 4096), { rep: 1 }), () => T.region = tex(plate.region(co.region, coarse ? 2048 : 4096)), () => T.turf = tex(plate.turf(1024), { rep: 2 }), () => T.hand = tex(plate.hand(coarse ? 1280 : 2048), { pre: 1 }), () => T.disc = tex(plate.discClose(coarse ? 1024 : 2048), { pre: 1 }), loadDesk]; let co;
Promise.all([stage, coast]).then(([, c]) => { co = c; for (const j of jobs) j(); prog('galaxy', 1); loop(tick); });
function tick(t, dt) {
  slow = clamp(slow + (dt > .0235 ? 1 : -2), 0, 100); if (slow >= 100 && qual > .62) { qual -= .13; slow = 0; size(); }
  if (diving) { dive = Math.min(1, dive + dt / 3.2); if (dive >= 1) { diving = 0; dive = 0; scrollTo({ top: 0, behavior: 'instant' }); scroll.raw = scroll.p = 0; lastZ = Z0; seen = 1; } }
  let [Z, u] = sample(scroll.p); const dir = u ? 1 : -1; lean.v = damp(lean.v, lean.want, lean.want ? 2.4 : 5, dt); if (!pan.on && (pan.x || pan.y)) { pan.vx += (-pan.x * 46 - pan.vx * 9.5) * dt; pan.vy += (-pan.y * 46 - pan.vy * 9.5) * dt; pan.x += pan.vx * dt; pan.y += pan.vy * dt; }
  if (!reduced) Z += Math.sin(t * .42) * .006; Z -= lean.v * .10; if (dive) Z = lerp(Z, L(.3 * plate.SCR[3] * (P ? 1 : 1)), smooth(0, 1, dive)); const raw = dive; if (dive) dive = smooth(0, .8, dive);
  const v = dt ? (Z - lastZ) / dt : 0; lastZ = Z; vs = damp(vs, reduced ? 0 : clamp(-v * .05, -.16, .16), 12, dt); pass(Z, u, reduced ? 12 : t, vs, frame < 2); words(Z, u, t); readout(raw ? lerp(Z, Z, 1) : Z); dive = raw;
  if (++frame === 3) { document.body.classList.add('lit'); ready(); }
}
window.stopsAt = () => [...caps.map(c => +c.t.toFixed(4)), +route.die.toFixed(4), 1].join(',');
