import type { Sfx } from "../audio";

/** The part of the stage a scene may put its subject in: the space the headings and controls leave free. */
export type Rect = { x: number; y: number; w: number; h: number };
export type Frame = { W: number; H: number; art: Rect };
export type Point = { x: number; y: number };

/** What a scene tells the controls around it. */
export type Ui = {
  /** Alfie's speech, or the scene's live readout. Announced politely to screen readers. */
  line: string;
  /** Which control is pressed (outfit, echo mode, spell). */
  pick: string;
  /** Alfie's draft card. */
  card: "none" | "draft" | "sent";
};

export type Env = {
  sfx: Sfx;
  font: string;
  emit(ui: Partial<Ui>): void;
};

export type Scene = {
  layout(f: Frame): void;
  /** t and dt in seconds. g is already scaled to CSS pixels and cleared. */
  draw(g: CanvasRenderingContext2D, t: number, dt: number): void;
  down?(p: Point): void;
  move?(p: Point, held: boolean): void;
  up?(p: Point): void;
  /** Keyboard stand-in for the gestures. True when the key was used. */
  key?(key: string): boolean;
  /** A button in the controls. */
  act?(id: string): void;
  /** The scripted performance, given seconds into the chapter. */
  demo?(t: number): void;
  dispose?(): void;
};

export const TAU = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const lerp = (a: number, b: number, f: number) => a + (b - a) * f;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Runs each cue once as the demo's clock passes it; starts over when the clock does. */
export function cues(list: [number, () => void][]) {
  let prev = -1;
  return (t: number) => {
    if (t < prev) prev = -1;
    for (const [at, run] of list) if (at > prev && at <= t) run();
    prev = t;
  };
}

export function picture(src: string) {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  return img;
}

/** Expanding rings of light, used wherever a touch should answer at once. */
export function rings() {
  let list: { x: number; y: number; age: number; hue: string }[] = [];
  return {
    add(x: number, y: number, hue = "126,243,230") { list.push({ x, y, age: 0, hue }); if (list.length > 14) list.shift(); },
    draw(g: CanvasRenderingContext2D, dt: number, squash = 1) {
      list = list.filter((r) => (r.age += dt) < 1.6);
      for (const r of list) {
        const a = 1 - r.age / 1.6;
        for (let k = 0; k < 2; k++) {
          g.strokeStyle = `rgba(${r.hue},${a * (k ? 0.35 : 0.85)})`; g.lineWidth = (k ? 7 : 2) * a + 0.5;
          g.beginPath(); g.ellipse(r.x, r.y, r.age * 150 + k * 9, (r.age * 150 + k * 9) * squash, 0, 0, TAU); g.stroke();
        }
      }
    },
  };
}
