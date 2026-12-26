/**
 * The water in front of the Living Galaxy: pure arithmetic, no DOM, so it is tested on its own (tests/galaxy.test.ts).
 * Ported from Ultimate's GalaxyShader.kt (rings of water) and Ripple.kt (the pond).
 */

/** How many rings can be on the sky at once. The shader's uR array has the same length. */
export const MAX_RINGS = 10;
/** Seconds until a ring has faded to nothing (its light falls as exp(-1.9 * age)). */
export const RING_LIFE = 3;

/** A ring buffer of taps. When it is full, the newest tap takes the place of the oldest. */
export class Rings {
  private readonly slots = Array.from({ length: MAX_RINGS }, () => ({ x: 0, y: 0, born: -Infinity, strength: 0 }));
  private next = 0;

  /** x and y in CSS pixels, now in seconds. */
  add(x: number, y: number, now: number, strength = 1) {
    Object.assign(this.slots[this.next], { x, y, born: now, strength });
    this.next = (this.next + 1) % MAX_RINGS;
  }

  /** Writes the living rings to the front of out as (x, y, age, strength) and returns how many there are. */
  pack(out: Float32Array, now: number): number {
    let n = 0;
    for (const s of this.slots) {
      const age = now - s.born;
      if (s.strength <= 0 || age >= RING_LIFE) continue;
      out.set([s.x, s.y, Math.max(0, age), s.strength], n++ * 4);
    }
    return n;
  }

  clear() { for (const s of this.slots) s.strength = 0; }
}

/** How much of a wake's light is left after each sixtieth of a second: bright for about a second, all but gone after two. */
const GLOW_KEEP = 0.986, GLOW_LOSS = 0.0012;

/**
 * The pond: a grid of heights moved by the two-buffer wave equation, plus a glow that a finger leaves behind and that
 * slowly spreads and fades. A few thousand cells, so a step costs microseconds; it reports when it is calm, and is
 * then neither stepped nor uploaded.
 */
export class Pond {
  readonly texels: Uint8Array;
  calm = true;
  private cur: Float32Array;
  private prev: Float32Array;
  private glow: Float32Array;
  private glowNext: Float32Array;

  /** cell: CSS pixels per grid cell. */
  constructor(readonly w: number, readonly h: number, readonly cell: number) {
    const n = w * h;
    this.cur = new Float32Array(n); this.prev = new Float32Array(n);
    this.glow = new Float32Array(n); this.glowNext = new Float32Array(n);
    this.texels = new Uint8Array(n * 4);
    this.pack();
  }

  /** A pond covering width x height CSS pixels, coarser on big screens so its cost stays flat. */
  static covering(width: number, height: number) {
    const cell = Math.max(6, Math.max(width, height) / 180);
    return new Pond(Math.max(8, Math.ceil(width / cell)), Math.max(8, Math.ceil(height / cell)), cell);
  }

  /** Presses the water at (px, py) CSS pixels in a soft cosine bowl, and leaves light there. */
  drop(px: number, py: number, radius: number, depth: number, light: number) {
    const { w, h, cur, glow } = this;
    const cx = px / this.cell - 0.5, cy = py / this.cell - 0.5, r = Math.max(1.8, radius / this.cell);
    const x0 = Math.max(1, Math.ceil(cx - r)), x1 = Math.min(w - 2, Math.floor(cx + r));
    const y0 = Math.max(1, Math.ceil(cy - r)), y1 = Math.min(h - 2, Math.floor(cy + r));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const d = Math.hypot(x - cx, y - cy) / r;
      if (d >= 1) continue;
      const i = y * w + x, bowl = 0.5 + 0.5 * Math.cos(Math.PI * d);
      cur[i] = Math.max(-1.2, cur[i] - depth * bowl);
      glow[i] = Math.min(1, glow[i] + light * bowl);
      this.calm = false;
    }
  }

  /** Drags a finger from one point to another: evenly spaced drops, so a fast swipe is a line and not a row of dots. */
  drag(x0: number, y0: number, x1: number, y1: number, radius: number, depth: number, light: number) {
    const steps = Math.min(48, Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (this.cell * 1.5))));
    for (let i = 1; i <= steps; i++) { const f = i / steps; this.drop(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, radius, depth, light); }
  }

  /** Moves time on by one sixtieth of a second. */
  step() {
    if (this.calm) return;
    const { w, h, cur, prev, glow, glowNext } = this;
    let most = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1, i = y * w + 1; x < w - 1; x++, i++) {
      const v = ((cur[i - 1] + cur[i + 1] + cur[i - w] + cur[i + w]) * 0.5 - prev[i]) * 0.972;
      prev[i] = v;
      const g = Math.max(0, (glow[i] * 0.94 + (glow[i - 1] + glow[i + 1] + glow[i - w] + glow[i + w]) * 0.015) * GLOW_KEEP - GLOW_LOSS);
      glowNext[i] = g;
      most = Math.max(most, v < 0 ? -v : v, g);
    }
    this.cur = prev; this.prev = cur; this.glow = glowNext; this.glowNext = glow;
    if (most < 0.004) this.still();
  }

  still() { for (const a of [this.cur, this.prev, this.glow, this.glowNext]) a.fill(0); this.calm = true; }

  /** What the shader reads: slope x and y (128 is level), glow, height (128 is level). */
  pack() {
    const { w, h, cur, glow, texels } = this;
    const signed = (v: number) => 128 + 127 * Math.max(-1, Math.min(1, v));
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      texels[i * 4] = signed(cur[x < w - 1 ? i + 1 : i] - cur[x > 0 ? i - 1 : i]);
      texels[i * 4 + 1] = signed(cur[y < h - 1 ? i + w : i] - cur[y > 0 ? i - w : i]);
      texels[i * 4 + 2] = 255 * glow[i];
      texels[i * 4 + 3] = signed(cur[i]);
    }
  }
}

/** The most pixels the sky is ever drawn at, whatever the screen. */
export const PIXEL_BUDGET = 1_600_000;

/** Canvas pixels per CSS pixel: the screen's own density, at most 1.5, less when that would break the pixel budget. */
export function renderScale(width: number, height: number, dpr: number, quality = 1) {
  return Math.min(Math.min(dpr || 1, 1.5) * quality, Math.sqrt(PIXEL_BUDGET / Math.max(1, width * height)));
}
