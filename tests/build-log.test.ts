import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { rss } from "../lib/feeds";
import {
  BUILD_LOG_FILE, FEED_PATH, buildLogProblems, entrySchema, feedItems, filterByProject, hostOf, jsonFeed, linkProblem, linkSchema, loadBuildLog, parseBuildLog, projectsOf, slugify, sourceRepos, trackAttrs,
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

test("schema: only https URLs without credentials can be a link, so javascript:, data: and http: never load or render", () => {
  for (const url of ["javascript:alert(1)", "data:text/html,<script>alert(1)</script>", "http://example.com/x", "ftp://example.com/x", "https://user:pw@example.com/x", "https://user@example.com/x", "vbscript:msgbox(1)"]) {
    assert.equal(linkSchema.safeParse({ label: "x", url, kind: "live" }).success, false, url);
    assert.throws(() => parseBuildLog([{ ...good, links: [{ label: "x", url, kind: "live" }] }]), /Invalid content/, url);
  }
  assert.ok(linkSchema.safeParse({ label: "x", url: "https://example.com/x?a=1#b", kind: "live" }).success);
});

test("link policy cannot be bypassed with trailing dots, percent-encoding, repeated slashes, sister hosts or .git", () => {
  const refused = (url: string, re: RegExp) => assert.match(linkProblem(url) ?? "", re, url);
  // private-repository guard (an unlisted repo under the owner's account)
  for (const url of [
    "https://github.com./mosrvs2025/private-repo", "https://github.com../mosrvs2025/private-repo", "https://WWW.GitHub.com./mosrvs2025/private-repo",
    "https://github.com/%6dosrvs2025/private-repo", "https://github.com/mosrvs2025/%70rivate-repo", "https://github.com/mosrvs2025%2Fprivate-repo",
    "https://github.com//mosrvs2025//private-repo", "https://github.com/mosrvs2025/private-repo.git", "https://github.com/mosrvs2025/Private-Repo/issues",
    "https://raw.githubusercontent.com/mosrvs2025/private-repo/main/README.md", "https://raw.githubusercontent.com./mosrvs2025/private-repo/main/x",
    "https://codeload.github.com/mosrvs2025/private-repo/zip/refs/heads/main", "https://api.github.com/repos/mosrvs2025/private-repo/releases",
    "https://gist.github.com/mosrvs2025/private-repo",
  ]) refused(url, /not verified public/);
  refused("https://github.com/%zz/x", /malformed/);
  // Discord invites
  for (const url of [
    "https://discord.gg./abc", "https://discord.gg/abc", "https://www.discord.gg/abc", "https://discord.new/abc",
    "https://discord.com./invite/abc", "https://discord.com/%69nvite/abc", "https://discord.com//invite/abc", "https://discord.com/invites/abc", "https://discord.com/INVITE/abc",
    "https://discordapp.com/invite/abc", "https://www.discordapp.com/invite/abc", "https://ptb.discordapp.com/invite/abc", "https://canary.discord.com/invite/abc",
  ]) refused(url, /Discord/);
  // things that must stay allowed
  for (const url of ["https://discord.com/channels/1/2", "https://github.com/mosrvs2025", "https://github.com/mosrvs2025/mauricegarcia.com", "https://api.github.com/users/mosrvs2025", "https://github.com/mosrvs2025/ultimate-android.git", "https://raw.githubusercontent.com/someone-else/x/main/y"]) assert.equal(linkProblem(url), null, url);
});

test("a repository that sources.json marks private is refused", () => {
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(process.env.TMPDIR || "/tmp"), "bl-"));
  fs.writeFileSync(path.join(dir, "sources.json"), JSON.stringify({ version: 1, sources: [{ repo: "mosrvs2025/hidden-one", visibility: "private" }, { repo: "mosrvs2025/open-one", visibility: "public" }] }));
  // linkProblem reads sources via CONTENT_DIR default, so exercise it through buildLogProblems' contentDir.
  const e = entrySchema.parse({ ...good, links: [{ label: "x", url: "https://github.com/mosrvs2025/hidden-one", kind: "repo" }, { label: "y", url: "https://github.com/mosrvs2025/open-one", kind: "repo" }] });
  const problems = buildLogProblems([e], dir);
  assert.equal(problems.length, 1); assert.match(problems[0], /not public/);
  // The same repository by every other host and spelling is refused as well.
  const sneaky = entrySchema.parse({ ...good, links: ["https://github.com./mosrvs2025/hidden-one", "https://github.com/mosrvs2025/hidden-one.git", "https://raw.githubusercontent.com/mosrvs2025/hidden-one/main/a", "https://api.github.com/repos/mosrvs2025/Hidden-One"].map((url) => ({ label: "x", url, kind: "repo" })) });
  assert.equal(buildLogProblems([sneaky], dir).filter((p) => /not public/.test(p)).length, 4);
});

test("project filter and helpers", () => {
  const projects = projectsOf(entries);
  assert.ok(projects.some((p) => p.slug === "ultimate-android" && p.count >= 3));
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

test("RSS descriptions carry each entry's links as plain text", () => {
  const xml = rss({ title: "t", description: "d", path: FEED_PATH, link: "/build-log", items: feedItems(entries) });
  const withLinks = entries.filter((e) => e.links.length > 0);
  assert.ok(withLinks.length > 0);
  for (const e of withLinks) {
    const block = xml.slice(xml.indexOf(`<guid isPermaLink="false">${`https://www.mauricegarcia.com/build-log#${e.id}`}</guid>`));
    const desc = block.slice(block.indexOf("<description>"), block.indexOf("</description>"));
    for (const l of e.links) assert.ok(desc.includes(l.url.replace(/&/g, "&amp;")), `${e.id}: ${l.url} missing from its RSS description`);
    assert.doesNotMatch(desc, /&lt;a |<a /, "plain text, no markup");
  }
  const one = feedItems([entrySchema.parse({ ...good, summary: "Sum.", links: [{ label: "Try it", url: "https://example.com/a?x=1&y=2", kind: "live" }] })])[0];
  assert.equal(one.summary, "Sum.\n\nLive: Try it - https://example.com/a?x=1&y=2");
  assert.equal(feedItems([entrySchema.parse(good)])[0].summary, "S", "no links, no trailing lines");
});

test("JSON Feed 1.1 items carry id, url, title, content_text with links, external_url and the _build_log object", () => {
  const f = jsonFeed(entries);
  assert.equal(f.version, "https://jsonfeed.org/version/1.1");
  assert.equal(f.items.length, entries.length);
  for (const [i, it] of f.items.entries()) {
    const e = entries[i];
    assert.equal(it.url, `https://www.mauricegarcia.com/build-log#${e.id}`);
    assert.equal(it.id, it.url);
    assert.ok(it.title && it.content_text && Array.isArray(it.tags));
    assert.match(it.date_published, /^\d{4}-\d{2}-\d{2}T12:00:00Z$/);
    assert.ok(!("_links" in it), "the array-valued _links extension is gone");
    assert.deepEqual(it._build_log, { project: e.project, status: e.status, links: e.links.map(({ label, url, kind }) => ({ label, url, kind })) });
    assert.ok(!Array.isArray(it._build_log), "extensions are objects");
    assert.ok(it.content_text.startsWith(e.summary));
    for (const l of e.links) assert.ok(it.content_text.split("\n").some((line) => line.endsWith(l.url)), `${e.id}: ${l.url} is a line of content_text`);
    const first = e.links.find((l) => ["live", "preview", "release"].includes(l.kind));
    assert.equal((it as { external_url?: string }).external_url, first?.url);
  }
  const ordered = entrySchema.parse({ ...good, links: [{ label: "Src", url: "https://example.com/src", kind: "repo" }, { label: "R", url: "https://example.com/r", kind: "release" }, { label: "L", url: "https://example.com/l", kind: "live" }] });
  assert.equal((jsonFeed([ordered]).items[0] as { external_url?: string }).external_url, "https://example.com/r", "first live/preview/release link in entry order");
  assert.equal("external_url" in jsonFeed([entrySchema.parse({ ...good, links: [{ label: "Src", url: "https://example.com/src", kind: "repo" }] })]).items[0], false);
});

test("seed content states no unverified claims and keeps private repositories and invites out", () => {
  const raw = fs.readFileSync(path.join(process.cwd(), "content", BUILD_LOG_FILE), "utf8");
  assert.doesNotMatch(raw, /discord(app)?\.(gg|com\/invites?)|discord\.new/i);
  assert.doesNotMatch(entries.map((e) => `${e.title} ${e.summary}`).join("\n"), /owner[- ]approved|testimonial|revenue|\b\d[\d,.]*\+?\s*(users|customers|clients|downloads|installs)\b/i, "no testimonials, revenue or customer counts");
  const { otherRepos } = sourceRepos();
  for (const e of entries) for (const l of e.links) {
    // every link of every kind (live, release, pr, ...), not only kind "repo"
    const m = /^https:\/\/(?:www\.)?github\.com\/([^/]+\/[^/?#]+)/i.exec(l.url);
    if (m) assert.equal(otherRepos.has(m[1].replace(/\.git$/i, "").toLowerCase()), false, `${e.id}: ${l.url} is a non-public repository`);
    assert.equal(linkProblem(l.url), null, `${e.id}: ${l.url}`);
  }
  for (const project of ["Aetheris", "Ultron", "Found Map"]) {
    const own = entries.filter((e) => e.project === project);
    assert.ok(own.length > 0, project);
    for (const e of own) if (e.links.some((l) => l.kind === "repo")) for (const l of e.links.filter((x) => x.kind === "repo")) assert.equal(linkProblem(l.url), null, `${e.id}: ${l.url}`);
  }
  const aetheris = entries.find((e) => e.id === "aetheris-early-preview")!; // the seed entry; newer Aetheris entries may be shipped
  assert.equal(aetheris.status, "preview"); assert.match(aetheris.summary, /unfinished/i);
  for (const p of ["Aetheris", "Ultron"]) assert.equal(entries.filter((e) => e.project === p).flatMap((e) => e.links).filter((l) => l.kind === "repo").length, 0, `${p} has no public source link`);
});

test("buildlog:add builds a valid entry with a slug id and defaults the date to today", async () => {
  const { buildEntry, parseArgs } = await import("../scripts/add-build-log");
  const base = ["--project", "Demo", "--title", "A New Thing!", "--summary", "It works.", "--status", "preview", "--link", "live=Try it=https://example.com/x", "--tag", "Web App"];
  const e = buildEntry(parseArgs(base), "2026-12-05");
  assert.equal(e.id, "a-new-thing"); assert.equal(e.date, "2026-12-05"); assert.deepEqual(e.tags, ["web-app"]); assert.equal(e.links[0].kind, "live");
  assert.deepEqual(buildLogProblems([e]), []);
  assert.equal(buildEntry(parseArgs(base)).date, new Date().toISOString().slice(0, 10), "default date is today (UTC)");
  assert.equal(buildEntry(parseArgs([...base, "--date", "2026-01-02"])).date, "2026-01-02");
  const bad = buildEntry(parseArgs(["--project", "Demo", "--title", "T", "--summary", "S", "--status", "shipped", "--link", "live=Join=https://discord.gg/abc", "--link", "repo=Src=https://github.com/mosrvs2025/not-a-listed-repo"]));
  assert.equal(buildLogProblems([bad]).length, 2);
  assert.throws(() => buildEntry(parseArgs(["--project", "Demo", "--title", "T", "--summary", "S", "--status", "bogus"])), /status/);
  assert.throws(() => buildEntry(parseArgs(["--project", "Demo", "--title", "T", "--summary", "S", "--status", "shipped", "--link", "live=x=http://example.com"])), /https/);
});

const sha = (f: string) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
function cli(dir: string, args: string[]) {
  const tsx = path.join(process.cwd(), "node_modules", ".bin", "tsx");
  return spawnSync(tsx, ["scripts/add-build-log.ts", ...args], { cwd: process.cwd(), env: { ...process.env, CONTENT_DIR: dir }, encoding: "utf8" });
}
const entryArgs = (title: string, ...extra: string[]) => ["--project", "Demo", "--title", title, "--summary", "S.", "--status", "shipped", ...extra];

test("buildlog:add CLI writes only to CONTENT_DIR, sorts newest first and refuses bad input without touching any file", () => {
  const repoFile = path.join(process.cwd(), "content", BUILD_LOG_FILE);
  const repoBefore = sha(repoFile);
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "bl-cli-"));
  const file = path.join(dir, BUILD_LOG_FILE);
  fs.writeFileSync(path.join(dir, "sources.json"), JSON.stringify({ version: 1, sources: [{ repo: "mosrvs2025/hidden-one", visibility: "private" }, { repo: "mosrvs2025/open-one", visibility: "public" }] }));
  fs.writeFileSync(file, JSON.stringify([{ ...good, id: "older", date: "2026-01-01" }], null, 2) + "\n");

  const today = new Date().toISOString().slice(0, 10);
  const ok = cli(dir, entryArgs("Fresh one", "--link", "repo=Src=https://github.com/mosrvs2025/open-one"));
  assert.equal(ok.status, 0, ok.stderr);
  const written = JSON.parse(fs.readFileSync(file, "utf8")) as { id: string; date: string }[];
  assert.deepEqual(written.map((e) => e.id), ["fresh-one", "older"]);
  assert.ok([today, new Date().toISOString().slice(0, 10)].includes(written[0].date));
  assert.equal(sha(repoFile), repoBefore, "the repository's own content/build-log.json must not change");

  const dated = cli(dir, entryArgs("Mid", "--date", "2026-06-01"));
  assert.equal(dated.status, 0, dated.stderr);
  assert.deepEqual((JSON.parse(fs.readFileSync(file, "utf8")) as { id: string }[]).map((e) => e.id), ["fresh-one", "mid", "older"]);

  const before = sha(file);
  for (const [name, args] of [
    ["private repo", entryArgs("P", "--link", "repo=Src=https://github.com/mosrvs2025/hidden-one")],
    ["private repo, trailing dot", entryArgs("P2", "--link", "repo=Src=https://github.com./mosrvs2025/hidden-one")],
    ["unlisted repo", entryArgs("U", "--link", "repo=Src=https://github.com/mosrvs2025/not-listed")],
    ["discord invite", entryArgs("D", "--link", "live=Join=https://discord.gg/abc")],
    ["http url", entryArgs("H", "--link", "live=x=http://example.com")],
    ["duplicate id", entryArgs("Older")],
    ["missing summary", ["--project", "Demo", "--title", "T", "--status", "shipped"]],
    ["bad status", ["--project", "Demo", "--title", "T", "--summary", "S", "--status", "bogus"]],
  ] as [string, string[]][]) {
    const r = cli(dir, args);
    assert.notEqual(r.status, 0, `${name} must exit non-zero`);
    assert.equal(sha(file), before, `${name} must not change the file`);
    assert.equal(sha(repoFile), repoBefore, `${name} must not touch the repository's log`);
  }
});
