// ---------- shared GLSL ----------
export const COMMON = `
#define PI 3.14159265
uniform float uTime,uQ,uPix; uniform vec3 uCam,uR,uU,uF,uTan,uSun,uDom; uniform vec4 uAud; uniform mat4 uVP;
uniform sampler3D uN3; uniform sampler2D uN2,uEnv,uWave,uDye;
uvec3 pcg3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h33(vec3 p){return vec3(pcg3(uvec3(ivec3(floor(p))+32768)))/4294967295.;}
vec3 h32(vec2 p){return h33(vec3(p,7.));}
float h12(vec2 p){return h32(p).x;}
float sat(float x){return clamp(x,0.,1.);}
vec3 sat(vec3 x){return clamp(x,0.,1.);}
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float smax(float a,float b,float k){return -smin(-a,-b,k);}
float hg(float c,float g){float g2=g*g;return (1.-g2)/(12.566*pow(1.+g2-2.*g*c,1.5));}
vec3 hue(float h){return sat(.55+.5*cos(6.2832*(h+vec3(0.,.33,.67))));}
vec3 rayDir(vec2 uv){vec2 n=uv*2.-1.;return normalize(uF+uR*n.x*uTan.x+uU*(n.y+uTan.z)*uTan.y);}
float depthOf(float z){const float n=.05,f=2500.;return ((f+n)/(f-n)-2.*f*n/((f-n)*max(z,n)))*.5+.5;}
vec2 domUV(vec2 xz){return (xz-uDom.xy)/uDom.z+.5;}
float domFade(vec2 uv){vec2 e=abs(uv-.5)*2.;return (1.-smoothstep(.82,.99,max(e.x,e.y)));}
vec4 waveAt(vec2 xz){vec2 u=domUV(xz);return textureLod(uWave,u,0.)*domFade(u);}
vec4 dyeAt(vec2 xz){vec2 u=domUV(xz);return textureLod(uDye,u,0.)*domFade(u);}
// one sky, shared by everything that reflects or refracts it
vec2 envUV(vec3 d){float a=atan(d.x,-d.z)/PI;return vec2(.5+.5*sign(a)*pow(abs(a)+1e-6,.55),sqrt(clamp(d.y,0.,1.)));}
vec3 envDir(vec2 uv){float s=uv.x*2.-1.;float a=sign(s)*pow(abs(s),1./.55)*PI;float y=uv.y*uv.y,c=sqrt(max(0.,1.-y*y));return vec3(sin(a)*c,y,-cos(a)*c);}
vec3 starLayer(vec3 d,float n,float th,float sz){vec3 p=d*n,i=floor(p),h=h33(i);if(h.x<th)return vec3(0.);vec3 j=h33(i+91.);vec3 q=normalize(i+.5+(j-.5)*.5)*n;
 float r=length(p-q),b=pow((h.x-th)/(1.-th),4.);float w=max(sz*(.6+b),n*uPix*.75);float tw=.75+.25*sin(uTime*(1.+3.*j.x)+h.z*40.);
 vec3 c=mix(vec3(1.,.72,.5),vec3(.62,.76,1.),h.y);return c*exp(-r*r/(w*w))*(.05+7.*b*b)*tw*min(1.,(sz*sz)/(w*w)*3.);}
vec3 stars(vec3 d){float b=dot(d,vec3(.8,-.58,-.16));d.yz*=rot(.5);vec3 c=starLayer(d,46.,.62,.036)*4.2+starLayer(d.zxy,120.,.64,.06)*1.5;
 float band=exp(-b*b*11.);
 vec3 q=d;q.xz*=rot(.7);q.xy*=rot(.9);float n=textureLod(uN3,q*1.1+.3,0.).x,m=textureLod(uN3,q*3.1+.13,0.).x,l=textureLod(uN3,q*6.7+.41,0.).z;
 float dens=band*smoothstep(.25,.8,n*.6+m*.35+l*.15);float dust=smoothstep(.42,.66,textureLod(uN3,q*2.3+.7,0.).x*.7+l*.3)*exp(-b*b*40.);
 vec3 mw=mix(vec3(.10,.13,.3),vec3(.62,.42,.42),smoothstep(.2,.9,dens))*dens*1.15*(1.-.9*dust);
 mw+=starLayer(d.yzx,210.,.35,.09)*band*2.;
 return c+mw;}
`;
export const SKYF = `
uniform float uNight,uSunSize;
vec3 haze(vec3 d){d.y=max(d.y,.0004);return min(textureLod(uEnv,envUV(normalize(d)),0.).rgb,vec3(5.));}
vec3 sky(vec3 d){d.y=max(d.y,.0004);d=normalize(d);vec4 e=textureLod(uEnv,envUV(d),0.);vec3 c=e.rgb;
 float s=dot(d,uSun);float ang=acos(clamp(s,-1.,1.));float hz=smoothstep(-.02,.02,d.y+.012);
 float disc=smoothstep(uSunSize,uSunSize*.93,ang);float limb=sqrt(max(0.,1.-pow(ang/uSunSize,2.)));
 vec3 tr=exp(-vec3(.35,1.1,2.9)*(.09/(max(d.y,0.)+.055)));
 c+=disc*(.55+.45*limb)*tr*19.*(.35+.65*e.a)*smoothstep(-.12,.0,uSun.y);
 if(uNight>.01)c+=stars(d)*uNight*e.a*smoothstep(.0,.12,d.y);
 return c;}
`;
// textures baked on the GPU at start-up
export const BAKE3 = `in vec2 vUv;out vec4 o;uniform float uZ;
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 H(vec3 p,float n){p=mod(p,n);return vec3(pcg(uvec3(p)+uvec3(n)*17u))/4294967295.;}
float vn(vec3 p,float n){p*=n;vec3 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);float r=0.;
 for(int k=0;k<8;k++){vec3 c=vec3(k&1,(k>>1)&1,(k>>2)&1);vec3 g=normalize(H(i+c,n)*2.-1.+1e-4);vec3 w=mix(1.-f,f,c);r+=w.x*w.y*w.z*dot(g,p-i-c);}return r;}
float wo(vec3 p,float n){p*=n;vec3 i=floor(p),f=fract(p);float d=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 c=vec3(x,y,z);vec3 q=c+H(i+c,n)-f;d=min(d,dot(q,q));}return sqrt(d);}
void main(){vec3 p=vec3(vUv,uZ);float a=vn(p,4.)+vn(p+.3,8.)*.5+vn(p+.7,16.)*.25+vn(p,32.)*.12;
 float w=(1.-wo(p,5.))*.6+(1.-wo(p,10.))*.28+(1.-wo(p,20.))*.12;float b=vn(p+.1,8.)+vn(p+.5,16.)*.55+vn(p,32.)*.3;
 o=vec4(a*.62+.5,w,b*.62+.5,wo(p+.2,8.));}`;
export const BAKE2 = `in vec2 vUv;out vec4 o;
uvec3 pcg(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 H(vec2 p,float n){p=mod(p,n);return vec3(pcg(uvec3(p,n)))/4294967295.;}
float vn(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);float r=0.;for(int k=0;k<4;k++){vec2 c=vec2(k&1,k>>1);vec2 g=normalize(H(i+c,n).xy*2.-1.+1e-4);vec2 w=mix(1.-f,f,c);r+=w.x*w.y*dot(g,p-i-c);}return r;}
float wo(vec2 p,float n){p*=n;vec2 i=floor(p),f=fract(p);float d=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec2 c=vec2(x,y);vec2 q=c+H(i+c,n).xy-f;d=min(d,dot(q,q));}return sqrt(d);}
void main(){float a=0.,r=0.,s=.5,n=8.;for(int i=0;i<6;i++){float v=vn(vUv+float(i)*.37,n);a+=v*s;r+=(1.-abs(v)*2.2)*s;s*=.52;n*=2.;}
 o=vec4(a*.85+.5,r,wo(vUv,24.),vn(vUv+.2,64.)*.7+.5);}`;

// the sky: real single scattering + volumetric cloud deck, rendered into one HDR dome, a few bands per frame
export const SKYPASS = COMMON + `in vec2 vUv;out vec4 o;uniform float uCloud,uSkyGain;uniform vec3 uTint;
const float Re=6371e3,Ra=6451e3;const vec3 bR=vec3(5.8,13.5,33.1)*1e-6,bO=vec3(.65,1.88,.085)*1e-6;const float bM=9e-6;
float exitT(vec3 o,vec3 d,float R){float b=dot(o,d),c=dot(o,o)-R*R;return -b+sqrt(max(0.,b*b-c));}
vec3 dens(float h){return vec3(exp(-h/8e3),exp(-h/1.3e3),max(0.,1.-abs(h-25e3)/15e3));}
vec3 trans(vec3 p,vec3 s){float b=dot(p,s),c=dot(p,p)-Re*Re;float sh=1.;if(b<0.){float m=sqrt(max(0.,dot(p,p)-b*b));sh=smoothstep(-9e3,2e3,m-Re);}
 float L=exitT(p,s,Ra);vec3 od=vec3(0.);float dt=L/5.;for(int i=0;i<5;i++){vec3 q=p+s*(float(i)+.5)*dt;od+=dens(max(0.,length(q)-Re))*dt;}
 return exp(-(bR*od.x+bM*1.1*od.y+bO*od.z))*sh;}
vec3 atmo(vec3 rd,vec3 s,out vec3 T){vec3 p=vec3(0.,Re+300.,0.);float L=exitT(p,rd,Ra);float c=dot(rd,s);float pr=.0597*(1.+c*c),pm=hg(c,.78);
 vec3 od=vec3(0.),R=vec3(0.),M=vec3(0.);float t=0.;for(int i=0;i<14;i++){float u=(float(i)+1.)/14.;float t1=L*u*u;float dt=t1-t;vec3 q=p+rd*(t+dt*.5);vec3 d=dens(max(0.,length(q)-Re))*dt;od+=d;
  vec3 tr=trans(q,s)*exp(-(bR*od.x+bM*1.1*od.y+bO*od.z));R+=tr*d.x;M+=tr*d.y;t=t1;}
 T=exp(-(bR*od.x+bM*1.1*od.y));return (R*bR*pr+M*bM*pm)*26.;}
float cl(vec3 p,bool hi){vec3 q=p*vec3(1./9000.,1./5200.,1./9000.);q.x+=uTime*.0012;float base=textureLod(uN3,q,0.).y*.62+textureLod(uN3,q*.31+.2,0.).x*.55;
 float h=(p.y-1100.)/3600.;float cov=uCloud-.18*smoothstep(.15,1.,h)-.35*smoothstep(.12,0.,h);float far=length(p.xz)/52e3;cov+=.06*smoothstep(.15,.6,far);
 float d=base-(1.-cov);if(hi&&d>-.1)d-=(1.-textureLod(uN3,q*4.3,0.).y)*.16+(textureLod(uN3,q*11.,0.).z-.5)*.07;return sat(d*4.2);}
void main(){vec3 rd=envDir(vUv);vec3 T;vec3 s=normalize(uSun);vec3 c=atmo(rd,s,T);float a=1.;
 // cirrus veil
 {float t=9000./(rd.y+.05);vec2 q=rd.xz*t/26e3;q+=(textureLod(uN2,q*.2,0.).rg-.5)*.7;float n=textureLod(uN2,q*vec2(.5,.16)+uTime*2e-4,0.).x*.7+textureLod(uN2,q*vec2(1.7,.5),0.).x*.3;
  float d=smoothstep(.5,.8,n)*.55*smoothstep(0.,.12,rd.y)*uCloud*1.5;vec3 L=trans(vec3(0.,Re+9000.,0.),s);c+=d*L*(hg(dot(rd,s),.6)*9.+.35)*T*1.8;a*=1.-d*.5;}
 if(rd.y>.004){float t0=1100./rd.y,t1=min(4700./rd.y,t0+42e3);if(t0<9e4){const int N=22;float dt=(t1-t0)/float(N);float j=h12(gl_FragCoord.xy);float t=t0+dt*j;float tr=1.;vec3 L=vec3(0.);
  vec3 sl=trans(vec3(0.,Re+2600.,0.),s);float ph=hg(dot(rd,s),.72)*.75+hg(dot(rd,s),-.15)*.5;vec3 amb=textureLod(uN3,vec3(.5),0.).x*c*.0+vec3(.05,.075,.13)*(.25+4.*max(0.,s.y+.1));
  for(int i=0;i<N;i++){vec3 p=rd*t;float d=cl(p,true);if(d>.005){float od=0.;vec3 q=p;float st=260.;for(int k=0;k<4;k++){q+=s*st;od+=cl(q,k<2)*st;st*=1.9;}
    float be=exp(-od*.0016)*.75+exp(-od*.0004)*.25;float pw=1.-exp(-d*3.);vec3 S=sl*be*pw*ph*32.+amb*(.4+.6*(p.y-1100.)/3600.);float at=exp(-d*dt*.0022);L+=tr*(1.-at)*S;tr*=at;if(tr<.02)break;}t+=dt;}
  float hz=exp(-t0/5.2e4);vec3 back=c;c=mix(back,back*tr+L*T*.0+L*mix(T,vec3(1.),.35),hz);a*=mix(1.,tr,hz);}}
 c*=uSkyGain;c=mix(c,vec3(dot(c,vec3(.3,.5,.2)))*uTint*1.4,.18+.42*smoothstep(-.01,-.07,uSun.y)*smoothstep(.16,.0,rd.y));o=vec4(max(c,0.)+vec3(.0012,.0018,.0042),a);}`;

// ---------- the floor: a damped 2-D wave equation every world listens to ----------
export const WAVE = `in vec2 vUv;layout(location=0) out vec4 o;layout(location=1) out vec4 oD;uniform sampler2D uA,uB;uniform vec2 uPx;uniform vec4 uDrop[12];uniform vec4 uCol[12];uniform int uND;uniform float uDamp,uC,uFade,uSpread;uniform vec2 uShift;
void main(){vec2 u=vUv+uShift;vec4 s=texture(uA,u);vec2 l2=texture(uA,u-vec2(uPx.x,0)).xy,r2=texture(uA,u+vec2(uPx.x,0)).xy,d2=texture(uA,u-vec2(0,uPx.y)).xy,t2=texture(uA,u+vec2(0,uPx.y)).xy;float l=l2.x,r=r2.x,d=d2.x,t=t2.x;
 float lap=(l+r+d+t)*.5-2.*s.x;float dg=texture(uA,u+uPx).x+texture(uA,u-uPx).x+texture(uA,u+vec2(uPx.x,-uPx.y)).x+texture(uA,u-vec2(uPx.x,-uPx.y)).x;
 lap=(4.*(l+r+d+t)+dg-20.*s.x)/6.;float v=mix(s.y,(l2.y+r2.y+d2.y+t2.y)*.25,.055)+lap*uC;v*=uDamp;v-=s.x*.0006;
 vec4 D=(texture(uB,u-vec2(uPx.x,0)*2.)+texture(uB,u+vec2(uPx.x,0)*2.)+texture(uB,u-vec2(0,uPx.y)*2.)+texture(uB,u+vec2(0,uPx.y)*2.))*.25;D=mix(texture(uB,u),D,uSpread)*uFade;
 for(int i=0;i<uND;i++){vec2 q=(vUv-uDrop[i].xy)/uDrop[i].z;float g=exp(-dot(q,q));v+=uDrop[i].w*g*(1.-dot(q,q)*.9);D+=vec4(uCol[i].rgb,1.)*uCol[i].w*exp(-dot(q,q)*.35);}
 vec2 e=abs(u-.5)*2.;float ed=smoothstep(1.,.86,max(e.x,e.y));v*=mix(.9,1.,ed);float h=(s.x+v)*mix(.97,1.,ed);
 if(u.x<0.||u.y<0.||u.x>1.||u.y>1.){h=0.;v=0.;D=vec4(0.);}
 o=vec4(clamp(h,-4.,4.),clamp(v,-2.,2.),mix(s.z,abs(v),.2),0.);oD=min(D,vec4(6.));}`;
