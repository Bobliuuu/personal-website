// One lighting rig, written once, shared by every material in the stadium.
import { noise } from '/shared/glsl.js';
export const LIGHT = noise + /* glsl */`
const vec3 L1=vec3(-.505,.46,-.73), L2=vec3(.80,.36,-.48), L3=vec3(.12,.62,.775);
const vec3 C1=vec3(3.3,3.75,4.1), C2=vec3(4.2,2.8,1.6), C3=vec3(.20,.29,.36);
float flood(vec3 d,vec3 l,float s){return exp(-s*(1.-clamp(dot(d,normalize(l)),0.,1.)));}
vec3 skyc(vec3 d){
  float h=d.y; vec3 c=mix(vec3(.34,.19,.11),vec3(.040,.095,.125),smoothstep(-.02,.20,h)); c=mix(c,vec3(.004,.016,.030),smoothstep(.12,.75,h));
  c+=vec3(.17,.21,.23)*flood(d,vec3(-.6,.2,-.78),26.)+vec3(.34,.20,.09)*flood(d,vec3(.8,.17,-.56),20.);
  return c;}
vec3 env(vec3 d){
  vec3 c=skyc(d); float st=smoothstep(.10,.08,d.y); c=mix(c,vec3(.035,.05,.055)+.06*step(.86,vnoise(d*90.)),st);
  vec3 g=mix(vec3(.03,.085,.03),vec3(.07,.17,.05),vnoise(d.xz/max(.04,-d.y)*2.)); c=mix(c,g,smoothstep(.0,-.05,d.y));
  c+=C1*5.*pow(flood(d,L1,160.),2.)+C2*5.*pow(flood(d,L2,160.),2.)+vec3(2.2)*pow(flood(d,vec3(-.1,.75,.6),90.),2.); return c;}
vec3 haze(vec3 c,vec3 P,vec3 cam){float d=distance(P,cam); vec3 v=(P-cam)/d; float f=1.-exp(-max(0.,d-1.6)*.026); vec3 a=skyc(normalize(vec3(v.x,max(v.y,.02),v.z))); return mix(c,a,f*.9);}
vec3 shade(vec3 N,vec3 V,vec3 a,float gl,float sp,float tr,float sh){
  vec3 c=a*mix(vec3(.020,.036,.026),vec3(.06,.105,.14),N.y*.5+.5);
  vec3 H; float d;
  d=dot(N,L1); H=normalize(L1+V); c+=C1*sh*(a*(max(d,0.)*.62+tr*max(-d,0.)*.5)+sp*pow(max(dot(N,H),0.),gl)*smoothstep(-.1,.25,d));
  d=dot(N,L2); H=normalize(L2+V); c+=C2*sh*(a*(max(d,0.)*.62+tr*max(-d,0.)*.5)+sp*pow(max(dot(N,H),0.),gl)*smoothstep(-.1,.25,d));
  d=dot(N,L3); c+=C3*a*max(d*.6+.4,0.);
  return c;}
`;
// soft shadow of the body on the pitch: a handful of spheres is plenty at this height
export const SHADOW = /* glsl */`
uniform vec3 uB; uniform float uSolid;
float ballShadow(vec3 p){ vec4 s[9]; s[0]=vec4(.5,.9,0.,.2);s[1]=vec4(.2,.8,0.,.16);s[2]=vec4(-.05,.79,0.,.18);s[3]=vec4(.84,1.05,0.,.11);s[4]=vec4(-.35,.74,.14,.10);s[5]=vec4(-.7,.8,.16,.07);s[6]=vec4(-.35,.67,-.17,.10);s[7]=vec4(.9,1.05,.23,.06);s[8]=vec4(1.48,1.17,.15,.13);
  float o=1.; for(int i=0;i<9;i++){vec3 c=s[i].xyz+uB-p; float r=s[i].w; float a=dot(c,L1),b=dot(c,L2); float da=length(c-L1*a),db=length(c-L2*b); o*=1.-.36*uSolid*step(0.,a)*(1.-smoothstep(r*.55,r*1.6,da)); o*=1.-.36*uSolid*step(0.,b)*(1.-smoothstep(r*.55,r*1.6,db)); o*=1.-.28*uSolid*exp(-dot(c.xz,c.xz)/(r*r*2.2));} return o;}
`;
