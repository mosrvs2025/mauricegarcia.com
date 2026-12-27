import { livingSky } from "./backdrop";
import { cues, picture, rand, rings, TAU, type Env, type Frame, type Point, type Scene } from "./types";

/**
 * Chapter 1: the Living Galaxy. The sky itself is the site's WebGL water (lib/galaxy), mounted in `host` under the canvas;
 * this scene adds the phone and watch, and paints its own sky where WebGL or motion is off.
 */
export function galaxyScene(env: Env, host: HTMLElement, reduced: boolean): Scene {
  let f: Frame = { W: 0, H: 0, art: { x: 0, y: 0, w: 0, h: 0 } };
  let last: Point | null = null, touched = 0, clock = 0;
  const local = rings();
  const home = picture("/showcase/ultimate-home.webp");
  const face = picture("/showcase/ultimate-watch.webp");
  const sky = livingSky(host, reduced);

  const tap = (p: Point) => { sky.galaxy?.tap(p.x, p.y); local.add(p.x, p.y); env.sfx.chime(rand(520, 880)); touched = clock; };
  const stroke = (a: Point, b: Point) => { sky.galaxy?.stroke(a.x, a.y, b.x, b.y); touched = clock; env.sfx.drip(rand(380, 620)); };
  const at = (x: number, y: number) => ({ x: f.art.x + f.art.w * x, y: f.art.y + f.art.h * y });

  // The demo draws a slow figure through the sky, with a few taps.
  let trail: Point | null = null;
  const script = cues([[0.5, () => tap(at(0.22, 0.28))], [2.2, () => tap(at(0.8, 0.2))], [6.4, () => tap(at(0.16, 0.7))], [7.6, () => tap(at(0.74, 0.42))]]);

  function phone(g: CanvasRenderingContext2D, x: number, y: number, h: number, t: number) {
    const w = h * 0.47, r = w * 0.13;
    g.save(); g.translate(x, y + Math.sin(t * 1.1) * 3); g.rotate(-0.055);
    g.shadowColor = "rgba(139,107,255,.55)"; g.shadowBlur = 34;
    g.fillStyle = "#05060b"; g.beginPath(); g.roundRect(-w / 2 - 5, -h / 2 - 5, w + 10, h + 10, r + 4); g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = "rgba(180,195,255,.55)"; g.lineWidth = 1.5; g.stroke();
    g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, r); g.clip();
    const s = g.createRadialGradient(w * 0.25, -h * 0.25, 0, 0, 0, h * 0.75);
    s.addColorStop(0, "#4a3aa0"); s.addColorStop(0.4, "#123a4a"); s.addColorStop(1, "#070914");
    g.fillStyle = s; g.fillRect(-w / 2, -h / 2, w, h);
    for (let i = 0; i < 3; i++) {
      const age = (t * 0.55 + i / 3) % 1;
      g.strokeStyle = `rgba(126,243,230,${0.45 * (1 - age)})`; g.lineWidth = 2;
      g.beginPath(); g.arc(-w * 0.1, h * 0.12, age * w, 0, TAU); g.stroke();
    }
    if (home.complete && home.naturalWidth) { g.globalCompositeOperation = "screen"; g.drawImage(home, -w / 2, -h / 2, w, h); g.globalAlpha = 0.6; g.drawImage(home, -w / 2, -h / 2, w, h); }
    g.restore();
  }

  function watch(g: CanvasRenderingContext2D, x: number, y: number, d: number, t: number) {
    g.save(); g.translate(x, y + Math.sin(t * 1.3 + 2) * 3); g.rotate(0.08);
    const band = g.createLinearGradient(-d * 0.3, 0, d * 0.3, 0);
    band.addColorStop(0, "#0c0f1c"); band.addColorStop(0.5, "#2a3050"); band.addColorStop(1, "#0c0f1c");
    g.fillStyle = band; g.beginPath(); g.roundRect(-d * 0.28, -d * 0.86, d * 0.56, d * 1.72, d * 0.16); g.fill();
    g.shadowColor = "rgba(62,230,196,.5)"; g.shadowBlur = 26;
    g.fillStyle = "#05060b"; g.beginPath(); g.arc(0, 0, d / 2 + 6, 0, TAU); g.fill();
    g.shadowBlur = 0; g.strokeStyle = "#8c97c4"; g.lineWidth = 2.5; g.stroke();
    g.beginPath(); g.arc(0, 0, d / 2, 0, TAU); g.clip();
    if (face.complete && face.naturalWidth) g.drawImage(face, -d / 2, -d / 2, d, d);
    g.restore();
  }

  return {
    layout(next) { f = next; },
    draw(g, t, dt) {
      clock = t;
      sky.draw(g, f, t);
      const { art } = f;
      const h = Math.min(art.h * 0.74, art.w * 0.9, 440);
      const cx = art.x + art.w / 2, cy = art.y + art.h - h / 2 - 12;
      phone(g, cx - h * 0.14, cy, h, t);
      watch(g, cx + h * 0.29, cy + h * 0.2, h * 0.34, t);
      local.draw(g, dt);
    },
    down(p) { last = p; tap(p); },
    move(p, held) { if (held && last) { stroke(last, p); if (Math.hypot(p.x - last.x, p.y - last.y) > 26) { local.add(p.x, p.y, "185,168,255"); last = p; } } },
    up() { last = null; },
    key(k) {
      if (k === "Enter" || k === " ") { tap(at(rand(0.2, 0.8), rand(0.15, 0.6))); return true; }
      if (k.startsWith("Arrow")) { const a = at(k === "ArrowRight" ? 0.15 : 0.85, rand(0.2, 0.5)), b = at(k === "ArrowRight" ? 0.85 : 0.15, rand(0.2, 0.5)); stroke(a, b); local.add(b.x, b.y); return true; }
      return false;
    },
    demo(t) {
      script(t);
      if (t > 3 && t < 6) {
        const u = (t - 3) / 3, p = at(0.12 + 0.76 * u, 0.3 + Math.sin(u * TAU) * 0.16);
        if (trail) stroke(trail, p);
        trail = p;
        if (clock - touched < 0.5 && Math.random() < 0.12) local.add(p.x, p.y, "185,168,255");
      } else trail = null;
    },
    dispose: sky.dispose,
  };
}
