import { noise, dither } from '/shared/glsl.js';
export const POND = [0, -528, 46], WATER = -2.15;
// The land is an analytic function so JS (camera, trees) and GLSL (blades, hills) always agree.
const { sin, cos, exp, abs, min, max, hypot } = Math, ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function land(x, z) {
  let h = 2.6 * sin(x * .021 + 1.3) * cos(z * .017) + 1.3 * sin(x * .047 + z * .031) + .32 * sin(x * .13 - z * .09);
  h += ss(45, 380, abs(x)) * (24 + 15 * sin(x * .012 + z * .009));
  h += 9 * exp(-((x + 62) ** 2) / 1500 - ((z + 372) ** 2) / 3800);
  { const a = WATER + 1.15; h = .5 * (h + a + Math.sqrt((h - a) ** 2 + .5)); }
  const d = hypot(x - POND[0], (z - POND[1]) * .82), k = exp(-((d / POND[2]) ** 4));
  return h * (1 - k) + (WATER - 1.8) * k + .9 * ss(POND[2] * .9, POND[2] * 1.25, d) * (1 - ss(POND[2] * 1.25, POND[2] * 2.6, d));
}
export const landG = /* glsl */`
float land(vec2 p){
  float h=2.6*sin(p.x*.021+1.3)*cos(p.y*.017)+1.3*sin(p.x*.047+p.y*.031)+.32*sin(p.x*.13-p.y*.09);
  h+=smoothstep(45.,380.,abs(p.x))*(24.+15.*sin(p.x*.012+p.y*.009));
  vec2 m=p-vec2(-62.,-372.);h+=9.*exp(-m.x*m.x/1500.-m.y*m.y/3800.);
  {float a=${(WATER + 1.15).toFixed(2)};h=.5*(h+a+sqrt((h-a)*(h-a)+.5));}
  float R=${POND[2].toFixed(1)},d=length((p-vec2(${POND[0].toFixed(1)},${POND[1].toFixed(1)}))*vec2(1.,.82)),k=exp(-pow(d/R,4.));
  return h*(1.-k)+(${WATER}-1.8)*k+.9*smoothstep(R*.9,R*1.25,d)*(1.-smoothstep(R*1.25,R*2.6,d));
}
vec3 landN(vec2 p){float e=.6,h=land(p);return normalize(vec3(h-land(p+vec2(e,0.)),e,h-land(p+vec2(0.,e))));}`;
export const uni = /* glsl */`
uniform float uT,uNight,uGustAge,uLamp;uniform vec3 uSun,uSunCol,uZen,uMid,uHor,uRoot,uTip,uLit,uShade,uCam,uDisc,uPush,uLampP;uniform vec2 uWind,uGustAt;uniform sampler2D uNoise;`;
export const sky = uni + noise + dither + /* glsl */`
vec3 air(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uMid,smoothstep(0.,.26,y));c=mix(c,uZen,smoothstep(.12,.75,y));
  float s=max(dot(d,uSun),0.);float day=1.-uNight;return c+uSunCol*(pow(s,6.)*.12+pow(s,60.)*.26)*(day*.9+.1);}
vec3 fogged(vec3 c,vec3 wp){vec3 v=wp-uCam;float l=length(v);float f=1.-exp(-pow(l*.0031,1.35));f=max(f,(1.-exp(-l*.012))*.55*exp(-max(wp.y+1.,0.)*.16));return mix(c,air(normalize(vec3(v.x,max(v.y,0.)*.3+.01*l,v.z))),clamp(f,0.,1.));}
float ridge(float a,float s,float k){return (fbm(vec2(a*s+k*7.3,k))-.36)*.5+(1.-abs(vnoise(vec2(a*s*2.6,k*3.1))*2.-1.))*.09;}
float cumulus(vec2 q){float b=fbm(q*vec2(1.1,2.1)+vec2(uT*.004,0.));float d=fbm(q*vec2(3.6,5.8)+b*1.4+vec2(uT*.008,3.));return b*.72+d*.42;}
vec3 sky(vec3 d,float detail){
  vec3 c=air(d);float a=atan(d.x,-d.z),y=d.y,day=1.-uNight;
  if(uNight>.01){vec3 ax=normalize(vec3(.55,.32,.77));float band=exp(-pow(dot(d,ax)*2.7,2.));
    float mw=fbm(d*5.+3.);float dust=smoothstep(.42,.66,fbm(d*8.+11.));
    c+=uNight*band*(vec3(.17,.2,.34)*mw*1.5+vec3(.34,.23,.2)*pow(mw,3.)*1.7)*(1.-dust*.75);
    for(int i=0;i<2;i++){float s=i==0?150.:62.;vec3 g=d*s,id=floor(g);vec3 r=hash33(id);float m=step(i==0?.952-band*.07:.975,r.x);float q=length(fract(g)-.25-r*.5);
      c+=uNight*m*smoothstep(i==0?.26:.17,0.,q)*(.35+1.1*r.y)*mix(vec3(.72,.83,1.),vec3(1.,.84,.64),r.z)*(.72+.28*sin(uT*(1.+3.*r.z)+r.y*40.))*smoothstep(0.,.16,y);}
  }
  float s=max(dot(d,uSun),0.);
  c+=uSunCol*smoothstep(.99935,.99962,s)*2.4*(1.-uNight*.35);
  if(detail>.5&&y>-.02){vec2 q=vec2(a*2.6,y*3.6);float n=cumulus(q);float th=mix(.62,.80,smoothstep(.02,.5,y))-.09*exp(-pow((y-.12)*9.,2.));
    float m=smoothstep(th,th+.10,n);vec2 l=normalize(vec2(atan(uSun.x,-uSun.z)-a,(uSun.y-y)*1.5+.28));float n2=cumulus(q+l*.10);
    float lit=clamp((n-n2)*3.4+.46,0.,1.);float rim=smoothstep(.0,.5,1.-smoothstep(th,th+.22,n))*pow(s,5.);
    vec3 cc=mix(uShade,uLit,lit)+uSunCol*rim*.55;cc=mix(cc,air(d),smoothstep(.16,.0,y)*.62);c=mix(c,cc,m*(.94-.45*uNight));}
  for(int i=2;i>=0;i--){float k=float(i);float r=.018+.034*k+ridge(a,1.6+k*.7,k+1.)*(.16+.075*k);float e=smoothstep(-.0012,.0012,r-y);if(e>0.){
    vec3 base=mix(mix(uRoot,uZen,.45),air(vec3(d.x,.02,d.z)),.42+.2*k);base=mix(base,air(vec3(d.x,.015,d.z)),smoothstep(r,-.02,y)*.55);c=mix(c,base,e);}}
  return c;}`;
// Wind: rolling gust fronts, a hand, a click, and the wash under the disc. Returns bend.xz and sheen.
export const wind = /* glsl */`
vec3 windAt(vec2 p){
  vec2 w=uWind;float a=texture2D(uNoise,p*.0105-w*uT*.030).r,b=texture2D(uNoise,p*.034-w*uT*.085+.3).r,g=smoothstep(.40,.82,a*.74+b*.36);
  vec2 bend=w*(.10+.95*g)+(vec2(b,texture2D(uNoise,p*.09+uT*.05).r)-.5)*.34;
  vec2 d=p-uPush.xy;float q=exp(-dot(d,d)/3.2)*uPush.z;bend+=normalize(d+1e-3)*q*1.5;
  d=p-uGustAt;float l=length(d),ring=exp(-pow((l-uGustAge*17.)/2.6,2.))*exp(-uGustAge*.9);bend+=d/(l+.01)*ring*2.1;
  d=p-uDisc.xz;float low=smoothstep(5.,.6,uDisc.y-land(uDisc.xz));float wake=exp(-dot(d,d)/7.)+exp(-d.x*d.x/(2.+max(d.y,0.)*.35))*step(0.,d.y)*exp(-d.y*.11)*.65;bend+=vec2(sign(d.x)*.5,-.55)*wake*low*1.3;
  return vec3(bend,g+ring*.9+q*.25);}`;
