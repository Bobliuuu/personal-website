import { noise } from '/shared/glsl.js';
export const vert = `out vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
/* Null geodesics around a Schwarzschild hole, rs = 1. Everything you see is found by following light backwards. */
export const holeFrag = /* glsl */`precision highp float;
${noise}
in vec2 vUv; out vec4 o;
uniform vec2 uRes; uniform float uT,uTan,uRel,uBand,uBandPhi,uName,uGlow,uInner; uniform vec3 uCam,uR,uU,uF; uniform sampler2D uTxBand,uTxName; uniform vec4 uFlare[6]; uniform vec4 uNameR; uniform int uSteps;
float sat(float x){return clamp(x,0.,1.);}
float f3(vec3 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vnoise(p);p=p.yzx*2.11+vec3(7.1,3.2,9.7);a*=.5;}return s;}
/* ---- sky: combed marble in bottle green, bone and a little coral ---- */
vec3 sky(vec3 d){
  vec3 q=d*1.55; vec3 w=vec3(f3(q+3.),f3(q.yzx+11.),f3(q.zxy+23.)); vec3 p=q+(w-.45)*2.3;
  float a=f3(p*1.25+uT*.004); float v=sin((p.y*2.6+a*7.5+p.x*1.1)*1.9)*.5+.5; float fine=sin((p.y*2.6+a*7.5+p.x*1.1)*15.2+f3(p*5.)*5.)*.5+.5;
  float den=smoothstep(.32,.70,f3(q*.9+40.)); 
  vec3 c=mix(vec3(.006,.020,.020),vec3(.012,.062,.056),a*1.2); c=mix(c,vec3(.028,.145,.120),pow(v,3.)*den*.9); c+=vec3(.26,.30,.22)*pow(v,18.)*den*(.10+.35*fine*fine)*.55; c+=vec3(.44,.13,.085)*pow(1.-v,11.)*den*(.12+.25*fine)*.7; c*=.55+.75*den;
  for(int k=0;k<2;k++){float s=k==0?52.:118.;vec3 u=d*s;vec3 i=floor(u);vec3 h=hash33(i);float r=length(fract(u)-.2-.6*h);float b=hash13(i+5.);float m=step(k==0?.955:.975,b);c+=m*mix(vec3(1.,.93,.78),mix(vec3(1.,.55,.38),vec3(.62,1.,.88),step(.5,h.y)),.55*h.x)*smoothstep(.17,.0,r)*(.25+2.2*pow(h.z,6.));}
  return c;
}
/* ---- disc ---- */
float streak(float r,float ph,float t){ // filaments carried round, sheared, quietly reborn
  float s=0.,W=0.;for(int k=0;k<2;k++){float u=fract(t/26.+float(k)*.5);float w=1.-abs(u*2.-1.);float an=ph-(u-.5)*26.*1.15*pow(r,-1.5)*2.2;vec2 q=vec2(cos(an),sin(an));
    vec3 p=vec3(q*(1.6+r*.42),r*3.1+float(k)*9.); float n=vnoise(p*vec3(1.4,1.4,1.))*.42+vnoise(p*vec3(2.6,2.6,3.2)+4.)*.27+vnoise(p*vec3(4.8,4.8,8.)+9.)*.19+vnoise(p*vec3(9.,9.,19.)+2.)*.12;
    if(uRel>.01)n+=uRel*((vnoise(p*vec3(26.,26.,46.))-.5)*.14+(vnoise(p*vec3(64.,64.,110.))-.5)*.08);
    s+=n*w;W+=w;}return s/W;
}
float sheet(vec3 p){if(uRel<.01)return 0.;float r=length(p.xz);float ph=atan(p.z,p.x)-uT*.06;vec3 q=vec3(cos(ph)*(2.+r*.7),sin(ph)*(2.+r*.7),r*2.4);return uRel*.20*(vnoise(q*1.3)-.5+.45*(vnoise(q*3.1+5.)-.5));}
vec4 disc(vec3 p,vec3 v){
  float r=length(p.xz); if(r<2.55||r>12.5)return vec4(0.); float ph=atan(p.z,p.x); float n=streak(r,ph,uT);
  float ed=smoothstep(2.6,3.05,r)*smoothstep(12.4,7.5,r); float gap=1.-.55*smoothstep(.16,.0,abs(r-6.1-.25*sin(ph*2.+uT*.1)))-.35*smoothstep(.10,.0,abs(r-8.6));
  float d=smoothstep(.22,.78,n+.10*(1.-r/12.))*ed*gap; 
  float beta=sqrt(.5/max(r-1.,.5))*.92; vec3 tv=normalize(vec3(-p.z,0.,p.x)); float mu=dot(tv,-normalize(v)); float g=sqrt(max(1.-1.5/r,.05))*sqrt(1.-beta*beta)/(1.-beta*mu);
  float heat=pow(3.1/r,.95)*g*(1.+uRel*(.42+.75*(n-.45))); vec3 c=mix(vec3(.20,.012,.030),vec3(.86,.13,.075),smoothstep(.18,.46,heat)); c=mix(c,vec3(1.,.48,.24),smoothstep(.40,.72,heat)); c=mix(c,vec3(1.,.90,.70),smoothstep(.62,1.02,heat)); c=mix(c,vec3(.93,1.,.95),smoothstep(1.1,1.7,heat));
  float I=pow(g,3.)*pow(3.2/r,1.25)*(.10+2.4*pow(d,1.7))*(1.+uRel*1.1); 
  for(int i=0;i<6;i++){vec4 f=uFlare[i];if(f.w<=0.)continue;float age=f.z;float om=1.15*pow(r,-1.5)*.55,o0=1.15*pow(f.x,-1.5)*.55;float dp=ph-(f.y+om*age*2.2);dp=atan(sin(dp),cos(dp));float wd=.10+age*.03+uRel*-.04;float a=exp(-pow((r-f.x)/(.30+age*.02),2.)-dp*dp/(wd*wd));I+=a*f.w*2.6*(.4+d);c=mix(c,vec3(.80,1.,.92),sat(a*f.w));}
  return vec4(c*I*1.25,sat(d*1.18*ed+.10*ed));
}
void main(){
  vec2 n=(gl_FragCoord.xy-.5*uRes)/uRes.y*2.; vec3 d0=normalize(uF+(uR*n.x+uU*n.y)*uTan); vec3 p=uCam; float r=length(p); vec3 er=p/r;
  // what a hovering observer calls an angle, in Schwarzschild coordinates
  float ca=dot(d0,er); vec3 tg=d0-er*ca; vec3 v=er*ca+tg/sqrt(max(1.-1./r,2e-4)); 
  vec3 hv=cross(p,v); float h2=dot(hv,hv); vec3 col=vec3(0.); float tr=1.; bool fell=false; float minr=r; float jit=hash12(gl_FragCoord.xy)*.5+.75;
  float sh=p.y-sheet(p);
  for(int i=0;i<uSteps;i++){
    float r2=dot(p,p); r=sqrt(r2); minr=min(minr,r);
    if(r<1.002&&dot(v,p)<0.){fell=true;break;} if(r>46.&&dot(v,p)>0.)break; 
    float st=clamp((r-.92)*.17,.012,2.4); if(abs(p.y)<1.4&&r<13.5&&r>2.2)st=min(st,max(.10,abs(p.y)*.55+.06+(r>8.?.05:0.))*(uRel>.01?.62:1.)); if(uRel>.01&&abs(p.y)<.30&&r<13.)st=min(st,.075+.02*float(i)*.1); if(i==0)st*=jit;
    float sp=length(v); st/=max(1.,sp*.75);
    vec3 a=-1.5*h2*p/(r2*r2*r); vec3 vh=v+a*st*.5; vec3 np=p+vh*st; float nr2=dot(np,np); float nr=sqrt(nr2); v=vh-1.5*h2*np/(nr2*nr2*nr)*st*.5;
    // the sheet
    float ns=np.y-((abs(np.y)<.3)?sheet(np):0.);
    if(sh*ns<0.&&tr>.01){float k=sh/(sh-ns);vec3 q=mix(p,np,k);vec4 dd=disc(q,v);col+=tr*dd.rgb*dd.a;tr*=1.-dd.a*.93;}
    sh=ns;
    // the ring of names
    if(uBand>.001){float a0=length(p.xz),a1=length(np.xz);if((a0-21.)*(a1-21.)<0.){float k=(21.-a0)/(a1-a0);vec3 q=mix(p,np,k);float vv=q.y/4.4+.5;if(vv>0.&&vv<1.){float u=atan(q.x,-q.z)/6.2831853+uBandPhi;vec4 t=textureLod(uTxBand,vec2(u,vv),.6+.0*u);float m=t.r*uBand*tr;col+=m*vec3(.96,.90,.76)*.80;tr*=1.-t.r*uBand*.9;}}}
    if(uName>.001&&(p.z-uNameR.z)*(np.z-uNameR.z)<0.){float k=(uNameR.z-p.z)/(np.z-p.z);vec3 q=mix(p,np,k);vec2 u=(q.xy-uNameR.xy)/vec2(uNameR.w,uNameR.w*.25)+.5;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){float t=textureLod(uTxName,u,1.1).r*uName;col+=tr*t*vec3(1.,.945,.82)*.94;tr*=1.-t*.95;}}
    p=np; if(tr<.01)break;
  }
  if(!fell&&tr>.01&&minr>0.){col+=tr*sky(normalize(v));}
  // faint warmth along the photon ring
  col*=uGlow; o=vec4(col,1.);
}`;
export const downFrag = `precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uThr;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 d=vec2(i%2,i/2)*2.-1.;c+=texture(uTex,vUv+d*uPx).rgb;}c*=.25;c=max(c-uThr,0.);o=vec4(c,1.);}`;
export const upFrag = `precision highp float;in vec2 vUv;out vec4 o;uniform sampler2D uTex,uAdd;uniform vec2 uPx;void main(){vec3 c=vec3(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)c+=texture(uTex,vUv+vec2(i,j)*uPx).rgb*(i==0?2.:1.)*(j==0?2.:1.);o=vec4(c/16.*.82+texture(uAdd,vUv).rgb,1.);}`;
export const gradeFrag = /* glsl */`precision highp float;${noise}in vec2 vUv;out vec4 o;uniform sampler2D uTex,uBloom;uniform vec2 uRes,uPx;uniform float uT,uWhite,uB,uIris;
void main(){vec2 q=vUv-.5;vec3 c=texture(uTex,vUv).rgb;vec3 s=(texture(uTex,vUv+vec2(uPx.x,0.)).rgb+texture(uTex,vUv-vec2(uPx.x,0.)).rgb+texture(uTex,vUv+vec2(0.,uPx.y)).rgb+texture(uTex,vUv-vec2(0.,uPx.y)).rgb)*.25;c=max(c+(c-s)*.35,0.);
 c+=texture(uBloom,vUv).rgb*uB; c=1.-exp(-c*1.25); c=pow(c,vec3(1./2.2)); c=mix(c,c*c*(3.-2.*c),.35); c*=1.-dot(q,q)*.55; c+=(hash12(gl_FragCoord.xy+fract(uT)*57.)-.5)*.022; c=mix(c,vec3(.955,.965,.95),uWhite); o=vec4(c,1.);}`;
