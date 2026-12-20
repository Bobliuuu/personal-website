// The weather. Tiling 3D noise baked on the GPU, a raymarched cloud sea with self shadowing, reprojected over time.
import * as THREE from 'three';
import { hash, noise } from '/shared/glsl.js';
import { blit, pass } from './stage.js';
const V = v => ({ value: v }), GL3 = { glslVersion: THREE.GLSL3 }, VS3 = 'out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const full = (fs, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: VS3, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...GL3, ...o });

function bakeNoise(r) {
  const N = 72, t = new THREE.WebGL3DRenderTarget(N, N, N, { depthBuffer: false }); Object.assign(t.texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const u = { z: V(0) }, m = full(`in vec2 vUv;out vec4 o;uniform float z;${hash}
    float w(vec3 p,float n){p*=n;vec3 i=floor(p);float d=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)for(int c=-1;c<=1;c++){vec3 g=i+vec3(a,b,c);vec3 q=g+hash33(mod(g,n)+3.1)-p;d=min(d,dot(q,q));}return 1.-sqrt(d);}
    float v(vec3 p,float n){p*=n;vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
      #define H(a) hash13(mod(i+a,n)+1.7)
      return mix(mix(mix(H(vec3(0,0,0)),H(vec3(1,0,0)),f.x),mix(H(vec3(0,1,0)),H(vec3(1,1,0)),f.x),f.y),mix(mix(H(vec3(0,0,1)),H(vec3(1,0,1)),f.x),mix(H(vec3(0,1,1)),H(vec3(1,1,1)),f.x),f.y),f.z);}
    void main(){vec3 p=vec3(vUv,z);float f=v(p,4.)*.5+v(p,8.)*.3+v(p,16.)*.2;float a=w(p,4.)*.6+w(p,8.)*.28+w(p,16.)*.12;float b=w(p,8.)*.6+w(p,16.)*.28+w(p,30.)*.12;o=vec4(clamp(a*.75+f*.45-.1,0.,1.),b,f,v(p,30.));}`, u);
  for (let i = 0; i < N; i++) { u.z.value = (i + .5) / N; blitTo(r, m, t, i); } return t.texture;
}
const blitTo = (r, m, t, layer) => { const s = r.setRenderTarget.bind(r); r.setRenderTarget = (x, ...a) => s(x, ...(x === t ? [layer] : a)); blit(r, m, t); r.setRenderTarget = s; };
function bakeMap(r) { const t = new THREE.WebGLRenderTarget(512, 512, { depthBuffer: false, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); t.texture.wrapS = t.texture.wrapT = THREE.RepeatWrapping;
  blit(r, full(`in vec2 vUv;out vec4 o;${hash}float n(vec2 p,float m){p*=m;vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash12(mod(i,m)),hash12(mod(i+vec2(1,0),m)),f.x),mix(hash12(mod(i+vec2(0,1),m)),hash12(mod(i+vec2(1,1),m)),f.x),f.y);}float w(vec2 p,float m){p*=m;vec2 i=floor(p);float d=9.;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){vec2 g=i+vec2(a,b);vec2 q=g+hash22(mod(g,m))-p;d=min(d,dot(q,q));}return 1.-sqrt(d);}void main(){float a=n(vUv,6.)*.5+n(vUv,12.)*.3+n(vUv,24.)*.2,b=w(vUv,10.)*.65+w(vUv,20.)*.35;o=vec4(a,b,n(vUv,40.),1.);}`, {}), t); return t.texture; }

export const SKY = /* glsl */`
uniform vec3 sunD,sunC,zen,mid,hor,moonD;uniform float night,under;
vec3 skyc(vec3 d){float y=d.y,s=max(dot(d,sunD),0.);vec3 c=mix(hor,mid,smoothstep(-.02,.2,y));c=mix(c,zen,smoothstep(.1,.75,y));float az=s*s;c=mix(c,c*vec3(.72,.75,.95),(1.-smoothstep(-1.,.6,dot(normalize(d.xz),normalize(sunD.xz))))*(1.-night)*.7);c+=sunC*(.035*pow(s,5.)+.10*pow(s,38.)+.35*pow(s,600.))*(1.-under);return mix(c,vec3(.20,.25,.31)*(.55+.5*smoothstep(-.2,.5,y)),under);}
`;
export class Air {
  constructor(r, o = {}) {
    this.r = r; this.n3 = bakeNoise(r); this.map = bakeMap(r); this.scale = o.scale ?? .5; this.f = 0; this.pv = new THREE.Matrix4();
    const S = this.S = { sunD: V(new THREE.Vector3()), sunC: V(new THREE.Color()), zen: V(new THREE.Color()), mid: V(new THREE.Color()), hor: V(new THREE.Color()), moonD: V(new THREE.Vector3(.35, .34, -.87).normalize()), night: V(0), under: V(0) };
    const C = this.u = { ...S, n3: V(this.n3), mp: V(this.map), word: V(null), wordB: V(new THREE.Vector3(21.5, 6.08, 5)), sealS: V(.5), tD: V(null), ip: V(new THREE.Matrix4()), cp: V(new THREE.Vector3()), tt: V(0), fr: V(0), amb: V(new THREE.Color()), ambL: V(new THREE.Color()), trail: V(Array.from({ length: 10 }, () => new THREE.Vector4(0, -99, 0, 0))), flash: V(new THREE.Vector4(0, 0, 0, 0)), city: V(0), wordA: V(1), tower: V(0), near: V(.1), seal: V(new THREE.Vector4(0, -50, 0, 0)), steps: V(o.steps ?? 76) };
    this.mC = full(`precision highp sampler3D;in vec2 vUv;layout(location=0) out vec4 o;layout(location=1) out vec4 od;uniform sampler3D n3;uniform sampler2D mp,word,tD;uniform mat4 ip;uniform vec3 cp;uniform vec3 wordB;uniform float sealS,tt,fr,city,wordA,tower,steps;uniform vec3 amb,ambL;uniform vec4 trail[10],flash,seal;${SKY}
      float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
      float el(vec3 p,vec3 r){float k=length(p/r);return k*(k-1.)/length(p/(r*r));}
      float topo(vec2 x,float l){vec4 m=textureLod(mp,x*.0105+vec2(tt*.00022,0.),l);vec4 k=textureLod(mp,x*.0031+.37,l);float h=-1.4+m.x*2.1+m.y*1.3;float tw=smoothstep(.50,.72,k.x)*smoothstep(.2,.65,m.y);float c=smoothstep(2.5,9.,abs(x.x+3.*sin(x.y*.045)));return h+tw*c*(3.2+tower*3.5)-.7*(1.-c);}
      float kq;bool nw;float cap(vec3 p,vec3 a,vec3 b,float r,float q){vec3 d=b-a,e=p-a;float h=clamp(dot(e,d)/dot(d,d),0.,1.);return length(e-d*h)-mix(r,q,h);}
      float dens(vec3 p,bool fine,out float gap){kq=0.;nw=false;
        float t=topo(p.xz,fine?0.:1.);gap=p.y-t;float d=-9.;vec3 q=p*.105;q.x+=tt*.004;
        if(p.y>-5.){for(int i=0;i<9;i++){vec4 a=trail[i],b=trail[i+1];if(a.w<=0.)break;vec3 ab=b.xyz-a.xyz,ap=p-a.xyz;float h=clamp(dot(ap,ab)/max(dot(ab,ab),1e-4),0.,1.);vec3 e=ap-ab*h;float l=length(e*vec3(1.,.8,1.));t-=1.25*exp(-l*l*1.1)*mix(a.w,b.w,h);}
          d=min((t-p.y)*.55,1.)-smoothstep(-3.2,-4.6,p.y)*1.6;}
        float w=-9.;if(wordA>0.)gap=min(gap,max(0.,abs(p.z+17.)-1.45));if(wordA>0.&&abs(p.z+17.)<1.6&&abs(p.x)<wordB.x*.5&&abs(p.y-wordB.z)<wordB.y*.5){nw=true;vec2 u=vec2(p.x/wordB.x+.5,(p.y-wordB.z)/wordB.y+.5);float m=textureLod(word,u,0.).r;float z=(p.z+17.)/.8;w=(m*3.1-1.2-z*z*.7)*wordA;kq=smoothstep(.5,1.,m)*.75+clamp((wordB.z+.9-p.y)*.24,0.,.6);gap=min(gap,max(.0,abs(p.z+17.)-.8));}
        if(seal.w>0.){vec3 s=p-seal.xyz;gap=min(gap,max(0.,length(s)-9.));if(dot(s,s)<90.){nw=true;s*=sealS;float a=sin(s.x*.9-tt*.8)*.1*smoothstep(-2.,2.,s.x);s.y-=a;s.x+=.15;
          float e=cap(s,vec3(-1.62,.80,0.),vec3(-1.25,.28,0.),.52,.66);e=sm(e,cap(s,vec3(-1.25,.28,0.),vec3(-.25,-.24,0.),.66,.84),.4);e=sm(e,cap(s,vec3(-.25,-.24,0.),vec3(1.15,-.16,0.),.84,.54),.4);e=sm(e,cap(s,vec3(1.15,-.16,0.),vec3(2.15,.42,0.),.52,.26),.35);
          e=sm(e,el(s-vec3(-2.08,.64,0.),vec3(.30,.27,.32)),.2);
          vec3 f=s;f.z=abs(f.z);vec3 g=f-vec3(-.62,-1.12,.45);g.xy=mat2(.78,-.62,.62,.78)*g.xy;e=sm(e,el(g,vec3(.72,.22,.36)),.16);g=f-vec3(2.34,.74,.12);g.xy=mat2(.55,-.83,.83,.55)*g.xy;e=sm(e,el(g,vec3(.22,.50,.2)),.2);g=f-vec3(2.58,.40,.12);g.xy=mat2(.95,.3,-.3,.95)*g.xy;e=sm(e,el(g,vec3(.48,.19,.2)),.2);
          kq=clamp(.40-s.y*.42,0.,.95)+2.6*smoothstep(.17,.10,length(s.xy-vec2(-1.86,.98)))+1.8*smoothstep(.13,.07,length((s.xy-vec2(-2.36,.72))*vec2(1.,1.25)));w=max(w,(-e*1.7+.12)*seal.w);gap=min(gap,max(.0,e*1.6));}}
        d=max(d,w);if(d<-.9)return 0.;
        vec4 n=textureLod(n3,q,0.);float b=d+(n.x-.5)*(nw&&w>=d?.26:1.75);if(b<=0.)return 0.;
        if(fine){vec4 e=textureLod(n3,p*.47+vec3(0.,-tt*.012,0.),0.);b-=(1.-e.y)*(nw&&w>=d?.2:.34)*(1.-smoothstep(.0,1.1,b));vec4 g=textureLod(n3,p*1.55+vec3(0.,-tt*.03,0.),0.);b-=(1.-g.y)*.10*(1.-smoothstep(0.,.5,b));}
        return clamp(b*(w>d-.01?2.6:1.7),0.,1.);}
      float hg(float c,float g){float k=1.+g*g-2.*g*c;return (1.-g*g)/(k*sqrt(k))*.0796;}
      float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
      void main(){vec4 h=ip*vec4(vUv*2.-1.,1.,1.);vec3 rd=normalize(h.xyz/h.w-cp);float z=texture(tD,vUv).r;vec4 w=ip*vec4(vUv*2.-1.,z*2.-1.,1.);float tm=z>=1.?1e4:length(w.xyz/w.w-cp);
        float hi=tower>.0?9.5:wordA>0.?max(7.5,wordB.z+wordB.y*.5):7.5,lo=-5.;float a=(hi-cp.y)/rd.y,b=(lo-cp.y)/rd.y;float t0=min(a,b),t1=max(a,b);t0=max(t0,0.);t1=min(min(t1,tm),135.);if(cp.y>hi&&rd.y>0.||cp.y<lo&&rd.y<0.)t1=-1.;
        vec3 L=vec3(0.);float T=1.,md=0.,mw=0.;float mu=dot(rd,sunD),ph=mix(hg(mu,.72)*1.25+hg(mu,.35)*.5,hg(mu,-.25),.34)*9.;
        float j=fract(ign(gl_FragCoord.xy)+fr*.61803);float t=t0+j*max(.1,t0*.02);int N=int(steps);float gap;
        for(int i=0;i<N;i++){if(t>t1||T<.015)break;vec3 p=cp+rd*t;float ds=max(.13,t*.0165);float d=dens(p,t<42.,gap),kk=kq;if(nw)ds=min(ds,.2);
          if(d>.004){float od=0.,ls=.22,lt=.1+j*.1;float gg;for(int k=0;k<5;k++){lt+=ls;od+=dens(p+sunD*lt,k<1,gg)*ls;ls*=1.95;}
            float sh=exp(-od*1.55)*.85+exp(-od*.34)*.11;float pw=1.-exp(-d*5.5-.25);float hgt=smoothstep(-2.5,3.2,p.y);vec3 c=sunC*sh*ph*mix(.75,1.,pw)+mix(ambL,amb,hgt)*(.30+.62*smoothstep(-.9,.35,gap));
            c*=max(mix(vec3(1.),vec3(.50,.46,.60),kk),vec3(.05,.04,.07));if(city>0.){float cc=textureLod(mp,p.xz*.031,2.).y*textureLod(mp,p.xz*.006+.2,0.).x;c+=vec3(1.,.48,.16)*city*smoothstep(.34,.52,cc)*smoothstep(1.2,-2.6,p.y)*2.2;}
            if(flash.w>0.){vec3 f=p-flash.xyz;c+=vec3(.75,.85,1.25)*flash.w*exp(-dot(f,f)*.045)*(.35+sh);}
            float st=exp(-d*ds*2.15);float w=T*(1.-st);L+=c*w;md+=t*w;mw+=w;T*=st;t+=ds;}
          else t+=max(nw?min(ds,.2):ds,min(gap*.55,6.));}
        if(T<.02)T=0.;md=mw>0.?md/mw:tm;float fog=1.-exp(-pow(md*.0092,1.9));vec3 sk=skyc(normalize(vec3(rd.x,max(rd.y,.015)+.02,rd.z)));L=mix(L,sk*(1.-T),fog);
        o=vec4(L,T);od=vec4(min(md,900.),0.,0.,1.);}`, C);
    const R = this.ur = { tN: V(null), tZ: V(null), tH: V(null), ip: C.ip, cp: C.cp, pv: V(new THREE.Matrix4()), k: V(.9), px: V(new THREE.Vector2()) };
    this.mR = full(`in vec2 vUv;out vec4 o;uniform sampler2D tN,tZ,tH;uniform mat4 ip,pv;uniform vec3 cp;uniform float k;uniform vec2 px;void main(){vec4 c=texture(tN,vUv),a=c,b=c,m=c;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){if(x==0&&y==0)continue;vec4 q=texture(tN,vUv+vec2(x,y)*px);a=min(a,q);b=max(b,q);m+=q;}m/=9.;float z=texture(tZ,vUv).r;vec4 h=ip*vec4(vUv*2.-1.,1.,1.);vec3 w=cp+normalize(h.xyz/h.w-cp)*min(z,400.);vec4 q=pv*vec4(w,1.);vec2 u=q.xy/q.w*.5+.5;float kk=k;if(q.w<0.||any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))kk=0.;vec4 H=clamp(texture(tH,u),mix(a,m,.0)-.02,mix(b,m,.0)+.02);o=mix(mix(c,m,.35),H,kk);if(any(isnan(o)))o=vec4(0.,0.,0.,1.);}`, R);
  }
  size(W, H) { const w = Math.round(W * this.scale), h = Math.round(H * this.scale), hf = { type: THREE.HalfFloatType, depthBuffer: false }; for (const t of [this.a, this.h0, this.h1]) t?.dispose(); this.a = new THREE.WebGLRenderTarget(w, h, { ...hf, count: 2 }); this.a.textures[1].minFilter = this.a.textures[1].magFilter = THREE.NearestFilter; this.h0 = new THREE.WebGLRenderTarget(w, h, hf); this.h1 = new THREE.WebGLRenderTarget(w, h, hf); this.ur.px.value.set(1 / w, 1 / h); this.f = 0; }
  render(cam, depth, t) { const { u, ur, r } = this; u.tD.value = depth; u.ip.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); u.cp.value.copy(cam.position); u.tt.value = t; u.fr.value = this.f % 64; blit(r, this.mC, this.a); ur.tN.value = this.a.textures[0]; ur.tZ.value = this.a.textures[1]; ur.tH.value = this.h0.texture; ur.pv.value.copy(this.pv); ur.k.value = this.f ? .9 : 0; blit(r, this.mR, this.h1);[this.h0, this.h1] = [this.h1, this.h0]; this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.f++; return this.h0.texture; }
}
export { full, V as U };
