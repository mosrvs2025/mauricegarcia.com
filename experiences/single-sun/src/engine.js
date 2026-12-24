import { gl, ext, mobile, Prog, FSV, RT, MSRT, tri, cam, setLens, buildVP, clamp, mix, v3 } from './core.js';
import { COMMON, BAKE3, BAKE2, SKYPASS, WAVE } from './glsl.js';
import * as P from './post.glsl.js';
export const E = { time: 0, w: 2, h: 2, cw: 2, ch: 2, scale: 1, q: mobile ? .45 : 1, sun: [0, .1, -1], sunEl: 0, sunAz: 0, dom: [0, 0, 32], aud: [0, 0, 0, 0], sky: { uCloud: .62, uSkyGain: 1, uTint: [1, .9, .8] }, uSunSize: .05, uNight: 0 };
const lazy = {}; export const prog = (n, vs, fs) => lazy[n] || (lazy[n] = new Prog(vs, fs, n));
export const fsq = (n, fs) => prog(n, FSV, fs);
let N3, N2;
export function bake() {
  N3 = gl.createTexture(); const n = 64; gl.bindTexture(gl.TEXTURE_3D, N3); gl.texStorage3D(gl.TEXTURE_3D, 5, gl.RGBA8, n, n, n);
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const w of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R]) gl.texParameteri(gl.TEXTURE_3D, w, gl.REPEAT);
  const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.viewport(0, 0, n, n); const p = fsq('b3', BAKE3).use();
  for (let i = 0; i < n; i++) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, N3, 0, i); p.set('uZ', (i + .5) / n); tri(); }
  gl.generateMipmap(gl.TEXTURE_3D);
  N2 = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, N2); gl.texStorage2D(gl.TEXTURE_2D, 10, gl.RGBA8, 512, 512); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, N2, 0); gl.viewport(0, 0, 512, 512); fsq('b2', BAKE2).use(); tri(); gl.bindTexture(gl.TEXTURE_2D, N2); gl.generateMipmap(gl.TEXTURE_2D);
}
// ---- sky dome ----
let envRT, band = 0; export const EH = () => mobile ? [1280, 512] : [2048, 768];
export function initSky() { envRT = new RT(...EH()); }
export function sunDir() { const a = E.sunAz, e = E.sunEl; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; }
export function drawSky(full) {
  const B = mobile ? 10 : 8; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); envRT.bind(); const p = fsq('sky', SKYPASS).use({ ...common(), ...E.sky, uEnv: null });
  if (full) { tri(); return; } const h = Math.ceil(envRT.h / B); gl.enable(gl.SCISSOR_TEST); gl.scissor(0, band * h, envRT.w, h); tri(); gl.disable(gl.SCISSOR_TEST); band = (band + 1) % B;
}
// ---- the floor simulation ----
export const wave = {
  n: 0, a: null, b: null, q: [], acc: 0, damp: .9965, c: .22, fade: .993, spread: .25, shift: [0, 0],
  init() { this.n = mobile ? 320 : 512; this.a = new RT(this.n, this.n, { n: 2 }); this.b = new RT(this.n, this.n, { n: 2 }); },
  clear() { for (const r of [this.a, this.b]) { r.bind(); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } this.q = []; },
  drop(x, z, r, v, col = [1, .7, .4], amt = 0) { if (this.q.length < 40) this.q.push([(x - E.dom[0]) / E.dom[2] + .5, (z - E.dom[1]) / E.dom[2] + .5, Math.max(r / E.dom[2], 1.6 / this.n), v, ...col, amt]); },
  recenter(x, z) { const px = E.dom[2] / this.n, nx = Math.round(x / px) * px, nz = Math.round(z / px) * px; this.shift[0] += (nx - E.dom[0]) / E.dom[2]; this.shift[1] += (nz - E.dom[1]) / E.dom[2]; E.dom[0] = nx; E.dom[1] = nz; },
  step(dt) {
    this.acc = Math.min(this.acc + dt * 120, E.fast ? 1 : 6); const p = fsq('wave', WAVE); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    while (this.acc >= 1 || this.q.length > 12) { this.acc = Math.max(0, this.acc - 1); const d = this.q.splice(0, 12); this.b.bind(); const D = new Float32Array(48), C = new Float32Array(48); d.forEach((e, i) => { D.set(e.slice(0, 4), i * 4); C.set(e.slice(4), i * 4); }); p.use({ uA: this.a.t[0], uB: this.a.t[1], uPx: [1 / this.n, 1 / this.n], uDrop: D, uCol: C, uND: d.length, uDamp: this.damp, uC: this.c, uFade: this.fade, uSpread: this.spread, uShift: this.shift }); this.shift = [0, 0]; tri();[this.a, this.b] = [this.b, this.a]; }
  }
};
export function common() { return { uTime: E.time, uQ: E.q, uPix: 2 * cam.ty / E.h, uCam: cam.pos, uR: cam.R, uU: cam.U, uF: cam.F, uTan: [cam.tx, cam.ty, cam.shift], uSun: E.sun, uDom: E.dom, uAud: E.aud, uVP: cam.vp, uN3: N3, uN2: N2, uEnv: envRT.tex, uWave: wave.a.t[0], uDye: wave.a.t[1], uSunSize: E.uSunSize, uNight: E.uNight }; }
// ---- targets ----
let frzWH = '', ms, bl = [], blu = [], rays = [], dof, frz; export let scene, refl;
export function resize(cw, ch, scale) {
  E.cw = cw; E.ch = ch; E.scale = scale; const w = E.w = Math.max(16, Math.round(cw * scale)), h = E.h = Math.max(16, Math.round(ch * scale));
  [scene, dof, refl, ms, ...bl, ...blu, ...rays].forEach(r => r && r.free()); bl = []; blu = []; rays = [];
  scene = new RT(w, h, { depth: true }); dof = new RT(w >> 1, h >> 1); if (frzWH !== cw + 'x' + ch) { frz && frz.free(); frz = new RT(cw >> 1, ch >> 1); frzWH = cw + 'x' + ch; E.frzA = 0; } refl = new RT(w >> 1, h >> 1, { depth: true });
  const s = gl.getParameter(gl.MAX_SAMPLES) || 0; ms = s >= 2 && !E.noMS ? new MSRT(w, h, Math.min(s, mobile ? 2 : 4)) : null; if (ms && !ms.ok) { ms.free(); ms = null; }
  let a = w >> 1, b = h >> 1; for (let i = 0; i < 6 && Math.min(a, b) > 3; i++) { bl.push(new RT(a, b)); if (i) blu.push(new RT(bl[i - 1].w, bl[i - 1].h)); a >>= 1; b >>= 1; }
  rays = [0, 1].map(() => new RT(w >> 2, h >> 2)); 
}
export const beginMS = () => { (ms || scene).bind(); }, endMS = () => { if (ms) ms.resolve(scene); };
export const F0 = () => ({ grade: [1, 1.04, 1.06, 1], fx: [.006, 0, .035, .55], warp: [.5, .5, 0, 0], lift: [0, 0, 0], gain: [1, 1, 1], fade: [1, 0], rayC: [1, .8, .6], rayK: 0, rayP: null, rayTh: 0, foc: null });
export function freeze(A = 1) { gl.disable(gl.BLEND); frz.bind(); fsq('copy', P.COPY).use({ uT: scene.tex }); tri(); E.frzA = A; E.frzZ = 1; }
export function post(fx) {
  gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.disable(gl.CULL_FACE);
  const dn = fsq('down', P.DOWN), up = fsq('up', P.UP); let src = scene;
  if (fx.foc) { dof.bind(); fsq('dof', P.DOF).use({ uT: scene.tex, uPx: [1 / E.w, 1 / E.h], uFoc: [fx.foc[0], fx.foc[1], Math.min(E.w, E.h) * .014] }); tri(); }
  bl.forEach((r, i) => { r.bind(); dn.use({ uT: src.tex, uPx: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 }); tri(); src = r; });
  let u = bl[bl.length - 1]; for (let i = bl.length - 2; i >= 0; i--) { const d = blu[i]; d.bind(); up.use({ uT: u.tex, uB: bl[i].tex, uPx: [.5 / u.w, .5 / u.h], uK: 1.05 }); tri(); u = d; }
  let rk = 0; if (fx.rayP && fx.rayK > .001) { rk = fx.rayK; const r = fsq('rays', P.RAYS); rays[0].bind(); r.use({ uT: bl[Math.min(1, bl.length - 1)].tex, uL: fx.rayP, uLen: .9, uTh: 1, uJ: (E.time * 60) % 17 }); tri(); rays[1].bind(); r.use({ uT: rays[0].tex, uL: fx.rayP, uLen: .16, uTh: .6, uJ: 3 }); tri(); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, gl.canvas.width, gl.canvas.height);
  fsq('final', P.FINAL).use({ ...common(), uRes: [E.w, E.h], uT: scene.tex, uBl: u.tex, uRy: rays[1].tex, uDf: dof.tex, uFrz: frz.tex, uPx: [1 / E.w, 1 / E.h], uGrade: fx.grade, uFx: fx.fx, uWarp: fx.warp, uLift: fx.lift, uGain: fx.gain, uFade: [fx.fade[0], fx.fade[1], 0], uRayC: fx.rayC, uRayK: rk, uDofOn: fx.foc ? 1 : 0, uFrzA: E.frzA || 0, uFrzZ: E.frzZ || 1 }); tri();
}
