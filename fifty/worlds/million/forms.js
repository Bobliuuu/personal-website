// Ten sculptures. Each grain is thrown at random into the room and walks down the distance field until it touches a surface.
import { noise } from '/shared/glsl.js';
export const FORMS = ['letters', 'disc', 'city', 'horn', 'goose', 'plane', 'seal', 'boxes', 'dancer', 'flower'];
export const forms = /* glsl */`${noise}
#define PI 3.14159265
uniform int F;uniform sampler2D uTx;uniform float uSp,uPu;
mat2 rt(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float cap(vec3 p,vec3 a,vec3 b,float r0,float r1){vec3 q=p-a,e=b-a;float h=clamp(dot(q,e)/dot(e,e),0.,1.);return length(q-e*h)-mix(r0,r1,h);}
float ell(vec3 p,vec3 r){float k0=length(p/r),k1=length(p/(r*r));return k0*(k0-1.)/max(k1,1e-4);}
float bx(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
vec2 U(vec2 a,vec2 b){return a.x<b.x?a:b;}
float frame(vec3 p,float s,float w){p=abs(p)-s;vec3 q=abs(p+w)-w;return min(min(length(max(vec3(p.x,q.y,q.z),0.))+min(max(p.x,max(q.y,q.z)),0.),length(max(vec3(q.x,p.y,q.z),0.))+min(max(q.x,max(p.y,q.z)),0.)),length(max(vec3(q.x,q.y,p.z),0.))+min(max(q.x,max(q.y,p.z)),0.));}
float discS(vec3 p,float R){float r=length(p.xz);float top=.20*R*(1.-pow(clamp(r/R,0.,1.),5.))*.5;float shell=abs(p.y-top)-.028*R;float d=max(shell,r-R*.97);float rim=length(vec2(r-R*.955,(p.y+.035*R)*.62))-.065*R;return min(d,rim);}
vec2 city(vec3 p){vec2 c=vec2(1.22,1.22),i=floor(p.xz/c+.5);if(abs(i.x)>4.5||abs(i.y)>3.5)return vec2(1e2,0.);vec2 q=p.xz-i*c;float h=hash12(i+3.7),g=exp(-dot(i*vec2(.8,1.),i*vec2(.8,1.))*.055);float H=.35+h*.9+g*(2.2+h*3.6);if(mod(i.x+i.y*2.,7.)==2.)H=.06;float w=.43+.08*hash12(i+9.);vec3 P=vec3(q.x,p.y,q.y);float d=bx(P-vec3(0,H*.36,0),vec3(w,H*.36,w),.015),m=floor(hash12(i+1.3)*3.);
 if(hash12(i+5.)>.45)d=min(d,bx(P-vec3(0,H*.5,0),vec3(w*.74,H*.5,w*.74),.015));else d=min(d,length(vec2(length(P.xz)-.0,0.))-w*.72>0.?max(length(P.xz)-w*.72,P.y-H):max(length(P.xz)-w*.72,P.y-H));
 d=min(d,bx(P-vec3(0,H*1.04,0),vec3(.035,H*.10,.035),.0)+(g<.6?9.:0.));float fl=abs(fract(P.y*4.5)-.5)*.02*step(.1,H-P.y);return vec2(d+fl*step(.2,H),m);}
vec2 goose(vec3 p){p.y-=.1;vec3 q=p;float b=ell((q-vec3(-.3,2.1,0))*mat3(.94,.34,0,-.34,.94,0,0,0,1),vec3(1.75,1.0,.95));b=smin(b,cap(q,vec3(-1.6,1.75,0),vec3(-2.7,1.75,0),.42,.10),.5);float nk=cap(q,vec3(1.05,2.5,0),vec3(1.75,3.5,0),.46,.29);nk=smin(nk,cap(q,vec3(1.75,3.5,0),vec3(1.72,4.55,0),.29,.235),.25);float hd=smin(nk,ell(q-vec3(1.92,4.78,0),vec3(.47,.33,.31)),.2);
 float bk=cap(q*vec3(1,1,.8),vec3(2.3,4.72,0),vec3(2.86,4.60,0),.17,.07);float op=cap(q*vec3(1,1,.8),vec3(2.28,4.60,0),vec3(2.74,4.36,0),.11,.05);bk=min(bk,op);
 float bd=smin(b,nk,.45);float m=0.;if(q.x>1.12+.12*sin(q.y*6.)&&q.y>2.6)m=1.;if(length((q-vec3(1.78,4.62,.0))*vec3(1.2,1.,.55))<.27&&q.x<2.05)m=2.;if(q.x<.95&&q.y<1.62+.42*smoothstep(-.6,-2.1,q.x)+.04*sin(q.x*9.+q.z*7.))m=2.;if(q.x<-2.25)m=1.;vec2 r=vec2(min(bd,hd),m);r=U(r,vec2(bk,1.));
 for(float s=-1.;s<2.;s+=2.){vec3 w=p-vec3(.35,2.75,s*.7);w.z*=s;w.yz=rt(-.95)*w.yz;w.xz=rt(.25)*w.xz;float sp=clamp(w.z/4.1,0.,1.);float ch=mix(1.15,.55,sp)*sqrt(max(1.-pow(sp,3.),.0))+.02,ct=w.x+.35+sp*.55;float fe=.16*abs(fract(w.z*2.6)-.5)*smoothstep(.2,-.6,ct);float th=.13*(1.-sp*.7);float d=max(max(abs(ct)-ch+fe,abs(w.y+.25*sp*sp*1.4-.1*ct*ct)-th),max(-w.z,w.z-4.1))*.75;r=U(r,vec2(d,ct<-.15*ch?1.:0.));
  vec3 l=p-vec3(-.1,.0,s*.42);float lg=cap(l,vec3(0,1.4,0),vec3(.12,.12,0),.11,.075);lg=min(lg,bx(l-vec3(.36,.03,0),vec3(.34,.035,.06+.22*clamp(l.x/.7,0.,1.)),.02));r=U(r,vec2(lg,1.));}
 float ey=length(vec3(q.x-2.08,q.y-4.88,abs(q.z)-.265))-.055;return U(r,vec2(ey,3.));}
vec2 seal(vec3 p){vec3 q=p;float b=cap(q,vec3(-2.9,.42,0),vec3(-1.0,.95,0),.26,.82);b=smin(b,cap(q,vec3(-1.0,.95,0),vec3(.75,1.25,0),.86,.92),.5);b=smin(b,cap(q,vec3(.75,1.35,0),vec3(1.65,2.7,0),.82,.5),.7);float hd=ell(q-vec3(1.85,3.2,0),vec3(.62,.58,.56));b=smin(b,hd,.4);float sn=smin(length(q-vec3(2.35,3.27,.13))-.2,length(q-vec3(2.35,3.27,-.13))-.2,.12);b=smin(b,sn,.16);float m=0.;
 float sp=vnoise(q*4.6+4.);if(sp>.72&&q.y>.8)m=1.;if(q.y<.75&&q.x>-1.8)m=2.;vec2 r=vec2(b,m);r=U(r,vec2(length(q-vec3(2.5,3.42,0))-.1,3.));r=U(r,vec2(length(vec3(q.x-2.12,q.y-3.46,abs(q.z)-.36))-.10,3.));
 for(float s=-1.;s<2.;s+=2.){vec3 f=q-vec3(.75,.75,s*.75);f.z*=s;float d=ell((f-vec3(-.2,-.5,.55))*mat3(1,0,0,0,.75,.66,0,-.66,.75),vec3(.45,.13,.85));r=U(r,vec2(d*.9,0.));vec3 t=q-vec3(-3.35,.4,s*.35);t.xz=rt(s*.5)*t.xz;r=U(r,vec2(ell(t,vec3(.75,.11,.3))*.9,0.));}
 vec3 d=q-vec3(2.78,3.78,0);d.xy=rt(.16)*d.xy;r=U(r,vec2(discS(d,1.25),2.5));return r;}
vec2 dancer(vec3 p){p-=vec3(0,1.15,0);float k=.16;vec3 hp=vec3(0,1.75,0),ch=vec3(.18,2.75,0),nk=vec3(.34,3.2,0);float b=cap(p,hp,ch,.27,.30);b=smin(b,cap(p,ch,nk,.28,.13),.22);b=smin(b,cap(p*vec3(1,1,.8),ch+vec3(.06,.22,-.28),ch+vec3(.06,.22,.28),.14,.14),.18);float hd=ell(p-vec3(.52,3.62,0),vec3(.25,.31,.24));b=smin(b,hd,.1);
 float hair=smin(ell(p-vec3(.43,3.73,0),vec3(.27,.25,.27)),cap(p,vec3(.22,3.84,0),vec3(-.62,3.72,.1),.15,.03),.15);
 b=smin(b,cap(p,ch+vec3(.06,.22,-.34),vec3(.95,3.55,-.75),.115,.085),k);b=smin(b,cap(p,vec3(.95,3.55,-.75),vec3(1.65,4.2,-.7),.085,.05),.06);b=smin(b,cap(p,ch+vec3(.06,.22,.34),vec3(-.5,2.95,1.0),.115,.085),k);b=smin(b,cap(p,vec3(-.5,2.95,1.),vec3(-1.35,3.35,1.1),.085,.05),.06);
 float l=cap(p,hp+vec3(0,-.02,-.16),vec3(1.15,1.75,-.2),.2,.145);l=smin(l,cap(p,vec3(1.15,1.75,-.2),vec3(2.25,1.55,-.2),.14,.07),.08);l=smin(l,cap(p,vec3(2.25,1.55,-.2),vec3(2.55,1.62,-.2),.075,.04),.05);float g=cap(p,hp+vec3(0,-.02,.16),vec3(-1.05,1.3,.25),.2,.145);g=smin(g,cap(p,vec3(-1.05,1.3,.25),vec3(-2.1,1.45,.35),.14,.07),.08);g=smin(g,cap(p,vec3(-2.1,1.45,.35),vec3(-2.42,1.62,.36),.075,.035),.05);b=smin(b,smin(l,g,.2),.2);
 float m=p.y>2.2&&length(p-vec3(.52,3.62,0))>.42&&p.y<3.3&&abs(p.z)<.5?1.:p.y<2.2?2.:0.;return U(vec2(b,m),vec2(hair,3.));}
vec2 map(vec3 p){
 if(F==0){if(p.y>5.6||p.y<-.0)return vec2(max(p.y-5.4,.2),0.);bool top=p.y>uSp;float d=texture(uTx,vec2(p.x/12.+.5,p.y/6.)).x;vec2 w=vec2(d,abs(p.z-(top?0.:.0))-(top?.62:.62));float e=length(max(w,0.))+min(max(w.x,w.y),0.)-.03;return vec2(e,top?1.:0.);}
 if(F==1){vec3 q=p-vec3(.2,3.5,0);q.xy=rt(.32)*q.xy;q.yz=rt(-.38)*q.yz;float d=discS(q,2.75);float r=length(q.xz);float m=r>2.45?1.:r<1.1&&q.y>0.?2.:abs(r-1.75)<.14?3.:0.;return vec2(d,m);}
 if(F==2)return city(p);
 if(F==4)return goose(p);
 if(F==6)return seal(p);
 if(F==7){vec3 c=p-vec3(0,3.25,0);vec2 r=vec2(1e3,0);float s=2.25;for(int i=0;i<4;i++){float a=.62+float(i)*.42;c.xz=rt(a)*c.xz;c.xy=rt(.615)*c.xy;r=U(r,vec2(frame(c,s,.12*s+.03),float(i)));s*=.60;}return r;}
 if(F==8)return dancer(p);
 return vec2(1e3,0.);}
// parametric parts
vec3 petal(float k,vec2 u){float n=34.,t=k/n,a=k*2.39996;float L=mix(.55,2.15,pow(t,.8)),w=.40*L*(.6+.4*t);float op=mix(.15,1.45,pow(t,.75));float s=u.x*2.-1.,v=u.y;float ww=w*pow(sin(PI*pow(v,.62)),.8)*s;float bend=op+v*.55*(t-.3);vec3 q=vec3(sin(bend)*L*v,cos(bend)*L*v+.12*s*s*v,ww);q.xz=rt(a)*q.xz;return q+vec3(0,4.35,0);}
vec3 surf(int part,vec2 u,float k,out float m){m=0.;
 if(F==1){float s=k<.5?0.:PI;float t=u.x;float R=.25+1.3*t;float a=t*13.+s+u.y*.35;vec3 c=vec3(-2.4-t*3.0,3.0-t*.3+.25*sin(t*4.),0.);m=mod(floor(k*8.),2.)+1.;return c+vec3(0.,sin(a)*R,cos(a)*R)+vec3(.25*(u.y-.5),0,0);}
 if(F==3){if(k<.82){float t=pow(u.x,.75);float ph=t*2.5;vec3 c=vec3(-1.3+1.9*sin(ph*.9)*.9+t*1.0,.75+3.5*t-.5*t*t,0.);vec3 d=normalize(vec3(1.54*cos(ph*.9)*.9*1.2+1.,3.5-t,0.));vec3 n=vec3(-d.y,d.x,0.);float a=u.y*2.*PI;float fl=1.+.07*cos(a*9.)*smoothstep(.45,1.,t);float R=(.10+.14*t+2.15*pow(t,4.2))*fl;m=t>.955?2.:mod(floor(u.y*18.),2.)<.5?0.:1.;return c+(n*cos(a)+vec3(0,0,1)*sin(a))*R+d*.25*smoothstep(.85,1.,t)*cos(a*9.);}
  if(k<.95){m=3.;float a=u.x*2.*PI;vec3 q;if(u.y<.5)q=vec3(cos(a),0.,sin(a))*vec3(1.35,0,1.35)+vec3(0,u.y*1.1,0);else q=vec3(cos(a),0.,sin(a))*1.35*(1.-(u.y-.5)*2.)+vec3(0,.55,0);return q+vec3(-1.3,0.,0.);}
  m=2.;float a=u.x*2.*PI;return vec3(-1.3,.62+.03*sin(u.y*60.),0.)+vec3(cos(a),0,sin(a))*1.15*sqrt(u.y);}
 if(F==5){vec3 A=vec3(3.6,3.5,0.),B,C;int q=int(k*4.);float s=q%2==0?1.:-1.;if(q<2){B=vec3(-3.2,3.75,s*2.55);C=vec3(-2.9,3.45,s*.22);m=s>0.?0.:1.;}else{B=vec3(-2.9,3.45,s*.22);C=vec3(-2.7,2.15,0.);m=2.;}vec2 w=u;if(w.x+w.y>1.)w=1.-w;vec3 p=A+(B-A)*w.x+(C-A)*w.y;p.y+=.10*sin(w.x*PI)*w.x;p.xy=rt(-.20)*(p.xy-vec2(0,3.4))+vec2(0,3.4);p.yz=rt(.28)*(p.yz-vec2(3.4,0))+vec2(3.4,0);return p;}
 if(F==8){float t=u.x,w=u.y-.5;float a=.54+t*5.2;float R=2.9-1.5*t+.25*sin(t*9.);float y=.35+pow(t,1.35)*5.4+.25*sin(t*7.+1.);m=k<.5?3.:1.;vec3 c=vec3(cos(a)*R,y,sin(a)*R);return c+vec3(.12*sin(t*20.),w*(.62-.3*t)+.0,.12*cos(t*17.)+w*.3*sin(t*11.));}
 if(F==9){if(k<.74){float id=floor(hash11(k*917.)*34.);m=id<9.?2.:mod(id,2.);return petal(id+1.,u);}if(k<.83){m=3.;float a=u.x*2.*PI;float t=u.y;vec3 c=vec3(.35*sin(t*2.4),t*4.4,.18*sin(t*3.));return c+vec3(cos(a),0,sin(a))*(.13-.03*t);}
  m=3.;float id=floor(k*400.);float s=mod(id,4.);float a=s*1.9+.4,L=2.5-.3*s,y0=.7+s*.75;float v=u.y,ss=u.x*2.-1.;float ww=.62*pow(sin(PI*pow(v,.8)),.9)*ss*(1.+.06*sin(v*40.));vec3 q=vec3(L*v,.9*sin(v*2.3)*(1.-.25*v)-.0+.16*abs(ss),ww);q.xz=rt(a)*q.xz;return q+vec3(.35*sin(y0/4.4*2.4),y0,.18*sin(y0/4.4*3.));}
 return vec3(0);}
float paramShare(){return F==1?.11:F==3?1.:F==5?1.:F==8?.28:F==9?1.:0.;}
void seedBox(vec3 h,out vec3 p){p=F==0?vec3((h.x-.5)*12.,h.y*5.5,(h.z-.5)*1.8):F==1?vec3(.2,3.5,0)+(h-.5)*vec3(6,3.4,6):F==2?vec3((h.x-.5)*11.6,h.y*6.4,(h.z-.5)*9.):F==4?vec3(-3.+h.x*6.2,h.y*6.8,(h.z-.5)*8.6):F==6?vec3(-4.2+h.x*8.4,h.y*4.7,(h.z-.5)*3.6):F==7?vec3(0,3.25,0)+(h-.5)*7.6:vec3(-2.7+h.x*5.5,.6+h.y*5.,(h.z-.5)*3.);}
vec3 nrm(vec3 p){vec2 e=vec2(.004,-.004);return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x+1e-9);}
`;
