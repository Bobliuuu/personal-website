// Macro lens: circle-of-confusion depth of field, a little glare, and the dark tube of an eyepiece between rooms.
import * as THREE from 'three'; import { fullscreenVert, dither } from '/shared/glsl.js';
const DEPTH = `uniform float near,far,uF,uA,uR;uniform sampler2D tD;float lin(vec2 u){float z=texture2D(tD,u).x*2.-1.;return 2.*near*far/(far+near-z*(far-near));}float coc(float d){return clamp((d-uF)/d*uA,-1.,1.)*uR;}`;
export class Loupe {
  constructor(gl) { this.gl = gl; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q);
    const mk = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: fullscreenVert, fragmentShader: f, depthTest: false, depthWrite: false });
    const D = { near: { value: 1 }, far: { value: 300 }, uF: { value: 20 }, uA: { value: 1 }, uR: { value: 12 }, tD: { value: null } }; this.D = D;
    this.blur = mk({ ...D, t: { value: null }, px: { value: new THREE.Vector2() } }, `varying vec2 vUv;uniform sampler2D t;uniform vec2 px;${DEPTH}
      void main(){float d0=lin(vUv),c0=abs(coc(d0));vec3 acc=min(texture2D(t,vUv).rgb,vec3(14.));float tot=1.,nearC=0.;float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283;
      for(int i=0;i<44;i++){float r=sqrt((float(i)+.6)/44.)*uR;a+=2.39996;vec2 u=vUv+vec2(cos(a),sin(a))*r*px;float d=lin(u),cs=coc(d),c=abs(cs);if(d>d0)c=min(c,c0*1.6);float m=smoothstep(r-1.,r+1.,c);vec3 s=min(texture2D(t,u).rgb,vec3(14.));acc+=mix(acc/tot,s,m);tot+=1.;if(cs<0.)nearC+=m;}
      gl_FragColor=vec4(acc/tot,max(smoothstep(.6,2.2,c0),min(1.,nearC/14.)));}`);
    this.out = mk({ ...D, t: { value: null }, b: { value: null }, uE: { value: 1 }, uT: { value: 0 }, asp: { value: 1 }, hole: { value: 9 }, red: { value: 0 }, vg: { value: .35 }, side: { value: 0 }, pt: { value: 0 }, warm: { value: new THREE.Vector3(1, 1, 1) } }, `varying vec2 vUv;uniform sampler2D t,b;uniform float uE,uT,asp,hole,red,vg,side,pt;uniform vec3 warm;${DEPTH}${dither}
      vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      vec3 img(vec2 u){vec2 e=1./vec2(textureSize(b,0));vec4 s=textureLod(b,u,0.)*.28;for(int i=0;i<4;i++){vec2 o=i==0?vec2(1.3,.5):i==1?vec2(-.5,1.3):i==2?vec2(-1.3,-.5):vec2(.5,-1.3);s+=textureLod(b,u+o*e,0.)*.18;}vec3 c=mix(texture2D(t,u).rgb,s.rgb,s.a);vec3 g=textureLod(b,u,3.).rgb*.5+textureLod(b,u,4.6).rgb*.35+textureLod(b,u,6.).rgb*.15;return c*.93+max(g-.55,0.)*.16+g*.035;}
      void main(){vec2 q=(vUv-.5)*vec2(asp,1.);float r=length(q),an=atan(q.y,q.x);vec2 u=vUv;float w=0.;if(hole<2.){w=smoothstep(hole-.004,hole+.004,r);u=.5+(vUv-.5)*(1.+.05*smoothstep(hole*.75,hole,r));}
      vec3 c=img(u);c=c*uE*warm;c*=1.-vg*smoothstep(.35,1.15,r);float sd=pt>.5?smoothstep(.66,.38,vUv.y):smoothstep(.40,.70,vUv.x+(vUv.y-.5)*-.06);c*=mix(vec3(1.),vec3(.10,.115,.12),sd*side);
      if(w>0.){float e=r-hole;vec3 tube=vec3(.052,.030,.058)+vec3(.30,.16,.28)*exp(-pow((e-.012)/.010,2.))+vec3(.10,.2,.22)*exp(-pow((e-.035)/.02,2.));c=mix(c,tube,w);}
      c=aces(c);c=pow(c,vec3(1./2.2));gl_FragColor=vec4(dither(c,gl_FragCoord.xy),1.);}`);
  }
  size(w, h) { this.full?.dispose(); this.half?.dispose(); const o = { type: THREE.HalfFloatType }; this.full = new THREE.WebGLRenderTarget(w, h, { ...o, samples: 4 }); this.full.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); const a = w >> 1, c = h >> 1; this.half = new THREE.WebGLRenderTarget(a, c, { ...o, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.blur.uniforms.px.value.set(1 / a, 1 / c); this.maxR = c / 450 * 15; this.out.uniforms.asp.value = w / h; }
  render(scene, cam, { focus, ap }) { const g = this.gl, D = this.D; D.near.value = cam.near; D.far.value = cam.far; D.uF.value = focus; D.uA.value = ap; D.uR.value = this.maxR; D.tD.value = this.full.depthTexture; g.setRenderTarget(this.full); g.render(scene, cam); this.blur.uniforms.t.value = this.full.texture; this.q.material = this.blur; g.setRenderTarget(this.half); g.render(this.sc, this.cam); this.out.uniforms.t.value = this.full.texture; this.out.uniforms.b.value = this.half.texture; this.q.material = this.out; g.setRenderTarget(null); g.render(this.sc, this.cam); }
}
