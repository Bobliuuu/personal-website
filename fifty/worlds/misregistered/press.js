// The duplicator. Takes ink-density plates, knocks them out of register, screens them, and runs the next sheet through three drums.
import * as THREE from 'three'; import { noise, fullscreenVert } from '/shared/glsl.js';
export class Press {
  constructor(gl) { this.gl = gl; this.u = { A: { value: null }, B: { value: null }, res: { value: new THREE.Vector2() }, dpr: { value: 1 }, off: { value: [0, 1, 2].map(() => new THREE.Vector2()) }, rot: { value: new THREE.Vector3() }, tr: { value: 0 }, T: { value: 0 }, held: { value: -1 }, seed: { value: 0 } };
    this.m = new THREE.ShaderMaterial({ uniforms: this.u, depthTest: false, depthWrite: false, vertexShader: fullscreenVert, fragmentShader: `${noise}varying vec2 vUv;uniform sampler2D A,B;uniform vec2 res,off[3];uniform vec3 rot;uniform float dpr,tr,T,held,seed;
      vec2 R(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
      float am(vec2 p,float a,float f){p=R(p,a)*6.2832/f;return .5+.25*(cos(p.x)+cos(p.y));}
      float screen(int i,float d,vec2 p){ if(d<.012)return 0.;if(d>.985)return 1.; float th; if(i==0)th=am(p,1.31,5.6);else if(i==1)th=am(p,.785,5.);else th=am(p,.12,6.2);
        float g=hash12(floor(p*1.)+float(i)*71.); th=mix(th,g,i==2?.5:.2); float w=.16; return smoothstep(th-w,th+w,d*1.04-.02+(d-.5)*.12); }
      float den(sampler2D t,int i,vec2 px){vec2 q=px-res*.5;q=R(q,rot[i])-off[i]*dpr;vec2 uv=(q+res*.5)/res;if(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)return 0.;vec3 c=texture2D(t,uv).rgb;return c[i];}
      void main(){vec2 px=vUv*res,p=px/dpr;float H=res.y/dpr;
        float n1=fbm(p*.011),fine=hash12(floor(p*1.6)),fib=vnoise(R(p,.6)*vec2(.05,.9))*.5+vnoise(R(p,-.9)*vec2(.06,1.1))*.5;
        vec3 paper=vec3(.958,.952,.932)*(1.-.035*fib-.02*fine-.02*n1);paper-=vec3(.0,.03,.05)*step(.9965,hash12(floor(p*.7)))*.8;
        vec3 C0=vec3(1.,.265,.545),C1=vec3(.07,.42,.80),C2=vec3(1.,.862,.10);vec3 col=paper;
        float lift=0.;float fr=tr*1.66-.03+(vnoise(vec2(p.x*.02,seed))-.5)*.006;bool neu=tr>0.&&vUv.y<fr; float edge=(vUv.y-fr)*H;
        for(int i=0;i<3;i++){int j=i==0?2:i==1?0:1;float d,fade=1.;if(tr>0.&&neu){float f=fr-(i==0?.16:i==1?.35:.54);float e=(f-vUv.y)*H;d=den(B,j,px);fade=step(0.,e);float bar=step(0.,e)*step(e,7.);d=max(d,bar*.9);}else d=den(A,j,tr>0.?px-vec2(0.,tr*res.y*.14):px);
          float s=screen(j,clamp(d,0.,1.),p+float(j)*13.7)*fade;
          float mott=fbm(p*vec2(.02,.012)+float(j)*9.),spk=vnoise(p*.85+float(j)*31.+seed*7.);float cover=s*(1.-.16*mott*mott*2.-.05*fine)*(1.-.75*smoothstep(.86,.93,spk));
          cover*=.97-.05*smoothstep(.6,1.,sin(p.y*.021+float(j)*2.)*sin(p.x*.7+vnoise(vec2(p.x*.05,j))*9.)); vec3 k=j==0?C0:j==1?C1:C2; if(held==float(j))cover=min(1.,cover*1.1); col*=mix(vec3(1.),k,cover);}
        if(tr>0.&&!neu)col*=1.-.34*exp(-edge/26.)-.1*exp(-edge/120.);if(tr>0.&&neu)col*=1.+.05*exp(edge/5.);
        gl_FragColor=vec4(col,1.);}` });
    this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.m); this.q.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.q); this.cam = new THREE.Camera(); }
  size(w, h, d) { this.rt?.forEach(r => r.dispose()); this.rt = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { samples: 4 })); this.u.res.value.set(w, h); this.u.dpr.value = d; }
  draw(i, page) { const gl = this.gl, rt = this.rt[i], w = rt.width, h = rt.height; rt.scissorTest = false; rt.viewport.set(0, 0, w, h); gl.setRenderTarget(rt); gl.setClearColor(new THREE.Color().setRGB(...page.clear, THREE.LinearSRGBColorSpace), 1); gl.clear(); if (page.render) page.render(gl, rt); else { page.cam.aspect = w / h; page.cam.updateProjectionMatrix(); gl.render(page.scene, page.cam); } }
  print(tr) { this.u.A.value = this.rt[0].texture; this.u.B.value = this.rt[1].texture; this.u.tr.value = tr; this.gl.setRenderTarget(null); this.gl.render(this.sc, this.cam); }
}
