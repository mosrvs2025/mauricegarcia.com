import { cloudSprite, place, ready, underlay } from "./backdrop";
import { clamp, cues, picture, rand, rings, TAU, type Env, type Frame, type Point, type Scene } from "./types";

const STAGES = ["20 km: the stormfront", "1 mm: inside a raindrop", "1 nm: among the molecules", "Riding your own lightning"];
type Bolt = { paths: { pts: Point[]; w: number }[]; at: Point; age: number };

/** Chapter 5: the game's rescue-orange glider over its own valley. Drag to fly, tap for lightning, dive through the scales. */
export function thunderseedScene(env: Env): Scene {
  let f: Frame = { W: 0, H: 0, art: { x: 0, y: 0, w: 0, h: 0 } };
  let x = 0, y = 0, tx = 0, ty = 0, placed = false, flying = 0, stage = 0, flash = 0, mix = 1;
  let bolts: Bolt[] = [];
  const echo = rings();
  const valley = picture("/showcase/thunderseed-sky.webp");
  const wing = picture("/showcase/thunderseed-glider.webp");
  const fill = underlay();
  const storm = cloudSprite("122,136,164", "30,38,60"), bright = cloudSprite("255,238,208", "112,124,150");
  const clouds = Array.from({ length: 9 }, (_, i) => ({ x: i < 6 ? i * 0.25 : Math.random(), y: i < 6 ? rand(0.08, 0.24) : rand(0.34, 0.46), w: i < 6 ? rand(250, 340) : rand(120, 180), v: rand(0.008, 0.03), lit: i === 1 || i > 7 }));
  const rain = Array.from({ length: 170 }, (_, i) => ({ x: Math.random(), y: Math.random(), v: rand(0.7, 1.4), near: i % 7 === 0 }));
  const motes = Array.from({ length: 20 }, () => ({ x: Math.random(), y: Math.random(), r: rand(10, 46), v: rand(0.08, 0.3), p: rand(0, TAU) }));
  const wake: Point[] = [];

  const at = (px: number, py: number) => ({ x: f.art.x + f.art.w * px, y: f.art.y + f.art.h * py });

  function fork(a: Point, b: Point, sway: number): Point[] {
    let pts = [a, b];
    for (let n = 0; n < 6; n++, sway /= 1.9) pts = pts.flatMap((p, i) => (i === pts.length - 1 ? [p] : [p, { x: (p.x + pts[i + 1].x) / 2 + rand(-sway, sway), y: (p.y + pts[i + 1].y) / 2 + rand(-sway, sway) * 0.4 }]));
    return pts;
  }
  /** A stroke from the cloud base, branching twice over. */
  function bolt(from: Point, to: Point, sway: number): Bolt {
    const main = fork(from, to, sway), paths = [{ pts: main, w: 1 }];
    for (let i = 7; i < main.length - 6; i += 9) {
      const a = main[i], b = { x: a.x + rand(-130, 130), y: a.y + rand(40, 150) }, arm = fork(a, b, 30);
      paths.push({ pts: arm, w: 0.5 });
      const c = arm[Math.floor(arm.length / 2)];
      paths.push({ pts: fork(c, { x: c.x + rand(-60, 60), y: c.y + rand(20, 70) }, 16), w: 0.25 });
    }
    return { paths, at: { x: from.x, y: Math.max(40, from.y) }, age: 0 };
  }
  function strike(p: Point) {
    bolts.push(bolt({ x: p.x + rand(-80, 80), y: -10 }, p, 74), { paths: [{ pts: fork(p, { x, y }, 44), w: 0.4 }], at: p, age: 0.1 });
    flash = 1; echo.add(p.x, p.y, "200,225,255"); env.sfx.thunder();
  }
  function setStage(n: number) {
    stage = (n + STAGES.length) % STAGES.length; mix = 0; env.emit({ line: STAGES[stage], pick: String(stage) }); env.sfx.whoosh();
    if (stage === 3) { flash = 1; env.sfx.thunder(); }
  }
  const script = cues([[0.1, () => setStage(0)], [1.4, () => strike(at(0.76, 0.42))], [2.9, () => setStage(1)], [5.2, () => setStage(2)], [7.6, () => setStage(3)], [8, () => strike(at(0.2, 0.5))], [9.4, () => strike(at(0.8, 0.62))]]);

  /** The valley from the game, breathing forward and sliding against the glider's lean. */
  function land(g: CanvasRenderingContext2D, t: number, lean: number) {
    fill(g, valley, f);
    if (!ready(valley)) return;
    const r = place(f, 540, 960), z = 1.1 + 0.045 * Math.sin(t * 0.21);
    g.drawImage(valley, r.x + (r.w - r.w * z) / 2 - lean * 0.45, r.y + (r.h - r.h * z) * 0.55, r.w * z, r.h * z);
  }

  return {
    layout(next) { f = next; if (!placed && f.art.w) { const p = at(0.5, 0.66); x = tx = p.x; y = ty = p.y; placed = true; } },
    draw(g, t, dt) {
      flying -= dt; flash = Math.max(0, flash - dt * 2.4); mix = Math.min(1, mix + dt * 1.6);
      const { W, H, art } = f;
      if (flying <= 0) { const p = at(0.5 + Math.sin(t * 0.7) * 0.18, 0.66 + Math.sin(t * 1.3) * 0.07); tx = p.x; ty = p.y; }
      const px = x; x += (tx - x) * Math.min(1, dt * 4.5); y += (ty - y) * Math.min(1, dt * 4.5);
      const bank = clamp((x - px) / Math.max(dt, 0.001) / 560, -0.55, 0.55);
      const lean = (x - W / 2) * 0.12;

      land(g, t, lean);
      if (stage === 0 || stage === 3) {
        // The supercell closing over the valley.
        const lid = g.createLinearGradient(0, 0, 0, H * 0.55); lid.addColorStop(0, stage ? "rgba(20,14,62,.86)" : "rgba(9,14,32,.72)"); lid.addColorStop(1, "rgba(16,24,46,0)");
        g.fillStyle = lid; g.fillRect(0, 0, W, H * 0.55);
        for (const c of clouds) {
          c.x = (c.x + c.v * dt * (stage ? 6 : 1)) % 1.5;
          g.globalAlpha = c.lit ? 0.7 : 0.92;
          g.drawImage(c.lit ? bright : storm, c.x * W - c.w * 0.8 - lean * c.v * 30, c.y * H - c.w * 0.3, c.w, c.w * 0.67);
        }
        g.globalAlpha = 1;
        // Mist pouring down the canyon walls toward the viewer.
        for (let i = 0; i < 8; i++) for (const d of [0, 1]) {
          const q = (i / 8 + t * (stage ? 0.3 : 0.055)) % 1, w = 60 + q * 240;
          g.globalAlpha = 0.2 * Math.sin(q * Math.PI);
          g.drawImage(bright, d ? W - w * 0.45 + q * 60 - lean * q : -w * 0.55 - q * 60 - lean * q, art.y + art.h * (0.2 + q * 0.85), w, w * 0.69);
        }
        g.globalAlpha = 1;
      }
      if (stage === 1) {
        g.fillStyle = `rgba(6,70,86,${0.62 * mix})`; g.fillRect(0, 0, W, H);
        for (const m of motes) {
          m.y -= m.v * dt * 0.5; if (m.y < -0.15) m.y = 1.15;
          const bx = m.x * W + Math.sin(t + m.p) * 14 - lean * m.v * 3, by = m.y * H, r = m.r;
          // Each drop holds the valley upside down.
          g.save(); g.beginPath(); g.arc(bx, by, r, 0, TAU); g.clip();
          if (ready(valley)) { g.translate(bx, by); g.scale(-1, -1); g.drawImage(valley, -r * 1.6, -r * 2.6, r * 3.2, r * 5.6); }
          g.restore();
          const q = g.createRadialGradient(bx - r * 0.35, by - r * 0.35, 1, bx, by, r); q.addColorStop(0, "rgba(255,255,255,.45)"); q.addColorStop(0.3, "rgba(150,235,235,.04)"); q.addColorStop(0.82, "rgba(160,240,240,.14)"); q.addColorStop(1, "rgba(225,255,252,.85)");
          g.fillStyle = q; g.beginPath(); g.arc(bx, by, r, 0, TAU); g.fill();
        }
      }
      if (stage === 2) {
        g.fillStyle = `rgba(16,8,40,${0.82 * mix})`; g.fillRect(0, 0, W, H);
        for (const m of motes) {
          m.y = (m.y + m.v * dt * 0.3) % 1.15;
          const bx = m.x * W - lean * m.v * 3, by = m.y * H, a = t * m.v * 4 + m.p, r = m.r * 0.55;
          const ball = (cx: number, cy: number, rr: number, hi: string, lo: string) => { const q = g.createRadialGradient(cx - rr * 0.35, cy - rr * 0.4, 0, cx, cy, rr); q.addColorStop(0, hi); q.addColorStop(0.75, lo); q.addColorStop(1, "rgba(20,8,48,.9)"); g.fillStyle = q; g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.fill(); };
          g.shadowColor = "rgba(150,130,255,.8)"; g.shadowBlur = 16;
          ball(bx, by, r, "#ffc2b0", "#d63a55");
          g.shadowBlur = 0;
          for (const d of [-0.91, 0.91]) ball(bx + Math.cos(a + d) * r * 1.25, by + Math.sin(a + d) * r * 1.25, r * 0.55, "#ffffff", "#8fa0e8");
        }
      }
      if (stage === 3 && Math.random() < dt * 9) bolts.push({ ...bolt({ x: rand(0, W), y: -10 }, { x: x + rand(-90, 90), y: y + rand(-30, 160) }, 80), age: 0.14 });

      const speed = stage === 3 ? 2.6 : 1;
      for (const near of [false, true]) {
        g.strokeStyle = near ? "rgba(225,240,255,.5)" : "rgba(195,215,245,.26)"; g.lineWidth = near ? 1.8 : 0.8; g.beginPath();
        for (const r of rain) {
          if (r.near !== near) continue;
          const v = r.v * speed * (near ? 1.7 : 1);
          r.y = (r.y + v * dt) % 1; r.x = (r.x - 0.2 * dt + 1) % 1; g.moveTo(r.x * W, r.y * H); g.lineTo(r.x * W - 8 * v, r.y * H + 24 * v);
        }
        g.stroke();
      }
      // Wind in long curling ribbons.
      for (let i = 0; i < 6; i++) {
        const q = (t * (0.11 + i * 0.012) + i * 0.173) % 1, wy = art.y + art.h * ((i * 0.31) % 1), wx = (1.3 - q * 1.6) * W;
        const line = g.createLinearGradient(wx, 0, wx + 170, 0); line.addColorStop(0, "rgba(255,246,228,0)"); line.addColorStop(0.35, `rgba(255,246,228,${0.45 * Math.sin(q * Math.PI)})`); line.addColorStop(1, "rgba(255,246,228,0)");
        g.strokeStyle = line; g.lineWidth = 1.4; g.beginPath(); g.moveTo(wx, wy); g.bezierCurveTo(wx + 50, wy - 18, wx + 110, wy + 20, wx + 170, wy - 6); g.stroke();
      }

      bolts = bolts.filter((b) => (b.age += dt) < 0.6);
      g.save(); g.globalCompositeOperation = "lighter"; g.lineCap = "round";
      for (const b of bolts) {
        const a = (1 - b.age / 0.6) * (b.age % 0.14 < 0.09 ? 1 : 0.4);
        const glow = g.createRadialGradient(b.at.x, b.at.y, 0, b.at.x, b.at.y, 170); glow.addColorStop(0, `rgba(150,170,255,${a * 0.5})`); glow.addColorStop(1, "rgba(150,170,255,0)");
        g.fillStyle = glow; g.fillRect(b.at.x - 170, b.at.y - 170, 340, 340);
        for (const path of b.paths) for (const [w, c] of [[16, `rgba(90,110,255,${a * 0.2})`], [6, `rgba(150,190,255,${a * 0.5})`], [2.2, `rgba(255,255,255,${a})`]] as const) {
          g.strokeStyle = c; g.lineWidth = w * path.w; g.beginPath(); path.pts.forEach((p, k) => (k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
        }
      }
      g.restore();
      if (flash > 0) { g.fillStyle = `rgba(215,228,255,${flash * flash * 0.34})`; g.fillRect(0, 0, W, H); }

      const k = clamp(art.w / 390, 0.72, 1.2), gw = 214 * k, gh = gw * (208 / 476);
      wake.push({ x, y }); if (wake.length > 24) wake.shift();
      for (const d of [-0.49, 0.49]) for (let i = 1; i < wake.length; i++) {
        const back = (wake.length - i) * 3.4, n = i / wake.length;
        g.strokeStyle = stage === 3 ? `rgba(190,220,255,${n * 0.85})` : `rgba(255,248,235,${n * 0.55})`; g.lineWidth = 0.6 + n * 2;
        g.beginPath(); g.moveTo(wake[i - 1].x + d * gw, wake[i - 1].y + back + 3.4); g.lineTo(wake[i].x + d * gw, wake[i].y + back); g.stroke();
      }
      g.save(); g.translate(x, y); g.rotate(bank + Math.sin(t * 2.2) * 0.03);
      // Its shadow and a warm rim so the orange reads against any weather.
      g.shadowColor = stage === 3 || flash > 0.2 ? "rgba(190,220,255,.95)" : "rgba(255,130,50,.6)"; g.shadowBlur = 26;
      if (ready(wing)) g.drawImage(wing, -gw / 2, -gh * 0.45, gw, gh);
      g.restore();
      echo.draw(g, dt);
    },
    down(p) { flying = 3; tx = p.x; ty = p.y - 36; strike({ x: p.x + rand(-20, 20), y: p.y - 90 }); },
    move(p, held) { if (held) { flying = 3; tx = p.x; ty = p.y - 36; } },
    key(k) {
      const step: Record<string, [number, number]> = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] };
      if (step[k]) { flying = 4; tx = clamp(tx + step[k][0], f.art.x + 60, f.art.x + f.art.w - 60); ty = clamp(ty + step[k][1], f.art.y + 40, f.art.y + f.art.h - 50); return true; }
      if (k === "Enter" || k === " ") { strike({ x, y: y - 40 }); return true; }
      return false;
    },
    act(id) { if (id === "strike") strike({ x: x + rand(-60, 60), y: y - 60 }); if (id === "dive") setStage(stage + 1); },
    demo: script,
  };
}
