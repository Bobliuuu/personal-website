// HDR pipeline: MSAA scene -> half-res AO -> bloom pyramid -> miniature depth of field -> grade.
import * as THREE from 'three';
import { noise, dither } from '/shared/glsl.js';
const vs = `out vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export class Post {
  constructor(renderer, { grade = '', uniforms = {}, samples = 4, ao = true } = {}) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.ao = ao;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
    this.main = rt({ samples, depthBuffer: true }); this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.aoA = rt({ type: THREE.UnsignedByteType }); this.aoB = rt({ type: THREE.UnsignedByteType }); this.half = rt(); this.dof = rt(); this.bl = Array.from({ length: 6 }, () => rt()); this.up = Array.from({ length: 5 }, () => rt());
    const mk = (fs, u) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: `precision highp float;in vec2 v;out vec4 o;\n` + fs, uniforms: u, depthTest: false, depthWrite: false });
    const U = x => ({ value: x }), dep = `uniform sampler2D D;uniform vec2 nf;float lin(vec2 u){float z=texture(D,u).x;return nf.x*nf.y/(nf.y-z*(nf.y-nf.x));}`;
    this.nf = U(new THREE.Vector2()); this.tan = U(new THREE.Vector2()); this.px = U(new THREE.Vector2()); this.focus = U(new THREE.Vector3(10, 1, 0)); this.aoR = U(.5);
    this.mAO = mk(dep + noise + `uniform vec2 tn,px;uniform float R;vec3 pos(vec2 u){float z=lin(u);return vec3((u*2.-1.)*tn*z,-z);}
      void main(){vec3 p=pos(v);vec3 l=p-pos(v-vec2(px.x,0)),r=pos(v+vec2(px.x,0))-p,d=p-pos(v-vec2(0,px.y)),u=pos(v+vec2(0,px.y))-p;vec3 dx=abs(l.z)<abs(r.z)?l:r,dy=abs(d.z)<abs(u.z)?d:u;vec3 n=normalize(cross(dx,dy));
      float a=hash12(gl_FragCoord.xy)*6.283,s=0.;float rad=R/(-p.z*tn.y)*.5;rad=min(rad,.14);for(int i=0;i<14;i++){float f=(float(i)+.5)/14.,t=a+float(i)*2.39996;vec2 q=v+vec2(cos(t)*tn.y/tn.x,sin(t))*rad*f;vec3 w=pos(q)-p;float L=dot(w,w);s+=max(0.,dot(w,n)-.004*-p.z)/(L+.0006*R)*smoothstep(R*R,0.,L)*R*.55;}
      o=vec4(clamp(1.-s/14.*2.6,0.,1.));}`, { D: U(null), nf: this.nf, tn: this.tan, px: this.px, R: this.aoR });
    this.mBl = mk(dep + `uniform sampler2D T;uniform vec2 d;void main(){float z=lin(v),s=0.,w=0.;for(int i=-3;i<=3;i++){vec2 u=v+d*float(i);float k=exp(-abs(lin(u)-z)/z*60.);s+=texture(T,u).x*k;w+=k;}o=vec4(s/w);}`, { D: U(null), nf: this.nf, T: U(null), d: U(new THREE.Vector2()) });
    this.mDown = mk(`uniform sampler2D T;uniform vec2 px;uniform float first;vec3 g(vec2 u){vec3 c=texture(T,u).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0);return first>.5?min(c,vec3(60.))/(1.+max(c.r,max(c.g,c.b))*.04):c;}void main(){vec3 c=g(v)*.25;c+=(g(v+px*vec2(1,1))+g(v+px*vec2(-1,1))+g(v+px*vec2(1,-1))+g(v+px*vec2(-1,-1)))*.1875;o=vec4(c,1);}`, { T: U(null), px: U(new THREE.Vector2()), first: U(0) });
    this.mUp = mk(`uniform sampler2D T,S;uniform vec2 px;uniform float k;void main(){vec3 c=texture(T,v).rgb*.25;for(int i=0;i<4;i++){vec2 e=vec2(i%2==0?-1.:1.,i<2?-1.:1.);c+=texture(T,v+px*e).rgb*.125+texture(T,v+px*(i<2?vec2(e.x,0):vec2(0,e.x))*1.2).rgb*.0625;}o=vec4(mix(texture(S,v).rgb,c,k),1);}`, { T: U(null), S: U(null), px: U(new THREE.Vector2()), k: U(.6) });
    this.mDof = mk(dep + `uniform sampler2D T;uniform vec3 fo;uniform vec2 asp;float coc(float z){return clamp(abs(z-fo.x)-fo.z,0.,1e4)/z*fo.y;}void main(){float z0=lin(v),c0=min(coc(z0),1.);vec3 s=texture(T,v).rgb;float w=1.;for(int i=1;i<34;i++){float r=sqrt(float(i)/34.),t=float(i)*2.39996;vec2 u=v+vec2(cos(t),sin(t))*r*asp*.014;float z=lin(u),c=min(coc(z),1.);float k=z<z0?c:min(c,c0);k=smoothstep(r-.12,r+.12,k);s+=min(texture(T,u).rgb,vec3(12.))*k;w+=k;}o=vec4(s/w,c0);}`, { D: U(null), nf: this.nf, T: U(null), fo: this.focus, asp: U(new THREE.Vector2(1, 1)) });
    this.fin = mk(noise + dither + dep + `uniform sampler2D T,A,B,F;uniform vec3 fo;uniform vec4 hz[2];uniform float time,bloom,expo,aoK,vig;uniform vec2 res;
      vec3 tone(vec3 x){x=max(x,0.);float l=dot(x,vec3(.25,.6,.15));x=mix(vec3(l),x,1.06);vec3 y=(x*(2.35*x+.04))/(x*(2.2*x+.62)+.14);float p=max(y.r,max(y.g,y.b));return clamp(mix(y,vec3(p),smoothstep(.86,1.08,p)*.35),0.,1.);}
      ${grade}
      void main(){vec2 u=v;for(int i=0;i<2;i++){vec2 q=(v-hz[i].xy)/vec2(hz[i].z,hz[i].z*1.5);float m=exp(-dot(q,q))*hz[i].w;vec2 n=v*vec2(res.x/res.y,1.)*34.;u+=m*(vec2(vnoise(vec3(n*vec2(1.,.5)-vec2(0,time*3.2),time*.7)),vnoise(vec3(n*vec2(1.,.5)+vec2(9.,-time*2.8),time*.6)))-.5)*.011;}vec4 f=texture(F,u);float z=lin(u);vec3 c=texture(T,u).rgb;float ao=mix(1.,texture(A,u).x,aoK);c*=mix(vec3(ao),vec3(1.),smoothstep(.9,4.,dot(c,vec3(.33))));
      float k=clamp(abs(z-fo.x)-fo.z,0.,1e4)/z*fo.y;k=max(min(k,1.),f.a*.0);c=mix(c,f.rgb*mix(1.,ao,.7),smoothstep(.07,.28,k));c+=texture(B,u).rgb*bloom;c*=expo;
      vec2 q=u-.5;c*=1.-vig*dot(q,q)*1.5;${grade ? 'c=grade(c,u,z);' : ''}c=tone(c);c=pow(c,vec3(1./2.2));c+=(hash12(gl_FragCoord.xy+fract(time)*61.)-.5)*.022*(1.-.5*c);o=vec4(dither(c,gl_FragCoord.xy),1);}`,
      { D: U(null), nf: this.nf, T: U(null), A: U(null), B: U(null), F: U(null), fo: this.focus, time: U(0), bloom: U(.08), expo: U(1), aoK: U(ao ? 1 : 0), vig: U(.6), res: U(new THREE.Vector2()), ...uniforms });
  }
  size(w, h) { this.w = w; this.h = h; this.main.setSize(w, h); const H = (t, k) => t.setSize(Math.max(2, w >> k), Math.max(2, h >> k)); H(this.aoA, 1); H(this.aoB, 1); H(this.half, 1); H(this.dof, 1); this.bl.forEach((t, i) => H(t, i + 1)); this.up.forEach((t, i) => H(t, i + 1)); }
  pass(m, t) { this.quad.material = m; this.r.setRenderTarget(t); this.r.render(this.sc, this.cam); }
  render(scene, camera, time) {
    const { r, w, h } = this, u = this.fin.uniforms; r.setRenderTarget(this.main); r.render(scene, camera); const D = this.main.depthTexture, T = this.main.texture;
    this.nf.value.set(camera.near, camera.far); const ty = Math.tan(camera.fov * Math.PI / 360) / (camera.zoom || 1); this.tan.value.set(ty * camera.aspect, ty); this.px.value.set(2 / w, 2 / h);
    if (this.ao) { this.mAO.uniforms.D.value = D; this.pass(this.mAO, this.aoA); const b = this.mBl.uniforms; b.D.value = D; b.T.value = this.aoA.texture; b.d.value.set(2 / w, 0); this.pass(this.mBl, this.aoB); b.T.value = this.aoB.texture; b.d.value.set(0, 2 / h); this.pass(this.mBl, this.aoA); }
    const d = this.mDown.uniforms; let src = T, sw = w, sh = h; this.bl.forEach((t, i) => { d.T.value = src; d.px.value.set(1 / sw, 1 / sh); d.first.value = i === 0 ? 1 : 0; this.pass(this.mDown, t); src = t.texture; sw = t.width; sh = t.height; });
    const q = this.mUp.uniforms; let low = this.bl[5]; for (let i = 4; i >= 0; i--) { q.T.value = low.texture; q.S.value = this.bl[i].texture; q.px.value.set(1 / low.width, 1 / low.height); this.pass(this.mUp, this.up[i]); low = this.up[i]; }
    const f = this.mDof.uniforms; f.D.value = D; f.T.value = this.bl[0].texture; f.asp.value.set(h / w, 1); this.pass(this.mDof, this.dof);
    u.D.value = D; u.T.value = T; u.A.value = this.aoA.texture; u.B.value = this.up[0].texture; u.F.value = this.dof.texture; u.time.value = time; u.res.value.set(w, h); this.pass(this.fin, null);
  }
}
