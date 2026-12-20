// Finishing shop: every surface gets a finish a watchmaker would recognise, done per pixel with real anisotropic reflection.
import * as THREE from 'three';
import { noise } from '/shared/glsl.js';
const FIN = {
  polish: '', // black polish: nothing to add
  grain: `float ang=atan(op.y,op.x);T=normalize(vec3(-op.y,op.x,0.));float rr=length(op.xy);N.xy+=normalize(op.xy+1e-5)*(vnoise(vec2(rr*95.,ang*1.2))-.5)*.10*lod;topK=1.;roughnessFactor+=.05*vnoise(vec2(rr*60.,3.));`,
  sun: `T=normalize(vec3(op.x,op.y,0.)+1e-5);float ang=atan(op.y,op.x);N.xy+=vec2(-op.y,op.x)/max(.4,length(op.xy))*(vnoise(vec2(ang*150.,length(op.xy)*.7))-.5)*.09*lod;topK=1.;`,
  stripe: `vec2 d=vec2(.82,.5724),q=vec2(dot(op.xy,d),dot(op.xy,vec2(-d.y,d.x)));float s=fract(q.x/1.25);float w=s-.5;vec2 c=vec2(w*1.25,0.);N.xy+=d*(w*w*w*3.4)*1.15;float fine=vnoise(vec2((q.x+.06*w*w*10.)*70.,q.y*1.4));N.xy+=d*(fine-.5)*.075*lod;T=normalize(vec3(-d.y,d.x,0.));topK=1.;diffuseColor.rgb*=.93+.07*smoothstep(0.,.05,min(s,1.-s));`,
  perlage: `float P=.92;vec2 g=op.xy/P;vec2 best=vec2(0.);float hi=-1.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 id=floor(g)+vec2(x,y);vec2 c=id+.5+vec2(mod(id.y,2.)*.5-.25,0.);c+=(hash22(id)-.5)*.05;vec2 e=g-c;if(length(e)<.74){float o=id.x+id.y*37.+hash12(id)*.01;if(o>hi||hi<-.5){hi=o;best=e;}}}float rr=length(best);N.xy+=normalize(best+1e-5)*(vnoise(vec2(rr*34.,hi))-.5)*.13*lod;T=normalize(vec3(-best.y,best.x,0.)+1e-5);topK=1.;diffuseColor.rgb*=.86+.14*smoothstep(.74,.66,rr);`,
  guil: `float rr=length(op.xy),ang=atan(op.y,op.x);float ph=ang*48.+sin(rr*2.1)*1.6;float w1=cos(ph)*.5;N.xy+=vec2(-op.y,op.x)/max(rr,.5)*w1*.16*smoothstep(2.,6.,rr)+normalize(op.xy+1e-5)*cos(rr*2.1)*w1*.1+normalize(op.xy+1e-5)*(sin(rr*30.)*.05)*lod;T=normalize(vec3(op.x,op.y,0.)+1e-5);topK=.6;`,
  guil2: `vec2 sc=op.xy-vec2(0.,-7.4);bool sub=length(sc)<3.5;vec2 g=sub?sc:op.xy;float rr=length(g),ang=atan(g.y,g.x);float ph=ang*(sub?24.:60.)+sin(rr*1.7)*2.2;if(rr<(sub?3.5:9.6)&&(sub||length(sc)>3.6)){float w1=cos(ph);N.xy+=vec2(-g.y,g.x)/max(rr,.5)*w1*.11+normalize(g+1e-5)*w1*cos(rr*1.7)*.08;}else{N.xy+=normalize(g+1e-5)*(vnoise(vec2(rr*60.,ang))-.5)*.06*lod;}T=normalize(vec3(g,0.)+1e-5);topK=.6;`,
  brush: `N.y+=(vnoise(vec2(op.x*1.5,op.y*80.))-.5)*.09*lod;T=vec3(1.,0.,0.);topK=1.;`,
};
export function metal(o) {
  const m = new THREE.MeshPhysicalMaterial({ color: o.color, metalness: o.metalness ?? 1, roughness: o.rough ?? .2, anisotropy: o.fin && o.fin !== 'polish' ? (o.aniso ?? .75) : 0, envMapIntensity: o.env ?? 1, clearcoat: o.coat || 0, clearcoatRoughness: .05, side: o.side || THREE.FrontSide });
  if (o.map) m.map = o.map; const f = FIN[o.fin || 'polish']; if (!f) return m;
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('void main() {', 'varying vec3 vOp,vOn;void main(){vOp=position;vOn=normal;');
    const lp = THREE.ShaderChunk.lights_physical_fragment.replace('vec2 anisotropyV = anisotropyVector;\n\t#endif', 'vec2 anisotropyV = anisotropyVector*max(topK,.001);\n\t#endif');
    s.fragmentShader = s.fragmentShader.replace('void main() {', noise + 'varying vec3 vOp,vOn;uniform mat3 normalMatrix;void main(){float topK=0.;').replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float top=step(.93,abs(vOn.z)); if(top>.5){ vec3 op=vOp-vec3(${(o.cx || 0).toFixed(3)},${(o.cy || 0).toFixed(3)},0.); vec3 N=vec3(0.,0.,sign(vOn.z)),T=vec3(1.,0.,0.); float px=length(fwidth(vOp.xy)); float lod=clamp(1.4-px*38.,0.12,1.); ${f}
        N=normalize(N); vec3 vn=normalize(normalMatrix*N); normal=vn; vec3 vt=normalize(normalMatrix*T); vt=normalize(vt-vn*dot(vt,vn)); tbn=mat3(vt,cross(vn,vt),vn); } else { roughnessFactor*=.45; } }`).replace('#include <lights_physical_fragment>', lp);
  }; m.customProgramCacheKey = () => (o.fin || 'p') + (o.cx || 0).toFixed(3) + (o.cy || 0).toFixed(3); return m;
}
/** synthetic ruby: deep red with a lit heart and a hard polish */
export function ruby() { const m = new THREE.MeshPhysicalMaterial({ color: '#8e0a24', roughness: .08, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.1, specularIntensity: 1 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `vec3 vv=normalize(vViewPosition);float ndv=max(0.,dot(normalize(vNormal),vv));totalEmissiveRadiance+=vec3(.85,.03,.12)*(.10+.55*pow(1.-ndv,1.6))+vec3(1.,.16,.2)*.35*pow(ndv,6.);`); }; return m; }
export function studio(gl) { const s = new THREE.Scene(), add = (w, h, c, k, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 p;void main(){vec3 c=mix(vec3(.10,.115,.13),vec3(.34,.37,.40),smoothstep(-.6,.9,p.z));c=mix(c,vec3(.05,.055,.065),smoothstep(.1,-.5,p.y)*.8);gl_FragColor=vec4(c,1.);}' })));
  add(16, 9, '#f4f8ff', 5.2, -3, 11, 17); add(3, 20, '#ffffff', 6, -20, 4, 9); add(2, 16, '#ffe2b8', 6.5, 20, 3, 8); add(9, 3, '#ffd9a0', 3.4, 9, -15, 11); add(26, 1.1, '#ffffff', 7, 0, 21, 3); add(5, 5, '#cfe3ff', 3, -12, -13, 13); add(7, 14, '#000000', 0, 5, 3, 16); const p = new THREE.PMREMGenerator(gl); return p.fromScene(s, .012).texture; }
