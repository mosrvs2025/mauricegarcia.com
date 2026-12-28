import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { CHAPTERS, chaptersFor, GAMES, HOLD_SECONDS, OTHER_GAMES, PLAY_LINKS, SPELLS, classifyGesture, demoing, interact, noteAt, NOTES, resume, startDemo, tick } from "../lib/showcase/reel";
import { REVALIDATE_SECONDS } from "../lib/showcase/release-source";
import sitemap from "../app/sitemap";

const read = (f: string) => fs.readFileSync(f, "utf8");
const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
const source = [...files("components/showcase"), ...files("app/showcase"), "lib/showcase/reel.ts"];

test("showcase demo: it loops inside its own section, and stays put when paused", () => {
  assert.equal(tick(startDemo(), 3, 10, true).elapsed, 3);
  assert.equal(tick(startDemo(), 13, 10, true).elapsed, 3, "a finished demo starts over; the page never moves by itself");
  assert.equal(tick(startDemo(), 999, 10, false).elapsed, 0, "reduced motion starts paused");
});

test("showcase demo: playing with a scene holds it, then lets go; resume ends the hold", () => {
  let d = interact(tick(startDemo(), 2, 10, true));
  assert.equal(demoing(d, true), false, "the demo keeps its hands off while the visitor plays");
  d = tick(d, HOLD_SECONDS - 1, 10, true);
  assert.equal(d.elapsed, 2, "the clock is frozen");
  assert.equal(tick(d, 5, 10, true, true).hold, HOLD_SECONDS, "a finger on the glass keeps the hold fresh");
  d = tick(d, 2, 10, true);
  assert.equal(d.hold, 0);
  assert.ok(demoing(d, true));
  assert.equal(resume(interact(d)).hold, 0);
});

test("showcase navigation: every project has a named, linkable section and nothing is a hidden tap zone", () => {
  const reel = read("components/showcase/Reel.tsx"), section = read("components/showcase/Section.tsx"), css = read("app/showcase/showcase.css");
  assert.equal(new Set(CHAPTERS.map((c) => c.tab)).size, CHAPTERS.length);
  assert.match(reel, /href=\{`#\$\{c\.id\}`\}/);
  assert.match(section, /<section id=\{id\}/);
  assert.match(section, /Previous/);
  assert.match(section, /Next →/);
  assert.match(css, /\.sc-art \{[^}]*touch-action:pan-y/, "a vertical swipe over a scene scrolls the page");
  assert.match(css, /\.sc-top \{ position:sticky/);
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

test("showcase: games open on this site, deployment addresses are never words on the page, and no GitHub or pricing", () => {
  for (const url of [...Object.values(PLAY_LINKS), ...OTHER_GAMES.map((g) => g.href)]) {
    assert.match(url, /^\/showcase\/[a-z-]+$/, "games are linked on this site");
    assert.ok(Object.hasOwn(GAMES, url.split("/")[2]), url);
  }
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

test("showcase: ECHOTIDE labels come from the release data, and it plays on the same site", () => {
  const section = read("components/showcase/Section.tsx");
  const details = read("components/showcase/EchotideDetails.tsx");
  const play = read("app/showcase/[game]/page.tsx");
  assert.match(section, /\{release\.tag\}/);
  assert.match(section, /<EchotideDetails release=\{release\}/);
  assert.match(play, /echotideRelease\(\)\)\.tag/);
  for (const use of [/ECHOTIDE \$\{release\.major\} highlights/, /Explore ECHOTIDE \{release\.major\}/, /\{release\.tag\}/, /new in \{release\.major\}/, /Play ECHOTIDE \{release\.major\}/, /release\.chips\.map/, /release\.highlights\.map/]) assert.match(details, use);
  for (const f of [...source, "tests/showcase.test.ts"]) assert.doesNotMatch(read(f), /ECHOTIDE v\d|\bv\d+\.\d+\.\d+/, `${f} pins a version`);
  assert.equal(chaptersFor("vNEXT").find((c) => c.id === "echotide")?.tab, "ECHOTIDE vNEXT");
  for (const page of ["app/showcase/page.tsx", "app/showcase/[game]/page.tsx"]) assert.match(read(page), new RegExp(`export const revalidate = ${REVALIDATE_SECONDS};`));
  for (const feature of ["Quantum Forge", "Terraforming", "God mode", "Abyssal mode", "Echo Bond", "Xbox controller", "Late Cretaceous"]) assert.ok(details.includes(feature), feature);
  assert.ok(GAMES.echotide);
});
