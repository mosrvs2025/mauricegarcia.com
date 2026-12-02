import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { cleanTelemetryUrl, optedOut, scrubEvent } from "../lib/telemetry";

const read = (f: string) => fs.readFileSync(path.join(process.cwd(), f), "utf8");

test("telemetry: Do Not Track and Global Privacy Control switch Vercel measurement off", () => {
  assert.equal(optedOut({ doNotTrack: "1" }), true);
  assert.equal(optedOut({ globalPrivacyControl: true }), true);
  assert.equal(optedOut(undefined), true, "no navigator (server) means no measurement");
  assert.equal(optedOut({ doNotTrack: "0" }), false);
  assert.equal(optedOut({ doNotTrack: null }), false);
  assert.equal(scrubEvent({ type: "pageview", url: "https://www.mauricegarcia.com/about" }, { doNotTrack: "1" }), null);
  assert.equal(scrubEvent({ type: "vital", url: "https://www.mauricegarcia.com/about" }, { globalPrivacyControl: true }), null);
});

test("telemetry: query strings and fragments are stripped from every reported URL", () => {
  assert.equal(cleanTelemetryUrl("https://www.mauricegarcia.com/build-log?project=ultron#x"), "https://www.mauricegarcia.com/build-log");
  assert.equal(cleanTelemetryUrl("https://www.mauricegarcia.com/connect?name=Ada&email=a@b.c"), "https://www.mauricegarcia.com/connect");
  assert.deepEqual(scrubEvent({ type: "event", url: "https://www.mauricegarcia.com/projects?q=1#top" }, {}), { type: "event", url: "https://www.mauricegarcia.com/projects" });
  assert.equal(cleanTelemetryUrl("/about?x=1#y"), "/about");
});

test("telemetry: /studio, /shop/success and /api are never measured, however the path is written", () => {
  for (const p of ["/studio", "/studio/", "/studio/proposals/abc", "/STUDIO", "/%73tudio", "//studio", "/shop/success", "/shop/success?session_id=cs_live_123", "/shop/success/", "/api", "/api/contact", "/api/stripe/webhook?x=1"]) {
    assert.equal(cleanTelemetryUrl(`https://www.mauricegarcia.com${p}`), null, p);
    assert.equal(scrubEvent({ type: "pageview", url: `https://www.mauricegarcia.com${p}` }, {}), null, p);
  }
  for (const p of ["/", "/shop", "/shop/cart", "/studios", "/apis", "/studio-notes", "/build-log"]) assert.notEqual(cleanTelemetryUrl(`https://www.mauricegarcia.com${p}`), null, p);
});

test("telemetry: the layout mounts one client wrapper that filters both Vercel components", () => {
  const layout = read("app/layout.tsx");
  assert.doesNotMatch(layout, /@vercel\/(analytics|speed-insights)/, "layout must not mount the Vercel components directly");
  assert.match(layout, /<VercelTelemetry \/>/);
  const comp = read("components/VercelTelemetry.tsx");
  assert.match(comp, /^"use client";/);
  assert.equal((comp.match(/beforeSend=\{/g) ?? []).length, 2, "Analytics and SpeedInsights both get beforeSend");
  assert.match(comp, /optedOut\(/);
  assert.match(comp, /scrubEvent\(/);
});
