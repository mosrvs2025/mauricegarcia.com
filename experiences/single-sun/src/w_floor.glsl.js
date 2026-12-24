import { COMMON, SKYF } from './glsl.js';
// ---------- 0 : the drop ----------
export const DROP = COMMON + SKYF + `in vec2 vUv;out vec4 o;uniform vec4 uD;uniform vec3 uLean;uniform float uIris,uFall,uGlow;uniform vec3 uIn;
// uD: y offset, stretch, wobble, neck
float map(vec3 p){p.y-=uD.x;p.xy-=uLean.xy*(1.-smoothstep(-1.2,1.6,p.y))*.6;float y=p.y;float st=1.+uD.y;p.y/=st;p.xz*=sqrt(st);
 float a=atan(p.x,p.z);float r=1.+uD.z*(.05*sin(p.y*3.2+uTime*9.)+.035*sin(a*2.+uTime*7.)*(1.-p.y*p.y))+.012*sin(p.y*5.+uTime*2.2);
 float s=length(p)-r;float nk=uD.w;if(nk>0.){float w=.05+.9*exp(-max(0.,y-.1)*1.75)+.5*smoothstep(2.6,4.6,y);s=smin(s,max(length(p.xz)-w*nk,.2-y)*.75,.55*nk+.01);}return s;}
vec3 nrm(vec3 p){vec2 e=vec2(.0025,-.0025);return normalize(e.xyy*map(p+e.xyy)+e.yyx*map(p+e.yyx)+e.yxy*map(p+e.yxy)+e.xxx*map(p+e.xxx));}
// the world inside: dawn over a mirror
vec3 inner(vec3 d){float m=d.y<0.?.72:1.;d.y=abs(d.y);vec3 c=sky(d);if(m<1.)c*=vec3(.8,.9,1.);return c*uIn;}
void main(){vec3 rd=rayDir(vUv),ro=uCam;vec3 c=vec3(0.);
 float bg=exp(-6.*pow(length(cross(rd,normalize(vec3(0.,uD.x,0.)-ro))),1.));
 c+=vec3(.012,.02,.045)*bg*uGlow;
 // dust hanging in the dark
 for(int k=0;k<3;k++){float z=2.+float(k)*1.6;vec3 p=ro+rd*z;p.y+=uTime*.05+uFall*(3.+float(k));p.x+=sin(uTime*.1+float(k))*.2;vec3 i=floor(p*3.),h=h33(i+float(k)*17.);vec3 q=fract(p*3.)-.5-(h-.5)*.6;float r=length(q);c+=vec3(1.,.75,.5)*step(.86,h.z)*exp(-r*r*(900.-float(k)*260.))*.16*(.5+.5*sin(uTime+h.x*20.))*uGlow*(1.-uFall);}
 float t=max(0.,length(ro-vec3(0.,uD.x+.6,0.))-3.6),d=1.;int i;for(i=0;i<90;i++){d=map(ro+rd*t);if(d<.0008*t||t>14.)break;t+=d*.8;}
 if(t<14.&&d<.02){vec3 p=ro+rd*t,n=nrm(p);float f=.02+.98*pow(1.-sat(dot(n,-rd)),5.);
  vec3 cc=vec3(0.);for(int k=0;k<3;k++){float ior=1.31+float(k)*.014;vec3 r=refract(rd,n,1./ior);vec3 q=p-n*.02;float s=.05;for(int j=0;j<26;j++){float h=-map(q+r*s);if(h<.004)break;s+=max(h*.95,.01);}
   vec3 e=q+r*s,m=-nrm(e);vec3 w=refract(r,m,ior);if(dot(w,w)<.01)w=reflect(r,m);float ab=exp(-s*.12);vec3 L=inner(w)*ab;if(k==0)cc.r=L.r;else if(k==1)cc.g=L.g;else cc.b=L.b;}
  vec3 rf=reflect(rd,n);float key=pow(sat(dot(rf,normalize(vec3(-.5,.65,.6)))),180.)*7.+pow(sat(dot(rf,normalize(vec3(.75,.1,.5)))),40.)*.35;
  float rim=pow(1.-sat(dot(n,-rd)),3.);
  float up=smoothstep(3.4,1.1,p.y-uD.x);
  c=mix(c,cc*(1.-f)+vec3(.6,.75,1.)*key+rim*vec3(.10,.16,.3)*1.2,up*uGlow);}
 o=vec4(c,t);}`;

// ---------- 1 : the floor ----------
export const FLOOR = COMMON + SKYF + `in vec2 vUv;out vec4 o;
uniform vec4 uSpl[4],uFig;uniform vec3 uSplC[4];uniform float uReveal,uSkyRev,uAmp,uStarF,uLiq;
float hW(vec2 x){vec4 w=waveAt(x);return w.x*uAmp;}
float crown(vec3 p,vec4 s){float k=s.w,t=s.z;p.xz-=s.xy;p/=k;float r=length(p.xz),a=atan(p.z,p.x);
 float life=t/1.5;float R=.42+1.25*(1.-exp(-1.7*t));float H=1.55*sin(PI*sat(t/1.45))*(1.-.25*t);float d=1e3;
 if(H>.01){float n=13.;float fa=.5+.5*cos(a*n+sin(a*3.)*.9);fa*=fa;float hh=H*(.5+.5*fa*(.72+.28*sin(a*4.+2.)));
  float y=sat(p.y/max(hh,.01));float rw=R+.42*y*y*H+.10*(1.-y)*(1.-y);float th=(.05*(1.-y*.6)+.008+.022*fa*y)*(1.-.35*life)+.008*sin(a*26.+p.y*4.)*(1.-y);
  float w=abs(r-rw)*.8-th;w=smax(w,p.y-hh,.05);
  float sec=6.2832/n;float af=a+sin(a*3.)*.9/n;float ca=mod(af+sec*.5,sec)-sec*.5;float rb=R+.42*H*1.05;float bt=smoothstep(.12,.7,t);float hv=H*(.5+.5*(.72+.28*sin(a*4.+2.)));vec3 b=vec3(r-R-.42*H*1.02-.02,p.y-hv*(1.+.10*bt),ca*r);
  float bd=length(b)-(.036+.034*bt*(.6+.4*sin(a*5.)))*step(.01,H);w=smin(w,bd*.9,.10);d=w;}
 float jt=t-.75;if(jt>0.){float jh=2.1*sin(PI*sat(jt/1.5));float jr=.16*(1.-.6*sat(p.y/max(jh,.01)))*smoothstep(1.6,1.2,jt)+.0;float j=max(r-jr-.12*exp(-p.y*5.),p.y-jh);j=smin(j,length(p-vec3(0.,jh+.06,0.))-.15*smoothstep(0.,.3,jt),.18);if(jh>.02)d=min(d,j*.8);}
 return d*k;}
float map(vec3 p){float pl=(p.y-hW(p.xz))*.85;for(int i=0;i<4;i++){if(uSpl[i].z<0.)continue;vec2 q=p.xz-uSpl[i].xy;if(dot(q,q)<9.*uSpl[i].w*uSpl[i].w)pl=smin(pl,crown(p,uSpl[i]),.16*uSpl[i].w);}return pl;}
float fig(vec3 p){p.xz-=uFig.xy;p.xz*=rot(uFig.z);float w=sin(uTime*1.3+p.y*2.)*.02*(1.45-p.y);p.x+=w;float y=p.y,a=atan(p.z,p.x);
 float r=mix(.33,.085,smoothstep(-.1,1.42,y))+.03*exp(-pow((y-1.27)/.12,2.));r+=.022*sin(a*7.+y*3.+sin(uTime*.8)*.6)*(1.-sat(y/1.3));r+=.05*exp(-y*5.)*(1.+sin(a*3.+uTime));
 float d=max((length(p.xz*vec2(1.,1.15))-r)*.75,max(-y+.01,y-1.42));d=smin(d,length((p-vec3(0.,1.57,.0))*vec3(1.08,.88,1.))-.112,.07);
 d=smin(d,length(p-vec3(0.,1.60,.045))-.105,.05);
 float s=clamp(p.x,0.,2.1);vec3 q=p-vec3(s,1.39-.16*s+.13*s*sin(s*3.4-uTime*3.1),.06+.16*s*sin(s*2.7-uTime*2.3));q.y*=1.;float sc=max(max(abs(q.y)-.085*(1.-s*.33)-.01,abs(q.z)-.014),abs(q.x)-.03)*.55;return smin(d,sc,.03);}
float figHit(vec3 ro,vec3 rd){vec3 c=vec3(uFig.x+.5,.9,uFig.y);vec3 oc=ro-c;float b=dot(oc,rd),h=b*b-dot(oc,oc)+3.6;if(h<0.||uFig.w<.5)return -1.;h=sqrt(h);float t=max(0.,-b-h),e=-b+h;for(int i=0;i<44;i++){float d=fig(ro+rd*t);if(d<.0012*max(1.,t*.4))return t;t+=d;if(t>e)return -1.;}return -1.;}
vec3 figCol(vec3 p,vec3 rd){vec2 e=vec2(.01,0.);float d=fig(p);vec3 n=normalize(vec3(fig(p+e.xyy),fig(p+e.yxy),fig(p+e.yyx))-d);float r=pow(1.-sat(dot(n,-rd)),3.);
 vec3 sc=sky(normalize(vec3(uSun.x,.03,uSun.z)));vec3 c=vec3(.004,.005,.010);c+=min(sc,vec3(6.))*.32*r*sat(dot(n,uSun)*.6+.5);c+=dyeAt(p.xz).rgb*.10*(1.-sat(p.y))*sat(-n.y*.5+.6);return c*max(uSkyRev,.02);}
vec3 env(vec3 p,vec3 r){r.y=abs(r.y);vec3 c=min(sky(r),vec3(26.));return c*max(uSkyRev,uLiq*exp(-dot(p.xz,p.xz)*.02));}
// splashes seen in the mirror
float crRef(vec3 o,vec3 d,out int id){id=-1;float best=1e5;for(int i=0;i<4;i++){vec4 s=uSpl[i];if(s.z<0.)continue;vec3 oc=o-vec3(s.x,.7*s.w,s.y);float R=2.3*s.w,b=dot(oc,d),h=b*b-dot(oc,oc)+R*R;if(h<0.||-b+sqrt(h)<0.)continue;float t=max(.03*s.w,-b-sqrt(h)),e=-b+sqrt(h);for(int k=0;k<26;k++){float q=crown(o+d*t,s);if(q<.012*s.w){if(t<best){best=t;id=i;}break;}t+=max(q*.7,.012*s.w);if(t>e)break;}}return best;}
vec3 water(vec3 p,vec3 n,vec3 rd,float dist,float sheet){
 vec3 r=reflect(rd,n);r.y=abs(r.y)+.0008;r=normalize(r);float f=.03+.97*pow(1.-sat(dot(n,-rd)),4.2);f=mix(f,1.,.26);
 vec3 c;float fh=figHit(p+n*.01,r);c=fh>0.?figCol(p+r*fh,r):env(p,r);if(sheet<.01){int id;float ct=crRef(p,r,id);if(id>=0&&(fh<0.||ct<fh)){vec3 g=normalize(vec3(p.x+r.x*ct-uSpl[id].x,.25*uSpl[id].w,p.z+r.z*ct-uSpl[id].y));vec3 k=reflect(r,g);c=env(p,vec3(k.x,abs(k.y)+.02,k.z))*.6+haze(vec3(r.x,.05,r.z))*max(uSkyRev*.35,uLiq*2.2)*vec3(1.,.9,.8)+dyeAt(uSpl[id].xy).rgb*.03;}}c*=f*vec3(.86,.93,1.);
 // depth: what lies under the mirror
 vec3 dn=refract(rd,n,.75);vec3 under=stars(vec3(dn.x,-dn.y,dn.z).xzy)*uStarF;c+=(1.-f)*(vec3(.002,.006,.016)*(.3+uSkyRev)+under+vec3(1.,.50,.20)*uLiq*1.5*exp(-dot(p.xz,p.xz)*.05));
 if(sheet>.01){vec3 th=refract(rd,n,.72);th=normalize(th-n*.45*(1.-sat(dot(n,-rd))));th.y=abs(th.y);float nv=sat(dot(n,-rd));float gn=max(uSkyRev,uLiq*exp(-dot(p.xz,p.xz)*.02));float sd=sat(dot(th,uSun));vec3 L=(haze(th)*1.15+vec3(1.,.55,.20)*(pow(sd,26.)*2.2+pow(sd,240.)*11.)*step(-.02,uSun.y))*gn*vec3(.80,.86,.92)*(.16+.84*smoothstep(.12,.8,nv));c=mix(c,L*.62+c*.42,sheet*(1.-f));c+=min(env(p,uSun),vec3(9.))*pow(sat(dot(rd,uSun)),14.)*sheet*.05;vec3 hk=normalize(normalize(vec3(-.4,.8,.5))-rd);c+=vec3(.75,.85,1.)*pow(sat(dot(n,hk)),220.)*2.6*sheet*uLiq;}
 vec3 h=normalize(uSun-rd);c+=vec3(1.,.62,.3)*pow(sat(dot(n,h)),900.)*3.*uSkyRev*step(0.,uSun.y+.02);
 vec4 w=waveAt(p.xz),D=dyeAt(p.xz);float e=abs(w.y)*9.+abs(w.x)*1.6;c+=D.rgb*(e*e*.55+e*.4+.006)*1.1*(1.-sheet*.55)*mix(1.,.10+1.5*pow(1.-sat(dot(n,-rd)),2.),max(sheet,smoothstep(.95,.6,n.y)*.7));
 return c;}
void main(){vec3 ro=uCam,rd=rayDir(vUv);vec3 c;float cdm=1.;float tp=rd.y<-1e-4?-ro.y/rd.y:1e5;float T=tp;bool wat=tp<1e4;vec3 n=vec3(0.,1.,0.);float sheet=0.;bool hit=false;
 // splashes: only march where one is alive
 float t0=1e5,t1=-1.;for(int i=0;i<4;i++){if(uSpl[i].z<0.)continue;vec3 oc=ro-vec3(uSpl[i].x,.4*uSpl[i].w,uSpl[i].y);float R=2.75*uSpl[i].w;float b=dot(oc,rd),h=b*b-dot(oc,oc)+R*R;if(h>0.){h=sqrt(h);if(-b+h>0.){t0=min(t0,max(0.,-b-h));t1=max(t1,-b+h);}}}
 t1=min(t1,tp+.6);if(t1>t0&&t0<tp+.02){float t=t0;for(int i=0;i<int(64.+70.*uQ);i++){vec3 p=ro+rd*t;float d=map(p);if(d<.0012*max(1.,t*.6)){hit=true;break;}t+=max(d*.55,.0015);if(t>t1)break;}
  if(hit){vec3 p=ro+rd*t;float cd=1e3;for(int i=0;i<4;i++)if(uSpl[i].z>=0.)cd=min(cd,crown(p,uSpl[i])/uSpl[i].w);cdm=cd;if(cd>.22)hit=false;}
  if(hit){T=t;wat=true;vec3 p=ro+rd*t;vec2 e=vec2(.006*max(1.,t*.25),0.);n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),2.*e.x*.85,map(p+e.yyx)-map(p-e.yyx))+vec3(0.,(map(p+e.yxy)-map(p-e.yxy))-2.*e.x*.85,0.));float bl=smoothstep(.20,.03,cdm);float g=.12;vec3 n0=normalize(vec3(hW(p.xz-vec2(g,0))-hW(p.xz+vec2(g,0)),2.*g,hW(p.xz-vec2(0,g))-hW(p.xz+vec2(0,g))));n=normalize(mix(n0,n,bl));sheet=smoothstep(.0,.30,p.y-hW(p.xz))*bl;}
  }
 float ft=figHit(ro,rd);
 if(wat){vec3 p=ro+rd*T;if(!hit){for(int k=0;k<3;k++){float h=hW(p.xz);T=(h-ro.y)/min(rd.y,-1e-3);p=ro+rd*T;}
   float px=T*uPix*1.5;float e=max(uDom.z/512.*1.3,px*.7);float hl=hW(p.xz-vec2(e,0)),hr=hW(p.xz+vec2(e,0)),hd=hW(p.xz-vec2(0,e)),hu=hW(p.xz+vec2(0,e));n=vec3(hl-hr,2.*e,hd-hu);
   vec2 q=p.xz;vec2 s=(textureLod(uN2,q*.021+uTime*vec2(.0021,.0013),log2(1.+px*22.)).xw-.5)*.010+(textureLod(uN2,q*.0031-uTime*vec2(.0007,.0004),log2(1.+px*3.)).yx-.5)*.004;
   n=normalize(n);n.xz+=s*exp(-T*.012);n=normalize(n);}
  c=water(p,n,rd,T,sheet);
  float rr=length(p.xz)-uReveal;float lit=smoothstep(.6,-.9,rr);float ring=exp(-rr*rr*.7/(1.+uReveal*.12));float glow=ring*exp(-uReveal*.018);
  c*=mix(lit,1.,step(200.,uReveal));c+=vec3(1.,.66,.36)*glow*.8*step(uReveal,200.)*(.32+.5*smoothstep(.0,.12,length(n.xz)));
  float fg=1.-exp(-T*.0016);c=mix(c,haze(vec3(rd.x,.02,rd.z))*uSkyRev,fg*step(200.,uReveal)*.8);
 }else{c=sky(rd)*uSkyRev;T=2000.;}
 if(ft>0.&&(ft<T||!wat)){c=figCol(ro+rd*ft,rd);T=ft;}
 o=vec4(min(c,vec3(60.)),T);gl_FragDepth=depthOf(T*dot(rd,uF));}`;

// ballistic droplets, each one a tiny lens of the same sky
export const DROPS_V = COMMON + `uniform sampler2D uP;uniform float uPH;out vec3 vC;out float vR;void main(){vec4 p=texelFetch(uP,ivec2(gl_VertexID&31,gl_VertexID>>5),0);vC=p.xyz;vR=p.w;gl_Position=uVP*vec4(p.xyz,1.);if(p.w<=0.)gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=clamp(p.w*uPH/(uTan.y*max(gl_Position.w,.05)),1.,160.);}`;
export const DROPS_F = COMMON + SKYF + `in vec3 vC;in float vR;out vec4 o;uniform float uSkyRev;void main(){vec2 q=gl_PointCoord*2.-1.;q.y=-q.y;float r=dot(q,q);if(r>1.)discard;vec3 n=normalize(uR*q.x+uU*q.y-uF*sqrt(1.-r));vec3 rd=normalize(vC-uCam);vec3 t=refract(rd,n,.75);vec3 m=normalize(t+n*-.9);m.y=abs(m.y);vec3 l=reflect(rd,n);l.y=abs(l.y);float f=.04+.96*pow(1.-sat(dot(n,-rd)),5.);o=vec4(min(mix(sky(m)*.9,sky(l),f)*uSkyRev,vec3(14.)),length(vC-uCam));}`;
