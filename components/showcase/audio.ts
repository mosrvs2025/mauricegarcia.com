/**
 * Every sound in the showcase, synthesized with Web Audio: no files. Nothing is created until sound is first turned on,
 * which only ever happens from a tap or a key press. An explicit mute is final until the visitor turns sound on again.
 */
export class Sfx {
  private ac: AudioContext | null = null;
  private out: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private last = 0;
  on = false;
  /** Silences the catch-up when the scrubber jumps the demo forward. */
  quiet = false;
  /** Set once the visitor has muted on purpose; a tap on a scene must not undo that. */
  muted = false;

  set(on: boolean) {
    this.on = on;
    this.muted = !on;
    if (on) this.wake(); else void this.ac?.suspend();
  }

  /** The first tap on a scene turns sound on, unless the visitor muted it. Returns the new state. */
  invite() {
    if (!this.muted && !this.on) { this.on = true; this.wake(); }
    return this.on;
  }

  private wake() {
    if (!this.ac) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ac = new AC();
      const out = ac.createGain(); out.gain.value = 0.5;
      const limit = ac.createDynamicsCompressor();
      out.connect(limit); limit.connect(ac.destination);
      const noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const data = noise.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      this.ac = ac; this.out = out; this.noise = noise;
    }
    void this.ac.resume();
  }

  private tone(hz: number, seconds: number, level: number, type: OscillatorType = "sine", bend = 1, delay = 0) {
    const { ac, out } = this;
    if (!this.on || this.quiet || !ac || !out) return;
    const t = ac.currentTime + delay;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(hz, t);
    if (bend !== 1) o.frequency.exponentialRampToValueAtTime(hz * bend, t + seconds);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + seconds + 0.05);
  }

  private hiss(seconds: number, level: number, from: number, to: number, type: BiquadFilterType = "bandpass", attack = 0.05) {
    const { ac, out, noise } = this;
    if (!this.on || this.quiet || !ac || !out || !noise) return;
    const t = ac.currentTime;
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = noise; f.type = type;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + seconds);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(level, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + seconds + 0.05);
  }

  /** At most one of these every `gap` seconds, for sounds a drag would otherwise machine-gun. */
  private spaced(gap: number) {
    const now = this.ac?.currentTime ?? 0;
    if (now - this.last < gap) return false;
    this.last = now; return true;
  }

  chime(hz = 660) { this.tone(hz, 0.7, 0.18); this.tone(hz * 1.5, 0.9, 0.09, "sine", 1, 0.05); }
  drip(hz = 520) { if (this.spaced(0.09)) this.tone(hz, 0.25, 0.1, "sine", 1.8); }
  note(hz: number) { this.tone(hz, 0.8, 0.2, "triangle"); this.tone(hz * 2, 0.5, 0.05); }
  tick(hz = 900) { if (this.spaced(0.05)) this.tone(hz, 0.06, 0.07, "square"); }
  beep() { this.tone(1320, 0.1, 0.1, "square"); }
  whoosh() { this.hiss(0.55, 0.22, 300, 2600); }
  wave() { this.hiss(1.4, 0.3, 900, 220, "lowpass", 0.35); }
  splash() { this.hiss(0.7, 0.35, 3200, 500, "lowpass", 0.01); this.tone(180, 0.25, 0.12, "sine", 0.5); }
  thunder() { this.hiss(1.6, 0.6, 1800, 60, "lowpass", 0.02); this.tone(70, 1.1, 0.25, "sawtooth", 0.5); }
  brush() { if (this.spaced(0.16)) this.hiss(0.22, 0.09, 1800, 3400); }

  close() { this.on = false; void this.ac?.close().catch(() => undefined); this.ac = null; this.out = null; this.noise = null; }
}
