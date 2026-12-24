import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { listedProjects } from "../lib/content/query";
import { launcherApps } from "../lib/launcher/apps";
import { ASSISTANTS, MAX_QUESTION, askPrompt } from "../lib/launcher/ask";
import { DEMO, chapterAt } from "../lib/launcher/demo";
import { LETTERS, isQuestion, nextLetter, searchApps, startingWith } from "../lib/launcher/find";
import { MAX_SPEED, SPLAT_SPEED, STEP, STUCK_SECONDS, createBot, flickVelocity, grab, isStill, step, throwBot, type Hit } from "../lib/launcher/physics";

const read = (f: string) => fs.readFileSync(f, "utf8");
const world = { w: 282, h: 626, floor: 560 };
const run = (b: ReturnType<typeof createBot>, seconds: number, hits: Hit[] = [], hand: { x: number; y: number } | null = null) => { for (let t = 0; t < seconds; t += STEP) step(b, world, STEP, hand, (h) => hits.push(h)); return hits; };

test("a gentle throw bounces, never leaves the screen, and settles so drawing can stop", () => {
  const b = createBot(140, 300, 25); throwBot(b, 700, -500);
  const hits: Hit[] = [];
  for (let i = 0; i < 12 / STEP; i++) {
    step(b, world, STEP, null, (h) => hits.push(h));
    assert.ok(b.x >= b.r - 0.01 && b.x <= world.w - b.r + 0.01 && b.y >= b.r - 0.01 && b.y <= world.floor - b.r + 0.01, "inside the screen");
    assert.ok(b.ring.every(Number.isFinite));
  }
  assert.ok(hits.length > 1 && hits.every((h) => h.kind === "bounce"));
  assert.equal(b.mode, "rest"); assert.ok(isStill(b), "comes to a full stop");
});

test("a hard throw splats on the wall, drips, and lets go by itself", () => {
  const b = createBot(140, 200, 25); throwBot(b, -SPLAT_SPEED * 1.6, 0);
  const hits = run(b, 0.3);
  assert.deepEqual(hits.map((h) => h.kind), ["splat"]);
  assert.equal(b.mode, "stuck"); assert.equal(b.side, "left");
  run(b, 1.5); assert.ok(b.drips.some((d) => d.len > 5), "drips grow");
  run(b, STUCK_SECONDS); assert.notEqual(b.mode, "stuck");
  run(b, 10); assert.ok(isStill(b));
});

test("throws are capped, and a pause before letting go is a drop", () => {
  const b = createBot(140, 200, 25); throwBot(b, 1e6, 1e6);
  assert.ok(Math.hypot(b.vx, b.vy) <= MAX_SPEED + 1); assert.ok(MAX_SPEED * STEP <= b.r, "one step never crosses him");
  const drag = [0, 10, 20, 30].map((t) => ({ x: t * 2, y: 0, t }));
  assert.ok(flickVelocity(drag, 32).vx > 1500);
  assert.deepEqual(flickVelocity(drag, 400), { vx: 0, vy: 0 });
});

test("a held bot trails the finger without overshooting", () => {
  const b = createBot(60, 300, 25); grab(b); let max = 0;
  for (let i = 0; i < 1 / STEP; i++) { step(b, world, STEP, { x: 200, y: 300 }); max = Math.max(max, b.x); }
  assert.ok(max < 202); assert.ok(Math.abs(b.x - 200) < 1);
});

test("the edge strip reaches every listed project, and its keys skip empty letters", () => {
  const apps = launcherApps(listedProjects());
  assert.equal(LETTERS.reduce((n, l) => n + startingWith(apps, l).length, 0), apps.length, "a project whose title does not start with a letter cannot be reached");
  const filled = new Set(["B", "D"]);
  assert.equal(nextLetter(filled, -1, 1), 1); assert.equal(nextLetter(filled, 1, 1), 3); assert.equal(nextLetter(filled, 3, 1), 3); assert.equal(nextLetter(filled, 26, -1), 3);
});

test("search finds projects; the example in the tips works; questions are recognised", () => {
  const apps = launcherApps(listedProjects());
  const example = read("components/launcher/Sandbox.tsx").match(/Try “(\w+)”/)![1];
  assert.ok(searchApps(apps, example).length >= 3, `"${example}" should find something`);
  assert.equal(searchApps(apps, "lumen")[0].slug, "lumen");
  assert.deepEqual(searchApps(apps, "  "), []); assert.deepEqual(searchApps(apps, "zzzz"), []);
  assert.ok(isQuestion("what does he do")); assert.ok(isQuestion("fraud?")); assert.ok(!isQuestion("lumen")); assert.ok(!isQuestion("exit pass"));
});

test("asking hands over a link: nothing is sent, stored or tracked by this site", () => {
  const prompt = askPrompt(`  what &\n "x"? ${"a".repeat(900)}`);
  assert.match(prompt, /https:\/\/www\.mauricegarcia\.com\/llms\.txt/); assert.ok(prompt.length < MAX_QUESTION + 260);
  for (const a of ASSISTANTS) {
    const u = new URL(a.url(prompt)); assert.equal(u.protocol, "https:");
    assert.equal(u.searchParams.get("q"), a.prefill ? prompt : null, `${a.name}: only claim a filled-in box where there is one`);
  }
  const src = read("components/launcher/Sandbox.tsx") + read("lib/launcher/ask.ts");
  assert.doesNotMatch(src, /fetch\(|localStorage|sessionStorage|track\(/);
});

test("the demo video is a small local file with a poster, captions and a link to the full Short", () => {
  for (const f of [DEMO.src, DEMO.poster, DEMO.captions]) assert.ok(fs.existsSync(`public${f}`), f);
  assert.ok(fs.statSync(`public${DEMO.src}`).size < 2.5e6, "keep the repository and page light");
  const head = fs.readFileSync(`public${DEMO.src}`).subarray(0, 64_000).toString("latin1");
  assert.ok(head.includes("moov"), "faststart: the index comes before the picture data");
  assert.equal(DEMO.short, "https://youtu.be/irXkFgQLjYM");
  assert.equal(chapterAt(0), 0); assert.equal(chapterAt(9), 1); assert.equal(chapterAt(31), DEMO.chapters.length - 1);
  const player = read("components/launcher/DemoPlayer.tsx");
  assert.match(player, /preload="none"/); assert.match(player, /playsInline/); assert.match(player, /prefers-reduced-motion: reduce/); assert.doesNotMatch(player, /\bloop\b[^s]/);
});

test("the stage sits in the Ultimate section, uses tokens only, and respects reduced motion", () => {
  assert.match(read("app/page.tsx"), /stage=\{<LauncherStage/);
  assert.match(read("app/projects/[slug]/page.tsx"), /p\.slug === "ultimate" && \([\s\S]*<LauncherStage/);
  const css = read("app/launcher.css").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(css, /#[0-9a-fA-F]{3,8}\b|rgba?\(/, "colours belong in app/tokens.css");
  assert.match(css, /prefers-reduced-motion:reduce/); assert.match(css, /forced-colors:active/);
  assert.match(read("components/launcher/useBot.ts"), /prefers-reduced-motion: reduce/);
});
