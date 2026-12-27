import { livingSky } from "./backdrop";
import { clamp, cues, lerp, rand, TAU, type Env, type Frame, type Point, type Scene } from "./types";

/*
 * Alfie, drawn with the shapes of the app's Wardrobe.kt. A demo only: nothing here reads a phone or sends anything.
 * The names and counts in what he says are made-up examples.
 */
type Outfit = { paint: [string, string]; hat?: "Pirate" | "Wizard" | "Cowboy" | "Crown" | "Chef"; specs?: "Patch" | "Mustache" | "Round"; neck?: "Chain" | "Cloak" | "Bandana" | "Cape" };
export const OUTFITS: Record<string, Outfit> = {
  plain: { paint: ["#8E7CFF", "#4FC3F7"] },
  pirate: { paint: ["#FF8A3D", "#D7263D"], hat: "Pirate", specs: "Patch", neck: "Chain" },
  wizard: { paint: ["#B44DFF", "#2B1B7A"], hat: "Wizard", neck: "Cloak" },
  cowboy: { paint: ["#FFB347", "#FF5F7E"], hat: "Cowboy", neck: "Bandana" },
  royal: { paint: ["#FFE27A", "#E09A1B"], hat: "Crown", neck: "Cape" },
  chef: { paint: ["#FFB347", "#FF5F7E"], hat: "Chef", specs: "Mustache", neck: "Bandana" },
};

function dressed(g: CanvasRenderingContext2D, d: number, o: Outfit, t: number, happy: boolean, talk: boolean) {
  const fill = (c: string | CanvasGradient) => { g.fillStyle = c; g.fill(); };
  const line = (c: string, w: number) => { g.strokeStyle = c; g.lineWidth = w * d; g.stroke(); };
  const circ = (x: number, y: number, r: number) => { g.beginPath(); g.arc(x * d, y * d, r * d, 0, TAU); };
  const oval = (x: number, y: number, rx: number, ry: number) => { g.beginPath(); g.ellipse(x * d, y * d, rx * d, ry * d, 0, 0, TAU); };
  const path = (spec: string) => {
    g.beginPath();
    for (const part of spec.match(/[MLQCZ][^MLQCZ]*/g)!) {
      const v = part.slice(1).trim().split(/[ ,]+/).map((n) => Number(n) * d);
      if (part[0] === "M") g.moveTo(v[0], v[1]); else if (part[0] === "L") g.lineTo(v[0], v[1]);
      else if (part[0] === "Q") g.quadraticCurveTo(v[0], v[1], v[2], v[3]);
      else if (part[0] === "C") g.bezierCurveTo(v[0], v[1], v[2], v[3], v[4], v[5]); else g.closePath();
    }
  };
  const grad = (a: string, b: string, y0: number, y1: number) => { const q = g.createLinearGradient(0, y0 * d, 0, y1 * d); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  g.lineCap = "round"; g.lineJoin = "round";

  if (o.neck === "Cape" || o.neck === "Cloak") {
    const [a, b] = o.neck === "Cape" ? ["#FF4B5C", "#A3122B"] : ["#6B4DFF", "#1B1147"];
    path("M-.34 .02 Q-.47 .28 -.5 .49 Q-.375 .42 -.25 .49 Q-.125 .42 0 .49 Q.125 .42 .25 .49 Q.375 .42 .5 .49 Q.47 .28 .34 .02 Z"); fill(grad(a, b, 0, 0.5));
  }
  // An obsidian sphere in a soft gel of light, violet above and blue below, with white pill eyes.
  const gel = (r: number, wob: number) => {
    g.beginPath();
    for (let i = 0; i <= 64; i++) {
      const q = (i / 64) * TAU, rr = r * (1 + wob * (Math.sin(q * 3 + t * 1.7) * 0.55 + Math.sin(q * 5 - t * 2.3) * 0.45));
      if (i) g.lineTo(Math.cos(q) * rr * d, Math.sin(q) * rr * d); else g.moveTo(Math.cos(q) * rr * d, Math.sin(q) * rr * d);
    }
  };
  const body = g.createLinearGradient(-d * 0.25, -d * 0.4, d * 0.2, d * 0.4); body.addColorStop(0, o.paint[0]); body.addColorStop(1, o.paint[1]);
  gel(0.405, 0.034); fill(body);
  g.save(); gel(0.405, 0.034); g.clip(); g.shadowColor = "rgba(255,255,255,.75)"; g.shadowBlur = d * 0.07; gel(0.422, 0.034); line("rgba(255,255,255,.5)", 0.022); g.restore();
  const core = g.createRadialGradient(-d * 0.1, -d * 0.14, 0, 0, 0, d * 0.33); core.addColorStop(0, "#242b48"); core.addColorStop(0.55, "#0e1222"); core.addColorStop(1, "#05070d");
  circ(0, 0, 0.318); g.shadowColor = "rgba(10,12,30,.9)"; g.shadowBlur = d * 0.05; fill(core); g.shadowBlur = 0; line("rgba(159,184,255,.55)", 0.008);
  // Gloss: a long curved highlight, a small one, and light bounced off the gel below.
  g.beginPath(); g.arc(0, 0, 0.268 * d, Math.PI * 1.08, Math.PI * 1.44); line("rgba(255,255,255,.34)", 0.038);
  g.beginPath(); g.arc(0, 0, 0.268 * d, Math.PI * 1.51, Math.PI * 1.57); line("rgba(255,255,255,.26)", 0.03);
  g.beginPath(); g.arc(0, 0, 0.29 * d, Math.PI * 0.18, Math.PI * 0.82); line("rgba(120,200,255,.3)", 0.02);
  const blink = t % 2.6 < 0.11 ? 0.15 : 1;
  g.shadowColor = "rgba(210,225,255,.85)"; g.shadowBlur = d * 0.035;
  for (const k of [-1, 1]) {
    if (happy) { g.beginPath(); g.arc(k * 0.105 * d, -0.01 * d, 0.055 * d, Math.PI * 1.12, Math.PI * 1.88); line("#fff", 0.036); continue; }
    const eh = 0.158 * blink;
    g.beginPath(); g.roundRect((k * 0.105 - 0.05) * d, (-0.05 - eh / 2) * d, 0.1 * d, eh * d, 0.05 * d); fill("#fff");
  }
  if (talk) { oval(0, 0.125, 0.036, 0.014 + 0.032 * Math.abs(Math.sin(t * 15))); fill("#fff"); }
  else { path("M-.052 .098 Q0 .165 .052 .098"); line("#fff", 0.026); }
  g.shadowBlur = 0;
  const band = (c: string, w: number) => { g.beginPath(); g.ellipse(0, -0.02 * d, 0.39 * d, 0.38 * d, 0, (38 * Math.PI) / 180, (142 * Math.PI) / 180); line(c, w); };
  if (o.neck === "Bandana") { path("M-.3 .29 Q0 .39 .3 .29 L0 .48 Z"); fill("#E5394F"); line("#11151F", 0.012); }
  if (o.neck === "Chain") { band("#FFC857", 0.035); circ(0, 0.385, 0.045); fill("#FFC857"); }
  if (o.neck === "Cape" || o.neck === "Cloak") { band(o.neck === "Cape" ? "#E5394F" : "#6B4DFF", 0.05); circ(0, 0.34, 0.035); fill("#FFC857"); }
  if (o.specs === "Patch") { path("M-.36 -.24 L.38 .005"); line("#3A2A22", 0.025); oval(0.105, -0.05, 0.08, 0.1); fill("#3A2A22"); line("#6B5245", 0.014); }
  if (o.specs === "Mustache") for (const k of [-1, 1]) { path(`M0 .07 Q${k * 0.09} .035 ${k * 0.14} .1 Q${k * 0.18} .115 ${k * 0.19} .055 Q${k * 0.2} .155 ${k * 0.1} .145 Q${k * 0.03} .14 0 .105 Z`); fill("#B9743C"); }
  if (!o.hat) return;
  g.translate(0, -0.31 * d);
  const shape = (s: CanvasGradient) => { fill(s); line("rgba(17,21,31,.75)", 0.012); };
  const fade = (a: string, b: string) => grad(a, b, -0.19, 0.06);
  if (o.hat === "Pirate") {
    path("M-.37 .05 Q-.26 -.05 -.2 -.12 Q0 -.23 .2 -.12 Q.26 -.05 .37 .05 Q0 -.03 -.37 .05 Z"); shape(fade("#454B61", "#1A1E2C"));
    path("M-.35 .045 Q0 -.04 .35 .045"); line("#FFC857", 0.018); path("M-.055 -.055 L.055 -.03 M.055 -.055 L-.055 -.03"); line("#fff", 0.016); circ(0, -0.095, 0.042); fill("#fff");
  }
  if (o.hat === "Wizard") {
    path("M-.2 .02 Q-.09 -.12 -.02 -.18 Q.12 -.19 .16 -.12 Q.09 -.13 .09 -.1 L.2 .02 Z"); shape(fade("#7A5CFF", "#2B1B7A"));
    path("M-.36 .05 Q0 -.05 .36 .05 Q0 .1 -.36 .05 Z"); shape(fade("#6B4DFF", "#3A2699")); circ(-0.05, -0.06, 0.022); fill("#FFC857"); circ(0.07, -0.03, 0.014); fill("#FFC857");
  }
  if (o.hat === "Cowboy") {
    path("M-.18 .01 C-.19 -.2 -.08 -.19 0 -.13 C.08 -.19 .19 -.2 .18 .01 Z"); shape(fade("#D79A5B", "#9A5F2A"));
    path("M-.44 -.075 Q-.36 .03 0 0 Q.36 .03 .44 -.075 Q.36 .09 0 .065 Q-.36 .09 -.44 -.075 Z"); shape(fade("#C98A4B", "#8A5222"));
  }
  if (o.hat === "Crown") {
    path("M-.21 .03 L-.25 -.13 L-.115 -.05 L0 -.175 L.115 -.05 L.25 -.13 L.21 .03 Z"); shape(fade("#FFF0A3", "#F0A91F"));
    for (const [x, c] of [[-0.12, "#4FC3F7"], [0, "#FF4B5C"], [0.12, "#7DF3C0"]] as const) { circ(x, -0.005, 0.022); fill(c); }
  }
  if (o.hat === "Chef") { for (const [x, y] of [[-0.12, -0.085], [0.12, -0.085], [0, -0.1]] as const) { circ(x, y, 0.09); fill("#fff"); } g.fillStyle = "#fff"; g.fillRect(-0.18 * d, -0.085 * d, 0.36 * d, 0.13 * d); }
}

export function alfieScene(env: Env, host: HTMLElement, reduced: boolean): Scene {
  const sky = livingSky(host, reduced);
  let f: Frame = { W: 0, H: 0, art: { x: 0, y: 0, w: 0, h: 0 } };
  let outfit = "plain", clock = 0, talkUntil = 0, happyUntil = 0, hop = 0, awake = 0, lift = 0, card: "none" | "draft" | "sent" = "none";
  const bits = new Set<{ x: number; y: number; vx: number; vy: number; c: string; life: number }>();

  const say = (line: string, seconds = 2.6) => { env.emit({ line }); talkUntil = clock + seconds; };
  const size = () => Math.min(f.art.w * 0.62, f.art.h * 0.66, 340);
  const centre = () => ({ x: f.art.x + f.art.w / 2, y: f.art.y + f.art.h * 0.55 });
  function burst(colors = ["#7df3e6", "#b9adff", "#ffd166", "#ff9ec4"]) {
    const c = centre();
    for (let i = 0; i < 34; i++) { const a = rand(0, TAU), v = rand(60, 250); bits.add({ x: c.x, y: c.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, c: colors[i % colors.length], life: rand(0.6, 1.4) }); }
  }
  function setCard(c: typeof card) { card = c; env.emit({ card: c }); }

  const act: NonNullable<Scene["act"]> = (id) => {
    if (id === "pickup") { awake = 1; hop = 1; setCard("none"); say("Mom needs you. The other 5 can wait."); env.sfx.chime(587); }
    else if (id === "who") { awake = 1; hop = 0.6; setCard("none"); say("Just Mom. Dinner is at 7, and she asked if you're coming."); env.sfx.chime(698); }
    else if (id === "send") { awake = 1; setCard("draft"); say("Drafted it. Have a look first."); env.sfx.whoosh(); }
    else if (id === "press") { if (card !== "draft") return; setCard("sent"); happyUntil = clock + 3; hop = 1; burst(); say("Demo only: nothing left this page."); env.sfx.chime(880); }
    else if (id === "cancel") { setCard("none"); say("Put away. Nothing was sent."); }
    else if (id in OUTFITS) {
      outfit = id; hop = 1; awake = 1; setCard("none"); env.emit({ pick: id }); burst(OUTFITS[id].paint.concat("#fff"));
      say(id === "pirate" ? "Arr! Pirate it is." : id === "plain" ? "Back to just me." : `Looking sharp: ${id}.`); env.sfx.whoosh(); env.sfx.chime(784);
    }
  };

  const script = cues([
    [0.8, () => act("pickup")], [3.6, () => act("who")], [6.4, () => act("send")], [8.6, () => act("press")], [10.4, () => act("pirate")],
  ]);

  return {
    layout(next) { f = next; },
    draw(g, t, dt) {
      clock = t; hop = Math.max(0, hop - dt * 1.8); lift += ((awake ? 1 : 0) - lift) * Math.min(1, dt * 4);
      const { W, H } = f, c = centre(), d = size();
      sky.draw(g, f, t, 0.24);
      const glow = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, d * 1.15);
      glow.addColorStop(0, `rgba(116,120,255,${lerp(0.42, 0.66, lift)})`); glow.addColorStop(0.45, "rgba(92,155,255,.2)"); glow.addColorStop(1, "rgba(62,230,196,0)");
      g.fillStyle = glow; g.fillRect(0, 0, W, H);
      // Motes of light circling him.
      for (let i = 0; i < 14; i++) {
        const a = t * (0.14 + (i % 4) * 0.05) + i * 0.9, rx = d * (0.6 + (i % 5) * 0.09), px = c.x + Math.cos(a) * rx, py = c.y + Math.sin(a) * rx * 0.34 + ((i % 3) - 1) * d * 0.13;
        const m = g.createRadialGradient(px, py, 0, px, py, 9); m.addColorStop(0, i % 2 ? "rgba(190,170,255,.95)" : "rgba(130,225,255,.95)"); m.addColorStop(1, "rgba(130,200,255,0)");
        g.fillStyle = m; g.fillRect(px - 9, py - 9, 18, 18);
      }
      for (let i = 0; i < 3; i++) {
        g.strokeStyle = `rgba(185,173,255,${0.16 - i * 0.04})`; g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(c.x, c.y + d * 0.4, d * (0.5 + i * 0.16), d * (0.09 + i * 0.03), 0, 0, TAU); g.stroke();
      }
      const bounce = Math.abs(Math.sin(hop * Math.PI * 2)) * d * 0.09 * hop;
      g.save(); g.translate(c.x, c.y + Math.sin(t * 1.8) * 5 - bounce);
      g.scale(1 + Math.sin(t * 1.8) * 0.012, 1 - Math.sin(t * 1.8) * 0.012);
      g.shadowColor = "rgba(120,130,255,.6)"; g.shadowBlur = 40;
      dressed(g, d, OUTFITS[outfit], t, clock < happyUntil, clock < talkUntil);
      g.restore();
      for (const b of bits) {
        if ((b.life -= dt) <= 0) { bits.delete(b); continue; }
        b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 220 * dt;
        g.globalAlpha = clamp(b.life * 2, 0, 1); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, 3.5, 0, TAU); g.fill(); g.globalAlpha = 1;
      }
    },
    down(p: Point) {
      const c = centre();
      if (Math.hypot(p.x - c.x, p.y - c.y) < size() * 0.55) { hop = 1; happyUntil = clock + 1.4; burst(); env.sfx.chime(rand(600, 900)); say("Hi! Pick a prompt and watch."); }
      else { bits.add({ x: p.x, y: p.y, vx: rand(-30, 30), vy: -60, c: "#7df3e6", life: 1 }); env.sfx.drip(); }
    },
    key(k) { if (k === "Enter" || k === " ") { act("pickup"); return true; } return false; },
    act,
    dispose: sky.dispose,
    demo: script,
  };
}
