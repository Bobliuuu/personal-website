import * as THREE from 'three';
import { content, loop, scroll, pointer, ready, h, dpr, rng, damp, smooth, clamp, lerp, reduced, coarse, params } from '/shared/kit.js';
import { Builder, shared, paint, tex } from './build.js';
import { RAD, CY, field, servers, hall, stage, greenhouse, jobs, RACK, PLANTS } from './scenes.js';
import { GLOBES, GY, village, frost, cat, base, sill, envelope } from './room.js';

const P = content, portrait = innerWidth / innerHeight < .8;
const T0 = performance.now(), LAP = (window.__lap = []), lap = n => LAP.push(n, performance.now() - T0 | 0);
await Promise.all(['100px "Grand Hotel"', '600 30px "Josefin Sans"', '700 30px "Josefin Sans"'].map(f => document.fonts.load(f, 'Jerry')));
const R = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); const DPR = dpr(1.5); R.setPixelRatio(DPR); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.autoClear = false; document.body.prepend(R.domElement);
const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .02, 80);

// --- light
{ const e = new THREE.Scene(), box = (x, y, z, w, hh, d, c, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i) })); m.position.set(x, y, z); e.add(m); }; e.background = new THREE.Color('#0d0e14'); box(0, 5, -12, 20, 9, .2, '#5d8fd0', 2.2); for (const x of [-4, 4]) box(x, 5, -11.8, .5, 9, .2, '#1a1814', 1); box(11, 5, 7, 4, 4, 4, '#ffb868', 13); box(-12, 3, 8, .2, 6, 5, '#7a4a30', .8); box(0, -8, 0, 40, .2, 40, '#4a3a30', .6); box(0, 14, 0, 30, .2, 30, '#2a2a38', .6); const pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(e, .03).texture; S.environmentIntensity = .42; }
const win = new THREE.DirectionalLight('#8db8ff', 2.4); win.castShadow = true; win.shadow.mapSize.set(2048, 2048); win.shadow.bias = -.0006; win.shadow.normalBias = .012; win.shadow.radius = 5; S.add(win, win.target);
const lamp = new THREE.SpotLight('#ffcf9c', 760, 60, .62, .8, 2); lamp.position.set(12, 9.5, 11); lamp.target.position.set(-1, 0, -.4); lamp.castShadow = true; lamp.shadow.mapSize.set(2048, 2048); lamp.shadow.bias = -.0005; lamp.shadow.normalBias = .02; lamp.shadow.radius = 6; S.add(lamp, lamp.target);
const spare = [0, 1].map(() => { const l = new THREE.PointLight('#fff', 0, 2, 2); S.add(l); return l; });

// --- room
const mat = paint(), leaf = paint({ side: THREE.DoubleSide }), sillG = new THREE.Group(), sb = sill(mat), sillMesh = sb.mesh(mat); sillG.add(sillMesh); S.add(sillG);
const spine = (t, w, hh, c) => new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshStandardMaterial({ roughness: .55, map: tex(1400, 1400 * hh / w | 0, (g, W, H) => { g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = '#f3dfae'; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = 110; do g.font = `${s -= 2}px "Grand Hotel"`; while (g.measureText(t).width > W * .74); g.fillText(t, W / 2, H / 2 + 4); }) }));
[['Talk to Your Data', 2.5, .34, 1.7, '#274a5c', 4.1, .04, 0], ['Imbalance, and What to Invent About It', 2.35, .3, 1.62, '#8c3b2c', 4.15, -.05, .34], ['Classifying Error Logs', 2.2, .26, 1.55, '#b38f36', 4.04, .09, .64]].forEach(([t, w, hh, d, c, x, ry, y]) => { const m = spine(t, w * .8, hh * .82, c), q = d / 2 + .028; m.position.set(x + Math.sin(ry) * q, y + hh / 2, -.15 + Math.cos(ry) * q); m.rotation.y = ry; m.receiveShadow = true; sillG.add(m); });
const letter = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.19, .02), [0, 0, 0, 0, 1, 0].map(i => new THREE.MeshStandardMaterial(i ? { map: envelope(), roughness: .9 } : { color: '#e9dfc8' }))); letter.scale.setScalar(.8); letter.position.set(5.75, .48, 2.0); letter.rotation.set(-.32, .12, .02); letter.castShadow = true; sillG.add(letter);
const kitty = cat(); kitty.position.set(8.15, 0, .1); kitty.scale.setScalar(1.12); sillG.add(kitty);
// outside
const vN = village(0), vD = village(1), outM = new THREE.ShaderMaterial({ uniforms: { a: { value: vN }, b: { value: vD }, d: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D a,b;uniform float d;varying vec2 u;void main(){vec3 c=mix(texture2D(a,u).rgb*1.15,texture2D(b,u).rgb*1.12,d);gl_FragColor=vec4(c*c*(.45+.55*c)*1.5+c*.12,1.);}' });
const out = new THREE.Mesh(new THREE.PlaneGeometry(58, 29), outM); out.position.set(0, 7.6, -15); S.add(out);
const paneM = (map, w) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { m: { value: map }, px: { value: 1 / w }, d: { value: 0 } }, vertexShader: 'varying vec2 u;varying vec3 w;void main(){u=uv;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `uniform sampler2D m;uniform float px,d;varying vec2 u;varying vec3 w;void main(){float a=texture2D(m,u).a;vec2 g=vec2(texture2D(m,u+vec2(px,0.)).a-a,texture2D(m,u+vec2(0.,px*1.8)).a-a);vec3 n=normalize(vec3(-g*2.2,1.));vec3 L=normalize(vec3(9.,5.,12.)-w);vec3 V=normalize(cameraPosition-w);float s=pow(max(dot(reflect(-L,n),V),0.),18.);float warm=max(dot(n,L),0.);
vec3 cold=mix(vec3(.16,.31,.58),vec3(.95,.72,.6),d);vec3 c=cold*(.62+.9*a)+vec3(1.,.62,.3)*warm*.16*(1.-.5*d)+vec3(1.,.85,.65)*s*.5;gl_FragColor=vec4(c,clamp(a*.96+.03,0.,.97));}` });
const panes = [[0, 10.36, portrait ? [['Jerry', .383, .22, 250], ['Zhu', .385, .40, 250]] : [['Jerry Zhu', .47, .40, 430]], 1], [-8.85, 6.7, null, 2], [8.85, 6.7, null, 3]].map(([x, w, text, seed]) => { const W = seed === 1 ? 2048 : 1024, H = Math.round(W * 7.7 / w), m = new THREE.Mesh(new THREE.PlaneGeometry(w, 7.7), paneM(frost(W, H, { seed, text, fog: seed === 1 ? .5 : .45, ferns: seed === 1 ? 110 : 80 }), W)); m.position.set(x, 4.25, -2.28); m.renderOrder = 1; sillG.add(m); return m; });

lap('room');
// --- globes
const N = 560, made = [field, servers, hall, stage, (m) => greenhouse(m, leaf)].map(f => f(mat)), titles = [['Saturday, snowing', 'VARSITY ULTIMATE'], ['The cold aisle', 'SEVEN JOBS ON SEVEN RACKS'], ['Four in the morning', 'HACKATHONS'], ['One night only', 'SONG, DANCE, CLARINET'], ['Still growing', 'EIGHT THINGS FROM SEED'], ['Right here', 'THIS VERY WINDOWSILL']];
const skyM = i => new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: new THREE.Color(made[i]?.sky[0] || '#16325c') }, b: { value: new THREE.Color(made[i]?.sky[1] || '#8fb0d0') }, c: { value: new THREE.Color(made[i]?.sky[2] || '#0a1730') }, ins: { value: 0 }, eye: { value: -1 }, uT: shared.uT, d: { value: 0 } }, vertexShader: 'varying vec3 o,w;void main(){o=position;w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `uniform vec3 a,b,c;uniform float ins,eye,uT,d;varying vec3 o,w;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float bx(vec2 p,vec2 c,vec2 s,float e){vec2 q=abs(p-c)-s;return smoothstep(e,-e,max(q.x,q.y));}
vec4 cat(vec2 p){ // an enormous face on the far side of the glass
 float fur=ns(p*vec2(60.,24.))*.5+ns(p*vec2(130.,50.))*.5;float r=length((p-vec2(0.,-.02))*vec2(.86,1.));float head=smoothstep(.62,.5,r+fur*.06);
 for(float s=-1.;s<2.;s+=2.){vec2 q=p-vec2(s*.36,.42);q.x*=s;float e=max(abs(q.x-.04)+q.y*.52-.2,-q.y-.2);head=max(head,smoothstep(.03,-.03,e+fur*.03));}
 float st=smoothstep(.2,.6,sin(p.x*34.+ns(p*6.)*3.)*smoothstep(.1,.5,p.y));vec3 k=mix(vec3(.62,.27,.07),vec3(.28,.1,.03),st*.8)*(.5+.75*fur);k=mix(k,vec3(.8,.66,.5)*(.6+.6*fur),smoothstep(.27,.12,length((p-vec2(0.,-.3))*vec2(.8,1.))));
 k*=.55+.5*smoothstep(-.6,.5,p.x+p.y);
 for(float s=-1.;s<2.;s+=2.){vec2 q=p-vec2(s*.235,.04);q=mat2(.97,s*.22,-s*.22,.97)*q;float op=max(.02,eye);float lid=length(q*vec2(1.,1./(op*.95)))-.145;float rim=smoothstep(.03,0.,lid);k=mix(k,vec3(.04,.02,.015),rim);float in_=smoothstep(.004,-.006,lid+.012);float rr=length(q);float an=atan(q.y,q.x);vec3 ir=mix(vec3(.95,.72,.12),vec3(.35,.55,.08),smoothstep(.05,.14,rr))*(.65+.5*ns(vec2(an*9.,rr*22.)));vec2 g=q-vec2(.012*sin(uT*.6),0.);ir*=smoothstep(.0,.012,length(g*vec2(2.7,1.))-.085);ir+=vec3(1.,.95,.85)*smoothstep(.026,.018,length(q-vec2(.045,.055)))*1.6+vec3(.5,.7,1.)*smoothstep(.04,.03,length((q+vec2(.05,.045))*vec2(1.,1.8)))*.5;k=mix(k,ir,in_*smoothstep(.04,.2,eye));}
 vec2 nq=p-vec2(0.,-.2);k=mix(k,vec3(.75,.32,.34),smoothstep(.01,-.01,max(abs(nq.x)*.8+abs(nq.y+.0)-.05,-nq.y-.04)));k=mix(k,vec3(.12,.05,.04),.8*smoothstep(.008,.002,abs(abs(p.x)-.0)+step(-.23,p.y)+step(p.y,-.33)));return vec4(k,head);}
void main(){vec3 n=normalize(o);float y=n.y;vec3 k=mix(b,a,smoothstep(-.1,.42,y));k=mix(k,c,smoothstep(.3,1.,y));k*=.95+.12*ns(n.xy*9.+uT*.05);
 // the window, upside down, as any round flask of water shows it
 vec2 q=vec2(n.x,n.y)/max(.35,abs(n.z))*(n.z>0.?1.:1.);float wz=bx(q,vec2(-.02,.1),vec2(.62,.4),.07)*(1.-smoothstep(.0,.04,.03-abs(abs(q.x)-.27)));k+=wz*vec3(.13,.23,.42)*(n.z<0.?.75:.25);
 float lam=smoothstep(.5,.05,length(q-vec2(.75,.4)));k+=lam*vec3(1.,.5,.2)*(n.z>0.?.9:.25);
 if(eye>-.5){vec3 f=normalize(vec3(.04,.04,-.99)),rx=normalize(cross(vec3(0,1,0),f)),uy=cross(f,rx);float z=dot(n,f);if(z>.2){vec2 p=vec2(-dot(n,rx),dot(n,uy))/z*1.12;vec4 ct=cat(p);k=mix(k,ct.rgb*1.15,ct.a*smoothstep(-.5,-.05,eye));}}
 vec3 V=normalize(w-cameraPosition);gl_FragColor=vec4(k*mix(.62,1.,ins),1.);}` });
const glassM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { z: { value: null }, nf: { value: null }, t: { value: null }, res: { value: new THREE.Vector2() }, c: { value: new THREE.Vector2() }, d: { value: 0 }, k: { value: 1 } }, vertexShader: 'varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `uniform sampler2D t,z;uniform vec2 res,c,nf;uniform float d,k;varying vec3 n,w;
float bx(vec2 p,vec2 q,vec2 s,float e){vec2 a=abs(p-q)-s;return smoothstep(e,-e,max(a.x,a.y));}
vec3 room(vec3 r){vec3 o=mix(vec3(.03,.028,.035),vec3(.10,.07,.05),smoothstep(-.4,.8,r.y));if(r.z<0.){vec2 p=r.xy/-r.z;float m=bx(p,vec2(0.,.34),vec2(1.25,.42),.03)*(1.-smoothstep(.02,.05,.06-abs(abs(p.x)-.5)));o+=m*mix(vec3(.2,.38,.72),vec3(1.3,.95,.7),d)*(.7+.6*p.y);}
 vec3 L=normalize(vec3(.62,.46,.63));vec3 X=normalize(cross(vec3(0,1,0),L)),Y=cross(L,X);float z=dot(r,L);if(z>0.){vec2 p=vec2(dot(r,X),dot(r,Y))/z;float s=bx(p,vec2(0.),vec2(.1+p.y*-.12,.11),.012);o+=s*vec3(5.,3.3,1.7)+vec3(1.,.5,.2)*.35*exp(-dot(p,p)*9.);}
 float b=0.;for(float i=0.;i<9.;i++){float x=-1.2+i*.3;b+=smoothstep(.02,.008,length(r.xy/max(.2,abs(r.z))-vec2(x,.86-.07*abs(sin(i*1.57)))));}o+=b*vec3(2.4,1.4,.6)*step(r.z,0.);return o;}
void main(){vec2 uv=gl_FragCoord.xy/res;if(texture2D(z,uv).r<gl_FragCoord.z-.00002)discard;vec3 V=normalize(cameraPosition-w),N=normalize(n);float nv=clamp(dot(N,V),0.,1.),s=sqrt(1.-nv*nv);
 vec2 e=uv-c;float b=pow(s,5.);vec2 o=-e*(b*.42*k)+e*(-.06*(1.-s*s));vec3 col;col.r=texture2D(t,uv+o*1.012).r;col.g=texture2D(t,uv+o).g;col.b=texture2D(t,uv+o*.988).b;
 float F=.035+.965*pow(1.-nv,5.);vec3 r=reflect(-V,N);vec3 q=room(r);col=mix(col*(1.-.25*pow(s,8.)),q,clamp(F,0.,.92));
 vec3 r2=reflect(-V,normalize(N+vec3(.0,.02,0.)));col+=room(-r2*vec3(1.,1.,1.))*.035*(1.-nv);col+=vec3(.5,.7,1.)*pow(s,24.)*.25;gl_FragColor=vec4(col,1.);}` });
const glassS = new THREE.Scene(), sph = new THREE.SphereGeometry(1, 96, 64), skyG = new THREE.SphereGeometry(.985, 64, 40), packG = (() => { const g = new THREE.SphereGeometry(.972, 80, 14, 0, 6.2832, 1.955, 1.0), n = g.attributes.position.count; g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.8), 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => i % 4 ? 0 : .9), 4)); return g; })();
const flakeM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { px: { value: 1 }, col: { value: new THREE.Color('#e6eefc') } }, vertexShader: 'attribute float s;varying float a;uniform float px;void main(){vec4 q=modelViewMatrix*vec4(position,1.);float S=length(modelMatrix[0].xyz);vec4 q2=q;q2.z+=s*S*1.6;gl_Position=projectionMatrix*q;gl_Position.z=(projectionMatrix*q2).z/(projectionMatrix*q2).w*gl_Position.w;float z=s*S*px/-q.z;a=smoothstep(.012,.06,-q.z)*min(1.,z/1.3);gl_PointSize=clamp(z,1.3,70.);a*=mix(1.,.5,smoothstep(14.,60.,z));}', fragmentShader: 'uniform vec3 col;varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;float k=smoothstep(1.,.35,r);gl_FragColor=vec4(col,k*a*.92);}' });
const globes = GLOBES.map(([x, z, r, y0 = 0], i) => {
  const g = new THREE.Group(); g.position.set(x, y0, z); g.scale.setScalar(r); const [bb, pl] = base(...titles[i], i); const bm = bb.mesh(mat); g.add(bm, pl);
  const sky = new THREE.Mesh(skyG, skyM(i)); sky.position.y = GY; g.add(sky); const pack = new THREE.Mesh(packG, mat); pack.position.y = GY; g.add(pack); const inner = new THREE.Group(); inner.scale.setScalar(1 / RAD); inner.position.y = GY - CY / RAD; g.add(inner); if (made[i]) inner.add(made[i].group);
  const glass = new THREE.Mesh(sph, glassM.clone()); glass.position.y = GY; const gh = new THREE.Group(); gh.position.copy(g.position); gh.scale.copy(g.scale); gh.add(glass); glassS.add(gh);
  const L = made[i]?.lamp || ['#ffd9a0', 22, [0, 7, 4]], pt = new THREE.PointLight(L[0], L[1] * (r / RAD) ** 2 * 1.25, r * 2.4, 2); pt.position.set(x + L[2][0] / RAD * r, y0 + (GY - CY / RAD + L[2][1] / RAD) * r, z + L[2][2] / RAD * r); S.add(pt);
  // flakes live in glass coordinates (radius 1 about the centre)
  const rr = rng(50 + i), p = new Float32Array(N * 3), v = new Float32Array(N * 3), s = new Float32Array(N); for (let k = 0; k < N; k++) { const a = rr() * 6.283, q = Math.sqrt(rr()) * .8; p[k * 3] = Math.cos(a) * q; p[k * 3 + 1] = -.4 + rr() * 1.15; p[k * 3 + 2] = Math.sin(a) * q; s[k] = .008 + rr() ** 3 * .016; }
  const fg = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(p, 3); pa.setUsage(THREE.DynamicDrawUsage); fg.setAttribute('position', pa); fg.setAttribute('s', new THREE.BufferAttribute(s, 1)); const fl = new THREE.Points(fg, flakeM); fl.position.y = GY; fl.frustumCulled = false; fl.renderOrder = 3; g.add(fl);
  S.add(g); return { g, gh, sky, glass, inner, pt, pa, p, v, s, r, x, z, hf: made[i]?.hf || (() => 0), w: new THREE.Vector3(x, y0 + GY * r, z), spin: 0, jolt: 0, ox: 0, vx: 0, shx: 0, shy: 0 };
});
lap('globes');
// globe six holds the sill itself
const MS = .062, mini = new THREE.Group(); { const c = sillG.clone(true); mini.add(c); for (const q of globes) { const k = q.g.clone(true); k.children = k.children.filter(o => !o.isPoints); if (q === globes[5]) k.children = k.children.filter(o => o !== globes[5].inner && o.scale.x === 1); mini.add(k); } const o = out.clone(); o.scale.setScalar(.62); o.position.set(0, 4.6, -9); mini.add(o); mini.scale.setScalar(MS * RAD); mini.position.set(1.15 * MS * RAD, 2.5, -1.8); globes[5].inner.add(mini); const b = new Builder(); b.lathe([[0, .0], [10.4, 0], [10.9, .2]], '#dfe8f6', { cap: 1, rough: .9 }); globes[5].inner.add(b.mesh(mat)); }
let miniCat; mini.traverse(o => { if (o.userData.eyes) miniCat = o; });
// snow beyond the window
const outSnow = (() => { const n = 900, r = rng(6), p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p[i * 3] = (r() - .5) * 30; p[i * 3 + 1] = r() * 14 - 2; p[i * 3 + 2] = -3 - r() * 11; s[i] = .04 + r() * .05; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1)); const m = flakeM.clone(); m.vertexShader = m.vertexShader.replace('void main(){', 'uniform float uT;void main(){').replace('vec4(position,1.)', 'vec4(position.x+sin(uT*.4+position.y*2.)*.5+uT*.12*s*8.,mod(position.y-uT*(.35+s*7.),14.)-2.,position.z,1.)'); m.uniforms.uT = shared.uT; const q = new THREE.Points(g, m); q.frustumCulled = false; S.add(q); return q; })();
// steam
const steam = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.6, 1, 20), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: shared.uT }, vertexShader: 'varying vec2 u;uniform float uT;void main(){u=uv;vec3 p=position;p.x+=sin(uv.y*5.-uT*1.1)*.14*uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}', fragmentShader: 'varying vec2 u;uniform float uT;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec2 p=u*vec2(3.,3.4)-vec2(0.,uT*.55);float f=n(p+n(p*1.7+uT*.1)*1.4)*.6+n(p*2.3)*.4;float e=smoothstep(.5,.1,abs(u.x-.5))*smoothstep(0.,.12,u.y)*smoothstep(1.,.35,u.y);gl_FragColor=vec4(vec3(1.,.9,.8),smoothstep(.42,.85,f)*e*.34);}' })); steam.position.set(6.0, 2.15, -.5); steam.renderOrder = 4; S.add(steam);

lap('mini');
// --- camera script. G(i, x,y,z) is metres inside globe i.
const G = (i, x, y, z) => { const q = GLOBES[i], r = q[2]; return [q[0] + x / RAD * r, (q[3] || 0) + (GY - CY / RAD + y / RAD) * r, q[1] + z / RAD * r]; };
const F = (i, dx = 0, dy = .35, d = 4.6) => { const q = GLOBES[i]; return [q[0] + dx, (q[3] || 0) + GY * q[2] + dy, q[1] + d * q[2]]; }, FL = (i, dx = 0, dy = 0) => { const q = GLOBES[i]; return [q[0] + dx, (q[3] || 0) + GY * q[2] - .12 + dy, q[1]]; };
const K = []; const key = (p, pos, look, fov = 40, sx = 0, o = {}) => K.push({ p, v: [...pos, ...look, fov, sx, o.sy ?? 0, o.ap ?? 1, o.m ?? 0] }); // m = scale world for interpolation
const px = portrait;
key(0, px ? [-1.2, 3.75, 13.4] : [.7, 3.35, 16.4], px ? [-1.2, 3.55, 0] : [.7, 3.1, 0], px ? 41 : 34); key(.035, px ? [-1.2, 3.6, 12.6] : [-.4, 3.1, 14], px ? [-1.2, 3.5, 0] : [-.4, 2.9, 0], px ? 41 : 34);
const enter = (p, i, side = .22) => { key(p - .022, F(i, 0, .42, px ? 7.6 : 4.5), FL(i), 34, side); key(p - .008, F(i, 0, .3, px ? 6.6 : 3.9), FL(i), 34, side); };
enter(.092, 0);
key(.112, G(0, -1.5, 2.3, 8.4), G(0, .2, 1.6, 0), 46, .16); key(.14, G(0, -.4, 1.5, 5.2), G(0, 1.2, 1.2, 0), 46, .18);
key(.165, G(0, -1.9, 1.7, 2.3), G(0, -6.1, 1.2, .25), 46, -.24); key(.188, G(0, -2.5, 1.6, 2.0), G(0, -6.1, 1.2, .2), 46, -.24);
enter(.235, 1);
key(.257, G(1, 0, 2.1, 9.4), G(1, 0, 1.9, 0), 48, 0);
for (let i = 0; i < 7; i++) { const q = RACK(i), p = .282 + i * .0272; const s = q.side; key(p - .004, G(1, q.x + s * 2.25, 1.75, q.z + 1.0), G(1, q.x + s * .2, 1.66, q.z - .05), 46, -s * .2); key(p + .012, G(1, q.x + s * 2.1, 1.7, q.z + .75), G(1, q.x + s * .2, 1.62, q.z - .05), 46, -s * .2); }
key(.482, G(1, -.1, 1.5, -4.0), G(1, .42, 1.12, -7.1), 44, .12);
enter(.522, 2);
key(.545, G(2, 1.2, 4.9, 8.6), G(2, 0, 1.6, -1.5), 46, 0); key(.563, G(2, 2.3, 2.1, 3.7), G(2, -2.2, 1.2, 1.1), 46, -.17); key(.585, G(2, 1.7, 1.9, 3.3), G(2, -2.4, 1.15, 1.0), 46, -.17); key(.607, G(2, 1.1, 2.6, -1.5), G(2, .25, 2.35, -6), 46, .2); key(.625, G(2, .9, 2.5, -2.0), G(2, .15, 2.3, -6), 46, .2);
enter(.665, 3);
key(.688, G(3, 0, 2.6, 9.2), G(3, 0, 3.0, -2), 52, 0); key(.706, G(3, -2.0, 1.9, 5.4), G(3, .5, 1.75, -.4), 42, .17); key(.728, G(3, -1.4, 1.7, 4.6), G(3, .7, 1.75, -.6), 42, .17); key(.748, G(3, 4.7, 1.5, 4.9), G(3, 1.8, 1.45, 1.2), 46, -.16); key(.758, G(3, 4.4, 1.45, 4.7), G(3, 1.6, 1.45, 1.2), 46, -.16);
enter(.79, 4);
key(.808, G(4, 0, 1.7, 9), G(4, 0, 1.9, 0), 50, 0);
for (let i = 0; i < 4; i++) { const z = 4.3 - i * 2.35, s = i % 2 ? 1 : -1; key(.826 + i * .0145, G(4, -s * .55, 1.95, z + 1.75), G(4, s * 1.75, 1.55, z - .35), 48, -s * .17); }
key(.887, G(4, 0, 1.7, -.6), G(4, .15, 2.5, -6), 54, 0); key(.901, G(4, 0, 1.7, -.9), G(4, .25, 2.55, -6), 50, 0);
key(.920, [4.1, 1.15, 4.8], [4.1, .8, 0], 34, -.19); key(.932, [4.1, 1.2, 4.7], [4.1, .85, 0], 34, -.19);
key(.948, F(5, 0, .36, px ? 7.4 : 4.6), FL(5), 34, px ? 0 : .2);
const toMini = v => { const k = MS * RAD; return G(5, 1.15 * k + v[0] * k, 2.5 + v[1] * k, -1.8 + v[2] * k); };
const endP = px ? [5.9, 3.0, 12.2] : [3.6, 3.0, 12.4], endL = px ? [5.9, 2.6, 0] : [3.6, 2.75, 0], SW = .972;
key(SW, toMini(endP), toMini(endL), 37, 0); const KI = K.length; key(SW + 1e-4, endP, endL, 37, 0);
key(1, px ? [6.5, 2.7, 8.4] : [5.3, 2.75, 9.6], px ? [6.5, 2.1, 0] : [5.5, 2.5, 0], px ? 41 : 37, 0);
for (const k of K) if (px) { if (k.v[6] >= 40 && k.p > .05) k.v[6] += 13; if (k.p > .05 && k.p < .97 && !k.v[8]) k.v[8] = .15; if (k.p > .97) k.v[8] = k.p > .999 ? .13 : 0; k.v[7] = 0; }
const D = 11, T = K.map((k, i) => { const a = K[i - 1], c = K[i + 1], o = new Float32Array(D); if (!a || !c || i === KI || i === KI - 1) return o; for (let j = 0; j < D; j++) { const l = (k.v[j] - a.v[j]) / (k.p - a.p), r = (c.v[j] - k.v[j]) / (c.p - k.p); o[j] = l * r <= 0 ? 0 : 2 * l * r / (l + r); } return o; });
const cur = new Float32Array(D); const sample = p => { let i = 0; while (i < K.length - 2 && K[i + 1].p <= p) i++; const a = K[i], b = K[i + 1], w = b.p - a.p, t = clamp((p - a.p) / w), t2 = t * t, t3 = t2 * t; for (let j = 0; j < D; j++) cur[j] = (2 * t3 - 3 * t2 + 1) * a.v[j] + (t3 - 2 * t2 + t) * w * T[i][j] + (-2 * t3 + 3 * t2) * b.v[j] + (t3 - t2) * w * T[i + 1][j]; return cur; };

// --- words
const A = (l, t) => h('a', { href: l, target: '_blank', rel: 'noopener' }, t), proj = n => { const q = P.projects.find(x => x.title === n); return h('li', A(q.link, n)); }, yrs = e => { const a = e.date.map(d => d.slice(-4)); return e.date[1] === 'Present' ? `since ${e.date[0]}` : a[0] === a[1] ? `${e.date[0].slice(0, 3)} to ${e.date[1]}` : `${e.date[0]} to ${e.date[1]}`; };
const caps = [], cap = (a, b, cls, ...kids) => { const el = h('section.c' + cls.split(' ').map(x => '.' + x).join(''), ...kids); document.getElementById('t').append(el); caps.push({ a, b, el, o: -1 }); };
cap(-.02, .03, 'H', h('p', 'Software engineer: data, infra and ML systems. University of Waterloo. Collects winters.'), h('p.r', coarse ? 'Tap a globe to shake it.' : 'Grab a globe and shake it.'));
cap(.062, .098, 'L', h('h2', 'Saturday, snowing'), h('p', 'Turn it over once and the season starts again. Jerry plays varsity ultimate for the Waterloo Warriors, Open B.'));
cap(.112, .15, 'L', h('p', P.profile.bio[0]), h('p.m0', 'The one in the air is not going to come down until you leave.'));
cap(.158, .198, 'Rr', h('h3', 'The crowd goes mild'), h('p', 'Three people, one bench, a flask. He is at Waterloo for a BMath in computer science, with joints in C&O, computational and pure math, class of 2027.'));
cap(.204, .24, 'L', h('h2', 'The cold aisle'), h('p', 'It has been snowing in the server room since 2022. Nobody has filed a ticket.'));
const say = { StackAdapt: 'GraphQL across Go and Rails, with 35% less fetch latency. Backend APIs for million-record audience segments, and a Chrome extension 60% of engineers adopted.', 'Super.com': 'Built and audited 50+ dbt models. Moved ingestion from Fivetran to Estuary, Snowpipe and Airflow, and cut warehouse costs 20% by sharding a different kind of snowflake.', 'Aview International': 'An agentic video pipeline on AWS and GCP with 8× the throughput, and a neural dubbing model that speaks 30+ languages.', OPENLANE: 'Site reliability. 10+ automated deploy pipelines, access elevation on EKS with Helm and Istio, and 100+ critical incidents answered when the bell rang.', Aviato: 'Founding ML engineer. Semantic search over startups, 4× faster queries, and an ingestion pipeline that pulled from 20+ sources.', 'Sysconverge Inc.': 'Flat plans that stand up. Segmentation, vision and OCR reading architectural drawings at 90% accuracy, then 100+ automated 3D models.', Omdena: 'Led ML on child protection, energy use in buildings, and road inspection that finds the critical faults with 80%+ accuracy.' };
jobs.forEach((e, i) => { const p = .282 + i * .0272; cap(p - .0085, p + .0165, RACK(i).side > 0 ? 'Rr' : 'L', h('h3', e.company.replace(' International', '').replace(' Inc.', '')), h('p.r', `${e.title}, ${yrs(e)}`), h('p', say[e.company])); });
cap(.468, .492, 'L', h('h3', 'On call tonight'), h('p', 'Excellent uptime below zero. Please do not turn on the heating.'));
cap(.495, .528, 'L', h('h2', 'Four in the morning'), h('p', 'Hackathons, where the snow is a feature and the demo is at nine.'));
cap(.557, .593, 'Rr', h('h3', 'What got built'), h('ul.two', ['HANQ', 'Eve', 'Foodwise', 'Steglib', 'DAG', 'MelodicMind', 'StudySnitch', 'RAIdology', 'iSpotHate', 'DDrive', 'EVMElectric', 'Distributed Cryptography'].map(proj)));
const aw = n => P.awards.find(a => a.issuer.startsWith(n) || a.title.startsWith(n));
cap(.60, .634, 'L', h('h3', 'What it won'), h('ul', h('li', 'Finalist at Hack the North with HANQ'), h('li', 'Second place at Ignition Hacks with Foodwise'), h('li', 'Finalist at SetHacks with Distributed Cryptography'), h('li', 'Fifth in Canada at picoCTF'), h('li', 'USACO Gold, and Codingame’s top 0.5%')), h('p', 'He also co-founded Hackathons Canada, so some of this mess is his.'));
cap(.638, .671, 'L', h('h2', 'One night only'), h('p', 'The choir has been holding this chord since you picked the globe up.'));
cap(.70, .734, 'L', h('h3', 'A cappella'), h('p', 'UW Acapella, all the way to the ICCAs. Every mouth here is open because every part matters, even the one that only goes “dm”.'));
cap(.741, .764, 'Rr', h('h3', 'Also: feet, reeds'), h('p', 'Dances with UW Hip Hop, UW Breakers and Haebeat. First clarinet in the Ontario Provincial Honor Band, back when his hands were busier than his feet.'));
cap(.764, .798, 'L', h('h2', 'Still growing'), h('p', 'He gardens. These eight were started from seed and have not been told it is winter.'));
for (let i = 0; i < 4; i++) { const c = .826 + i * .0145, s = i % 2 ? 1 : -1; const two = [P.featured[i * 2], P.featured[i * 2 + 1]]; cap(c - .0062, c + .0078, s < 0 ? 'Rr' : 'L', two.map(f => h('div', { style: { 'margin-bottom': '1.1em' } }, h('h3', A(f.href, f.title)), h('p', f.blurb)))); }
cap(.882, .905, 'B', h('h3', 'Ah. You woke somebody.'));
cap(.912, .937, 'Rr', h('h3', 'Holding up the last one'), h('ul', P.publications.map(q => h('li', A(q.url, q.title.split(/[:,] /)[0]), `, ${q.publisher}, ${q.date.slice(-4)}`))));
cap(.940, .957, 'L', h('h2', 'Right here'), h('p', 'A windowsill, a cat, six small globes.'));
cap(.986, 1.02, 'TL day', h('h2', 'Morning'), h('p', 'You have mail, or Jerry could. He reads everything.'), h('p.big', h('a', { href: 'mailto:' + P.profile.email }, P.profile.email)), h('p.row', [...P.links.map(l => A(l.href, l.name)), h('a', { href: P.profile.resume }, 'Résumé')]));

// --- post: depth of field, a little halation, grade
const rtO = { type: THREE.HalfFloatType, samples: 4, depthBuffer: true, generateMipmaps: false }; const rtA = new THREE.WebGLRenderTarget(4, 4, rtO); rtA.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); const rtB = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qS = new THREE.Scene(), qC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qS.add(quad); const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const copyM = new THREE.ShaderMaterial({ uniforms: { t: { value: rtA.texture } }, vertexShader: VS, fragmentShader: 'uniform sampler2D t;varying vec2 u;void main(){gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(30.)),1.);}', depthTest: false, depthWrite: false });
const post = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: rtB.texture }, z: { value: rtA.depthTexture }, res: { value: new THREE.Vector2() }, nf: { value: new THREE.Vector2(.02, 80) }, foc: { value: 10 }, ap: { value: 1 }, uT: shared.uT, rip: { value: 0 }, dawn: { value: 0 }, white: { value: 0 } }, vertexShader: VS, fragmentShader: `uniform sampler2D t,z;uniform vec2 res,nf;uniform float foc,ap,uT,rip,dawn,white;varying vec2 u;
float Z(vec2 p){float d=texture2D(z,p).r*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x));}
float coc(float d){return clamp(ap*(d-foc)/d,-1.,1.);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 aces(vec3 x){x*=.86;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 uv=u,asp=vec2(res.y/res.x,1.);if(rip>0.){vec2 c=(u-.5)/asp;float r=length(c);uv+=normalize(c+1e-5)*asp*(sin(r*26.-rip*9.)*.022*rip+rip*.05*r);}
 float R=res.y*.020,d0=Z(uv),c0=coc(d0);vec3 s=texture2D(t,uv).rgb;float w=1.;float a=h(gl_FragCoord.xy)*6.283;
 for(int i=1;i<34;i++){float f=sqrt(float(i)/34.);a+=2.39996;vec2 o=vec2(cos(a),sin(a))*f*R/res;float c=coc(Z(uv+o));float k=c>c0?min(abs(c),abs(c0)*1.2+.02):abs(c);float q=smoothstep(f-.08,f+.08,k);vec3 x=textureLod(t,uv+o,k*1.6).rgb;float l=1.+min(dot(x,vec3(.3)),6.)*.5*k;s+=x*q*l;w+=q*l;}s/=w;
 vec3 b=vec3(0.);for(int i=3;i<8;i++){float L=float(i);vec2 px=exp2(L)/res*.5;b+=(textureLod(t,uv+px*vec2(1.,.4),L).rgb+textureLod(t,uv+px*vec2(-.4,1.),L).rgb+textureLod(t,uv+px*vec2(-1.,-.4),L).rgb+textureLod(t,uv+px*vec2(.4,-1.),L).rgb)*.25;}s=mix(s,b/5.,.13);
 s=mix(s,vec3(.82,.9,1.),white);vec2 v=(u-.5);s*=1.-dot(v,v)*.72;s=aces(s*1.12);s=mix(vec3(dot(s,vec3(.3,.6,.1))),s,1.1);s=mix(s,s*s*(3.-2.*s),.28);s+=vec3(.0,.006,.02)*(1.-s)*(1.-dawn);s=pow(s,vec3(1./2.2));s+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*.022;gl_FragColor=vec4(s,1.);}` });
let PR = R.getPixelRatio(), slow = 0;
const size = () => { const w = innerWidth, hh = Math.max(innerHeight, R.domElement.clientHeight || 0); R.setSize(w, hh, false); const W = Math.round(w * PR), H = Math.round(hh * PR); rtA.setSize(W, H); rtB.setSize(W, H); cam.aspect = w / hh; post.uniforms.res.value.set(W, H); globes.forEach(g => g.glass.material.uniforms.res.value.set(W, H)); }; size(); addEventListener('resize', size);
globes.forEach(g => { const u = g.glass.material.uniforms; u.t.value = rtA.texture; u.z.value = rtA.depthTexture; });

// --- shake
const ray = new THREE.Raycaster(), pv = new THREE.Vector2(); let held = null, lastX = 0, lastY = 0, inside = -1; const pick = e => { if (inside >= 0) return globes[inside]; pv.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); ray.setFromCamera(pv, cam); const hit = ray.intersectObjects(globes.map(g => g.glass), false)[0]; return hit && globes.find(g => g.glass === hit.object); };
R.domElement.addEventListener('pointerdown', e => { held = pick(e); lastX = e.clientX; lastY = e.clientY; if (held) { held.jolt = Math.min(1, held.jolt + .7); held.vx += 1.2; } });
addEventListener('pointermove', e => { if (!held) return; const dx = (e.clientX - lastX) / innerWidth, dy = (e.clientY - lastY) / innerHeight; lastX = e.clientX; lastY = e.clientY; held.shx += dx * 40; held.shy -= dy * 40; held.vx += dx * 26; held.jolt = Math.min(1.3, held.jolt + Math.abs(dx) * 5 + Math.abs(dy) * 5); }); addEventListener('pointerup', () => (held = null)); addEventListener('pointercancel', () => (held = null));
const step = (g, t, dt, sv) => { // liquid: one slow vortex, some turbulence, drag, and gravity that wins in the end
  g.jolt = Math.max(0, g.jolt - dt * .28); g.spin = damp(g.spin, 0, .5, dt) + (g.shx * .5 + sv) * dt * 3; g.shx = damp(g.shx, 0, 6, dt); g.shy = damp(g.shy, 0, 6, dt); const j = g.jolt, p = g.p, v = g.v, hf = g.hf, k = 1 - Math.exp(-dt * 2.6);
  for (let i = 0; i < N; i++) { const a = i * 3, x = p[a], y = p[a + 1], z = p[a + 2], gy = -.45 + hf(x * RAD, z * RAD) / RAD + .003; const rest = y <= gy + .001; if (rest && j < .12 + (i % 17) / 40) { if ((i * 13 + (t * 60 | 0)) % 1400 === 0) { p[a + 1] = .3 + (i % 9) / 20; p[a] *= .75; p[a + 2] *= .75; } continue; }
    const s1 = Math.sin(y * 5 + t * .7 + i), s2 = Math.cos(x * 6 - t * .6 + i * 1.7), s3 = Math.sin(z * 5 + t * .5 + i * .7), fx = -z * g.spin + s1 * (.035 + j * .34) + g.shx * .2, fy = -.055 - g.s[i] * 2.2 + j * (.55 + .5 * s3) + g.shy * .15, fz = x * g.spin + s2 * (.035 + j * .34);
    v[a] += (fx - v[a]) * k; v[a + 1] += (fy - v[a + 1]) * k; v[a + 2] += (fz - v[a + 2]) * k; let X = x + v[a] * dt, Y = y + v[a + 1] * dt, Z = z + v[a + 2] * dt; const q = X * X + Y * Y + Z * Z; if (q > .9) { const m = Math.sqrt(.9 / q); X *= m; Y *= m; Z *= m; v[a] *= .3; v[a + 1] *= .3; v[a + 2] *= .3; } if (Y < gy) { Y = gy; v[a] = v[a + 1] = v[a + 2] = 0; } p[a] = X; p[a + 1] = Y; p[a + 2] = Z; }
  g.pa.needsUpdate = true; };

const pos = new THREE.Vector3(), look = new THREE.Vector3(), tmp = new THREE.Vector3(), col = new THREE.Color(); let dawn = 0, frame = 0, shadowKey = '';
const moon = [['#a8c4ff', 3.0, [-.6, .75, -.35]], ['#9fd8e6', 1.0, [.3, 1, .25]], ['#9aa8ff', 1.0, [.5, .9, .4]], ['#ff9a70', 1.1, [-.5, .9, .9]], ['#b8e8d0', 1.6, [.65, .8, .25]], ['#9ab8ff', 1.6, [.2, .8, .8]]];
for (const g of globes) { g.jolt = .35; for (let i = 0; i < 260; i++) step(g, i / 30, 1 / 30, 0); }
lap('sim');
loop((t, dt) => {
  slow = slow + (dt - slow) * .04; if (frame > 70 && slow > 1 / 46 && PR > .8) { PR = Math.max(.8, PR * .84); R.setPixelRatio(PR); size(); slow = 1 / 60; }
  shared.uT.value = reduced ? 4 : t; const p = scroll.p, c = sample(p); pos.set(c[0], c[1], c[2]); look.set(c[3], c[4], c[5]);
  inside = globes.findIndex(g => pos.distanceTo(g.w) < g.r * .985); const ig = globes[inside], sc = ig ? ig.r / RAD * 1.1 : .35; const dist = pos.distanceTo(look);
  if (!reduced) { tmp.copy(look).sub(pos).normalize(); const rx = -tmp.z, rz = tmp.x; const ax = pointer.sx * .55 * (dist * .12) + Math.sin(t * .31) * dist * .006, ay = pointer.sy * .4 * (dist * .1) + Math.sin(t * .43) * dist * .005; pos.x += rx * ax; pos.z += rz * ax; pos.y += ay; }
  cam.position.copy(pos); cam.fov = c[6]; cam.near = ig ? .004 : .02; cam.far = 80; cam.lookAt(look); const W = innerWidth, H = innerHeight; cam.setViewOffset(W, H, -c[7] * W, c[8] * H, W, H); cam.updateProjectionMatrix();
  // crossing the glass
  let rip = 0, near = -1; globes.forEach((g, i) => { const d = Math.abs(pos.distanceTo(g.w) / g.r - 1), k = smooth(.16, .0, d); if (k > rip) { rip = k; near = i; } }); if (Math.abs(p - SW) < .004) rip = Math.max(rip, 1 - Math.abs(p - SW) / .004); post.uniforms.rip.value = reduced ? 0 : rip; post.uniforms.white.value = smooth(.0022, 0, Math.abs(p - SW)) * .9 + (reduced ? rip * .6 : 0);
  dawn = smooth(SW, .995, p); outM.uniforms.d.value = dawn; panes.forEach(m => (m.material.uniforms.d.value = dawn)); post.uniforms.dawn.value = dawn; post.uniforms.nf.value.set(cam.near, cam.far); post.uniforms.foc.value = dist * (ig ? 1 : 1); post.uniforms.ap.value = ig ? .62 : lerp(.28, 1.5, smooth(12.5, 4, dist));
  const open = p > .95; for (const k of [kitty, miniCat]) { const blink = (t % 5.3) < .14; k.userData.eyes.visible = open && !blink; k.userData.closed.visible = !open || blink; }
  // lights belong to wherever we are standing
  const on = ig ? 0 : 1; lamp.intensity = on * lerp(760, 420, dawn) + (ig ? [70, 0, 30, 30, 20, 70][inside] : 0); S.environmentIntensity = ig ? .3 : lerp(.42, .7, dawn); const skey = ig ? 'g' + inside : 'room' + (dawn > 0 ? Math.round(dawn * 20) : 0);
  if (skey !== shadowKey) { shadowKey = skey; const s = win.shadow.camera; if (ig) { const m = moon[inside]; win.color.set(m[0]); win.intensity = m[1]; win.target.position.copy(ig.w); win.position.set(...m[2]).normalize().multiplyScalar(ig.r * 1.02).add(ig.w); s.left = s.bottom = -ig.r * .95; s.right = s.top = ig.r * .95; s.near = .01; s.far = ig.r * 2; win.shadow.normalBias = .004 * ig.r; win.shadow.bias = -.0008; win.shadow.radius = 3; } else { win.color.set('#86b2ff').lerp(col.set('#ffb787'), dawn); win.intensity = lerp(2.2, 5.2, dawn); win.target.position.set(0, 0, 0); win.position.set(lerp(-5, 6, dawn), 9, -11); s.left = -13; s.right = 13; s.bottom = -6; s.top = 12; s.near = 1; s.far = 30; win.shadow.normalBias = .03; win.shadow.radius = 5; } s.updateProjectionMatrix(); lamp.shadow.autoUpdate = !ig; }
  spare.forEach((l, i) => { const q = ig && made[inside]?.lamps?.[i]; if (q) { const w = G(inside, ...q); l.position.set(...w); l.color.set(made[inside].lamp[0]); l.distance = ig.r * 1.4; l.intensity = 13 * (ig.r / RAD) ** 2; } else l.intensity = 0; });
  const eye = globes[4].sky.material.uniforms.eye; eye.value = inside === 4 ? smooth(.872, .888, p) * ((t % 4.7) < .16 ? .05 : 1) - .6 * (1 - smooth(.868, .878, p)) : -1; if (made[0].disc) { made[0].disc.rotation.y = t * 5; made[0].disc.position.y = 1.62 + Math.sin(t * 1.7) * .02; }
  globes.forEach((g, i) => { const see = !ig || ig === g; g.g.visible = see; g.gh.visible = see && !ig; g.inner.visible = see; g.sky.material.uniforms.ins.value = ig === g ? 1 : smooth(3, 1, pos.distanceTo(g.w) / g.r) * .5; if (!see) return; g.vx += (-g.ox * 60 - g.vx * 5) * dt; g.ox += g.vx * dt; g.g.rotation.z = -g.ox * .28; g.g.position.x = g.gh.position.x = g.x + g.ox * .12; g.gh.rotation.z = g.g.rotation.z;
    if (!reduced || held) step(g, t, dt, clamp(scroll.v * (ig === g ? 9 : 3), -.9, .9)); if (ig !== g && Math.abs(scroll.v) > .06) g.jolt = Math.min(.5, g.jolt + dt * .8); tmp.copy(g.w); tmp.x += g.ox * .12; tmp.project(cam); g.glass.material.uniforms.c.value.set(tmp.x * .5 + .5, tmp.y * .5 + .5); g.glass.material.uniforms.d.value = dawn; });
  sillG.visible = out.visible = outSnow.visible = !ig; steam.visible = !ig; steam.quaternion.copy(cam.quaternion); mini.visible = !ig ? pos.distanceTo(globes[5].w) < 9 : inside === 5; flakeM.uniforms.px.value = outSnow.material.uniforms.px.value = R.domElement.height / Math.tan(cam.fov * Math.PI / 360) / 1;
  R.setRenderTarget(rtA); R.clear(); R.render(S, cam); quad.material = copyM; R.setRenderTarget(rtB); R.render(qS, qC); if (!ig) R.render(glassS, cam); quad.material = post; R.setRenderTarget(null); R.render(qS, qC);
  for (const q of caps) { const o = smooth(q.a, q.a + .006, p) * (1 - smooth(q.b - .006, q.b, p)); if (o === q.o) continue; q.o = o; q.el.style.visibility = o > .01 ? 'visible' : 'hidden'; q.el.style.opacity = o; q.el.style.transform = `translateY(${(p < (q.a + q.b) / 2 ? 1 : -1) * (1 - o) * 18}px)`; }
  if (++frame === 3) { document.getElementById('w').classList.add('go'); ready(); lap('frame'); }
});
if (new URLSearchParams(location.search).has('dbg')) window.__d = { S, cam, R, globes };
