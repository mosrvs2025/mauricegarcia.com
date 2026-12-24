import { Geo, VIN, mobile } from '../../single-sun/src/core.js';
import { COMMON } from '../../single-sun/src/glsl.js';
const CF = COMMON + 'uniform float uKick,uMir,uOk;';
export const OV = CF + VIN + `uniform vec4 uOc;uniform float uOw;out vec3 vP,vN;out vec4 vA;
vec3 arm(float k,float s){float a=k*.7854+.39;vec3 o=vec3(cos(a),0.,sin(a));float L=46.;float w=uTime*.55+k*1.3;float curl=s*s*(1.8+.9*sin(w*.6));vec3 t=vec3(-o.z,0.,o.x);
 return o*(3.4+L*s*(.52+.20*sin(w*.5))*cos(curl*.55))+vec3(0.,-2.6-L*s*(.62+.12*sin(w*.7+1.))*(1.-.5*s*max(0.,sin(w*.35))),0.)+(t*sin(w+s*6.5)*3.9+o*cos(w*.8+s*5.)*2.7)*s;}
void main(){vec3 p,n;if(aA.x<.5){float k=aA.w,s=aA.y;vec3 c=arm(k,s),d=normalize(arm(k,s+.012)-c);vec3 u=normalize(cross(d,vec3(.3,.1,1.)));vec3 v=cross(d,u);float g=aA.z*6.2832;n=u*cos(g)+v*sin(g);float r=1.75*pow(1.-s,1.25)+.07;p=c+n*r;}else{p=aP;n=aN;float br=1.+.07*sin(uTime*1.1);p*=vec3(br,2.-br,br);p.x+=sin(uTime*.5+p.y*.2)*.4*max(0.,p.y*.15);p.z+=max(0.,p.y-2.)*.35;}
 vP=p*uOc.w+uOc.xyz;vN=n;vA=aA;gl_Position=uVP*vec4(vP*vec3(1.,uMir,1.),1.);}`;
export const OF = CF + `in vec3 vP,vN;in vec4 vA;uniform float uOw;uniform vec3 uOC;out vec4 o;void main(){vec3 v=normalize(vP-uCam*vec3(1.,uMir,1.));vec3 n=normalize(vN);float f=pow(sat(1.-abs(dot(n,v))),2.2);float D=length(vP-uCam);float sc=.55+.45*sin(vP.y*5.-uTime*6.);
 vec2 q=vA.x<.5?vec2(vA.z*4.,vA.y*26.):vec2(vA.z*12.,vA.y*7.);vec2 i=floor(q),g=fract(q);float d=9.,id=0.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++){vec3 h=h32(i+vec2(x,y)+vA.w*17.);vec2 r=vec2(x,y)+h.xy-g;float l=dot(r,r);if(l<d){d=l;id=h.z;}}
 float rip=.5+.5*sin(vA.y*22.-uTime*4.+id*2.5);float cell=smoothstep(.22+.25*rip*uAud.y*1.6,.02,d);vec3 a=mix(vec3(.05,.65,1.),vec3(1.,.12,.55),smoothstep(.3,.8,sin(vA.y*5.-uTime*.7+id)*.5+.5));a=mix(a,uOC,uOw);
 float su=0.;if(vA.x<.5){float z=abs(fract(vA.z+.25)-.5);su=smoothstep(.10,.03,length(vec2((z-.07)*1.6,(fract(vA.y*44.)-.5)*.16)));}
 vec3 c=a*(f*1.5+cell*(.20+uOw*1.3)+su*.8+.035)*sc;if(vA.x>1.5)c=vec3(1.,.85,.4)*(1.2+f*2.);c*=(1.+uKick*.8)*uOk;o=vec4(c,0.);}`;
export function octoGeo() { const o = new Geo(), ns = mobile ? 46 : 76, nr = 14; for (let k = 0; k < 8; k++) { const b = o.n; for (let i = 0; i <= ns; i++) for (let j = 0; j <= nr; j++) o.vert([0, 0, 0], [0, 1, 0], [0, i / ns, j / nr, k]); for (let i = 0; i < ns; i++) for (let j = 0; j < nr; j++) { const a = b + i * (nr + 1) + j; o.quad(a, a + 1, a + nr + 2, a + nr + 1); } }
    o.lathe([[3.6, -3.4], [4.6, -1.6], [4.3, .2], [3.9, 1.6], [5.2, 4], [6.9, 7.5], [7.4, 11], [6.4, 14.6], [4, 17.2], [1.6, 18.4], [0, 18.7]], 36, [1, 0, 0, 9]); for (const s of [-1, 1]) o.lathe([[0, -1], [.75, -.7], [1, 0], [.75, .7], [0, 1]], 14, [2, 0, 0, 9], 1, .8, [s * 4.1, .4, 1.6]);  return o.build(); }
