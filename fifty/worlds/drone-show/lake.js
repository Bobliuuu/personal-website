import { noise } from '/shared/glsl.js';
export const air = noise + /* glsl */`
uniform float uT,uStar,uClip,uDawn;uniform vec3 uZen,uMid,uHor,uMist,uSL,uSC;uniform vec4 uLan[6];uniform vec3 uGlow;
vec3 heaven(vec3 d){float h=max(d.y,0.);float az=dot(normalize(d.xz+1e-5),normalize(vec2(-.62,-.78)))*.5+.5;vec3 c=mix(uMid,uZen,smoothstep(.04,.62,h));c=mix(mix(uMid,uHor,.35+.65*az*az),c,smoothstep(.0,.30,h));
 vec2 q=d.xz/(d.y+.12);float a=fbm(q*vec2(.55,1.5)+vec2(uT*.004,2.)),b=fbm(q*vec2(1.7,4.4)+vec2(uT*.008,9.));float cl=smoothstep(.50,.80,a+.28*(b-.5))*smoothstep(.015,.14,d.y);c=mix(c,mix(uMid*.75,uHor*1.15,az*az*smoothstep(.75,.0,h)),cl*.62);
 if(uStar>.01&&d.y>.02){vec3 n=d;float mw=exp(-pow(dot(d,normalize(vec3(.62,.35,-.42))),2.)*16.);float ds=fbm(d.xy*5.+d.z*3.);c+=uStar*mw*(vec3(.020,.023,.036)*(.4+1.5*ds)+vec3(.014,.008,.006)*smoothstep(.5,.8,ds));for(int i=0;i<2;i++){float S=i==0?150.:340.;vec3 p=n*S,id=floor(p),f=fract(p)-.5;vec3 r=hash33(id+float(i)*7.);float on=step(i==0?.984:.972-.03*mw,r.x);vec3 o=(r-.5)*.5;float dd=length(f-vec3(o.yz,o.x));float tw=.65+.35*sin(uT*(2.+r.y*4.)+r.z*40.);c+=on*uStar*(1.-cl)*smoothstep(.16,.0,dd)*(i==0?1.5:.5)*tw*mix(vec3(1.,.84,.68),vec3(.72,.84,1.),r.y)*smoothstep(.02,.25,d.y);}}
 return c;}
vec3 far(vec3 d){vec3 c=heaven(d);float az=atan(d.x,-d.z);for(int i=0;i<4;i++){float k=float(i);float am=.150-.034*k,fr=1.5+k*1.1;float n=fbm(vec2(az*fr+k*11.3+1.2,k*2.7)),m=abs(fbm(vec2(az*fr*3.1+k*5.,7.+k))-.5)*2.;float rh=am*(.26+1.25*n-.34*m);if(i==3)rh=.016+.016*fbm(vec2(az*9.,3.))+.011*pow(abs(fract(az*95.+.4*vnoise(vec2(az*31.,2.)))-.5)*2.,1.3)*(.4+.8*vnoise(vec2(az*95.,8.)));
  float e=smoothstep(0.,.0013,rh-d.y);if(e<=0.)continue;float dep=(rh-d.y)/am;vec3 rc=mix(uMid*.72+uHor*.10,uZen*.22,k/3.);if(i<3){float sl=fbm(vec2(az*38.+dep*3.*(n-.4)*14.,d.y*70.+k*4.))-.5,sn=smoothstep(.0,.3,.40+sl*1.3-dep*1.05)*smoothstep(.055,.10,d.y);rc=mix(rc*(1.+sl*.9),uMid*1.05+uHor*.30+uStar*.02,sn*.62);rc+=uGlow*.018*(.6+sl);}else rc=uZen*.16+uGlow*.012;
  float mi=smoothstep(rh,0.,d.y)*(.35+.5*fbm(vec2(az*7.-uT*.012,d.y*30.+k*3.)));rc=mix(rc,uMist,mi*(i==3?.35:.62));c=mix(c,rc,e);}
 float bank=exp(-d.y*70.)*(.35+.65*fbm(vec2(az*5.+uT*.02,d.y*60.)));return mix(c,uMist,bank*.55);}
vec3 haze(vec3 c,float d){return mix(c,uMist*.8+uGlow*.012,1.-exp(-d*.0030));}
vec3 lamps(vec3 p,vec3 n){vec3 o=vec3(0);for(int i=0;i<6;i++){vec3 L=uLan[i].xyz-p;float d2=dot(L,L);if(d2>400.)continue;o+=vec3(1.,.56,.22)*uLan[i].w*(max(dot(n,L)/sqrt(d2),0.)+.12)/(d2+.25);}return o;}
vec3 show(vec3 p,vec3 n){vec3 L=uSL-p;float d2=dot(L,L);return uSC*(max(dot(n,L)/sqrt(d2),0.)*.9+.12)*9000./(d2+3000.);}
float land(vec2 p){float n=fbm(p*.045+3.)*7.+fbm(p*.2)*1.2;float s=p.y-25.-n+pow(abs(p.x)/44.,2.)*38.;float h=s>0.?6.*(1.-exp(-s*.045)):max(s*.22,-3.);vec2 q=(p-vec2(66.,-84.))/vec2(21.,13.);float isl=1.-dot(q,q)+(fbm(p*.11)-.5)*.6;return max(h+.35*(vnoise(p*.35)-.5)*step(0.,s),isl>0.?3.2*(1.-exp(-isl*2.6)):max(isl*2.,-3.));}
`;
export const basic = `out vec3 vP,vN,vC,vL;out vec4 vA;out vec2 vS,vU;in vec3 color,aL;in vec4 aA;in vec2 aS;void main(){vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=mat3(modelMatrix)*normal;vC=color;vL=aL;vA=aA;vS=aS;vU=uv;gl_Position=projectionMatrix*viewMatrix*w;}`;
// 0 cloth and paint, 1 planks, 2 phone screen, 3 lamp or window, 4 skin
export const basicF = `in vec3 vP,vN,vC,vL;in vec4 vA;in vec2 vS,vU;out vec4 o;${air}
void main(){if(vP.y<uClip)discard;vec3 n=normalize(gl_FrontFacing?vN:-vN),V=normalize(cameraPosition-vP),c=vC;int t=int(vA.x+.5);if(t==3){o=vec4(c*vA.w,1.);return;}
 if(t==2){vec2 q=vU;float e=step(.04,q.x)*step(q.x,.96)*step(.025,q.y)*step(q.y,.975);vec3 s=mix(uHor*.35+uMid,uZen,q.y);vec2 g=(q-vec2(.5,.62))*vec2(9.,16.);float dots=0.;vec2 f=fract(g)-.5,id=floor(g);dots=smoothstep(.30,.1,length(f))*step(length((q-vec2(.5,.62))*vec2(1.2,2.2)),.40)*step(.35,hash12(id+vS.x));s+=uGlow*dots*2.6;s+=uGlow*.35*exp(-pow((q.y-.25)*9.,2.))*(.5+.5*vnoise(vec2(q.x*14.,uT*2.)));s=mix(s,vec3(.9),smoothstep(.055,.04,length((q-vec2(.5,.09))*vec2(.5,1.)))*.8);o=vec4(mix(vec3(.004),s*2.1+vec3(.012,.016,.03),e),1.);return;}
 if(t==1){float g=fbm(vec2(vL.x*1.4+vS.x*9.,vL.z*18.+vL.y*18.+fbm(vL.xz*2.+vS.x)*3.));c*=.5+.9*g;n=normalize(n+(g-.5)*.2);}else if(t==0)c*=.85+.3*vnoise(vP*42.);
 vec3 sky=mix(uMid*.5+uHor*.12,uZen*1.2+uMid*.5,n.y*.5+.5);vec3 k=c*(sky*1.15+lamps(vP,n)+show(vP,n));float ri=pow(1.-max(dot(n,V),0.),3.);k+=ri*(uGlow*.05+uHor*.06+uMid*.08)*max(0.,dot(n,normalize(uSL-vP))*.6+.5);o=vec4(haze(k,length(cameraPosition-vP)),1.);}`;
