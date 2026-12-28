import { livingSky } from "./backdrop";
import { classifyGesture, noteAt, NOTES, SPELLS, type SpellKey } from "@/lib/showcase/reel";
import { clamp, cues, rand, rings, TAU, type Env, type Frame, type Point, type Scene } from "./types";

/** Chapter 3: Echo (a volume dial and air notes you drive with a drag; sideways works too, since a touch swipe up scrolls the page) and the watch's magic wand. */
export function echoScene(env: Env, host: HTMLElement, reduced: boolean): Scene {
  const sky = livingSky(host, reduced);
  let f: Frame = { W: 0, H: 0, art: { x: 0, y: 0, w: 0, h: 0 } };
  let mode: "volume" | "notes" | "wand" = "volume";
  let volume = 0.68, note = -1, clock = 0, spellAt = -10, spell: SpellKey | null = null, start: Point | null = null, startVolume = 0;
  let hand: Point | null = null, gesture: Point[] = [];
  const trail: (Point & { age: number })[] = [];
  const floating: (Point & { age: number; c: string })[] = [];
  const ripple = rings();
  const colors = ["#7df3e6", "#ffd166", "#ff9ec4", "#b9adff"];

  const dial = () => ({ x: f.art.x + f.art.w / 2, y: f.art.y + f.art.h * 0.5, r: Math.min(f.art.w * 0.34, f.art.h * 0.33, 170) });
  const report = () => env.emit({
    pick: mode,
    line: mode === "volume" ? `Volume ${Math.round(volume * 100)}%` : mode === "notes" ? (note < 0 ? "Play the air: drag across" : `Playing ${NOTES[note].name}`)
      : spell ? `${SPELLS.find((s) => s.key === spell)!.label}: ${SPELLS.find((s) => s.key === spell)!.action}` : "Flick, circle or tap to cast",
  });
  function setMode(m: typeof mode) { mode = m; note = -1; hand = null; report(); }

  function play(p: Point) {
    const i = noteAt((p.x - f.art.x) / f.art.w);
    if (i === note) return;
    note = i; env.sfx.note(NOTES[i].hz); floating.push({ x: p.x, y: p.y, age: 0, c: colors[i % 4] }); ripple.add(p.x, p.y, "255,209,102"); report();
  }
  function setVolume(v: number) {
    const next = clamp(v, 0, 1);
    if (Math.round(next * 100) === Math.round(volume * 100)) return;
    volume = next; env.sfx.tick(320 + volume * 900); report();
  }
  function cast(key: SpellKey) {
    spell = key; spellAt = clock; const d = dial(); ripple.add(d.x, d.y, "200,160,255"); env.sfx.whoosh(); env.sfx.chime(440 + SPELLS.findIndex((s) => s.key === key) * 70);
    if (key === "up") volume = clamp(volume + 0.1, 0, 1); if (key === "down") volume = clamp(volume - 0.1, 0, 1);
    for (let i = 0; i < 26; i++) floating.push({ x: d.x + Math.cos((i / 26) * TAU) * d.r, y: d.y + Math.sin((i / 26) * TAU) * d.r, age: rand(0, 0.5), c: "#d9c2ff" });
    report();
  }

  const at = (x: number, y: number) => ({ x: f.art.x + f.art.w * x, y: f.art.y + f.art.h * y });
  const script = cues([[0.1, () => setMode("volume")], [3.8, () => setMode("notes")], [7.6, () => setMode("wand")], [8.4, () => cast("circle_right")], [9.8, () => cast("right")], [11, () => cast("turn_right")]]);

  return {
    layout(next) { f = next; },
    draw(g, t, dt) {
      clock = t;
      const { W, H, art } = f, d = dial();
      sky.draw(g, f, t, mode === "notes" ? 0.46 : 0.3);
      const aura = g.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r * 2.4);
      aura.addColorStop(0, mode === "wand" ? "rgba(139,80,255,.42)" : "rgba(62,200,230,.26)"); aura.addColorStop(0.55, "rgba(12,14,34,.34)"); aura.addColorStop(1, "rgba(12,14,34,0)");
      g.fillStyle = aura; g.fillRect(0, 0, W, H);
      // Echo's sonar arcs, sent from the bottom of the phone and bent by the hand.
      const from = { x: W / 2, y: art.y + art.h + 30 };
      for (let i = 0; i < 11; i++) {
        const r = ((i + (t * 0.8) % 1) / 11) * art.h * 1.15;
        g.strokeStyle = `rgba(125,170,255,${0.22 * (1 - r / (art.h * 1.15))})`; g.lineWidth = 6;
        g.beginPath(); g.arc(from.x, from.y, r, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
      }
      if (mode === "notes") {
        const w = art.w / NOTES.length;
        for (let i = 0; i < NOTES.length; i++) {
          const x = art.x + i * w + 3, on = i === note;
          const q = g.createLinearGradient(0, art.y, 0, art.y + art.h); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(1, on ? "rgba(255,209,102,.55)" : "rgba(160,180,255,.14)");
          g.fillStyle = q; g.beginPath(); g.roundRect(x, art.y + 8, w - 6, art.h - 16, 14); g.fill();
          g.fillStyle = on ? "#ffd166" : "#c6d2ff"; g.font = `600 14px ${env.font}`; g.textAlign = "center"; g.fillText(NOTES[i].name, x + (w - 6) / 2, art.y + art.h - 22);
        }
        g.fillStyle = "#fff"; g.font = `700 ${Math.min(96, art.w * 0.22)}px ${env.font}`; g.textAlign = "center"; g.fillText(note < 0 ? "♪" : NOTES[note].name, d.x, d.y);
      } else {
        const glow = g.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r * 1.5); glow.addColorStop(0, mode === "wand" ? "rgba(190,130,255,.45)" : "rgba(120,150,255,.35)"); glow.addColorStop(1, "rgba(120,150,255,0)");
        g.fillStyle = glow; g.fillRect(d.x - d.r * 1.6, d.y - d.r * 1.6, d.r * 3.2, d.r * 3.2);
        g.lineCap = "round"; g.lineWidth = 14;
        g.strokeStyle = "rgba(255,255,255,.1)"; g.beginPath(); g.arc(d.x, d.y, d.r, Math.PI * 0.75, Math.PI * 2.25); g.stroke();
        g.textAlign = "center";
        if (mode === "volume") {
          g.strokeStyle = "#ffd166"; g.shadowColor = "#ffd166"; g.shadowBlur = 18;
          g.beginPath(); g.arc(d.x, d.y, d.r, Math.PI * 0.75, Math.PI * (0.75 + 1.5 * volume)); g.stroke(); g.shadowBlur = 0;
          for (let i = 0; i <= 30; i++) { const a = Math.PI * (0.75 + 1.5 * (i / 30)); g.strokeStyle = i / 30 <= volume ? "rgba(255,230,170,.9)" : "rgba(190,205,255,.25)"; g.lineWidth = 2; g.beginPath(); g.moveTo(d.x + Math.cos(a) * d.r * 0.8, d.y + Math.sin(a) * d.r * 0.8); g.lineTo(d.x + Math.cos(a) * d.r * 0.87, d.y + Math.sin(a) * d.r * 0.87); g.stroke(); }
          g.fillStyle = "#fff"; g.font = `700 ${d.r * 0.56}px ${env.font}`; g.fillText(`${Math.round(volume * 100)}%`, d.x, d.y + d.r * 0.16);
          g.fillStyle = "#b9c6ff"; g.font = `500 15px ${env.font}`; g.fillText("VOLUME", d.x, d.y + d.r * 0.46);
        } else {
          g.save(); g.translate(d.x, d.y); g.rotate(t * 0.25); g.strokeStyle = "rgba(210,180,255,.6)"; g.lineWidth = 1.5;
          for (const k of [1, 0.72]) { g.beginPath(); g.arc(0, 0, d.r * k, 0, TAU); g.stroke(); }
          for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU; g.fillStyle = SPELLS[i].key === spell ? "#fff" : "rgba(210,180,255,.65)"; g.beginPath(); g.arc(Math.cos(a) * d.r * 0.86, Math.sin(a) * d.r * 0.86, SPELLS[i].key === spell ? 8 : 4, 0, TAU); g.fill(); }
          g.restore();
          const found = SPELLS.find((s) => s.key === spell);
          g.fillStyle = "#fff"; g.font = `700 ${d.r * 0.24}px ${env.font}`; g.fillText(found && clock - spellAt < 4 ? found.action : "Cast a spell", d.x, d.y + d.r * 0.02);
          g.fillStyle = "#d5c4ff"; g.font = `500 14px ${env.font}`; if (d.r > 70) g.fillText(found && clock - spellAt < 4 ? found.label : "tap, flick or circle", d.x, d.y + d.r * 0.3);
        }
      }
      for (let i = trail.length - 1; i >= 0; i--) if ((trail[i].age += dt) > 0.6) trail.splice(i, 1);
      g.lineCap = "round";
      for (let i = 1; i < trail.length; i++) { const a = 1 - trail[i].age / 0.6; g.strokeStyle = mode === "wand" ? `rgba(220,190,255,${a})` : `rgba(125,243,230,${a * 0.8})`; g.lineWidth = 9 * a + 1; g.beginPath(); g.moveTo(trail[i - 1].x, trail[i - 1].y); g.lineTo(trail[i].x, trail[i].y); g.stroke(); }
      if (hand) {
        const q = g.createRadialGradient(hand.x, hand.y, 0, hand.x, hand.y, 52); q.addColorStop(0, "rgba(255,255,255,.95)"); q.addColorStop(0.2, "rgba(180,220,255,.55)"); q.addColorStop(1, "rgba(120,150,255,0)");
        g.fillStyle = q; g.beginPath(); g.arc(hand.x, hand.y, 52, 0, TAU); g.fill();
      }
      ripple.draw(g, dt);
      for (let i = floating.length - 1; i >= 0; i--) {
        const p = floating[i]; if ((p.age += dt) > 1.2) { floating.splice(i, 1); continue; }
        g.globalAlpha = 1 - p.age / 1.2; g.fillStyle = p.c; g.font = `700 30px ${env.font}`; g.textAlign = "center";
        g.fillText(mode === "wand" ? "✦" : "♪", p.x + Math.sin(p.age * 5) * 8, p.y - p.age * 80); g.globalAlpha = 1;
      }
    },
    down(p) { start = p; startVolume = volume; hand = p; gesture = [p]; trail.push({ ...p, age: 0 }); if (mode === "notes") { note = -1; play(p); } },
    move(p, held) {
      if (!held || !start) return;
      hand = p; gesture.push(p); trail.push({ ...p, age: 0 });
      if (mode === "volume") setVolume(startVolume + (start.y - p.y + p.x - start.x) / (f.art.h * 0.6));
      else if (mode === "notes") play(p);
    },
    up() { if (mode === "wand" && start) cast(classifyGesture(gesture)); start = null; hand = null; if (mode === "notes") note = -1; },
    key(k) {
      if (mode === "volume" && (k === "ArrowUp" || k === "ArrowDown")) { setVolume(volume + (k === "ArrowUp" ? 0.06 : -0.06)); return true; }
      if (mode === "notes" && (k === "ArrowLeft" || k === "ArrowRight")) { const i = clamp(note + (k === "ArrowRight" ? 1 : -1), 0, NOTES.length - 1); note = -1; play(at((i + 0.5) / NOTES.length, 0.5)); return true; }
      if (mode === "wand") {
        const map: Record<string, SpellKey> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", Enter: "cast", " ": "cast" };
        if (map[k]) { cast(map[k]); return true; }
      }
      return false;
    },
    act(id) {
      if (id === "quieter" || id === "louder") { mode = "volume"; setVolume(volume + (id === "louder" ? 0.1 : -0.1)); report(); }
      else if (id === "volume" || id === "notes" || id === "wand") { setMode(id); env.sfx.chime(); }
      else if (SPELLS.some((s) => s.key === id)) { mode = "wand"; cast(id as SpellKey); }
    },
    dispose: sky.dispose,
    demo(t) {
      script(t);
      if (mode === "volume" && t < 3.6) { const v = 0.55 + Math.sin(t * 1.9) * 0.35; hand = at(0.82, 0.8 - v * 0.6); trail.push({ ...hand, age: 0 }); setVolume(v); }
      else if (mode === "notes" && t < 7.4) { const u = (t - 3.8) / 3.6; hand = at(0.05 + 0.9 * clamp(u, 0, 1), 0.55 + Math.sin(u * 12) * 0.12); trail.push({ ...hand, age: 0 }); play(hand); }
      else hand = null;
    },
  };
}
