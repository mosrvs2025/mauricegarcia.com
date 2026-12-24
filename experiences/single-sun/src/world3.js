// ---------- THORN : a forest whose soil is listening ----------
import { gl, cam, lookAt, ease, ss, mix, clamp, ray, project, points, tri, v3, mobile, FSV, VIN, Geo, rnd, srand } from './core.js';
import { E, common, fsq, prog, wave, scene, beginMS, endMS, F0 } from './engine.js';
import { COMMON } from './glsl.js';
import { hueOf } from './world1.js';
const MOON = v3.norm([.05, .27, -1]);
const FOG = COMMON + `const vec3 MD=vec3(${MOON.map(x => x.toFixed(4)).join(',')});uniform float uEnd;
vec3 fogC(vec3 d){float m=sat(dot(d,MD));return vec3(.006,.021,.030)+vec3(.035,.10,.115)*pow(m,5.)+vec3(.22,.40,.40)*pow(m,42.)*.8+vec3(.02,.012,.04)*sat(d.y*1.5);}
vec3 fogA(vec3 c,vec3 p){vec3 v=p-uCam;float D=length(v);vec3 d=v/D;float h=.040*exp(-max(0.,(p.y+uCam.y)*.5)*.13)+.004;float n=textureLod(uN3,vec3(p.xz*.03,p.y*.05+uTime*.02),0.).x;float f=1.-exp(-D*h*(.35+1.2*n)*.62);return mix(c,fogC(d),f);}
const vec3 ML=vec3(.50,.78,.88)*1.15;`;
const BGF = FOG + `in vec2 vUv;out vec4 o;
void main(){vec3 d=rayDir(vUv);vec3 c=fogC(d)*.8+vec3(.004,.010,.022)*(1.+2.*sat(d.y));c+=stars(d)*.5*sat(d.y*3.)*(1.-smoothstep(.9,1.,dot(d,MD)));
 float a=acos(clamp(dot(d,MD),-1.,1.)),R=.150;vec3 rt=normalize(cross(MD,vec3(0.,1.,0.))),up=cross(rt,MD);vec2 q=vec2(dot(d,rt),dot(d,up))/sin(R);
 float hz=exp(-a*a*30.)*.35+exp(-a*7.)*.22;c+=vec3(.42,.72,.74)*hz*(.7+.3*textureLod(uN3,vec3(d.xy*2.,uTime*.01),0.).x*2.);
 if(a<R*1.02){float z=sqrt(max(0.,1.-dot(q,q)));float m=textureLod(uN2,q*.16+.3,0.).x*.65+textureLod(uN2,q*.5,0.).x*.35;float cr=textureLod(uN2,q*.09+.1,0.).z;float al=mix(.42,1.,smoothstep(.36,.62,m))*(.86+.25*cr)*(.72+.28*z);float ray=textureLod(uN2,vec2(atan(q.y+.35,q.x-.2)*.35,.7),0.).x;al+=.14*smoothstep(.55,.8,ray)*exp(-length(q-vec2(.2,-.35))*1.6);
  c=mix(c,vec3(1.,.97,.87)*al*3.1,smoothstep(R*1.004,R*.992,a));}
 // far trunks swallowed by mist
 for(int l=0;l<4;l++){float k=float(l);float x=atan(d.x,-d.z)*(16.+k*-3.)+k*7.3;float id=floor(x);vec3 h=h32(vec2(id,k));float f=x-id-.2-.6*h.x+sin(d.y*(3.+h.z*4.)+h.y*6.)*.05;float w=(.05+.10*h.y)*(1.+.5*exp(-d.y*9.));float s=smoothstep(w,w*.7,abs(f))*step(.25,h.z);float cy=smoothstep(.40,.9,textureLod(uN2,vec2(x*.05,d.y*.8+k*.3),0.).x+d.y*.55+.02*k);s=max(s,cy*.9);c=mix(c,fogC(d)*(1.02-.16*k),s*(.30+.17*k)*smoothstep(-.1,.02,d.y+.1));}
 o=vec4(c*(1.+uEnd*3.),900.);}`;
const OUTF = `o=vec4(min(fogA(c,vP),vec3(40.)),length(vP-uCam));`;
const GRV = FOG + VIN + `out vec3 vP,vN;void main(){vP=aP;vN=aN;gl_Position=uVP*vec4(vP,1.);}`;
const GRF = FOG + `in vec3 vP,vN;out vec4 o;void main(){vec2 q=vP.xz;float a=texture(uN2,q*.09).x,b=texture(uN2,q*.31).x,g=texture(uN2,q*.9).x;vec3 n=normalize(vN);float hg=a*.5+b*.3+g*.2;vec2 gr=vec2(dFdx(hg),dFdy(hg));vec3 X=dFdx(vP),Y=dFdy(vP);n=normalize(n-(X*gr.x/max(dot(X,X),1e-5)+Y*gr.y/max(dot(Y,Y),1e-5))*.35*exp(-length(vP-uCam)*.08));
 vec3 al=mix(vec3(.030,.034,.020),vec3(.035,.075,.030),smoothstep(.42,.62,a));al=mix(al,vec3(.075,.045,.024),smoothstep(.55,.7,b)*.6);
 float sh=smoothstep(.40,.62,texture(uN2,q*.028+vP.y*.02+.4).x);vec3 c=al*(ML*sat(dot(n,MD)*.9+.12)*(.12+1.5*sh)+vec3(.05,.09,.11));
 // mycelium: ridges of noise carry the note outward
 vec4 w=waveAt(q),D=dyeAt(q);vec2 z=q+(texture(uN2,q*.11).xy-.5)*1.6;float r1=1.-abs(texture(uN2,z*.12).x-.5)*17.,r2=1.-abs(texture(uN2,z*.33+.3).w-.5)*9.;float net=pow(sat(r1),3.)+pow(sat(r2),3.)*.55*sat(r1+.8);float en=abs(w.y)*14.+w.z*18.;
 c+=D.rgb*(net*(.35+en*2.2)+.035+en*.18)*1.5;c+=vec3(.05,.35,.30)*net*.05*(.6+uAud.y*2.);${OUTF}}`;
const TRV = FOG + VIN + `out vec3 vP,vN;out vec4 vA;flat out vec3 vB;void main(){float c=cos(i1.x),s=sin(i1.x);mat2 m=mat2(c,s,-s,c);vec3 p=aP*i0.w;vec3 n=aN;p.xz=m*p.xz;n.xz=m*n.xz;float w=aA.x>.5?1.:0.;float sw=sin(uTime*.7+i0.x+p.y*.2)*.012*p.y*sat(p.y*.05);p.x+=sw;if(w>.5){p+=(textureLod(uN3,vec3((p.xz+i0.xz)*.05,uTime*.05),0.).xyz-.5)*.5;}vP=p+i0.xyz;vN=n;vA=aA;vB=i0.xyz;gl_Position=uVP*vec4(vP,1.);}`;
const TRF = FOG + `in vec3 vP,vN;in vec4 vA;flat in vec3 vB;out vec4 o;void main(){vec3 n=normalize(vN),v=normalize(vP-uCam);vec3 c;
 if(vA.x>.5){vec2 q=vA.yz*2.-1.;float r=1e3;for(int i=0;i<5;i++){vec2 z=q-vec2(0.,-.55+float(i)*.02);z*=rot((float(i)-2.)*.62);z.y-=.52;float d=abs(z.x)-.24*(1.-z.y*z.y*3.9);r=min(r,max(d,abs(z.y)-.5));}if(r>0.)discard;
  float t=pow(sat(dot(v,MD)),3.);float k=textureLod(uN2,vP.xz*.05,0.).x;vec3 al=mix(vec3(.025,.06,.03),vec3(.05,.085,.03),k);float dp=smoothstep(3.,24.,vP.y);c=al*(ML*(sat(abs(dot(n,MD)))*.35+.05)*(.3+dp)+ML*t*(.25+1.1*smoothstep(.45,.7,k))*.8)*.75;vec4 D=dyeAt(vB.xz);c+=D.rgb*.025*vA.w;}
 else{float g=vA.z*6.2832,h=vP.y;float rt=length(vP.xz-vB.xz);vec2 u=vec2(vA.z*(rt>1.5&&h<4.?1.:3.)+sin(h*.7)*.06,h*.10+rt*.16);float a=texture(uN2,u).y,b=texture(uN2,u*vec2(2.,3.5)+.3).x;float H=a*.7+b*.5;vec2 gr=vec2(dFdx(H),dFdy(H));vec3 X=dFdx(vP),Y=dFdy(vP);n=normalize(n-(X*gr.x/max(dot(X,X),1e-5)+Y*gr.y/max(dot(Y,Y),1e-5))*.16*exp(-length(vP-uCam)*.05));
  n=normalize(n);vec3 al=mix(vec3(.018,.015,.012),vec3(.085,.068,.052),smoothstep(.45,1.05,a));float ms=smoothstep(.45,.7,texture(uN2,vP.xz*.2+h*.05).x+n.y*.35+.12*exp(-h*.4));al=mix(al,vec3(.028,.075,.026),ms);
  float df=sat(dot(n,MD)),rim=pow(1.-sat(dot(n,-v)),3.)*sat(dot(v,MD));c=al*(ML*df*1.5+vec3(.035,.06,.075))+ML*rim*.13*(.4+a);
  vec4 D=dyeAt(vB.xz+normalize(vP.xz-vB.xz+1e-4)*1.3),W=waveAt(vP.xz);float vein=pow(sat(1.-abs(texture(uN2,vec2(vA.z*2.+sin(h*.9)*.12,h*.045)).x-.5)*15.),2.);float run=.35+.65*pow(.5+.5*sin(h*1.6-uTime*3.),4.);c+=D.rgb*vein*run*exp(-h*.13)*1.5;}
 ${OUTF}}`;
const GSV = FOG + VIN + `out vec3 vP;out vec3 vC;out float vT;void main(){float c=cos(i1.x),s=sin(i1.x);float t=aP.y;vec3 b=i0.xyz;float dd=length(b.xz-uCam.xz);float H=i0.w*smoothstep(i1.w,i1.w-8.,dd);float w=.016*(1.-t*.9)*(1.+dd*.05);vec3 p=vec3(aP.x*w*c,0.,aP.x*w*s);
 vec3 wn=textureLod(uN3,vec3(b.xz*.035-uTime*vec2(.05,.02),.2),0.).xyz-.5;vec4 W=waveAt(b.xz);float e=1.6/64.;vec2 g=vec2(waveAt(b.xz+vec2(.4,0.)).x-waveAt(b.xz-vec2(.4,0.)).x,waveAt(b.xz+vec2(0.,.4)).x-waveAt(b.xz-vec2(0.,.4)).x);
 vec2 l=vec2(-s,c)*(.22+.3*i1.y)+wn.xy*1.3-g*3.5;float ll=min(length(l),1.1);l=l/max(length(l),1e-3)*ll;p.xz+=l*H*t*t*.75;p.y+=H*t*(1.-.32*ll*ll*t);vP=b+p;vT=t;
 vec3 v=normalize(vP-uCam);vec4 D=dyeAt(b.xz);float tr=pow(sat(dot(v,MD)),4.);vec3 al=mix(vec3(.018,.050,.026),vec3(.06,.085,.028),i1.z);float ao=.10+.9*t;float sh=smoothstep(.38,.62,textureLod(uN2,b.xz*.028+.4,0.).x);
 vC=al*(ML*(.25+2.8*tr*t)*(.25+1.2*sh)+vec3(.04,.07,.08))*ao+D.rgb*t*t*(.10+(abs(W.y)*10.+W.z*9.))*.75;gl_Position=uVP*vec4(vP,1.);if(dd>i1.w)gl_Position=vec4(2.,2.,2.,1.);}`;
const GSF = FOG + `in vec3 vP,vC;in float vT;out vec4 o;void main(){vec3 c=vC;${OUTF}}`;
// ferns, mushrooms, blossoms : aA.x = part, i1.y = kind
const PLV = FOG + VIN + `out vec3 vP,vN;out vec4 vA;flat out vec4 vI;out vec3 vD;void main(){float c=cos(i1.x),s=sin(i1.x);mat2 m=mat2(c,s,-s,c);vec3 p=aP,n=aN;vec4 D=dyeAt(i0.xz);float br=sat(max(max(D.r,D.g),D.b)*1.5);vI=vec4(i1.y,i1.z,br,i1.w);
 if(aA.x>2.5){float op=smoothstep(.05,.7,br);float a=aA.y;vec3 q=vec3(aP.x,0.,0.);float L=aP.z;float ang=mix(1.45,.12,op)-L*mix(.1,.9,op);q=vec3(aP.x*sin(L*2.75+.3),sin(ang)*L*.15,cos(ang)*L*.15);float ca=cos(a),sa=sin(a);p=vec3(q.x*ca*.034+q.z*sa,q.y+.34,-q.x*sa*.034+q.z*ca);n=normalize(vec3(-sa*q.y,1.,-ca*q.y));}
 p*=i0.w;p.xz=m*p.xz;n.xz=m*n.xz;float w=(textureLod(uN3,vec3(i0.xz*.04-uTime*.04,.6),0.).x-.5);p.xz+=w*p.y*.35;vec4 W=waveAt(i0.xz);p.y*=1.+clamp(W.y*2.,-.2,.35);vP=p+i0.xyz;vN=n;vA=aA;vD=D.rgb*(1.+W.z*20.);gl_Position=uVP*vec4(vP,1.);}`;
const PLF = FOG + `in vec3 vP,vN,vD;in vec4 vA;flat in vec4 vI;out vec4 o;void main(){vec3 n=normalize(vN),v=normalize(vP-uCam);if(dot(n,v)>0.)n=-n;float tr=pow(sat(dot(v,MD)),3.);vec3 c;
 if(vA.x<.5){vec3 al=mix(vec3(.02,.06,.028),vec3(.045,.10,.035),vA.y);c=al*(ML*(sat(dot(n,MD))*.8+.2+tr*2.2)+vec3(.04,.07,.08))*(.25+.75*vA.y)+vD*.05*vA.y;}
 else if(vA.x<1.5){vec3 g=mix(vec3(.10,.75,.65),vec3(.75,.35,.95),vI.y);float gl=.16+uAud.y*.5+vI.z*1.6;c=vec3(.10,.085,.07)*(ML*sat(dot(n,MD))+.05)+g*gl*(.10+.6*exp(-vA.y*2.5));}
 else if(vA.x<2.5){vec3 g=mix(vec3(.08,.85,.70),vec3(.80,.30,1.),vI.y);float gl=.14+uAud.y*.55+vI.z*1.7;float un=smoothstep(.1,-.6,vN.y);float sp=smoothstep(.62,.7,texture(uN2,vec2(vA.z*.6,vA.y*.4)+vI.y).z*1.3);float rim=pow(1.-sat(dot(n,-v)),2.);c=mix(vec3(.05,.10,.10),g*.16,.6)*(ML*sat(dot(n,MD))+.1)+g*gl*(un*1.3+rim*.7+.13+.25*sp);}
 else{vec3 g=mix(vD,vec3(.9,.75,1.)*length(vD)*.5,.25);float e=smoothstep(0.,1.,vA.z);c=mix(vec3(.05,.03,.07),vec3(.03,.05,.09),vI.y)*(ML*(.25+tr*2.))*(.3+.7*e)+g*(.45+1.3*pow(1.-e,3.)+.3*tr)+vec3(1.,.8,.5)*vI.z*pow(1.-e,8.)*1.5;}
 ${OUTF}}`;
const SPV = FOG + VIN + `out vec3 vP,vN;out vec4 vA;flat out vec4 vI;void main(){vec3 f=normalize(i1.xyz);vec3 r=normalize(cross(f,vec3(0.,1.,0.)));vec3 u=cross(r,f);float s=i2.x;float ph=uTime*(5.+3.*i2.w)+i2.y*20.;vec3 p=aP;
 if(aA.x<.5){float w=abs(p.x);p.y+=sin(ph-w*2.6)*w*.55-w*w*.12;p.z+=w*w*.35;}else if(aA.x<1.5){float t=aA.y;p.x+=sin(uTime*2.2+i2.y*30.+t*5.)*t*.32+aA.z*t*.35;p.y+=cos(uTime*1.7+i2.y*30.+t*4.+aA.z*2.)*t*.25;}
 vP=i0.xyz+(r*p.x+u*p.y-f*p.z)*s;vN=normalize(r*aN.x+u*aN.y-f*aN.z);vA=aA;vI=vec4(i2.zw,i0.w,i2.y);gl_Position=uVP*vec4(vP,1.);}`;
const SPF = FOG + `in vec3 vP,vN;in vec4 vA;flat in vec4 vI;out vec4 o;void main(){vec3 v=normalize(vP-uCam);float f=sat(1.-abs(dot(normalize(vN),v)));vec3 h=mix(vec3(.05,.55,.95),vec3(.95,.22,.62),smoothstep(.45,.75,vI.x));h=mix(h,vec3(1.,.82,.45),vI.y*.6);float k;
 if(vA.x<.5){float vn=pow(sat(1.-abs(fract(vA.y*5.+vA.z*2.)-.5)*3.),2.);k=.05+.8*pow(f,3.)+vn*.28+exp(-vA.y*9.)*2.6;k*=smoothstep(1.02,.8,vA.y)+.6;}else if(vA.x<1.5)k=pow(1.-vA.y,1.5)*.55;else k=2.6;
 float D=length(vP-uCam);o=vec4(h*k*(.34+vI.y*3.4)*exp(-D*.028)*smoothstep(.4,2.2,D)*vI.z,0.);}`;
const GLV = FOG + `layout(location=3) in vec4 i0;layout(location=5) in vec4 i2;out vec3 vC;uniform float uPH;void main(){gl_Position=uVP*vec4(i0.xyz,1.);float D=max(gl_Position.w,.1);gl_PointSize=clamp((1.3+i2.w*1.6)*i2.x*3.*uPH/(uTan.y*D),2.,220.);vC=mix(vec3(.15,.75,.95),vec3(.95,.45,.80),i2.z)*(.030+.22*i2.w)*exp(-D*.03)*smoothstep(.5,3.,D)*i0.w;}`;
const GLF = `in vec3 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(vC*(exp(-r*4.)-.018),0.);}`;
const POV = FOG + `out vec3 vC;uniform float uPH;void main(){vec3 h=h33(vec3(float(gl_VertexID),3.,5.)),g=h33(vec3(float(gl_VertexID),9.,1.));vec3 B=vec3(30.,9.,30.);vec3 p=h*B+vec3(sin(uTime*.2+g.x*9.),uTime*(.05+.1*g.y),cos(uTime*.17+g.z*9.))*vec3(1.,1.,1.);p=mod(p-uCam+B*.5,B)-B*.5+uCam;gl_Position=uVP*vec4(p,1.);float D=max(gl_Position.w,.05);float s=(.012+.02*g.z)*uPH/(uTan.y*D);gl_PointSize=clamp(s,1.2,26.);vec3 v=normalize(p-uCam);float t=pow(sat(dot(v,MD)),3.);vC=mix(vec3(.4,.75,.75)*(.08+t*1.3),vec3(.5,1.,.5)*(.5+.5*sin(uTime*2.+g.y*30.)),step(.86,g.x))*min(1.,s*s)*exp(-D*.05)*.4*smoothstep(.2,1.2,D);vC+=dyeAt(p.xz).rgb*.5*exp(-max(0.,p.y)*.5)*min(1.,s);}`;
const THV = FOG + VIN + `out vec3 vP,vN;out vec4 vA;uniform vec4 uTh;void main(){vec3 p=aP,n=aN;float t=sat(1.-p.y/1.5);p.x+=sin(uTime*.9+p.y*3.)*.02*t;if(aA.x>.5&&aA.x<1.5){float k=aA.w>0.?aA.y:0.;p.x+=sin(uTime*1.1+k*4.+aA.w*3.)*.13*k;p.z+=cos(uTime*.9+k*3.+aA.w)*.08*k;}vP=p*uTh.w+uTh.xyz;vN=n;vA=aA;gl_Position=uVP*vec4(vP,1.);}`;
const THF = FOG + `in vec3 vP,vN;in vec4 vA;uniform float uGz;out vec4 o;void main(){vec3 n=normalize(vN),v=normalize(vP-uCam);float r=pow(1.-sat(dot(n,-v)),2.5);vec3 c=vec3(.006,.008,.011)+ML*r*sat(dot(v,MD)*1.2)*.55+vec3(.02,.05,.05)*sat(n.y);if(vA.x>1.5&&vA.x<2.5){c+=vec3(.15,1.,.65)*(r*.5+.12)*(.3+uGz)*(.4+.6*pow(.5+.5*sin(vA.y*14.-uTime*3.),6.));}if(vA.x>2.5)c=vec3(.35,1.,.72)*(1.5+6.*uGz);c+=dyeAt(vP.xz).rgb*.07*exp(-(vP.y)*.3);${OUTF}}`;
const NM = mobile ? .42 : 1;
// height field shared by geometry, placement and touch
const P = new Float32Array(4096); srand(11); for (let i = 0; i < 4096; i++) P[i] = rnd();
const vn2 = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const h = (a, b) => P[((a * 57 + b * 131) & 4095)]; return mix(mix(h(i, j), h(i + 1, j), f), mix(h(i, j + 1), h(i + 1, j + 1), f), g) - .5; };
const pathX = z => Math.sin(z * .075) * 2.6 * ss(-34, -10, z);
const TZ = -39;
export const gh = (x, z) => { const d = Math.abs(x - pathX(z)); const e = ss(1.5, 14, d); const m = 2.1 * Math.exp(-((x) ** 2 + (z - TZ) ** 2) / 34); return vn2(x * .11, z * .11) * 2.8 * (.18 + e) + vn2(x * .4 + 9, z * .4) * .35 + e * 1.3 + m; };
function treeGeo(seed, leafN) {
  srand(seed); const g = new Geo(), H = 25 + rnd() * 6, lean = [(rnd() - .5) * 3, (rnd() - .5) * 3], ph = rnd() * 6, pt = t => [lean[0] * t * t + Math.sin(t * 5 + ph) * .45 * t + Math.sin(t * 13 + ph) * .1, t * H - .6, lean[1] * t * t + Math.cos(t * 4 + ph) * .45 * t];
  const path = []; for (let i = 0; i <= 22; i++) path.push(pt(Math.pow(i / 22, 1.35)));
  g.tube(path, (t, a) => { const y = Math.pow(t, 1.35) * H; return (.62 * Math.pow(1 - t, .75) + .05) * (1 + .10 * Math.sin(a * 5 + y * .5 + ph) + .06 * Math.sin(a * 9 - y * .8)) + .75 * Math.exp(-y * 1.15) * (.45 + .55 * Math.pow(Math.max(0, Math.sin(a * 2.5 + ph)), 2)); }, mobile ? 12 : 18);
  for (let r = 0; r < 7; r++) { const a = r / 7 * 6.283 + rnd(), L = 2 + rnd() * 2.6, p = []; for (let i = 0; i <= 8; i++) { const t = i / 8; p.push([Math.cos(a + t * .7 * (rnd() - .2)) * (.4 + L * t), .55 * (1 - t) ** 2 + .10 * Math.sin(t * 9 + r) - .22 * t - .05, Math.sin(a + t * .5) * (.4 + L * t)]); } g.tube(p, t => .23 * (1 - t) + .03, 7); }
  const tips = []; const nb = 13; for (let b = 0; b < nb; b++) {
    const t = .34 + .62 * b / nb, o = pt(t), a = b * 2.4 + rnd(), L = (7.5 - 5 * t) * (.7 + rnd() * .5), p = []; for (let i = 0; i <= 7; i++) { const s = i / 7; p.push([o[0] + Math.cos(a + s * .5) * L * s, o[1] + L * s * (.42 - .25 * s) + Math.sin(s * 7 + b) * .16, o[2] + Math.sin(a + s * .5) * L * s]); }
    g.tube(p, s => .17 * (1 - t * .6) * (1 - s) + .018, 5); tips.push(p[4], p[5], p[6], p[7]); for (let k = 0; k < 2; k++) { const q = p[3 + k * 2], a2 = a + (k ? 1 : -1) * (.7 + rnd() * .5), l2 = L * .42; const e = []; for (let i = 0; i <= 4; i++) e.push([q[0] + Math.cos(a2) * l2 * i / 4, q[1] + l2 * .22 * i / 4, q[2] + Math.sin(a2) * l2 * i / 4]); g.tube(e, s => .05 * (1 - s) + .01, 4); tips.push(e[3], e[4]); }
  }
  for (let i = 0; i < leafN; i++) { const c = tips[Math.floor(rnd() * tips.length)], r = .95 * Math.cbrt(rnd()) + .1, a = rnd() * 6.283, y = rnd() * 2 - 1, q = Math.sqrt(1 - y * y); const o = [c[0] + Math.cos(a) * q * r * 1.5, c[1] + y * r * .75, c[2] + Math.sin(a) * q * r * 1.5]; const A = v3.norm([rnd() - .5, rnd() * .5 - .35, rnd() - .5]), B = v3.norm(v3.cross(A, [rnd() - .5, rnd() - .5, rnd() - .5])), n = v3.cross(A, B), s = .30 + rnd() * .28, w = rnd(); const k = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => g.vert(v3.add(o, v3.add(v3.mul(B, x * s), v3.mul(A, z * s))), n, [1, x * .5 + .5, z * .5 + .5, w])); g.quad(...k); }
  return g.build();
}
function fernGeo() { srand(5); const g = new Geo(); for (let f = 0; f < 8; f++) { const a = f / 8 * 6.283 + rnd() * .5, L = .75 + rnd() * .35, el = .9 + rnd() * .3; const at = t => { const r = L * t * (.55 + .35 * t), y = L * (el * t - 1.05 * t * t); return [Math.cos(a) * r, y + .02, Math.sin(a) * r]; }; for (let i = 1; i < 15; i++) { const t = i / 15, o = at(t), d = v3.norm(v3.sub(at(t + .05), o)), sd = v3.norm(v3.cross(d, [0, 1, 0])), l = .20 * Math.sin(Math.PI * Math.pow(t, .7)) + .01, w = .022; for (const s of [-1, 1]) { const e = v3.add(o, v3.add(v3.mul(sd, s * l), v3.add(v3.mul(d, l * .45), [0, -l * .25, 0]))); const n = v3.norm(v3.cross(v3.sub(e, o), d)); const A = [0, t, 0, 0]; const m = v3.mix(o, e, .45); g.quad(g.vert(o, n, A), g.vert(v3.add(m, v3.mul(d, w)), n, A), g.vert(e, n, A), g.vert(v3.sub(m, v3.mul(d, w)), n, A)); } } } return g.build(); }
function shroomGeo() { const g = new Geo(); g.lathe([[.055, 0], [.04, .1], [.032, .22], [.036, .33]], 7, [1, 0, 0, 0]); g.lathe([[.034, .31], [.12, .285], [.20, .27], [.215, .285], [.20, .33], [.15, .385], [.08, .42], [0, .43]], 14, [2, 0, 0, 0]); return g.build(); }
function flowerGeo() { const g = new Geo(); g.tube([[0, 0, 0], [.02, .12, 0], [.01, .24, .01], [0, .345, 0]], () => .006, 4, [0, 0, 0, 0]); for (let p = 0; p < 7; p++) { const a = p / 7 * 6.283; let prev = null; for (let i = 0; i <= 4; i++) { const t = i / 4, q = [g.vert([-1, 0, t], [0, 1, 0], [3, a, t, 0]), g.vert([1, 0, t], [0, 1, 0], [3, a, t, 0])]; if (prev) g.quad(prev[0], prev[1], q[1], q[0]); prev = q; } } return g.build(); }
function spiritGeo() { const g = new Geo(), nx = 14, nz = 6; for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) { const x = i / nx * 2 - 1, w = Math.abs(x), z = (j / nz - .4) * (.62 * Math.pow(1 - w, .6) + .05); g.vert([x, .09 * (1 - w) ** 4 * Math.sin(Math.PI * j / nz), z], [0, 1, 0], [0, w, j / nz, 0]); } for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const a = i * (nz + 1) + j; g.quad(a, a + 1, a + nz + 2, a + nz + 1); } for (const s of [-.6, 0, .6]) { let pr = null; for (let i = 0; i <= 9; i++) { const t = i / 9, w = .022 * (1 - t) + .003, z = .25 + t * 1.5, q = [g.vert([-w + s * .1, 0, z], [0, 1, 0], [1, t, s, 0]), g.vert([w + s * .1, 0, z], [0, 1, 0], [1, t, s, 0])]; if (pr) g.quad(pr[0], pr[1], q[1], q[0]); pr = q; } } return g.build(); }
export function thornGeo() {
  const g = new Geo(); srand(3); const seg = 28; // gown, torso, head
  g.lathe([[.62, 0], [.50, .10], [.36, .35], [.25, .65], [.17, .92], [.115, 1.06], [.13, 1.18], [.165, 1.30], [.15, 1.38], [.06, 1.44], [.048, 1.50]], seg, [0, 0, 0, 0], 1, .72);
  g.lathe([[0, 1.46], [.05, 1.475], [.082, 1.55], [.088, 1.62], [.07, 1.69], [.03, 1.725], [0, 1.73]], 14, [0, 0, 0, 0], .92, 1.05);
  for (const s of [-1, 1]) { // arms open, long torn sleeves
    g.tube([[s * .14, 1.36, 0], [s * .27, 1.22, .03], [s * .40, 1.12, .10], [s * .56, 1.20, .20], [s * .63, 1.25, .25]], t => .045 * (1 - t * .65), 8);
    for (let k = 0; k < 4; k++) { const b = [s * (.38 + k * .05), 1.12 + k * .02, .10 + k * .025]; g.tube([b, [b[0] + s * .03, b[1] - .22, b[2]], [b[0] + s * .07, b[1] - .46 - k * .05, b[2] + .02]], t => .035 * (1 - t) + .004, 5, [1, 0, 0, k + 1]); }
    for (let f = 0; f < 4; f++) g.tube([[s * .63, 1.25, .25], [s * (.68 + f * .008), 1.27 + (f - 1.5) * .022, .29], [s * (.72 + f * .012), 1.31 + (f - 1.5) * .035, .31]], t => .008 * (1 - t) + .002, 4);
    const an = (p, d, l, r, dep) => { const q = []; for (let i = 0; i <= 6; i++) { const t = i / 6; q.push([p[0] + d[0] * l * t + s * Math.sin(t * 2.4) * .06 * l, p[1] + d[1] * l * t + .10 * l * Math.sin(t * 3), p[2] + d[2] * l * t]); } g.tube(q, t => r * (1 - t * .8), 6, [2, 0, 0, 0]); if (dep) for (const i of [2, 4, 5]) an(q[i], v3.norm([d[0] * .5 + s * (rnd() * .7 - .15), d[1] + .35, d[2] + (rnd() - .5) * .7]), l * (.42 + rnd() * .2), r * .55, dep - 1); };
    an([s * .045, 1.69, 0], v3.norm([s * .75, .85, -.12]), .62, .020, 2);
  }
  for (let k = 0; k < 15; k++) { const a = -Math.PI * .08 - k / 14 * Math.PI * .84, x = Math.cos(a) * .085, z = Math.sin(a) * .08; const L = .75 + rnd() * .4; g.tube([[x * .5, 1.71, z * .5], [x, 1.60, z], [x * 1.4, 1.30, z * 1.5 - .02], [x * 1.9, 1.62 - L * .75, z * 1.8 - .03], [x * 2.2, 1.62 - L, z * 2 - .02]], t => .022 * (1 - t) + .003, 5, [1, 0, 0, k + 1]); }
  for (const s of [-1, 1]) g.lathe([[0, -.007], [.008, 0], [0, .007]], 6, [3, 0, 0, 0], 1.3, 1, [s * .032, 1.605, .078]);
  return g.build();
}
let M = null;
const NS = mobile ? 60 : 96;
export const W3 = {
  fx: F0(),
  progs() { fsq('fbg', BGF); prog('fgr', GRV, GRF); prog('ftr', TRV, TRF); prog('fgs', GSV, GSF); prog('fpl', PLV, PLF); prog('fsp', SPV, SPF); prog('fgl', GLV, GLF); prog('fpo', POV, GLF); prog('fth', THV, THF); },
  build() {
    if (M) return; M = {}; const g = new Geo(), n = mobile ? 90 : 130, S = 120; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = (i / n - .5) * S, z = (j / n - .5) * S - 20, e = .3; g.vert([x, gh(x, z), z], v3.norm([gh(x - e, z) - gh(x + e, z), 2 * e, gh(x, z - e) - gh(x, z + e)])); } for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; g.quad(a, a + n + 1, a + n + 2, a + 1); } M.gr = g.build().inst(null);
    srand(21); const T = [[], [], [], []], pos = []; let tries = 0; while (pos.length < (mobile ? 62 : 105) && tries++ < 4000) { const x = (rnd() - .5) * 88, z = 14 - rnd() * 90, d = Math.abs(x - pathX(z)); const open = z < TZ + 14 ? 5.5 + (TZ + 14 - z) * .22 : 2.6; if (d < open || Math.hypot(x, z - TZ) < 9 || Math.hypot(x - pathX(17), z - 17) < 3) continue; const md = d < 12 ? 3.8 : 5.2; if (pos.some(p => Math.hypot(p[0] - x, p[1] - z) < md)) continue; pos.push([x, z]); T[pos.length % 4].push(x, gh(x, z) - .1, z, .72 + rnd() * .62, rnd() * 6.28, 0, 0, 0); }
    M.tr = T.map((t, i) => treeGeo(40 + i * 7, mobile ? 420 : 950).inst(new Float32Array(t), 2));
    const b = new Geo(); for (let i = 0; i <= 4; i++) { const t = i / 4; b.vert([-1, t, 0], [0, 0, 1]); b.vert([1, t, 0], [0, 0, 1]); } for (let i = 0; i < 4; i++) b.quad(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    const gs = []; const ng = Math.round(75000 * NM); for (let i = 0; i < ng; i++) { const z = 16 - Math.pow(rnd(), .9) * 66, u = rnd() * 2 - 1, x = pathX(z) + Math.sign(u) * (.25 + Math.pow(Math.abs(u), 1.5) * 17); const c = vn2(x * .3, z * .3) + .5; if (rnd() > c * 1.5) continue; const D = Math.abs(x - pathX(z)); gs.push(x, gh(x, z) - .02, z, (.16 + .5 * rnd() * c) * (.45 + ss(.2, 3, D) * .9), rnd() * 6.28, rnd(), rnd(), 24 + rnd() * 14); } M.gs = b.build().inst(new Float32Array(gs), 2);
    const sc = (N, wd, s0, s1, kind, cl) => { const a = []; for (let i = 0; i < N; i++) { const z = 15 - rnd() * 60; let u = rnd() * 2 - 1; let x = pathX(z) + Math.sign(u) * (.7 + Math.pow(Math.abs(u), 1.4) * wd), zz = z; for (let k = 0; k < (cl ? 1 + rnd() * cl : 1); k++) { const X = x + (k ? (rnd() - .5) * 1.1 : 0), Z = zz + (k ? (rnd() - .5) * 1.1 : 0); a.push(X, gh(X, Z) - .02, Z, s0 + rnd() * rnd() * s1, rnd() * 6.28, kind, rnd(), 0); } } return new Float32Array(a); };
    M.fern = fernGeo().inst(sc(Math.round(620 * NM), 14, .7, 1.5, 0), 2); M.sh = shroomGeo().inst(sc(Math.round(95 * (NM + .2)), 7, .35, 1.7, 1, 6), 2); M.fl = flowerGeo().inst(sc(Math.round(1300 * NM), 9, .55, .75, 2, 2), 2);
    M.th = thornGeo().inst(null); this.sd = new Float32Array(NS * 12); M.sp = spiritGeo().inst(this.sd, 3, true);
  },
  enter(G) {
    this.build(); E.dom = [0, 6, 56]; wave.clear(); wave.damp = .991; wave.c = .20; wave.fade = .9992; wave.spread = .06; this.t = 0; this.notes = 0; this.gz = 0; this.still = 0; this.trust = 0; this.end = 0; this.att = null; E.uNight = 1; srand(77);
    this.S = []; for (let i = 0; i < NS; i++) { const z = 2 - rnd() * 34; this.S.push({ p: [(rnd() - .5) * 18, 2 + rnd() * 5, z], v: [rnd() - .5, 0, rnd() - .5], s: .09 + rnd() * rnd() * .22, h: rnd(), g: 0, ph: rnd(), fear: 0 }); }
  },
  ground(nx, ny) { const d = ray(nx, ny); let t = .5; for (let i = 0; i < 70; i++) { const p = v3.add(cam.pos, v3.mul(d, t)); const h = p[1] - gh(p[0], p[2]); if (h < .03) return p; t += Math.max(.05, h * .7); if (t > 45) break; } return null; },
  down(p, G) { const h = this.ground(p.x, p.y), d = G.degAt(p.x, h ? .1 : .9); G.play(d, p.x, .5); G.hear(d); this.notes++; const c = hueOf(d); if (h) { wave.drop(h[0], h[2], .8, -.5, c, 1.9); this.att = [h[0], h[1] + 1.4, h[2]]; } else this.att = v3.add(cam.pos, v3.mul(ray(p.x, p.y), 7)); this.attT = 3.5; const near = [...this.S].sort((a, b) => v3.len(v3.sub(a.p, this.att)) - v3.len(v3.sub(b.p, this.att))); near.slice(0, 12).forEach((s, i) => { s.pend = .12 + i * .05; }); },
  move(p, G) { const h = this.ground(p.x, p.y); if (h && Math.random() < .5) wave.drop(h[0], h[2], .5, -.07, hueOf(G.degAt(p.x, 0)), .22); if (Math.hypot(p.vx, p.vy) > .10) this.scare = 1; },
  music(e) { if (e.k === 'sing') { for (let i = 0; i < 7; i++) { const s = this.S[Math.floor(Math.random() * NS)]; s.g = 1; if (i < 2) wave.drop(s.p[0], s.p[2], .7, -.12, hueOf(e.d), .5); } } if (e.k === 'heart') { wave.drop(0, TZ, 1.6, -.5 * e.v, [.1, .8, .55], .5); this.gz = Math.max(this.gz, .4); } },
  update(dt, G) {
    this.t += dt; const T = this.t, m = G.m, fx = this.fx = F0(); if (m.v < .06 && !G.ptr.size) this.still += dt; else this.still = Math.max(0, this.still - dt * 4); this.trust += ((this.still > 3.5 ? 1 : 0) - this.trust) * dt * .5; this.scare = (this.scare || 0) * Math.exp(-dt * 2);
    const pr = clamp(Math.max(this.notes / 16, 0) * .5 + T / 56); G.level(pr); if (T > 9 && (T > 52 || (this.notes >= 14 && T > 24)) && !this.end) { this.end = .001; G.au && G.au.whoosh(G.t(), 5, 200, 2600, .18); } if (this.end) this.end += dt; const e = this.end, ez = ease(e / 5.2);
    const k = mix(T / 46, ease(T / 46), .7) > 1 ? 1 : mix(T / 46, ease(T / 46), .7); const z = mix(15, -27, k), x = pathX(z); const y = gh(x, z) + 1.35 + .06 * Math.sin(T * 1.1) + ez * ez * 24; cam.fov = mix(52, 46, k);
    const pos = [x + m.x * .35 + Math.sin(T * .37) * .12, y + m.y * .12, z - ez * 5]; const lz = z - 11, tg = [mix(pathX(lz), 0, .5) * .8 + m.x * 2.6, gh(0, lz) * .5 + 2.35 + m.y * 1.9 + ez * 26, lz]; lookAt(pos, tg, Math.sin(T * .5) * .008);
    wave.recenter(pos[0], pos[2] - 14); wave.step(dt);
    // spirits: flock, listen, fear, trust
    this.attT = Math.max(0, (this.attT || 0) - dt); const cf = v3.add(pos, v3.mul(cam.F, 5.5)); const S = this.S;
    for (let i = 0; i < NS; i++) {
      const s = S[i]; let a = [0, 0, 0], c = [0, 0, 0], al = [0, 0, 0], n = 0; for (let j = 0; j < 14; j++) { const o = S[(i + j * 9 + 1) % NS]; if (o === s) continue; const d = v3.sub(o.p, s.p), l = v3.len(d); if (l < 5) { n++; c = v3.add(c, d); al = v3.add(al, o.v); if (l < .9) a = v3.add(a, v3.mul(d, -1.6 / (l * l + .05))); } }
      if (n) a = v3.add(a, v3.add(v3.mul(c, .22 / n), v3.mul(v3.sub(v3.mul(al, 1 / n), s.v), .7)));
      const home = [cf[0] + Math.sin(i * 1.7 + T * .11) * 9.5 + Math.sign(Math.sin(i * 1.7)) * 2.2 * k, 2.9 + gh(cf[0], cf[2]) + Math.sin(i * 2.3 + T * .2) * 2.3, pos[2] - 7 - (i % 13) * 1.5]; a = v3.add(a, v3.mul(v3.sub(home, s.p), .10));
      if (this.attT > 0 && this.att) { const d = v3.sub(this.att, s.p), l = v3.len(d); if (l < 11) a = v3.add(a, v3.mul(d, 1.5 / (l + .6))); }
      if (this.trust > .1 && i % 3 === 0) { const g = i * 2.4 + T * .5, q = v3.add(v3.add(pos, v3.mul(cam.F, 2.6)), v3.add(v3.mul(cam.R, Math.cos(g) * 1.1), v3.mul(cam.U, Math.sin(g) * .55))); a = v3.add(a, v3.mul(v3.sub(q, s.p), .9 * this.trust)); }
      if (this.scare > .3) { const d = v3.sub(s.p, cf), l = v3.len(d); if (l < 7) a = v3.add(a, v3.mul(d, 5 * this.scare / l)); }
      if (e) { const g = i * .7 + e * 1.4; const q = [pos[0] + Math.cos(g) * (2 + (i % 7) * .6), pos[1] - 2 + ((i * .37 + e * .9) % 9), pos[2] - 6 + Math.sin(g) * (2 + (i % 7) * .6)]; a = v3.add(a, v3.mul(v3.sub(q, s.p), 1.6)); }
      const gy = gh(s.p[0], s.p[2]) + .7; if (s.p[1] < gy) a[1] += (gy - s.p[1]) * 9; a[1] += Math.sin(T * 1.3 + i) * .3;
      s.v = v3.add(s.v, v3.mul(a, dt)); const l = v3.len(s.v), mx = e ? 7 : 2.2 + this.scare * 4; if (l > mx) s.v = v3.mul(s.v, mx / l); s.v = v3.mul(s.v, 1 - dt * .4); s.p = v3.add(s.p, v3.mul(s.v, dt)); if (s.pend > 0) { s.pend -= dt; if (s.pend <= 0) s.g = 1; } s.g *= Math.exp(-dt * 1.7);
      this.sd.set([...s.p, 1, ...(l > .01 ? s.v : [0, 0, 1]), 0, s.s, s.ph, s.h, s.g], i * 12);
    }
    this.gz += ((this.notes > 5 || T > 30 ? .5 : .08) - this.gz) * dt * .8;
    fx.grade = [2.1, 1.30, 1.22, .8]; fx.fx = [.005, ez * .6, .04, .75]; fx.foc = [7.5, .22]; const s = project(v3.add(cam.pos, v3.mul(MOON, 900))); if (s[2] > 0) { fx.rayP = [s[0] * .5 + .5, s[1] * .5 + .5]; fx.rayK = .30 * (1 - ez * .5); fx.rayC = [.55, .95, 1.]; } fx.lift = [0, .002, .004]; fx.fade = [ss(0, 2.2, T) * (1 - ss(4.6, 5.4, e) * .0), ss(3.6, 5.3, e) * .8]; this.circ = T; if (e > 5.4) G.go(4, 'canopy');
  },
  render(G) {
    M.sp.update(this.sd); beginMS(); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); const u = { uEnd: ease(this.end / 5.2), uPH: E.h }, c = common(); fsq('fbg', BGF).use(c, u); tri();
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT);
    prog('ftr', TRV, TRF).use(c, u); M.tr.forEach(t => t.draw()); prog('fgr', GRV, GRF).use(c, u); M.gr.draw(1); const q = E.k ? clamp(E.k * 1.1) : 1; prog('fgs', GSV, GSF).use(c, u); M.gs.draw(M.gs.n * q); prog('fpl', PLV, PLF).use(c, u); M.fern.draw(); M.sh.draw(); M.fl.draw();
    prog('fth', THV, THF).use(c, u, { uTh: [0, gh(0, TZ) - .08, TZ, 2.1], uGz: this.gz }); M.th.draw(1);
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); prog('fsp', SPV, SPF).use(c, u); M.sp.draw();
    prog('fgl', GLV, GLF).use(c, u); gl.bindVertexArray(M.sp.vao); gl.vertexAttribDivisor(3, 0); gl.vertexAttribDivisor(5, 0); gl.drawArrays(gl.POINTS, 0, NS); gl.vertexAttribDivisor(3, 1); gl.vertexAttribDivisor(5, 1);
    prog('fpo', POV, GLF).use(c, u); points(Math.round(1600 * (mobile ? .5 : 1))); gl.depthMask(true); gl.disable(gl.BLEND); endMS();
  }
};
