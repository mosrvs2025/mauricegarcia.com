import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { MAX_RINGS, PIXEL_BUDGET, Pond, RING_LIFE, Rings, renderScale } from "../lib/galaxy/water";

test("galaxy: several taps ripple at once, the oldest gives way, and each one ends", () => {
  const rings = new Rings(), out = new Float32Array(MAX_RINGS * 4);
  assert.equal(rings.pack(out, 0), 0);
  for (let i = 0; i <= MAX_RINGS; i++) rings.add(i, 0, 1);
  assert.equal(rings.pack(out, 1.5), MAX_RINGS);
  const xs = Array.from({ length: MAX_RINGS }, (_, i) => out[i * 4]);
  assert.ok(!xs.includes(0) && xs.includes(MAX_RINGS), "the newest tap replaces the oldest");
  assert.equal(out[2], 0.5, "age is in seconds");
  assert.equal(rings.pack(out, 1 + RING_LIFE), 0);
});

test("galaxy: a drag moves the pond, spreads, stays bounded and calms down", () => {
  const pond = Pond.covering(390, 844);
  const level = () => pond.texels.every((v, i) => v === (i % 4 === 2 ? 0 : 128));
  assert.ok(pond.calm && level());
  for (let i = 0; i < 20; i++) pond.drag(60, 400, 330, 420, 24, 0.17, 0.3);
  assert.equal(pond.calm, false);
  const far = (Math.round(300 / pond.cell) * pond.w + Math.round(195 / pond.cell)) * 4 + 3;
  let reached = false, steps = 0;
  while (!pond.calm && steps < 1200) { pond.step(); pond.pack(); steps++; reached ||= Math.abs(pond.texels[far] - 128) > 1; }
  assert.ok(reached, "the wave travels away from the finger");
  assert.ok(pond.calm && steps < 1200, "it comes to rest, so the loop can idle");
  assert.ok(level());
});

test("galaxy: a wake is bright behind the finger, still there a second later and gone soon after two", () => {
  const pond = Pond.covering(390, 844);
  for (let x = 60; x < 330; x += 15) pond.drag(x, 400, x + 15, 400, 26, 0.2, 0.3);
  const light = () => { pond.pack(); return pond.texels[(Math.round(400 / pond.cell) * pond.w + Math.round(195 / pond.cell)) * 4 + 2] / 255; };
  const run = (steps: number) => { for (let i = 0; i < steps; i++) pond.step(); return light(); };
  assert.ok(light() > 0.7);
  assert.ok(run(60) > 0.2, "one second");
  assert.ok(run(90) < 0.08, "two and a half seconds");
});

test("galaxy: fingers are followed by touch events, which outlive the pointercancel of a scroll", () => {
  const renderer = fs.readFileSync("lib/galaxy/renderer.ts", "utf8");
  assert.match(renderer, /addEventListener\("touchmove", onTouch, o\)/);
  assert.doesNotMatch(renderer, /addEventListener\("pointercancel"/);
});

test("galaxy: touches off the edge of the screen are harmless", () => {
  const pond = Pond.covering(390, 844);
  pond.drag(-500, -500, -80, -90, 24, 1, 1); pond.drop(5000, 5000, 24, 1, 1);
  assert.ok(pond.calm);
});

test("galaxy: resolution is capped on dense and on very large screens", () => {
  assert.equal(renderScale(390, 844, 3), 1.5);
  assert.equal(renderScale(390, 844, 1), 1);
  const s = renderScale(3840, 2160, 2);
  assert.ok(3840 * 2160 * s * s <= PIXEL_BUDGET + 1);
});

test("galaxy: the sky never takes input, and the painted sky stays as the fallback", () => {
  const css = fs.readFileSync("app/galaxy.css", "utf8"), renderer = fs.readFileSync("lib/galaxy/renderer.ts", "utf8");
  assert.match(css, /\.galaxy \{[^}]*pointer-events:none/);
  assert.match(css, /prefers-reduced-motion:reduce\) \{[^\n]*\.gx-water \{ display:none/);
  assert.match(renderer, /passive: true/);
  assert.doesNotMatch(renderer, /preventDefault\(\)(?!; halt)|stopPropagation/);
  const backdrop = fs.readFileSync("components/GalaxyBackdrop.tsx", "utf8");
  for (const layer of ["gx-cloud", "gx-glow", "gx-stars", "gx-veil"]) assert.ok(backdrop.includes(layer), layer);
});
