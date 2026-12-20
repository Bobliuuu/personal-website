// The studio: coloured seamless paper, white softboxes, and what each surface makes of them.
export const studio = /* glsl */`
uniform vec3 uPaper; uniform vec3 uBd[5],uBu[5]; uniform vec4 uBs[5]; uniform float uFlag;
float bx(vec3 R,int i,float w){ float k=dot(R,uBd[i]); if(k<=.02)return 0.; vec3 u=normalize(uBu[i]-uBd[i]*dot(uBu[i],uBd[i])),r=cross(u,uBd[i]); vec2 p=vec2(dot(R,r),dot(R,u))/k,s=uBs[i].xy; float e=uBs[i].w+w; vec2 q=abs(p)-s; float m=(1.-smoothstep(-e,e,q.x))*(1.-smoothstep(-e,e,q.y)); return m*uBs[i].z*(.62+.38*exp(-dot(p/s,p/s)*.9)); }
vec3 env(vec3 R,float w){ float y=R.y; vec3 c=mix(uPaper*.95,uPaper*uFlag,smoothstep(.0,.75+w,y)); float dn=smoothstep(.02+w,-.10-w,y); c=mix(c,mix(uPaper,vec3(.9),.25)*.42,dn); float s=0.; vec3 Q=vec3(R.x,abs(R.y)*mix(1.,.62,dn),R.z); Q=normalize(Q); for(int i=0;i<5;i++)s+=bx(Q,i,w); s*=1.-.3*dn; return c+s*mix(vec3(1.),uPaper,.06); }
vec3 tone(vec3 c){ c=max(c,0.); return 1.-exp(-c*1.18); }
vec3 srgb(vec3 c){ return mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c)); }
vec3 gr(vec3 c){ float n=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); return c+(n-.5)/170.; }
float wid(vec3 R){ return clamp(length(fwidth(R))*.55,.004,.35); }
vec3 fluid(vec3 N,vec3 V,float occ,vec3 R,float w){ float nv=max(dot(N,V),0.); float F=.05+.95*pow(1.-nv,5.); vec3 e=env(R,w); vec3 c=min(e*F,vec3(2.6))*mix(.05,1.,occ); c+=vec3(.0055,.0032,.0026)+uPaper*.010*pow(1.-nv,2.); return c; }
vec3 metal(vec3 N,vec3 V,vec3 k,float w){ vec3 R=reflect(-V,N); vec3 F=k+(1.-k)*pow(1.-max(dot(N,V),0.),5.); return min(env(R,w),vec3(5.))*F*.86; }
vec3 paperAt(vec2 sc){ float d=length((sc-vec2(.5,.62))*vec2(1.25,1.)); return uPaper*mix(1.06,.80,smoothstep(.1,1.05,d)); }
`;
