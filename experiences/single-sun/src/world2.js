// ---------- AETHERIS : light bent by geodesic integration, matter you can throw ----------
import { gl, cam, lookAt, ease, ss, mix, clamp, ray, project, RT, points, tri, v3, mobile, ext, FSV } from './core.js';
import { E, common, fsq, prog, wave, scene, F0 } from './engine.js';
import { COMMON } from './glsl.js';
import { hueOf } from './world1.js';
const NEB = COMMON + `in vec2 vUv;out vec4 o;
float nf(vec3 p){return textureLod(uN3,p,0.).x;}
void main(){float a=(vUv.x-.5)*2.*PI,y=vUv.y*2.-1.,c=sqrt(max(0.,1.-y*y));vec3 d=vec3(sin(a)*c,y,-cos(a)*c);
 vec3 L=vec3(0.);float T=1.;float j=h12(gl_FragCoord.xy);
 for(int i=0;i<40;i++){float r=.7+(float(i)+j)*.055;vec3 p=d*r*.42;vec3 w=vec3(nf(p*.9+.1),nf(p*.9+.4),nf(p*.9+.7))-.5;p+=w*.55;
  float n=nf(p*1.3)*.55+nf(p*3.1+.2)*.28+textureLod(uN3,p*7.3,0.).z*.17;float rd=1.-abs(n-.5)*7.;float den=smoothstep(.50,.72,n);float fil=pow(sat(rd),3.)*.6;
  float k=nf(p*.6+.35);vec3 col=mix(vec3(.05,.22,.42),vec3(.62,.12,.34),smoothstep(.40,.58,k));col=mix(col,vec3(1.,.52,.18),smoothstep(.62,.9,n)*.9);
  float lane=smoothstep(.56,.68,textureLod(uN3,p*2.1+.63,0.).x*.7+textureLod(uN3,p*6.+.1,0.).z*.3);
  L+=T*col*(den*.9+fil*den*1.6+fil*.09)*.17;T*=exp(-(den*.10+lane*.55));}
 o=vec4(L*L*1.5+L*.32,T);}`;
const HOLE = COMMON + `in vec2 vUv;out vec4 o;uniform sampler2D uNeb;uniform vec4 uB[8],uBC[8],uPl;uniform float uFl,uSpin,uPort,uGate;uniform vec2 uJet;
vec3 back(vec3 d){vec2 u=vec2(atan(d.x,-d.z)/(2.*PI)+.5,d.y*.5+.5);vec4 n=textureLod(uNeb,u,0.);return n.rgb+stars(d)*(.35+.65*n.a);}
vec3 bb(float t){return mix(mix(vec3(1.,.13,.02),vec3(1.,.42,.10),smoothstep(.15,.62,t)),vec3(1.,.86,.74),smoothstep(.7,1.5,t))*(.10+1.25*t*t);}
vec4 disc(vec3 p,vec3 v,float r){float in_=smoothstep(2.6,3.25,r),ou=smoothstep(10.5,4.6,r);if(in_*ou<=0.)return vec4(0.);float h=.03+.017*r;float dz=exp(-p.y*p.y/(h*h));
 float a=atan(p.z,p.x),om=2.1*pow(r,-1.5);float T=uTime*uSpin;float n=0.;
 for(int k=0;k<2;k++){float ph=fract(T/14.+float(k)*.5);float t=(ph-.5)*14.;float b=a-om*t*1.9;vec3 q=vec3(cos(b)*r,p.y*2.2,sin(b)*r);float s=textureLod(uN3,vec3(q.xz*.075,r*.34+float(k)*.4),0.).x*.55+textureLod(uN3,vec3(q.xz*.16,r*1.7+q.y),0.).z*.45;n+=s*(1.-abs(ph*2.-1.));}
 float str=.5+.5*sin(r*11.+n*16.);float den=in_*ou*dz*pow(smoothstep(.36,.70,n),1.6)*(.9+1.3*str*str);
 vec3 vel=normalize(vec3(-p.z,0.,p.x))*sqrt(.5/max(r-1.,.6));float g=sqrt(1.-dot(vel,vel))/(1.+dot(vel,normalize(v)))*sqrt(max(0.,1.-1./r));
 float t=pow(3.2/r,.85)*g*1.25;vec3 c=bb(t)*pow(g,2.6)*(1.5+uFl*4.*exp(-abs(r-4.)*.5)+uAud.x*.8);return vec4(c,den);}
void main(){vec3 ro=uCam,rd=rayDir(vUv);vec3 p=ro,v=rd;vec3 hv=cross(p,v);float h2=dot(hv,hv);vec3 L=vec3(0.);float T=1.;bool cap=false;float tt=0.,Z=60.;
 float b0=-dot(ro,rd);if(length(ro)>16.){float s=max(0.,b0-sqrt(max(0.,b0*b0-dot(ro,ro)+225.)));if(b0*b0-dot(ro,ro)+225.<0.)s=max(0.,b0-4.);p+=v*s;tt=s;}
 float J=h12(gl_FragCoord.xy+fract(uTime)*77.);int N=int(70.+110.*uQ);vec3 plc=uPl.xyz;
 for(int i=0;i<N;i++){float r2=dot(p,p),r=sqrt(r2);if(r<1.02){cap=true;break;}if(r>15.&&dot(p,v)>0.)break;
  float dt=r*.085;dt=max(.05,min(dt,abs(r-1.5)*.3+.05));float ya=abs(p.y);if(r<12.5)dt=min(dt,max(ya*.55,.09+.018*r));float pd=length(p-plc)-uPl.w*2.4;if(pd<2.)dt=min(dt,max(pd,uPl.w*.22));dt*=uQ<.6?1.5:1.;if(i==0)dt*=J;
  vec3 ac=-1.5*h2*p/(r2*r2*r);vec3 q=p+v*dt+ac*dt*dt*.5;v+=ac*dt;vec3 m=(p+q)*.5;
  if(r<12.5&&r>2.5&&ya<1.){vec4 d=disc(m,v,length(m));float al=1.-exp(-d.a*dt*2.6);L+=T*d.rgb*al;T*=1.-al*.82;if(Z>59.&&al>.05)Z=tt;}
  // relativistic jets
  {float jr=length(m.xz),jy=abs(m.y);float w=.10+jy*.075;float jd=exp(-jr*jr/(w*w))*smoothstep(.9,2.4,jy)*exp(-jy*.16)*uJet.x;if(jd>.001){float nn=textureLod(uN3,vec3(m.x*.3,m.y*.12-sign(m.y)*uTime*.35,m.z*.3),0.).x;L+=T*vec3(.35,.55,1.)*jd*dt*(.4+2.2*smoothstep(.4,.7,nn));}}
  // the notes you threw: tiny suns, lensed like everything else
  vec3 e=q-p;float el=dot(e,e);for(int k=0;k<8;k++){if(uB[k].w<=0.)break;vec3 w=uB[k].xyz-p;float s=clamp(dot(w,e)/el,0.,1.);vec3 x=w-e*s;float dd=dot(x,x);float g=uB[k].w*uB[k].w;L+=T*uBC[k].rgb*(g*.010/(dd+g*.05))*exp(-dd*1.1)*min(dt,1.)*1.8;}
  // a ringed world, falling around the same centre
  if(pd<uPl.w){vec3 oc=p-plc;float b=dot(oc,v),c=dot(oc,oc)-uPl.w*uPl.w,h=b*b-c;vec3 rn=normalize(vec3(.35,1.,.2));vec3 ld=normalize(-plc);
   float tp=-dot(oc,rn)/dot(v,rn);bool ph=false;float ts=1e3;if(h>0.){ts=-b-sqrt(h);ph=ts>0.&&ts<=dt;}
   if(tp>0.&&tp<=dt&&!(ph&&ts<tp)){vec3 x=oc+v*tp;float rr=length(x)/uPl.w;float a=smoothstep(1.32,1.4,rr)*smoothstep(2.35,2.2,rr);a*=.35+.65*textureLod(uN2,vec2(rr*.9,.3),0.).x*1.4;a*=1.-.9*smoothstep(.03,.0,abs(rr-1.93));float bs=dot(x,ld);float sh=length(x-ld*bs)<uPl.w&&bs<0.?.05:1.;vec3 cc=vec3(1.,.78,.55)*a*sh*2.1;L+=T*cc*.9;T*=1.-a*.75;}
   if(ph){vec3 n=(oc+v*ts)/uPl.w;float la=dot(n,rn);float bn=textureLod(uN2,vec2(la*.9+textureLod(uN2,n.xz*.3+uTime*.002,0.).x*.09,.2),0.).x;vec3 al=mix(vec3(.75,.36,.18),vec3(.95,.80,.62),smoothstep(.3,.7,bn));float df=sat(dot(n,ld)*1.1+.06);float rs=dot(n,rn)/max(dot(ld,rn),.05);float at=pow(1.-sat(dot(n,-v)),3.);L+=T*(al*df*3.2*vec3(1.,.72,.45)+at*vec3(.3,.5,1.)*(df+.05)*1.6);T=0.;Z=tt;break;}}
  p=q;tt+=dt;if(T<.01)break;}
 if(!cap&&T>.01){vec3 d=normalize(v);L+=T*back(d);}
 L*=mix(1.,0.,uGate);o=vec4(min(L,vec3(50.)),Z);}`;
const PSIM = COMMON + `in vec2 vUv;layout(location=0) out vec4 oP;layout(location=1) out vec4 oV;uniform sampler2D uP,uV;uniform float uDt,uInit,uWell;uniform vec3 uFO,uFD;
void main(){vec4 p=texture(uP,vUv),v=texture(uV,vUv);vec3 h=h33(vec3(gl_FragCoord.xy,floor(uTime*60.)+uInit*7.));
 if(uInit>.5||length(p.xyz)<1.05||length(p.xyz)>30.||p.w<0.){float a=h.x*6.2832,r=6.+13.*sqrt(h.y);vec3 g=h33(vec3(gl_FragCoord.yx,3.+uInit));p=vec4(cos(a)*r,(g.x-.5)*r*.16+(g.y-.5)*.3,sin(a)*r,4.+g.z*14.);v=vec4(vec3(-p.z,(g.y-.5)*1.2,p.x)/r*sqrt(1.05/r)*(.9+.2*g.x)*vec3(1.,.12,1.),g.z);}
 float r=length(p.xyz);vec3 a=-p.xyz*1.05/(r*r*r)*(1.+1.2/(r*r));vec3 w=p.xyz-uFO;float s=max(0.,dot(w,uFD));vec3 x=uFO+uFD*s-p.xyz;float d2=dot(x,x)+.6;a+=x*uWell/(d2*sqrt(d2));
 v.xyz+=a*uDt;v.xyz*=1.-.012*uDt;p.xyz+=v.xyz*uDt;p.w-=uDt*.35;oP=p;oV=v;}`;
const PV = COMMON + `uniform sampler2D uP,uV;uniform float uPH;uniform int uW;out vec3 vC;void main(){ivec2 t=ivec2(gl_VertexID%uW,gl_VertexID/uW);vec4 p=texelFetch(uP,t,0),v=texelFetch(uV,t,0);
 // weak-field lens so the dust bends with the light
 vec3 q=p.xyz-uCam;vec3 ax=normalize(-uCam);float DL=length(uCam),z=dot(q,ax);vec3 pe=q-ax*z;float rh=length(pe);float th=rh/max(z,.01);float dl=max(0.,z-DL);float e2=2.*dl/(DL*max(z,.1));float t2=.5*(th+sqrt(th*th+4.*e2));q=ax*z+pe*(t2/max(th,1e-3));
 float r=length(p.xyz);bool hid=z>DL-.5&&t2*DL<2.62;gl_Position=uVP*vec4(uCam+q,1.);if(hid)gl_Position=vec4(2.,2.,2.,1.);float sp=length(v.xyz);float s=.0085*(.5+v.w*1.4);float px=s*uPH/(uTan.y*max(gl_Position.w,.1));gl_PointSize=clamp(px,1.,9.);
 vec3 c=mix(vec3(.16,.30,.75),vec3(1.,.55,.25),smoothstep(.22,.55,sp));vC=c*min(1.,px*px)*smoothstep(0.,1.5,p.w)*smoothstep(1.1,2.,r)*(.3+3.*pow(v.w,8.))*1.1;}`;
const PF = `in vec3 vC;out vec4 o;void main(){vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(vC*exp(-r*2.5),0.);}`;
let neb, A, B; const PN = mobile ? 176 : 288;
export const W2 = {
  fx: F0(),
  progs() { fsq('neb', NEB); fsq('hole', HOLE); fsq('psim', PSIM); prog('p2', PV, PF); },
  build() { neb = new RT(mobile ? 1024 : 2048, mobile ? 512 : 1024); gl.bindTexture(gl.TEXTURE_2D, neb.tex); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); this.band = 0; const o = { n: 2, fmt: ext.f32 ? gl.RGBA32F : gl.RGBA16F, filter: gl.NEAREST }; A = new RT(PN, PN, o); B = new RT(PN, PN, o); },
  prep(full) { if (this.band >= 32) return; const p = fsq('neb', NEB); neb.bind(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); p.use(common()); gl.enable(gl.SCISSOR_TEST); do { gl.scissor(0, this.band * neb.h / 32, neb.w, neb.h / 32); tri(); this.band++; } while (full && this.band < 32); gl.disable(gl.SCISSOR_TEST); },
  sim(dt, init) { B.bind(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); fsq('psim', PSIM).use(common(), { uP: A.t[0], uV: A.t[1], uDt: dt, uInit: init ? 1 : 0, uWell: this.well || 0, uFO: this.fo || [0, 0, 0], uFD: this.fd || [0, 0, -1] }); tri();[A, B] = [B, A]; },
  enter(G, o) { if (!neb) this.build(); this.prep(true); this.sim(.01, true); this.t = 0; this.stars = []; this.eat = 0; this.flare = 0; this.rip = []; this.th = 0; this.dive = 0; this.az = .4; this.jet = 0; this.well = 0; this.pa = 2.1; E.uNight = 1; E.dom = [0, 0, 34]; if (G.au) G.au.hear && 0; for (const [d] of (G.au ? G.au.motif : [[4], [7], [5], [2]]).slice(0, 4)) this.add(d, 7.5 + Math.random() * 4, Math.random() * 6.28); },
  add(d, r, a, y = 0) { const v = Math.sqrt(1.05 / r) * .98; this.stars.push({ p: [Math.cos(a) * r, y, Math.sin(a) * r], v: [-Math.sin(a) * v, (Math.random() - .5) * .08, Math.cos(a) * v], d, c: hueOf(d), s: 1, g: 0 }); if (this.stars.length > 8) this.stars.shift(); },
  down(p, G) { p.deg = G.degAt(p.x, p.y); G.play(p.deg, p.x, .5); G.hear(p.deg); },
  up(p, G) { if (G.time - p.t0 > 1.2 || this.dive) return; const d = ray(p.x, p.y), q = v3.add(cam.pos, v3.mul(d, 5)); const sw = v3.add(v3.mul(cam.R, clamp(p.vx * 14, -.5, .5)), v3.mul(cam.U, clamp(p.vy * 14, -.4, .4))); const inn = v3.norm(v3.mul(q, -1)); const tan = v3.norm(v3.cross([0, 1, 0], inn)); this.stars.push({ p: q, v: v3.add(v3.add(v3.mul(d, .55), sw), v3.mul(tan, -.20)), d: p.deg, c: hueOf(p.deg), s: 1, g: 1 }); if (this.stars.length > 8) this.stars.shift(); this.th++; G.au && G.au.whoosh(G.t(), .9, 900, 200, .05); },
  music(e) { if (e.k === 'star') { const s = this.stars.filter(s => s.d === e.d)[0] || this.stars[Math.floor(Math.random() * this.stars.length)]; if (s) s.g = 1; } },
  update(dt, G) {
    this.t += dt; const T = this.t, m = G.m, fx = this.fx = F0(); this.az += dt * .035;
    for (let k = 0; k < 4; k++) for (const s of this.stars) { const r = v3.len(s.p), h = dt / 4 * 1.6; const f = -1.05 / (r * r * r) * (1 + 1.4 / (r * r)); for (let i = 0; i < 3; i++) { s.v[i] += s.p[i] * f * h; s.v[i] *= 1 - .022 * h; s.p[i] += s.v[i] * h; } }
    this.stars = this.stars.filter(s => { s.g *= Math.exp(-dt * 1.6); const r = v3.len(s.p); if (r < 1.35) { this.eat++; this.flare = 1; this.jet = 1; this.rip.push(0); if (G.au) { G.au.boom(G.t(), .55, 70); G.noteSeq([s.d, s.d - 2, s.d - 4].map(x => Math.max(0, x)), .1); } G.haptic(35); return false; } return r < 40; });
    const held = [...G.ptr.values()].find(p => p.down); this.well += ((held && G.time - held.t0 > .15 ? 2.2 : 0) - this.well) * Math.min(1, dt * 5); if (held) { this.fo = cam.pos.slice(); this.fd = ray(held.x, held.y); }
    this.sim(dt * 1.5); this.flare *= Math.exp(-dt * .9); this.jet *= Math.exp(-dt * .25); this.rip = this.rip.map(r => r + dt).filter(r => r < 2.6);
    const prog = clamp(this.eat / 4 + this.th / 9 + Math.max(0, T - 14) / 46); G.level(prog); if (prog >= 1 && !this.dive && T > 8) { this.dive = .001; G.au && G.au.whoosh(G.t(), 5.5, 90, 1800, .25); }
    if (this.dive) this.dive += dt; const D = this.dive, dv = ease(D / 5.6);
    let R = mix(30, 18, ease(T / 9)) - .9 * prog, el = mix(.62, .15, ease(T / 8)) + m.y * .10; if (D) { R = mix(R, 1.12, Math.pow(dv, .8)); el = mix(el, .30, dv); }
    const az = this.az + m.x * .28 + dv * 1.3, ce = Math.cos(el); const pos = [Math.sin(az) * ce * R, Math.sin(el) * R, Math.cos(az) * ce * R]; cam.fov = mix(50, 74, dv);
    lookAt(pos, [0, 0, 0], .20 + .05 * Math.sin(T * .1) + dv * 1.1); this.pa += dt * .028; this.pl = [Math.cos(this.pa) * 9.6, .9 * Math.sin(this.pa * 1.3), Math.sin(this.pa) * 9.6, .62];
    fx.grade = [.95, 1.16, 1.25, .8]; fx.fx = [.006 + .02 * this.flare + .012 * dv, dv * dv * 1.1, .03, .5]; const r = this.rip[0]; if (r != null) fx.warp = [.5, .5, r * .55, .05 * Math.exp(-r * 1.2)]; fx.rayP = [.5, .5]; fx.rayK = .035 + .16 * this.flare; fx.rayC = [1, .6, .35]; fx.fade = [ss(0, 1.2, T + (G.w0 ? 0 : 1)) * (1 - ss(4.9, 5.8, D)), 0]; if (D > 6.1) G.go(3, 'hole');
  },
  render(G) {
    scene.bind(); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); const bs = new Float32Array(32), bc = new Float32Array(32); this.stars.forEach((s, i) => { bs.set([...s.p, .55 + s.g * .9], i * 4); bc.set([s.c[0] * 9, s.c[1] * 9, s.c[2] * 9, 1], i * 4); });
    fsq('hole', HOLE).use(common(), { uNeb: neb.tex, uB: bs, uBC: bc, uPl: this.pl, uFl: this.flare, uSpin: 1, uJet: [.12 + this.jet, 0], uGate: 0 }); tri();
    gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ZERO, gl.ONE); prog('p2', PV, PF).use(common(), { uP: A.t[0], uV: A.t[1], uPH: E.h, uW: PN }); if (this.dive < 3.4) points(Math.floor(PN * PN * (1 - ss(1, 3.4, this.dive)))); gl.disable(gl.BLEND);
  }
};
