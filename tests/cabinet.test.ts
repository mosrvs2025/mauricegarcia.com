import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { drawers, plateWords } from "../lib/cabinet";
import { CONTACT_LIMITS } from "../lib/contact";
import { loadProjects } from "../lib/content/load";
import { isListed, isShown } from "../lib/content/visibility";
import { SPARK_MAX, saveSpark, sparkFor, sparkFromIdea, takeSpark } from "../lib/spark";

const read = (f: string) => fs.readFileSync(f, "utf8");
const listed = loadProjects().filter((p) => isShown(p) && isListed(p));

test("cabinet: eight real, published projects plus one empty drawer", () => {
  assert.equal(drawers.length, 8, "the copy says nine drawers, one of them the visitor's");
  assert.equal(new Set(drawers.map((d) => d.slug)).size, 8);
  for (const d of drawers) assert.ok(listed.some((p) => p.slug === d.slug), `${d.slug} is not a listed project`);
});

test("cabinet: exactly one drawer is locked; every other one opens something and has a picture", () => {
  assert.deepEqual(drawers.filter((d) => d.locked).map((d) => d.slug), ["pipeline-crm"]);
  for (const d of drawers) {
    const p = listed.find((x) => x.slug === d.slug)!;
    if (d.locked) { assert.ok(!p.links.demo && !p.media.length, "a locked drawer has nothing public to show"); assert.ok(plateWords[d.slug]?.length); }
    else { assert.ok(p.links.demo || d.open, `${d.slug} has nothing to open`); assert.ok(p.media.length, `${d.slug} has no picture`); }
  }
});

test("cabinet: a question never gives the project's name away, and every drawer admits its catch", () => {
  for (const d of drawers) {
    const p = listed.find((x) => x.slug === d.slug)!;
    assert.ok(!d.question.toLowerCase().includes(p.title.toLowerCase().replace("+", "")), d.slug);
    assert.match(d.question, /\?$/); assert.ok(d.catch.length > 20);
  }
});

test("spark: an idea is tidied, never doubled, and always long enough to be a valid message", () => {
  assert.equal(sparkFromIdea("  What if my shop ran itself?? "), "What if my shop ran itself?\n\n");
  assert.equal(sparkFromIdea("   "), ""); assert.equal(sparkFromIdea("what if ?"), "");
  assert.ok(sparkFromIdea("x".repeat(900)).length < SPARK_MAX);
  for (const p of listed) { const s = sparkFor(p.title); assert.ok(s.length <= SPARK_MAX && s.trim().length >= CONTACT_LIMITS.messageMin); }
});

test("spark: read once, and blocked storage never throws", () => {
  const g = globalThis as { sessionStorage?: unknown };
  const before = Object.getOwnPropertyDescriptor(globalThis, "sessionStorage");
  const m = new Map<string, string>();
  const use = (value: unknown) => Object.defineProperty(globalThis, "sessionStorage", { value, configurable: true, writable: true });
  use({ getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) });
  saveSpark("hello"); assert.equal(takeSpark(), "hello"); assert.equal(takeSpark(), "");
  const no = () => { throw new Error("blocked"); };
  use({ getItem: no, setItem: no, removeItem: no });
  saveSpark("x"); assert.equal(takeSpark(), "");
  if (before) Object.defineProperty(globalThis, "sessionStorage", before); else delete g.sessionStorage;
});

test("privacy: what a visitor types in the empty drawer never reaches analytics or a URL", () => {
  const c = read("components/Cabinet.tsx");
  for (const call of c.match(/track\([^)]*\)/g) ?? []) assert.doesNotMatch(call, /idea|spark/);
  assert.match(c, /router\.push\("\/connect"\)/);
});

test("the cabinet sits right under the hero", () => {
  const home = read("app/page.tsx");
  assert.ok(home.indexOf("<Cabinet") > home.indexOf("<HomeShowcase") && home.indexOf("<Cabinet") < home.indexOf("<LatestBuild"));
});
