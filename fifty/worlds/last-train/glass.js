// The window pane: condensation you can wipe, drops that run, merge and refract, and the room reflected in it.
import * as THREE from 'three';
import { noise } from '/shared/glsl.js';
import { rng, pointer, clamp } from '/shared/kit.js';
const R = rng(77);
const quadGeo = new THREE.PlaneGeometry(2, 2), fsCam = new THREE.Camera(), vs = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function makeGlass({ W, H, cy, outTex, reflTex, res }) {
  const asp = W / H, hw = 1152, N = 620, TR = 260;
  const opt = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const dropRT = new THREE.WebGLRenderTarget(hw, Math.round(hw / asp), opt); let fa = new THREE.WebGLRenderTarget(768, Math.round(768 / asp), opt), fb = fa.clone();
  // drops
  const D = []; const spawn = (x, y, r, run = false) => { if (D.length < N) D.push({ x, y, r, vx: 0, vy: 0, run, t: R() * 9, w: R(), hold: 0, trail: 0 }); };
  for (let k = 0; k < 230; k++) spawn(R() * W, R() * H, .0018 + Math.pow(R(), 3) * .0085);
  const ig = new THREE.InstancedBufferGeometry(); ig.setAttribute('position', quadGeo.attributes.position); ig.setAttribute('uv', quadGeo.attributes.uv); ig.setIndex(quadGeo.index); const inst = new THREE.InstancedBufferAttribute(new Float32Array((N + TR) * 4), 4), in2 = new THREE.InstancedBufferAttribute(new Float32Array((N + TR) * 2), 2); inst.usage = in2.usage = THREE.DynamicDrawUsage; ig.setAttribute('d', inst); ig.setAttribute('e', in2);
  const dv = (g) => /* glsl */`attribute vec4 d;attribute vec2 e;varying vec2 q;varying float vh,vs;void main(){q=position.xy;vs=e.y;float s=max(1.,d.w);vec2 p=position.xy*d.z*${g};p.y=p.y>0.?p.y*s:p.y;float c=cos(e.x),n=sin(e.x);p=mat2(c,n,-n,c)*p;vh=d.z;vec2 o=(d.xy+p)/vec2(${W.toFixed(4)},${H.toFixed(4)})*2.-1.;gl_Position=vec4(o,0.,1.);}`;
  const dropM = new THREE.ShaderMaterial({ vertexShader: dv('1.25'), fragmentShader: `varying vec2 q;varying float vh,vs;void main(){float a=atan(q.y,q.x);float w=1.+.09*sin(a*2.+vs*40.)+.06*sin(a*3.+vs*91.);float d=length(q)*1.25/w;if(d>1.)discard;float h=sqrt(1.-d*d);gl_FragColor=vec4(h*vh*100.,h,0.,1.);}`, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  const wipeM = new THREE.ShaderMaterial({ vertexShader: dv('1.5'), fragmentShader: `varying vec2 q;varying float vh,vs;void main(){float d=length(q);gl_FragColor=vec4(smoothstep(1.,.55,d),0.,0.,1.);}`, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  const dm = new THREE.Mesh(ig, dropM), wm = new THREE.Mesh(ig, wipeM); dm.frustumCulled = wm.frustumCulled = false; const sD = new THREE.Scene(), sW = new THREE.Scene(); sD.add(dm); sW.add(wm);
  const decayM = new THREE.ShaderMaterial({ vertexShader: vs, uniforms: { t: { value: null }, k: { value: 1 }, p0: { value: new THREE.Vector2() }, p1: { value: new THREE.Vector2() }, on: { value: 0 } }, fragmentShader: `varying vec2 vUv;uniform sampler2D t;uniform float k,on;uniform vec2 p0,p1;void main(){float c=texture2D(t,vUv).r*k-.0002;vec2 a=vec2(${W.toFixed(4)},${H.toFixed(4)}),p=vUv*a,u=p0*a,v=p1*a,d=v-u;float s=clamp(dot(p-u,d)/max(dot(d,d),1e-6),0.,1.);float l=length(p-u-d*s);c=max(c,on*smoothstep(.062,.04,l));gl_FragColor=vec4(max(0.,c),0.,0.,1.);}`, depthTest: false, depthWrite: false }); const sF = new THREE.Scene(); sF.add(new THREE.Mesh(quadGeo, decayM));
  const u = { uOut: { value: outTex }, uRefl: { value: reflTex }, uDrop: { value: dropRT.texture }, uClr: { value: fa.texture }, uName: { value: null }, uNameK: { value: 0 }, uFogA: { value: .8 }, uRes: { value: res }, uLampP: { value: new THREE.Vector2(.2, .3) }, uReflK: { value: 1 }, uFrost: { value: 0 }, uTime: { value: 0 }, uMilk: { value: new THREE.Color('#8d9fb4') }, uWet: { value: 1 }, uLod: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vUv;varying vec3 vP;void main(){vUv=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz-cameraPosition;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: noise + /* glsl */`
  varying vec2 vUv;varying vec3 vP;uniform sampler2D uOut,uRefl,uDrop,uClr,uName;uniform float uNameK,uFogA,uReflK,uFrost,uTime,uWet,uLod;uniform vec2 uRes,uLampP;uniform vec3 uMilk;
  vec3 tap(vec2 s,float l){if(l<.4)return textureLod(uOut,s,0.).rgb;float e=exp2(l)*.62;vec2 p=e/uRes;vec3 c=textureLod(uOut,s,l).rgb*.28;c+=textureLod(uOut,s+vec2(p.x,p.y*.4),l).rgb*.18;c+=textureLod(uOut,s+vec2(-p.x,-p.y*.4),l).rgb*.18;c+=textureLod(uOut,s+vec2(-p.x*.4,p.y),l).rgb*.18;c+=textureLod(uOut,s+vec2(p.x*.4,-p.y),l).rgb*.18;return c;}
  vec3 micro(vec2 p,float sc,float dens,float seed){p*=sc;vec2 i=floor(p);vec3 r=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec2 h=hash22(c+seed);float k=hash12(c*1.7+seed);if(k>dens)continue;float rad=.1+.36*h.x*h.x*(k/dens);vec2 d=p-c-.2-.6*h;d.y*=.92;float l=length(d)/rad;if(l<1.){float z=sqrt(1.-l*l);if(z>r.z)r=vec3(d/rad,z);}}return r;}
  void main(){vec2 a=vec2(${asp.toFixed(4)},1.),s=gl_FragCoord.xy/uRes,px=vec2(1.4/${hw}.,1.4/${Math.round(hw / asp)}.);
   vec4 D=texture2D(uDrop,vUv);float hx=texture2D(uDrop,vUv+vec2(px.x,0.)).r-texture2D(uDrop,vUv-vec2(px.x,0.)).r,hy=texture2D(uDrop,vUv+vec2(0.,px.y)).r-texture2D(uDrop,vUv-vec2(0.,px.y)).r;
   float clr=texture2D(uClr,vUv).r;float nm=texture2D(uName,vUv).r*uNameK;float ng=(texture2D(uName,vUv+px*1.5).r-texture2D(uName,vUv-px*1.5).r)*uNameK;
   float breath=.62+.5*fbm(vUv*a*3.+3.)+.3*smoothstep(.55,0.,vUv.y)-.12*smoothstep(.6,1.,vUv.y);float edge=smoothstep(.0,.09,min(min(vUv.x*a.x,(1.-vUv.x)*a.x),min(vUv.y,1.-vUv.y)));
   float fog=clamp(uFogA*breath+(1.-edge)*.35*step(.01,uFogA),0.,1.)*(1.-smoothstep(.05,.8,clr))*(1.-nm);
   float nrm=D.g;float in1=smoothstep(.12,.32,nrm);
   vec3 mi=micro(vUv*a,62.,.55*uWet,1.)*(1.-smoothstep(.1,.5,clr))*(1.-nm*.9);vec3 mj=micro(vUv*a+.37,150.,.75*uWet,7.)*(1.-smoothstep(.05,.3,clr))*(1.-nm);
   vec3 c=tap(s,max(fog*6.2-.75,uLod));float lum=dot(c,vec3(.3,.5,.2));float op=smoothstep(.6,.9,uFogA);vec3 milk=uMilk*mix(.10+lum*.75,.62+lum*.12,op)+vec3(1.,.55,.22)*.2*exp(-dot((vUv-uLampP)*a*vec2(1.6,1.3),(vUv-uLampP)*a*vec2(1.6,1.3))*3.2);c=mix(c,c*mix(.35,.16,op)+milk,fog*mix(.72,.9,op));c*=1.-nm*.45*op;c*=1.-.06*vnoise(vUv*a*300.)*fog;
   c+=ng*.035*fog;
   vec2 ms=vec2(0.);float ml=0.;if(mj.z>0.){ms=mj.xy;ml=mj.z;}if(mi.z>0.){ms=mi.xy;ml=mi.z;}
   if(ml>0.&&in1<.5){vec2 o=s-ms*vec2(.055,.11);vec3 k=tap(clamp(o,.01,.99),3.4);k*=.5+.75*smoothstep(0.,.6,ml);k+=pow(max(0.,dot(normalize(vec3(ms,ml)),normalize(vec3(-.45,-.35,.7)))),26.)*vec3(1.,.66,.36)*.42;c=mix(c,k*1.08,smoothstep(0.,.35,ml)*.82);}
   if(in1>0.){vec2 g=vec2(hx,hy);float gl=length(g);vec2 n=g/(gl+.16);vec2 o=s+n*vec2(.10,-.17)*-1.;o=s-vec2(-n.x*.11,-n.y*.19)*1.;vec3 k=tap(clamp(o,.01,.99),2.4);float rim=smoothstep(.25,.95,nrm);k*=.28+.95*rim;k+=uMilk*.05;vec3 N=normalize(vec3(-n,.55));k+=pow(max(0.,dot(N,normalize(vec3(-.55,-.3,.75)))),38.)*vec3(1.,.64,.32)*1.1+pow(max(0.,dot(N,normalize(vec3(.2,.7,.6)))),30.)*uMilk*.5;c=mix(c,k,in1);}
   if(uFrost>.01){vec2 q=vUv*a;float e=min(min(q.x,a.x-q.x),min(q.y,1.-q.y));float b=0.;vec2 r=q*9.;for(int i=0;i<4;i++){r+=vec2(vnoise(r*1.3+9.),vnoise(r*1.3+31.))*1.1;float v=abs(vnoise(r)-.5)*2.;b=max(b,(1.-smoothstep(0.,.18,v))*(1.-float(i)*.16));r*=1.9;}float reach=uFrost*(.24+.26*fbm(q*3.));float f=smoothstep(reach,reach*.15,e)*(1.-smoothstep(.1,.6,clr));float fe=f*(.35+.65*b);vec3 fc=tap(s+(vec2(vnoise(q*60.),vnoise(q*60.+7.))-.5)*.05,3.6)*.6+uMilk*(.2+.45*b);c=mix(c,fc,clamp(fe*.95,0.,1.));}
   float cosv=abs(normalize(vP).z),fr=.045+.95*pow(1.-cosv,5.);vec3 rf=textureLod(uRefl,s+vec2(hx,hy)*.02,1.4+fog*3.).rgb;c+=rf*(fr*1.9+.035)*uReflK*(1.-.35*fog);
   gl_FragColor=vec4(c,1.);}` });
  const geo = new THREE.PlaneGeometry(W, H); const mesh = new THREE.Mesh(geo, mat); mesh.position.set(0, cy, -.012);
  const last = new THREE.Vector2(-9, -9), cur = new THREE.Vector2(-9, -9), ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), drips = []; let wipeT = 0;
  return {
    mesh, u, hits: D, setName(c) { const t = new THREE.CanvasTexture(c); t.flipY = true; u.uName.value?.dispose(); u.uName.value = t; const g = c.getContext('2d'), im = g.getImageData(0, 0, c.width, c.height).data; drips.length = 0; for (let x = 4; x < c.width; x += 3) { let low = -1; for (let y = c.height - 1; y > 0; y -= 2) if (im[(y * c.width + x) * 4] > 150) { low = y; break; } if (low > 0) drips.push([x / c.width * W, (1 - low / c.height) * H]); } },
    drip() { if (drips.length) { const d = drips[R() * drips.length | 0]; spawn(d[0], d[1], .0055 + R() * .003, true); } },
    step(gl, dt, o, camera) {
      // o: rain 0..1, speed m/s, regrow seconds
      if (pointer.moved) { ndc.set(pointer.x, pointer.y); ray.setFromCamera(ndc, camera); const d = ray.ray, t = -d.origin.z / d.direction.z, x = (d.origin.x + d.direction.x * t) / W + .5, y = (d.origin.y + d.direction.y * t - cy) / H + .5, inP = x > -.02 && x < 1.02 && y > -.02 && y < 1.02 && d.origin.z > .1; cur.set(x, y); const mv = cur.distanceTo(last); if (inP && mv > .0008) { decayM.uniforms.p0.value.copy(last.x < -5 || mv > .5 ? cur : last); decayM.uniforms.p1.value.copy(cur); decayM.uniforms.on.value = 1; wipeT += mv; for (const q of D) if (Math.hypot(q.x - x * W, q.y - y * H) < .05 + q.r) q.r = 0; if (wipeT > .22) { wipeT = 0; spawn(clamp(x * W + (R() - .5) * .05, 0, W), y * H - .05, .005 + R() * .004, true); } } else decayM.uniforms.on.value = 0; last.copy(cur); if (!inP) last.set(-9, -9); }
      if (R() < dt * 34 * o.rain) spawn(R() * W, R() * H, .0016 + Math.pow(R(), 4) * .008); if (!o.calm && R() < dt * 2.6 * o.rain) spawn(R() * W, H * (.75 + R() * .28), .007 + R() * .004, true);
      const A = inst.array, E = in2.array; let n = 0, wind = clamp(o.speed / 26, 0, 1.6) * (o.calm ? .12 : 1);
      for (let k = D.length - 1; k >= 0; k--) { const d = D[k]; if (d.r < .0012 || d.y < -.03 || d.x < -.03) { D.splice(k, 1); continue; }
        if (!d.run) { d.r += dt * .00022 * o.rain * (1 + d.w); if (d.r > .0088 + d.w * .004) { if (o.calm) d.r = .0088; else d.run = true; } }
        else { d.hold -= dt; if (d.hold < 0 && R() < dt * .9) d.hold = .15 + R() * .5; const go = d.hold > 0 ? .06 : 1, tv = (d.r * 34) * go; d.vy += (-tv * (.45 + .5 * Math.sin(d.t * 2.1 + d.w * 20) ** 2) - d.vy) * Math.min(1, dt * 7); d.vx += (-tv * wind * 1.25 + Math.sin(d.t * 5 + d.w * 30) * .018 - d.vx) * Math.min(1, dt * 5); d.t += dt; d.x += d.vx * dt; d.y += d.vy * dt; const m = Math.hypot(d.vx, d.vy) * dt; d.trail += m; d.r -= m * .0042; if (d.trail > .012 + d.w * .02) { d.trail = 0; spawn(d.x + (R() - .5) * d.r, d.y + d.r * 1.3, d.r * (.16 + R() * .22)); } if (d.r < .0042) d.run = false;
          for (let j = D.length - 1; j >= 0; j--) { const q = D[j]; if (q === d || q.r === 0) continue; const dx = q.x - d.x, dy = q.y - d.y; if (dy < d.r * .6 && dx * dx + dy * dy < (q.r + d.r) ** 2 * .8) { d.r = Math.min(.0135, Math.cbrt(d.r ** 3 + q.r ** 3)); q.r = 0; d.hold = 0; } } } }
      for (const d of D) { if (n >= N) break; const v = Math.hypot(d.vx, d.vy); A[n * 4] = d.x; A[n * 4 + 1] = d.y; A[n * 4 + 2] = d.r; A[n * 4 + 3] = d.run ? 1.15 + Math.min(1.5, v * 5) : 1.02 + d.w * .2; E[n * 2] = d.run && v > .004 ? Math.atan2(-d.vx, -d.vy) * 1 : 0; E[n * 2 + 1] = d.w; n++; }
      ig.instanceCount = n; inst.needsUpdate = in2.needsUpdate = true;
      const ac = gl.autoClear; gl.autoClear = false; gl.setRenderTarget(dropRT); gl.setClearColor(0, 0); gl.clear(); gl.render(sD, fsCam);
      decayM.uniforms.t.value = fa.texture; decayM.uniforms.k.value = Math.exp(-dt / o.regrow); gl.setRenderTarget(fb); gl.clear(); gl.render(sF, fsCam); gl.render(sW, fsCam); [fa, fb] = [fb, fa]; u.uClr.value = fa.texture; gl.autoClear = ac; gl.setRenderTarget(null);
    },
  };
}
