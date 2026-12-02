import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { rss } from "../lib/feeds";
import {
  BUILD_LOG_FILE, FEED_PATH, buildLogProblems, entrySchema, feedItems, filterByProject, hostOf, jsonFeed, linkProblem, loadBuildLog, parseBuildLog, projectsOf, slugify, trackAttrs,
} from "../lib/build-log";

const entries = loadBuildLog();
const good = { id: "demo-entry", date: "2026-12-01", project: "Demo", title: "T", summary: "S", status: "shipped", links: [], tags: [] };

test("the shipped build log parses against the schema and has entries", () => {
  assert.ok(entries.length >= 9);
  assert.deepEqual(buildLogProblems(entries), []);
});

test("schema: rejects bad ids, dates, statuses, summaries over 300 chars, unknown keys and images outside /build-log/", () => {
  assert.ok(entrySchema.safeParse(good).success);
  for (const bad of [{ id: "Bad Id" }, { date: "2026-13-40" }, { date: "Dec 1" }, { status: "done" }, { summary: "x".repeat(301) }, { extra: 1 }, { image: "/other/a.png", imageAlt: "a" }, { image: "/build-log/a.png" }, { links: [{ label: "x", url: "https://a.b", kind: "video" }] }]) {
    assert.equal(entrySchema.safeParse({ ...good, ...bad }).success, false, JSON.stringify(bad));
  }
  assert.throws(() => parseBuildLog([{ ...good, status: "nope" }]), /Invalid content/);
});

test("ids are unique stable slugs", () => {
  const ids = entries.map((e) => e.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(buildLogProblems([{ ...entrySchema.parse(good) }, { ...entrySchema.parse(good) }]).some((p) => /duplicate id/.test(p)));
});

test("entries are newest first", () => {
  for (let i = 1; i < entries.length; i++) assert.ok(entries[i].date <= entries[i - 1].date, `${entries[i].id} is newer than the entry before it`);
  const older = entrySchema.parse({ ...good, id: "older", date: "2026-01-01" }), newer = entrySchema.parse({ ...good, id: "newer", date: "2026-02-01" });
  assert.ok(buildLogProblems([older, newer]).some((p) => /out of order/.test(p)));
});

test("every link is https, public and not a Discord invite", () => {
  for (const e of entries) for (const l of e.links) {
    assert.match(l.url, /^https:\/\//, `${e.id}: ${l.url}`);
    assert.doesNotMatch(l.url, /discord\.gg|discord(app)?\.com\/invite/i, `${e.id}: ${l.url}`);
    assert.equal(linkProblem(l.url), null, `${e.id}: ${l.url}`);
  }
});

test("link policy refuses http, invites, credentials and non-public repositories", () => {
  assert.match(linkProblem("http://example.com") ?? "", /https/);
  assert.match(linkProblem("https://discord.gg/abc") ?? "", /Discord/);
  assert.match(linkProblem("https://discord.com/invite/abc") ?? "", /Discord/);
  assert.match(linkProblem("https://user:pw@example.com") ?? "", /credentials/);
  assert.match(linkProblem("https://github.com/mosrvs2025/not-a-listed-repo") ?? "", /not verified public/);
  assert.equal(linkProblem("https://github.com/mosrvs2025/ultimate-android/releases/tag/v2.47.0"), null);
  assert.equal(linkProblem("https://github.com/someone-else/anything"), null);
  assert.equal(linkProblem("https://discord.com/channels/1/2") === null, true, "only invites are refused, not every discord.com URL");
});

test("a repository that sources.json marks private is refused", () => {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || "/tmp"), "bl-"));
  fs.writeFileSync(path.join(dir, "sources.json"), JSON.stringify({ version: 1, sources: [{ repo: "mosrvs2025/hidden-one", visibility: "private" }, { repo: "mosrvs2025/open-one", visibility: "public" }] }));
  // linkProblem reads sources via CONTENT_DIR default, so exercise it through buildLogProblems' contentDir.
  const e = entrySchema.parse({ ...good, links: [{ label: "x", url: "https://github.com/mosrvs2025/hidden-one", kind: "repo" }, { label: "y", url: "https://github.com/mosrvs2025/open-one", kind: "repo" }] });
  const problems = buildLogProblems([e], dir);
  assert.equal(problems.length, 1); assert.match(problems[0], /not public/);
});

test("project filter and helpers", () => {
  const projects = projectsOf(entries);
  assert.ok(projects.some((p) => p.slug === "ultimate-android" && p.count === 3));
  assert.equal(slugify("Found Map"), "found-map");
  assert.ok(filterByProject(entries, "found-map").every((e) => e.project === "Found Map"));
  assert.equal(filterByProject(entries, undefined).length, entries.length);
  assert.equal(filterByProject(entries, "nope").length, 0);
  assert.equal(hostOf("https://www.example.com/x"), "example.com");
});

test("outbound click attributes carry only project, entry, kind and host as strings", () => {
  const e = entries[0], l = e.links[0];
  const a = trackAttrs(e, l);
  assert.equal(a["data-track"], "outbound_click");
  assert.equal(a["data-vercel-event"], "build_log_click");
  assert.deepEqual(Object.keys(a).sort(), ["data-track", "data-track-entry", "data-track-host", "data-track-kind", "data-track-project", "data-vercel-event"]);
  assert.equal(a["data-track-host"], hostOf(l.url));
});

test("RSS feed lists every entry with its anchor URL, newest first", () => {
  const xml = rss({ title: "t", description: "d", path: FEED_PATH, link: "/build-log", items: feedItems(entries) });
  assert.equal((xml.match(/<item>/g) ?? []).length, entries.length);
  assert.ok(xml.includes(`https://www.mauricegarcia.com/build-log#${entries[0].id}`));
  assert.ok(xml.includes("<link>https://www.mauricegarcia.com/build-log</link>"));
  assert.ok(xml.indexOf(entries[0].id) < xml.indexOf(entries[entries.length - 1].id));
});

test("JSON Feed 1.1 items carry id, url, title, content_text, date_published, tags and _links", () => {
  const f = jsonFeed(entries);
  assert.equal(f.version, "https://jsonfeed.org/version/1.1");
  assert.equal(f.items.length, entries.length);
  for (const [i, it] of f.items.entries()) {
    assert.equal(it.url, `https://www.mauricegarcia.com/build-log#${entries[i].id}`);
    assert.equal(it.id, it.url);
    assert.ok(it.title && it.content_text && Array.isArray(it.tags));
    assert.match(it.date_published, /^\d{4}-\d{2}-\d{2}T12:00:00Z$/);
    assert.deepEqual(it._links, entries[i].links);
  }
});

test("seed content states no unverified claims and keeps private repositories out", () => {
  const raw = fs.readFileSync(path.join(process.cwd(), "content", BUILD_LOG_FILE), "utf8");
  assert.doesNotMatch(raw, /discord\.(gg|com\/invite)/i);
  const aetheris = entries.find((e) => e.project === "Aetheris")!;
  assert.equal(aetheris.status, "preview"); assert.match(aetheris.summary, /unfinished/i); assert.equal(aetheris.links.filter((l) => l.kind === "repo").length, 0);
  const ultron = entries.find((e) => e.project === "Ultron")!;
  assert.equal(ultron.links.filter((l) => l.kind === "repo").length, 0);
});

test("buildlog:add builds a valid entry with today's date and a slug id, and refuses private or invite URLs", async () => {
  const { buildEntry, parseArgs } = await import("../scripts/add-build-log");
  const e = buildEntry(parseArgs(["--project", "Demo", "--title", "A New Thing!", "--summary", "It works.", "--status", "preview", "--link", "live=Try it=https://example.com/x", "--tag", "Web App"]), "2026-12-05");
  assert.equal(e.id, "a-new-thing"); assert.equal(e.date, "2026-12-05"); assert.deepEqual(e.tags, ["web-app"]); assert.equal(e.links[0].kind, "live");
  assert.deepEqual(buildLogProblems([e]), []);
  const bad = buildEntry(parseArgs(["--project", "Demo", "--title", "T", "--summary", "S", "--status", "shipped", "--link", "live=Join=https://discord.gg/abc", "--link", "repo=Src=https://github.com/mosrvs2025/not-a-listed-repo"]));
  assert.equal(buildLogProblems([bad]).length, 2);
  assert.throws(() => buildEntry(parseArgs(["--project", "Demo", "--title", "T", "--summary", "S", "--status", "bogus"])), /status/);
  const http = buildEntry(parseArgs(["--project", "Demo", "--title", "T", "--summary", "S", "--status", "shipped", "--link", "live=x=http://example.com"]));
  assert.match(buildLogProblems([http])[0], /https/);
});
