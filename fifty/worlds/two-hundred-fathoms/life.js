import * as THREE from 'three';
import { rng, clamp, coarse } from '/shared/kit.js';
import { mat, U } from './water.js';
import { nets, smin, smax, ell, cap, tab, len, merge, tube, buf } from './geo.js';
const M4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
const inst = (geo, n, m, attrs) => { const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; Object.assign(g.attributes, geo.attributes); g.instanceCount = n; for (const k in attrs) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(attrs[k]), attrs[k].length / n)); const me = new THREE.Mesh(g, m); me.frustumCulled = false; return me; };
const glass = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide };
const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

// ---------------------------------------------------------------- kelp
export function kelp() {
  const G = new THREE.Group(), R = rng(7), st = [], bl = { iA: [], iB: [] }, sk = { iA: [] }; const N = coarse ? 54 : 96;
  for (let i = 0; i < N; i++) { let x, z; do { x = (R() - .5) * 62; z = 4 - R() * 48; } while ((x > -4.6 && x < 10.5 && z > -14.5) || (Math.abs(x) < 2.2 && z > -24)); st.push([x, z, R(), -1.2 + R() * 1.1]); }
  for (const [x, z, s, top] of st) { sk.iA.push(x, top, z, s); const n = coarse ? 54 : 76; for (let i = 0; i < n; i++) { const f = i / n, y = top - 42 * Math.pow(f, 1.12) - .12 * R(); bl.iA.push(x, y, z, s); bl.iB.push(i * 2.4 + R() * .8, (.75 + R() * .75) * (.75 + .5 * Math.sin(f * 3)) * 1.5, R(), top); } }
  const head = `attribute vec4 iA,iB;vec3 sway(vec3 b,float y,float s){float k=clamp((y+46.)/46.,0.,1.);float a=k*k;return vec3(b.x+a*(2.6*sin(uT*.33+b.x*.12+b.z*.09+k*2.2)+.7*sin(uT*.9+s*20.+y*.35)),y,b.z+a*(1.1*sin(uT*.27+b.z*.2+k*2.)+.5*sin(uT*.7+s*30.+y*.3)));}`;
  const g = new THREE.CylinderGeometry(.04, .055, 1, 8, 60, true); g.translate(0, -.5, 0);
  G.add(inst(g, N, mat({ head, vert: `vec3 c=sway(iA.xyz,iA.y+position.y*80.,iA.w);w=vec4(c+vec3(position.x,0.,position.z),1.);nor=normalize(vec3(position.x,0.,position.z));done=true;`, frag: `gl_FragColor=vec4(mix(finish(lit(vec3(.20,.17,.045),N,vW,.5),vW),scat(-V,uCam.y),smoothstep(-40.,-66.,vW.y)),1.);` }), sk));
  // one blade: gas bladder at the root, then a ruffled strap
  const P = [], UV = [], I = [], L = 14, Wd = 4; for (let i = 0; i <= L; i++) for (let j = 0; j <= Wd; j++) { P.push(i / L, 0, j / Wd - .5); UV.push(i / L, j / Wd); if (i < L && j < Wd) { const a = i * (Wd + 1) + j; I.push(a, a + 1, a + Wd + 1, a + 1, a + Wd + 2, a + Wd + 1); } }
  const strap = buf(P, null, UV, I), blad = new THREE.SphereGeometry(1, 8, 6); blad.applyMatrix4(M4(.06, 0, 0, 0, 0, 0, [.07, .035, .035]));
  const leaf = merge([[strap, null, 0], [blad, null, 1]]);
  G.add(inst(leaf, bl.iA.length / 4, mat({ aid: 1, side: THREE.DoubleSide, head, vert: `
    vec3 c=sway(iA.xyz,iA.y,iA.w);float u=position.x,v=position.z,sz=iB.y;vec3 q=vec3(u*sz,0.,v*.3*sz*.62);
    if(aId<.5){float wd=sin(pow(clamp(u*1.04-.02,0.,1.),.62)*3.14159);q.z=v*wd*.34*sz;float ph=uT*1.3+iB.x*3.+iB.z*9.;q.y+=sin(u*17.+ph)*.05*sz*abs(v)*2.*wd+sin(u*3.-ph*.8)*.16*u*sz;q.y-=u*u*.62*sz*(.4+iB.z);}else{q=position*vec3(sz)*1.15;}
    float a=iB.x+.25*sin(uT*.5+iB.z*8.);mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));q.xz=r*q.xz;q.x+=u*.35*sz*sin(uT*.33+iA.x*.12);
    vec3 n=aId<.5?vec3(cos(u*17.+iB.x*3.)*v*1.5,1.,sin(u*11.)*.3):normal;n.xz=r*n.xz;nor=normalize(n);w=vec4(c+q,1.);done=true;vI=aId+iB.z*.9;`,
    frag: `float b=vI;bool bl=b>=1.;b=fract(b);vec3 alb=mix(vec3(.30,.235,.035),vec3(.145,.16,.035),b);float rib=abs(vUv.y-.5)*2.;float vein=vnoise(vec2(vUv.x*26.+rib*9.,vUv.y*9.+b*30.));alb*=.62+.55*vein;alb=mix(alb,alb*1.5+vec3(.05,.03,0.),smoothstep(.85,1.,rib)*.5);if(bl)alb=vec3(.42,.36,.07);
    vec3 c=lit(alb,N,vW,.35);float th=pow(max(dot(-V,uSun),0.),2.);vec3 a=down(vW.y);c+=a*vec3(.85,.72,.10)*(bl?.35:.62)*(.25+1.3*th)*(.45+.75*vein)*(.4+1.1*caus(vW.xz*.6-uSun.xz/uSun.y*vW.y*.6));c+=lampAt(vW)*alb*.5;
    gl_FragColor=vec4(finish(c,vW),1.);` }), bl));
  return G;
}

// ---------------------------------------------------------------- fish
export function fish(n = coarse ? 420 : 1100) {
  const prof = tab([.02, .5, .86, 1, .98, .86, .64, .4, .2, .12], 0, 1), P = [], UV = [], I = [], S = 12, A = 8;
  for (let i = 0; i <= S; i++) for (let j = 0; j <= A; j++) { const u = i / S, a = j / A * 6.2832, r = prof(u) * .13; P.push(.5 - u, Math.sin(a) * r * 1.15, Math.cos(a) * r * .5); UV.push(u, Math.sin(a) * .5 + .5); if (i < S && j < A) { const q = i * (A + 1) + j; I.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } }
  const body = buf(P, null, UV, I), tail = buf([-.46, 0, 0, -.72, .17, 0, -.6, 0, 0, -.72, -.17, 0, .05, .145, 0, -.14, .145, 0, -.12, .22, 0], null, [1, .5, 1, 1, 1, .5, 1, 0, .5, 1, .6, 1, .6, 1], [0, 1, 2, 0, 2, 3, 4, 6, 5]), g = merge([[body], [tail, null, 1]]);
  const R = rng(3), iA = [], iB = []; for (let i = 0; i < n; i++) { iA.push(R() * 6.2832, Math.sqrt(R()), R() * 6.2832, .55 + R() * .5); iB.push(R(), R(), R(), R()); }
  const m = mat({ aid: 1, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Vector3() }, uPanic: { value: 0 } }, head: `attribute vec4 iA,iB;uniform vec3 uC;uniform float uPanic;vec3 path(float t){float a=iA.x+t*.34*(1.+.15*iB.x);float lob=1.+.28*sin(a*2.+uT*.11)+.12*sin(a*3.-uT*.17);float R=9.*lob+iA.y*cos(iA.z+t*.5)*(2.1+.9*sin(a+uT*.2))+uPanic*(iB.y*5.);float y=sin(a+.8)*3.4+sin(a*2.+uT*.13)*1.3+iA.y*sin(iA.z+t*.5)*(1.9+uPanic*2.);return uC+vec3(cos(a)*R,y,sin(a)*R*.8);}`,
    vert: `float t=uT*(1.+.0)+iB.y*.3;vec3 c=path(t),d=normalize(path(t+.12)-c);vec3 s=normalize(cross(d,vec3(0,1,0))),u=cross(s,d);vec3 q=position*iA.w;q.z+=sin(uT*9.+iB.z*40.-position.x*5.5)*.055*(.6-position.x)*iA.w;w=vec4(c+d*q.x+u*q.y+s*q.z,1.);nor=normalize(d*normal.x+u*normal.y+s*normal.z);done=true;vI=aId;`,
    frag: `float bk=smoothstep(.42,.75,vUv.y);vec3 alb=mix(vec3(.80,.86,.84),vec3(.07,.15,.19),bk);alb*=.8+.35*step(.5,vnoise(vUv*vec2(70.,34.)));if(vI>.5)alb=vec3(.18,.25,.24);alb=mix(alb,vec3(.02),smoothstep(.022,.016,length((vUv-vec2(.115,.6))*vec2(1.,.35))));vec3 c=lit(alb,N,vW,.9);vec3 R=reflect(-V,N);c+=down(vW.y)*vec3(.7,.95,.9)*pow(max(dot(R,uSun)*.5+.5,0.),5.)*(1.-bk)*.9;gl_FragColor=vec4(finish(c,vW),1.);` });
  return Object.assign(inst(g, n, m, { iA, iB }), { U: m.uniforms });
}

// ---------------------------------------------------------------- seal
export function seal() {
  const hy = tab([.02, .10, .17, .27, .38, .46, .47, .41, .31, .27, .28, .20, .06], -2.2, 1.8), cy = tab([0, 0, 0, 0, 0, 0, 0, .03, .08, .12, .13, .08, .02], -2.2, 1.8);
  const f = (x, y, Z) => { const z = Math.abs(Z), r = Math.max(hy(x), .02), q = y - cy(x); let d = x > 1.8 ? len(x - 1.8, q, z) - .04 : x < -2.2 ? len(x + 2.2, q, z) - .02 : len(q, z / 1.04) - r;
    d = smin(d, ell(x - 1.62, y + .0, z - .07, .2, .1, .11), .1); // muzzle
    let a = cap(x, y * 2.6 + .55, z, .55, -.0, .36, -.05, -.75, 1.0, .17, .06) * .55; d = smin(d, a, .12);
    a = cap(x, y * .9, z, -2.05, 0, .05, -2.75, 0, .34, .06, .13); a = Math.max(a, Math.abs(z - .05 - (-2.05 - x) * .42) - .05); d = smin(d, a, .1); return d; };
  const g = nets(f, [-3.05, -.9, -1.25], [2, .8, 1.25], 120);
  const eye = new THREE.SphereGeometry(.052, 12, 10), geo = merge([[g], [eye, M4(1.45, .24, .165), 1], [eye, M4(1.45, .24, -.165), 1], ...[-1, 1].flatMap(s => [0, 1, 2, 3, 4].map(i => [tube([[1.72, .02 - i * .02, s * .12], [1.78 - i * .03, -.04 - i * .04, s * .3], [1.66 - i * .05, -.14 - i * .05, s * .44]], .0035, 6, 4), null, 2]))]);
  return new THREE.Mesh(geo, mat({ aid: 1, head: ``, vert: `float k=1.6-pos.x;float b=sin(uT*1.5-k*1.15)*.034*k*k;float b2=cos(uT*1.5-k*1.15)*.05*k;pos.y+=b;nor=normalize(nor+vec3(b2,0.,0.)*nor.y*.5);pos.y+=step(.45,abs(pos.z))*(abs(pos.z)-.45)*sin(uT*1.1)*.35;`,
    frag: `float sp=smoothstep(.56,.66,vnoise(vO*5.5)+.25*vnoise(vO*14.));float be=smoothstep(.15,-.3,vO.y);vec3 alb=mix(vec3(.20,.215,.21),vec3(.52,.52,.46),be);alb=mix(alb,vec3(.055,.06,.065),sp*(1.-be*.55));alb*=.85+.3*vnoise(vO*vec3(8.,60.,60.));alb=mix(alb,vec3(.03),smoothstep(.07,.04,length(vO-vec3(1.82,.04,0.))));float gl=.35;if(vI>.5&&vI<1.5){alb=vec3(.008);gl=2.5;}if(vI>1.5)alb=vec3(.7);gl_FragColor=vec4(finish(lit(alb,N,vW,gl)+down(vW.y)*vec3(.3,.42,.4)*pow(1.-max(dot(N,V),0.),3.)*.6,vW),1.);` }));
}

// ---------------------------------------------------------------- whale
export function whale() {
  const hy = tab([.13, .17, .24, .36, .55, .78, .98, 1.1, 1.14, 1.1, .98, .78, .5, .12], -5, 5), hz = tab([.12, .14, .2, .32, .52, .76, .97, 1.09, 1.12, 1.08, .98, .84, .6, .2], -5, 5), cy = tab([.25, .24, .2, .14, .06, 0, -.03, -.05, -.06, -.04, 0, .06, .1, .1], -5, 5);
  const f = (x, y, Z) => { const z = Math.abs(Z), a = hy(x), b = hz(x), q = y - cy(x); let d = (len(q / a, z / b) - 1) * Math.min(a, b) * .9; if (x > 5) d = len(x - 5, q, z) - .1; if (x < -5) d = len(x + 5, q * 1., z) - .12;
    d = smax(d, -(Math.abs(q + .16 + .05 * Math.sin(x * 1.2) - (x - 3) * .03) - .012 + Math.max(0, 2.7 - x) * .3), .05); // jaw line
    d = smin(d, ell(x - 3.4, y + .42, z, 1.7, .55, .66), .35);
    d = smin(d, ell(x - 4.2, y - .42, z, .9, .18, .16), .2); // splash guard
    d = smin(d, cap(x, y, z, -1.9, .78, 0, -2.4, 1.12, 0, .2, .05), .3);
    // pectoral fins, long and scalloped on the leading edge
    { const ax = 2.1, ay = -.45, az = .85, bx = .7, by = -1.55, bz = 4.1, dx = bx - ax, dy = by - ay, dz = bz - az, l2 = dx * dx + dy * dy + dz * dz, h = clamp(((x - ax) * dx + (y - ay) * dy + (z - az) * dz) / l2); const px = x - ax - dx * h, py = y - ay - dy * h, pz = z - az - dz * h; const nx = .12, ny = .93, nz = .34, t = px * nx + py * ny + pz * nz; const ch = .44 * (1 - h * .62) + .045 * Math.sin(h * 34) * (px > 0 ? 1 : 0); const s = Math.sqrt(Math.max(0, px * px + py * py + pz * pz - t * t)); d = smin(d, (len(s / ch, t / (.1 * (1.15 - h * .7))) - 1) * .085, .16); }
    // flukes
    { const w = z / 2.15, lead = -4.75 - w * w * .95 - w * .25, trail = -5.55 - .55 * Math.sqrt(Math.max(w, 0)) * .4 - .38 * w + .42 * Math.exp(-z * z * 22) , th = .1 * (1 - w * .75); d = smin(d, smax(smax(x - lead, trail - .1 * Math.sin(w * 20) * w * .4 - x, .05), smax(Math.abs(y - .25 - z * z * .03) - th, w - .995, .03), .12), .14); }
    return d; };
  const g = nets(f, [-6.6, -1.9, -4.5], [5.2, 1.45, 4.5], coarse ? 150 : 200);
  return new THREE.Mesh(g, mat({ uniforms: { uSwim: { value: 0 } }, head: `uniform float uSwim;`, vert: `float k=max(2.-pos.x,0.);float ph=uSwim-k*.42;float am=.018*k*k;pos.y+=sin(ph)*am;nor.x+=nor.y*(-cos(ph)*am*.42+sin(ph)*.036*k)*-1.;float f=max(abs(pos.z)-1.,0.)*step(-1.,pos.x);pos.y+=f*(.12*sin(uSwim*.5+.6)+f*.05*sin(uSwim*.5));nor=normalize(nor);`,
    frag: `vec3 o=vO;float be=smoothstep(-.1,-.62,o.y-.1*o.x*.2);float gr=o.x>-.3?sin(atan(o.z,-o.y+.1)*46.):0.;float grm=smoothstep(-.6,.3,o.x)*smoothstep(-.15,-.4,o.y)*smoothstep(1.7,.9,abs(o.z));
    N=normalize(N+vec3(0.,0.,1.)*cos(atan(o.z,-o.y+.1)*46.)*grm*.55);
    float n=fbm(o*2.2),sc=smoothstep(.93,1.,1.-abs(vnoise(o*vec3(1.1,4.,4.)+n)*2.-1.))*step(.5,vnoise(o*.7+3.));float barn=smoothstep(.72,.78,vnoise(o*11.))*smoothstep(.5,.62,vnoise(o*1.6+7.));
    vec3 alb=mix(vec3(.052,.067,.085)*(.6+.9*n),vec3(.50,.54,.54)*(.65+.6*n),be*smoothstep(.2,.7,n+.25));alb=mix(alb,vec3(.55,.58,.56)*(.6+.8*n),smoothstep(1.9,2.8,abs(o.z))*smoothstep(-.1,.3,-N.y+.15)*step(-1.5,o.x));alb*=1.-.45*grm*smoothstep(0.,-1.,gr);alb+=sc*.14+barn*.28;
    alb=mix(alb,vec3(.004),smoothstep(.085,.05,length((vec3(o.xy,abs(o.z))-vec3(3.05,-.22,1.0))*vec3(.8,1.,.5))));
    vec3 c=lit(alb,N,vW,.28);c+=down(vW.y)*vec3(.22,.5,.6)*pow(1.-max(dot(N,V),0.),4.)*max(N.y*.6+.5,0.)*.7;gl_FragColor=vec4(finish(c,vW),1.);` }));
}

// ---------------------------------------------------------------- comb jelly: glass, with eight rows of beating combs
export function comb() {
  const G = new THREE.Group(), g = new THREE.SphereGeometry(1, 96, 64);
  const shape = `vec3 sh(vec3 p){float lob=smoothstep(.1,-1.,p.y);vec3 q=p*vec3(.86,1.28,.74);float a=atan(p.z,p.x);q.xz*=1.+.06*cos(a*8.)*(1.-abs(p.y))+lob*.34*pow(abs(cos(a)),3.);q.y-=lob*.42*pow(abs(cos(a)),2.);q.y+=.12*(1.-smoothstep(0.,.35,length(p.xz)))*-step(0.,p.y);q*=1.+.02*sin(uT*1.1+p.y*3.);return q;}`;
  const v = `vec3 e1=normalize(abs(nor.y)<.99?cross(nor,vec3(0,1,0)):vec3(1,0,0)),e2=cross(nor,e1);vec3 q=sh(pos);nor=normalize(cross(sh(normalize(pos+e1*.02))-q,sh(normalize(pos+e2*.02))-q));if(dot(nor,pos)<0.)nor=-nor;pos=q;`;
  const body = new THREE.Mesh(g, mat({ ...glass, head: shape, vert: v, frag: `float f=1.-abs(dot(N,V));float a=atan(vO.z,vO.x);float k=a/6.28318*8.+.5;float row=abs(fract(k)-.5);float u=acos(clamp(vO.y,-1.,1.))/3.14159;
    vec3 c=vec3(.30,.55,.75)*(pow(f,3.)*.55+.018)*(.25+uBio*.6)+lampAt(vW)*vec3(.5,.7,.8)*(pow(f,2.5)*.5+.02);
    float canal=smoothstep(.06,.0,row)*.12+smoothstep(.02,0.,abs(fract(k*3.)-.5)*.3)*.02;c+=vec3(.5,.75,.9)*canal*(.2+uBio*.6);
    float gut=smoothstep(.22,.04,length(vO.xz))*smoothstep(-.9,.3,vO.y);c+=vec3(.95,.45,.35)*gut*.05*(1.+f);
    vec3 H=normalize(normalize(uLampPos-vW)+V);c+=lampAt(vW)*pow(max(dot(N,H),0.),140.)*1.6;
    gl_FragColor=vec4(finish(c,vW)*1.,clamp(.10+f*f*.5,0.,.8)*.6);` }));
  const inner = new THREE.Mesh(g, mat({ ...glass, head: shape, vert: v + `pos*=vec3(.42,.72,.2);pos.y+=.1;`, frag: `float f=1.-abs(dot(N,V));vec3 c=(vec3(.85,.35,.3)*.06+vec3(.6,.7,.9)*pow(f,2.)*.16)*(.4+uBio)+lampAt(vW)*vec3(.8,.4,.35)*.05;gl_FragColor=vec4(finish(c,vW),.12+f*.1);` }));
  // comb plates
  const iA = []; for (let r = 0; r < 8; r++) for (let i = 0; i < 74; i++) iA.push((r) / 8 * 6.28318, .14 + i / 74 * .68, i, r);
  const pl = new THREE.PlaneGeometry(1, 1, 5, 1), c = inst(pl, iA.length / 4, mat({ ...add, head: `attribute vec4 iA;` + shape, vert: `float th=iA.y*3.14159,a=iA.x;vec3 d=vec3(sin(th)*cos(a),cos(th),sin(th)*sin(a)),d2=vec3(sin(th+.02)*cos(a),cos(th+.02),sin(th+.02)*sin(a));vec3 o=sh(d),T=normalize(sh(d2)-o),S=normalize(cross(T,normalize(o))),Nn=cross(S,T);float beat=sin(iA.z*.55-uT*6.5+iA.w*.4);float wd=.115*sin(clamp((iA.y-.1)/.78,0.,1.)*3.14159);vec3 q=o*1.012+S*position.x*wd+(T*.019+Nn*(.012+.014*beat))*(position.y+.5);w=modelMatrix*vec4(q,1.);nor=normalize(mat3(modelMatrix)*Nn);done=true;vI=beat;vO=vec3(iA.y,iA.w,position.x);`,
    frag: `float ph=vO.x*2.6-uT*.42+vO.y*.07+vI*.16+dot(N,V)*.5;vec3 rb=.5+.5*cos(6.28318*(ph+vec3(0.,.33,.62)));rb=pow(rb,vec3(1.7));float e=smoothstep(.5,.3,abs(vO.z));float on=.45+.55*pow(vI*.5+.5,2.);vec3 c=rb*(on*(.95+uBio*1.1))*e+lampAt(vW)*rb*.5*e;vec3 v=vW-uCam;gl_FragColor=vec4(c*fogT(length(v)),1.);` }), { iA });
  // two fishing lines with side filaments
  const fl = [], iB = []; for (let s = 0; s < 2; s++) for (let i = 0; i < 90; i++) iB.push(s, i / 90, i % 2 * 2 - 1, Math.sin(i * 7.3) * .5 + .5);
  const line = new THREE.PlaneGeometry(1, 1, 8, 1); line.translate(.5, 0, 0);
  const thr = `vec3 tc(float s,float h){float d=s*2.-1.;return vec3(d*(.55+1.5*h+.5*sin(h*5.-uT*.5+s*2.)*h),-.5-4.6*h+.7*h*h,.2*d+.9*sin(h*4.+uT*.4+s*3.)*h);}`;
  const side = inst(line, 180, mat({ ...add, head: `attribute vec4 iB;` + thr, vert: `vec3 b=tc(iB.x,iB.y);float u=position.x;vec3 q=b+vec3(iB.z*u*.42*(.4+iB.w),-u*u*.5-u*.1,sin(u*4.+uT+iB.w*9.)*.06)*(1.-iB.y*.5);q+=vec3(0.,position.y*.006,0.);pos=q;vI=u;`, frag: `vec3 c=vec3(.75,.5,.62)*(.05+uBio*.1)*(1.-vI)+lampAt(vW)*.06;gl_FragColor=vec4(c*fogT(length(vW-uCam)),1.);` }), { iB });
  const main = inst(new THREE.PlaneGeometry(1, 1, 1, 80).translate(0, .5, 0), 2, mat({ ...add, head: `attribute float iB;` + thr, vert: `pos=tc(iB,position.y)+vec3(position.x*.016,0.,0.);`, frag: `gl_FragColor=vec4((vec3(.8,.6,.65)*(.2+uBio*.4)+lampAt(vW)*.3)*fogT(length(vW-uCam))*.6,1.);` }), { iB: [0, 1] });
  G.add(main, side, inner, body, c); return G;
}

// ---------------------------------------------------------------- siphonophore: a colony wound into one long spiral
export function siphon() {
  const G = new THREE.Group();
  const cur = `vec3 cu(float s){float a=s*17.6+uT*.045;float r=.7+7.6*pow(s,.86);r*=1.+.035*sin(a*2.3-uT*.4)+.02*sin(a*5.1+uT*.6);return vec3(cos(a)*r,sin(a)*r*.94,.7*sin(a*1.35+uT*.22)-1.3*s+.4*sin(s*40.-uT*.5));}`;
  const n = coarse ? 900 : 1700, iA = []; const R = rng(5); for (let i = 0; i < n; i++) iA.push(Math.pow(i / n, .56), R(), R(), R());
  const frame = `vec3 c=cu(iA.x),t=normalize(cu(iA.x+.0008)-c),o=normalize(vec3(c.xy,0.)),b=cross(t,o);`;
  const bell = new THREE.SphereGeometry(1, 14, 10);
  const beads = inst(bell, n, mat({ ...glass, head: `attribute vec4 iA;` + cur, vert: frame + `float a=iA.y*6.283;vec3 d=o*cos(a)*.8+b*sin(a);float s=(.055+.07*iA.z)*(iA.x>.93?1.9:1.);float pu=1.+.14*sin(uT*2.+iA.x*90.);vec3 q=c+d*(.09+s*.6)+(t*position.y*1.35+o*position.x+b*position.z)*s*pu;pos=q;nor=normalize(t*normal.y+o*normal.x+b*normal.z);vI=iA.x;vO.x=iA.w;`,
    frag: `float f=1.-abs(dot(N,V));float pulse=.35+.9*pow(.5+.5*sin(vI*34.-uT*1.6),6.);vec3 c=mix(vec3(.10,.40,.95),vec3(.28,.95,.85),vO.x);c=mix(c,vec3(1.,.42,.22),step(.86,vO.x));c*=(pow(f,1.6)*.8+.12)*pulse*(.55+uBio*.9);c+=lampAt(vW)*vec3(.7,.8,.9)*pow(f,2.)*.35;gl_FragColor=vec4(c*fogT(length(vW-uCam)*.6),.10*f);` }), { iA });
  const m = coarse ? 500 : 1100, iB = []; for (let i = 0; i < m; i++) iB.push(Math.pow(i / m, .56), R(), R(), R());
  const ln = new THREE.PlaneGeometry(1, 1, 1, 22).translate(0, .5, 0);
  const ten = inst(ln, m, mat({ ...add, head: `attribute vec4 iB;` + cur, vert: `vec3 c=cu(iB.x),o=normalize(vec3(c.xy,0.));float u=position.y,L=(.5+1.5*iB.y*iB.y)*(.5+iB.x);vec3 q=c+o*(u*L)+vec3(sin(u*5.+uT*.9+iB.z*20.)*.10*u,cos(u*4.+uT*.7+iB.w*20.)*.10*u,(iB.z-.5)*.9*u)*L;vec3 sd=normalize(cross(o,vec3(0,0,1)));pos=q+sd*position.x*.013;vI=u;vO.x=iB.w;vO.y=iB.x;`,
    frag: `float bead=.35+.65*smoothstep(.3,.9,sin(vI*60.+vO.x*9.)*.5+.5);vec3 c=mix(vec3(.12,.42,1.),vec3(1.,.40,.22),step(.8,vO.x))*pow(clamp(1.-vI,0.,1.),.8)*bead*(.20+uBio*.5)*(.5+.8*pow(.5+.5*sin(vO.y*34.-uT*1.6),4.));c+=lampAt(vW)*.05;gl_FragColor=vec4(c*fogT(length(vW-uCam)*.6),1.);` }), { iB });
  const core = inst(new THREE.PlaneGeometry(1, 1, 1, 900).translate(0, .5, 0), 1, mat({ ...add, head: cur, vert: `vec3 c=cu(position.y),t=normalize(cu(position.y+.001)-c);pos=c+normalize(cross(t,vec3(0,0,1)))*position.x*.05;vI=position.y;`, frag: `gl_FragColor=vec4(vec3(.35,.7,1.)*(.35+uBio*.5)*(.4+pow(.5+.5*sin(vI*34.-uT*1.6),6.))*fogT(length(vW-uCam)*.6),1.);` }), {});
  G.add(ten, core, beads); return G;
}

// ---------------------------------------------------------------- crown jelly: oxblood bell, a ring of blue alarm
export function crown() {
  const G = new THREE.Group(), pr = tab([.0, .34, .62, .84, .98, 1.06, 1.02, 1.12, 1.22, 1.3], 0, 1), hh = tab([.86, .84, .74, .58, .40, .22, .10, .02, -.1, -.3], 0, 1), P = [], UV = [], I = [], S = 54, A = 160;
  for (let i = 0; i <= S; i++) for (let j = 0; j <= A; j++) { const u = i / S, a = j / A * 6.28318, lap = u > .7 ? (u - .7) / .3 : 0, r = pr(u) * (1 - lap * .16 * (1 - Math.pow(Math.abs(Math.cos(a * 10)), .5))); P.push(Math.cos(a) * r, hh(u) + lap * .05 * Math.cos(a * 20), Math.sin(a) * r); UV.push(u, j / A); if (i < S && j < A) { const q = i * (A + 1) + j; I.push(q, q + 1, q + A + 1, q + 1, q + A + 2, q + A + 1); } }
  const pulse = `vec3 pu(vec3 p,float u){float s=sin(uT*1.25-u*1.5);float k=max(s,0.)*.0+s*.5+.5;k=k*k;p.xz*=1.-k*.20*smoothstep(.2,1.,u);p.y-=k*.20*smoothstep(.3,1.,u);p.y+=.18*sin(uT*1.25-.9);return p;}`;
  const bell = new THREE.Mesh(buf(P, null, UV, I), mat({ side: THREE.DoubleSide, head: pulse, vert: `pos=pu(pos,uv.x);`, frag: `float u=vUv.x,a=vUv.y*6.28318;float groove=smoothstep(.035,.0,abs(u-.64));float rays=.5+.5*cos(a*20.);vec3 alb=mix(vec3(.42,.035,.035),vec3(.20,.012,.03),smoothstep(.2,.6,u));alb*=.65+.5*vnoise(vec2(a*9.,u*22.))+.25*rays*smoothstep(.62,.8,u);alb*=1.-groove*.7;float f=pow(1.-abs(dot(N,V)),2.5);vec3 c=lit(alb,N,vW,.35)+lampAt(vW)*vec3(.55,.05,.06)*(f*.8+.10*(.5+.5*rays))+vec3(.5,.06,.06)*f*(.14+uBio*.2);
    float run=pow(max(0.,cos(a*1.-uT*2.4)),18.)+pow(max(0.,cos(a+2.1+uT*1.9)),26.);float ring=smoothstep(.05,.0,abs(u-.70))*smoothstep(.2,.9,rays)+.4*smoothstep(.02,.0,abs(u-.64));c+=vec3(.10,.48,1.)*ring*(run*5.+.35)*(.9+uBio*1.5);gl_FragColor=vec4(finish(c,vW),1.);` }));
  const iA = [], n = 44; for (let i = 0; i < n; i++) iA.push(i / n * 6.28318, i % 4 === 0 ? 1.7 : .8 + .6 * Math.abs(Math.sin(i * 5.1)), i * .37, i % 2);
  const t = inst(new THREE.CylinderGeometry(1, .25, 1, 5, 40, true).translate(0, -.5, 0), n, mat({ side: THREE.DoubleSide, head: `attribute vec4 iA;` + pulse, vert: `float u=-position.y;vec3 b=pu(vec3(cos(iA.x)*1.12,.02,sin(iA.x)*1.12),.8);vec3 d=vec3(cos(iA.x),0.,sin(iA.x));float L=iA.y*2.9;vec3 c=b+d*(.5*u*sin(uT*1.25-1.9-u*2.)+u*(1.-u)*.7)*.8+vec3(0.,-u*L,0.)+vec3(sin(u*5.-uT*1.1+iA.z*3.),0.,cos(u*4.4-uT*.9+iA.z*5.))*.22*u;pos=c+vec3(position.x,0.,position.z)*.026*(1.-u*.6);nor=normalize(vec3(position.x,.1,position.z));vI=u;`, frag: `vec3 c=lit(vec3(.50,.05,.05),N,vW,.6);c+=vec3(.6,.10,.08)*pow(1.-abs(dot(N,V)),1.5)*(.10+uBio*.12);c+=vec3(.12,.5,1.)*smoothstep(.93,1.,vI)*(.7+uBio);gl_FragColor=vec4(finish(c,vW),1.);` }), { iA });
  // frilled arms
  const arm = new THREE.PlaneGeometry(1, 1, 8, 60).translate(0, -.5, 0), iC = [0, 1, 2, 3, 4, 5].map(i => i / 6 * 6.283);
  const ar = inst(arm, 6, mat({ ...glass, head: `attribute float iC;`, vert: `float u=-position.y;float a=iC;vec3 d=vec3(cos(a),0.,sin(a)),s=vec3(-sin(a),0.,cos(a));float fr=position.x;vec3 c=d*(.10+.12*sin(u*3.+uT*.8+a))+vec3(0.,.35-u*1.5,0.);pos=c+s*fr*(.34*(1.-u*.6))+d*sin(u*46.+fr*3.+uT*1.5)*.07*abs(fr)*2.;vI=u;vO.x=fr;`, frag: `float f=1.-abs(dot(N,V));vec3 c=(vec3(.9,.22,.14)*.10+vec3(1.,.5,.4)*f*.12)*(.5+uBio)+lampAt(vW)*vec3(.9,.25,.18)*.30*(.4+f);gl_FragColor=vec4(finish(c,vW),.45);` }), { iC });
  G.add(ar, bell, t); return G;
}

// ---------------------------------------------------------------- squid
export function squid() {
  const G = new THREE.Group(), r = tab([.02, .16, .30, .39, .43, .43, .40, .36, .40, .30], -2.4, .7);
  const f = (x, y, Z) => { const z = Math.abs(Z); let d = x < -2.4 ? len(x + 2.4, y, z) - .02 : x > .7 ? len(x - .7, y, z) - .28 : len(y, z) - r(x); d = smin(d, ell(x - .45, y, z - .25, .27, .24, .2), .1); const w = clamp((z) / 1.15); const fin = Math.max(Math.abs(x + 1.65 - .1 * z) - (.85 * (1 - w * w)), Math.abs(y - .08) - .035 * (1 - w * .6)); return smin(d, Math.max(fin, z - 1.12), .1); };
  const body = nets(f, [-2.6, -.6, -1.3], [1.1, .6, 1.3], 110), eye = new THREE.SphereGeometry(.15, 20, 14);
  const sk = `float sp(vec3 p,float s){vec3 q=p*s;vec3 i=floor(q),f=fract(q);float m=9.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){vec3 g=vec3(a,b,c),h=hash33(i+g);float tw=.18+.26*(.5+.5*sin(uT*(1.+h.x*3.)+h.y*20.+p.x*2.));m=min(m,length(g+h-f)/tw);}return smoothstep(1.,.75,m);}`;
  const skin = `float c1=sp(vO,9.)*.9;vec3 base=mix(vec3(.62,.30,.27),vec3(.80,.62,.56),smoothstep(.1,-.4,vO.y));vec3 alb=mix(base,vec3(.34,.03,.05),c1);float f=pow(1.-abs(dot(N,V)),2.5);vec3 ir=.5+.5*cos(6.283*(f*1.5+vO.x*.6+vec3(0.,.33,.67)));vec3 c=lit(alb,N,vW,.8)+lampAt(vW)*ir*f*.4+vec3(.9,.28,.25)*f*(.07+uBio*.15);float ph=smoothstep(.75,.9,vnoise(vO*vec3(7.,9.,9.)))*step(vO.y,-.05);c+=vec3(.2,.7,1.)*ph*(.10+uBio*1.4)*(.6+.4*sin(uT*3.+vO.x*8.));`;
  const b = new THREE.Mesh(merge([[body], [eye, M4(.5, .03, .36), 1], [eye, M4(.5, .03, -.36), 1]]), mat({ aid: 1, side: THREE.DoubleSide, head: sk, vert: `float fw=max(abs(pos.z)-.3,0.)*step(pos.x,-.6);pos.y+=sin(uT*3.6+pos.x*4.5)*fw*.36;nor=normalize(nor+vec3(cos(uT*3.6+pos.x*4.5)*fw*-1.1,0.,0.));float m=smoothstep(.2,-1.2,pos.x);pos.yz*=1.+.05*sin(uT*1.8)*m*step(abs(pos.z),.5);`, frag: skin + `if(vI>.5){vec3 e=normalize(vO-vec3(.5,.03,sign(vO.z)*.36));float q=length(vec2(e.x,e.y*1.4));vec3 a=mix(vec3(.75,.70,.50),vec3(.004),smoothstep(.52,.48,q));c=lit(a,N,vW,2.5)+vec3(.2,.4,.5)*f*.2;}gl_FragColor=vec4(finish(c,vW),1.);` }));
  const iA = []; for (let i = 0; i < 8; i++) iA.push(i / 8 * 6.283 + .39, 1.75 + .3 * Math.sin(i * 2.1), i * 1.7, 0); iA.push(.3, 3.4, 2, 1, 2.85, 3.5, 5, 1);
  const arms = inst(new THREE.CylinderGeometry(1, 1, 1, 8, 46, true).rotateZ(-Math.PI / 2).translate(.5, 0, 0), 10, mat({ side: THREE.DoubleSide, head: `attribute vec4 iA;` + sk, vert: `float u=position.x;vec2 d=vec2(cos(iA.x),sin(iA.x));float L=iA.y;vec2 off=d*(.17+.30*sin(u*2.6)*(1.-iA.w*.6)+.12*u*sin(uT*1.3+iA.z-u*4.));off.y-=u*u*(.2+.5*iA.w)*(1.+.3*sin(uT*.6+iA.z));vec3 c=vec3(.62+u*L,off.y,off.x);float rr=mix(.095,.035,iA.w)*(1.-u*.86)+(iA.w>.5?.07*smoothstep(.84,.92,u)*smoothstep(1.,.95,u):0.);pos=c+vec3(0.,position.y,position.z)*rr;nor=normalize(vec3(.05,position.y,position.z));vI=u;vO=pos;vO.y-=.0;`, frag: skin + `gl_FragColor=vec4(finish(c,vW),1.);` }), { iA });
  // ink: a billboard of folding noise
  const ink = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat({ ...glass, uniforms: { uA: { value: 9 } }, head: `uniform float uA;`, vert: `vec4 c=modelMatrix*vec4(0.,0.,0.,1.);vec3 rt=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),up=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);w=vec4(c.xyz+(rt*position.x+up*position.y)*9.,1.);nor=vec3(0,0,1);done=true;`, frag: `vec2 p=(vUv-.5)*9.;float R=3.6*(1.-exp(-uA*1.3));vec2 q=p+vec2(fbm(p*.8+uA*.2),fbm(p*.8+7.-uA*.2))*1.7-.85;float n=fbm(vec3(q*1.1,uA*.35));float d=smoothstep(R,R*.25,length(q)+n*2.2*min(uA,1.5)-.5);d*=smoothstep(7.,2.5,uA)*smoothstep(0.,.1,uA);if(d<.003)discard;float l=fbm(vec3(q*1.1+.12,uA*.35))-n;vec3 c=lampAt(vW)*vec3(.16,.10,.12)*(.35+max(l*5.,0.));c+=vec3(.1,.55,.9)*pow(d*(1.-d)*4.,3.)*smoothstep(.45,.7,n)*.8*smoothstep(4.,1.,uA);gl_FragColor=vec4(c*d,d*.96);` }));
  ink.position.x = .5; ink.renderOrder = 5; G.add(b, arms); G.ink = ink; return G;
}

// ---------------------------------------------------------------- angler
export function angler() {
  const G = new THREE.Group();
  const f = (x, y, Z) => { const z = Math.abs(Z); let d = smin(ell(x + .25, y, z, 1.45, 1.12, .88), ell(x + 1.5, y - .05, z, 1.0, .5, .36), .45);
    d = smin(d, ell(x - .62, y + .62, z, .95, .42, .74), .22); // under-jaw
    d = smin(d, ell(x - .55, y - .55, z - .34, .48, .24, .22), .25); // brow
    const mx = x - .95, my = y + .02 + .24 * mx; d = smax(d, -ell(mx, my, z, 1.15, .40 + .09 * Math.max(mx, -.5), .70), .10); // gape
    d = smax(d, -(len(x - .78, y - .40, z - .72) - .125), .05); // eye socket
    const ray = (s) => .03 + .016 * Math.sin(s); { const a = Math.atan2(y - .05, -(x + 2.2)), q = len(x + 2.2, y - .05); d = smin(d, smax(smax(q - .98 - .07 * Math.cos(a * 11), Math.abs(z) - ray(a * 22), .02), x + 2.15, .06), .1); } // tail
    { const a = Math.atan2(y - .6, -(x + .9)), q = len(x + .9, y - .6); d = smin(d, smax(smax(q - .85 - .05 * Math.cos(a * 13), z - ray(a * 26), .02), -(y - .6) * .8 - .1 + x * 0, .05), .1); } // dorsal
    { const a = Math.atan2(y + .2, -(x + .1)), px = -(x + .1), q = len(px, y + .2, (z - .85) * .5); d = smin(d, smax(smax(q - .62, Math.abs(z - .82 - px * .42) - ray(a * 18), .02), -px, .05), .09); } // pectoral
    d += .020 * Math.sin(x * 13 + Math.sin(y * 9) * 2) * Math.sin(y * 14 + z * 3) * Math.sin(z * 12 + x * 4); return d; };
  const g = nets(f, [-3.35, -1.5, -1.45], [1.85, 1.65, 1.45], coarse ? 100 : 132), list = [[g]];
  const R = rng(11), tooth = new THREE.ConeGeometry(.034, 1, 6, 4).translate(0, .5, 0); { const p = tooth.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + p.getY(i) ** 2 * .09); tooth.computeVertexNormals(); }
  const jaw = (a, up) => { const z = Math.sin(a) * .66, x = (up ? .28 : .62) + Math.cos(a) * (up ? .72 : .86), mx = x - .95, my = -.02 - .24 * mx, h = .37 * Math.sqrt(Math.max(.1, 1 - (z / .72) ** 2)); return [x, my + (up ? h : -h), z]; };
  for (let i = 0; i < 17; i++) { const a = (i / 16 - .5) * 2.7, [x, y, z] = jaw(a + (R() - .5) * .06, 0), L = .17 + R() * R() * .62; list.push([tooth, M4(x, y - .07, z, 0, -a, .16 + R() * .22, [1, L, 1]), 2]); }
  for (let i = 0; i < 15; i++) { const a = (i / 14 - .5) * 2.6, [x, y, z] = jaw(a + (R() - .5) * .06, 1), L = .12 + R() * R() * .42; list.push([tooth, M4(x, y + .07, z, 0, -a, Math.PI - .12 - R() * .2, [1, L, 1]), 2]); }
  const eye = new THREE.SphereGeometry(.115, 20, 16); list.push([eye, M4(.78, .40, .70), 1], [eye, M4(.78, .40, -.70), 1]);
  const rod = [[.35, .78, 0], [.45, 1.5, 0], [.95, 2.02, 0], [1.55, 2.0, 0], [1.86, 1.62, 0]]; list.push([tube(rod, .032, 40, 8), null, 3]);
  for (let i = 0; i < 26; i++) { const a = R() * 6.28, y = -.5 + R() * 1.1, x = -1.2 + R() * 1.2, rr = .86 * Math.sqrt(Math.max(.1, 1 - (y / 1.1) ** 2)) * Math.sqrt(Math.max(.1, 1 - ((x + .25) / 1.45) ** 2)), s = a > 3.14 ? 1 : -1, L = .12 + R() * .3; list.push([tube([[x, y, s * rr], [x - .05, y + .02, s * (rr + L * .6)], [x - .18, y - .05, s * (rr + L)]], .006, 8, 4), null, 3]); }
  const L = { uLure: { value: new THREE.Vector3() }, uL: { value: 1 } };
  const body = new THREE.Mesh(merge(list), mat({ aid: 1, side: THREE.DoubleSide, uniforms: L, head: `uniform vec3 uLure;uniform float uL;`, vert: `float k=max(-pos.x-.6,0.);float s=sin(uT*1.3+pos.x*1.1);pos.z+=s*k*k*.085;if(aId>2.5&&pos.y>.7){float h=(pos.y-.7);pos.z+=sin(uT*.9)*.07*h;pos.x+=sin(uT*.7)*.05*h;}`,
    frag: `float id=vI;float n=fbm(vO*3.2),n2=vnoise(vO*17.);vec3 bn=vec3(vnoise(vO*15.+3.),vnoise(vO*15.+11.),vnoise(vO*15.+23.))-.5;vec3 Nb=normalize(N+bn*.55);vec3 alb=mix(vec3(.105,.062,.048),vec3(.020,.016,.020),n)*(.6+.8*n2);float lat=smoothstep(.03,.012,abs(vO.y-.12-.15*sin(vO.x*1.8+1.)))*step(.5,sin(vO.x*34.))*step(vO.x,.3);float in_=smoothstep(.0,.25,vO.x)*smoothstep(.45,.2,abs(vO.y+.02+.24*(vO.x-.95)))*smoothstep(.72,.5,abs(vO.z));alb=mix(alb,vec3(.22,.045,.05),in_);float gl=.35;
    if(id>.5&&id<1.5){vec3 c0=vec3(.78,.40,sign(vO.z)*.70);vec3 e=normalize(vO-c0);float q=length(e-normalize(vec3(.62,-.05,sign(vO.z)*.78)));alb=mix(vec3(.28,.55,.50),vec3(.0),smoothstep(.55,.5,q));gl=3.;Nb=N;}
    if(id>1.5&&id<2.5){alb=vec3(.72,.66,.52);gl=1.6;Nb=N;}if(id>2.5){alb=vec3(.10,.06,.05);Nb=N;}
    vec3 c=lit(alb,Nb,vW,gl);vec3 l=uLure-vW;float d=length(l);l/=d;vec3 H=normalize(l+V);vec3 lc=vec3(.35,.95,1.)*uL*(3.4/(d*d+.35));float sh=mix(1.,smoothstep(-.9,.35,vO.y-vO.x*.35+.45),in_*.7);float wrap=max(dot(Nb,l)*.85+.15,0.);c+=lc*sh*(alb*wrap*2.2+gl*pow(max(dot(Nb,H),0.),30.+30.*gl)*.35)+(id>1.5&&id<2.5?lc*vec3(.5,.55,.45)*.10:vec3(0.));
    c+=vec3(.2,.75,.9)*lat*(.04+uBio*.8);gl_FragColor=vec4(finish(c,vW),1.);` }));
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.125, 24, 18), mat({ ...glass, uniforms: L, head: `uniform float uL;`, frag: `float f=abs(dot(N,V));gl_FragColor=vec4((vec3(.35,.95,1.)*(.25+pow(f,2.)*2.4)+vec3(1.)*pow(f,7.)*2.)*uL*(.85+.15*sin(uT*7.)*sin(uT*3.1)),.9);` })); bulb.position.set(1.86, 1.52, 0);
  const iA = []; for (let i = 0; i < 14; i++) iA.push(i / 14 * 6.283, .25 + .5 * ((i * 7) % 5) / 5, i, 0);
  const fil = inst(new THREE.PlaneGeometry(1, 1, 1, 14).translate(0, -.5, 0), 14, mat({ ...add, uniforms: L, head: `attribute vec4 iA;uniform float uL;`, vert: `float u=-position.y;vec3 d=vec3(cos(iA.x),0.,sin(iA.x));pos=vec3(1.86,1.46,0.)+d*(.05+.16*u)+vec3(sin(u*4.+uT*1.6+iA.z)*.07*u,-u*iA.y,cos(u*4.+uT*1.4+iA.z)*.07*u)+vec3(position.x*.011,0.,0.);vI=u;`, frag: `gl_FragColor=vec4(vec3(.3,.85,1.)*uL*(.25+smoothstep(.85,1.,vI)*1.4)*(1.-vI*.3),1.);` }), { iA });
  G.add(body, bulb, fil); G.L = L; G.bulb = bulb; return G;
}
