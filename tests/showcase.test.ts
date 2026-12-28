import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CHAPTERS, HOLD_SECONDS, OTHER_GAMES, PLAY_LINKS, SPELLS, classifyGesture, demoing, goTo, interact, noteAt, NOTES, nudge, resume, seek, startReel, tick } from "../lib/showcase/reel";
import sitemap from "../app/sitemap";

const read = (f: string) => fs.readFileSync(f, "utf8");
const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
const source = [...files("components/showcase"), ...files("app/showcase"), "lib/showcase/reel.ts"];

test("showcase reel: autoplay advances and wraps; paused it stays", () => {
  let r = startReel(true);
  r = tick(r, CHAPTERS[0].seconds + 0.01);
  assert.equal(r.index, 1);
  assert.equal(tick(goTo(r, CHAPTERS.length - 1), 999).index, 0);
  assert.equal(goTo(r, -1).index, CHAPTERS.length - 1);
  assert.equal(tick(startReel(false), 999).index, 0, "reduced motion starts paused and never moves by itself");
});

test("showcase reel: playing with a scene holds the chapter, then lets go; resume ends the hold", () => {
  let r = interact(tick(startReel(true), 2));
  assert.equal(demoing(r), false, "the demo keeps its hands off while the visitor plays");
  r = tick(r, HOLD_SECONDS - 1);
  assert.equal(r.elapsed, 2, "the clock is frozen");
  assert.equal(tick(r, 5, true).hold, HOLD_SECONDS, "a finger on the glass keeps the hold fresh");
  r = tick(r, 2);
  assert.equal(r.hold, 0);
  assert.ok(demoing(r));
  assert.equal(resume(interact(startReel(false))).playing, true);
  assert.equal(resume(interact(r)).hold, 0);
});

test("showcase scrubber: the bar maps to chapter and moment, and keys move within a chapter", () => {
  const r = interact(startReel(true));
  const mid = seek(r, 3.5 / CHAPTERS.length);
  assert.equal(mid.index, 3);
  assert.ok(Math.abs(mid.elapsed - CHAPTERS[3].seconds / 2) < 1e-6);
  assert.equal(mid.hold, 0);
  assert.equal(seek(r, -1).index, 0);
  assert.equal(seek(r, 2).index, CHAPTERS.length - 1);
  assert.ok(seek(r, 2).elapsed < CHAPTERS[CHAPTERS.length - 1].seconds);
  assert.equal(nudge(mid, -999).elapsed, 0);
  assert.equal(nudge(mid, 999).index, 3, "a nudge never leaves the chapter");
});

test("showcase: wand spells match the app's nine, and gestures read as them", () => {
  assert.deepEqual(SPELLS.map((s) => s.key), ["cast", "circle_right", "circle_left", "left", "right", "up", "down", "turn_right", "turn_left"]);
  const line = (dx: number, dy: number) => Array.from({ length: 8 }, (_, i) => ({ x: i * dx, y: i * dy }));
  const loop = (dir: number) => Array.from({ length: 24 }, (_, i) => ({ x: 60 * Math.cos((dir * i * Math.PI) / 12), y: 60 * Math.sin((dir * i * Math.PI) / 12) }));
  assert.equal(classifyGesture([{ x: 1, y: 1 }]), "cast");
  assert.equal(classifyGesture(line(20, 1)), "right");
  assert.equal(classifyGesture(line(-20, 1)), "left");
  assert.equal(classifyGesture(line(1, -20)), "up");
  assert.equal(classifyGesture(line(1, 20)), "down");
  assert.equal(classifyGesture(loop(1)), "circle_right", "y points down, so this is clockwise on screen");
  assert.equal(classifyGesture(loop(-1)), "circle_left");
  assert.equal(noteAt(-1), 0);
  assert.equal(noteAt(2), NOTES.length - 1);
});

test("showcase: live links are hrefs only, never words on the page, and no GitHub or pricing", () => {
  assert.equal(PLAY_LINKS.echotide, "/showcase/echotide");
  for (const url of [PLAY_LINKS.thunderseed, PLAY_LINKS.lastprint, ...OTHER_GAMES.map((g) => g.href)]) assert.match(url, /^https:\/\/[a-z-]+\.vercel\.app$/);
  for (const f of source) {
    const text = read(f);
    assert.doesNotMatch(text, />[^<>{}\n]*vercel\.app/i, `${f} shows a deployment address`);
    assert.doesNotMatch(text, /github\.com/i, f);
    assert.doesNotMatch(text, /\$\s?\d{2}|\bpric(e|ing)\b|\bper month\b/i, f);
  }
});

test("showcase: every chapter has a scene, sound is opt-out-respecting and file-free, and the page is linked", () => {
  const reel = read("components/showcase/Reel.tsx");
  for (const c of CHAPTERS) assert.ok(fs.existsSync(`components/showcase/scenes/${c.id}.ts`), c.id);
  assert.match(reel, /prefers-reduced-motion/);
  const audio = read("components/showcase/audio.ts");
  assert.match(audio, /if \(!this\.muted && !this\.on\)/, "a tap must not undo an explicit mute");
  assert.doesNotMatch(audio, /\.(mp3|wav|ogg|m4a)|new Audio\(/);
  for (const [, src] of source.map(read).join("\n").matchAll(/"(\/showcase\/[\w-]+\.webp)"/g)) assert.ok(fs.existsSync(`public${src}`), src);
  assert.match(read("app/page.tsx"), /href="\/showcase"/);
  assert.match(read("public/ultimate/index.html"), /href="\/showcase"/);
  assert.ok(sitemap().some((e) => e.url.endsWith("/showcase")));
});

test("showcase: ECHOTIDE presents v7 and plays on the same site", () => {
  const reel = read("components/showcase/Reel.tsx");
  const details = read("components/showcase/EchotideDetails.tsx");
  assert.match(reel, /v7\.0\.0/);
  assert.match(reel, /<EchotideDetails/);
  for (const feature of ["Quantum Forge", "Terraforming", "God mode", "Abyssal mode", "Echo Bond", "Xbox controller", "Late Cretaceous"]) assert.ok(details.includes(feature), feature);
  assert.ok(fs.existsSync("app/showcase/echotide/page.tsx"));
});
