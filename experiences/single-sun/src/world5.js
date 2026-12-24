// ---------- CHILDREN OF A SINGLE SUN : everyone, and then the one looking ----------
import { gl, cam, lookAt, ease, ss, mix, clamp, ray, project, points, tri, v3, mobile, VIN, FSV, Geo, rnd, srand } from './core.js';
import { E, common, fsq, prog, wave, scene, F0, sunDir, drawSky } from './engine.js';
import { COMMON, SKYF } from './glsl.js';
import { FLOOR } from './w_floor.glsl.js';
import { hueOf } from './world1.js';
const IRIS = `
float n2(vec2 p){return textureLod(uN2,p,0.).x;}
vec3 iris(vec2 p,float pr,float t){float l=length(p),a=atan(p.y,p.x)/6.2832;float r=(l-pr)/(1.-pr);
 float w=(n2(vec2(a*2.,r*.22+.1))-.5)*.10*(.4+r);float f1=textureLod(uN2,vec2((a+w*.25)*3.,r*.10+.3),0.).y,f2=textureLod(uN2,vec2((a-w*.2)*7.,r*.16+.7),0.).y,f3=n2(vec2((a+w*.3)*18.,r*.30));
 float fib=f1*.42+f2*.36+f3*.35;fib=smoothstep(.52,1.0,fib);float cr=smoothstep(.62,.40,textureLod(uN2,vec2(a*2.+.2,r*.45),0.).z)*smoothstep(.2,.45,r)*smoothstep(.95,.7,r);
 float col=exp(-pow((r-.24-.05*(n2(vec2(a*4.,.5))-.5)*3.)/.10,2.));vec3 amber=vec3(1.05,.42,.07),gold=vec3(.95,.66,.22),teal=vec3(.05,.42,.52),blue=vec3(.05,.16,.46);
 vec3 c=mix(amber,gold,smoothstep(.0,.25,r));c=mix(c,teal,smoothstep(.22,.52,r+.10*(fib-.5)));c=mix(c,blue,smoothstep(.55,.95,r));c*=.10+1.55*fib;c+=gold*col*(.25+.9*fib);c*=1.-.45*cr;c*=smoothstep(1.02,.86,r)*.94+.06;c*=smoothstep(-.02,.05,r);return max(c,0.);}
`;
const PPL = COMMON + SKYF + VIN + `uniform float uMir,uWalk,uRise,uPull;uniform float uLampK;out vec3 vP,vN;out vec4 vA;flat out vec3 vL;
vec3 place(vec4 i,vec4 j,out vec2 f){float r=i.y+uWalk*(5.+3.*j.x);float a=i.x+uWalk*.03*(j.y-.5);f=-vec2(cos(a),sin(a));return vec3(cos(a)*r,0.,sin(a)*r);}
void main(){vec2 f;vec3 b=place(i0,i1,f);float s=i0.z;vec3 p=aP;float ph=uTime*(2.2+i1.y)+i1.x*40.;float mv=.35+.65*sat(uWalk*1.5);p.y+=abs(sin(ph))*.025*mv;p.x+=sin(ph)*.028*mv*p.y;p.z+=sin(ph*2.)*.02*(1.-sat(p.y))*mv;p.xz*=mix(1.,.78+.5*i1.z,step(p.y,1.4));vec3 n=aN;
 if(aA.x>.5){p.y+=.03*sin(uTime+i1.x*9.);}
 p*=s;vec3 fw=vec3(f.x,0.,f.y),rt=vec3(-f.y,0.,f.x);vP=b+rt*p.x+vec3(0.,p.y,0.)+fw*p.z;vN=normalize(rt*n.x+vec3(0.,n.y,0.)+fw*n.z);vA=aA;vL=mix(vec3(1.,.50,.16),vec3(.20,.70,1.),smoothstep(26.,46.,i0.y+(i1.w-.5)*9.));
 vec3 q=vP;if(uMir<0.){vec2 g=(textureLod(uN2,q.xz*.12+uTime*.01,0.).xw-.5);q.x+=g.x*.10*q.y;q.y*=1.+g.y*.12;q.y=-q.y;}gl_Position=uVP*vec4(q,1.);}`;
const PPF = COMMON + SKYF + `in vec3 vP,vN;in vec4 vA;flat in vec3 vL;uniform float uMir;out vec4 o;void main(){vec3 n=normalize(vN),v=normalize(vP-uCam);vec3 c=vec3(.006,.006,.011);float r=pow(1.-sat(abs(dot(n,v))),3.);vec3 h=haze(vec3(v.x,.03,v.z));float s=pow(sat(dot(v,uSun)),3.);c+=min(h,vec3(5.))*(r*(.12+.55*s)+.012);c+=vec3(.05,.06,.11)*sat(n.y)*.3;float up=smoothstep(.3,1.3,vP.y);c+=vL*.10*up*sat(dot(n,normalize(vec3(-vP.x,.6,-vP.z)))+.25);c+=dyeAt(vP.xz).rgb*.10*(1.-up);
 float D=length(vP-uCam);c=mix(c,min(h,vec3(3.)),1.-exp(-D*.0045));if(uMir<0.)c*=vec3(.72,.76,.86);o=vec4(c,D);}`;
const LAV = COMMON + `layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;uniform float uMir,uWalk,uRise,uPH,uTop;out vec3 vC;void main(){float r=i0.y+uWalk*(5.+3.*i1.x),a=i0.x+uWalk*.03*(i1.y-.5);vec2 f=-vec2(cos(a),sin(a));vec3 p=vec3(cos(a)*r,1.36*i0.z,sin(a)*r)+vec3(f.x,0.,f.y)*.36;vec4 D=dyeAt(p.xz);float e=sat(max(max(D.r,D.g),D.b)*.7);float up=max(e,uRise*smoothstep(0.,1.,uRise*1.6-i1.z*.6));p.y+=up*up*(7.+20.*i1.x);p.x+=sin(uTime*.5+i1.x*20.)*up*1.6;p.z+=cos(uTime*.4+i1.y*20.)*up*1.6;
 vec4 W=waveAt(p.xz);vec3 c=mix(vec3(1.,.46,.13),vec3(.16,.62,1.),smoothstep(26.,46.,i0.y+(i1.w-.5)*9.));c=mix(c,D.rgb/max(max(D.r,D.g),max(D.b,.01)),e*.5);float fl=.8+.2*sin(uTime*(5.+i1.x*4.)+i1.y*50.);if(uMir<0.)p.y=-p.y;gl_Position=uVP*vec4(p,1.);float d=max(gl_Position.w,.1);float s=.62*uPH/(uTan.y*d);gl_PointSize=clamp(s,2.6,190.);float en=1.+abs(W.y)*40.+W.z*30.+uAud.y*1.2;vC=c*fl*en*(uMir<0.?.55:1.)*min(1.,s*s*.15)*mix(1.,.8,uTop)*smoothstep(.6,2.5,d);}`;
const LAF = `in vec3 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;float k=exp(-r*70.)*7.+exp(-r*9.)*.30+.045*(1.-r)*(1.-r);o=vec4(vC*k*.62,0.);}`;
const DSV = COMMON + `out vec2 vQ;uniform float uRad;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vQ=q*1.25;gl_Position=uVP*vec4(q.x*uRad*1.25,.02,q.y*uRad*1.25,1.);}`;
const DSF = COMMON + IRIS + `in vec2 vQ;out vec4 o;uniform float uK;void main(){vec4 w=waveAt(vQ*58.);vec3 c=iris(vec2(vQ.x,-vQ.y),.27,uTime)*uK;c*=1.+abs(w.y)*12.;o=vec4(c*.62,0.);}`;
const EYE = COMMON + SKYF + IRIS + `in vec2 vUv;out vec4 o;uniform float uOpen,uPup,uIrR,uSk,uBlack,uIn;uniform vec2 uGaze;uniform vec4 uTear;uniform float uTz;
float lidU(float x){return mix(-.52+.06*x*x,.86-.155*(x+.10)*(x+.10)-.012*x*x*x,uOpen);}
float lidL(float x){return -.90+.115*(x-.08)*(x-.08)+.05*(1.-uOpen);}
float ps(vec2 p){vec2 w=(textureLod(uN2,p*.12,0.).xy-.5)*.10;return smoothstep(.02,.5,textureLod(uN2,(p+w)*1.35,0.).z)*.24+textureLod(uN2,p*.30,0.).x*.55+textureLod(uN2,p*vec2(1.6,.9),0.).x*.30+textureLod(uN2,p*3.1,0.).w*.10;}
vec3 lens(vec2 q,float g){float r=length(q);vec3 n=vec3(q,sqrt(max(0.,1.-r*r)));vec3 c=vec3(0.);for(int k=0;k<3;k++){float s=1.55+float(k)*.05;vec2 m=-q*s*(.55+.6*r*r);vec3 d=normalize(vec3(m.x,m.y,-1.));bool f=d.y<0.;d.y=abs(d.y);vec3 L=sky(d)*(f?.72:1.);if(k==0)c.r=L.r;else if(k==1)c.g=L.g;else c.b=L.b;}float rim=pow(r,6.);c=c*(1.-rim*.8)+vec3(.12,.17,.3)*rim;c+=vec3(.7,.85,1.)*exp(-dot(q-vec2(-.42,.46),q-vec2(-.42,.46))*70.)*5.;return c*g;}
void main(){vec2 p=(vUv*2.-1.)*uTan.xy/min(uTan.x,uTan.y);p/=uIrR;p=p/uTz+vec2(0.,uTear.y*(1.-1./uTz)*0.);p+=vec2(0.,uSk);vec3 c;
 float R=2.9;vec2 q=p;float yu=lidU(p.x),yl=lidL(p.x);vec2 e=q-uGaze;float z2=R*R-dot(q,q);
 vec3 N=normalize(vec3(q,sqrt(max(z2,.05))));vec3 L=normalize(vec3(.15,.30,.9));
 // sclera
 {float v1=1.-abs(textureLod(uN2,p*.16+textureLod(uN2,p*.35,0.).xy*.10,0.).x-.5)*26.;float v2=1.-abs(textureLod(uN2,p*.37+.3,0.).w-.5)*14.;float d=smoothstep(1.0,1.9,length(e));c=mix(vec3(.86,.80,.76),vec3(.74,.46,.40),smoothstep(1.2,2.1,length(p))*.7);c=mix(c,vec3(.55,.10,.08),sat(sat(v1)*.55+sat(v2)*.22)*d);c*=pow(sat(dot(normalize(vec3(p*.52,1.)),L)),2.2)*.72;}
 // iris with real parallax under a clear cornea
 float le=length(e);vec2 view=(p*.05+uGaze*.12);vec2 ip=e-view*(1.-le*.6);float lim=smoothstep(1.07,.93,le);vec3 ir=iris(ip*1.0,uPup,uTime);vec3 key=min(sky(normalize(vec3(uSun.x,.03,uSun.z))),vec3(2.2));float ca=sat(.55+.6*dot(normalize(ip+1e-4),normalize(vec2(-.2,-.75)))*le);ir*=(vec3(.8,.75,.7)+key*.35)*(.36+.95*ca);c=mix(c,ir,lim);
 // cornea: the sunrise you just made, reflected
 {vec2 k=e*1.12;float cz=sqrt(max(0.,1.-dot(k,k)*.72));vec3 n=normalize(vec3(k*.80,cz));vec3 r=reflect(vec3(0.,0.,-1.),n);vec3 d=normalize(vec3(r.x*.9,abs(r.y)*.62+.002,-abs(r.z)));float fr=.028+.55*pow(1.-sat(n.z),3.);vec3 sk=min(sky(d),vec3(30.));if(r.y<0.)sk*=.45;float ppl=smoothstep(.0,.025,-.028*step(.45,h12(vec2(floor(r.x*70.),1.)))*(.5+h12(vec2(floor(r.x*70.),5.)))+abs(r.y)+.012);c+=sk*fr*(1.+13.*smoothstep(3.,11.,sk.r)*step(0.,r.y))*mix(.25,1.,ppl)*smoothstep(1.02,.9,le);}
 float ao=smoothstep(-.06,.62,yu-p.y)*smoothstep(0.,.20,p.y-yl);c*=.12+.88*ao;
 // meniscus along the lower lid
 {float d=p.y-yl-.022;float g=.75+.25*sin(p.x*9.+uTime*.4);c+=min(key*2.+.2,3.)*exp(-d*d*9000.)*.55*g*smoothstep(1.7,.2,abs(p.x-.1))*(.5+uTear.z*2.);}
 // skin
 float su=p.y-yu,sl=yl-p.y;float skin=max(smoothstep(-.012,.012,su),smoothstep(-.012,.012,sl));if(skin>0.){vec2 h=vec2(.012,0.);float a=ps(p),bx=ps(p+h.xy)-a,by=ps(p+h.yx)-a;float cre=yu+.30+.05*sin(p.x*1.3+.4)-.06*(1.-uOpen);float cd=p.y-cre;float s=max(su,sl);float edge=exp(-s*9.);float gy=(su>0.?(-.9*exp(-su*7.)+1.3*exp(-cd*cd*120.)*sign(-cd)*uOpen-.25):(1.1*exp(-sl*9.)-.20+.5*exp(-pow((sl-.32)*6.,2.))*sign(sl-.32)));
  vec3 n=normalize(vec3(-bx*3.6-p.x*.30,-by*3.6+gy*.8,1.));float df=sat(dot(n,normalize(vec3(.12,-.35,.8)))*.8+.2);vec3 al=mix(vec3(.30,.135,.080),vec3(.42,.215,.135),a);al=mix(al,vec3(.50,.13,.09),edge*.6);vec3 sc=al*(df*(vec3(.5,.44,.42)+key*.30));sc+=al*vec3(1.,.25,.12)*edge*.35;float sp=pow(sat(dot(n,normalize(vec3(.05,-.25,1.)))),38.);sc+=sp*(.05+key*.05)*(.5+a);sc*=1.-.75*exp(-cd*cd*420.)*step(0.,su)*uOpen;sc*=mix(1.,.62,step(0.,su)*(1.-smoothstep(0.,.12,su)));sc*=smoothstep(2.9,.7,length(p*vec2(.72,1.)));c=mix(c,sc,skin);}
 c*=1.-uBlack;c*=mix(smoothstep(1.35,.95,length(p)),1.,uIn);
 // the tear
 if(uTear.w>0.){vec2 t=(p-uTear.xy);t.y*=1.-.12*sat(uTear.z);t.x*=1.+.35*smoothstep(0.,1.2,t.y/uTear.w)*(1.-uBlack);t/=uTear.w;float r=length(t);if(r<1.){c=mix(c,lens(t,1.)+c*.15,smoothstep(1.,.97,r));}else{c+=vec3(1.,.55,.25)*exp(-(r-1.)*7.)*.05;}}
 o=vec4(max(c,0.),10.);}`;
const LSV = COMMON + `uniform float uOpen,uIrR,uSk,uTz,uBlack;out float vT;float lidU(float x){return mix(-.52+.06*x*x,.86-.155*(x+.10)*(x+.10)-.012*x*x*x,uOpen);}float lidL(float x){return -.90+.115*(x-.08)*(x-.08)+.05*(1.-uOpen);}
void main(){int id=gl_VertexID/18,k=(gl_VertexID%18);int sg=min(k,17)/2;if(k==0)sg=0;float s=float(k&1)*2.-1.;float t=float(sg)/8.;vec3 h=h33(vec3(float(id),2.,2.));bool lo=id>=96;float n=lo?float(id-96)/54.:float(id)/96.;float x=(n*2.-1.)*2.25+(h.x-.5)*.07;float y0=lo?lidL(x)-.035:lidU(x)+.02;float L=lo?.13+.13*h.y:(.26+.30*h.y)*(1.+.25*sat(x*.5));vec2 dir=normalize(vec2(x*.62+(h.z-.5)*.7,lo?-.8:mix(-.9,.30,uOpen)));float cv=lo?-.10:mix(-.35,.95,uOpen);vec2 a=vec2(x,y0);vec2 p=a+dir*L*t+vec2(x*.05,cv)*L*t*t;vec2 g=normalize(dir*L+2.*vec2(x*.05,cv)*L*t+vec2(1e-4));float w=(lo?.0060:.0115)*pow(1.-t,.8)+.0006;p+=vec2(-g.y,g.x)*s*w;vT=t;p-=vec2(0.,uSk);p*=uTz*uIrR;vec2 c=p*min(uTan.x,uTan.y)/uTan.xy;gl_Position=vec4(c,0.,1.);if((gl_VertexID%18)==0||(gl_VertexID%18)==17)gl_Position=gl_Position;}`;
const LSF = `in float vT;uniform float uBlack;out vec4 o;void main(){o=vec4(vec3(.006,.004,.004)+vec3(.06,.025,.01)*vT*vT,1.)*(1.-uBlack);o.a=1.-uBlack;}`;
let M = null; const NP = mobile ? 5200 : 11000;
export const W5 = {
  fx: F0(),
  progs() { fsq('floor', FLOOR); prog('ppl', PPL, PPF); prog('plm', LAV, LAF); prog('pds', DSV, DSF); fsq('eye', EYE); prog('lash', LSV, LSF); },
  build() {
    if (M) return; M = {}; srand(5); const g = new Geo(); g.lathe([[.30, 0], [.255, .18], [.20, .55], [.165, .95], [.175, 1.22], [.150, 1.36], [.06, 1.43], [.05, 1.47]], 9, [0, 0, 0, 0], 1, .74); g.lathe([[0, 1.45], [.075, 1.49], [.098, 1.57], [.092, 1.65], [.05, 1.71], [0, 1.725]], 8); g.tube([[.13, 1.30, 0], [.17, 1.12, .12], [.07, 1.27, .32]], t => .042 * (1 - .4 * t), 5, [1, 0, 0, 0]); g.tube([[-.13, 1.30, 0], [-.17, 1.12, .12], [-.03, 1.25, .32]], t => .042 * (1 - .4 * t), 5, [1, 0, 0, 0]);
    const a = []; for (let i = 0; i < NP; i++) { const fib = Math.floor(rnd() * 170), k = rnd(); const r = 15.5 + 42 * Math.pow(k, .72); let an = (fib + (rnd() - .5) * (.4 + 1.2 * rnd())) / 170 * 6.2832 + Math.sin(r * .13 + fib) * .012; const dx = Math.cos(an) * r, dz = Math.sin(an) * r; if (dz > 0 && Math.abs(dx) < 1.5 + (dz - 14) * .012) { an += .12 * (rnd() < .5 ? -1 : 1); } a.push([an, r, .62 + .42 * Math.pow(rnd(), .4), 0, rnd(), rnd(), rnd(), rnd()]); }
    a.sort(() => rnd() - .5); M.p = g.build().inst(new Float32Array(a.flat()), 2);
  },
  enter(G) { this.build(); this.t = 0; E.dom = [0, 0, 132]; wave.clear(); wave.damp = .996; wave.c = .24; wave.fade = .9985; wave.spread = .12; E.sunAz = 0; E.sunEl = .030; E.uSunSize = .085; E.uNight = 0; E.sun = sunDir(); E.sky = { uCloud: .625, uSkyGain: .85, uTint: [1, .82, .72] }; drawSky(true); this.rise = 0; },
  down(p, G) { const d = G.degAt(p.x, p.y); G.play(d, p.x, .6); G.hear(d); const r = ray(p.x, p.y); if (r[1] < -.004) { const t = Math.min(-cam.pos[1] / r[1], 300); const x = cam.pos[0] + r[0] * t, z = cam.pos[2] + r[2] * t; if (Math.hypot(x, z) < 64) { wave.drop(x, z, 1.8, -.5, hueOf(d), 1.5); return; } } wave.drop(0, 0, 3, -.8, hueOf(d), 1.2); },
  move(p) { const r = ray(p.x, p.y); if (r[1] < -.02) { const t = -cam.pos[1] / r[1]; if (t < 160) wave.drop(cam.pos[0] + r[0] * t, cam.pos[2] + r[2] * t, 1.2, -.08, [1, .7, .35], .12); } },
  music(e) { if (e.k === 'sing') wave.drop(0, 0, 2.6, -.55, hueOf(e.d), .25); if (e.k === 'kick') wave.drop(0, 0, 5, -.5, [1, .6, .3], .15); },
  update(dt, G) {
    this.t += dt; const T = this.t, m = G.m, fx = this.fx = F0(); G.level(clamp(T / 26)); wave.step(dt);
    const c = ease((T - 17) / 17), hi = ease((T - 19) / 15); this.top = hi; this.walk = 1 - ease(T / 30); this.rise = ss(15, 36, T) * .62 * (1 - ss(33, 39, T));
    const z0 = mix(50, 40, ease(T / 18)); cam.fov = mix(44, 40, c); const H = 58 / (.72 * Math.tan(cam.fov * Math.PI / 360)); this.H = H;
    const el = mix(.032, Math.PI / 2, c), R = mix(z0, H, Math.pow(c, 1.6)); const pos = [m.x * 1.1 * (1 - c) + .3, Math.max(1.5 + m.y * .3 * (1 - c), Math.sin(el) * R), Math.cos(el) * R]; const lk = [m.x * 3 * (1 - c), mix(1.9 + m.y * 2, 0, c), mix(z0 - 40, 0, c)]; if (c > .9995) { pos[2] = .001; }
    lookAt(pos, lk, 0); if (c > .97) { const F = cam.F; cam.U = v3.norm(v3.cross([1, 0, 0], F)); cam.R = [1, 0, 0]; }
    E.sunEl = mix(.022, .075, ss(0, 28, T)); E.sun = sunDir(); const s = project(v3.add(cam.pos, v3.mul(E.sun, 1000))); if (s[2] > 0) { fx.rayP = [s[0] * .5 + .5, s[1] * .5 + .5]; fx.rayK = .20 * (1 - c); fx.rayC = [1, .6, .34]; }
    fx.grade = [mix(1.0, 1.25, c), 1.20, 1.24, .9]; fx.fx = [.004, 0, .03, .6]; fx.fade = [ss(-.4, 1.6, T), .9 * ss(2.6, 0, T)]; fx.foc = c < .5 ? [13, .22 * (1 - c * 2)] : null; if (T > 37.5) G.go(6, 'iris');
  },
  render(G) {
    const c = common(), u = { uWalk: this.walk, uRise: this.rise, uPH: E.h, uTop: this.top, uLampK: 1 }; scene.bind(); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE); gl.disable(gl.DEPTH_TEST); gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.depthMask(false);
    fsq('floor', FLOOR).use(c, { uSpl: [0, 0, -1, 1, 0, 0, -1, 1, 0, 0, -1, 1, 0, 0, -1, 1], uFig: [0, 0, 0, 0], uReveal: 1000, uSkyRev: 1 - .86 * this.top, uAmp: .5, uLiq: 0, uStarF: this.top * .6 }); tri();
    if (this.top > .02) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); prog('pds', DSV, DSF).use(c, { uRad: 58, uK: ss(.25, 1, this.top) }); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
    for (const mir of [-1, 1]) { gl.depthMask(true); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND); prog('ppl', PPL, PPF).use(c, u, { uMir: mir }); M.p.draw(); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); gl.depthMask(false); prog('plm', LAV, LAF).use(c, u, { uMir: mir }); gl.bindVertexArray(M.p.vao); gl.vertexAttribDivisor(3, 0); gl.vertexAttribDivisor(4, 0); gl.drawArrays(gl.POINTS, 0, NP); gl.vertexAttribDivisor(3, 1); gl.vertexAttribDivisor(4, 1); }
    gl.depthMask(true); gl.disable(gl.BLEND);
  }
};
export const W6 = { // the eye
  fx: F0(), progs() { },
  enter(G) { this.t = 0; this.gz = [0, 0]; this.pu = .27; this.flash = 0; this.blk = 0; this.bl = [6.2, 11.4]; E.sunEl = .055; E.uSunSize = .13; E.sun = sunDir(); E.sky = { uCloud: .60, uSkyGain: 1.25, uTint: [1, .8, .68] }; drawSky(true); E.dom = [0, 0, 100]; },
  down(p, G) { const d = G.degAt(p.x, p.y); G.play(d, p.x, .45); this.flash = 1; if (this.t > 5 && this.t < 11) this.bl.push(this.t + .15); },
  music(e) { if (e.k === 'heart') this.beat = e.v; },
  update(dt, G) {
    this.t += dt; const T = this.t, m = G.m, fx = this.fx = F0(); cam.fov = 40; lookAt([0, 0, 0], [0, 0, -1]); G.level(.4); this.flash *= Math.exp(-dt * 1.2); this.beat = (this.beat || 0) * Math.exp(-dt * 5);
    const sac = ss(3, 5, T) * (1 - ss(12.4, 13.2, T)); const jx = Math.sin(Math.floor(T * 1.4) * 7.3) * .025, jy = Math.sin(Math.floor(T * 1.4) * 3.1) * .015; this.gz[0] += ((m.x * .34 + jx) * sac - this.gz[0]) * Math.min(1, dt * 9); this.gz[1] += ((m.y * .16 + jy) * sac - this.gz[1]) * Math.min(1, dt * 9);
    this.pu += ((.27 + .06 * Math.sin(T * .8) * ss(2, 4, T) + this.beat * .03 - this.flash * .10 + ss(8, 12, T) * .07) - this.pu) * dt * 4; let o = 1; for (const b of this.bl) { const q = (T - b) / .34; if (q > 0 && q < 1) o = Math.min(o, Math.abs(q * 2 - 1) ** 1.4); } this.open = mix(1.9, 1, ease((T - .3) / 3.2)) * (o * .96 + .04); if (T > 11.4 && T < 11.8) { } 
    this.sk = 0; const g = ss(9.2, 12.6, T), f = Math.max(0, T - 13.0); this.tear = [.08, -.93 - .06 * g - 2.2 * f * f, g * (1 - ss(13, 13.3, T)), .11 * g + .008 * (T > 9 ? 1 : 0)]; if (T < 9) this.tear[3] = 0; const fo = ss(12.6, 14.6, T); this.sk = mix(0, this.tear[1], ease((T - 12.4) / 1.3)); this.blk = ss(13.2, 14.7, T); this.tz = mix(1, 4.68, ease((T - 12.9) / 2.6)); this.cx = fo;
    this.tear[0] = mix(.08, 0, ease((T - 12.4) / 1.6));
    fx.grade = [1.05, 1.16, 1.12, .9]; fx.fx = [.004, 0, .03, .7]; if (T > 13 && !this.ds) { this.ds = 1; G.au && G.au.whoosh(G.t(), 2.2, 1200, 180, .10); } if (T > 16.2) { this.ds = 0; G.go(1, 'loop'); }
  },
  render(G) {
    scene.bind(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const u = { uOpen: this.open, uPup: this.pu, uIrR: .72, uSk: this.sk, uGaze: this.gz, uTear: this.tear, uIn: ss(.3, 2.6, this.t), uBlack: this.blk, uTz: this.tz }; fsq('eye', EYE).use(common(), u); tri();
    if (this.blk < .98 && this.open < 1.6) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); const p = prog('lash', LSV, LSF).use(common(), u); this.lashes(); gl.disable(gl.BLEND); }
  },
  lashes() { if (!this.ib) { this.va = gl.createVertexArray(); gl.bindVertexArray(this.va); this.ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); const a = []; for (let i = 0; i < 150; i++) for (let k = 0; k < 8; k++) { const b = i * 18 + k * 2; a.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } this.ic = a.length; gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(a), gl.STATIC_DRAW); } gl.bindVertexArray(this.va); gl.drawElements(gl.TRIANGLES, this.ic, gl.UNSIGNED_INT, 0); }
};
