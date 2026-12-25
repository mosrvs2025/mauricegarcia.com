import { COMMON, SKYF } from '../../single-sun/src/glsl.js';
import { VIN } from '../../single-sun/src/core.js';
export const ST = COMMON + SKYF + `uniform float uDay,uKick,uMir,uLit;uniform vec3 uTA,uTB;uniform vec4 uGlow,uEw;uniform float uEk;uniform vec3 uEs;
vec3 echoC(vec3 p,vec3 n){float d=length(p-uEs);float k=.22+.78*sat(dot(n,(uEs-p)/max(d,.01)));float a=0.;for(int i=0;i<4;i++){float r=uEw[i];if(r<=0.)continue;float x=d-r;a+=(exp(-x*x*70.)*1.9+(x<0.?exp(x*1.25)*.30:0.))*exp(-r*.20);}float l=smoothstep(.14,.0,abs(fract(d*4.5)-.5));return mix(vec3(.12,1.,.88),vec3(.52,.34,1.),sat(d*.17))*a*k*(.30+1.1*l);}

float bx(vec2 p,vec2 b,float s){vec2 d=abs(p)-b;return smoothstep(s,-s,max(d.x,d.y));}
// a dark photo studio: two tall strip lights, one overhead softbox
vec3 studio(vec3 d){vec3 c=vec3(.006,.008,.014)+mix(vec3(.010,.014,.026),vec3(.0),smoothstep(-.2,.9,d.y));
 float z=max(abs(d.z),.05);vec2 a=vec2(d.x-.95,d.y-.15);c+=uTA*bx(vec2(atan(d.x,d.z)-1.15,d.y-.22),vec2(.13,.62),.10)*5.;c+=uTB*bx(vec2(atan(d.x,d.z)+1.15,d.y-.22),vec2(.13,.62),.10)*5.;
 c+=vec3(.9,.95,1.)*bx(vec2(d.x,d.z-.25)/max(d.y,.05),vec2(.75,.28),.12)*step(0.,d.y)*1.8;c+=mix(uTA,uTB,.5)*exp(-abs(d.y)*7.)*.10;return c*uLit;}
vec3 skd(vec3 d){vec3 c=sky(d);float h=smoothstep(.10,.40,uSun.y);if(h>.001){float l=dot(c,vec3(.33,.5,.17));vec3 b=mix(vec3(.035,.13,.50),vec3(.36,.60,.92),exp(-max(d.y,0.)*3.6));float cl=smoothstep(.16,.62,l);vec3 k=b*.95+mix(c*.25,vec3(1.,.96,.90)*l*1.15,cl)*(.35+.65*cl);c=mix(c,k,h);}return c;}
vec3 env(vec3 d){vec3 c=studio(d);if(uDay>.001)c=mix(c,min(skd(vec3(d.x,abs(d.y),d.z)),vec3(16.)),uDay);return c;}
vec3 bgc(vec3 d){vec3 dd=vec3(d.x,abs(d.y),d.z);float r=length(dd.xy/max(-dd.z,.2)-vec2(0.,.16));vec3 c=vec3(.004,.005,.010)+(mix(uTB,uTA,smoothstep(-.7,.7,dd.x+.25*sin(uTime*.13)))*exp(-r*r*2.6)*.034+vec3(.004,.005,.011)*exp(-r*1.4))*(1.+uKick*.35)*uLit;
 float n=textureLod(uN3,dd*.7+vec3(0.,uTime*.012,0.),0.).x;c*=.55+.9*n;if(uDay>.001)c=mix(c,skd(dd),uDay);return c;}
`;
export const BG = ST + `in vec2 vUv;out vec4 o;void main(){vec3 d=rayDir(vUv);d.y*=uMir;o=vec4(bgc(d),900.);}`;
// ---- device slab: aA = part(0 edge,1 front,2 back), uv, _
export const XF = `uniform mat3 uPM;uniform vec4 uPP;uniform vec4 uDim;vec3 W(vec3 p){return uPM*p*uPP.w+uPP.xyz;}\n`;
export const PHV = ST + XF + VIN + `out vec3 vP,vN;out vec4 vA;void main(){vP=W(aP);vN=uPM*aN;vA=aA;gl_Position=uVP*vec4(vP*vec3(1.,uMir,1.),1.);}`;
export const BOLT = `
float sdr(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float along(vec2 p,vec2 b){float x=sat(abs(p.x)/b.x),y=p.y/b.y;return y<-.93?.10*x:y>.93?.90+.10*(1.-x):mix(.10,.90,(y+.93)/1.86);}
// uCh: head position 0..1, brightness, colour mix (red when draining), burst
uniform vec4 uCh;
float bn(float s,float k,float tk){return (textureLod(uN3,vec3(s*(.55+.35*k)+k*.37,tk*.137,k*.21),0.).x-.5)*.62+(textureLod(uN3,vec3(s*(2.3+k)+.3,tk*.173,k*.4),0.).x-.5)*.20;}
vec3 bolts(vec2 p,vec2 b,float r){float d=sdr(p,b,r),s=along(p,b);vec3 A=mix(vec3(.30,.95,1.),vec3(1.,.22,.18),uCh.z),B=mix(vec3(.58,.44,1.),vec3(1.,.45,.12),uCh.z);vec3 c=vec3(0.);float side=p.x<0.?0.:7.;
 for(int k=0;k<3;k++){float f=float(k);float tk=floor(uTime*(17.+f*5.)+f*.37);float n=bn(s+side,f,tk),n2=bn(s+side+.004,f,tk);float a=mix(.06,.34,f*.5)*(1.+uCh.w*1.3)*smoothstep(0.,.06,s)*smoothstep(1.,.94,s);float sl=(n2-n)*a/.014;float e=abs(d-n*a-.010*f)/sqrt(1.+sl*sl);float on=smoothstep(uCh.x+.012,uCh.x-.02,s);float w=(.0021-.0004*f)*(1.+uCh.w);c+=mix(A,B,f*.5+.3*sin(s*9.+uTime))*w/(e+.0011)*on*(k==0?1.1:.5)*exp(-e*(k==0?7.:13.));}
 float hd=exp(-pow((s-uCh.x)*60.,2.))*exp(-abs(d)*22.)+.12*exp(-pow((s-uCh.x)*16.,2.))*exp(-abs(d)*7.);c+=mix(A,vec3(1.),.45)*hd*5.*step(.001,uCh.x)*step(uCh.x,1.03);
 
 return c*uCh.y;}
`;
export const PHF = ST + XF + BOLT + `in vec3 vP,vN;in vec4 vA;uniform sampler2D uSA,uSB;uniform vec4 uScr,uRp[4];uniform vec2 uAl2;out vec4 o;
// uDim: half w, half h, radius, bezel | uScr: brightness, xfade, dim, round
void main(){vec3 v=normalize(vP-uCam*vec3(1.,uMir,1.));vec3 n=normalize(vN);if(dot(n,v)>0.)n=-n;vec3 r=reflect(v,n);float f=pow(1.-sat(dot(n,-v)),5.);vec3 c;
 if(vA.x<.5){float g=textureLod(uN2,vP.xy*vec2(.2,3.),0.).x;c=vec3(.05,.055,.065)*(.5+g)+env(r)*vec3(.72,.76,.84)*(.62+.38*f);}
 else if(vA.x>1.5){c=vec3(.010,.013,.022)+env(r)*(.06+.94*f);}
 else{vec2 p=vA.yz*uDim.xy;vec2 b=uDim.xy-uDim.w;float d=sdr(p,b,max(.001,uDim.z-uDim.w));float in_=smoothstep(.003,-.003,d);vec2 u=p/b*.5+.5;vec2 g=vec2(0.);float rl=0.;
  for(int i=0;i<4;i++){if(uRp[i].z<0.)continue;vec2 q=p-uRp[i].xy;float l=length(q),t=uRp[i].z;float x=(l-t*1.25)*9.;float w=sin(x*3.)*exp(-x*x)*exp(-t*1.6)*uRp[i].w;g+=q/max(l,.01)*w;rl+=abs(w);}
  u-=g*.055;u.y=1.-u.y;vec3 a=texture(uSA,u).rgb,q=texture(uSB,u).rgb;vec3 s=mix(a,q,uScr.y);s=pow(s,vec3(2.2));s*=uScr.x*(1.35+.75*uDay);s+=vec3(.25,.8,1.)*rl*.22*uScr.x;s*=1.-uScr.z;
  c=vec3(.0015)+s*in_;c+=bolts(p,b,max(.001,uDim.z-uDim.w))*(.55+.45*in_);float ao=length(p-uAl2);c*=1.-.35*exp(-ao*ao*9.)*step(uAl2.y,50.);
  vec3 e=env(normalize(r+vec3(g*.5,0.)));c+=min(e,vec3(6.))*(.030*(1.-.6*uDay)+.97*f)*.9;}
 o=vec4(min(max(c,0.),vec3(40.)),length(vP-uCam));}`;
export const AUV = ST + XF + `out vec2 vQ;uniform float uPad;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q*(uDim.xy+uPad);vec3 p=W(vec3(vQ,.02));gl_Position=uVP*vec4(p*vec3(1.,uMir,1.),1.);}`;
export const AUF = ST + XF + BOLT + `in vec2 vQ;uniform float uHalo;uniform vec3 uHc;out vec4 o;void main(){vec2 b=uDim.xy-uDim.w;float d=sdr(vQ,b,max(.001,uDim.z-uDim.w));vec2 e=smoothstep(uDim.xy+.64,uDim.xy+.05,abs(vQ));vec3 c=bolts(vQ,b,max(.001,uDim.z-uDim.w))*smoothstep(-.01,.03,d)*e.x*e.y;float s=along(vQ,b);float on=smoothstep(uCh.x+.06,uCh.x-.08,s);c+=mix(vec3(.16,.62,1.),mix(vec3(.45,.30,1.),vec3(1.,.15,.10),uCh.z),.45)*exp(-max(d,0.)*4.2)*smoothstep(-.02,.05,d)*uCh.y*on*.16*e.x*e.y;c+=uHc*uHalo*exp(-max(d,0.)*3.4)*smoothstep(-.02,.06,d)*e.x*e.y;o=vec4(c,0.);}`;
// ---- a captured screen, leaving: burn / shatter / lamp / cube (aP.xy = 0..1, aN.xy = shard centre, aA = randoms)
export const SHV = ST + XF + VIN + `uniform vec4 uS;uniform vec2 uHit;out vec2 vU;out vec3 vP,vN;out float vK;
vec3 rx(vec3 p,vec3 a,float t){return p*cos(t)+cross(a,p)*sin(t)+a*dot(a,p)*(1.-cos(t));}
void main(){vec2 b=uDim.xy-uDim.w;float t=uS.y;vec3 p=vec3((aP.xy*2.-1.)*b,.012),n=vec3(0.,0.,1.);vK=1.;
 if(uS.x<.5){}else if(uS.x<1.5){float w=t*.5;p.z+=.10*sin(aP.y*5.+uTime*2.)*w*(1.-aP.y)+.16*w*w;n=normalize(vec3(0.,-.5*cos(aP.y*5.+uTime*2.)*w,1.));}
 else if(uS.x<2.5){vec3 q=vec3((aN.xy*2.-1.)*b,.012);float dl=length((aN.xy-uHit)*vec2(.46,1.))*.55;float s=max(0.,t*1.5-dl);vec3 l=p-q;vec3 ax=normalize(aA.xyz*2.-1.+.001);float an=s*(3.+7.*aA.w);l=rx(l,ax,an);n=rx(n,ax,an);vec2 od=(aN.xy-uHit)*vec2(.9,1.6);vec3 v=vec3(od*2.2,1.)*vec3(1.,1.,.8+2.6*aA.y)+(aA.xyz-.5)*1.2;q+=v*s*(.75+.5*aA.x)+vec3(0.,-2.6*s*s,0.);p=q+l;vK=1.-smoothstep(1.15,1.6,s);}
 else if(uS.x<3.5){float y=aP.y;float e=t*1.55;float k=smoothstep(0.,1.,sat(e*1.25-(y)*.45));vec2 tg=vec2((uHit.x*2.-1.)*b.x,-b.y-.05);float yy=mix(p.y,tg.y,smoothstep(0.,1.,sat(e*1.5-y*.62)));float nr=smoothstep(0.,1.,sat(e*2.-(1.-0.)*(y)*.95));p.x=mix(p.x,tg.x+(aP.x-.5)*.10,nr);p.y=yy;p.z+=.10*sin(k*3.14);n=normalize(vec3((aP.x-.5)*-nr,0.,1.));vK=1.-smoothstep(.80,.93,t+(1.-y)*.04);}
 else{float a=t*1.65;float w=b.x;p.z-=.0;vec3 c=vec3(p.x+w,p.y,0.);float ca=cos(a),sa=sin(a);p=vec3(-w+c.x*ca-0.*sa,p.y,.012+c.x*sa*1.0+.02);p.x-=t*.12;n=vec3(-sa,0.,ca);vK=1.-smoothstep(.86,1.,t);}
 vU=aP.xy;vP=W(p);vN=uPM*n;gl_Position=uVP*vec4(vP*vec3(1.,uMir,1.),1.);}`;
export const SHF = ST + `in vec2 vU;in vec3 vP,vN;in float vK;uniform sampler2D uSA;uniform vec4 uS;uniform vec2 uHit;uniform vec4 uDim;out vec4 o;
void main(){vec3 v=normalize(vP-uCam*vec3(1.,uMir,1.));vec3 n=normalize(vN);bool bk=!gl_FrontFacing;vec2 b=uDim.xy-uDim.w;vec2 pp=abs((vU*2.-1.)*b)-b+uDim.z-uDim.w;float rd=length(max(pp,0.))-(uDim.z-uDim.w);if(rd>0.||vK<=.001)discard;
 vec3 c=pow(texture(uSA,vec2(vU.x,1.-vU.y)).rgb,vec3(2.2))*1.35*uS.z;
 if(uS.x>.5&&uS.x<1.5){float nn=textureLod(uN2,vU*vec2(.55,1.1)*.9+uS.w,0.).x*.62+textureLod(uN2,vU*vec2(1.9,3.8)+uS.w,0.).x*.38;float ds=length((vU-uHit)*vec2(.55,1.15));float k=ds*.62+(nn-.5)*.62+.16-uS.y*1.30;if(k<0.)discard;float ed=exp(-k*46.),ch=smoothstep(.0,.13,k);c*=mix(vec3(.03,.012,.006),vec3(1.),ch);c+=vec3(1.,.33,.05)*ed*9.*(.6+.8*textureLod(uN2,vU*3.+uTime*.25,0.).x)+vec3(1.,.72,.30)*exp(-k*150.)*14.;}
 if(bk)c=c*.10+vec3(.006,.008,.014);if(dot(n,v)>0.)n=-n;vec3 r=reflect(v,n);float f=.05+.95*pow(1.-sat(dot(n,-v)),5.);if(uS.x>1.5)c+=min(env(r),vec3(5.))*f*smoothstep(0.,.05,uS.y);
 o=vec4(min(c*vK,vec3(40.)),length(vP-uCam));}`;
// ---- Alfie: a real liquid. metaballs + capsules, a glass face, eyes that mean it
export const ALF = ST + `in vec2 vUv;out vec4 o;uniform vec4 uAl,uAx,uLk,uEy,uGa[12],uGb[12];uniform float uRl,uEn;uniform int uNG;
// uAx: squash axis, scale | uLk: look x,y, blink, mood | uEy: eye size, xx, happy, zap
float cap(vec3 p,vec4 a,vec4 b){vec3 d=b.xyz-a.xyz,q=p-a.xyz;float l=dot(d,d);float h=l>1e-6?sat(dot(q,d)/l):0.;return length(q-d*h)-mix(a.w,b.w,h);}
vec3 loc(vec3 p){vec3 q=p-uAl.xyz;float s=uAx.w,t=1./sqrt(s);float a=dot(q,uAx.xyz);vec3 e=q-uAx.xyz*a;return uAx.xyz*(a/s)+e/t;}
float body(vec3 p){vec3 q=loc(p);float w=.012*sin(q.x*13.+uTime*3.)*sin(q.y*11.-uTime*2.3)*sin(q.z*12.+uTime);return (length(q)-uAl.w*(1.+w*1.6))*min(uAx.w,1./sqrt(uAx.w));}
float map(vec3 p){float d=body(p);for(int i=0;i<uNG;i++){if(uGa[i].w<=0.)continue;d=smin(d,cap(p,uGa[i],uGb[i]),uAl.w*.42);}return d;}
void main(){vec3 rd=rayDir(vUv),ro=uCam;ro.y*=uMir;rd.y*=uMir;float R=uAl.w*2.3;vec3 cc=uAl.xyz;for(int i=0;i<uNG;i++){if(uGa[i].w>0.)R=max(R,max(length(uGa[i].xyz-cc),length(uGb[i].xyz-cc))+.08);}
 vec3 oc=ro-cc;float b=dot(oc,rd),h=b*b-dot(oc,oc)+R*R;if(h<0.)discard;h=sqrt(h);float t=max(.02,-b-h),e=-b+h;bool hit=false;for(int i=0;i<72;i++){float d=map(ro+rd*t);if(d<.0012){hit=true;break;}t+=d*.85;if(t>e)break;}if(!hit)discard;
 vec3 p=ro+rd*t;vec2 k=vec2(.0025,-.0025);vec3 n=normalize(k.xyy*map(p+k.xyy)+k.yyx*map(p+k.yyx)+k.yxy*map(p+k.yxy)+k.xxx*map(p+k.xxx));
 vec3 r=reflect(rd,n);float fr=pow(1.-sat(dot(n,-rd)),4.);float g=sat(.5+(p.y-cc.y)/uAl.w*.42+(p.x-cc.x)/uAl.w*-.25);vec3 V=mix(vec3(.69,.12,.16),vec3(.27,.19,1.),uEn),B=mix(vec3(.36,.13,.17),vec3(.08,.52,.96),uEn);vec3 al=mix(B,V,g);
 // light travels through the goo
 float th=0.;for(int i=1;i<5;i++){float s=float(i)*.055;th+=max(0.,s-max(0.,map(p-n*.02+normalize(vec3(.2,.7,-.5))*s)))*.0+max(0.,-map(p+rd*s))*3.;}float sss=exp(-th*1.5);
 vec3 c=al*(.13+.42*sat(dot(n,normalize(vec3(-.3,.8,.5))))+.55*sss*.6)*(.55+.45*uLit+uDay*.9)+al*fr*1.5;c+=min(env(r),vec3(8.))*(.05+.95*fr)*.85;
 // the face plate
 vec3 q=loc(p)/uAl.w;vec3 F=normalize(uCam*vec3(1.,1.,1.)-cc);F=normalize(F+uR*uLk.x*.55+uU*uLk.y*.5);vec3 X=normalize(cross(vec3(0.,1.,0.),F));vec3 Y=cross(F,X);vec2 fc=vec2(dot(q,X),dot(q,Y));fc=rot(uRl)*fc;float fz=dot(q,F);float bd=body(p);
 if(fz>0.&&bd<.05+.35*uEy.y){float rr=length(fc);float pl=smoothstep(.84,.80,rr);vec3 ink=vec3(.0045,.006,.011)+vec3(.02,.03,.06)*smoothstep(.2,.8,rr)*.6;ink+=min(env(r),vec3(9.))*(.035+.9*fr);float gl=smoothstep(.10,.0,abs(length(fc-vec2(-.04,.02))-.70))*smoothstep(.0,.6,fc.y-.1)*smoothstep(.1,-.5,fc.x);ink+=vec3(.5,.7,1.)*gl*.10;
  float ey=0.;vec2 lk=uLk.xy*.10;for(int s=0;s<2;s++){float sx=s==0?-1.:1.;vec2 u=fc-vec2(sx*.285,.10)-lk;if(uEy.y>.5){float a=min(abs(u.x+u.y),abs(u.x-u.y))*.707;ey=max(ey,smoothstep(.048,.028,a)*smoothstep(.17,.15,max(abs(u.x),abs(u.y))));}else if(uEy.z>.5){float a=abs(length(u-vec2(0.,-.07))-.145);ey=max(ey,smoothstep(.044,.026,a)*smoothstep(-.06,.0,u.y));}else{vec2 w=vec2(.135,.195*max(.06,uLk.z))*uEy.x;ey=max(ey,smoothstep(1.05,.93,length(u/w)));}}
  ink+=vec3(1.,1.02,1.08)*ey*(1.9+uKick*.5);if(uEy.z>.5){vec2 u=fc-vec2(0.,-.13)-lk;float a=abs(length(u)-.12);ink+=vec3(1.)*smoothstep(.036,.02,a)*smoothstep(.02,-.05,u.y)*1.5;}
  c=mix(c,ink,pl);c+=al*exp(-pow((rr-.86)*15.,2.))*1.1*smoothstep(0.,.3,fz);}
 c+=vec3(.35,.8,1.)*uEy.w*(fr*2.5+.25);if(uEk>.001)c=mix(c,c*.30,uEk)+echoC(p,n)*uEk*1.5;o=vec4(min(c,vec3(40.)),length(p-uCam*vec3(1.,uMir,1.)));gl_FragDepth=depthOf(t*dot(rd,uF*vec3(1.,uMir,1.)));}`;
export const FLV = ST + `out vec3 vP;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=vec3(uCam.x+q.x*700.,0.,q.y*400.-390.);gl_Position=uVP*vec4(vP,1.);}`;
export const FLF = ST + `in vec3 vP;uniform sampler2D uRf;uniform vec2 uSc;uniform float uClip;out vec4 o;void main(){if(vP.z<uClip)discard;vec3 v=vP-uCam;float D=length(v);v/=D;vec2 q=vP.xz;vec4 W=waveAt(q);float e=.03;vec2 n=vec2(waveAt(q+vec2(e,0.)).x-waveAt(q-vec2(e,0.)).x,waveAt(q+vec2(0.,e)).x-waveAt(q-vec2(0.,e)).x)*.9;vec2 u=gl_FragCoord.xy*uSc;float rg=.006+.010*textureLod(uN2,q*.3,0.).x;vec3 c=vec3(0.);float j=h12(gl_FragCoord.xy+fract(uTime)*61.)*6.28;for(int i=0;i<9;i++){float a=float(i)*2.4+j,r=sqrt((float(i)+.5)/9.)*rg;c+=max(texture(uRf,clamp(u+vec2(cos(a)*.6,sin(a)*1.8)*r-n,.002,.998)).rgb,0.);}c/=9.;
 float f=.10+.90*pow(1.-sat(-v.y),3.2);c*=f*mix(.85,1.,uDay);vec4 Dy=dyeAt(q);c+=Dy.rgb*(.02+abs(W.y)*9.+W.x*W.x*3.);vec3 d=v;d.y=.004;float fg=1.-exp(-max(0.,D-6.)*.045);c=mix(c,bgc(d),fg);o=vec4(min(c,vec3(40.)),D);}`;
export const PAV = COMMON + `uniform sampler2D uP,uQ2;uniform float uPH,uMir;out vec4 vC;void main(){ivec2 i=ivec2(gl_VertexID&31,gl_VertexID>>5);vec4 p=texelFetch(uP,i,0);vC=texelFetch(uQ2,i,0);gl_Position=uVP*vec4(p.xyz*vec3(1.,uMir,1.),1.);if(vC.w<=0.)gl_Position=vec4(2.,2.,2.,1.);float s=p.w*uPH/(uTan.y*max(gl_Position.w,.05));gl_PointSize=clamp(s,1.5,90.);vC.rgb*=min(1.,s*s*.4);}`;
export const PAF = `in vec4 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(vC.rgb*(exp(-r*9.)*2.+exp(-r*2.5)*.25)*vC.w,0.);}`;
// beams of light between devices
export const LKV = ST + `uniform vec3 uLA,uLB;out float vS,vT;void main(){float t=float(gl_VertexID>>1)/40.;float s=float(gl_VertexID&1)*2.-1.;vec3 m=mix(uLA,uLB,.5)+vec3(0.,.5+.25*length(uLB-uLA)*.5,.3);vec3 p=mix(mix(uLA,m,t),mix(m,uLB,t),t);vec3 d=mix(m-uLA,uLB-m,t);vec3 r=normalize(cross(d,p-uCam));p+=r*s*.035;vS=s;vT=t;gl_Position=uVP*vec4(p*vec3(1.,uMir,1.),1.);}`;
export const LKF = ST + `in float vS,vT;uniform float uLO,uLP;uniform vec4 uLC;out vec4 o;void main(){float w=exp(-vS*vS*9.)*.9+exp(-vS*vS*2.)*.12;float p=pow(.5+.5*sin(vT*22.-uTime*7.),8.)*.8+.12+3.*exp(-pow((vT-uLP)*14.,2.));o=vec4(mix(mix(vec3(.18,.85,.95),vec3(.52,.40,1.),vT),uLC.rgb,uLC.a)*w*p*uLO*smoothstep(0.,.06,vT)*smoothstep(1.,.94,vT),0.);}`;
