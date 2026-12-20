import * as THREE from 'three';
import { rng, clamp, lerp } from '/shared/kit.js';
import { V, surf } from './lib.js';
const C = h => new THREE.Color(h), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
export const sunV = { value: V(0, 1, 0) };

/* A plant is one mesh. Every vertex remembers where it sprouted from and when. */
export class Plant {
  constructor(seed = 1) { this.r = rng(seed); this.p = []; this.q = []; this.n = []; this.c = []; this.v = []; this.t = []; this.k = []; this.u = []; this.i = []; }
  rr(a, b) { return a + (b - a) * this.r(); }
  vert(p, q, n, c, piv, t, k, u, v) { this.p.push(p.x, p.y, p.z); this.q.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.c.push(c.r, c.g, c.b); this.v.push(piv.x, piv.y, piv.z); this.t.push(t); this.k.push(...k); this.u.push(u, v); return this.p.length / 3 - 1; }
  tube(pts, r0, r1, t0, t1, c0, c1 = c0, sides = 7, knob = 0) {
    c0 = C(c0); c1 = C(c1); let prev = null, N = V(1, 0, .13), T = V(0, 0, 0), n = pts.length;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1); T.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(); N.addScaledVector(T, -N.dot(T)).normalize(); const B = V(0, 0, 0).crossVectors(T, N), row = [], col = c0.clone().lerp(c1, u), rad = lerp(r0, r1, u) * (1 + knob * Math.sin(i * 2.1));
      for (let j = 0; j < sides; j++) { const a = j / sides * 6.2832, d = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)), q = pts[i].clone().addScaledVector(d, rad); row.push(this.vert(q, q, d, col, pts[i], lerp(t0, t1, u), [0, 0, 0], u * 10, a)); }
      if (prev) for (let j = 0; j < sides; j++) { const a = prev[j], b = prev[(j + 1) % sides], c = row[j], d = row[(j + 1) % sides]; this.i.push(a, b, c, b, d, c); } prev = row;
    } return this;
  }
  _sheet(base, dir, up, L, W, o) {
    const s = V(0, 0, 0).crossVectors(dir, up).normalize(), n = V(0, 0, 0).crossVectors(s, dir).normalize(), S = o.segs, out = [], c = base.clone(); const vs = o.vs;
    for (let i = 0; i <= S; i++) {
      const u = i / S, a = o.curl * (o.curlPow ? u ** o.curlPow : u), d = dir.clone().multiplyScalar(Math.cos(a)).addScaledVector(n, -Math.sin(a)), m = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(dir, Math.sin(a)), w = W * o.shape(u);
      for (const v of vs) { const av = Math.abs(v), h = (o.cup * v * v + o.fold * av) * w + o.wave * L * .05 * Math.sin(u * 14 + v * 3 + o.ph) * av; out.push([c.clone().addScaledVector(s, v * w).addScaledVector(m, h), m.clone().addScaledVector(s, -(o.cup * 2 * v + o.fold * Math.sign(v))).normalize(), u, v]); }
      c.addScaledVector(d, L / S);
    } return out;
  }
  leaf(base, dir, up, L, W, o = {}) {
    o = { shape: u => Math.sin(Math.PI * Math.pow(u, .75)) ** .9, curl: .6, fold: .25, cup: 0, wave: 0, segs: 7, vs: [-1, -.5, 0, .5, 1], t: .5, c0: '#3d6b35', c1: null, kind: 1, flap: 0, bloom: 0, ph: this.r() * 9, ...o };
    const A = this._sheet(base, dir, up, L, W, o), Q = o.closed ? this._sheet(base, o.closed.dir, o.closed.up, L, W * .6, { ...o, curl: o.closed.curl ?? -.6, cup: 1.1 }) : A, c0 = C(o.c0), c1 = C(o.c1 || o.c0), j = this.rr(.86, 1.12), st = this.p.length / 3, m = o.vs.length;
    for (let i = 0; i < A.length; i++) { const [p, n, u, v] = A[i], c = c0.clone().lerp(c1, u).multiplyScalar(j); this.vert(p, Q[i][0], n, c, base, o.t, [o.kind, o.flap * Math.abs(v), o.bloom], u, v); }
    for (let i = 0; i < o.segs; i++) for (let k = 0; k < m - 1; k++) { const a = st + i * m + k; this.i.push(a, a + m, a + 1, a + 1, a + m, a + m + 1); } return this;
  }
  flower(base, axis, R, n, o = {}) { // whorl of petals that can close into a bud
    axis = axis.clone().normalize(); const s = Math.abs(axis.y) > .9 ? X : Y, a = V(0, 0, 0).crossVectors(axis, s).normalize(), b = V(0, 0, 0).crossVectors(axis, a);
    for (let i = 0; i < n; i++) { const th = i / n * 6.2832 + (o.tw || 0), d = a.clone().multiplyScalar(Math.cos(th)).addScaledVector(b, Math.sin(th)), open = o.open ?? 1.1, dir = axis.clone().multiplyScalar(Math.cos(open)).addScaledVector(d, Math.sin(open)), up = axis.clone().multiplyScalar(Math.sin(open)).addScaledVector(d, -Math.cos(open));
      const cd = axis.clone().addScaledVector(d, .22).normalize(), cu = d.clone().multiplyScalar(-1).addScaledVector(axis, .22).normalize();
      this.leaf(base.clone().addScaledVector(d, R * .06), dir, up, R, R * (o.w ?? .42), { kind: 2, curl: o.curl ?? .5, cup: o.cup ?? .35, fold: 0, wave: o.wave ?? .3, segs: 6, t: o.t ?? .8, c0: o.c0, c1: o.c1, shape: o.shape || (u => Math.pow(Math.sin(Math.PI * Math.pow(Math.max(u, .03), .6) * .86), .6) * (.35 + .65 * Math.min(1, u * 2))), closed: { dir: cd, up: cu, curl: -.35 }, bloom: 1 }); }
    return this;
  }
  ball(c, r, col, t, k = 3, sq = 1, n = 8) { const st = this.p.length / 3; col = C(col); for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const a = i / n * Math.PI, b = j / n * 6.2832, d = V(Math.sin(a) * Math.cos(b), Math.cos(a) * sq, Math.sin(a) * Math.sin(b)); const p = c.clone().addScaledVector(d, r); this.vert(p, p, d.normalize(), col, c, t, [k, 0, 0], i / n, j / n); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = st + i * (n + 1) + j; this.i.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1); } return this; }
  geo() { const g = new THREE.BufferGeometry(), f = (n, a, s) => g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(a), s)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aP', this.v, 3); f('aQ', this.q, 3); f('aT', this.t, 1); f('aK', this.k, 3); f('uv', this.u, 2); g.setIndex(this.i); g.computeBoundingSphere(); g.boundingSphere.radius *= 1.1; return g; }
}
/* curve helpers */
export const bend = (a, d, L, n, f) => { const o = [a.clone()], p = a.clone(), v = d.clone().normalize(); for (let i = 1; i <= n; i++) { f(v, i / n); v.normalize(); p.addScaledVector(v, L / n); o.push(p.clone()); } return o; };
const along = (pts, u) => { const x = clamp(u) * (pts.length - 1), i = Math.min(pts.length - 2, x | 0); return pts[i].clone().lerp(pts[i + 1], x - i); };
const tan = (pts, u) => { const i = Math.min(pts.length - 2, (clamp(u) * (pts.length - 1)) | 0); return pts[i + 1].clone().sub(pts[i]).normalize(); };
const radial = a => V(Math.cos(a), 0, Math.sin(a));

/* ---------- material: leaves are lit through as well as on ---------- */
const trans = THREE.ShaderChunk.lights_fragment_begin.replaceAll('RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', m => m + '\n reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.15,1.2,.5)*max(0.,dot(-geometryNormal,directLight.direction))*gT*.5;');
export function plantMat(u = {}) {
  const un = { uG: { value: 1 }, uB: { value: 1 }, uT: { value: 0 }, uS: { value: .02 }, uF: { value: 0 }, ...u };
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .55 });
  surf(m, `float k=vK.x;gT=0.;
    if(k>.5&&k<1.5){float a=abs(uv.y);float ve=smoothstep(.07,.0,a);float lat=abs(fract((uv.x*9.-a*1.6))-.5);ve=max(ve,smoothstep(.1,.0,lat)*.55*(1.-a*.6));col*=.86+.3*vnoise(op*34.);col=mix(col,col*1.45+vec3(.02,.03,.0),ve*.75);gH=(1.-ve)*.004+.003*sin(a*3.);gR=.42+.2*vnoise(op*60.);gT=.9;col=mix(col,col*vec3(1.2,.95,.5),smoothstep(.75,1.,uv.x)*vnoise(op*9.)*.7);}
    else if(k>1.5&&k<2.5){float st=vnoise(vec2(uv.y*16.,uv.x*2.));col*=.85+.3*st;col=mix(col,col*col*1.2,smoothstep(.5,.0,uv.x)*.6);gH=st*.002;gR=.6;gT=1.;}
    else if(k>2.5&&k<3.5){gR=.28;col*=.9+.2*vnoise(op*50.);gT=.15;}
    else if(k>3.5){gE=col*1.6;gT=.4;}
    else{col*=.75+.45*vnoise(vec3(op.xz*60.,op.y*14.));gH=vnoise(vec3(op.xz*90.,op.y*18.))*.004;gR=.7;gT=.1;}`,
    { uniforms: un, pars: 'varying vec3 vK;float gT;', vpars: 'varying vec3 vK;attribute vec3 aP,aQ,aK;attribute float aT;uniform float uG,uB,uT,uS,uF;',
      vert: `vK=aK;{float s=clamp((uG*1.16-aT)/.14,0.,1.);s=s*s*(3.-2.*s);s*=1.+.18*sin(s*3.1416)*step(.5,aK.x);vec3 pp=mix(aQ,position,aK.z>0.?clamp(uB*1.4-fract(aT*37.)*.4,0.,1.):1.);transformed=aP+(pp-aP)*s;
        vec3 w=vec3(0.);\n#ifdef USE_INSTANCING\nw=instanceMatrix[3].xyz;\n#endif\nfloat ph=w.x*1.7+w.z*2.3;float hh=max(0.,transformed.y);transformed.x+=(sin(uT*1.1+ph+hh*1.5)+.5*sin(uT*2.3+ph*2.))*uS*hh*hh;transformed.z+=cos(uT*.9+ph+hh*2.)*uS*.7*hh*hh;
        transformed+=normal*sin(uT*2.6+ph+aP.x*19.+aP.y*7.)*.0025*step(.5,aK.x);transformed+=normal*aK.y*sin(uT*9.+aP.x*31.+aP.y*23.)*(.25+uF);}` });
  const ob = m.onBeforeCompile; m.onBeforeCompile = s => { ob(s); s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>', trans); }; m.u = un; return m;
}
/** depth material so growth is respected in shadows */
export function plantDepth(un) { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, un); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aP,aQ,aK;attribute float aT;uniform float uG,uB;').replace('#include <begin_vertex>', 'float s=clamp((uG*1.16-aT)/.14,0.,1.);s=s*s*(3.-2.*s);vec3 transformed=aP+(mix(aQ,position,aK.z>0.?clamp(uB,0.,1.):1.)-aP)*s;'); }; return m; }

/* ============ SPECIES ============ */
const G = ['#2f5a2c', '#4d7c35', '#6f9a44', '#8fb35a'];
// the one under the big bell: tall, generous, coral flowers
export function grandiflora() {
  const P = new Plant(11);
  for (let i = 0; i < 46; i++) { const a = Math.PI + (i / 45) * Math.PI + P.rr(-.1, .1), R = radial(a), o = R.clone().multiplyScalar(P.rr(.25, .75)), st = bend(o, Y.clone().addScaledVector(R, .12), P.rr(.3, 1.9), 6, v => { v.x += P.rr(-.05, .05); }); P.tube(st, .016, .01, 0, .3, '#3c4d24', '#55753a', 5); P.leaf(st.at(-1), V(P.rr(-.7, .7), 1, P.rr(.0, .5)).normalize(), V(0, .2, 1), P.rr(.6, .95), P.rr(.15, .22), { t: .15 + i * .008, c0: '#173a20', c1: i % 3 ? '#2f6134' : '#4b8040', curl: P.rr(.6, 1.3), wave: .9, segs: 9, fold: .2 }); }
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4, L = i ? P.rr(1.5, 2.35) : 2.5, pts = bend(radial(a).multiplyScalar(.12), radial(a).multiplyScalar(i ? .42 : .06).add(Y), L, 16, (v, u) => { v.addScaledVector(radial(a), .035 - u * .05); v.x += P.rr(-.04, .04); v.z += P.rr(-.04, .04); });
    P.tube(pts, .03, .011, 0, .6, '#4c5b2c', '#6d8f45');
    for (let j = 0; j < 12; j++) { const u = .1 + j / 12 * .78, b = a + j * 2.4, o = along(pts, u), d = radial(b).addScaledVector(Y, .55).normalize(); P.leaf(o, d, Y, P.rr(.3, .5) * (1.15 - u * .5), .11, { t: u * .6 + .03, curl: P.rr(.7, 1.4), fold: .2, wave: .6, c0: G[(j + i) % 2], c1: G[1 + (j % 2)], segs: 8 }); }
    const tip = pts.at(-1), ax = tan(pts, 1).addScaledVector(radial(a), .5).addScaledVector(Z, .5).normalize(), R = P.rr(.26, .36), t = .66 + i * .025, w = i % 3;
    const c0 = ['#c8334a', '#e0604a', '#d94a6a'][w], c1 = ['#ff9a86', '#ffc59a', '#ffb0b8'][w];
    P.flower(tip, ax, R, 7, { open: 1.25, curl: .7, c0, c1, t, w: .46, wave: .7 }); P.flower(tip, ax, R * .82, 6, { open: .85, curl: .35, c0, c1, t: t + .03, tw: .4, w: .48, wave: .6 }); P.flower(tip, ax, R * .55, 5, { open: .5, curl: 0, c0, c1, t: t + .06, tw: .9, w: .5 });
    for (let j = 0; j < 12; j++) { const b = j * 2.4, d = ax.clone().addScaledVector(radial(b), .35).normalize(), q = tip.clone().addScaledVector(d, R * .42); P.tube([tip, tip.clone().lerp(q, .5), q], .004, .002, t, t + .05, '#f0c060'); P.ball(q, .012, '#ffd76a', t + .06, 3, 1, 5); }
  } return P;
}
// leaves are matrices: square leaflets in strict 6x6 tables
export function matrix() {
  const P = new Plant(3), stem = bend(V(0, 0, 0), V(.1, 1, 0), 1.5, 18, (v, u) => { v.x += Math.sin(u * 7) * .05; v.z += Math.cos(u * 5) * .04; }); P.tube(stem, .03, .012, 0, .6, '#54623a', '#7d9a5a');
  for (let i = 0; i < 9; i++) {
    const u = .16 + i / 9 * .84, o = along(stem, u), a = i * 2.4 + .6, out = radial(a), L = .42 - u * .13, arm = bend(o, out.clone().addScaledVector(Y, 1.2), .24, 6, v => v.addScaledVector(out, .16)); const t = u * .6; P.tube(arm, .012, .007, t, t + .06, '#7d9a5a');
    const e = arm.at(-1), f = out.clone().addScaledVector(Y, .35).normalize(), s = V(0, 0, 0).crossVectors(f, Y).normalize(), nn = V(0, 0, 0).crossVectors(s, f).normalize(), N = 6, c = L / N;
    P.tube([e, e.clone().addScaledVector(f, L * .5), e.clone().addScaledVector(f, L)], .006, .003, t + .05, t + .14, '#9dbb6c');
    for (let r = 0; r < N; r++) { const ro = e.clone().addScaledVector(f, (r + .12) * c); P.tube([ro.clone().addScaledVector(s, -L / 2), ro, ro.clone().addScaledVector(s, L / 2)], .0028, .0028, t + .07 + r * .02, t + .09 + r * .02, '#a9c67c', '#a9c67c', 4);
      for (let q = 0; q < N; q++) { const hot = (r * 5 + q * 3 + i) % 11 === 0, b = ro.clone().addScaledVector(s, (q + .5) * c - L / 2); P.leaf(b, f.clone().addScaledVector(nn, P.rr(.05, .35)).normalize(), nn, c * .82, c * .41, { shape: () => 1, segs: 2, vs: [-1, 0, 1], curl: .25, fold: .12, t: t + .1 + (r + q) * .018, c0: hot ? '#e8a93a' : ['#2e6d5a', '#3f8a68', '#2a5f58'][(r + q) % 3], c1: hot ? '#ffd97a' : '#7cc09a', kind: hot ? 2 : 1 }); } }
  } return P;
}
// a pitcher plant: a container that boots, opens a lid, and holds something red
export function pitcher() {
  const P = new Plant(8);
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4 + 1.3, R = radial(a), H = i ? P.rr(.5, .95) : 1.15, w = .055 + H * .07, path = bend(R.clone().multiplyScalar(.05), R.clone().multiplyScalar(i ? .75 : .15).add(Y), H, 22, (v) => v.addScaledVector(Y, .06)), st = P.p.length / 3, S = 18, c0 = C('#5d7f36'), c1 = C('#b5c766'), c2 = C('#8c1f2c'), t0 = .05 + i * .06;
    let N = V(0, 0, 0).crossVectors(tan(path, .5), Y).normalize(); const prof = u => .25 + 1.05 * Math.sin(Math.min(1, u * 1.15) * 1.75) ** 1.5 * (1 - .22 * u);
    const rows = [];
    for (let k = 0; k <= 30; k++) { // outside, lip, then inside
      const u = k <= 22 ? k / 22 : 1 - (k - 22) / 8 * .7, inn = k > 22, T = tan(path, u), B = V(0, 0, 0).crossVectors(T, N).normalize(), rad = w * prof(u) * (inn ? .86 : 1) * (k === 22 ? 1.22 : 1) + (k === 21 ? w * .12 : 0), o = along(path, u), row = [];
      for (let j = 0; j <= S; j++) { const b = j / S * 6.2832, d = N.clone().multiplyScalar(Math.cos(b)).addScaledVector(B, Math.sin(b)), q = o.clone().addScaledVector(d, rad), vein = Math.abs(Math.sin(b * 6 + u * 2)) ** 8, c = c0.clone().lerp(c1, u).lerp(c2, inn ? .95 : clamp(vein * u * 1.1 + Math.max(0, u - .9) * 5)); row.push(P.vert(q, q, inn ? d.negate() : d, c, o, t0 + u * .5, [inn ? 0 : 3, 0, 0], u, b)); } rows.push(row);
    }
    for (let k = 0; k < 30; k++) for (let j = 0; j < S; j++) { const a = rows[k][j], b = rows[k][j + 1], c = rows[k + 1][j], d = rows[k + 1][j + 1]; P.i.push(a, b, c, b, d, c); }
    const tip = path.at(-1), T = tan(path, 1); const hinge = tip.clone().addScaledVector(R, -w * .95).addScaledVector(T, .01);
    P.leaf(hinge, T.clone().addScaledVector(R, .55).normalize(), T.clone().addScaledVector(R, -1).normalize(), w * 2.7, w * 1.35, { t: t0 + .5, curl: 1., cup: .25, c0: '#8aa648', c1: '#a43a38', shape: u => Math.sin(Math.PI * (u * .86 + .1)) ** .55, segs: 9, closed: { dir: R.clone().addScaledVector(T, .25).normalize(), up: T.clone(), curl: .2 }, bloom: 1, wave: .25 });
    if (i < 3) P.ball(along(path, .8), w * .7, '#ff5a2a', t0 + .55, 4, .4, 10);
  }
  for (let i = 0; i < 22; i++) { const a = i * 2.4, d = radial(a).addScaledVector(Y, P.rr(.5, 1.6)).normalize(); P.leaf(radial(a).multiplyScalar(.08), d, Y, P.rr(.35, .6), .022, { t: i * .015, c0: G[0], c1: G[2], curl: P.rr(.6, 1.3), shape: u => 1 - u * .95, fold: .6 }); }
  return P;
}
// phyllotaxis: a cone of scales at 137.5 degrees, quantised
export function spiral() {
  const P = new Plant(21), st = bend(V(0, 0, 0), Y, .62, 10, v => { v.x += P.rr(-.03, .03); }); P.tube(st, .03, .035, 0, .35, '#5a6a35', '#86a352');
  const c = st.at(-1); for (let i = 0; i < 7; i++) { const a = i * 2.4; P.leaf(along(st, .1 + i * .07), radial(a).addScaledVector(Y, .4).normalize(), Y, .5, .1, { t: .08 + i * .03, curl: 1., c0: G[0], c1: G[2], wave: .8, segs: 9 }); }
  const N = 230; for (let i = 0; i < N; i++) { const u = i / N, th = i * 2.39996, r = .22 * Math.sqrt(u), y = .16 * (1 - u * u * 1.2), b = c.clone().add(V(Math.cos(th) * r, y, Math.sin(th) * r)), out = radial(th), dir = Y.clone().multiplyScalar(1.1 - u * .95).addScaledVector(out, .2 + u).normalize(), up = Y.clone().addScaledVector(out, -1).normalize(), lvl = Math.round((1 - u) * 5) / 5; P.leaf(b, dir, up, .035 + u * .17, .012 + u * .034, { t: .36 + (1 - u) * .5, curl: .3 + u * .5, cup: .5, fold: 0, kind: 2, segs: 4, vs: [-1, 0, 1], c0: C('#6a2a6e').lerp(C('#e8c05a'), lvl), c1: C('#d58ad0').lerp(C('#fff0b0'), lvl), shape: u => Math.sin(Math.PI * Math.min(1, u * .8 + .18)) ** .6 }); }
  return P;
}
// a flower, inside of which is the flower
export function nested() {
  const P = new Plant(5), st = bend(V(0, 0, 0), V(.1, 1, 0), .72, 12, (v, u) => v.x -= .03 * u); P.tube(st, .026, .016, 0, .4, '#56683a', '#89a860'); const t = st.at(-1);
  for (let i = 0; i < 8; i++) { const a = i * 2.4; P.leaf(along(st, .06 + i * .05), radial(a).addScaledVector(Y, .7).normalize(), Y, .46, .085, { t: .05 + i * .025, curl: 1.1, c0: '#33604a', c1: '#6da27c', segs: 9 }); }
  const ax = V(0, .85, .5).normalize(); for (let k = 0; k < 5; k++) { const R = .5 * .68 ** k, b = t.clone().addScaledVector(ax, .34 * (1 - .68 ** k)); P.flower(b, ax, R, 6, { open: 1.2 - k * .1, curl: .75, tw: k * .52, t: .42 + k * .1, c0: ['#e9e2f4', '#b9a6e6', '#7f6cd0', '#5546b0', '#ffcf5a'][k], c1: ['#ffffff', '#e2d6ff', '#b4a2f0', '#8f7ae0', '#fff0b4'][k], w: .4, wave: .3 }); if (k < 4) P.tube([b, b.clone().addScaledVector(ax, R * .3)], .012 * .7 ** k, .009 * .7 ** k, .45 + k * .1, .5 + k * .1, '#c3d69a'); } return P;
}
// bonsai: a full tree at a tenth of the size
export function bonsai() {
  const P = new Plant(31); const tr = (o, d, L, r, lv, t) => { const pts = bend(o, d, L, 7, v => { v.x += P.rr(-.22, .22); v.z += P.rr(-.22, .22); v.y += lv < 2 ? .05 : -.02; }); P.tube(pts, r, r * .62, t, t + .13, '#5b4636', '#7a6450', 8, lv < 2 ? .1 : 0); const e = pts.at(-1);
    if (lv >= 4) { for (let i = 0; i < 16; i++) { const b = e.clone().add(V(P.rr(-.035, .035), P.rr(-.005, .022), P.rr(-.035, .035))), a = P.rr(0, 6.28); P.leaf(b, radial(a).addScaledVector(Y, .5).normalize(), Y, .019, .007, { t: Math.min(.95, t + .14 + P.r() * .15), segs: 2, vs: [-1, 0, 1], c0: ['#3d6a2c', '#5c8a38', '#88ab4a'][i % 3], c1: '#a9c765', curl: .3 }); } return; }
    const n = lv ? 3 : 4; for (let i = 0; i < n; i++) { const a = i / n * 6.28 + P.rr(-.6, .6) + lv; const q = along(pts, i === 0 ? 1 : P.rr(.55, 1)); tr(q, tan(pts, 1).multiplyScalar(.35).add(radial(a)).addScaledVector(Y, lv ? .16 : .45), L * P.rr(.58, .74), r * .55, lv + 1, t + .13); } };
  tr(V(0, 0, 0), V(.45, 1, .1), .12, .024, 0, 0); for (let i = 0; i < 7; i++) { const a = i * .9; P.tube(bend(V(0, .01, 0), radial(a).addScaledVector(Y, .1), .07, 5, v => v.y -= .16), .011, .003, 0, .1, '#5b4636'); } return P;
}
// 66 stems of paired wings. 132 in all, one per star
export function wings() {
  const P = new Plant(17); for (let i = 0; i < 66; i++) { const u = i / 66, a = i * 2.39996, R = radial(a), L = P.rr(.75, 1.75) * (1 - u * .25), pts = bend(R.clone().multiplyScalar(.14 * Math.sqrt(u)), Y.clone().addScaledVector(R, .12 + u * .5), L, 10, (v, k) => v.addScaledVector(R, .035 * k)); P.tube(pts, .007, .003, u * .2, .55 + u * .2, '#67783f', '#a8a05a', 5); const e = pts.at(-1), t = .62 + u * .25, f = radial(a + 1.2 + P.rr(-.5, .5)).addScaledVector(Y, .35).normalize(), s = V(0, 0, 0).crossVectors(f, Y).normalize(); P.ball(e, .015, '#8c5a36', t, 3, 1.3, 6);
    for (const g of [-1, 1]) P.leaf(e, s.clone().multiplyScalar(g).addScaledVector(f, .45).addScaledVector(Y, .42).normalize(), Y.clone().addScaledVector(s, -g * .5).normalize(), .21, .052, { t: t + .04, kind: 2, flap: .032, segs: 7, vs: [-1, -.4, .2, 1], curl: .55, fold: 0, c0: '#d98a4a', c1: i % 7 ? '#fbeccb' : '#f3a35a', shape: u => (.3 + u * 1.1) * (u > .8 ? 1 - (u - .8) * 3.8 : 1) }); }
  for (let i = 0; i < 14; i++) { const a = i * 2.4; P.leaf(radial(a).multiplyScalar(.08), radial(a).addScaledVector(Y, .8).normalize(), Y, .4, .05, { t: i * .02, c0: G[0], c1: G[2], curl: 1.2, segs: 8 }); } return P;
}
// espalier: branches part, and merge again
export function graph() {
  const P = new Plant(44), cols = ['#5e4a36', '#6d5840']; const X0 = [-.66, -.33, 0, .33, .66], rows = 6, dy = .27, node = (c, r) => V(X0[c], .18 + r * dy, Math.sin(c * 3 + r) * .02);
  P.tube([V(0, 0, 0), V(.01, .09, .01), node(2, 0)], .032, .026, 0, .08, cols[0]);
  const E = [[2, 0, 1, 1], [2, 0, 2, 1], [2, 0, 3, 1], [1, 1, 0, 2], [1, 1, 1, 2], [2, 1, 2, 2], [3, 1, 4, 2], [3, 1, 2, 2], [0, 2, 0, 3], [1, 2, 0, 3], [1, 2, 2, 3], [2, 2, 2, 3], [4, 2, 4, 3], [4, 2, 3, 3], [0, 3, 1, 4], [2, 3, 1, 4], [2, 3, 3, 4], [3, 3, 3, 4], [4, 3, 4, 4], [1, 4, 2, 5], [3, 4, 2, 5], [4, 4, 4, 5], [1, 4, 0, 5]];
  E.forEach(([a, r, b, s], i) => { const A = node(a, r), B = node(b, s), pts = []; for (let k = 0; k <= 10; k++) { const u = k / 10, e = u * u * (3 - 2 * u); pts.push(V(lerp(A.x, B.x, e), lerp(A.y, B.y, u), lerp(A.z, B.z, u) + Math.sin(u * 3.14) * .02)); } const t = .08 + r * .13; P.tube(pts, .02 - r * .0022, .018 - s * .0022, t, t + .13, cols[0], cols[1]);
    for (let k = 0; k < 7; k++) { const u = P.r(), o = along(pts, u), a = P.rr(0, 6.28); P.leaf(o, V(Math.cos(a), P.rr(-.1, .7), Math.sin(a) * .8).normalize(), Z, P.rr(.1, .17), .042, { t: t + .08 + u * .1, c0: G[k % 3], c1: G[1 + k % 3], curl: .7, wave: .6 }); } });
  for (let r = 1; r < rows; r++) for (let c = 0; c < 5; c++) if (E.some(e => e[2] === c && e[3] === r)) { const n = E.filter(e => e[2] === c && e[3] === r).length, o = node(c, r).add(V(0, 0, .035)); if (n > 1) { P.ball(o, .045, '#c22f2a', .2 + r * .13, 3, .92, 10); P.leaf(o.clone().add(V(0, .035, 0)), V(.4, 1, .2).normalize(), Z, .05, .012, { t: .24 + r * .13 }); } else P.flower(o, Z, .06, 5, { c0: '#f3c9cf', c1: '#fff6f2', t: .25 + r * .13, w: .5, open: 1.3, curl: .2 }); }
  for (let r = 0; r < rows; r++) P.tube([V(-.78, .18 + r * dy, -.02), V(0, .178 + r * dy, -.02), V(.78, .18 + r * dy, -.02)], .0025, .0025, 0, 0, '#8e949a', '#8e949a', 4); for (const x of [-.78, .78]) P.tube([V(x, 0, -.02), V(x, .9, -.02), V(x, 1.62, -.02)], .016, .014, 0, 0, '#7b6a55'); return P;
}
// cactus: grown from scratch, every spine placed by hand
export function cactus() {
  const P = new Plant(60); const body = (o, R, H, t, ribs) => { const st = P.p.length / 3, n = 26, m = ribs * 6; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = i / n, b = j / m * 6.2832, rib = Math.abs(Math.cos(b * ribs / 2)) ** .6, rad = R * Math.sin(Math.PI * Math.min(.5, (u + .12) * 1.4)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .55) / .45) ** 2)) * (.8 + .2 * rib), p = V(Math.cos(b) * rad, u * H, Math.sin(b) * rad).add(o); P.vert(p, p, V(Math.cos(b), (u - .45) * 1.8, Math.sin(b)).normalize(), C('#1f4a3e').lerp(C('#6f9f74'), rib * .8), o.clone().add(V(0, u * H * .2, 0)), t + u * .2, [3, 0, 0], u, b); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = st + i * (m + 1) + j; P.i.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); }
    for (let j = 0; j < ribs; j++) for (let i = 1; i < 11; i++) { const u = i / 11.5, b = j / ribs * 6.2832, rad = R * Math.sin(Math.PI * Math.min(.5, (u + .12) * 1.4)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (u - .55) / .45) ** 2)), q = V(Math.cos(b) * rad, u * H, Math.sin(b) * rad).add(o), d = V(Math.cos(b), (u - .4) * 1.6, Math.sin(b)).normalize(); P.ball(q, R * .035, '#e8dcb0', t + .25, 0, 1, 4); for (let k = 0; k < 5; k++) { const e = d.clone().add(V(P.rr(-.7, .7), P.rr(-.7, .7), P.rr(-.7, .7))).normalize(); P.tube([q, q.clone().addScaledVector(e, R * .22)], .0022, .0006, t + .28 + u * .1, t + .34 + u * .1, '#f2e6bd', '#c8743c', 4); } }
    const top = o.clone().add(V(0, H * 1.0, 0)); for (let k = 0; k < 5; k++) { const a = k * 1.3, b = top.clone().addScaledVector(radial(a), k ? R * .3 : 0).add(V(0, -R * .04, 0)), ax = Y.clone().addScaledVector(radial(a), k ? .5 : 0); P.flower(b, ax, R * .42, 11, { c0: '#d8246a', c1: '#ffa0b4', t: t + .5 + k * .03, w: .22, open: .85 }); P.flower(b, ax, R * .3, 9, { c0: '#e84a7a', c1: '#ffd0c8', t: t + .54 + k * .03, w: .24, open: .5, tw: .3 }); } };
  body(V(0, 0, 0), .34, .62, 0, 13); body(V(.42, 0, .18), .17, .28, .12, 11); body(V(-.36, 0, .26), .14, .2, .18, 10); body(V(.2, 0, .44), .09, .12, .24, 9); return P;
}
/* ---------- the green crowd ---------- */
export function fern(seed = 2, n = 13, L0 = 1.1) { const P = new Plant(seed); for (let i = 0; i < n; i++) { const a = i * 2.4, R = radial(a), L = L0 * P.rr(.7, 1.1), pts = bend(V(0, 0, 0), Y.clone().addScaledVector(R, P.rr(.4, .9)), L, 12, (v, u) => { v.y -= .11 + u * .12; v.addScaledVector(R, .03); }); P.tube(pts, .009, .002, 0, 0, '#4b5a2a', '#7c9a4a', 4); for (let k = 1; k < 17; k++) { const u = k / 17, o = along(pts, u), T = tan(pts, u), s = V(0, 0, 0).crossVectors(T, Y).normalize(), w = L * .23 * Math.sin(Math.PI * Math.min(1, u * .8 + .17)); for (const g of [-1, 1]) P.leaf(o, s.clone().multiplyScalar(g).addScaledVector(T, .45).normalize(), Y, w, w * .17, { t: 0, segs: 3, vs: [-1, 0, 1], c0: G[0], c1: G[2], curl: .5, shape: u => (1 - u * .9) }); } } return P; }
export function broad(seed = 4, n = 11, L0 = 1.2) { const P = new Plant(seed); for (let i = 0; i < n; i++) { const a = i * 2.4, R = radial(a), pts = bend(V(0, 0, 0), Y.clone().addScaledVector(R, .25 + i * .05), L0 * P.rr(.4, .8), 6, v => v.addScaledVector(R, .05)); P.tube(pts, .02, .012, 0, 0, '#4b5a2a', '#7c9a4a', 5); P.leaf(pts.at(-1), R.clone().addScaledVector(Y, .8).normalize(), Y, L0 * P.rr(.5, .85), L0 * .15, { t: 0, c0: i % 3 ? '#234f2d' : '#36683a', c1: '#5f8f43', curl: 1.3, wave: 1, segs: 10, fold: .18 }); } return P; }
export function trail(seed = 6) { const P = new Plant(seed); for (let i = 0; i < 9; i++) { const a = i * 2.4, R = radial(a), pts = bend(V(0, 0, 0), Y.clone().addScaledVector(R, 1), P.rr(.7, 1.6), 12, v => { v.y -= .4; v.x += P.rr(-.1, .1); v.z += P.rr(-.1, .1); }); P.tube(pts, .006, .003, 0, 0, '#56683a', '#7c9a4a', 4); for (let k = 1; k < 18; k++) { const b = P.rr(0, 6.28); P.leaf(along(pts, k / 18), radial(b).addScaledVector(Y, -.2).normalize(), Y, .13, .05, { t: 0, segs: 4, vs: [-1, 0, 1], c0: G[0], c1: G[2], curl: .7 }); } } return P; }
