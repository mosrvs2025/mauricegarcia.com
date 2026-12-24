// ---------- BEMO engine: every sound is synthesised live; your melody is the score ----------
const PENT = [0, 2, 4, 7, 9], BASE = 56; // A-flat major pentatonic: never a wrong note
export const degMidi = d => BASE + 12 * Math.floor(d / 5) + PENT[((d % 5) + 5) % 5];
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const CH = [ // Fm9  Dbmaj9  Ab(add9)  Eb/G
  { b: 29, n: [53, 60, 63, 67, 72] }, { b: 25, n: [53, 56, 60, 63, 68] }, { b: 32, n: [51, 58, 60, 63, 70] }, { b: 31, n: [51, 55, 58, 65, 70] }];
const BPM = [66, 66, 66, 66, 132, 66, 66];
export const DEFAULT = [[4, 0], [5, 3], [7, 6], [5, 8], [4, 11], [2, 14], [0, 16], [2, 19], [4, 22]]; // [degree, 8th-note step] over 32
export class Sound {
  constructor(ctx) {
    this.c = ctx; const c = ctx; this.events = []; this.level = 0; this.world = 0; this.step = 0; this.next = 0; this.motif = DEFAULT.slice(); this.taken = []; this.sun = 0; this.energy = 0; this.markov = {};
    this.master = c.createGain(); this.master.gain.value = .9; const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3.5; comp.attack.value = .006; comp.release.value = .22; comp.knee.value = 12;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -3; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08; lim.knee.value = 0;
    this.an = c.createAnalyser(); this.an.fftSize = 512; this.an.smoothingTimeConstant = .6; this.fd = new Uint8Array(256);
    this.master.connect(comp); comp.connect(lim); lim.connect(this.an); this.an.connect(c.destination);
    this.dry = this.gain(1, this.master); this.duck = this.gain(1, this.master); // pads duck under the kick
    const conv = c.createConvolver(); conv.buffer = this.ir(/Android|iPhone/i.test(navigator.userAgent) ? 4.4 : 6.5); this.rev = this.gain(.95, conv); const rg = this.gain(.62, this.duck); conv.connect(rg);
    // dotted echo into the hall
    const dl = c.createDelay(2), fb = this.gain(.42, dl), df = c.createBiquadFilter(); df.type = 'lowpass'; df.frequency.value = 2600; dl.delayTime.value = 60 / 66 * .75; dl.connect(df); df.connect(fb); df.connect(this.rev); const eg = this.gain(.35, this.dry); df.connect(eg); this.echo = this.gain(.5, dl); this.dl = dl;
    this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const n = this.noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    this.padF = c.createBiquadFilter(); this.padF.type = 'lowpass'; this.padF.frequency.value = 500; this.padF.Q.value = .4; this.pad = this.gain(.5, this.padF); this.padG = this.gain(0, null); this.padF.connect(this.padG); this.padG.connect(this.duck); this.padG.connect(this.rev);
    this.chG = this.gain(0, null); this.chG.connect(this.duck); this.chG.connect(this.rev); this.chIn = this.gain(1, null);
    [[620, 7, 1], [1080, 9, .55], [2650, 10, .16]].forEach(([f, q, g]) => { const b = c.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; this.chIn.connect(b); const k = this.gain(g * 2.4, this.chG); b.connect(k); });
    // air: filtered noise bed, tuned per world
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true; this.airF = c.createBiquadFilter(); this.airF.type = 'bandpass'; this.airF.frequency.value = 300; this.airF.Q.value = .5; this.airG = this.gain(0, this.duck); s.connect(this.airF); this.airF.connect(this.airG); s.start();
    // hum below everything
    this.hum = this.gain(0, this.duck); [[hz(29), .7], [hz(29) * 1.003, .5], [hz(41), .16]].forEach(([f, g]) => { const o = c.createOscillator(); o.frequency.value = f; o.connect(this.gain(g, this.hum)); o.start(); });
  }
  gain(v, to) { const g = this.c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }
  ir(len) {
    const c = this.c, sr = c.sampleRate, b = c.createBuffer(2, sr * len, sr);
    for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let l = 0, l2 = 0; for (let i = 0; i < d.length; i++) { const t = i / sr, e = Math.pow(10, -3 * t / (len * .92)) * Math.min(1, t / .025); const a = .55 * Math.exp(-t * .75) + .035; l += ((Math.random() * 2 - 1) - l) * a; l2 += (l - l2) * .9; d[i] = l2 * e * .5; } }
    return b;
  }
  env(g, t, a, peak, d, sus = .0001) { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(.0001, sus), t + a + d); }
  osc(type, f, t, end, to, det = 0) { const o = this.c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; o.connect(to); o.start(t); o.stop(end); return o; }
  out(g, pan = 0, rv = .5, ec = 0, dry = 1) { const p = this.c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(p); p.connect(dry === 1 ? this.dry : this.gain(dry, this.dry)); p.connect(this.gain(rv, this.rev)); if (ec) p.connect(this.gain(ec, this.echo)); }
  // felt piano whose body is water
  piano(m, t, v = .5, pan = 0, len = 3.2, ec = .35) {
    const f = hz(m), g = this.gain(0), lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(9000, f * (3 + v * 7)), t); lp.frequency.exponentialRampToValueAtTime(f * 1.6, t + len * .7); lp.connect(g);
    [[1, 1, 0], [2.001, .42, 0], [3.003, .2, 0], [4.01, .10, 0], [1, .5, 4]].forEach(([r, a, d], i) => { const k = this.gain(0, lp); this.env(k, t, .003, a, len / (1 + i * .45)); this.osc(i === 4 ? 'triangle' : 'sine', f * r, t, t + len + .1, k, d); });
    const n = this.c.createBufferSource(); n.buffer = this.noise; const nf = this.c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = f * 3.5; nf.Q.value = 1.2; const ng = this.gain(0, g); this.env(ng, t, .001, .35, .035); n.connect(nf); nf.connect(ng); n.start(t, Math.random()); n.stop(t + .1);
    g.gain.setValueAtTime(v * .30, t); this.out(g, pan, .55, ec);
  }
  drop(m, t, v = .5, pan = 0) { // a droplet: the pitch bends up as the bubble closes
    const f = hz(m), g = this.gain(0), k = this.gain(0, g); this.env(k, t, .002, 1, .16); const o = this.osc('sine', f * .8, t, t + .3, k); o.frequency.exponentialRampToValueAtTime(f * 2.02, t + .07);
    g.gain.setValueAtTime(v * .16, t); this.out(g, pan, .9, .4);
  }
  bell(m, t, v = .4, pan = 0) { const f = hz(m), g = this.gain(0); this.env(g, t, .002, v * .16, 3.4); const c = this.c.createOscillator(), md = this.c.createOscillator(), mg = this.gain(0); c.frequency.value = f; md.frequency.value = f * 3.51; mg.gain.setValueAtTime(f * 1.8 * v, t); mg.gain.exponentialRampToValueAtTime(.5, t + 1.2); md.connect(mg); mg.connect(c.frequency); c.connect(g); c.start(t); md.start(t); c.stop(t + 3.6); md.stop(t + 3.6); this.out(g, pan, .8, .5, .5); }
  voice(m, t, dur, v = .4, pan = 0) { // small creatures singing
    const f = hz(m), g = this.gain(0), k = this.gain(0, g); k.gain.setValueAtTime(.0001, t); k.gain.linearRampToValueAtTime(1, t + dur * .25); k.gain.setValueAtTime(1, t + dur * .55); k.gain.linearRampToValueAtTime(.0001, t + dur * 1.25);
    const lfo = this.c.createOscillator(), lg = this.gain(0); lfo.frequency.value = 5.1 + Math.random(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .011, t + dur * .6); lfo.connect(lg); lfo.start(t); lfo.stop(t + dur * 1.3);
    [['sine', 1, 1], ['triangle', 1.003, .4], ['sine', 2, .16]].forEach(([ty, r, a]) => { const o = this.osc(ty, f * r * .94, t, t + dur * 1.3, this.gain(a, k)); o.frequency.exponentialRampToValueAtTime(f * r, t + .09); lg.connect(o.frequency); });
    g.gain.setValueAtTime(v * .17, t); this.out(g, pan, 1, .35, .6);
  }
  pluck(m, t, v = .4, pan = 0, bright = 1) { const f = hz(m), g = this.gain(0), lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 5; lp.frequency.setValueAtTime(400 + 4200 * bright, t); lp.frequency.exponentialRampToValueAtTime(260, t + .28); lp.connect(g); this.osc('sawtooth', f, t, t + .5, lp, -7); this.osc('square', f * 1.004, t, t + .5, this.gain(.6, lp)); this.env(g, t, .003, v * .13, .38); this.out(g, pan, .3, .5); }
  sub(m, t, dur, v = .6) { const g = this.gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .42, t + .03); g.gain.setValueAtTime(v * .42, t + dur - .08); g.gain.linearRampToValueAtTime(0, t + dur); this.osc('sine', hz(m), t, t + dur, g); this.osc('triangle', hz(m + 12), t, t + dur, this.gain(.42, g)); this.osc('sine', hz(m + 19), t, t + dur, this.gain(.10, g)); g.connect(this.duck); }
  kick(t, v = 1) { const g = this.gain(0, this.dry); this.env(g, t, .002, v * .85, .34); const o = this.osc('sine', 150, t, t + .4, g); o.frequency.exponentialRampToValueAtTime(46, t + .09); this.hit(t, .02, 3200, v * .18, 0, .1); const d = this.duck.gain; d.cancelScheduledValues(t); d.setValueAtTime(1 - .55 * v, t); d.linearRampToValueAtTime(1, t + .26); this.events.push({ t, k: 'kick', v }); }
  hit(t, len, f, v, pan = 0, rv = .2, ty = 'highpass') { const n = this.c.createBufferSource(); n.buffer = this.noise; const b = this.c.createBiquadFilter(); b.type = ty; b.frequency.value = f; const g = this.gain(0); this.env(g, t, .001, v, len); n.connect(b); b.connect(g); n.start(t, Math.random()); n.stop(t + len + .05); this.out(g, pan, rv); }
  snare(t, v = .5) { this.hit(t, .2, 1500, v * .3, 0, .7); const g = this.gain(0, this.dry); this.env(g, t, .001, v * .3, .12); const o = this.osc('triangle', 220, t, t + .2, g); o.frequency.exponentialRampToValueAtTime(150, t + .08); this.events.push({ t, k: 'snare', v }); }
  boom(t, v = 1, f0 = 90) { const g = this.gain(0, this.dry); this.env(g, t, .004, v * .8, 3.2); const o = this.osc('sine', f0, t, t + 3.4, g); o.frequency.exponentialRampToValueAtTime(27, t + 1.1); this.hit(t, 1.6, 260, v * .5, 0, 1, 'lowpass'); }
  whoosh(t, dur, f0, f1, v = .3) { const n = this.c.createBufferSource(); n.buffer = this.noise; n.loop = true; const b = this.c.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur); const g = this.gain(0); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + dur * .85); g.gain.linearRampToValueAtTime(.0001, t + dur * 1.12); n.connect(b); b.connect(g); n.start(t); n.stop(t + dur * 1.2); this.out(g, 0, .6); }
  chord(i, t, dur) {
    const c = CH[i]; c.n.forEach((m, k) => {
      const e = (to, ty, a, dt) => { const g = this.gain(0, to); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + dur * .32); g.gain.setValueAtTime(a, t + dur * .8); g.gain.linearRampToValueAtTime(0, t + dur * 1.35); this.osc(ty, hz(m), t, t + dur * 1.4, g, dt); };
      e(this.pad, 'sawtooth', .085, -8 + k); e(this.pad, 'sawtooth', .085, 8 - k); if (this.world !== 4 && (this.world >= 3 || this.level > .7)) { e(this.chIn, 'sawtooth', .07, -11); e(this.chIn, 'sawtooth', .07, 10); }
    });
  }
  // the listener: remembers what you played and how you move between notes
  hear(deg) { const t = this.c.currentTime; this.taken.push([deg, t]); if (this.taken.length > 9) this.taken.shift(); const p = this.last; if (p != null) (this.markov[p] = this.markov[p] || []).push(deg); this.last = deg; if (this.taken.length >= 3) this.learn(); }
  learn() {
    const e = 60 / 66 / 2, t0 = this.taken[0][1]; let prev = -1; const m = []; let span = (this.taken[this.taken.length - 1][1] - t0) / e, k = span > 27 ? 27 / span : 1;
    for (const [d, t] of this.taken) { let s = Math.round((t - t0) / e * k); if (s <= prev) s = prev + 1; if (s < 32) m.push([d, s]); prev = s; } this.motif = m;
  }
  improvise() { let d = this.motif[Math.floor(Math.random() * this.motif.length)][0]; const r = []; for (let s = 0, i = 0; i < 5; i++) { r.push([d, s]); const n = this.markov[d]; d = n && n.length ? n[Math.floor(Math.random() * n.length)] : Math.max(0, Math.min(12, d + [-2, -1, 1, 2, 3][Math.floor(Math.random() * 5)])); s += [1, 2, 2, 3][Math.floor(Math.random() * 4)]; } return r; }
  setWorld(w) { this.world = w; this.step = 0; this.next = Math.max(this.next, this.c.currentTime + .08); this.next = this.c.currentTime + .1; this.level = 0; this.dl.delayTime.setTargetAtTime(w === 4 ? 60 / 132 * .75 : 60 / 66 * .75, this.c.currentTime, .1); }
  tick(dt) { // called each frame; schedules 0.18 s ahead
    const c = this.c, t = c.currentTime, w = this.world, L = this.level, S = (p, v, k = .6) => p.setTargetAtTime(v, t, k);
    S(this.padG.gain, [.0, .40 + .25 * L, .50, .40, .36, .52, .20][w]); S(this.padF.frequency, [200, 300 + 1500 * L, 420 + 600 * L, 520 + 700 * L, 700 + 2600 * L, 900 + 3400 * L, 500][w]);
    S(this.chG.gain, [0, .0, .05, .15, .07 + .1 * L, .3 + .3 * L, .12][w]); S(this.hum.gain, [.05, .022, .075, .022, .01, .015, .03][w]);
    S(this.airG.gain, [.006, .012, .035, .022, .05, .012, .004][w]); S(this.airF.frequency, [300, 500, 110, 1700, 2600, 700, 400][w]);
    if (this.next < t - .5) this.next = t + .05;
    while (this.next < t + .18) { this.play(this.step, this.next); this.next += 60 / BPM[w] / 4; this.step++; }
  }
  play(s, t) {
    const w = this.world, L = this.level, x = 60 / BPM[w] / 4, bar = s % 16, per = w === 4 ? 32 : 16, ci = Math.floor(s / per) % 4, C = CH[ci], ev = (k, o) => this.events.push({ t, k, ...o });
    if (w === 0) { if (s % 32 === 8) this.bell(80, t, .12, -.3); return; }
    if (s % per === 0) { this.chord(ci, t, x * per); ev('chord', { i: ci }); if (w !== 4 && w < 6) this.sub(C.b, t, x * per, w === 1 ? .12 + .16 * L : .26); }
    const m8 = s % 2 === 0 ? (s / 2) % 32 : -1, hit = this.motif.filter(n => n[1] === m8);
    if (w === 1) { if (s > 60 && L > .55) hit.forEach(n => { this.bell(degMidi(n[0]) + 12, t, .22 * L, .4); }); }
    if (w === 2) { hit.forEach((n, i) => { this.bell(degMidi(n[0]) + 12, t, .32, Math.sin(s)); ev('star', { d: n[0] }); }); if (s % 4 === 2 && Math.random() < .3 + .4 * L) this.voice(degMidi(5 + [0, 2, 3, 5][Math.floor(Math.random() * 4)]) - 12, t, 1.6, .16, Math.random() * 2 - 1); }
    if (w === 3) {
      const ph = Math.floor(s / 64) % 2; if (ph === 0) hit.forEach(n => { this.voice(degMidi(n[0]) + 12, t, x * 4.5, .42, .5 * Math.sin(s * .7)); ev('sing', { d: n[0] }); });
      else { if (s % 64 === 0) this.imp = this.improvise(); (this.imp || []).filter(n => n[1] * 4 === s % 64).forEach(n => { this.voice(degMidi(n[0]) + 12, t, x * 5, .34, -.5); this.voice(degMidi(n[0]) + 7 + 12, t + .04, x * 5, .13, .6); ev('sing', { d: n[0] }); }); }
      if ([0, 3, 6, 10, 13].includes(bar)) this.pluck(C.n[(s * 7) % 5] + 12, t, .13 + .1 * L, Math.sin(s * 2.1) * .7, .12); if (bar === 0 || bar === 2) this.boom && this.heart(t, bar ? .22 : .34);
    }
    if (w === 4) {
      const g = s >= 16; if (g && [0, 10].includes(bar)) this.kick(t, .95); if (g && bar === 8) this.snare(t, .9); if (g && s % 2 === 0 && s > 48) this.hit(t, bar % 4 === 2 ? .09 : .03, 8000, bar % 4 === 2 ? .05 : .035, .25, .05);
      if (s % 64 === 63 && g) this.snare(t, .4); if (g && [0, 3, 6, 10, 12, 14].includes(bar)) this.sub(C.b + 12, t, x * 1.7, .62);
      this.pluck(C.n[[0, 2, 4, 1, 3, 2, 4, 3][s % 8]] + (s % 16 > 7 ? 12 : 0), t, .10 + .12 * L, Math.sin(s * .9) * .8, .15 + .65 * L); const mm = this.motif.filter(n => n[1] * 2 === s % 64); mm.forEach(n => { this.lead(degMidi(n[0]) + 12, t, x * 5, .3 + .2 * L); ev('lead', { d: n[0] }); });
    }
    if (w === 5) {
      hit.forEach(n => { this.piano(degMidi(n[0]) + 12, t, .62, .15, 3.4, .3); this.voice(degMidi(n[0]), t, x * 5, .5, -.4); this.voice(degMidi(n[0]) + 12, t, x * 5, .3 * L, .4); if (L > .4) this.lead(degMidi(n[0]) + 12, t, x * 5, .16 * L); ev('sing', { d: n[0] }); });
      if (s % 2 === 0) this.piano(C.n[(s / 2 * 3) % 5], t, .2 + .1 * L, -.25, 2, 0); if (bar === 0) { this.boom(t, .3 + .3 * L, 80); ev('kick', { v: 1 }); } if (L > .5 && bar === 8) this.snare(t, .32);
    }
    if (w === 6) { hit.forEach(n => this.piano(degMidi(n[0]), t, .4, 0, 4, .5)); if (bar === 0 || bar === 2) this.heart(t, bar ? .35 : .55); }
  }
  heart(t, v) { const g = this.gain(0, this.dry); this.env(g, t, .01, v * .7, .22); const o = this.osc('sine', 62, t, t + .3, g); o.frequency.exponentialRampToValueAtTime(38, t + .15); this.events.push({ t, k: 'heart', v }); }
  lead(m, t, dur, v) { const g = this.gain(0), lp = this.c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, t); lp.frequency.linearRampToValueAtTime(5200, t + dur * .3); lp.frequency.linearRampToValueAtTime(1200, t + dur * 1.2); lp.connect(g); for (let i = -3; i <= 3; i += 1.5) this.osc('sawtooth', hz(m), t, t + dur * 1.3, lp, i * 6.5); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * .10, t + .02); g.gain.setValueAtTime(v * .10, t + dur * .7); g.gain.linearRampToValueAtTime(0, t + dur * 1.25); this.out(g, 0, .55, .3); }
  poll() { const t = this.c.currentTime, r = this.events.filter(e => e.t <= t); if (r.length) this.events = this.events.filter(e => e.t > t); return r; }
  bands() { this.an.getByteFrequencyData(this.fd); const f = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += this.fd[i]; return s / (b - a) / 255; }; return [f(0, 3), f(3, 20), f(20, 120)]; }
}
