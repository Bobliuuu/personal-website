// Light and ice. Textures carry the geology; the shaders do the optics.
import { hash, dither } from '/shared/glsl.js';
export const common = hash + dither + /* glsl */`
#define PI 3.14159265
uniform sampler2D nz;
vec4 N(vec2 p){return texture2D(nz,p);}
float fb(vec2 p){return N(p).r*.5+N(p*2.03+.17).g*.27+N(p*4.1+.43).b*.15+N(p*8.3+.71).r*.08;}
vec2 duv(vec3 d){return vec2(atan(d.x,-d.z)/(2.*PI)+.5,sqrt(clamp(asin(clamp(d.y,0.,1.))/(PI*.5),0.,1.)));}
`;
export const skyFn = /* glsl */`
uniform sampler2D dome;uniform float time,dawn;
vec3 domeAt(vec3 d){return texture2D(dome,duv(d)).rgb;}
float stars(vec3 d,float s){vec2 g=vec2(atan(d.x,-d.z)*s,d.y*s*1.1);vec2 c=floor(g),f=fract(g)-.5;vec2 r=hash22(c);float m=hash12(c+3.7);float b=smoothstep(.9,1.,m);f-=(r-.5)*.7;return b*smoothstep(.09*(.4+b),.0,length(f*vec2(sqrt(max(.05,1.-d.y*d.y)),1.)))*(.6+.4*sin(time*(1.+r.x*3.)+r.y*40.));}
float ridge(float a,float s,float o){return N(vec2(a*s+o,o*.37)).r*.6+N(vec2(a*s*2.7+o,.31+o)).g*.28+N(vec2(a*s*7.+o,.77)).b*.12;}
// far shore: mountains, then a comb of spruce
vec4 shore(vec3 d){float a=atan(d.x,-d.z),e=d.y;
 float m1=.012+.115*pow(ridge(a,.42,.13),1.5)*(1.15-.35*cos(a*1.3)),m2=.004+.052*ridge(a,.8,.57);
 vec4 c=vec4(0.);float px=fwidth(e)+1e-5;
 float sl=N(vec2(a*2.2+e*5.,e*9.)).g-N(vec2(a*2.2+e*5.+.012,e*9.+.01)).g;
 float snow=smoothstep(-.02,.06,sl+.02)*smoothstep(0.,.06,e);
 vec3 L=domeAt(normalize(vec3(d.x,.45,d.z)));
 vec3 far=mix(vec3(.010,.022,.034),vec3(.06,.085,.10),snow)+L*(.05+.22*snow);far=mix(far,mix(vec3(.16,.14,.24),vec3(.95,.50,.36),snow*.8),dawn*.62);
 far=mix(far,domeAt(normalize(vec3(d.x,.03,d.z))),.28+.25*(1.-smoothstep(0.,m1,e)));
 c=mix(c,vec4(far,1.),smoothstep(px,-px,e-m1));
 vec3 mid=mix(vec3(.006,.013,.018),vec3(.07,.05,.085),dawn);c=mix(c,vec4(mix(mid,L,.06),1.),smoothstep(px,-px,e-m2));
 for(int k=0;k<2;k++){float s=k==0?260.:130.,x=a*s+float(k)*7.3,id=floor(x),f=fract(x)-.5;float hh=(k==0?.0075:.012)+(k==0?.011:.019)*hash11(id+float(k)*91.)*(.35+N(vec2(id*.013,.2)).r);float w=max(0.,1.-e/hh);float jag=.78+.22*fract(e*(k==0?900.:520.)+hash11(id));float t=smoothstep(.0,-.12,abs(f+(hash11(id+5.)-.5)*.3)-w*.46*jag);t=max(t,smoothstep(px,-px,e-(k==0?.004:.005)));
  c=mix(c,vec4(mix(vec3(.0025,.006,.009)*(k==0?2.4:1.),vec3(.035,.026,.045)*(k==0?1.4:.7),dawn),1.),t);}
 return c;}
`;
export const domeFrag = common + /* glsl */`
varying vec2 vUv;uniform float time,dawn,power;uniform vec3 sunDir;
// Aurora: folded curtains. March up through the emitting layer and pick up light where the ray crosses a fold.
vec3 aurora(vec3 d){if(d.y<.015)return vec3(0.);vec3 s=vec3(0.);float j=hash12(gl_FragCoord.xy+fract(time)*7.);
 for(int i=0;i<34;i++){float t=(float(i)+j)/34.,h=1.+t*t*2.3;vec2 p=d.xz/(d.y+.05)*h;p.y-=3.2;
  vec2 w=vec2(N(p*.018+time*.0011).r,N(p*.018+vec2(.4,.1)-time*.0009).g)-.5;vec2 q=p+w*13.;
  float band=0.;{float v=q.y*.34+sin(q.x*.42+time*.05)*.8+sin(q.x*.17-time*.03)*1.1;float f=abs(fract(v*.33)-.5)*2.;f=pow(1.-f,22.);band=f*smoothstep(.25,.65,N(vec2(q.x*.009+floor(v*.33)*.37,time*.0016)).b+.12);}
  float ray=.35+1.1*pow(N(vec2(q.x*.11+floor(q.y*.1)*.13,time*.006+t*.015)).r,2.2)*1.9;
  float lo=smoothstep(0.,.05,t),hi=exp(-t*3.6);
  vec3 c=mix(vec3(.10,1.,.42),vec3(.16,.75,.85),smoothstep(.08,.4,t));c=mix(c,vec3(.62,.20,.85),smoothstep(.34,.85,t));c+=vec3(.9,.15,.45)*exp(-t*38.)*.35;
  s+=c*band*ray*lo*hi;}
 return s*.17*smoothstep(.015,.14,d.y);}
void main(){float e=vUv.y*vUv.y*PI*.5,a=(vUv.x-.5)*2.*PI;vec3 d=vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e));
 vec3 night=mix(vec3(.011,.030,.043),vec3(.0018,.0050,.013),pow(d.y,.45));night+=vec3(.012,.045,.034)*exp(-d.y*7.);
 float sd=max(dot(d,sunDir),0.);
 vec3 day=mix(vec3(1.05,.54,.28),vec3(.46,.40,.52),smoothstep(0.,.16,d.y));day=mix(day,vec3(.13,.24,.42),smoothstep(.1,.5,d.y));day=mix(day,vec3(.05,.12,.27),smoothstep(.45,1.,d.y));day+=vec3(1.4,.55,.2)*pow(sd,9.)*.55+vec3(2.2,1.1,.5)*pow(sd,90.);
 float cl=fb(vec2(a*.22,d.y*1.9+.1)+vec2(time*.0005,0.));float cm=smoothstep(.46,.72,cl)*smoothstep(.02,.12,d.y)*smoothstep(.75,.2,d.y);day=mix(day,mix(vec3(.42,.27,.38),vec3(1.35,.62,.42),smoothstep(.75,.45,cl)*.8+pow(sd,4.)*.6),cm*.7);
 vec3 c=mix(night,day,smoothstep(0.,1.,dawn));c+=aurora(d)*power*(1.-smoothstep(.0,.75,dawn));gl_FragColor=vec4(c,1.);}`;

export const iceVert = /* glsl */`varying vec3 W;varying vec4 C;void main(){vec4 w=modelMatrix*vec4(position,1.);W=w.xyz;C=projectionMatrix*viewMatrix*w;gl_Position=C;}`;
export const iceFrag = common + skyFn + /* glsl */`
varying vec3 W;varying vec4 C;uniform sampler2D crk,bub,below,refl,wipe;uniform vec2 res;uniform float melt,belowOn,wind,bubK,snowK,under;uniform vec4 lamp,hut;uniform vec3 hole;uniform vec4 keep[12];
float sat(float x){return clamp(x,0.,1.);}
vec3 ceiling(vec3 d,vec2 p){ // the same sheet of ice, from the fish's side
 vec2 nn=(N(p*.16).rg-.5)*.20+(N(p*.6).gb-.5)*.05;vec3 n=normalize(vec3(nn.x,-1.,nn.y));float c=-dot(d,n),win=smoothstep(.645,.70,c);vec3 tg=d+n*c;float st=min(length(tg)*1.333,1.);vec3 T=normalize(normalize(tg)*st-n*sqrt(max(0.,1.-st*st)));float F=mix(1.,.02+.9*pow(1.-sat((c-.661)/.339),4.),win);
 T.y=max(T.y,.02);T=normalize(T*vec3(1.,.62,1.));vec4 sh=shore(T);vec3 sk=domeAt(T);sk=mix(sk,sh.rgb,sh.a*.9);vec3 up=sk*3.6+vec3(.001,.010,.013);
 float thick=0.,white=0.;for(int i=0;i<9;i++){float z=(float(i)+hash12(gl_FragCoord.xy))/9.*.8;vec2 q=p+d.xz/max(d.y,.2)*z;vec4 k=texture2D(crk,q*.11);white+=smoothstep(.10,.0,k.r)*k.g*.15*exp(-z*1.5);white+=smoothstep(.05,.0,k.b)*.05;}
 vec3 wat=vec3(.002,.016,.020);vec3 g=domeAt(vec3(0.,1.,0.))+domeAt(normalize(vec3(.3,.5,-1.)));
 vec3 col=mix(up*vec3(.55,.95,.88),wat+g*.05,F);col+=white*(g*.55+.012);
 // pools of trapped air, like mercury
 vec4 b=texture2D(bub,p*.21);float s=min(b.r,b.b);float in1=smoothstep(.52,.47,s),rim=smoothstep(.1,.0,abs(s-.47));vec2 ep=vec2(.004,0.);vec4 bx=texture2D(bub,p*.21+ep.xy)-texture2D(bub,p*.21-ep.xy),by=texture2D(bub,p*.21+ep.yx)-texture2D(bub,p*.21-ep.yx);vec2 gs=b.r<b.b?vec2(bx.r,by.r):vec2(bx.b,by.b);vec3 nb=normalize(vec3(nn.x,-1.,nn.y)+vec3(gs.x,0.,gs.y)*7.*in1);vec3 air=domeAt(normalize(vec3(nb.x+d.x*.4,.6,nb.z+d.z*.4)))*.9+wat;col=mix(col,air,in1*.75);col+=rim*g*.35;
 float dist=length(W-cameraPosition);return mix(wat+g*.03,col,exp(-dist*.16));}
void main(){vec2 p=W.xz;vec3 V=W-cameraPosition;float dist=length(V);V/=dist;vec2 suv=C.xy/C.w*.5+.5;
 if(under>.5){gl_FragColor=vec4(ceiling(V,p),1.);return;}
 float hd=length(p-hole.xy);float edge=hd+(N(p*.9).r-.5)*.12;if(edge<hole.z)discard;
 float far=exp(-dist*.05),near=exp(-dist*.35);
 // surface: polish, scratches, blades
 vec2 g1=N(p*.31).rg-.5,g2=N(p*2.3).gb-.5;vec2 sc=vec2(0.);float blade=0.;
 for(int i=0;i<3;i++){float fi=float(i);float a=fi*1.1+.4;vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*p;float v=q.y+sin(q.x*(.23+fi*.09)+fi*2.)*(1.3+fi);float id=floor(v*.42+fi*.3),f=fract(v*.42+fi*.3)-.5;float on=step(.45,hash11(id+fi*17.));float l=smoothstep(.0065,.0,abs(f)-.0005)*on*smoothstep(.25,.5,N(vec2(q.x*.05,id*.1)).r);blade+=l;}
 vec4 sc4=N(p*vec2(6.1,.9)+.3);float scr=smoothstep(.74,.8,sc4.r)*smoothstep(.45,.7,N(p*.4).g);
 vec3 n=normalize(vec3(g1.x*.020+g2.x*.014*(1.-melt*.9),1.,g1.y*.020+g2.y*.014*(1.-melt*.9)));
 // how much the writing should be kept clear
 float k=0.;for(int i=0;i<12;i++){vec4 r=keep[i];vec2 q=abs(p-r.xy)-r.zw;k=max(k,smoothstep(.5,0.,max(q.x,q.y)));}
 // snow, combed by wind
 vec2 wp=vec2(p.x*.55+p.y*.25,p.y*.55-p.x*.25);float sn=fb(wp*vec2(.05,.022)+vec2(.2,0.))+.35*(fb(wp*vec2(.34,.09))-.5);float th=mix(.80,.56,snowK)+k*.5+(1.-smoothstep(0.,1.2,hd-hole.z))*0.;float sm=smoothstep(th,th+.055,sn);float sedge=smoothstep(th-.10,th+.02,sn);
 float ws=N(vec2(wp.x*.35-time*.02,wp.y*.05-time*.30*.2)).r*N(vec2(wp.x*1.1,wp.y*.11-time*.11)).g;float spin=smoothstep(.30,.58,ws)*wind*(.25+.75*exp(-dist*.02))*(1.-k*.75);
 // frost film, which you can polish away
 float wi=texture2D(wipe,p/6.).r;float fr=smoothstep(.50,.72,fb(p*.16+.5))*(.55+.45*smoothstep(.3,.7,N(p*3.1).r*.6+N(p*9.).g*.4));fr=max(fr,.0);fr*=(1.-k*.93)*(1.-wi)*(1.-melt);
 // look down through it
 vec3 T=refract(V,n,1./1.31);vec2 sl=T.xz/max(-T.y,.12);vec3 amb=domeAt(normalize(vec3(.2,1.,-.2)))*1.5+domeAt(normalize(vec3(V.x,.5,V.z)))*1.2;vec3 lampC=lamp.w*vec3(1.,.50,.17)/(1.+dot(W-lamp.xyz,W-lamp.xyz)*3.4);vec3 hutC=hut.w*vec3(1.,.46,.16)/(1.+dot(W-hut.xyz,W-hut.xyz)*.55);vec3 Lg=amb+lampC*1.6+hutC*.7;
 vec3 deep=mix(vec3(.0012,.0085,.013),vec3(.012,.040,.060),melt);vec3 scat=vec3(.05,.32,.36);float tr=1.;vec3 acc=vec3(0.);float jt=hash12(gl_FragCoord.xy+fract(time*3.)*0.);
 float lod=clamp(dist*.04,0.,1.);
 for(int i=0;i<13;i++){float t=(float(i)+jt)/13.,z=t*t*1.5+.004;vec2 q=p+sl*z;vec3 ab=exp(-z*vec3(2.9,.85,.70));
  vec2 qs=q+vec2(.16,-.1)*z*sin(q.x*.31);vec4 c=texture2D(crk,qs*.11);float w=.016+.05*t+dist*.0016;float a=smoothstep(w,w*.15,c.r)*smoothstep(.28,.75,c.g)*exp(-z*(1.4+3.*c.a))*(.17+.1*N(q*2.2+z).r);
  a=min(.8,a*1.35)+smoothstep(.03+dist*.004,.0,c.b)*.07*exp(-z*9.)*near*2.;
  acc+=tr*a*ab*(Lg*.95+.004);tr*=1.-a;tr*=1.-.012;acc+=.012*tr*ab*scat*Lg*.5;}
 // methane, stacked the way it rose
 float nb=0.;for(int i=0;i<8;i++){float z=.06+float(i)*.105+.03*hash11(float(i));vec2 q=p+sl*z;vec4 b=texture2D(bub,q*(i<4?.42:.39)+(i<4?vec2(0.):vec2(.003,.002)));float s=i%4==0?b.r:i%4==1?b.g:i%4==2?b.b:b.a;float o=smoothstep(.505,.485,s),rim=smoothstep(.10,.0,abs(s-.44)),cen=smoothstep(.5,.0,s);float clus=smoothstep(.42,.6,N(q*.07+.31).g+bubK-.35);o*=clus;
  vec3 ab=exp(-z*vec3(2.6,.75,.6));float spec=N(q*3.+float(i)*.2).r;vec3 bc=(Lg*vec3(.86,1.,1.06)*(.30+.42*rim+.36*spec*(1.-cen*.5))+.004)*ab;float a=o*(.52+.30*rim)*(1.-smoothstep(.3,1.,lod)*.5)*(1.-k*.55);acc+=tr*a*bc;tr*=1.-a*.85;}
 vec3 col=acc+tr*deep*(1.+amb*6.);
 if(belowOn>.5){vec4 b=texture2D(below,suv+n.xz*.05);col=mix(col,b.rgb/max(b.a,.001)*vec3(.82,.97,1.),b.a*mix(tr,1.,.55));}
 // what the surface throws back
 float ndv=max(-V.y,0.),F=.018+.982*pow(1.-ndv,5.);F*=mix(.86,1.,melt);vec3 R=vec3(0.);float rough=mix(.05,.008,melt);
 for(int i=0;i<5;i++){vec3 r=reflect(V,normalize(n+vec3(0.,0.,(float(i)-2.)*rough*(.4+ndv))+vec3((hash12(gl_FragCoord.xy+float(i))-.5)*.012,0.,0.)));r.y=abs(r.y);vec3 c=domeAt(r);if(i==1||i==3){vec4 s=shore(r);c=mix(c,s.rgb,s.a);R+=c*.32;if(i==1)R+=stars(r,150.)*.35*(1.-dawn)*(1.-s.a);}else R+=c*.12;}
 vec4 rf=vec4(0.);for(int i=0;i<5;i++)rf+=texture2D(refl,suv+vec2(n.x*.25+(hash12(gl_FragCoord.xy*1.3+float(i))-.5)*.004,n.z*.2+(float(i)-2.)*rough*.16*(.2+min(1.,dist*.05))))*.2;R=mix(R,rf.rgb,rf.a);
 col=mix(col,R,F);
 vec3 H=normalize(normalize(lamp.xyz-W)-V);col+=lamp.w*vec3(1.,.5,.18)*pow(max(dot(n,H),0.),260.)*1.2/(1.+dot(W-lamp.xyz,W-lamp.xyz)*.5);
 // marks on top
 float bl=min(1.,blade)*(near*.8+.1);col=mix(col,(amb*1.3+lampC+hutC+.004)*vec3(.8,1.,1.02),bl*.42);col+=scr*near*.06*Lg;
 vec3 frc=(amb*1.15+lampC*1.8+hutC*1.2+.004)*vec3(.80,.97,1.);frc=mix(frc,vec3(.75,.56,.55),dawn*.35);col=mix(col,frc,fr*.58*(.35+.65*near+.2*far));
 float gr=N(p*9.).r;vec2 eps=vec2(.06,0.);float dh=fb((wp+eps.xy)*vec2(.05,.022)+vec2(.2,0.))+.35*fb((wp+eps.xy)*vec2(.34,.09))-fb(wp*vec2(.05,.022)+vec2(.2,0.))-.35*fb(wp*vec2(.34,.09));
 vec3 sncol=(amb*1.5*(1.+dh*7.)+lampC*3.+hutC*2.2*(1.-dh*5.))*vec3(.82,.95,1.)*(.8+.35*gr);sncol=mix(sncol,mix(vec3(.30,.28,.42),vec3(1.1,.66,.50),sat(.5+dh*9.))*(.85+.2*gr),dawn*.8);float spk=step(.9965,hash12(floor(p*240.)))*near;sncol+=spk*amb*6.;
 col=mix(col,col*.55,sedge*(1.-sm)*.5);col=mix(col,sncol,sm*.96);col=mix(col,sncol*1.1+amb*.2,spin*.5);
 // aerial haze to the far shore
 vec3 hz=domeAt(normalize(vec3(V.x,.035,V.z)));col=mix(col,hz*.75,(1.-exp(-dist*.0045))*.8);
 gl_FragColor=vec4(col,1.);}`;

export const skyFrag = common + skyFn + /* glsl */`
varying vec3 D;uniform float under;void main(){vec3 d=normalize(D);if(under>.5){vec3 g=domeAt(vec3(0.,1.,0.));float u=d.y*.5+.5;gl_FragColor=vec4(mix(vec3(.0006,.0045,.007),vec3(.003,.022,.026)+g*.06,smoothstep(.25,.9,u)),1.);return;}
 vec3 c=domeAt(vec3(d.x,max(d.y,.001),d.z));c+=(stars(d,150.)*1.2+stars(d,320.)*.45)*(1.-dawn)*smoothstep(0.,.12,d.y)*vec3(.85,.95,1.);vec4 s=shore(vec3(d.x,max(d.y,0.),d.z));c=mix(c,s.rgb,s.a);gl_FragColor=vec4(c,1.);}`;

// Letters cut by a blade: white bruised ice inside, a lit lip on the edge.
export const cutFrag = common + /* glsl */`
varying vec2 vUv;varying vec3 W;uniform sampler2D map,dome;uniform vec2 px;uniform float dawn,show,glow,time,under;uniform vec4 lamp,hut;
void main(){vec4 t=texture2D(map,vUv);float m=t.r;float b=t.g;vec2 g=vec2(texture2D(map,vUv+vec2(px.x,0.)).g-texture2D(map,vUv-vec2(px.x,0.)).g,texture2D(map,vUv+vec2(0.,px.y)).g-texture2D(map,vUv-vec2(0.,px.y)).g);
 float grit=N(W.xz*5.3).r*.6+N(W.xz*17.).g*.4;vec3 amb=texture2D(dome,vec2(.5,.95)).rgb*1.3+texture2D(dome,vec2(.5,.55)).rgb*1.3;vec3 lc=lamp.w*vec3(1.,.55,.22)/(1.+dot(W-lamp.xyz,W-lamp.xyz)*1.4)+hut.w*vec3(1.,.5,.2)/(1.+dot(W-hut.xyz,W-hut.xyz)*.55);
 vec3 c=vec3(.50,.66,.68)*(.72+.45*grit)+amb*1.1+lc*.9;c*=glow;c=mix(c,vec3(1.1,.95,.9)*glow,smoothstep(.1,.5,dawn));c=mix(c,vec3(.018,.022,.065)*(.7+.6*grit),smoothstep(.55,.9,dawn));float lip=clamp(dot(g,vec2(-.5,.8))*2.2,-1.,1.);c*=1.+lip*.55;
 float sh=smoothstep(.02,.5,b)*(1.-m)*.5;float rv=smoothstep(0.,.25,show*1.25-N(vUv*.7).r*.55-.0);float a=m*rv*(.86+.14*grit);gl_FragColor=vec4(mix(vec3(.0,.006,.01),c,a/max(a+sh*rv*(1.-a),1e-4)),a+sh*rv*(1.-a));}`;

export const postFrag = dither + /* glsl */`
varying vec2 vUv;uniform sampler2D t,h;uniform float time,fade,expo,under;uniform vec2 px;
vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 u=vUv;if(under>.5)u+=vec2(sin(u.y*19.+time*.9),cos(u.x*17.+time*.7))*.0011;vec3 c=texture2D(t,u).rgb;vec3 g=texture2D(h,u).rgb;c+=g*.22;vec2 e=u-.5;c*=1.-dot(e,e)*.75;c*=expo;c=mix(c,vec3(.001,.010,.013),fade);c=aces(c);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.6,.1));c=mix(vec3(l),c,1.08);float n=fract(sin(dot(gl_FragCoord.xy+fract(time)*91.,vec2(12.9898,78.233)))*43758.5453);c+=(n-.5)*.022;gl_FragColor=vec4(dither(c,gl_FragCoord.xy),1.);}`;

export const crackFrag = hash + /* glsl */`varying vec2 vUv;
vec2 cell(vec2 i,float n){return hash22(mod(i,n)+n*1.7);}
vec3 vor(vec2 x,float n){vec2 i=floor(x),f=fract(x),mg,mr;float md=8.;vec2 id;for(int b=-1;b<=1;b++)for(int a=-1;a<=1;a++){vec2 g=vec2(a,b),r=g+cell(i+g,n)-f;float d=dot(r,r);if(d<md){md=d;mr=r;mg=g;}}md=8.;float s=0.;for(int b=-2;b<=2;b++)for(int a=-2;a<=2;a++){vec2 g=mg+vec2(a,b),r=g+cell(i+g,n)-f;if(dot(mr-r,mr-r)>1e-5){float d=dot(.5*(mr+r),normalize(r-mr));if(d<md){md=d;vec2 k=mod(i+g,n)+mod(i+mg,n);s=hash12(k+.5);}}}return vec3(md,s,0.);}
float pn(vec2 p,float n){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash12(mod(i,n)),hash12(mod(i+vec2(1,0),n)),f.x),mix(hash12(mod(i+vec2(0,1),n)),hash12(mod(i+vec2(1,1),n)),f.x),f.y);}
float fbp(vec2 u,float n){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*pn(u*n+float(i)*0.,n);n*=2.;a*=.5;}return s;}
void main(){vec2 u=vUv;vec2 w=vec2(fbp(u,4.),fbp(u+.37,4.))-.5;vec2 w2=vec2(fbp(u+.11,24.),fbp(u+.71,24.))-.5;vec3 a=vor((u+w*.16+w2*.012)*5.,5.);vec3 b=vor((u+w*.1+w2*.016)*17.,17.);float A=a.x/5.*9.09,B=b.x/17.*9.09;gl_FragColor=vec4(clamp(A*2.5,0.,1.),a.y,clamp(b.y>.55?B*5.+.0:1.,0.,1.),fbp(u+.2,9.));}`;
export const bubbleFrag = hash + /* glsl */`varying vec2 vUv;
float pn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash12(i),hash12(i+vec2(1,0)),f.x),mix(hash12(i+vec2(0,1)),hash12(i+vec2(1,1)),f.x),f.y);}
void main(){const float n=9.;vec2 x=vUv*n;vec2 i=floor(x),f=fract(x);vec4 m=vec4(1.);for(int b=-1;b<=1;b++)for(int a=-1;a<=1;a++){vec2 g=vec2(a,b),c=mod(i+g,n);float big=hash12(c+9.);if(big<.40)continue;for(int l=0;l<4;l++){vec2 r=hash22(c+float(l)*.0);vec2 o=(hash22(c+float(l)*13.+2.)-.5)*.22;float R=(.07+.30*pow(hash12(c+float(l)*5.+1.),1.6))*(.6+big*.6);if(hash12(c+float(l)*3.3+.2)<.18)R*=.25;vec2 q=f-g-(.25+.5*r)-o;float an=atan(q.y,q.x);float d=length(q)/R;d*=1.+.10*sin(an*2.+r.x*20.)+.07*sin(an*3.+r.y*30.+float(l));float v=clamp(d*.5,0.,1.);if(l==0)m.r=min(m.r,v);else if(l==1)m.g=min(m.g,v);else if(l==2)m.b=min(m.b,v);else m.a=min(m.a,v);}}gl_FragColor=m;}`;
export const coreFrag = common + skyFn + /* glsl */`
varying vec3 W;varying vec3 Nw;varying vec3 O;uniform vec4 lamp;uniform float seed;uniform vec3 tintc;
void main(){vec3 V=normalize(W-cameraPosition),n=normalize(Nw);float ndv=max(dot(-V,n),0.),F=.03+.97*pow(1.-ndv,4.);float a=atan(O.z,O.x),y=O.y;vec3 amb=domeAt(vec3(0.,1.,0.))*1.4+domeAt(normalize(vec3(V.x,.4,V.z)));
 vec3 L=lamp.xyz-W;float ld=length(L);L/=ld;float back=pow(max(dot(V,L),0.),3.);vec3 lc=lamp.w*vec3(1.,.52,.20)/(1.+ld*ld*3.);
 vec3 col=vec3(.004,.028,.034)+amb*vec3(.10,.26,.28);
 for(int i=0;i<7;i++){float z=float(i)/7.;vec2 q=vec2(a*.10+z*V.x*.09+seed,y*.55-z*V.y*.12+z*.07);float band=fb(vec2(seed*3.1,y*.9+N(vec2(a*.12+seed,y*.2)).r*.06));float bb=smoothstep(.60,.80,N(q*vec2(2.2,1.1)+z*.31).r*.6+N(q*vec2(6.,3.)+z).g*.4+(band-.5)*.8);col+=bb*(amb*.34+lc*(.03+.30*back))*(1.-z*.7)*.55;col+=smoothstep(.52,.6,band)*(amb*.07+lc*.02)*(1.-z);}
 col+=lc*vec3(.60,.62,.42)*(.02+.42*back*smoothstep(1.3,.0,y));col+=tintc*(amb*.4+lc*.2);float fine=smoothstep(.7,.78,N(vec2(a*.16,y*7.)).r);col+=fine*.05*(amb+lc);vec3 R=reflect(V,n);R.y=abs(R.y);vec3 rc=domeAt(R);vec4 s=shore(R);rc=mix(rc,s.rgb,s.a);col=mix(col,rc,F*.8);col+=lamp.w*vec3(1.,.6,.3)*pow(max(dot(R,L),0.),90.)*.5;float rim=pow(1.-ndv,2.5);col+=rim*(amb*.5+lc*.35);float fr=smoothstep(.45,.75,N(vec2(a*.3,y*1.3)+seed).g)*.35+smoothstep(.06,.0,y)*.6;col=mix(col,(amb*1.2+lc*.28)*vec3(.85,.97,1.),fr*.5);gl_FragColor=vec4(col,1.);}`;
