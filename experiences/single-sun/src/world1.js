import { gl, cam, lookAt, ease, ss, mix, clamp, ray, project, RT, tex, points, tri, v3 } from './core.js';
import { E, common, fsq, prog, wave, scene, drawSky, F0, sunDir } from './engine.js';
import { DROP, FLOOR, DROPS_V, DROPS_F } from './w_floor.glsl.js';
export const hueOf = d => { const h = .02 + d * .062; const f = k => clamp(.55 + .5 * Math.cos(6.2832 * (h + k))); return [f(0), f(.33), f(.67)]; };
// ballistic droplets: CPU physics, GPU lenses
export const drops = {
  a: new Float32Array(32 * 32 * 4), v: new Float32Array(32 * 32 * 3), head: 0, t: null, on: false,
  init() { this.t = tex(32, 32, gl.RGBA32F, gl.NEAREST); },
  spawn(x, y, z, vx, vy, vz, r) { const i = this.head = (this.head + 1) % 1024; this.a.set([x, y, z, r], i * 4); this.v.set([vx, vy, vz], i * 3); this.on = true; },
  update(dt, g, ground = true) { let on = false; for (let i = 0; i < 1024; i++) { if (this.a[i * 4 + 3] <= 0) continue; on = true; this.v[i * 3 + 1] -= g * dt; for (let k = 0; k < 3; k++) this.a[i * 4 + k] += this.v[i * 3 + k] * dt; if (ground && this.a[i * 4 + 1] < 0 && this.v[i * 3 + 1] < 0) { const r = this.a[i * 4 + 3]; if (r > .012) wave.drop(this.a[i * 4], this.a[i * 4 + 2], .12, -r * 2.2, [1, .8, .6], .02); this.a[i * 4 + 3] = 0; } } this.on = on; },
  draw(u) { if (!this.on) return; gl.bindTexture(gl.TEXTURE_2D, this.t); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 32, 32, gl.RGBA, gl.FLOAT, this.a); prog('drops', DROPS_V, DROPS_F).use(common(), { uP: this.t, uPH: E.h, ...u }); points(1024); }
};
export const W1 = {
  name: 'floor', dom: [0, -4, 34], fx: F0(), hints: [],
  progs() { fsq('floor', FLOOR); prog('drops', DROPS_V, DROPS_F); },
  start() { fsq('drop', DROP); },
  enter(G, o = {}) {
    E.dom = this.dom.slice(); wave.clear(); wave.damp = .9972; wave.c = .22; wave.fade = .9935; wave.spread = .2; this.phase = o.skip ? 'play' : 'drop'; this.t = 0; this.hold = 0; this.pt = 0; this.spl = [[0, 0, -1, 1], [0, 0, -1, 1], [0, 0, -1, 1], [0, 0, -1, 1]]; this.si = 0; this.notes = 0; this.sun = 0; this.lean = [0, 0]; this.lv = [0, 0]; this.str = 0; this.sv = 0; this.liq = 0; this.starF = 0; this.fall = 0; this.neck = .16; this.fig = 0; this.aur = 0; this.reveal = 1000; this.skyR = 1; drops.a.fill(0);
    E.sunAz = 0; if (this.phase === 'drop') { this.setDawn(); } else { this.setNight(); G.titleAt = 1; }
  },
  setDawn() { E.sunEl = .055; E.uSunSize = .13; E.uNight = 0; E.sun = sunDir(); E.sky = { uCloud: .60, uSkyGain: 1.25, uTint: [1, .8, .68] }; drawSky(true); },
  setNight() { E.sunEl = -.085; E.uSunSize = .058; E.uNight = 1; E.sun = sunDir(); E.sky = { uCloud: .57, uSkyGain: 3.2, uTint: [1, .62, .40] }; drawSky(true); },
  splash(x, z, s, big) { this.si = (this.si + 1) % 4; this.spl[this.si] = [x, z, 0, s]; const n = big ? 60 : 14; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, k = Math.random(), v = Math.sqrt(s) * (1.1 + 1.2 * k); drops.spawn(x + Math.cos(a) * .5 * s, .3 * s, z + Math.sin(a) * .5 * s, Math.cos(a) * v * .7, v * (1.6 + 1.3 * Math.random()), Math.sin(a) * v * .7, s * (.016 + .05 * k * k)); } },
  hitFloor(nx, ny) { const d = ray(nx, ny); if (d[1] > -.012) return null; const t = -cam.pos[1] / d[1]; const p = v3.add(cam.pos, v3.mul(d, t)); return t < 60 ? p : null; },
  down(p, G) {
    if (this.phase === 'drop') { if (!this.hold) { this.hold = Math.max(this.t, .4); this.sv += 2.2; G.wake(); } return; }
    if (this.phase === 'fall') return;
    if (this.phase === 'splash' && this.t < 3.2) return;
    const f = project([this.figX(), .9, this.figZ()]); if (Math.abs(f[0] - p.x) < .16 && Math.abs(f[1] - p.y) < .16 && f[2] > 0) { this.fig++; this.aur = 1; G.noteSeq([4, 7, 9, 12]); G.haptic(30); }
    const h = this.hitFloor(p.x, p.y); const d = G.degAt(p.x, h ? -.2 : .8);
    if (h) { const s = clamp(.12 + Math.abs(h[2] - cam.pos[2]) * .035, .16, .42); this.splash(h[0], h[2], s); const c = hueOf(d); wave.drop(h[0], h[2], .34, -.34, c, 1.6); p.world = h; }
    else { for (let i = 0; i < 3; i++) wave.drop((Math.random() - .5) * 8, -6 - Math.random() * 6, .5, -.12, hueOf(d), .8); }
    p.deg = d; this.notes++; G.play(d, p.x, .6); if (this.phase === 'play' || this.phase === 'splash') G.hear(d);
  },
  figX: () => -1.7, figZ: () => -7.5,
  update(dt, G) {
    this.t += dt; const m = G.m; const fx = this.fx = F0(); fx.grade = [mix(1.7, .95, this.sun || 0), mix(1.1, 1.22, this.sun || 0), 1.28, .8];
    if (this.phase === 'drop' || this.phase === 'fall') {
      cam.fov = 36; const k = 60, c = 3.2; for (let i = 0; i < 2; i++) { const tg = (i ? m.y * .5 : m.x) * .35; this.lv[i] += ((tg - this.lean[i]) * k * .5 - this.lv[i] * c) * dt; this.lean[i] += this.lv[i] * dt; }
      let st = this.hold ? Math.min(.55, Math.max(0, this.t - this.hold) * 1.4) : .06 + .015 * Math.sin(this.t * 1.7); if (this.phase === 'fall') st = .12 * Math.cos(this.fall * 16) * Math.exp(-this.fall * 2); this.sv += ((st - this.str) * 90 - this.sv * 5) * dt; this.str += this.sv * dt;
      if (this.phase === 'drop') { this.neck = this.hold ? Math.max(.03, .16 - (this.t - this.hold) * .34) : .16; if (this.hold && this.t - this.hold > .5) { this.phase = 'fall'; this.neck = 0; G.fall(); } }
      let y = 0, cy = 0; if (this.phase === 'fall') { this.fall += dt; y = -6.5 * this.fall * this.fall; cy = -6.5 * Math.max(0, this.fall - .16) ** 2; fx.fade = [1 - ss(.92, 1.08, this.fall), 0]; if (this.fall > 1.1) { this.phase = 'splash'; this.t = 0; wave.clear(); this.reveal = 0; this.skyR = 0; this.splash(0, 0, 1, true); wave.drop(0, 0, 1.1, -.5, [1, .5, .2], .8); G.impact(); G.titleAt = 5.2; } }
      const px = m.x * .5, py = m.y * .25; lookAt([px, cy + .1 + py, 8.2 - .6 * ease(this.t / 4)], [px * .2, cy + .12, 0]); this.dropY = y; fx.fx[0] = .004; fx.grade = [.92, 1.12, 1.3, 1.0]; fx.fade[0] *= ss(0, 1.4, this.t); return;
    }
    const sp = this.phase === 'splash', T = this.t, slow = sp ? mix(.34, 1, ss(3.2, 5.6, T)) : 1;
    for (const s of this.spl) if (s[2] >= 0) { s[2] += dt * (s[3] > .8 ? slow * 1.0 : 1 / Math.sqrt(s[3]) * .85); if (s[2] > 2.4) s[2] = -1; }
    drops.update(dt * (sp ? slow : 1), 5.2); wave.step(dt * (sp ? mix(.4, 1, ss(2, 5, T)) : 1));
    // hold: standing waves — a cymatic plate you can play with ten fingers
    for (const p of G.ptr.values()) if (p.down && p.world && G.time - p.t0 > .28) { const h = this.hitFloor(p.x, p.y); if (h) { const f = 1.1 + (p.deg || 0) * .22; p.world = h; wave.drop(h[0], h[2], .3, Math.sin(G.time * f * 6.283) * .05, hueOf(p.deg || 0), .10); if (!p.tone) { p.tone = true; G.tone(p, p.deg); } } }
    if (!sp || T > 7) { this.sun = Math.max(this.sun, 0); const tgt = clamp(this.notes / 13 + Math.max(0, (sp ? 0 : this.pt) - 6) / 75); this.sun += (tgt - this.sun) * dt * .55; if (!sp) this.pt += dt; }
    const EL = mix(-.085, .052, ease(this.sun)); const dk = sp ? ss(2.2, 7.5, T) : 1; E.sunEl = mix(.055, EL, dk); E.uSunSize = mix(.13, .058, ss(1.5, 4, sp ? T : 9)); E.sky.uSkyGain = mix(1.2, mix(3.2, .72, ease(this.sun)), dk); this.liq = sp ? .30 * ss(6.5, 2.5, T) : 0; E.sun = sunDir(); E.uNight = (1 - ss(.3, .85, this.sun)) * dk; E.sky.uCloud = mix(.57, .635, this.sun); G.level(this.sun);
    const a = [Math.sin(T * .18) * 1.4 - .4, mix(.62, .95, ss(0, 4, T)), 4.6 - .5 * ss(0, 3, T)], b = [m.x * .55, 1.7 + m.y * .35, 7.2 - .035 * Math.min(60, this.pt)];
    const k = sp ? ease((T - 3.0) / 5.0) : 1; let pos = v3.mix(a, b, k), tg = v3.mix([0, .62, 0], [m.x * .9, 1.55 + m.y * .5, -9], k); cam.fov = mix(44, 43, k);
    this.reveal = sp ? .2 + T * .8 + 1.2 * T * T + 200 * Math.pow(Math.max(0, T - 2.6) / 2.5, 3) : 1000; this.skyR = sp ? ss(2.2, 6.5, T) : 1; if (sp && T > 8.2) { this.phase = 'play'; this.pt = 0; }
    fx.foc = sp ? [mix(4.6, 14, ss(3, 6, T)), mix(.34, .09, ss(3, 6.5, T))] : [16, .09];
    if (this.phase === 'play' && (this.notes >= 14 && this.sun > .9 || this.pt > 78)) { this.phase = 'sink'; this.kt = 0; G.sink(); for (let i = 0; i < 9; i++) wave.drop((Math.random() - .5) * 14, -2 - Math.random() * 12, .8, -.5, hueOf(i), 2); }
    if (this.phase === 'sink') { this.kt += dt; const q = this.kt; const e = ease(q / 3.4); pos = [mix(pos[0], 0, e), mix(1.7, 5.5, ease(q / 1.9)) - 5.7 * Math.pow(clamp((q - 1.7) / 2.1), 2.6), mix(pos[2], -1, e)]; const pitch = mix(-.03, -1.5707, ease((q - .2) / 2.6)); tg = v3.add(pos, [0, Math.sin(pitch), -Math.cos(pitch) - .0001]); E.uNight = Math.max(E.uNight, ss(.8, 2.8, q)); this.starF = ss(.6, 3, q); fx.fx[1] = ss(2.4, 3.6, q) * .5; if (q > 3.72) G.go(2, 'plunge'); } else this.starF = 0;
    lookAt(pos, tg, sp ? .05 * Math.sin(T * .3) * (1 - k) : 0); this.aur *= Math.exp(-dt * .25);
    const s = project(v3.add(cam.pos, v3.mul(E.sun, 1000))); if (s[2] > 0 && E.sunEl > -.03) { fx.rayP = [s[0] * .5 + .5, s[1] * .5 + .5]; fx.rayK = .13 * ss(-.03, .02, E.sunEl); fx.rayC = [1, .62, .36]; }
    fx.lift = [.004, .006, .018];
  },
  render(G) {
    gl.disable(gl.BLEND); scene.bind(); gl.depthMask(true);
    if (this.phase === 'drop' || this.phase === 'fall') { gl.disable(gl.DEPTH_TEST); fsq('drop', DROP).use(common(), { uD: [this.dropY, this.str, .35 + Math.abs(this.sv) * .5, this.neck], uLean: [this.lean[0], this.lean[1], 0], uGlow: 1, uFall: this.fall, uIn: [1, 1, 1] }); tri(); return; }
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.ALWAYS);
    fsq('floor', FLOOR).use(common(), { uSpl: this.spl.flat(), uFig: [this.figX(), this.figZ(), 0, this.phase === 'splash' && this.t < 2 ? 0 : 1], uReveal: this.reveal, uSkyRev: this.skyR, uAmp: .55, uLiq: this.liq || 0, uStarF: this.starF }); tri(); gl.depthFunc(gl.LEQUAL);
    drops.draw({ uSkyRev: Math.max(this.liq || 0, this.skyR) });
  }
};
