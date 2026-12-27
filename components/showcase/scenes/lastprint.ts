import { place, ready, underlay } from "./backdrop";
import { clamp, cues, picture, rand, TAU, type Env, type Frame, type Point, type Rect, type Scene } from "./types";

const IW = 540, IH = 960;
/** The part of the print that has faded, in picture pixels: where restoring is counted. */
const LOST = { x: 24, y: 320, w: 492, h: 430 };
const COLS = 12, ROWS = 11;

/** Chapter 6: the game's own print, faded in the middle. A brush brings the colour back, in spreading ink. */
export function lastprintScene(env: Env): Scene {
  let f: Frame = { W: 0, H: 0, art: { x: 0, y: 0, w: 0, h: 0 } };
  let print: Rect = { x: 0, y: 0, w: IW, h: IH };
  const faded = picture("/showcase/lastprint-faded.webp"), color = picture("/showcase/lastprint-color.webp");
  const fill = underlay();
  // The brush works in picture pixels, so what is painted survives any change of screen.
  const mask = document.createElement("canvas"), mixed = document.createElement("canvas");
  for (const c of [mask, mixed]) { c.width = IW; c.height = IH; }
  let dirty = true, last: Point | null = null, shown = -1, bloom = -1, clock = 0;
  const covered = new Set<number>();
  let ripples: { x: number; y: number; age: number; hue: string; p: number }[] = [];
  const petals = Array.from({ length: 22 }, () => ({ x: Math.random(), y: Math.random(), v: rand(0.02, 0.06), p: rand(0, TAU) }));
  const INKS = ["31,70,122", "186,58,42", "52,110,82"];
  let ink = 0;

  function restored() {
    const pct = bloom >= 0 ? 100 : Math.min(100, Math.round((covered.size / (COLS * ROWS)) * 112));
    if (pct === shown) return;
    shown = pct;
    env.emit({ line: pct >= 100 ? "The print is alive again" : `Restored ${pct}%` });
    if (pct >= 100) env.sfx.chime(523);
  }
  const ripple = (x: number, y: number, hue = INKS[ink]) => { ripples.push({ x, y, age: 0, hue, p: rand(0, TAU) }); if (ripples.length > 16) ripples.shift(); };

  /** Paints from a to b, both in picture pixels. */
  function brush(a: Point, b: Point, r: number) {
    const g = mask.getContext("2d")!;
    const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / (r * 0.3)));
    for (let i = 1; i <= steps; i++) {
      const x = a.x + ((b.x - a.x) * i) / steps, y = a.y + ((b.y - a.y) * i) / steps;
      // A wet brush: a soft core, a ragged edge and a few flecks.
      const q = g.createRadialGradient(x, y, r * 0.3, x, y, r); q.addColorStop(0, "rgba(0,0,0,.95)"); q.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      for (let k = 0; k < 4; k++) { g.fillStyle = "rgba(0,0,0,.45)"; const d = rand(0.6, 1.15) * r, t = rand(0, TAU); g.beginPath(); g.arc(x + Math.cos(t) * d, y + Math.sin(t) * d, rand(2, r * 0.2), 0, TAU); g.fill(); }
      for (let cy = Math.floor(((y - r * 0.7 - LOST.y) / LOST.h) * ROWS); cy <= Math.floor(((y + r * 0.7 - LOST.y) / LOST.h) * ROWS); cy++)
        for (let cx = Math.floor(((x - r * 0.7 - LOST.x) / LOST.w) * COLS); cx <= Math.floor(((x + r * 0.7 - LOST.x) / LOST.w) * COLS); cx++)
          if (cx >= 0 && cx < COLS && cy >= 0 && cy < ROWS) covered.add(cy * COLS + cx);
    }
    dirty = true; env.sfx.brush(); restored();
  }
  function reset() { mask.getContext("2d")!.clearRect(0, 0, IW, IH); covered.clear(); bloom = -1; shown = -1; dirty = true; restored(); }
  function flood() { if (bloom < 0) { bloom = 0; ripple(IW / 2, IH * 0.54, "186,58,42"); ripple(IW / 2, IH * 0.54, "31,70,122"); env.sfx.wave(); restored(); } }

  const onPrint = (p: Point) => ({ x: ((p.x - print.x) / print.w) * IW, y: ((p.y - print.y) / print.h) * IH });
  // The demo writes a long winding stroke from the mountain to the sea, then the colour floods in.
  const route = (u: number) => ({ x: IW * (0.5 + Math.sin(u * TAU * 2.5) * 0.36 * (0.35 + u)), y: LOST.y + 10 + u * (LOST.h - 40) });
  let drawn = 0, rippled = 0;
  const script = cues([[0.05, () => { reset(); drawn = 0; }], [8.2, flood]]);

  function composite() {
    const g = mixed.getContext("2d")!;
    g.clearRect(0, 0, IW, IH);
    g.globalCompositeOperation = "source-over"; g.drawImage(mask, 0, 0);
    g.globalCompositeOperation = "source-in"; g.drawImage(color, 0, 0, IW, IH);
    g.globalCompositeOperation = "source-over";
    dirty = false;
  }

  return {
    // The sky's top rows sit just under the headings; the mountain leads the art.
    layout(next) { f = next; print = place(f, IW, IH, f.W / f.H > 0.8 ? 0 : 0.15); },
    draw(g, t, dt) {
      clock = t;
      fill(g, faded, f);
      if (!ready(faded) || !ready(color)) return;
      if (bloom >= 0 && bloom < 1) bloom = Math.min(1, bloom + dt * 0.7);
      if (dirty) composite();
      const { x, y, w, h } = print, k = w / IW;
      g.drawImage(faded, x, y, w, h);
      g.drawImage(mixed, x, y, w, h);
      if (bloom >= 0) {
        g.save();
        if (bloom < 1) { g.beginPath(); const r = bloom * h * 0.75; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU, rr = r * (1 + 0.07 * Math.sin(a * 7 + 2) + 0.04 * Math.sin(a * 13)); g.lineTo(x + w / 2 + Math.cos(a) * rr, y + h * 0.54 + Math.sin(a) * rr); } g.clip(); }
        g.drawImage(color, x, y, w, h); g.restore();
      }
      // The sea glints.
      g.lineWidth = 1.4; g.lineCap = "round";
      for (let i = 0; i < 26; i++) {
        const px = x + (((i * 0.618) % 1) * 0.92 + 0.04) * w, py = y + (0.8 + ((i * 0.377) % 1) * 0.17) * h, a = Math.max(0, Math.sin(t * 1.8 + i * 2.3));
        g.strokeStyle = `rgba(235,248,255,${a * 0.6})`; g.beginPath(); g.moveTo(px - 7 * a, py); g.quadraticCurveTo(px, py - 3, px + 7 * a, py); g.stroke();
      }
      const alive = clamp(covered.size / (COLS * ROWS) + Math.max(0, bloom), 0, 1);
      for (let i = 0; i < Math.round(petals.length * alive); i++) {
        const p = petals[i]; p.y = (p.y + p.v * dt) % 1;
        g.fillStyle = "#f29a9a"; g.beginPath(); g.ellipse(x + ((p.x + Math.sin(t + p.p) * 0.04 + 1) % 1) * w, y + p.y * h, 4, 2.4, t + p.p, 0, TAU); g.fill();
      }
      // Ink spreading on wet paper: uneven rings and a fading bleed.
      ripples = ripples.filter((r) => (r.age += dt) < 1.5);
      for (const r of ripples) {
        const a = 1 - r.age / 1.5, rad = (14 + Math.sqrt(r.age) * 62) * k, cx = x + r.x * k, cy = y + r.y * k;
        const bleed = g.createRadialGradient(cx, cy, 0, cx, cy, rad); bleed.addColorStop(0, `rgba(${r.hue},${a * 0.26})`); bleed.addColorStop(1, `rgba(${r.hue},0)`);
        g.fillStyle = bleed; g.beginPath(); g.arc(cx, cy, rad, 0, TAU); g.fill();
        for (let ring = 0; ring < 3; ring++) {
          g.strokeStyle = `rgba(${r.hue},${a * (0.75 - ring * 0.2)})`; g.lineWidth = 2.6 * a + 0.4; g.beginPath();
          for (let i = 0; i <= 36; i++) { const q = (i / 36) * TAU, rr = rad * (1 - ring * 0.24) * (1 + 0.05 * Math.sin(q * 5 + r.p + ring) + 0.03 * Math.sin(q * 11 + r.p)); g.lineTo(cx + Math.cos(q) * rr, cy + Math.sin(q) * rr); }
          g.stroke();
        }
      }
    },
    down(p) { ink = (ink + 1) % INKS.length; const q = onPrint(p); last = q; brush(q, q, 40); ripple(q.x, q.y); env.sfx.drip(300); },
    move(p, held) {
      if (!held || !last) return;
      const q = onPrint(p); brush(last, q, 36);
      if (clock - rippled > 0.16) { rippled = clock; ripple(q.x, q.y); }
      last = q;
    },
    up() { last = null; },
    key(k) {
      if (k === "Enter" || k === " " || k.startsWith("Arrow")) {
        const y = rand(LOST.y + 30, LOST.y + LOST.h - 30); let a = { x: 40, y };
        for (let i = 1; i <= 8; i++) { const b = { x: 40 + i * 58, y: y + Math.sin(i) * 26 }; brush(a, b, 40); a = b; }
        ripple(a.x - 200, y);
        return true;
      }
      return false;
    },
    act(id) { if (id === "fade") reset(); if (id === "bloom") flood(); },
    demo(t) {
      script(t);
      // Catches up in small steps, so a scrub paints the whole path and not one straight line.
      const goal = clamp((t - 0.8) / 7.2, 0, 1);
      if (goal < drawn) drawn = goal;
      while (drawn < goal) { const next = Math.min(goal, drawn + 0.012); brush(route(drawn), route(next), 36); drawn = next; }
      if (t > 0.8 && t < 8 && clock - rippled > 0.5) { rippled = clock; const p = route(goal); ripple(p.x, p.y); }
    },
  };
}
