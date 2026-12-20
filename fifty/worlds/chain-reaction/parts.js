import { THREE, surface, rbox, boxUV, at, Kit, print, solid, letters } from './stage.js';
import { rng } from '/shared/kit.js';
export const R = rng(7);

export function materials(r) {
  const wood = (a, b, c, extra = '') => `void surf(vec2 uv,out vec3 col,out float h,out float ro,out float m){
    vec2 p=uv*vec2(8.,8.);float warp=pf(uv*vec2(2.,6.),vec2(2.,6.))*.5;float ring=pf(vec2(uv.x*2.,uv.y*9.+warp),vec2(2.,9.));float g=sin((uv.y*9.+warp*2.4+ring*.8)*18.849)*.5+.5;
    float fib=pn(vec2(uv.x*14.,uv.y*420.),vec2(14.,420.)),fib2=pn(vec2(uv.x*40.,uv.y*900.),vec2(40.,900.));float pore=smoothstep(.72,.95,fib2)*smoothstep(.3,.7,g);
    col=mix(vec3(${a}),vec3(${b}),g*.55+fib*.3);col=mix(col,vec3(${c}),pore*.5);col*=.86+.28*pf(uv*4.,vec2(4.));h=fib*.35-pore*.5+g*.08;ro=.55+.25*fib-.1*g;m=0.;${extra}}`;
  const S = (c, o) => surface(r, c, o), M = (o, x = {}) => new THREE.MeshStandardMaterial({ ...o, ...x }), m = {};
  const pine = S(wood('.80,.60,.38', '.66,.43,.23', '.36,.2,.1'), { bump: .5 }), oak = S(wood('.40,.275,.18', '.30,.195,.12', '.17,.10,.06', `
    vec2 c=pw(uv*vec2(3.,5.),vec2(3.,5.));float st=smoothstep(.02,.0,abs(c.x-.28))*step(.6,hash12(floor(uv*vec2(3.,5.))));col*=1.-st*.35;float sc=0.;for(int i=0;i<9;i++){float f=float(i);vec2 q=fract(uv+hash22(vec2(f,3.)));float an=hash11(f)*3.14;q=mat2(cos(an),-sin(an),sin(an),cos(an))*(q-.5);sc=max(sc,ln(q.y+.02*sin(q.x*9.),.0016)*smoothstep(.3,.05,abs(q.x)));}col=mix(col,vec3(.62,.45,.3),sc*.6);h-=sc;float pt=smoothstep(.62,.66,pf(uv*9.+3.,vec2(9.)))*smoothstep(.6,.75,pn(uv*3.+9.,vec2(3.)));col=mix(col,vec3(.75,.72,.66),pt*.5);ro=mix(ro,.45,pt);`), { size: 2048, bump: .7 });
  m.pine = M(pine); m.birch = M(pine, { color: 0xffe9cc }); m.walnut = M(pine, { color: 0x8a5a3c }); m.oak = M(oak); m.dark = M(oak, { color: 0x86705f });
  const paint = S(`void surf(vec2 uv,out vec3 col,out float h,out float ro,out float m){float b=pn(vec2(uv.x*12.,uv.y*700.),vec2(12.,700.));float w=pf(uv*6.,vec2(6.));float chip=smoothstep(.73,.745,pf(uv*18.+2.,vec2(18.))+.03*b);col=vec3(.93+.07*b)*(.9+.14*w);col=mix(col,vec3(.62,.46,.3),chip);h=b*.1+w*.2-chip*1.2;ro=.42+.2*w+chip*.4;m=0.;}`, { bump: .5 });
  m.paint = (c, x) => M(paint, { color: c, ...x });
  const brushed = S(`void surf(vec2 uv,out vec3 col,out float h,out float ro,out float m){float b=pn(vec2(uv.x*6.,uv.y*500.),vec2(6.,500.));float w=pf(uv*5.,vec2(5.));float t=smoothstep(.55,.8,pf(uv*8.+5.,vec2(8.)));col=vec3(.92-.1*b)*(1.-.35*t);h=b*.2;ro=.2+.16*b+.35*w*w+t*.25;m=1.;}`, { bump: .12 });
  m.steel = M(brushed, { color: 0xc9ccd0 }); m.brass = M(brushed, { color: 0xe0aa4e }); m.copper = M(brushed, { color: 0xd98255 }); m.iron = M(brushed, { color: 0x55565a, roughness: 1.5 }); m.wire = new THREE.MeshStandardMaterial({ color: 0xd8dade, metalness: 1, roughness: .24 }); m.black = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: .5, metalness: .2 });
  m.wall = M(S(`void surf(vec2 uv,out vec3 col,out float h,out float ro,out float m){vec2 g=uv*vec2(6.,18.);g.x+=.5*mod(floor(g.y),2.);vec2 id=mod(floor(g),vec2(6.,18.)),f=fract(g);vec2 e=min(f,1.-f)*vec2(1.,.5);float wob=pf(uv*vec2(24.,24.),vec2(24.))*.05;float br=smoothstep(.025,.06,min(e.x,e.y)-wob+.02);float n=pf(uv*30.,vec2(30.));float k=hash12(id);col=mix(vec3(.50,.47,.42),mix(vec3(.45,.24,.17),vec3(.62,.37,.26),k),br);float wash=smoothstep(.2,.3,pf(uv*7.+2.,vec2(7.))+.12*n-.06);col*=.7;col=mix(col,vec3(.16,.265,.27)*(.75+.3*n+.22*k),wash*.95);h=br*1.4+n*.8;ro=.93;m=0.;}`, { size: 2048, bump: .5 }));
  m.peg = M(S(`void surf(vec2 uv,out vec3 col,out float h,out float ro,out float m){vec2 f=fract(uv*8.)-.5;float d=length(f);float o=smoothstep(.15,.12,d);float n=pf(uv*20.,vec2(20.));float fb=pn(uv*vec2(160.,30.),vec2(160.,30.));float cp=smoothstep(.70,.72,pf(uv*11.+5.,vec2(11.)));col=mix(mix(vec3(.17,.30,.31)*(.8+.35*n+.08*fb),vec3(.5,.36,.22),cp),vec3(.02,.025,.025),o);col*=1.-.25*smoothstep(.24,.12,d);h=-o*2.+fb*.12;ro=.7;m=0.;}`, { bump: .6 }));
  m.floor = M(S(`void surf(vec2 uv,out vec3 col,out float h,out float ro,out float m){float n=pf(uv*9.,vec2(9.)),k=pf(uv*70.,vec2(70.));float oil=smoothstep(.56,.7,pf(uv*3.+7.,vec2(3.)));col=mix(vec3(.40,.37,.34),vec3(.27,.25,.23),n)*(.8+.35*k);col=mix(col,vec3(.07,.06,.055),oil*.75);h=k*.4;ro=mix(.75,.3,oil);m=0.;}`, { bump: .4 }));
  m.glass = new THREE.MeshPhysicalMaterial({ color: 0xcfe6e2, roughness: .04, metalness: 0, transparent: true, opacity: .2, depthWrite: false, side: THREE.DoubleSide, specularIntensity: 1, clearcoat: 1 });
  m.felt = new THREE.MeshStandardMaterial({ color: 0x7c1f1c, roughness: 1 }); m.soil = new THREE.MeshStandardMaterial({ color: 0x2c1c13, roughness: 1 });
  m.terra = M(paint, { color: 0xb4603c }); m.cork = M(S(`void surf(vec2 uv,out vec3 col,out float h,out float ro,out float m){vec2 c=pw(uv*40.,vec2(40.));float n=pf(uv*20.,vec2(20.));col=mix(vec3(.66,.47,.29),vec3(.42,.27,.15),smoothstep(.3,.8,c.x)+.4*n-.2);h=-c.x;ro=.95;m=0.;}`, { bump: .3, size: 512 }));
  return m;
}

/* ---- print: everything drawn by hand on canvas ---- */
export const D = 200;
const speck = (g, w, h, n, c, s = 1.6) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = R() * s; g.globalAlpha = R() * .5; g.fillRect(R() * w, R() * h, a, a); } g.globalAlpha = 1; };
export const stock = {
  paper(g, w, h, c = '#efe4cb') { g.fillStyle = c; g.fillRect(0, 0, w, h); speck(g, w, h, w * h / 160, '#7a5c36'); const q = g.createRadialGradient(w / 2, h / 2, h * .2, w / 2, h / 2, w * .7); q.addColorStop(0, 'rgba(120,80,30,0)'); q.addColorStop(1, 'rgba(120,80,30,.22)'); g.fillStyle = q; g.fillRect(0, 0, w, h); },
  enamel(g, w, h, c, edge = '#f3ead6') { g.fillStyle = c; g.fillRect(0, 0, w, h); speck(g, w, h, w * h / 300, '#000'); g.strokeStyle = edge; g.lineWidth = h * .022; g.beginPath(); g.roundRect(h * .05, h * .05, w - h * .1, h - h * .1, h * .06); g.stroke(); for (let i = 0; i < 16; i++) { const s = R() * 4 | 0, x = s < 2 ? R() * w : s === 2 ? 0 : w, y = s === 0 ? 0 : s === 1 ? h : R() * h, k = 3 + R() * h * .035; g.fillStyle = '#3a2016'; blob(g, x, y, k * 1.5); g.fillStyle = '#7d3c1d'; blob(g, x, y, k); } },
  wood(g, w, h, c) { g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < h / 1.6; i++) { g.globalAlpha = R() * .13; g.strokeStyle = R() < .5 ? '#2a1307' : '#fff0d8'; g.lineWidth = R() * 2; const y = R() * h; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * .3, y + R() * 10 - 5, w * .6, y + R() * 10 - 5, w, y + R() * 8 - 4); g.stroke(); } g.globalAlpha = 1; }
};
function blob(g, x, y, r) { g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, k = r * (.6 + R() * .7); g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k); } g.fill(); }
/** Text painter in world units: T(size, x, y, text, font, color, {align, w, lh}) ; returns next y. */
export function painter(g, d = D) {
  return (s, x, y, txt, font, color, o = {}) => {
    g.fillStyle = color; g.textAlign = o.align ?? 'left'; g.textBaseline = 'alphabetic'; let z = s * d; g.font = `${z}px ${font}`; if (o.max) while (g.measureText(txt).width > o.max * d && z > 8) g.font = `${z -= 1}px ${font}`;
    if (!o.w) { g.fillText(txt, x * d, y * d); return y + s * (o.lh ?? 1.15); }
    let line = ''; const lh = s * (o.lh ?? 1.15), put = () => { g.fillText(line, x * d, y * d); y += lh; }; for (const q of txt.split(' ')) { const n = line ? line + ' ' + q : q; if (g.measureText(n).width > o.w * d && line) { put(); line = q; } else line = n; } if (line) put(); return y;
  };
}
/** Flat printed object w x h with real thickness; draw(g,T,w,h) in world units. Printed face is +z. */
export function plate(w, h, draw, o = {}) {
  const d = o.d ?? D, map = print(Math.round(w * d), Math.round(h * d), (g, W, H) => draw(g, painter(g, d), W, H)); const th = o.th ?? .06;
  const shape = new THREE.Shape(), r = o.r ?? .06, X = w / 2, Y = h / 2; shape.moveTo(-X + r, -Y); shape.lineTo(X - r, -Y); shape.quadraticCurveTo(X, -Y, X, -Y + r); shape.lineTo(X, Y - r); shape.quadraticCurveTo(X, Y, X - r, Y); shape.lineTo(-X + r, Y); shape.quadraticCurveTo(-X, Y, -X, Y - r); shape.lineTo(-X, -Y + r); shape.quadraticCurveTo(-X, -Y, -X + r, -Y);
  const g = new THREE.ExtrudeGeometry(o.shape ?? shape, { depth: th, bevelEnabled: false, curveSegments: 8 }), p = g.attributes.position, uv = g.attributes.uv; g.translate(0, 0, -th); for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + .5, p.getY(i) / h + .5);
  const face = new THREE.MeshStandardMaterial({ map, roughness: o.rough ?? .55, metalness: o.metal ?? 0, side: o.side ?? THREE.FrontSide }), me = new THREE.Mesh(g, [face, o.edge ?? new THREE.MeshStandardMaterial({ color: o.edgeColor ?? 0x5d3a22, roughness: .7 })]); me.castShadow = me.receiveShadow = true; me.userData = { w, h }; return me;
}
/* ---- parts ---- */
export const cyl = (r, h, seg = 24, r2 = r, s = .5) => boxUV(new THREE.CylinderGeometry(r, r2, h, seg), s, null, 1);
export const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg);
export const tube = (pts, r, seg = 64, rs = 10, closed = false) => new THREE.TubeGeometry(pts.isCurve ? pts : new THREE.CatmullRomCurve3(pts, closed), seg, r, rs, closed);
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function gear(n, mod, th, { hole = .2, spokes = 0, rim = .3, bevel = .025 } = {}) {
  const rp = n * mod / 2, s = new THREE.Shape(), ro = rp + mod * .85, ri = rp - mod * 1.0; for (let i = 0; i < n; i++) for (const [a, r] of [[-.27, ri], [-.2, rp - mod * .1], [-.11, ro], [.11, ro], [.2, rp - mod * .1], [.27, ri]]) { const q = (i + a) / n * Math.PI * 2; i + a < -.2 && r === ri ? s.moveTo(Math.cos(q) * r, Math.sin(q) * r) : s.lineTo(Math.cos(q) * r, Math.sin(q) * r); }
  s.closePath(); const c = new THREE.Path(); c.absarc(0, 0, hole, 0, Math.PI * 2, true); s.holes.push(c);
  if (spokes) { const r0 = hole + .28, r1 = ri - rim; for (let i = 0; i < spokes; i++) { const a0 = (i + .0) / spokes * Math.PI * 2, w0 = .13 / r0, w1 = .13 / r1, b0 = a0 + Math.PI * 2 / spokes, p = new THREE.Path(); p.absarc(0, 0, r1, a0 + w1, b0 - w1, false); p.absarc(0, 0, r0, b0 - w0, a0 + w0, true); p.closePath(); s.holes.push(p); } }
  const g = solid([s], th, bevel, .5); g.translate(0, 0, -th / 2); return boxUV(g, .28, null, 0);
}
/** Two-wire marble track with ties and supports. Returns the ball-centre curve. */
export function track(kit, M, pts, { support = 'bench', floor = 0, wall = -3, every = 1.6, ball = .17 } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), L = c.getLength(), n = Math.ceil(L * 7), a = [], b = [], side = V(), tan = V(), up = V(0, 1, 0); c.arcLengthDivisions = 600;
  for (let i = 0; i <= n; i++) { const p = c.getPointAt(i / n); c.getTangentAt(i / n, tan); side.crossVectors(tan, up).normalize(); for (const [A, s] of [[a, 1], [b, -1]]) A.push(p.clone().addScaledVector(side, s * .13).add(V(0, -.145, 0))); }
  for (const A of [a, b]) kit.add(M.wire, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(A), n, .032, 7));
  const k = Math.max(2, Math.round(L / every)); for (let i = 0; i <= k; i++) { const u = Math.min(.995, Math.max(.005, i / k)), p = c.getPointAt(u); c.getTangentAt(u, tan); side.crossVectors(tan, up).normalize(); const pa = p.clone().addScaledVector(side, .14).add(V(0, -.16, 0)), pb = p.clone().addScaledVector(side, -.14).add(V(0, -.16, 0)), mid = p.clone().add(V(0, -.36, 0)); kit.add(M.wire, tube([pa, mid, pb], .028, 10, 6));
    if (support === 'bench') { const y = mid.y - floor; if (y > .05) { kit.add(M.brass, cyl(.04, y, 10), mid.x, floor + y / 2, mid.z); kit.add(M.brass, cyl(.14, .05, 16, .16), mid.x, floor + .025, mid.z); } } else if (support === 'wall') { const l = mid.z - wall; kit.add(M.brass, at(cyl(.035, l, 8), 0, 0, 0, Math.PI / 2), mid.x, mid.y, wall + l / 2); kit.add(M.brass, at(cyl(.13, .06, 16), 0, 0, 0, Math.PI / 2), mid.x, mid.y, wall + .03); } }
  return c;
}
export const screw = (kit, mat, x, y, z) => { const g = new THREE.SphereGeometry(.06, 12, 6, 0, 6.3, 0, 1.2); kit.add(mat, at(at(g, 0, -.03, 0), 0, 0, 0, Math.PI / 2), x, y, z); };

/* ---- garage tools, as silhouettes with thickness ---- */
export function tools(kit, M) {
  const P = a => { const s = new THREE.Shape(); a.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return s; }, ex = (s, t, u = .3) => boxUV(solid([s], t, .03), u);
  return {
    hammer(x, y, z, r = 0) { const G = new THREE.Group(), k = new Kit(); k.add(M.walnut, rbox(.2, 2.6, .16, .07)); k.add(M.steel, rbox(.5, .34, .3, .05), .12, 1.35, 0); k.add(M.steel, at(cyl(.2, .22, 20), 0, 0, 0, 0, 0, Math.PI / 2), .48, 1.35, 0); k.add(M.steel, ex(P([[0, -.14], [-.35, -.05], [-.75, -.3], [-.8, -.22], [-.4, .13], [0, .17]]), .2), -.1, 1.35, -.1); k.build(G); G.position.set(x, y, z); G.rotation.z = r; kit.group.add(G); },
    saw(x, y, z, r = 0) { const G = new THREE.Group(), k = new Kit(), pts = [[0, 0], [4.2, .55], [4.2, .95], [0, 1.35]]; for (let i = 60; i > 0; i--) { const q = i / 60 * 4.2; } const t = []; for (let i = 0; i <= 56; i++) { const q = i / 56 * 4.2; t.push([q, .55 * q / 4.2 + (i & 1 ? .07 : 0)]); } k.add(M.steel, ex(P([...t, [4.2, .95], [0, 1.35]]), .035, .4)); const hnd = P([[-.1, 1.45], [.5, 1.35], [.35, .9], [.5, .4], [.25, -.1], [-.3, -.25], [-.95, 0], [-1.05, .5], [-.75, 1.15]]); const ho = new THREE.Path(); ho.ellipse ? ho.absellipse(-.38, .55, .26, .42, 0, 6.283, true, .15) : 0; hnd.holes.push(ho); k.add(M.walnut, ex(hnd, .18), 0, 0, -.08); k.build(G); G.position.set(x, y, z); G.rotation.z = r; kit.group.add(G); },
    wrench(x, y, z, s = 1, r = 0) { const a = []; for (let i = 0; i <= 14; i++) { const q = .62 + i / 14 * (6.283 - 1.24); a.push([Math.sin(q) * .42, 1.5 + Math.cos(q) * .42]); } const G = new THREE.Group(), k = new Kit(); const sh = new THREE.Shape(); sh.moveTo(.14, -1.2); sh.lineTo(.16, 1.14); sh.absarc(0, 1.5, .42, -1.18, 1.12, false); sh.lineTo(.17, 1.48); sh.lineTo(-.17, 1.48); sh.lineTo(-.18, 1.88); sh.absarc(0, 1.5, .42, 2.02, 4.32, false); sh.lineTo(-.14, -1.2); sh.absarc(0, -1.5, .34, 2.0, 1.14 + 6.283, false); const ho = new THREE.Path(); ho.absarc(0, -1.5, .19, 0, 6.283, true); sh.holes.push(ho); k.add(M.steel, ex(sh, .12)); k.build(G); G.scale.setScalar(s); G.position.set(x, y, z); G.rotation.z = r; kit.group.add(G); },
    jar(k, x, y, z, fill, r = .42, hh = 1) { k.add(M.glass, lathe([[0, 0], [r * .92, 0], [r, .08], [r, hh * .78], [r * .78, hh * .92], [r * .78, hh]]), x, y, z); k.add(M.iron, lathe([[0, .16], [r * .82, .16], [r * .86, .12], [r * .86, 0]], 32), x, y + hh - .02, z); if (fill) k.add(fill, lathe([[0, 0], [r * .9, 0], [r * .94, .06], [r * .94, hh * .5], [0, hh * .56]], 24), x, y + .03, z); },
    can(k, x, y, z, mat, r = .5, hh = 1.1) { k.add(mat, cyl(r, hh, 36), x, y + hh / 2, z); for (const q of [0, hh]) k.add(M.steel, at(new THREE.TorusGeometry(r, .035, 8, 40), 0, 0, 0, Math.PI / 2), x, y + q, z); k.add(M.steel, cyl(r * .86, .04, 32), x, y + hh - .02, z); },
    bulb(x, y, z, top) { const G = new THREE.Group(), k = new Kit(); k.add(M.black, cyl(.02, top - y, 6), 0, (top - y) / 2 + .5, 0); k.add(M.brass, cyl(.13, .36, 20), 0, .42, 0); k.add(M.paint(0x2f4a40, { side: THREE.DoubleSide }), lathe([[.15, .6], [.22, .55], [.32, .42], [.95, -.02], [.99, -.03]], 48)); k.build(G); const b = new THREE.Mesh(new THREE.SphereGeometry(.2, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 5.6, 2.6) })); b.position.y = .12; G.add(b); G.position.set(x, y, z); kit.group.add(G); return G; }
  };
}
