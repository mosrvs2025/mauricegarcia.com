import { COMMON } from './glsl.js';
export const DOWN = `in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform float uFirst;
vec3 f(vec2 u){vec3 c=max(min(texture(uT,u).rgb,vec3(40.)),0.);if(uFirst>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.35,2.2,l);c/=1.+l*.03;}return c;}
void main(){o=vec4((f(vUv)*4.+f(vUv+uPx)+f(vUv-uPx)+f(vUv+vec2(uPx.x,-uPx.y))+f(vUv-vec2(uPx.x,-uPx.y)))/8.,1.);}`;
export const UP = `in vec2 vUv;out vec4 o;uniform sampler2D uT,uB;uniform vec2 uPx;uniform float uK;
void main(){vec3 s=vec3(0.);s+=texture(uT,vUv+vec2(-uPx.x*2.,0.)).rgb+texture(uT,vUv+vec2(uPx.x*2.,0.)).rgb+texture(uT,vUv+vec2(0.,uPx.y*2.)).rgb+texture(uT,vUv-vec2(0.,uPx.y*2.)).rgb;
 s+=2.*(texture(uT,vUv+uPx).rgb+texture(uT,vUv-uPx).rgb+texture(uT,vUv+vec2(uPx.x,-uPx.y)).rgb+texture(uT,vUv+vec2(-uPx.x,uPx.y)).rgb);o=vec4(texture(uB,vUv).rgb+s/12.*uK,1.);}`;
export const RAYS = `in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform vec2 uL;uniform float uLen,uTh;uniform float uJ;
float h(vec2 p){return fract(52.9829*fract(dot(p,vec2(.06711,.00584))));}
void main(){vec2 d=(uL-vUv)*uLen/14.;vec2 u=vUv+d*h(gl_FragCoord.xy+uJ)*uTh;vec3 c=vec3(0.);float w=1.,ws=0.;for(int i=0;i<14;i++){c+=min(texture(uT,u).rgb,vec3(6.))*w;ws+=w;w*=.93;u+=d;}o=vec4(c/ws,1.);}`;
export const DOF = `in vec2 vUv;out vec4 o;uniform sampler2D uT;uniform vec2 uPx;uniform vec3 uFoc;
float coc(float z){return clamp(abs(1./max(z,.05)-1./uFoc.x)*uFoc.x*uFoc.y,0.,1.)*uFoc.z;}
void main(){vec4 s=texture(uT,vUv);float c0=coc(s.a);vec3 c=min(s.rgb,vec3(24.));float w=1.;float mx=c0;
 float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.28;
 for(int i=1;i<30;i++){float r=sqrt(float(i)/30.)*uFoc.z;a+=2.39996;vec4 t=texture(uT,vUv+vec2(cos(a),sin(a))*r*uPx);float k=coc(t.a);if(t.a>s.a)k=min(k,c0*1.6);float q=smoothstep(r-1.5,r+.5,k);vec3 x=min(t.rgb,vec3(24.));q*=1.+dot(x,vec3(.12));c+=x*q;w+=q;}
 o=vec4(c/w,c0/max(uFoc.z,.001));}`;
export const FINAL = COMMON + `in vec2 vUv;out vec4 o;uniform sampler2D uT,uBl,uRy,uDf,uFrz;uniform vec2 uRes,uPx;uniform vec4 uGrade,uFx,uWarp;uniform vec3 uLift,uGain,uFade,uRayC;uniform float uDofOn,uFrzA,uFrzZ,uRayK,uGray,uPort;
// uGrade: exposure, contrast, saturation, bloom | uFx: chroma, radial blur, grain, vignette | uWarp: ring centre xy, radius, strength
vec3 tone(vec3 x){const mat3 A=mat3(.842479,.042328,.042376,.078434,.878469,.078434,.079224,.079166,.879143),B=mat3(1.19688,-.052897,-.052972,-.098021,1.151903,-.098043,-.099030,-.098961,1.151074);
 x=A*max(x,1e-6);x=clamp((log2(x)+12.47393)/16.5,0.,1.);vec3 a=x*x,b=a*a;x=15.5*b*a-40.14*b*x+31.96*b-6.868*a*x+.4298*a+.1191*x-.00232;return x;}
vec3 fin(vec3 x){const mat3 B=mat3(1.19688,-.052897,-.052972,-.098021,1.151903,-.098043,-.099030,-.098961,1.151074);x=B*x;return pow(max(x,0.),vec3(2.2));}
vec3 S(vec2 u){vec3 c=max(texture(uT,u).rgb,0.);if(uDofOn>.5){vec4 d=texture(uDf,u);c=mix(c,d.rgb,smoothstep(.04,.22,d.a));}return c;}
float L(vec3 c){return sqrt(dot(min(c,4.),vec3(.3,.6,.1)));}
vec3 AA(vec2 u){vec3 m=S(u);float l=L(m),a=L(S(u+vec2(-uPx.x,-uPx.y))),b=L(S(u+vec2(uPx.x,-uPx.y))),c=L(S(u+vec2(-uPx.x,uPx.y))),d=L(S(u+uPx));float mn=min(l,min(min(a,b),min(c,d))),mx=max(l,max(max(a,b),max(c,d)));if(mx-mn<max(.03,mx*.1))return m;
 vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float r=1./(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.008));g=clamp(g*r,-6.,6.)*uPx;vec3 A=.5*(S(u+g*(-.1667))+S(u+g*.1667));vec3 B=A*.5+.25*(S(u-g*.5)+S(u+g*.5));float lb=L(B);return lb<mn||lb>mx?A:B;}
void main(){vec2 u=vUv,c=u-.5;float asp=uRes.x/uRes.y;
 if(uWarp.w>0.){vec2 d=(u-uWarp.xy)*vec2(asp,1.);float r=length(d);float q=(r-uWarp.z)/(.05+uWarp.z*.12);u-=d/max(r,1e-3)*vec2(1./asp,1.)*q*exp(-q*q)*uWarp.w;}
 vec3 s;if(uFx.y>.002){s=vec3(0.);float j=h12(gl_FragCoord.xy+fract(uTime)*91.);for(int i=0;i<12;i++){float k=(float(i)+j)/12.*uFx.y*dot(c,c)*2.4;vec2 w=u-c*k;float q=uFx.x*dot(c,c);vec3 x=S(w);if((i&1)==0){x.r=S(w-c*q).r;}else x.b=S(w+c*q).b;s+=min(x,vec3(30.));}s/=12.;}else s=AA(u);
 float ca=uFx.x*dot(c,c);if(ca>1e-5&&uFx.y<=.002){s.r=mix(s.r,S(u-c*ca).r,.9);s.b=mix(s.b,S(u+c*ca).b,.9);}
 vec3 b=texture(uBl,u).rgb;s=mix(s,b*.2,sat(uGrade.w*.26));s+=b*uGrade.w*.05;s+=texture(uRy,u).rgb*uRayC*uRayK;
 s*=uGrade.x;s*=mix(1.,smoothstep(1.25,.25,length(c*vec2(mix(1.,asp,.35),1.))*1.25),uFx.w);
 if(uFrzA>0.){vec3 f=texture(uFrz,.5+(vUv-.5)*uFrzZ).rgb;s=mix(s,f,uFrzA);}
 s=s*uFade.x+vec3(1.,.93,.82)*uFade.y*3.;
 vec3 t=tone(s);t=pow(t,vec3(uGrade.y));float l=dot(t,vec3(.2126,.7152,.0722));t=l+(t-l)*uGrade.z;t=t*uGain+uLift*(1.-t);t=fin(max(t,0.));
 float g=h33(vec3(gl_FragCoord.xy,fract(uTime*7.13)*997.)).x-.5;vec3 e=pow(max(t,0.),vec3(1./2.2));e+=g*uFx.z*(1.-.6*e);
 o=vec4(e,1.);}`;
export const COPY = `in vec2 vUv;out vec4 o;uniform sampler2D uT;void main(){o=texture(uT,vUv);}`;
