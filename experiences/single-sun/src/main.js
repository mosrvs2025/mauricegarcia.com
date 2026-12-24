import { canvas, gl, ok, mobile, cam, setLens, buildVP, clamp, mix, ss } from './core.js';
import { E, bake, initSky, drawSky, wave, common, resize, post, freeze, fsq } from './engine.js';
import { FINAL, DOWN, UP, RAYS, DOF, COPY } from './post.glsl.js';
import { SKYPASS, WAVE } from './glsl.js';
import { Sound, degMidi, DEFAULT } from './audio.js';
import { W1, drops } from './world1.js';
import { W2 } from './world2.js';
import { W3 } from './world3.js';
import { W4 } from './world4.js';
import { W5, W6 } from './world5.js';
const $ = s => document.querySelector(s), worlds = [null, W1, W2, W3, W4, W5, W6];
window.__reg = (i, w) => { worlds[i] = w; };
const G = {
  time: 0, kw: {}, w: null, wi: 0, m: { x: 0, y: 0, tx: 0, ty: 0, v: 0 }, ptr: new Map(), au: null, titleAt: 1e9, idle: 0, first: false,
  wake() { if (!this.au) { try { this.au = new Sound(new (window.AudioContext || window.webkitAudioContext)()); if (this.saved) this.au.motif = this.saved; } catch (e) { } } if (this.au && this.au.c.state !== 'running') this.au.c.resume(); this.first = true; $('#hint').className = ''; },
  t() { return this.au ? this.au.c.currentTime + .005 : 0; },
  degAt(nx, ny) { return clamp(Math.floor((nx * .5 + .5) * 8), 0, 7) + (ny > .5 ? 5 : ny > -.1 ? 3 : 1); },
  play(d, pan = 0, v = .55) { if (!this.au) return; const t = this.t(), m = degMidi(d); this.au.piano(m, t, v, pan * .6); this.au.drop(m + 12, t, v, pan * .6); this.haptic(8); },
  hear(d) { if (this.au) { this.au.hear(d); try { localStorage.setItem('sun-motif', JSON.stringify(this.au.motif)); } catch (e) { } } },
  noteSeq(a, gap = .14) { if (this.au) a.forEach((d, i) => this.au.bell(degMidi(d) + 12, this.t() + i * gap, .4, 0)); },
  tone(p, d) { if (!this.au) return; const a = this.au, t = this.t(), g = a.gain(0, null); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .5); g.connect(a.rev); g.connect(a.dry); const f = 440 * Math.pow(2, (degMidi(d) - 69) / 12); const os = [f / 2, f, f * 1.5].map((x, i) => { const o = a.c.createOscillator(); o.type = i ? 'sine' : 'triangle'; o.frequency.value = x; o.connect(a.gain(i === 2 ? .3 : 1, g)); o.start(t); return o; }); p.stop = () => { const n = this.t(); g.gain.cancelScheduledValues(n); g.gain.setTargetAtTime(0, n, .25); os.forEach(o => o.stop(n + 1.5)); }; },
  haptic(ms) { try { navigator.vibrate && this.first && navigator.vibrate(ms); } catch (e) { } },
  level(l) { if (this.au) this.au.level = l; },
  fall() { if (this.au) { this.au.whoosh(this.t(), .95, 200, 2400, .16); this.au.drop(68, this.t(), .5); } },
  impact() { if (this.au) { const t = this.t(); this.au.setWorld(1); this.au.boom(t, 1); this.au.drop(56, t, 1); [44, 56, 63, 72].forEach((m, i) => this.au.piano(m, t + i * .02, .7, i * .2 - .3, 5)); } this.haptic([20, 40, 60]); },
  sink() { if (this.au) { this.au.whoosh(this.t(), 3.5, 160, 1400, .2); } },
  go(i, how) { this.next = [i, how]; }
};
window.G = G; G.E = E; G.cam = cam; G.wave = wave;
function enter(i, how, o) {
  const w = worlds[i]; if (!w) return; if (G.w && how !== 'cut') { freeze(1); E.frz = how; }
  G.w = w; G.wi = i; if (!G.fixed && G.kw[i] && Math.abs(G.kw[i] - (E.k || 1)) > .02) { E.k = G.kw[i]; layout(); } ema = 16; cool = 1.6; G.titleAt = 1e9; w.enter(G, o || {}); document.body.dataset.w = i; if (G.au && i > 1) G.au.setWorld(i); if (G.au && i === 1 && !(o && o.skip)) G.au.setWorld(0); if (G.au && i === 1 && o && o.skip) G.au.setWorld(1);
  document.querySelectorAll('#nav button').forEach((b, k) => b.setAttribute('aria-current', k + 1 === Math.min(i, 5) ? 'true' : 'false'));
}
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches; let last = 0, ema = 16, cool = 0, maxS = 1, cssW = 0, cssH = 0;
function layout() {
  const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, mobile ? 2 : 1.5); cssW = w; cssH = h; const cw = Math.round(w * d), ch = Math.round(h * d); canvas.width = cw; canvas.height = ch;
  const budget = G.budget || (mobile ? 1.0e6 : 1.9e6); maxS = Math.min(1, Math.sqrt(budget / (cw * ch))); resize(cw, ch, G.fixed || maxS * (E.k || 1)); lens();
}
function lens() { // a half-folded phone puts the horizon exactly on its hinge
  let tgt = 0; const f = navigator.devicePosture && navigator.devicePosture.type === 'folded' || G.fakeFold; if (f) tgt = 1; G.fold = tgt; setLens(cssW / cssH);
}
function update(dt) {
  const m = G.m; G.time += dt; E.time = G.time; const ox = m.x, oy = m.y; m.x += (m.tx + (G.gx || 0) - m.x) * Math.min(1, dt * 4.5); m.y += (m.ty + (G.gy || 0) - m.y) * Math.min(1, dt * 4.5); m.v = mix(m.v, Math.hypot(m.x - ox, m.y - oy) / Math.max(dt, .001), .1); G.idle += dt;
  if (G.au) { G.au.tick(dt); for (const e of G.au.poll()) G.w.music && G.w.music(e, G); const b = G.au.bands(); E.aud = [mix(E.aud[0], b[0], .35), mix(E.aud[1], b[1], .3), mix(E.aud[2], b[2], .3), G.au.level]; }
  G.w.update(dt, G); lens(); if (G.fold && (G.wi === 1 || G.wi > 2 && G.wi < 6) && Math.abs(cam.F[1]) < .5) cam.shift = mix(cam.shift, cam.F[1] / Math.max(.2, Math.hypot(cam.F[0], cam.F[2])) / cam.ty * -1, .2); else cam.shift *= .8;
  if (E.frzA > 0) { E.frzA = Math.max(0, E.frzA - dt / 1.1); E.frzZ = 1 - .35 * (1 - E.frzA); }
}
function render() { if (calm) { const f = G.w.fx; f.fx[1] = 0; f.warp = [.5, .5, 0, 0]; f.fx[0] *= .3; } buildVP(); if (!E.noSky) drawSky(!!E.skyFull && (G.fc = (G.fc || 0) + 1) % E.skyFull === 0); G.w.render(G); const f = G.w.fx; if (G.fadeIn < 1) f.fade[0] *= G.fadeIn; post(f); }
function frame(ts) {
  requestAnimationFrame(frame); if (G.stop) return; let dt = (ts - last) / 1000; last = ts; if (dt > .25) dt = .016; dt = Math.min(dt, .05);
  if (G.next) { const [i, h] = G.next; G.next = null; enter(i, h); }
  update(dt); render(); ui();
  // keep it smooth: trade resolution, never motion
  ema = mix(ema, Math.min(100, dt * 1000), .06); cool -= dt; if (cool < 0 && G.time > 2.5 && !G.fixed) { E.k = E.k || 1; const set = (k, c) => { E.k = G.kw[G.wi] = k; cool = c; layout(); ema = 17; }; if (ema > 21.5 && E.k > .4) { G.top = G.top || {}; G.top[G.wi] = E.k * .97; set(Math.max(.4, E.k * (ema > 32 ? .74 : .87)), 1.6); } else if (ema < 17.6 && E.k < ((G.top || {})[G.wi] || 1) * .93) set(Math.min(1, E.k * 1.07), 6); }
}
function ui() { const t = $('#title'), on = G.w === W1 && W1.phase !== 'drop' && W1.t > G.titleAt && W1.t < G.titleAt + 6.5; t.className = on ? 'on' : ''; $('#hint').className = G.w === W1 && W1.phase === 'drop' && !W1.hold && W1.t > 3.2 ? 'on' : ''; }
// ---- input ----
const nd = e => [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2];
canvas.addEventListener('pointerdown', e => { e.preventDefault(); G.idle = 0; const [x, y] = nd(e), p = { x, y, x0: x, y0: y, vx: 0, vy: 0, down: true, t0: G.time, type: e.pointerType }; G.ptr.set(e.pointerId, p); G.m.tx = x; G.m.ty = y; if (G.first) G.wake(); try { canvas.setPointerCapture(e.pointerId); } catch (e) { } G.w.down && G.w.down(p, G); });
canvas.addEventListener('pointermove', e => { G.idle = 0; const [x, y] = nd(e); G.m.tx = x; G.m.ty = y; const p = G.ptr.get(e.pointerId); if (p) { p.vx = mix(p.vx, x - p.x, .5); p.vy = mix(p.vy, y - p.y, .5); p.x = x; p.y = y; G.w.move && G.w.move(p, G); } });
const up = e => { const p = G.ptr.get(e.pointerId); if (!p) return; p.down = false; p.stop && p.stop(); G.w.up && G.w.up(p, G); G.ptr.delete(e.pointerId); if (e.pointerType === 'touch') { G.m.tx *= .4; G.m.ty *= .4; } };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
// tilt the phone and the world leans with you
let b0 = null; addEventListener('deviceorientation', e => { if (e.gamma == null) return; const a = [e.gamma, e.beta]; if (!b0) b0 = a.slice(); for (let i = 0; i < 2; i++) { if (Math.abs(a[i] - b0[i]) > 60) b0[i] = a[i]; b0[i] += (a[i] - b0[i]) * .008; } G.gx = clamp((a[0] - b0[0]) / 26, -.7, .7); G.gy = clamp((a[1] - b0[1]) / 30, -.6, .6); });
const KEYS = 'asdfghjkl;';
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey) return; const k = e.key.toLowerCase(); if (k >= '1' && k <= '5') { G.wake(); jump(+k); return; } if (k === 'm') { mute(); return; } if (k === ' ' || k === 'enter') { if (document.activeElement && document.activeElement.tagName === 'BUTTON') return; fake(0, -.35); e.preventDefault(); return; } const i = KEYS.indexOf(k); if (i >= 0) fake(i / 9 * 1.7 - .85, -.4 + .1 * Math.sin(i * 2)); });
function fake(x, y) { const p = { x, y, x0: x, y0: y, vx: 0, vy: 0, down: true, t0: G.time, type: 'key' }; G.idle = 0; if (G.first) G.wake(); G.w.down && G.w.down(p, G); p.down = false; G.w.up && G.w.up(p, G); }
function mute() { G.wake(); G.muted = !G.muted; if (G.au) G.au.master.gain.setTargetAtTime(G.muted ? 0 : .9, G.au.c.currentTime, .1); $('#snd').setAttribute('aria-pressed', G.muted ? 'true' : 'false'); }
function jump(i) { G.next = null; enter(i, 'fade', { skip: true }); }
document.querySelectorAll('#nav button').forEach((b, k) => b.addEventListener('click', () => { G.wake(); jump(k + 1); b.blur(); }));
$('#snd').addEventListener('click', e => { mute(); e.currentTarget.blur(); });
addEventListener('resize', () => { clearTimeout(G.rz); G.rz = setTimeout(layout, 60); });
document.addEventListener('visibilitychange', () => { if (G.au) document.hidden ? G.au.c.suspend() : G.au.c.resume(); });
canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); setTimeout(() => location.reload(), 400); });
export { G, enter, update, render, worlds, layout };
export function boot() {
  if (!ok) { document.body.classList.add('nogl'); return; }
  try { const s = JSON.parse(localStorage.getItem('sun-motif')); if (Array.isArray(s) && s.length > 2) G.saved = s; } catch (e) { }
  bake(); initSky(); wave.init(); drops.init(); G.fadeIn = 1; const q = new URLSearchParams(location.search); if (q.has('debug')) { G.stop = true; G.fixed = +(q.get('s') || 1); }
  layout(); W1.start(); enter(1, 'cut'); buildVP(); render(); requestAnimationFrame(frame);
  // everything else compiles while you look at the drop
  const jobs = []; worlds.forEach(w => w && w.progs && jobs.push(() => w.progs())); worlds.forEach(w => w && w.build && jobs.push(Object.assign(() => w.build(), { heavy: true }))); const run = () => { if (jobs[0] && jobs[0].heavy && !G.stop && !(G.w === W1 && W1.phase === 'play' && W1.pt > 1)) { setTimeout(run, 300); return; } const j = jobs.shift(); if (j) { const t0 = performance.now(); j(); (window.__jobs = window.__jobs || []).push(Math.round(performance.now() - t0)); setTimeout(run, G.stop ? 0 : 120); } else G.loaded = true; }; setTimeout(run, G.stop ? 0 : 500);
  window.__sim = (sec, dt = 1 / 30) => { for (let t = 0; t < sec; t += dt) { if (G.next) { const [i, h] = G.next; G.next = null; enter(i, h); } update(dt); if (E.time * 30 % 4 < 1) { buildVP(); drawSky(false); } } }; window.__shot = () => { buildVP(); drawSky(true); render(); ui(); gl.finish(); }; window.__frame = dt => { if (G.next) { const [i, h] = G.next; G.next = null; enter(i, h); } update(dt); render(); }; window.__enter = enter; window.__Sound = Sound; window.__fake = fake;
}
