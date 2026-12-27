import { cues, rand, rings, TAU, type Env, type Frame, type Point, type Scene } from "./types";

const GAP = 96;

/** Chapter 7: a checkout belt. Tap the groceries to scan them into the bag. */
export function arcadeScene(env: Env): Scene {
  let f: Frame = { W: 0, H: 0, art: { x: 0, y: 0, w: 0, h: 0 } };
  let scanned = 0, roll = 0, squash = 0;
  type Item = { x: number; kind: number; fly: number; from: Point | null };
  let items: Item[] = [];
  const beams = rings();

  const beltY = () => f.art.y + f.art.h * 0.52;
  const size = () => Math.min(66, f.art.w * 0.17, f.art.h * 0.2);
  const bag = () => ({ x: f.art.x + f.art.w / 2, y: f.art.y + f.art.h * 0.86 });

  function fill() { items = Array.from({ length: Math.ceil(f.W / GAP) + 2 }, (_, i) => ({ x: i * GAP, kind: i % 5, fly: 0, from: null })); }
  function grab(it: Item) {
    if (it.fly) return;
    it.fly = 0.001; it.from = { x: it.x - 60, y: beltY() - size() / 2 }; scanned++; beams.add(it.from.x, it.from.y, "255,90,90"); env.sfx.beep();
    env.emit({ line: `Scanned ${scanned}` });
  }
  const next = () => { const it = items.filter((i) => !i.fly && i.x > 90 && i.x < f.W - 10).sort((a, b) => b.x - a.x)[0]; if (it) grab(it); };
  const script = cues([1, 2.2, 3.4, 4.6, 5.8, 7, 8.2, 9.2].map((t) => [t, next] as [number, () => void]));

  function grocery(g: CanvasRenderingContext2D, kind: number, s: number) {
    g.lineWidth = 2; g.strokeStyle = "rgba(10,12,24,.55)";
    const done = () => { g.fill(); g.stroke(); };
    if (kind === 0) { g.fillStyle = "#ff5d5d"; g.beginPath(); g.arc(-s * 0.13, 0.02 * s, s * 0.3, 0, TAU); g.arc(s * 0.13, 0.02 * s, s * 0.3, 0, TAU); g.fill(); g.fillStyle = "#4fd88a"; g.beginPath(); g.ellipse(s * 0.14, -s * 0.36, s * 0.14, s * 0.07, -0.6, 0, TAU); g.fill(); g.fillStyle = "#6b4226"; g.fillRect(-2, -s * 0.42, 4, s * 0.18); }
    if (kind === 1) { g.fillStyle = "#f4f7ff"; g.beginPath(); g.moveTo(-s * 0.28, -s * 0.22); g.lineTo(0, -s * 0.5); g.lineTo(s * 0.28, -s * 0.22); g.lineTo(s * 0.28, s * 0.42); g.lineTo(-s * 0.28, s * 0.42); g.closePath(); done(); g.fillStyle = "#4fc3f7"; g.fillRect(-s * 0.28, -s * 0.02, s * 0.56, s * 0.24); }
    if (kind === 2) { g.fillStyle = "#e0a256"; g.beginPath(); g.roundRect(-s * 0.46, -s * 0.22, s * 0.92, s * 0.46, s * 0.22); done(); g.strokeStyle = "#a8672c"; g.lineWidth = 4; for (const k of [-0.22, 0, 0.22]) { g.beginPath(); g.moveTo(k * s - 6, -s * 0.16); g.lineTo(k * s + 6, s * 0.02); g.stroke(); } }
    if (kind === 3) { g.fillStyle = "#b9adff"; g.beginPath(); g.roundRect(-s * 0.3, -s * 0.36, s * 0.6, s * 0.76, 6); done(); g.fillStyle = "#ffd166"; g.fillRect(-s * 0.3, -s * 0.12, s * 0.6, s * 0.3); g.fillStyle = "#dfe4ff"; g.fillRect(-s * 0.3, -s * 0.36, s * 0.6, s * 0.08); }
    if (kind === 4) { g.strokeStyle = "#ffd94a"; g.lineCap = "round"; g.lineWidth = s * 0.22; g.beginPath(); g.arc(0, -s * 0.3, s * 0.48, Math.PI * 0.2, Math.PI * 0.8); g.stroke(); }
  }

  return {
    layout(n) { const first = !f.W; f = n; if (first && f.W) fill(); },
    draw(g, t, dt) {
      const { W, H } = f, y = beltY(), s = size(), b = bag();
      roll += dt * 46; squash = Math.max(0, squash - dt * 4);
      const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, "#0b0f22"); bg.addColorStop(1, "#14203c"); g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const glow = g.createRadialGradient(W / 2, y, 0, W / 2, y, W * 0.7); glow.addColorStop(0, "rgba(62,230,196,.2)"); glow.addColorStop(1, "rgba(62,230,196,0)"); g.fillStyle = glow; g.fillRect(0, 0, W, H);
      // Belt.
      g.fillStyle = "#1b2038"; g.fillRect(0, y, W, 30);
      g.fillStyle = "#333b63"; for (let x = -40 + (roll % 40); x < W; x += 40) g.fillRect(x, y + 4, 18, 22);
      g.fillStyle = "#9aa6d6"; g.fillRect(0, y - 2, W, 3); g.fillRect(0, y + 30, W, 3);
      // Scanner light.
      const beam = g.createLinearGradient(0, f.art.y, 0, y); beam.addColorStop(0, "rgba(255,80,80,0)"); beam.addColorStop(1, `rgba(255,80,80,${0.22 + 0.1 * Math.sin(t * 6)})`);
      g.fillStyle = beam; g.fillRect(W / 2 - 34, f.art.y + 10, 68, y - f.art.y - 10); g.fillStyle = "#ff5a5a"; g.fillRect(W / 2 - 38, y - 3, 76, 4);
      for (const it of items) {
        if (!it.fly) { it.x += dt * 46; if (it.x - 60 > W + 40) it.x = Math.min(0, ...items.filter((o) => o !== it).map((o) => o.x)) - GAP; g.save(); g.translate(it.x - 60, y - s * 0.44); grocery(g, it.kind, s); g.restore(); continue; }
        it.fly += dt * 1.8;
        const u = Math.min(1, it.fly), a = it.from!;
        g.save(); g.translate(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * 90); g.rotate(u * 5); g.scale(1 - u * 0.4, 1 - u * 0.4); grocery(g, it.kind, s); g.restore();
        if (it.fly >= 1) { it.fly = 0; it.from = null; it.x = Math.min(0, ...items.filter((o) => o !== it).map((o) => o.x)) - GAP; it.kind = (it.kind + 2) % 5; squash = 1; }
      }
      // The paper bag.
      const bw = s * 1.7, bh = s * 1.3;
      g.save(); g.translate(b.x, b.y); g.scale(1 + squash * 0.07, 1 - squash * 0.07);
      g.strokeStyle = "#c79a63"; g.lineWidth = 5; g.beginPath(); g.arc(0, -bh * 0.42, bw * 0.2, Math.PI, 0); g.stroke();
      g.fillStyle = "#d9ad74"; g.beginPath(); g.moveTo(-bw * 0.46, -bh * 0.42); g.lineTo(bw * 0.46, -bh * 0.42); g.lineTo(bw * 0.52, bh * 0.45); g.lineTo(-bw * 0.52, bh * 0.45); g.closePath(); g.fill();
      g.fillStyle = "#1a1426"; g.font = `700 ${s * 0.5}px ${env.font}`; g.textAlign = "center"; g.fillText(String(scanned), 0, bh * 0.14);
      g.restore();
      beams.draw(g, dt);
    },
    down(p) {
      const s = size(), hit = items.find((it) => !it.fly && Math.abs(it.x - 60 - p.x) < s * 0.75 && Math.abs(beltY() - s * 0.44 - p.y) < s);
      if (hit) grab(hit); else { beams.add(p.x, p.y); env.sfx.drip(); }
    },
    key(k) { if (k === "Enter" || k === " ") { next(); return true; } return false; },
    demo: script,
  };
}
