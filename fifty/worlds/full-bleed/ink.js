// The printing press: two G-buffers in, one inked page out. Outlines, screentone, speed lines, skies and rain are all decided per pixel.
import { noise } from '/shared/glsl.js';
export const MAXP = 12;
export const BG = { blank: 0, tone: 1, radial: 2, lines: 3, sky: 4, night: 5, goldrays: 6, blackrays: 7, plan: 8, storm: 9, gold: 10, sunset: 11 };
export const objVert = fig => /* glsl */`
${fig ? `in vec4 aI,aW; uniform mat4 uB[15]; uniform vec2 uHand; uniform float uFlat;` : ''}
in vec2 aT; ${fig ? '' : 'in float aG;'}
uniform float uT12,uWind; uniform vec3 uLight; uniform int uShadow;
out vec3 vN,vR,vW; out float vZ,vTone,vId,vGold,vVar; ${fig ? '' : 'out vec2 vUv;'}
void main(){
 vec3 p=position,n=normal; vR=position; vVar=0.; vGold=0.; vec4 w;
 ${fig ? /* glsl */`
 float part=aT.x,var=aT.y; vId=part; vTone=1.;
 if(part>5.5&&part<7.5){float k=part>6.5?clamp((-p.z-.12)*4.,0.,1.5):smoothstep(.12,.26,length(p-vec3(0.,.03,-.01)));float f=uT12*9.+p.x*14.+p.y*9.;p+=vec3(sin(f)*.5,cos(f*.8+p.z*18.)*.6,sin(f*1.3)*.2)*k*(part>6.5?.05:.016)*uWind;}
 mat4 m=uB[int(aI.x)]*aW.x; if(aW.y>0.)m+=uB[int(aI.y)]*aW.y; if(aW.z>0.)m+=uB[int(aI.z)]*aW.z; if(aW.w>0.)m+=uB[int(aI.w)]*aW.w;
 w=m*vec4(p,1.); vN=mat3(m)*n; if(var>0.&&var!=uHand.x&&var!=uHand.y+10.)w=vec4(0.,-99.,0.,1.);`
  : /* glsl */`vUv=uv; vTone=aT.x; vId=aT.y; vGold=aG; mat4 im=modelMatrix;
 #ifdef USE_INSTANCING
 im=im*instanceMatrix;
 #endif
 w=im*vec4(p,1.); vN=mat3(im)*n;`}
 if(uShadow==1){vec3 L=normalize(uLight);w.xyz-=L*(w.y/max(L.y,.25));w.y=.004;vN=vec3(0.,1.,0.);}
 vW=w.xyz; vec4 v=viewMatrix*w; vZ=-v.z; gl_Position=projectionMatrix*v;
}`;
export const objFrag = fig => /* glsl */`
precision highp float; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1;
in vec3 vN,vR,vW; in float vZ,vTone,vId,vGold,vVar; ${fig ? 'uniform sampler2D uFace; uniform vec4 uCell; uniform float uTeam;' : 'in vec2 vUv; uniform sampler2D uTex; uniform int uKind;'}
uniform vec3 uPoly[8]; uniform int uPn; uniform float uPid,uBrk; uniform vec3 uLight; uniform int uShadow; uniform float uFlatTone;
${noise}
void main(){
 if(uBrk<.5)for(int i=0;i<uPn;i++)if(dot(uPoly[i],vec3(gl_FragCoord.xy,1.))<0.)discard;
 float tone=vTone,id=vId,gold=vGold,ink=0.; vec3 n=normalize(vN); if(uShadow==0&&dot(n,cameraPosition-vW)<0.)n=-n; float lit=dot(n,normalize(uLight))*.5+.5;
 ${fig ? /* glsl */`
 int p=int(vId+.5); float ax=abs(vR.x); bool dark=uTeam<.5;
 if(p==2){ tone=dark?.08:.97; float s=ax; if(s>.292&&s<.325)tone=dark?1.:.1; if(s>.272&&s<.284)tone=dark?1.:.1;
   float d=vR.y+vR.x*.42; if(s<.2&&d>1.205&&d<1.25){tone=dark?1.:.1;} if(s<.2&&d>1.262&&d<1.278){tone=dark?1.:.1; gold=dark?1.:0.;} if(vR.y<.83)tone=dark?1.:.1; }
 else if(p==3){ tone=dark?.1:.16; if(ax>.185+(.9-vR.y)*.06&&abs(vR.z)<.03)tone=1.; }
 else if(p==4){ if(vR.y<.36){tone=dark?.08:.97; if(vR.y>.3&&vR.y<.325)tone=dark?1.:.1; if(vR.y>.265&&vR.y<.285){tone=dark?1.:.1;gold=dark?1.:0.;} id=11.;} }
 else if(p==5){ tone=.97; if(vR.z<.02&&vR.y>-.02)tone=dark?.1:.97; float l=abs(fract(vR.z*38.)-.5); if(vR.z>.0&&vR.z<.085&&abs(vR.x)<.026&&vR.y>-.02&&l<.16)ink=1.; if(vR.y<-.052)tone=.3; }
 else if(p==6){ tone=.05; }
 else if(p==7){ tone=.8; gold=dark?1.:0.; if(!dark)tone=.97; }
 else if(p==8){ if(vR.z>.018){ vec2 u=(vR.xy-vec2(-.085,-.135))/vec2(.17,.2); if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.){ vec4 f=texture(uFace,uCell.xy+u*uCell.zw); if(f.a>.5){tone=f.r; if(f.r<.25)ink=1.; if(f.r>.75){lit=1.;}} } } }
 else if(p==10){ tone=.28; }
 if(uShadow==1){ id=19.; tone=.06; lit=1.; gold=0.; ink=0.; n=vec3(0.,1.,0.); }`
  : /* glsl */`
 if(uKind==1){ vec4 f=texture(uTex,vUv); if(f.a<.5)discard; tone=f.r; lit=1.; gold=gold*step(.5,f.r)*step(f.r,1.1); }
 if(uKind==2){ // field: mown stripes, chalk
   vec2 q=vW.xz; float l=0.; l=max(l,1.-step(.06,abs(abs(q.x)-18.5))); l=max(l,(1.-step(.06,abs(q.y)))*step(abs(q.x),18.5)); l=max(l,(1.-step(.06,abs(abs(q.y+32.)-50.)))*step(abs(q.x),18.5)); l=max(l,(1.-step(.06,abs(q.y+64.)))*step(abs(q.x),18.5));
   tone=mix(.80,.9,step(.5,fract(q.y/9.+.05))); float b=fbm(q*1.7); tone-=.13*smoothstep(.55,.62,b); tone=mix(tone,1.,l*smoothstep(.18,.3,vnoise(q*9.))); if(l>.5)id=21.; lit=1.; }
 if(uKind==3){ // water
   tone=.5+.5*step(.1,sin(vW.x*3.+vW.z*9.)); lit=1.; }
 if(uShadow==1){ id=19.; tone=.06; lit=1.; gold=0.; }`}
 if(uFlatTone>=0.)tone=uFlatTone;
 vec3 vn=normalize((viewMatrix*vec4(n,0.)).xyz);
 o0=vec4(vn.xy,vZ,uPid*64.+uBrk*32.+id); o1=vec4(tone,lit,gold,ink);
}`;
export const fillFrag = /* glsl */`precision highp float; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; uniform vec3 uPoly[8]; uniform int uPn; uniform float uPid;
void main(){for(int i=0;i<uPn;i++)if(dot(uPoly[i],vec3(gl_FragCoord.xy,1.))<0.)discard; o0=vec4(0.,0.,1e4,uPid*64.); o1=vec4(1.,1.,0.,0.);}`;
export const quadVert = `out vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`;
export const inkFrag = /* glsl */`
precision highp float; precision highp sampler2D; out vec4 oC; in vec2 vUv;
uniform sampler2D tA,tB; uniform vec2 uR; uniform float uS,uT12,uPaper;
uniform vec4 P0[${MAXP}],P1[${MAXP}],P2[${MAXP}],BB[${MAXP}];
${noise}
#define PI 3.14159265
const vec3 INK=vec3(.066,.06,.075), GOLD=vec3(.98,.715,.07);
float aa; // one device pixel in css px
float dots(float d,vec2 p){ if(d<.015)return 0.; if(d>.985)return 1.; const float per=4.6; vec2 g=mat2(.7071,.7071,-.7071,.7071)*p/per; float e=aa/per*.8; if(d>.5){float r=sqrt((1.-d)/PI);return 1.-(1.-smoothstep(r-e,r+e,length(fract(g+.5)-.5)));} float r=sqrt(d/PI); return 1.-smoothstep(r-e,r+e,length(fract(g)-.5)); }
float hatch(float d,vec2 p,float a){ vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p; q.y+=(vnoise(q*vec2(.02,.12))-.5)*2.4; float per=4.4,w=d*.5*(.55+.8*vnoise(q*vec2(.045,.23)+7.)); float u=abs(fract(q.y/per)-.5); float e=aa/per; return 1.-smoothstep(w-e,w+e,u); }
float radial(vec2 p,vec2 f,float R,float n0,float seed,float inner){ vec2 d=p-f; float r=length(d)+1e-3,a=atan(d.y,d.x)/(2.*PI)+.5,c=0.; for(int i=0;i<3;i++){float n=floor(n0*(1.+float(i)*.83)),k=floor(a*n);float h=hash12(vec2(k,seed+float(i)*7.)),h2=hash12(vec2(k+31.,seed+float(i)*3.));float r0=R*inner*(.75+.9*h*h);float w=(.06+.42*h2*h2)*smoothstep(r0,r0+R*1.1,r);float u=abs(fract(a*n)-.5-(h-.5)*.4);float e=aa*n/(2.*PI*r);c=max(c,(1.-smoothstep(w-e,w+e,u))*step(r0,r)*step(.18,h2));} return c; }
float streaks(vec2 p,float a,float per,float seed){ vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*p; float c=0.; for(int i=0;i<3;i++){float s=per*(1.+float(i)*.7),k=floor(q.y/s);float h=hash12(vec2(k,seed+float(i)*5.)),h2=hash12(vec2(k+9.,seed+float(i)*9.));float L=420.+700.*h,x=q.x+h*4000.+uT12*(900.+700.*h2);float j=floor(x/L),t=fract(x/L);float on=step(.45,hash12(vec2(j,k+seed)));float w=.34*h2*smoothstep(0.,.08,t)*pow(1.-t,.7);float u=abs(fract(q.y/s)-.5);float e=aa/s;c=max(c,on*(1.-smoothstep(w-e,w+e,u))*step(.01,w));} return c; }
float puff(vec2 p){ float d=1e3; return d; }
// cumulus: union of lobes on a flat base; returns signed distance-ish, and a second value for the inner modelling line
float cloud(vec2 p,float seed){ float d=1e3; for(int i=0;i<9;i++){float h=hash12(vec2(float(i),seed)),g=hash12(vec2(float(i)+20.,seed));float x=(float(i)/8.-.5)*2.;vec2 c=vec2(x*1.0+(h-.5)*.2,(1.-x*x)*(.28+.34*g));float r=.2+.2*h*(1.-.6*abs(x));d=min(d,length(p-c)-r-.018*sin(atan(p.y-c.y,p.x-c.x)*7.+g*20.));} return max(d,-p.y-.02+.03*sin(p.x*9.)); }
int grp(int o){ return o==8||o==9?1:o==11?4:o; }
void main(){
 vec2 fc=gl_FragCoord.xy; aa=1./uS; vec2 css=fc/uS; vec2 wob=(vec2(vnoise(css*.11+floor(uT12*8.)*3.7),vnoise(css*.11+50.+floor(uT12*8.)*5.1))-.5)*.9*uS;
 ivec2 R=ivec2(uR)-1; ivec2 c=clamp(ivec2(fc+wob*.7),ivec2(0),R); vec4 a=texelFetch(tA,c,0),b=texelFetch(tB,c,0);
 int code=int(a.w+.5),pid=code/64; bool brk=(code%64)>=32; int obj=code%32;
 { vec4 a0=texelFetch(tA,ivec2(fc),0); int c0=int(a0.w+.5); if(c0/64!=pid){ a=a0; b=texelFetch(tB,ivec2(fc),0); code=c0; pid=code/64; brk=(code%64)>=32; obj=code%32; c=ivec2(fc);} }
 float grain=vnoise(css*1.7)*.5+vnoise(css*.35)*.5; vec3 paper=vec3(.972,.968,.952)-(grain-.5)*.03; 
 if(pid==0&&uPaper>.5){ paper=INK+ (grain-.5)*.02; }
 vec3 col=paper; vec4 p0=P0[0],p1=P1[0],p2=P2[0]; vec4 bb=vec4(0.,0.,uR); if(pid>0){p0=P0[pid-1];p1=P1[pid-1];p2=P2[pid-1];bb=BB[pid-1];}
 vec2 uv=(fc-bb.xy)/(bb.zw-bb.xy); float H=(bb.w-bb.y)/uS,Wd=(bb.z-bb.x)/uS; int mode=int(p0.x+.5); float seed=p0.y; vec2 foc=(bb.xy+p0.zw*(bb.zw-bb.xy))/uS;
 float n1=vnoise(css*.05),n2=vnoise(css*.21+9.);
 float rr=p1.w*1.5-((uv.x*.35+(1.-uv.y)*.15)+n1*.14-.14); if(p1.w>=1.)rr=1.5; if(p1.w<=0.)rr=0.;
 float st=rr; if(mode==8){ st=min(rr,uv.x<.30+n2*.02?.3:uv.x<.56+n2*.03?.52:1.5); }
 // --- edges
 float line=0.,white=0.,bord=0.; float lw=p1.x*(.55+.95*vnoise(css*.028+seed)); float nz=sqrt(max(0.,1.-dot(a.xy,a.xy))); bool darkC=b.x<.2&&b.w<.5&&obj>0&&b.z<.5;
 for(int r=0;r<4;r++){ float rad=(r==0?.55:r==1?1.1:r==2?1.75:2.5); float cov=1.-smoothstep(lw-.45,lw+.35,rad); float bc=1.-smoothstep(1.9,2.6,rad); if(cov<=0.&&bc<=0.)continue;
  for(int k=0;k<8;k++){ float an=(float(k)+float(r)*.5)*PI/4.; ivec2 q=clamp(c+ivec2(round(vec2(cos(an),sin(an))*rad*uS)),ivec2(0),R); vec4 s=texelFetch(tA,q,0); int sc=int(s.w+.5),sp=sc/64; bool sb=(sc%64)>=32; int so=sc%32;
   if(sp!=pid){ if(brk||sb)line=max(line,cov); else bord=max(bord,bc); continue; }
   float e=0.; if(grp(so)!=grp(obj)){ e=1.; if((obj==19||so==19)&&(obj>=19&&so>=19))e=0.; if((obj==21||so==21)&&(obj>=19&&so>=19))e=0.; if((obj==22||so==22)&&(obj>=19&&so>=19))e=.0; }
   else if(obj>0&&obj<19||obj>22){ float th=.022+min(a.z,s.z)*.0028*rad/max(nz,.1); if(abs(a.z-s.z)>th)e=1.; else { float sz=sqrt(max(0.,1.-dot(s.xy,s.xy))); if(dot(vec3(a.xy,nz),vec3(s.xy,sz))<.5)e=.62; } }
   if(e>0.){ vec4 sbv=texelFetch(tB,q,0); bool dk=darkC&&(sbv.x<.2&&so>0&&sbv.z<.5||so==19); if(dk)white=max(white,cov*step(rad,1.3)*e); else line=max(line,cov*e); } } }
 // --- fills
 float cov=0.; bool isGold=false; float L=b.y+(n2-.5)*.05+(n1-.5)*.03;
 int shade=int(p1.y+.5);
 if(pid>0){
  if(obj==0){
   if(mode==1){ cov=dots(clamp(mix(p1.z,p2.z,uv.y),0.,1.),css); }
   else if(mode==2){ cov=max(dots(p1.z,css),radial(css,foc,length(vec2(H,Wd))*.5,p2.z,seed+floor(uT12*6.),p2.w)); }
   else if(mode==3){ cov=max(dots(p1.z,css),streaks(css,p2.w,p2.z,seed)); }
   else if(mode==4){ vec2 q=css/H; float d=mix(.10,.44,smoothstep(.15,1.1,uv.y)); cov=dots(d,css); float ln=0.; for(int i=0;i<5;i++){ float h=hash12(vec2(float(i),seed+3.)),sc=mix(.2,.62,h)*(1.-.12*float(i)); vec2 o=vec2(mod(h*7.3+float(i)*.47+uT12*.004*(1.+h),1.)*(Wd/H+1.6)-.8,.16+.62*fract(h*13.7+float(i)*.31)); float cd=cloud((q-o)/sc,seed+float(i)*11.)*sc; float w=aa/H; if(cd<0.){cov=0.; float inr=cloud((q-o+vec2(.045,-.05)*sc*2.)/sc,seed+float(i)*11.)*sc; if(inr>0.&&uv.y<1.)cov=dots(.2,css); } ln=max(ln,1.-smoothstep(.9/H,1.7/H,abs(cd))*1.); if(cd<0.&&abs(cd)>1.7/H)ln=0.; } cov=max(cov,ln); }
   else if(mode==5){ vec2 q=css/H; float g=smoothstep(.75,0.,uv.y); cov=1.; float m=length(q-foc/H); float halo=clamp(1.-(m-.1)*1.5,0.,1.); cov=1.-(1.-dots(1.-halo*.5-g*.28,css)); if(m<.115){cov=dots(.18*step(.5,vnoise((q-foc/H)*26.+4.)),css);} vec2 sg=floor(css/26.),sf=fract(css/26.)-.5; float h=hash12(sg+seed); if(h>.82&&m>.16){vec2 o=(hash22(sg)-.5)*.6; float sr=.03+.06*fract(h*31.); float sd=length(sf-o); float tw=abs(sf.x-o.x)*abs(sf.y-o.y); cov=min(cov,smoothstep(sr-.02,sr+.02,sd)); if(h>.965)cov=min(cov,smoothstep(.0012,.0026,tw)+step(.28,sd));} }
   else if(mode==6){ isGold=true; cov=radial(css,foc,length(vec2(H,Wd))*.5,p2.z,seed+floor(uT12*5.),p2.w); float r=length(css-foc)/length(vec2(H,Wd)); cov=max(cov,dots(smoothstep(.3,.75,r)*.5,css)); if(r<.13+.02*n1)isGold=true; }
   else if(mode==7){ cov=1.-radial(css,foc,length(vec2(H,Wd))*.5,p2.z,seed+floor(uT12*6.),p2.w); }
   else if(mode==8){ vec2 g=abs(fract(css/22.)-.5)*22.; float gl=1.-smoothstep(.0,.9,min(g.x,g.y)); vec2 g2=abs(fract(css/110.)-.5)*110.; float gk=1.-smoothstep(.3,1.3,min(g2.x,g2.y)); float plan=step(uv.x,.56+n2*.03); if(plan>.5){ isGold=true; col=mix(paper,GOLD,max(gl*.35,gk*.7)); cov=0.; } else { cov=max(dots(.06,css),radial(css,foc,length(vec2(H,Wd))*.5,p2.z,seed+floor(uT12*6.),p2.w)); } }
   else if(mode==9){ vec2 q=css*.006; float f=fbm(q+vec2(uT12*.05,0.)+fbm(q*1.9)*1.4); float d=clamp(.34+f*.75-uv.y*-.12,0.,1.); cov=d>.8?1.:max(hatch(d*.9,css,.6+f*.5),dots(.22,css)); }
   else if(mode==10){ isGold=true; cov=dots(clamp(mix(p1.z,p2.z,uv.y),0.,1.),css); }
   else if(mode==11){ vec2 q=css/H; float m=length(q-foc/H); isGold=true; cov=dots(clamp((uv.y-.45)*.8,0.,.5),css); if(m<.2)isGold=false,cov=0.; else { float ring=fract((m-.2)*9.); if(m<.62&&ring<.5-(m-.2))isGold=false,cov=0.; } float cl=fbm(vec2(q.x*1.3+uT12*.01,q.y*9.)); if(cl>.6&&uv.y>.2){isGold=false;cov=cl>.66?dots(.3,css):0.;} }
  } else {
   float t=b.x; isGold=b.z>.5; float thr=.5+(p0.y*0.);
   if(b.w>.5)cov=1.;
   else if(t<.2&&!isGold){ cov=1.; if(obj==6){ float hl=smoothstep(.83,.86,L+.06*sin(css.x*.9+css.y*.4)); cov=1.-hl; } else if(L>.80&&obj!=19)cov=dots(.58,css); else if(L>.68&&obj!=19)cov=dots(.82,css); if(obj==19)cov=shade==2?1.:dots(.72,css); }
   else { float d=1.-t; if(obj>=20&&obj<=22){cov=dots(d,css);} else { bool sh=L<thr; if(sh){ if(shade==0)cov=dots(clamp(d*.6+.34,0.,.9),css); else if(shade==1)cov=max(hatch(.62,css,-.9),dots(d*.7,css)); else cov=1.; } else if(L<thr+.07&&shade!=0)cov=max(dots(d,css),hatch(.3,css,-.9)); else cov=dots(d,css); if(isGold&&L>.9)isGold=false; } }
  }
 }
 bool blanks=(mode==8&&obj==0);
 vec3 base=isGold&&!blanks?GOLD*(1.-(grain-.5)*.05):(blanks?col:paper);
 // --- stages: gold pencil, then ink, then blacks and tone
 float fs=step(.82+n2*.1,st); float ls=step(.4+n2*.08,st); float ps=step(.05,st)*(1.-ls);
 col=mix(blanks?base:paper,mix(base,INK,cov),max(fs,blanks?1.:0.));
 if(fs>.5)col=mix(col,paper,white);
 float pen=ps*max(line,white)*(.55+.6*vnoise(css*vec2(1.1,.8)));
 if(pid>0&&ps>.5&&obj>0&&obj<19){ float cr=hatch(.16,css,.5+seed)*step(b.y,.45); pen=max(pen,cr*.5); }
 col=mix(col,GOLD*.86,clamp(pen,0.,1.)); if(ps>.5&&b.w>.5&&obj>0)col=mix(col,GOLD*.8,.8);
 col=mix(col,INK,line*ls); if(ls>.5&&fs<.5&&b.w>.5&&obj>0)col=INK;
 // --- weather
 if(pid>0&&p2.x>0.&&fs>.5){ vec2 q=mat2(.985,-.17,.17,.985)*css; float s=0.; for(int i=0;i<3;i++){ float sc=7.+9.*float(i),k=floor(q.x/sc),h=hash12(vec2(k,float(i)+seed)); float Lr=120.+130.*h,y=q.y+h*900.+uT12*(1500.+float(i)*500.),j=floor(y/Lr),t=fract(y/Lr); float on=step(1.-p2.x*.5,hash12(vec2(j,k*3.+float(i)))); float w=(.5+float(i)*.35)*(1.-abs(t*2.-1.))*aa*1.2+.25*float(i); float u=abs(fract(q.x/sc)-.5)*sc; s=max(s,on*(1.-smoothstep(w-aa,w+aa,u))*step(t,.6)); } float lum=dot(col,vec3(.33)); col=mix(col,lum>.5?INK:paper,s); }
 if(pid>0||bord>0.)col=mix(col,uPaper>.5&&pid==0?INK:INK,bord*step(.02,p1.w));
 col+= (hash12(fc)-.5)*.012; oC=vec4(col,1.);
}`;
