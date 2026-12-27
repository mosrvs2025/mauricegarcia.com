import { cloudSprite, ready } from "./backdrop";
import { clamp, cues, lerp, picture, rand, rings, TAU, type Env, type Frame, type Point, type Scene } from "./types";

// The dolphin's side view along its spine, snout (0) to tail (1): [s, how far the back stands, how far the belly hangs].
const SHAPE: [number, number, number][] = [
  [0.018, 1.6, 2.8], [0.05, 5.2, 5.8], [0.095, 6.6, 8], [0.128, 14, 10], [0.17, 20.5, 13], [0.25, 26, 20], [0.36, 30, 26], [0.46, 29.5, 27],
  [0.57, 24, 22], [0.68, 16, 15.5], [0.79, 9.5, 9.5], [0.89, 6, 5], [1, 4, 3.6],
];

/** The dolphin, about 230 units long, nose to the right. `beat` drives the tail, `arch` bows the whole back. */
export function drawDolphin(g: CanvasRenderingContext2D, beat: number, arch = 0) {
  const spine = (s: number) => ({ x: 114 - 224 * s, y: Math.sin(beat - s * 2.6) * 11 * s * s * s + arch * (Math.pow(s - 0.42, 2) * 92 - 8) });
  const slope = (s: number) => { const a = spine(Math.max(0, s - 0.02)), b = spine(Math.min(1, s + 0.02)); return Math.atan2(a.y - b.y, a.x - b.x); };
  const edge = (side: 1 | 2) => SHAPE.map((p) => { const c = spine(p[0]); return { x: c.x, y: c.y + (side === 1 ? -p[1] : p[2]) }; });
  const through = (pts: Point[]) => {
    for (let i = 1; i < pts.length - 1; i++) g.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
    g.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  };
  const body = () => { const top = edge(1), low = edge(2).reverse(); g.beginPath(); g.moveTo(top[0].x, top[0].y); through(top); g.lineTo(low[0].x, low[0].y); through(low); g.closePath(); };
  const on = (s: number, off: number, draw: () => void) => { const c = spine(s); g.save(); g.translate(c.x, c.y + off); g.rotate(slope(s)); draw(); g.restore(); };
  const fin = (a: string, b: string, y0: number, y1: number) => { const q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fill(); };

  // Far flipper, then the flukes, so the body covers their roots.
  on(0.31, 15, () => { g.beginPath(); g.moveTo(10, 0); g.bezierCurveTo(-2, 16, -12, 30, -34, 36); g.bezierCurveTo(-24, 24, -16, 12, -14, 2); g.closePath(); fin("#1d3a52", "#0f2336", 0, 36); });
  on(0.985, 0, () => {
    g.rotate(Math.sin(beat - 3.6) * 0.22);
    g.beginPath(); g.moveTo(8, -4); g.bezierCurveTo(-6, -7, -18, -16, -38, -31); g.bezierCurveTo(-30, -17, -24, -6, -19, 0);
    g.bezierCurveTo(-24, 7, -28, 15, -34, 27); g.bezierCurveTo(-17, 15, -6, 7, 8, 4); g.closePath(); fin("#35586f", "#122a40", -31, 27);
  });
  // Dorsal fin: tall, hooked back.
  on(0.47, -24, () => { g.beginPath(); g.moveTo(22, 2); g.bezierCurveTo(10, -18, -6, -36, -32, -38); g.bezierCurveTo(-17, -28, -13, -14, -20, 4); g.closePath(); fin("#1c3b56", "#41667f", -38, 4); });

  const skin = g.createLinearGradient(0, -34, 0, 30);
  skin.addColorStop(0, "#1e3d59"); skin.addColorStop(0.34, "#3f6782"); skin.addColorStop(0.56, "#86aabb"); skin.addColorStop(0.76, "#d3e4e8"); skin.addColorStop(1, "#8fb8c2");
  g.fillStyle = skin; body(); g.fill();
  g.save(); body(); g.clip();
  // The dark cape, dipping under the dorsal fin, and a pale blaze along the flank.
  const cape = SHAPE.map((p, i) => { const c = spine(p[0]); return { x: c.x, y: c.y - p[1] * (i > 5 && i < 9 ? 0.02 : 0.36) }; });
  g.beginPath(); g.moveTo(cape[0].x, cape[0].y - 60); g.lineTo(cape[0].x, cape[0].y); through(cape); g.lineTo(cape[cape.length - 1].x, -90); g.closePath();
  g.fillStyle = "rgba(17,40,62,.62)"; g.shadowColor = "rgba(17,40,62,.8)"; g.shadowBlur = 9; g.fill(); g.shadowBlur = 0;
  on(0.6, 2, () => { g.fillStyle = "rgba(190,214,222,.35)"; g.beginPath(); g.ellipse(0, 0, 38, 7, -0.1, 0, TAU); g.fill(); });
  // Wet highlights: a long specular streak and light bounced up from the sand.
  g.lineCap = "round";
  for (const [off, w, a, from, to] of [[0.66, 7, 0.2, 3, 10], [0.74, 2.2, 0.75, 4, 9]] as const) {
    g.strokeStyle = `rgba(222,248,255,${a})`; g.lineWidth = w; g.beginPath();
    for (let i = from; i <= to; i++) { const p = SHAPE[i], c = spine(p[0]), y = c.y - p[1] * off; if (i === from) g.moveTo(c.x, y); else g.lineTo(c.x, y); }
    g.stroke();
  }
  g.strokeStyle = "rgba(255,226,160,.5)"; g.lineWidth = 2.5; g.beginPath();
  for (let i = 3; i <= 9; i++) { const p = SHAPE[i], c = spine(p[0]); if (i === 3) g.moveTo(c.x, c.y + p[2] * 0.9); else g.lineTo(c.x, c.y + p[2] * 0.9); }
  g.stroke();
  g.restore();

  // Rostrum's mouth line, eye with its dark stripe, blowhole.
  const at = (s: number, dy: number) => { const c = spine(s); return [c.x, c.y + dy] as const; };
  g.strokeStyle = "#183449"; g.lineWidth = 1.5; g.lineCap = "round";
  g.beginPath(); g.moveTo(...at(0.022, 0.8)); g.quadraticCurveTo(...at(0.09, 1.8), ...at(0.185, 4.5)); g.stroke();
  g.strokeStyle = "rgba(14,32,50,.55)"; g.lineWidth = 3; g.beginPath(); g.moveTo(...at(0.13, -5)); g.quadraticCurveTo(...at(0.17, -4), ...at(0.2, -3)); g.stroke();
  g.fillStyle = "#050f1a"; g.beginPath(); g.ellipse(...at(0.205, -3), 3.6, 3, 0, 0, TAU); g.fill();
  g.fillStyle = "#fff"; g.beginPath(); g.arc(at(0.199, -4)[0], at(0.199, -4)[1], 1.1, 0, TAU); g.fill();
  g.fillStyle = "#102b42"; g.beginPath(); g.ellipse(...at(0.25, -25), 4, 1.6, -0.2, 0, TAU); g.fill();
  // Near flipper.
  on(0.3, 16, () => { g.beginPath(); g.moveTo(8, -3); g.bezierCurveTo(2, 14, -10, 32, -38, 40); g.bezierCurveTo(-28, 27, -22, 13, -18, -2); g.quadraticCurveTo(-6, -8, 8, -3); g.closePath(); fin("#4d7690", "#152f47", -4, 40); });
}

/** A tileable web of light, the way sun through ripples falls on sand. */
function causticTile() {
  const n = 192, c = document.createElement("canvas"); c.width = c.height = n;
  const g = c.getContext("2d")!, img = g.createImageData(n, n);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) {
    const u = (x / n) * TAU, v = (y / n) * TAU;
    const w = Math.sin(3 * u + 2 * Math.sin(2 * v)) + Math.sin(3 * v + 2 * Math.sin(3 * u + v)) + Math.sin(2 * (u + v) + Math.sin(3 * v));
    const light = Math.pow(Math.max(0, 1 - Math.abs(w) * 0.9), 3);
    img.data.set([225, 255, 220, light * 255], i);
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function echotideScene(env: Env): Scene {
  let f: Frame = { W: 0, H: 0, art: { x: 0, y: 0, w: 0, h: 0 } };
  let x = 0, y = 0, vx = 0, vy = 0, angle = 0, spin = 0, spun = 0, air = false, face = 1, placed = false, leaps = 0, clock = 0, ping = -10;
  let target: Point | null = null, press: Point | null = null, moved = 0;
  const N = 56;
  const h = new Float32Array(N), v = new Float32Array(N);
  const drops: { x: number; y: number; vx: number; vy: number; r: number; life: number }[] = [];
  const sonar = rings();
  const reef = picture("/showcase/echotide-reef.webp");
  const caustic = causticTile();
  const cloud = cloudSprite("255,236,214", "96,140,186");
  const fish = Array.from({ length: 34 }, (_, i) => ({ school: i % 3, dx: rand(-60, 60), dy: rand(-20, 20), s: rand(0.55, 1.1), p: rand(0, TAU) }));
  const bubbles = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), r: rand(0.8, 3.6), v: rand(0.02, 0.09) }));

  const sea = () => f.art.y + f.art.h * 0.36;
  const scale = () => clamp(f.art.w / 440, 0.66, 1.3);
  const surface = (px: number, t: number) => {
    const u = clamp(px / f.W, 0, 1) * (N - 1), i = Math.min(N - 2, Math.floor(u)), k = u - i;
    return sea() + h[i] * (1 - k) + h[i + 1] * k + Math.sin(px * 0.022 + t * 1.7) * 4 + Math.sin(px * 0.047 - t * 2.3) * 2.2 + Math.sin(px * 0.11 + t * 3.1);
  };
  function splash(px: number, force: number) {
    const i = clamp(Math.round((px / f.W) * (N - 1)), 1, N - 2);
    v[i] += force; v[i - 1] += force * 0.6; v[i + 1] += force * 0.6;
    for (let k = 0; k < 70; k++) drops.push({ x: px + rand(-30, 30), y: sea(), vx: rand(-170, 170), vy: rand(-430, -60), r: rand(0.8, 3.4), life: rand(0.5, 1.4) });
    for (let k = 0; k < 18; k++) bubbles[k] = { x: (px + rand(-40, 40)) / f.W, y: rand(0.02, 0.22), r: rand(1, 4.5), v: rand(0.06, 0.14) };
    if (drops.length > 300) drops.splice(0, drops.length - 300);
    env.sfx.splash();
  }
  function leap(dirX: number, apex: number, flip: boolean) {
    if (air) { if (!spin) { spin = TAU * 1.7 * -face; env.sfx.whoosh(); } return; }
    if (Math.abs(dirX) > 0.05) face = dirX > 0 ? 1 : -1;
    const top = clamp(apex, f.art.y + 60, sea() - 50);
    y = Math.max(y, sea() + 1); vy = -Math.sqrt(2 * 720 * Math.max(70, y - top)); vx = clamp(dirX, -1, 1) * 150 + face * 40;
    air = true; spun = 0; spin = flip ? (TAU / ((-2 * vy) / 720)) * -face : 0; leaps++; target = null;
    env.sfx.whoosh(); env.emit({ line: flip ? `Flip! Leaps: ${leaps}` : `Leaps: ${leaps}` });
  }
  function ringOut() { ping = clock; for (let i = 0; i < 3; i++) sonar.add(x + i * 6 * face, y, i ? "126,243,230" : "255,255,255"); env.sfx.chime(880); env.emit({ line: "Sonar: the reef answers" }); }

  const at = (px: number, py: number) => ({ x: f.art.x + f.art.w * px, y: f.art.y + f.art.h * py });
  const script = cues([
    [0.8, () => leap(0.5, at(0, 0.08).y, false)], [3.4, () => leap(-0.7, at(0, 0.03).y, true)], [5.6, ringOut],
    [6.6, () => leap(0.8, at(0, 0).y, true)], [9, () => leap(-0.4, at(0, 0.12).y, false)],
  ]);

  return {
    layout(next) {
      f = next;
      if (!placed && f.art.w) { x = f.art.x + f.art.w * 0.46; y = sea() + 80; placed = true; }
    },
    draw(g, t, dt) {
      clock = t;
      const { W, H, art } = f, s = sea(), k = scale();
      for (let pass = 0; pass < 2; pass++) for (let i = 1; i < N - 1; i++) v[i] += ((h[i - 1] + h[i + 1]) / 2 - h[i]) * 110 * dt - h[i] * 9 * dt;
      for (let i = 1; i < N - 1; i++) { v[i] *= 1 - 1.4 * dt; h[i] = clamp(h[i] + v[i] * dt, -50, 50); }

      // Above the water: evening sky, sun, drifting cloud and a hazy island.
      const sky = g.createLinearGradient(0, 0, 0, s); sky.addColorStop(0, "#06122e"); sky.addColorStop(0.45, "#174a7e"); sky.addColorStop(0.8, "#5fa9bd"); sky.addColorStop(1, "#ffd9a6");
      g.fillStyle = sky; g.fillRect(0, 0, W, s + 30);
      const sun = { x: W * 0.76, y: s - Math.min(64, art.h * 0.13) };
      const sg = g.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, 170); sg.addColorStop(0, "rgba(255,252,232,1)"); sg.addColorStop(0.09, "rgba(255,234,170,.95)"); sg.addColorStop(0.3, "rgba(255,190,120,.35)"); sg.addColorStop(1, "rgba(255,170,110,0)");
      g.fillStyle = sg; g.fillRect(sun.x - 170, sun.y - 170, 340, 340);
      for (let i = 0; i < 5; i++) { const w = 150 + (i % 3) * 70, px = ((i * 0.27 + t * 0.006 * (1 + (i % 2))) % 1.4) * (W + w) - w; g.globalAlpha = 0.6; g.drawImage(cloud, px, s - 190 + (i % 3) * 52, w, w * 0.56); }
      g.globalAlpha = 1;
      for (const [base, rise, c] of [[0.02, 40, "rgba(30,84,110,.85)"], [0.2, 22, "rgba(62,124,142,.6)"]] as const) {
        g.fillStyle = c; g.beginPath(); g.moveTo(-10, s + 10); g.bezierCurveTo(W * (base + 0.04), s - rise, W * (base + 0.1), s - rise * 0.4, W * (base + 0.14), s - rise * 0.8); g.bezierCurveTo(W * (base + 0.2), s - rise * 0.5, W * (base + 0.26), s - 4, W * (base + 0.34), s + 10); g.fill();
      }

      const water = () => { g.beginPath(); g.moveTo(0, H); for (let px = 0; px <= W + 6; px += 6) g.lineTo(px, surface(px, t)); g.lineTo(W, H); g.closePath(); };
      g.fillStyle = "#075270"; water(); g.fill();
      g.save(); water(); g.clip();
      // The game's own reef, its horizon set a third of the way down the water.
      if (ready(reef)) {
        const z = Math.max(W / 540, (H - s) / 760), sy = clamp(430 - (0.34 * (H - s)) / z, 0, 400);
        g.drawImage(reef, 0, sy, 540, 960 - sy, (W - 540 * z) / 2, s - 16, 540 * z, (960 - sy) * z);
      }
      const tint = g.createLinearGradient(0, s, 0, s + 190); tint.addColorStop(0, "rgba(60,235,215,.62)"); tint.addColorStop(0.25, "rgba(20,160,180,.3)"); tint.addColorStop(1, "rgba(10,110,140,0)");
      g.fillStyle = tint; g.fillRect(0, s - 30, W, 220);
      g.globalCompositeOperation = "lighter";
      for (let i = 0; i < 8; i++) {
        const px = (i / 8) * W * 1.25 + Math.sin(t * 0.4 + i * 2.1) * 34, w = 12 + (i % 3) * 18;
        const q = g.createLinearGradient(0, s, 0, s + (H - s) * 0.7); q.addColorStop(0, `rgba(180,255,235,${0.17 + 0.07 * Math.sin(t * 0.9 + i)})`); q.addColorStop(1, "rgba(180,255,235,0)");
        g.fillStyle = q; g.beginPath(); g.moveTo(px, s - 8); g.lineTo(px + w, s - 8); g.lineTo(px - 90 + w * 2.8, H); g.lineTo(px - 130, H); g.fill();
      }
      // Light moving on the sand, stretched flat so it lies down.
      const floor = s + (H - s) * 0.34;
      const net = g.createPattern(caustic, "repeat");
      if (net) for (const [speed, size, a] of [[14, 0.9, 0.3], [-9, 1.45, 0.2]] as const) {
        g.save(); g.globalAlpha = a; g.translate((t * speed) % (192 * size), floor); g.scale(size, size * 0.42);
        g.fillStyle = net; g.fillRect(-384, 0, (W + 768) / size, (H - floor) / (size * 0.42)); g.restore();
      }
      // Bright ripples on the underside of the surface.
      g.lineWidth = 2;
      for (let row = 0; row < 4; row++) { g.strokeStyle = `rgba(190,255,245,${0.3 - row * 0.06})`; g.beginPath(); for (let px = 0; px <= W; px += 9) { const py = surface(px, t - row * 0.35) + 9 + row * 11 + Math.sin(px * 0.075 + t * 2 + row * 2) * 4; if (px) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); }
      g.globalCompositeOperation = "source-over";
      // Three loose schools, far off and dim.
      for (const q of fish) {
        const way = q.school === 1 ? -1 : 1;
        const cx = (((t * (0.022 + q.school * 0.008) * way + q.school * 0.37) % 1.3) + 1.3) % 1.3 * (W + 160) - 120;
        const px = cx + q.dx + Math.sin(t * 1.3 + q.p) * 7, py = s + 70 + q.school * 58 + q.dy + Math.sin(t * 2 + q.p) * 4, z = q.s * 6.5;
        g.fillStyle = q.school === 2 ? "rgba(255,222,140,.6)" : "rgba(6,45,66,.55)";
        g.beginPath(); g.ellipse(px, py, z, z * 0.36, 0, 0, TAU); g.moveTo(px - z * 0.8 * way, py); g.lineTo(px - z * 1.65 * way, py - z * 0.48); g.lineTo(px - z * 1.65 * way, py + z * 0.48); g.fill();
      }
      for (const b of bubbles) {
        b.y -= b.v * dt; if (b.y < 0) { b.y = 0.75; b.x = Math.random(); }
        const px = b.x * W + Math.sin(t * 2 + b.v * 90) * 4, py = s + b.y * (H - s);
        g.strokeStyle = "rgba(215,255,250,.55)"; g.lineWidth = 0.9; g.beginPath(); g.arc(px, py, b.r, 0, TAU); g.stroke();
        g.fillStyle = "rgba(255,255,255,.8)"; g.fillRect(px - b.r * 0.45, py - b.r * 0.5, b.r * 0.4, b.r * 0.4);
      }
      // Sonar lights up points on the reef as the ring passes.
      const age = clock - ping;
      if (age < 2) for (let i = 0; i < 26; i++) {
        const px = ((i * 0.6180339) % 1) * W, py = s + 130 + ((i * 0.379) % 1) * (art.y + art.h - s - 130), d = Math.hypot(px - x, py - y);
        const lit = Math.max(0, 1 - Math.abs(age * 260 - d) / 90) * (1 - age / 2);
        if (lit > 0.03) { g.fillStyle = `rgba(150,255,235,${lit})`; g.beginPath(); g.arc(px, py, 2 + lit * 3, 0, TAU); g.fill(); }
      }
      g.restore();

      if (air) {
        vy += 720 * dt; x += vx * dt; y += vy * dt; spun += spin * dt;
        angle = Math.atan2(vy, vx * face) * face + spun;
        if (vy > 0 && y > surface(x, t) + 4) { air = false; splash(x, 260); sonar.add(x, surface(x, t), "220,255,250"); spin = 0; spun = 0; angle = Math.atan2(vy, vx * face) * face; vy *= 0.32; }
      } else {
        const home = target ?? { x: art.x + art.w * (0.5 + 0.12 * Math.sin(t * 0.55)), y: s + Math.min(92, art.h * 0.2) + Math.sin(t * 1.6) * 12 };
        const ax = (home.x - x) * 5, ay = (clamp(home.y, s + 40, art.y + art.h - 40) - y) * 6;
        vx += (ax - vx * 2.6) * dt; vy += (ay - vy * 3.4) * dt; x += vx * dt; y += vy * dt;
        if (Math.abs(vx) > 14) face = vx > 0 ? 1 : -1;
        const want = clamp(Math.atan2(vy, Math.max(80, Math.abs(vx))), -0.6, 0.6) * face;
        angle += Math.atan2(Math.sin(want - angle), Math.cos(want - angle)) * Math.min(1, dt * 6);
      }
      x = clamp(x, 120 * k, W - 120 * k);
      if (x <= 120 * k || x >= W - 120 * k) vx *= -0.6;
      // Its shadow on the sand below.
      if (!air) { g.fillStyle = "rgba(3,30,44,.24)"; g.beginPath(); g.ellipse(x, Math.min(art.y + art.h - 14, y + 120), 76 * k, 9 * k, 0, 0, TAU); g.fill(); }
      g.save(); g.translate(x, y); g.rotate(angle); g.scale(face * k, k);
      g.shadowColor = air ? "rgba(255,238,200,.55)" : "rgba(120,240,225,.4)"; g.shadowBlur = 18;
      // In the air the back bows over the top of the leap.
      drawDolphin(g, clock * (air ? 4.5 : 7), air ? lerp(0.55, 0.15, clamp(spun, 0, 1)) : 0);
      g.restore();

      // The bright lip of the wave and its foam.
      g.beginPath(); for (let px = 0; px <= W + 6; px += 6) { if (px) g.lineTo(px, surface(px, t)); else g.moveTo(px, surface(px, t)); }
      g.strokeStyle = "rgba(140,255,238,.22)"; g.lineWidth = 14; g.stroke(); g.strokeStyle = "rgba(190,255,246,.55)"; g.lineWidth = 5; g.stroke(); g.strokeStyle = "rgba(255,255,255,.95)"; g.lineWidth = 1.4; g.stroke();
      for (let i = 0; i < 40; i++) { const px = ((i * 0.618 + t * 0.012) % 1) * W; g.fillStyle = `rgba(255,255,255,${0.25 + 0.6 * Math.max(0, Math.sin(t * 2.4 + i * 1.7))})`; g.fillRect(px, surface(px, t) - 2, 2 + (i % 3), 1.6); }
      for (let i = drops.length - 1; i >= 0; i--) {
        const d = drops[i]; d.vy += 720 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
        if ((d.life -= dt) <= 0) { drops.splice(i, 1); continue; }
        g.strokeStyle = `rgba(225,255,252,${clamp(d.life * 1.6, 0, 1)})`; g.lineWidth = d.r; g.lineCap = "round";
        g.beginPath(); g.moveTo(d.x, d.y); g.lineTo(d.x - d.vx * 0.018, d.y - d.vy * 0.018); g.stroke();
      }
      sonar.draw(g, dt, 0.6);
    },
    down(p) { press = p; moved = 0; if (p.y > sea()) { target = p; sonar.add(p.x, p.y); env.sfx.drip(760); } },
    move(p, held) {
      if (!held || !press) return;
      moved = Math.max(moved, Math.hypot(p.x - press.x, p.y - press.y));
      if (p.y > sea() + 10 && !air) { target = p; const i = clamp(Math.round((p.x / f.W) * (N - 1)), 1, N - 2); if (p.y < sea() + 60) v[i] += 8; }
    },
    up(p) {
      if (!press) return;
      const dx = p.x - press.x, dy = p.y - press.y;
      if (p.y < sea()) leap(moved > 30 ? dx / 110 : (p.x - x) / 200, p.y - 20, Math.abs(dx) > 70 || (moved > 30 && dy < -110));
      else if (dy < -60) leap(dx / 110, p.y - 60, Math.abs(dx) > 60);
      press = null; target = null;
    },
    key(k) {
      if (k === "Enter" || k === " " || k === "ArrowUp") { leap(face * 0.4, f.art.y + 70, k === " "); return true; }
      if (k === "ArrowDown") { ringOut(); return true; }
      if (k === "ArrowLeft" || k === "ArrowRight") { leap(k === "ArrowLeft" ? -0.8 : 0.8, f.art.y + 80, true); return true; }
      return false;
    },
    act(id) { if (id === "leap") leap(face * 0.5, f.art.y + 74, false); if (id === "flip") leap(face * 0.6, f.art.y + 60, true); if (id === "sonar") ringOut(); },
    demo: script,
  };
}
