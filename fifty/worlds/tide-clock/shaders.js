import { noise } from '/shared/glsl.js';
export const vert = `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;

const common = /* glsl */`
precision highp float;
${noise}
uniform float uT; uniform vec2 uRes;
float sat(float x){return clamp(x,0.,1.);}
float fbm3(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vnoise(p);p=mat2(.8,.6,-.6,.8)*p*2.07+11.3;a*=.5;}return s;}
// foam lace: ridged cells that tear open as density falls
float lace(vec2 p,float d){
  vec2 w=vec2(vnoise(p*1.3+3.),vnoise(p*1.3+31.))-.5; p+=w*.9;
  float m=1e3,m2=1e3; vec2 c=floor(p),f=fract(p);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);vec2 o=hash22(c+g);float q=length(g+o-f);if(q<m){m2=m;m=q;}else if(q<m2)m2=q;}
  float e=m2-m; return smoothstep(d*.62,d*.12,e)*step(.001,d);
}`;

/* ------------------------------------------------------------------ marks: what a finger leaves */
export const marksFrag = /* glsl */`${common}
in vec2 vUv; out vec4 o; uniform sampler2D uPrev; uniform vec4 uSeg; uniform float uOn,uDt,uShore; uniform vec2 uSpan,uCen;
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;float l=dot(d,d);return length(p-a-d*(l>0.?sat(dot(p-a,d)/l):0.));}
void main(){
  vec4 s=texture(uPrev,vUv);
  vec2 w=vUv*uSpan; w=uCen+mod(w-uCen+uSpan*.5,uSpan)-uSpan*.5;      // toroidal window that follows the camera
  float under=smoothstep(.1,-.4,w.y-uShore-(.5-vnoise(vec2(w.x*.7,3.)))*.8);
  s.r*=exp(-uDt*(.012+under*1.5)); s.g*=exp(-uDt*(.012+under*1.5)); s.b*=exp(-uDt*.55);
  if(uOn>.5){float d=seg(w,uSeg.xy,uSeg.zw)+.018*(vnoise(w*22.)-.5);s.r=max(s.r,smoothstep(.085,.015,d));s.g=max(s.g,smoothstep(.15,.09,d)*smoothstep(.06,.1,d));s.b=max(s.b,smoothstep(.75,.0,d));}
  o=s;
}`;

/* ------------------------------------------------------------------ the bay */
export const bayFrag = /* glsl */`${common}
in vec2 vUv; layout(location=0) out vec4 o;
uniform vec3 uCam; uniform vec3 uR,uU,uF; uniform float uTan;
uniform vec3 uSun,uSunC,uTop,uHor,uFog,uCloud,uDeep,uShal,uSand,uAmb; uniform float uFogD,uCloudA,uStorm,uNight,uGold,uMoon;
uniform float uShore,uSwell,uWet,uFlash,uWash;
uniform sampler2D uText,uMarks,uHeron; uniform vec2 uSpan; uniform vec4 uRectA,uRectB; uniform vec2 uRowA,uRowB; uniform vec2 uInk;
uniform vec4 uHp; uniform float uHv; uniform vec4 uProps,uClear; uniform vec3 uSteps,uDisc;
const float SL=.052;

float lobes(float x){return (vnoise(vec2(x*.32+3.,uT*.05))-.5)*1.9+(vnoise(vec2(x*1.1,uT*.12+9.))-.5)*.62+(vnoise(vec2(x*3.7,uT*.2))-.5)*.16;}
float shoreAt(float x){return uShore+lobes(x);}
float ground(vec2 p){return SL*p.y+.05*(vnoise(p*.23)-.5);}

// rolling swell. returns height, breaking amount in y
vec2 swell(vec2 p){
  float off=(vnoise(vec2(p.x*.045,uT*.03))-.5)*9.+(vnoise(vec2(p.x*.16,7.))-.5)*2.2;
  float d=-(p.y-uShore);
  float ph=(p.y+off)*.62-uT*.82;
  float s=sin(ph)*.5+.5; float lean=sin(ph+.55*s);
  float env=smoothstep(1.2,7.,d)*mix(1.,.5,smoothstep(16.,60.,d));
  float crest=pow(s*.75+.25*(lean*.5+.5),5.);
  float set=.55+.75*vnoise(vec2(p.x*.07+floor(ph/6.2832)*7.3,2.));
  float h=crest*env*set*uSwell;
  float s2=sin(p.y*1.7+p.x*.5-uT*1.3+off)*.5+sin(p.y*1.1-p.x*.8-uT*1.1)*.5;
  h+=s2*.03*uSwell*smoothstep(1.,9.,d);
  float brk=smoothstep(.5,.95,crest*set)*env*smoothstep(34.,9.,d);
  return vec2(h,brk);
}
float waterY(vec2 p){float zs=shoreAt(p.x);float lv=SL*uShore*.9+.01;float edge=(zs-p.y);return max(ground(vec2(p.x,zs))-.004,0.)*step(0.,edge)*0.+mix(lv,ground(vec2(p.x,p.y))+.012+edge*.006,smoothstep(1.6,-.2,edge))+swell(p).x;}

float ribs(vec2 p){
  float w=fbm3(p*vec2(.35,.6))*5.5+vnoise(p*vec2(1.6,.8)+4.)*1.2;
  float a=(p.y*1.0+p.x*.09)*9.5+w*1.5; float s=sin(a)*.5+.5;
  float k=pow(s,1.6); float am=.35+.9*vnoise(p*.45+20.);
  return k*am;
}
vec2 ink(vec2 p){ // x groove, y raised rim
  vec2 r=vec2(0.);
  vec2 q=(p-uRectA.xy)/uRectA.zw; if(uInk.x>.002&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec2 t=texture(uText,vec2(q.x,uRowA.x+q.y*uRowA.y)).rg;r+=t*uInk.x;}
  q=(p-uRectB.xy)/uRectB.zw; if(uInk.y>.002&&q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.){vec2 t=texture(uText,vec2(q.x,uRowB.x+q.y*uRowB.y)).rg;r+=t*uInk.y;}
  return r;
}
float footprint(vec2 p,float side){ // bare foot
  p.x*=side; float d=length(p*vec2(1.25,.62)-vec2(.0,.02))-.085; d=min(d,length((p-vec2(.012,.135))*vec2(1.,1.35))-.062); 
  d=min(d,length((p-vec2(-.0,-.12)))-.056);
  for(int i=0;i<5;i++){float f=float(i);d=min(d,length(p-vec2(-.052+f*.026,.222-f*f*.0052+.004*f))-(.021-f*.0024));}
  return d;
}
float prints(vec2 p){ // a little eight-count in the gold light
  float d=1.;
  if(uSteps.z<.01)return 0.;
  vec2 q=p-uSteps.xy;
  if(abs(q.x)>3.4||abs(q.y)>1.5)return 0.;
  for(int i=0;i<12;i++){float f=float(i);float s=mod(f,2.)*2.-1.;float a=f*.62-.6;vec2 c=vec2(-2.9+f*.52,.55*sin(f*.9))+vec2(0.,s*.15);
    vec2 r=q-c;float an=-1.57+.9*sin(f*1.7);r=mat2(cos(an),-sin(an),sin(an),cos(an))*r;d=min(d,footprint(r,s));}
  return smoothstep(.02,-.025,d)*uSteps.z;
}
float sandH(vec2 p){
  float wetz=smoothstep(uWet+1.6,uWet-.4,p.y+(vnoise(p*.5)-.5)*1.4);
  vec2 k=ink(p); vec4 m=texture(uMarks,p/uSpan); float pr=prints(p);
  float flatn=1.-sat(k.x*1.2+k.y*.6+m.r+pr*1.2);
  float h=ribs(p)*.030*mix(.45,1.,wetz)*flatn*(1.-.85*uGold*0.);
  h+=(fbm3(p*3.1)-.5)*.05*(1.-wetz*.6);
  h-=k.x*.075; h+=k.y*.028*(.7+.6*vnoise(p*14.));
  h-=m.r*.06; h+=m.g*.024*(.5+vnoise(p*19.)); h-=pr*.055;
  h+=(vnoise(p*46.)-.5)*.0052;
  return h;
}

// ---------------------------------------------------------------- sky, headlands
float ridge(float a,float s,float k){return fbm(vec2(a*k+s,s*1.7));}
vec3 stars(vec3 d){vec2 p=vec2(atan(d.x,-d.z),asin(sat(d.y)))*90.;vec2 c=floor(p);vec2 h=hash22(c);float r=length(fract(p)-.2-.6*h);float b=pow(hash12(c+7.),22.);return vec3(.85,.92,1.)*smoothstep(.12,.0,r)*b*4.*(.7+.3*sin(uT*2.+h.x*40.));}
vec3 sky(vec3 d,float lod){
  float y=max(d.y,0.); vec3 c=mix(uHor,uTop,1.-exp(-y*3.6));
  float sd=max(dot(d,uSun),0.); float low=exp(-y*6.);
  c+=uSunC*(pow(sd,7.)*.16+pow(sd,90.)*.28)*(1.-uStorm*.9);
  c+=uSunC*low*pow(sd,3.)*.22*(1.-uStorm);
  if(uNight>.01){c+=stars(d)*uNight*(1.-uCloudA*.6)*smoothstep(.03,.25,d.y);}
  // cloud deck
  if(d.y>.005){
    vec2 q=d.xz/(d.y+.11)*.62+vec2(uT*.009*(1.+uStorm*4.),uT*.003); q.y*=1.6;
    float n=fbm(q+fbm3(q*1.7)*.75); float cv=smoothstep(.62-uCloudA*.42,.92-uCloudA*.22,n);
    float lit=fbm3(q+normalize(uSun.xz+1e-4)*.28+fbm3(q*1.7)*.75); float sh=sat((n-lit)*2.6+.45);
    vec3 cc=mix(uCloud*.62,uCloud*1.16+uSunC*.12,sh)+uSunC*pow(sd,10.)*.35*(1.-cv*.5);
    cc+=uFlash*vec3(.8,.86,1.)*smoothstep(.2,.9,fbm3(q*.8+4.));
    c=mix(c,cc,cv*smoothstep(.0,.09,d.y)*.93);
  }
  if(uFlash>.04){float a=d.x/max(-d.z,.05),e=d.y/max(-d.z,.05);float x=-.18+.10*(vnoise(vec2(e*26.,3.))-.5)+.05*(vnoise(vec2(e*90.,8.))-.5);float b=abs(a-x);float x2=x+.9*(.11-e)*step(e,.11)+.03*(vnoise(vec2(e*120.,1.))-.5);float b2=abs(a-x2);c+=vec3(.85,.9,1.)*uFlash*(.00045/(b*b+.00012)*.25+smoothstep(.0022,.0008,b)*2.+smoothstep(.0014,.0005,b2)*step(.012,e)*1.2*step(e,.11));}
  // sun or moon disc
  float disc=smoothstep(.99962,.99978,sd)*(1.-uMoon); c=mix(c,uSunC*2.1+.25,disc*(1.-uStorm));
  if(uMoon>.01){float md=smoothstep(.99935,.99948,sd);vec3 r=normalize(cross(uSun,vec3(0,1,0)));vec3 u=cross(r,uSun);vec2 mp=vec2(dot(d,r),dot(d,u))*40.;float mar=.78+.3*fbm3(mp*2.6+5.)-.25*smoothstep(.45,.65,vnoise(mp*1.7+2.));c=mix(c,vec3(1.,.97,.88)*mar*1.15,md*uMoon);c+=vec3(.42,.5,.62)*pow(sd,260.)*.35*uMoon;}
  // headlands, three planes of air
  float a=d.x/max(-d.z,.05); if(d.z<0.){
    float e=d.y/max(-d.z,.05);
    float h3=.050*smoothstep(-.2,1.6,a+.4*ridge(a,9.,1.6))+.012*ridge(a,3.,9.)*smoothstep(-.1,.4,a);
    float h2=.115*smoothstep(-.12,-1.25,a)*(.72+.5*ridge(a,1.,3.2))+.010*ridge(a,5.,26.)*smoothstep(-.1,-.3,a);
    float h1=.30*smoothstep(-.62,-1.6,a)*(.65+.6*ridge(a,14.,2.4))+.018*ridge(a,8.,34.)*smoothstep(-.6,-.8,a);
    vec3 air=mix(uHor,uFog,.55);
    float m3=smoothstep(.0018,-.0012,e-h3)*step(.004,h3); c=mix(c,mix(air,uDeep*.55+uAmb*.10,.30),m3*.9);
    vec3 rk=mix(uDeep*.5,uSand*.34,.55)*(uAmb+uSunC*.4*sat(.3+uSun.x*-.6+ (fbm3(vec2(a*40.,e*160.))-.35)*1.6));
    float green=smoothstep(.55,.95,e/max(h2,.001)+.25*vnoise(vec2(a*60.,e*90.)));
    vec3 k2=mix(rk,rk*vec3(.62,.85,.5),green);
    float m2=smoothstep(.0016,-.0012,e-h2)*step(.004,h2); c=mix(c,mix(air,k2,.56),m2);
    // two lit windows out there at night
    if(uNight>.1){for(int i=0;i<5;i++){float f=float(i);vec2 w=vec2(-.52-f*.085-.03*sin(f*5.),.018+.013*fract(f*.37));float r=length(vec2(a,e)-w);c+=vec3(1.,.62,.25)*uNight*(smoothstep(.0028,.0012,r)*1.3+.0000045/(r*r+.00002));}}
    float gg=smoothstep(.5,.9,e/max(h1,.001)+.35*fbm3(vec2(a*30.,e*50.)));
    float crag=fbm3(vec2(a*34.+e*30.,e*110.)); vec3 k1=mix(uSand*.30,uDeep*.4,.4)*(uAmb*1.1+uSunC*.75*sat((crag-.36)*2.4)); k1=mix(k1,k1*vec3(.5,.8,.38),gg);
    float m1=smoothstep(.0016,-.0012,e-h1)*step(.004,h1); c=mix(c,mix(air,k1,.80),m1);
    // dawn mist lying in the bays
    float mist=exp(-max(e,0.)*26.)*uFogD*(.55+.6*fbm3(vec2(a*3.+uT*.02,e*18.))); c=mix(c,uFog,sat(mist));
  }
  return c;
}
vec4 heron(vec3 ro,vec3 rd,out float t){
  t=1e4; if(uHv<.01)return vec4(0.); t=(uHp.z-ro.z)/rd.z; if(t<0.){t=1e4;return vec4(0.);}
  vec3 p=ro+rd*t; vec2 q=vec2((p.x-uHp.x)/uHp.w+.5,(p.y-uHp.y)/uHp.w); if(q.x<0.||q.x>1.||q.y<0.||q.y>1.){t=1e4;return vec4(0.);}
  vec4 s=texture(uHeron,q); s.a*=uHv; return s;
}
vec3 litHeron(vec4 s){vec3 c=s.rgb/max(s.a,.01)*step(.01,s.a);return c*(uAmb*.95+uSunC*.42);}
float gull(vec2 p,float fl){p.y+=abs(p.x)*(.25+.5*fl)-.1*p.x*p.x;float w=.11*smoothstep(1.05,.0,abs(p.x));float b=smoothstep(.03,-.03,abs(p.y+.02)-w);b=max(b,smoothstep(.02,-.02,length(p*vec2(2.6,.8)-vec2(0.,-.05))-.2));return b*step(abs(p.x),1.05);}

void main(){
  vec2 n=(gl_FragCoord.xy-.5*uRes)/uRes.y*2.; vec3 rd=normalize(uF+(uR*n.x+uU*n.y)*uTan); vec3 ro=uCam;
  vec3 col; float depth=1.;   // depth goes to alpha for the brush pass
  float hmax=.22+uSwell*1.25; float T=-1.;
  if(rd.y<-.0015){
    float t0=max((hmax-ro.y)/rd.y,0.),t1=(-5.-ro.y)/rd.y; t1=min(t1,420.);
    // march to the higher of sand and sea
    float t=t0,pt=t0; float far=-1.; bool topdown=rd.y<-.75; int N=topdown?7:46;
    if(topdown){t=(ground(vec2(0.,ro.z))-ro.y)/rd.y;for(int i=0;i<5;i++){vec3 p=ro+rd*t;t=(max(ground(p.xz),waterY(p.xz))-ro.y)/rd.y;}T=t;}
    else{
      float st=.06; for(int i=0;i<N;i++){vec3 p=ro+rd*t;float h=p.y-max(ground(p.xz),waterY(p.xz));if(h<.002*t){T=t;break;}pt=t;t+=max(h*.85/max(-rd.y,.16)*.8,.012*t);if(t>t1)break;}
      if(T<0.){T=min(t,t1);}
      else{float a=pt,b=T;for(int i=0;i<5;i++){float m=(a+b)*.5;vec3 p=ro+rd*m;if(p.y<max(ground(p.xz),waterY(p.xz)))b=m;else a=m;}T=b;}
    }
    vec3 p=ro+rd*T; vec2 g=p.xz; float zs=shoreAt(g.x); float edge=zs-g.y; float gy=ground(g); float wy=waterY(g);
    float px=T*uTan/uRes.y*2.; float lodn=sat(1.-px*9.);
    vec3 V=-rd; vec3 L=uSun;
    // ------------------ sand
    float e=.011+px*.6; float h0=sandH(g),hx=sandH(g+vec2(e,0.)),hz=sandH(g+vec2(0.,e));
    float fadeN=1./(1.+px*28.); vec3 N3=normalize(vec3(-(hx-h0)/e*fadeN,1.,-(hz-h0)/e*fadeN-SL));
    vec2 sd=normalize(L.xz+1e-4)*mix(.05,.16,uGold); float hs=sandH(g+sd)-h0; float hs2=sandH(g+sd*2.2)-h0; float slope=L.y/max(length(L.xz),.02);
    float shade=1.-sat(max(hs-slope*length(sd),hs2-slope*length(sd)*2.2)*70.*mix(1.,.55,uGold))*.75*fadeN;
    float wet=smoothstep(uWet+1.1,uWet-.9,g.y+(vnoise(g*.5)-.5)*1.5+(vnoise(g*1.9)-.5)*.5); wet=max(wet,uStorm*.9);
    float film=smoothstep(1.7,.1,g.y-zs)*step(-.02,g.y-zs)*smoothstep(-.1,.3,uWet-g.y); // fresh film just after the wave leaves
    vec3 sand=uSand*(.82+.30*fbm3(g*1.4)+.16*(vnoise(g*90.)-.5)*lodn+.10*(h0*22.-.2));
    sand=mix(sand,sand*vec3(1.1,.93,.8),vnoise(g*.7+9.)*.35);
    float spk=hash12(floor(g*210.)); sand*=1.+lodn*(step(.965,spk)*-.35+step(spk,.02)*.35);
    vec2 k=ink(g); vec4 mk=texture(uMarks,g/uSpan); float groove=sat(k.x+mk.r+prints(g));
    sand*=1.-.34*groove; vec3 wetc=sand*vec3(.50,.47,.46); vec3 alb=mix(sand,wetc,wet*.82);
    // strandline: weed, shell grit, pebbles
    float keep=1.; {vec2 a=smoothstep(uClear.xy-.22,uClear.xy+.05,g)*(1.-smoothstep(uClear.zw-.05,uClear.zw+.22,g)); keep=1.-a.x*a.y;}
    float line=exp(-pow((g.y-uProps.x-(vnoise(vec2(g.x*.8,1.))-.5)*1.3-(vnoise(vec2(g.x*4.,5.))-.5)*.25)*3.2,2.));
    if(px<.02){
      for(int s=0;s<2;s++){float sc=s==0?3.1:9.; vec2 q=g*sc+float(s)*17.; vec2 c=floor(q),f=fract(q)-.5; vec2 r=hash22(c+3.); float pr=hash12(c+51.);
        float want=s==0?.05+.22*line:.05+.5*line; if(pr<want*(1.-groove)*keep){
          vec2 d=f-(r-.5)*.45; float an=r.x*6.28; d=mat2(cos(an),-sin(an),sin(an),cos(an))*d; d.y*=1.35+r.y; float rad=.13+.17*hash12(c+9.);
          float q2=length(d); float m=smoothstep(rad,rad-.05,q2); vec2 sh=f-(r-.5)*.45+normalize(L.xz+1e-4)*.14; float ss=smoothstep(rad+.12,rad-.06,length(sh)); alb*=1.-.45*ss*(1.-m);
          float kind=hash12(c+77.); vec3 pc=kind<.45?vec3(.93,.86,.78):kind<.7?vec3(.36,.36,.40):kind<.85?vec3(.78,.5,.40):vec3(.62,.60,.55);
          float rb=kind<.45||kind>.7&&kind<.85?.82+.18*sin(atan(d.y,d.x+rad*.8)*26.):.9+.2*vnoise(d*40.); 
          vec3 pn=normalize(vec3(d.x,sqrt(max(rad*rad-q2*q2,0.))+.02,d.y)); alb=mix(alb,pc*rb*mix(1.,.72,wet),m); N3=normalize(mix(N3,pn,m*.85)); }
      }
      vec2 wq=g*vec2(2.3,3.1)+(vec2(fbm3(g*2.1),fbm3(g*2.1+40.))-.5)*5.; float strand=abs(vnoise(wq*2.2)-.5)+abs(vnoise(wq*5.1+7.)-.5)*.35; float weed=smoothstep(.085,.035,strand)*smoothstep(.42,.62,vnoise(g*1.3+60.))*line*(1.-groove)*keep*lodn; alb=mix(alb,mix(vec3(.15,.115,.05),vec3(.27,.12,.07),vnoise(g*8.)),weed*.88);
    }
    if(uDisc.z>.01){vec2 q=g-uDisc.xy;float l=length(q);const float D=.34;vec2 sh=q+normalize(L.xz)*(.10+.30*uGold);float a=length(sh*vec2(1.,1.))-D;alb*=1.-.55*smoothstep(.07,-.05,a)*smoothstep(D-.02,D+.03,l);
      float bury=.07*(vnoise(g*9.)-.5)+q.y*.55+q.x*.25; float on=smoothstep(D,D-.012,l)*smoothstep(.17,.13,bury); vec3 dn=normalize(vec3(q.x/D*(.10+.9*smoothstep(.80,1.,l/D)),1.,q.y/D*(.10+.9*smoothstep(.80,1.,l/D)))); float rg=sin(l*190.)*smoothstep(.45,.6,l/D)*smoothstep(.93,.85,l/D); dn.xz+=q/D*rg*.12; N3=normalize(mix(N3,dn,on)); alb=mix(alb,vec3(.96,.95,.92)*(1.-.07*vnoise(g*40.)-.12*smoothstep(.62,.8,vnoise(g*13.))),on); alb=mix(alb,vec3(.10,.22,.42),on*smoothstep(.012,.0,abs(l-D*.40)-.008)); wet*=1.-on*.8;}
    float dif=sat(dot(N3,L)); float wrap=sat(dot(N3,L)*.6+.4);
    vec3 sc=alb*(uAmb*(.72+.5*N3.y)*mix(1.,.8,groove)+uSunC*(dif*shade*1.12+.05*wrap));
    vec3 Nr=normalize(mix(N3,vec3(0.,1.,0.),mix(.35,.86,film))); Nr=normalize(Nr+vec3(vnoise(g*7.+uT*.3)-.5,0.,vnoise(g*7.+40.)-.5)*.02);
    vec3 R=reflect(rd,Nr); R.y=abs(R.y); float fr=.03+.97*pow(1.-sat(dot(V,Nr)),5.);
    vec3 rf=sky(R,1.); float ht; vec4 hr=heron(p,R,ht); if(ht<1e3)rf=mix(rf,litHeron(hr),hr.a);
    float gl=wet*(.32+.68*film)*(1.-groove*.8*(1.-film)); sc=mix(sc,rf,sat(fr*1.35+.10*film)*gl);
    vec3 H=normalize(L+V); sc+=uSunC*pow(sat(dot(Nr,H)),mix(60.,420.,film))*gl*mix(.5,1.5,film)*shade;
    // reflected glitter in wet ribs
    sc+=uSunC*pow(sat(dot(N3,H)),240.)*wet*.8*(1.-uStorm);
    if(uNight>.01){float gw=mk.b*(wet*.9+.1); sc+=vec3(.08,.75,.85)*uNight*(gw*.35*(.5+vnoise(g*30.))+gw*step(.93,hash12(floor(g*44.)+floor(uT*4.)))*1.3); sc+=vec3(.05,.62,.8)*uNight*k.x*(.65+.5*vnoise(g*9.+uT*.5))*1.5+vec3(.55,1.,1.)*uNight*k.x*step(.955,hash12(floor(g*38.)+floor(uT*3.)))*1.2;}
    col=sc;
    // ------------------ water
    float cover=smoothstep(-.012,.02,edge);
    if(edge>-.4){
      float dep=max(wy-gy,0.); float flow=uT*.35;
      vec2 sw=swell(g); float ee=.05+px; float bx=(swell(g+vec2(ee,0.)).x-sw.x)/ee,bz=(swell(g+vec2(0.,ee)).x-sw.x)/ee;
      vec2 q=g*vec2(1.,1.35); float a1=.16/(1.+px*9.)*(1.+uStorm*1.3)*smoothstep(-.1,2.5,edge); 
      vec2 rn=vec2(vnoise(q*2.3+vec2(uT*.5,flow))-vnoise(q*2.3+vec2(9.1,uT*.6)),vnoise(q*2.1+vec2(-uT*.4,flow+5.))-vnoise(q*2.7+vec2(uT*.3,17.+flow)))*a1;
      rn+=vec2(vnoise(q*7.1-flow*2.)-.5,vnoise(q*6.3+33.+flow*2.)-.5)*a1*.9; rn+=(vec2(vnoise(q*.5+uT*.2),vnoise(q*.6-uT*.2))-.5)*a1*.5;
      vec3 Nw=normalize(vec3(-bx+rn.x,1.,-bz+rn.y)); 
      vec3 Rw=reflect(rd,Nw); Rw.y=abs(Rw.y)+.004; float f2=.02+.98*pow(1.-sat(dot(V,Nw)),5.); f2=min(f2,.92);
      vec3 rs=sky(normalize(Rw),0.); float h2; vec4 hw=heron(p,Rw,h2); if(h2<1e3)rs=mix(rs,litHeron(hw),hw.a);
      // refracted bed with caustics
      vec2 bed=g+rn*dep*1.7; float cs=pow(1.-abs(vnoise(bed*2.6+vec2(uT*.35,0.))-vnoise(bed*2.6+vec2(5.,uT*.3))),13.); 
      vec3 b=uSand*vec3(.60,.58,.55)*(uAmb+uSunC*(.62+cs*.9*sat(dep*6.)*(1.-uStorm)))*(.86+.22*ribs(bed));
      vec3 ext=exp(-dep*vec3(5.2,1.75,1.45)*mix(1.,2.2,uStorm)); vec3 body=mix(uDeep,uShal,exp(-dep*2.2))*(uAmb*.85+uSunC*.5); 
      vec3 wc=b*ext+body*(1.-ext); wc+=uShal*uSunC*sw.x*.55*(1.-uStorm*.6)/(max(uSwell,.2));
      wc=mix(wc,rs,f2*smoothstep(0.,.5,edge+.2));
      vec3 H2=normalize(L+V); wc+=uSunC*pow(sat(dot(Nw,H2)),260.)*2.2*(1.-uStorm)*smoothstep(0.,.6,edge)+uSunC*pow(sat(dot(Nw,H2)),28.)*.12*(1.-uStorm);
      // foam: breaking crest, trailing lace, lip of the swash
      float lead=smoothstep(.34,.0,edge)*smoothstep(-.03,.03,edge); 
      float dens=lead*1.25+.62*smoothstep(3.6,.2,edge)*(.3+vnoise(g*.8+vec2(0.,uT*.12)))+.50*smoothstep(13.,2.,edge)*smoothstep(.42,.7,vnoise(g*vec2(.34,.5)+vec2(0.,-uT*.06)))+uStorm*.35*smoothstep(26.,3.,edge);
      dens=mix(dens,lead*1.2+.30+.42*smoothstep(.35,.75,fbm3(g*.55+vec2(0.,-uT*.08))),uWash*smoothstep(-.1,.6,edge)); 
      vec2 fq=g+vec2(0.,-uT*.10)+rn*1.2; float fm=lace(fq*2.1,sat(dens)*1.05)*.92; if(px<.02)fm=max(fm*.85,lace(fq*6.3+4.,sat(dens*.85))*.8); fm=max(fm,smoothstep(.55,1.1,dens+vnoise(g*9.)*.4-.1)*.95);
      float crestF=sw.y*(.45+.9*fbm3(vec2(g.x*1.6,g.y*1.1-uT*.8))); fm=max(fm,smoothstep(.22,.62,crestF));
      float back=smoothstep(.25,.0,abs(bz))*sw.y; fm=max(fm,lace(g*vec2(1.2,.8),sat(back))*.7);
      vec3 fc=(uAmb*1.02+uSunC*(.62+.45*sat(dot(normalize(vec3(rn.x*3.,1.,rn.y*3.)),L))))*(.82+.22*vnoise(g*21.+uT*.3)); fc*=mix(vec3(1.),vec3(.80,.84,.82),uStorm);
      if(uNight>.01){float pl=pow(fbm3(g*vec2(.55,.9)+vec2(uT*.07,-uT*.11)),2.2)*2.6+lead*.75+sw.y*.55; fc=mix(fc,fc*.30+vec3(.02,.40,.56)*pl+vec3(.25,.75,.70)*pl*pl*.22,uNight*.94); float gw=mk.b; wc+=vec3(.04,.62,.75)*uNight*(gw*.95*(.4+vnoise(g*12.+uT))+sw.y*.55+pow(sat(sw.x/max(uSwell,.1)),2.)*.16)+vec3(.5,1.,1.)*uNight*step(.972,hash12(floor(g*26.)+floor(uT*3.)))*(gw*1.4+sw.y*.35+.05*smoothstep(8.,1.,edge))/(1.+px*40.);}
      wc=mix(wc,fc,sat(fm)); 
      if(uStorm>.05&&px<.05){vec2 rp=g*5.;vec2 rc=floor(rp);float ph=fract(uT*1.4+hash12(rc));float rr=length(fract(rp)-.5-(hash22(rc)-.5)*.5);wc+=uAmb*.35*smoothstep(.06,.0,abs(rr-ph*.42))*(1.-ph)*uStorm*step(.5,hash12(rc+floor(uT*1.4+hash12(rc))));}
      // thin shadow under the lip
      col*=1.-.35*smoothstep(-.2,.0,edge)*(1.-cover)*(1.-uStorm*.5);
      col=mix(col,wc,cover);
    }
    // shadows of gulls crossing at noon
    if(uProps.y>.01)for(int i=0;i<3;i++){float f=float(i);vec2 c=vec2(uCam.x+mod(uT*(.9+.16*f)+f*6.1,19.)-9.5,uCam.z-1.2+f*1.35+sin(uT*.25+f*2.)*1.1);vec2 q=(g-c)*(1.35+.15*f);q=mat2(.2,-.98,.98,.2)*q;float s=gull(q,.25+.25*sin(uT*3.+f*2.));col*=1.-.36*s*uProps.y;}
    col+=uFlash*vec3(.5,.56,.65)*.35*(.3+col);
    // air
    float fa=1.-exp(-T*(.0035+uFogD*.020)); vec3 fogc=mix(uFog,uHor,.5)+uSunC*pow(max(dot(rd,uSun),0.),6.)*.12*(1.-uStorm); col=mix(col,fogc,sat(fa));
    depth=sat(T/60.);
  } else { col=sky(rd,0.); depth=1.; T=1e4; }
  float ht; vec4 hh=heron(ro,rd,ht); if(ht<T){vec3 hc=litHeron(hh); hc=mix(hc,mix(uFog,uHor,.5),sat((1.-exp(-ht*(.0035+uFogD*.020)))*.9)); col=mix(col,hc,hh.a); depth=mix(depth,.02,hh.a);}
  // rain between us and it
  if(uStorm>.02){for(int i=0;i<3;i++){float f=float(i);vec2 q=n*vec2(11.+f*9.,1.1+f*.5);q.x+=q.y*(1.5+f*.6);q.y+=uT*(5.2+f*1.6);vec2 c=floor(q);float r=hash12(c+f*31.);vec2 l=fract(q);float s=smoothstep(.06,.0,abs(l.x-.5))*smoothstep(0.,.3,l.y)*smoothstep(1.,.5,l.y)*step(.62,r);col+=uAmb*s*uStorm*(.20-.045*f);}}
  o=vec4(max(col,0.),depth);
}`;

/* ------------------------------------------------------------------ rock pools, straight down */
export const poolFrag = /* glsl */`${common}
in vec2 vUv; layout(location=0) out vec4 o;
uniform vec2 uC; uniform float uW; uniform vec4 uPool[8]; uniform vec2 uPtr; uniform float uFoam,uFoamD; uniform float uPk;
const vec3 L=vec3(-.52,.70,-.49);
float poolD(vec2 p,out int id){float m=1e3;id=0;for(int i=0;i<8;i++){vec2 d=p-uPool[i].xy;if(abs(d.x)>3.||abs(d.y)>3.)continue;float a=uPool[i].w;d=mat2(cos(a),-sin(a),sin(a),cos(a))*d;d.y*=1.28;float r=length(d)-uPool[i].z;if(r<m){m=r;id=i;}}
  return m+(fbm3(p*1.35)-.45)*.62+(vnoise(p*4.2)-.5)*.10;}
float cracks(vec2 p){vec2 c=floor(p),f=fract(p);float m=1e3,m2=1e3;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(i,j);float q=length(g+hash22(c+g)-f);if(q<m){m2=m;m=q;}else if(q<m2)m2=q;}return m2-m;}
float rockH(vec2 p){ // height of bare rock, pools cut in
  int id;float d=poolD(p,id); vec2 w=p+vec2(fbm3(p*.8),fbm3(p*.8+30.))*1.1;
  float bed=fbm(w*vec2(.55,1.25)); float strat=abs(fract(bed*5.+w.y*.25)-.5)*2.;
  float h=bed*.85+strat*.10+(fbm3(p*6.)-.5)*.14; float ck=cracks(w*.85); float ckm=smoothstep(.45,.75,vnoise(p*.9+8.)); h-=.20*smoothstep(.07,.0,ck)*ckm; h-=.04*smoothstep(.10,.0,cracks(w*2.7))*(1.-ckm);
  float rim=smoothstep(.0,.42,d); h=mix(-.55-.75*smoothstep(0.,-1.,d)+(fbm3(p*3.)-.5)*.22,h,smoothstep(-.16,.12,d)); h-=.20*(1.-rim)*step(0.,d); return h;
}
vec4 over(vec4 a,vec4 b){return vec4(mix(a.rgb,b.rgb,b.a),max(a.a,b.a));}
void anemone(inout vec3 c,vec2 p,float r,float s,vec3 tip,vec3 stem,float open){
  float a=atan(p.y,p.x),q=length(p)/r; if(q>1.7)return; c*=1.-.45*smoothstep(1.55,.6,length(p-vec2(.10,.11)*r)/r);
  for(int k=0;k<3;k++){float f=float(k);float n=26.-f*5.;float ph=(a+f*.37+.10*sin(uT*.9+q*3.+f+s))/6.2832*n;float id=floor(ph);float x=fract(ph)-.5;float ln=(1.12-.2*f)*open*(.86+.28*hash11(id+s*9.+f*40.))+.04*sin(uT*1.3+id);
    float wd=.40*(1.-.55*q/ln);float m=smoothstep(wd,wd-.16,abs(x+.16*sin(q*7.+uT*1.2+id)))*smoothstep(ln,ln-.06,q)*smoothstep(.18,.26,q);float rd=1.-abs(x)/wd*.8;vec3 k3=mix(stem*(.55+.2*f),tip,smoothstep(.35,1.,q/ln));k3*=.55+.65*rd;k3+=tip*.5*smoothstep(ln-.15,ln-.04,q);c=mix(c,k3,m);c*=1.-.25*smoothstep(wd+.12,wd,abs(x))*(1.-m)*step(q,ln);}
  float d=smoothstep(.34,.28,q);vec3 dc=stem*(.7+.4*cos(a*18.)*.3)*(1.2-q*1.6);c=mix(c,dc,d);c=mix(c,stem*.25,smoothstep(.09,.03,length(p/r*vec2(1.,2.2))));
}
void star(inout vec3 c,vec2 p,float r,float an,vec3 col){
  float a=atan(p.y,p.x)+an;float q=length(p)/r;if(q>1.6)return;float seg=6.2832/5.;float b=mod(a+seg*.5,seg)-seg*.5;float bend=.14*sin(q*3.+floor((a+seg*.5)/seg)*2.1);b+=bend*q;vec2 u=vec2(cos(b),sin(b))*q;
  float w=mix(.27,.07,sat(u.x));float d=abs(u.y)-w;float m=smoothstep(.02,-.02,d)*smoothstep(1.02,.98,u.x);m=max(m,smoothstep(.3,.27,q));
  c*=1.-.5*smoothstep(1.25,.2,length(p-vec2(.08,.09)*r)/r)*(1.-m)*smoothstep(.22,.0,d);
  float hump=sqrt(sat(1.-pow(abs(u.y)/w,2.)));float bead=smoothstep(.35,.1,length(fract(vec2(u.x*11.,u.y*13.+.5))-.5));vec3 k=col*(.42+.62*hump)+vec3(1.,.8,.6)*bead*.22*hump;k*=1.-.25*smoothstep(.05,.0,abs(u.y));c=mix(c,k,m);
}
void urchin(inout vec3 c,vec2 p,float r,float s,vec3 col){float a=atan(p.y,p.x),q=length(p)/r;if(q>1.5)return;c*=1.-.6*smoothstep(1.35,.4,length(p-vec2(.12,.13)*r)/r);
  for(int k=0;k<3;k++){float n=34.-float(k)*7.;float ph=(a+float(k)*.5+.02*sin(uT+s))/6.2832*n;float id=floor(ph);float x=abs(fract(ph)-.5);float ln=(1.12-.25*float(k))*(.8+.4*hash11(id+s));float m=smoothstep(.34*(1.-q/ln)+.05,.0,x)*step(q,ln);c=mix(c,col*(.35+.9*q)+.10,m*.9);}
  float d=smoothstep(.5,.44,q);c=mix(c,col*(.30+.55*sat(1.-length(p/r+vec2(.2,.2)))),d);}
void fish(inout vec3 c,vec2 p,vec2 dir,float l,vec3 col,float ph){vec2 q=vec2(dot(p,dir),dot(p,vec2(-dir.y,dir.x)))/l;q.y+=.10*sin(q.x*5.-uT*9.+ph)*sat(.4-q.x);float w=.17*sqrt(sat(1.-pow(q.x*1.15-.1,2.)))*smoothstep(-.95,-.1,q.x);float tail=smoothstep(.02,-.02,abs(q.y)-(-q.x-.62)*.6)*step(-1.05,q.x)*step(q.x,-.62);float m=max(smoothstep(.03,-.01,abs(q.y)-w)*step(abs(q.x),1.),tail);vec3 k=mix(col,vec3(.9,.95,.9),smoothstep(.02,.12,abs(q.y)))*(.7+.4*sin(q.x*40.)*.2);k=mix(k,vec3(.05),smoothstep(.035,.02,length(vec2(q.x-.62,abs(q.y)-.07))));c=mix(c,k,m*.92);}
void shell(inout vec3 c,vec2 p,float r,vec3 col){float q=length(p*vec2(1.,1.12))/r;if(q>1.5)return;c*=1.-.45*smoothstep(1.4,.7,length(p-vec2(.2,.22)*r)/r);float a=atan(p.y,p.x);float rr=1.+.05*sin(a*17.);float m=smoothstep(rr,rr-.07,q);vec3 n=normalize(vec3(p.x/r,1.1-q,p.y/r));vec3 k=col*(.55+.25*sin(a*17.)+.2*sin(q*22.+sin(a*5.)))*(.35+.9*sat(dot(n,L)));k=mix(k,vec3(.93,.88,.8)*.8,smoothstep(.26,.1,q));c=mix(c,k,m);}

vec3 bedlife(vec2 p,int id,float d){
  vec2 q=p-uPool[id].xy; float r=uPool[id].z; float s=float(id);
  float gr=vnoise(p*9.); vec3 c=mix(vec3(.50,.43,.33),vec3(.30,.31,.24),fbm3(p*2.3+s)); 
  c=mix(c,vec3(.80,.46,.50),smoothstep(.50,.66,fbm3(p*1.9+s*3.+9.))*.85); c*=.72+.5*fbm3(p*13.);   // coralline crust
  // pebbles on the floor
  for(int k=0;k<2;k++){float sc=4.+5.*float(k);vec2 u=p*sc+s;vec2 cc=floor(u);vec2 h=hash22(cc);float rr=.22+.25*hash12(cc+4.);vec2 f=fract(u)-.5-(h-.5)*.4;f.y*=1.2;float l=length(f);if(hash12(cc+13.)<.55){c*=1.-.4*smoothstep(rr+.16,rr-.1,length(f-vec2(.1,.11)));vec3 pc=mix(vec3(.62,.58,.50),vec3(.25,.27,.30),hash12(cc+8.));pc=mix(pc,vec3(.70,.42,.34),step(.85,hash12(cc+2.)));c=mix(c,pc*(.45+.75*sat(1.-length(f+.10)/rr))*(.85+.3*vnoise(p*40.)),smoothstep(rr,rr-.05,l));}}
  // weed fringing the walls, breathing with the surge
  float wv=.10*sin(uT*.8+p.x*2.+p.y); vec2 wq=p+vec2(wv,wv*.5); float an=atan(q.y,q.x);
  float fr=vnoise(vec2(an*16.+fbm3(wq*3.)*3.,s*7.)); float w=smoothstep(-.52+fr*.40,-.12,d+.06*vnoise(wq*8.)); float bl=.5+.5*sin(an*95.+fbm3(wq*4.)*9.);
  vec3 wc=mix(vec3(.10,.22,.07),vec3(.45,.58,.14),bl*fr); if(id==2||id==5)wc=mix(vec3(.25,.05,.08),vec3(.68,.22,.24),bl*fr); c=mix(c,wc*(.6+.6*bl),w*.9);
  if(id==0){anemone(c,q-vec2(-.20,.06)*r,.46*r,1.,vec3(.98,.42,.62),vec3(.22,.52,.28),1.+uPk*0.);anemone(c,q-vec2(.42,-.28)*r,.30*r,2.,vec3(.98,.60,.70),vec3(.25,.50,.30),1.);anemone(c,q-vec2(.30,.36)*r,.22*r,3.,vec3(.95,.48,.62),vec3(.22,.45,.25),1.);}
  if(id==1){star(c,q-vec2(-.18,-.05)*r,.62*r,.4,vec3(.98,.42,.10));star(c,q-vec2(.50,.24)*r,.27*r,1.2,vec3(.55,.22,.50));urchin(c,q-vec2(.26,-.42)*r,.17*r,3.,vec3(.35,.14,.42));}
  if(id==2){urchin(c,q-vec2(-.32,-.12)*r,.34*r,1.,vec3(.46,.16,.52));urchin(c,q-vec2(.24,.16)*r,.40*r,2.,vec3(.32,.14,.50));urchin(c,q-vec2(-.04,-.46)*r,.22*r,5.,vec3(.62,.20,.42));urchin(c,q-vec2(-.22,.40)*r,.20*r,7.,vec3(.42,.18,.55));}
  if(id==3){anemone(c,q-vec2(.38,.30)*r,.26*r,6.,vec3(.75,.95,.55),vec3(.15,.38,.30),1.);for(int i=0;i<7;i++){float f=float(i);float t=uT*(.22+.02*f)+f*.55;vec2 cp=vec2(cos(t),sin(t)*.62)*r*(.34+.05*f);vec2 dr=normalize(vec2(-sin(t),cos(t)*.62));c*=1.-.35*smoothstep(.16,.02,length((q-cp-vec2(.10,.12))*vec2(1.,1.)));fish(c,q-cp,dr,.125*r+.01*f,mix(vec3(.16,.42,.48),vec3(.90,.62,.20),step(4.5,f)),f);}}
  if(id==4){for(int i=0;i<9;i++){float f=float(i);vec2 cp=(hash22(vec2(f,5.))-.5)*vec2(1.25,.95)*r;shell(c,q-cp,(.10+.11*hash11(f+3.))*r,mix(vec3(.86,.62,.42),vec3(.42,.50,.62),hash11(f*3.1)));}star(c,q-vec2(.1,.05)*r,.30*r,.9,vec3(.95,.72,.25));}
  if(id==5){anemone(c,q-vec2(-.30,.18)*r,.38*r,9.,vec3(1.,.78,.35),vec3(.50,.20,.12),1.);anemone(c,q-vec2(.34,-.14)*r,.42*r,8.,vec3(1.,.62,.30),vec3(.45,.14,.14),1.);}
  if(id==6){star(c,q-vec2(.18,.04)*r,.56*r,1.1,vec3(.42,.30,.72));anemone(c,q-vec2(-.44,-.12)*r,.26*r,12.,vec3(.60,.95,.90),vec3(.12,.35,.42),1.);shell(c,q-vec2(-.18,.42)*r,.14*r,vec3(.9,.7,.5));}
  if(id==7){for(int i=0;i<4;i++){float f=float(i);anemone(c,q-vec2(cos(f*1.6+.5),sin(f*1.6+.5)*.75)*r*.42,(.22+.05*f)*r,20.+f,mix(vec3(.98,.85,.9),vec3(.95,.3,.35),f/3.),vec3(.55,.18,.25),1.);}}
  return c;
}
void main(){
  vec2 n=(gl_FragCoord.xy-.5*uRes)/uRes.x*2.; vec2 p=uC+vec2(n.x,-n.y)*uW; float px=uW*2./uRes.x;
  int id; float d=poolD(p,id); float h=rockH(p); float e=.014; vec3 N=normalize(vec3(h-rockH(p+vec2(e,0.)),e*1.35,h-rockH(p+vec2(0.,e))));
  float wl=-.30; vec3 c;
  // dry rock
  float f1=fbm(p*2.1); vec3 rk=mix(vec3(.17,.165,.17),vec3(.40,.365,.33),f1*.9+h*.22); rk=mix(rk,vec3(.36,.30,.25),smoothstep(.5,.75,fbm3(p*.7+40.))*.5); rk*=.75+.5*vnoise(p*34.);
  float lich=smoothstep(.655,.70,fbm3(p*1.5+70.)*.8+.22*fbm3(p*9.))*smoothstep(.5,1.,d); rk=mix(rk,vec3(.66,.46,.17)*(.7+.5*vnoise(p*26.)),lich*.8);
  float lich2=smoothstep(.60,.65,fbm3(p*2.2+170.)*.8+.24*fbm3(p*11.))*smoothstep(.4,.9,d); rk=mix(rk,vec3(.50,.52,.47)*(.8+.3*vnoise(p*30.)),lich2*.6);
  float damp=smoothstep(.75,.05,d); rk*=mix(1.,.52,damp); rk=mix(rk,vec3(.08,.12,.05),smoothstep(.38,.05,d+.1*vnoise(p*7.))*.6);
  float ao=sat(.55+h*.75); float sh=1.;for(int i=1;i<4;i++){float s=float(i)*.07;sh=min(sh,1.-sat((rockH(p+normalize(L.xz)*s)-h-s*1.0)*5.));}
  float dif=sat(dot(N,L)); c=rk*(vec3(.42,.50,.60)*ao+vec3(1.75,1.42,1.05)*dif*sh);
  vec3 H=normalize(L+vec3(0,1,0)); c+=vec3(1.,.93,.8)*pow(sat(dot(N,H)),50.)*damp*.5*sh;
  // barnacles and mussels near the rim
  for(int k=0;k<2;k++){float sc=k==0?11.:19.;vec2 u=(p+(vec2(fbm3(p*1.9),fbm3(p*1.9+50.))-.5)*.35)*sc;vec2 cc=floor(u);vec2 hh=hash22(cc+float(k)*9.);float want=smoothstep(.75,.12,d)*smoothstep(.40,.58,fbm3(p*1.8+12.));if(hash12(cc+2.)<want*.95&&d>.02){vec2 f=fract(u)-.5-(hh-.5)*.5;float l=length(f);float rr=.17+.24*hh.x*hh.y+.06*hh.x;c*=1.-.5*smoothstep(rr+.2,rr-.05,length(f-vec2(.12,.12)));float a=atan(f.y,f.x);float m=smoothstep(rr,rr-.05,l*(1.+.07*sin(a*7.+hh.x*9.)));float lit=.55+.6*dot(normalize(f+1e-4),normalize(L.xz))*smoothstep(0.,rr,l);vec3 bc=vec3(.86,.82,.74)*(.55+.5*lit)*(.85+.15*sin(a*12.));bc=mix(bc,vec3(.10,.09,.08),smoothstep(rr*.42,rr*.30,length(f*vec2(1.,1.5))));c=mix(c,bc,m);}}
  // ---------------- water in the pool
  float in_=smoothstep(.012,-.012,h-wl);
  if(in_>0.){
    float dep=wl-h; vec2 rip=vec2(0.); vec2 pp=p-uPtr; float pr=length(pp); rip+=normalize(pp+1e-4)*sin(pr*17.-uT*7.)*exp(-pr*2.6)*.055*uPk;
    rip+=vec2(vnoise(p*3.1+uT*.35)-vnoise(p*3.1+vec2(7.,uT*.4)),vnoise(p*2.9-uT*.3)-vnoise(p*3.3+vec2(uT*.33,19.)))*.055; rip+=(vec2(vnoise(p*9.+uT*.8),vnoise(p*9.-uT*.8+5.))-.5)*.012;
    vec2 b=p+rip*(.6+dep*1.8)+vec2(.0,.0); int id2; float db=poolD(b,id2); vec3 bed=bedlife(b,id,min(d,db));
    float hb=rockH(b); float occ=sat(.35+smoothstep(.0,-.55,db)*.8); float bsh=1.-.6*smoothstep(-.5,-.05,poolD(b+L.xz*.28,id2));
    float c1=vnoise(b*4.4+vec2(uT*.45,0.))-vnoise(b*4.4+vec2(8.,uT*.4)),c2=vnoise(b*6.2-vec2(0.,uT*.5))-vnoise(b*6.2+vec2(uT*.36,14.)); float cau=pow(1.-abs(c1),11.)+.6*pow(1.-abs(c2),13.);
    vec3 w=bed*(vec3(.50,.55,.58)*occ+vec3(1.45,1.25,1.0)*bsh*(.50+.95*cau)); w*=exp(-dep*vec3(.50,.17,.16)); w+=vec3(.0,.055,.075)*(1.-exp(-dep*.9));
    vec3 nw=normalize(vec3(rip.x*6.,1.,rip.y*6.)); float skyp=fbm3(p*.5+nw.xz*1.4+vec2(uT*.02,0.)); w=mix(w,mix(vec3(.45,.66,.80),vec3(.98,.95,.90),smoothstep(.40,.72,skyp)),.10+.16*smoothstep(.45,.7,skyp)+sat(length(rip)*1.1));
    float gl=pow(sat(dot(normalize(nw+vec3(.0,0.,0.)),normalize(vec3(-.13,1.,-.12)))),900.)*smoothstep(.04,.09,length(rip)); w+=vec3(1.,.95,.85)*gl*.9;
    float mn=smoothstep(.05,.0,dep); w=mix(w,w*1.2+.10,mn*.8);   // meniscus
    c=mix(c,w,in_);
  }
  // the sea comes over the lip: the cut between scenes
  if(uFoam>.001){float y=n.y*uRes.x/uRes.y; float s=(y*uFoamD+1.)*.5; float fr=uFoam*1.5-.2+(fbm3(p*vec2(.8,.5)+3.)-.5)*.35; float cv=smoothstep(-.01,.03,fr-s); float lead=smoothstep(.16,.0,fr-s)*cv; float dens=sat(lead*1.3+.38+.75*smoothstep(.5,1.,uFoam)); float fm=max(lace(p*2.1+uT*.06,dens),lace(p*6.+uT*.1,dens*.9)*.8); fm=max(fm,smoothstep(.86,1.,uFoam)); vec3 wa=mix(c*vec3(.45,.8,.82)+vec3(.02,.10,.12),vec3(.30,.58,.60),.45); wa=mix(wa,vec3(.93,.96,.93)*(.86+.2*vnoise(p*15.+uT*.4)),fm); c*=1.-.4*smoothstep(-.10,.0,fr-s)*(1.-cv); c=mix(c,wa,cv);}
  o=vec4(c,0.);
}`;

/* ------------------------------------------------------------------ the brush */
export const paintFrag = /* glsl */`${common}
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform float uPaint,uWhite,uVig,uDark;
void main(){
  vec2 px=1./uRes; vec4 c0=texture(uTex,vUv); float k=uPaint*smoothstep(.06,.55,c0.a); vec3 col=c0.rgb;
  if(k>.02){ // Kuwahara: pick the calmest of eight wedges, so far things fall into strokes
    float R=3.4*uRes.y/1000.; vec3 best=vec3(0.);float tot=0.;
    for(int s=0;s<8;s++){float a=float(s)*.7854;vec3 m=vec3(0.),q=vec3(0.);float n=0.;for(int i=1;i<=3;i++)for(int j=-1;j<=1;j++){float b=a+float(j)*.30;vec2 u=vec2(cos(b)*1.5,sin(b)*.8)*R*float(i)*.5;vec3 t=texture(uTex,vUv+u*px).rgb;t=min(t,vec3(1.6));m+=t;q+=t*t;n+=1.;}m/=n;q=abs(q/n-m*m);float w=1./(1.+pow((q.r+q.g+q.b)*900.,4.));w+=1e-5;best+=m*w;tot+=w;}
    vec3 pt=best/tot; float br=fbm3(vec2(gl_FragCoord.x*.018,gl_FragCoord.y*.09))-.45; pt*=1.+br*.10; col=mix(col,pt,sat(k*1.4));
  }
  float tooth=vnoise(gl_FragCoord.xy*.75)-.5; col*=1.+tooth*.035;
  col=col/(1.+max(col-.82,0.)*.55); col=pow(sat3(col),vec3(1.));
  vec2 q=vUv-.5; col*=1.-dot(q,q)*uVig; if(uWhite>.001){vec2 q2=gl_FragCoord.xy/uRes.y;float fr=uWhite*1.45-.22+(fbm3(vec2(q2.x*2.6,uT*.15))-.5)*.5-vUv.y;float cv=smoothstep(-.008,.016,fr);float ld=smoothstep(.16,.0,fr);float dn=sat(ld*1.3+.42+.7*smoothstep(.7,1.,uWhite));vec2 fp=q2*9.+vec2(0.,-uWhite*3.);float fm=max(lace(fp,dn),lace(fp*2.7+uT*.1,dn*.9)*.8);fm=max(fm,smoothstep(.86,1.,uWhite));vec3 lum=mix(vec3(1.),vec3(.80,.85,.84),uDark);col*=1.-.4*smoothstep(-.08,0.,fr)*(1.-cv);col=mix(col,mix(mix(vec3(.10,.42,.46),col,.2),vec3(.95,.965,.945)*(.88+.16*vnoise(q2*60.)),fm)*lum,cv);}
  col+=(hash12(gl_FragCoord.xy+fract(uT)*61.)-.5)*.014; o=vec4(col,1.);
}`.replace('void main(){', 'vec3 sat3(vec3 c){return clamp(c,0.,1.);}\nvoid main(){');
