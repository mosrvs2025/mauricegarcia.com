import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { FALLBACK, toRelease, VERSION } from "../lib/showcase/release";
import { cleanLine, cleanNotes, commitNotes, loadRelease, parseFeed, parseVersion, readmeNotes, validRepo, type Fetcher } from "../lib/showcase/release-source";

const REPO = "example-owner/example-game";

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const feed = (...messages: string[]) =>
  `<feed>${messages.map((m) => `<entry><title>\n  ${xml(m.split("\n")[0])}\n</title><content type="html">${xml(`<pre style='x'>${xml(m)}</pre>`)}</content></entry>`).join("")}</feed>`;

const BODY = `ECHOTIDE v12: Night Tides

- Add moonlit hunting: predators are bolder
  after dark (see src/world/night.ts)
- Glowing reef: coral lights up & guides you home (\`reefGlow()\`)
- tests/night.test.ts covers the cycle
- Bump version to 12.3.0 and update README
- Persist progress in localStorage under echo_save
- Rework the HUD layout for abilities
- NightCycle now drives spawn rates

Model: Example Model 1
Co-Authored-By: Someone <someone@example.com>`;

/** Serves canned files by the end of their address, and records what was asked for. */
function fake(files: Record<string, string>) {
  const asked: string[] = [];
  const fetcher: Fetcher = async (url, init) => {
    asked.push(url);
    assert.ok(init.next?.revalidate && init.signal, "every request is cached and times out");
    const hit = Object.entries(files).find(([end]) => url.endsWith(end));
    return new Response(hit?.[1] ?? "", { status: hit ? 200 : 429 });
  };
  return { fetcher, asked };
}

test("release: versions parse from package.json, and anything else is refused", () => {
  assert.equal(parseVersion('{"version":"12.3.0"}'), "12.3.0");
  for (const bad of ['{"version":"12"}', '{"version":12}', '{"version":"<b>"}', "{}", "404: Not Found", ""]) assert.equal(parseVersion(bad), null, bad);
  const r = toRelease("12.3.0");
  assert.deepEqual([r.tag, r.major], ["v12.3.0", "v12"]);
});

test("release: only an owner/name value is used as a source", () => {
  assert.ok(validRepo(REPO));
  for (const bad of [undefined, "", "example-game", "a/b/c", "a/..", "../b", "https://example.com/a/b", "a/b?x=1", "a b/c"]) assert.equal(validRepo(bad), false, String(bad));
});

test("release: notes keep the visitor's news and drop attribution, paths, tests, identifiers and internals", () => {
  const [commit] = parseFeed(feed(BODY));
  assert.equal(commit.title, "ECHOTIDE v12: Night Tides");
  assert.deepEqual(cleanNotes(commit.body), [
    { title: "Moonlit hunting", text: "Predators are bolder after dark." },
    { title: "Glowing reef", text: "Coral lights up & guides you home." },
  ]);
  for (const bad of ["Model: Example", "Written with Claude", "Edit lib/thing.ts for speed", "Call spawnWave when ready", "See night.test.ts for details"]) assert.equal(cleanLine(bad), null, bad);
});

test("release: the commit naming the version wins; other releases are ignored", () => {
  const commits = parseFeed(feed("Merge ECHOTIDE v12 (Night Tides)", BODY, "ECHOTIDE v11: Old\n\n- Something from the older release"));
  const found = commitNotes(commits, "12.0.0");
  assert.equal(found.notes.length, 2);
  assert.equal(found.headline, "Night Tides");
  assert.deepEqual(commitNotes(commits, "13.0.0"), { notes: [], headline: undefined });
});

test("release: the README section stands in when commits say little", () => {
  const readme = "# Game\n\n## Controls\n\n- Press space to leap high\n\n## Tides and moons\n\n- The moon now pulls the water higher\n";
  assert.deepEqual(readmeNotes(readme, "12.0.0", "Night Tides"), [{ text: "The moon now pulls the water higher." }]);
  assert.deepEqual(readmeNotes(readme, "12.0.0"), []);
});

test("release: a new version updates from its source without curated copy", async () => {
  const { fetcher } = fake({ "/package.json": '{"version":"12.3.0"}', "main.atom": feed(BODY.replace("v12:", "v12.3:")) });
  const r = await loadRelease(REPO, fetcher);
  assert.equal(r?.tag, "v12.3.0");
  assert.equal(r?.highlights.length, 2);
  assert.ok(r?.chips.includes("Glowing reef"));
});

test("release: without notes a new version still shows, with a plain line", async () => {
  const r = await loadRelease(REPO, fake({ "/package.json": '{"version":"12.0.0"}' }).fetcher);
  assert.equal(r?.major, "v12");
  assert.match(r?.highlights[0].text ?? "", /v12/);
});

test("release: curated copy overrides notes and costs one request", async () => {
  const { fetcher, asked } = fake({ "/package.json": JSON.stringify({ version: FALLBACK.version }) });
  assert.deepEqual(await loadRelease(REPO, fetcher), FALLBACK);
  assert.equal(asked.length, 1);
});

test("release: missing setting, rate limit, timeout and junk all fall back", async () => {
  const none = fake({});
  assert.equal(await loadRelease(undefined, none.fetcher), null);
  assert.equal(none.asked.length, 0, "nothing is requested without a valid source");
  assert.equal(await loadRelease(REPO, none.fetcher), null);
  assert.equal(await loadRelease(REPO, async () => { throw new Error("timeout"); }), null);
  assert.equal(await loadRelease(REPO, fake({ "/package.json": "<html>" }).fetcher), null);
  assert.match(FALLBACK.version, VERSION);
  assert.ok(FALLBACK.highlights.length && FALLBACK.chips.length);
  assert.match(fs.readFileSync("lib/showcase/echotide-source.ts", "utf8"), /lastGood \?\? FALLBACK/);
});

test("release: the source repository stays on the server", () => {
  const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));
  const all = ["app", "components", "lib"].flatMap(files).filter((f) => /\.tsx?$/.test(f));
  for (const f of all) {
    const text = fs.readFileSync(f, "utf8");
    if (/^["']use client["']/m.test(text)) assert.doesNotMatch(text, /echotide-source|release-source|ECHOTIDE_SOURCE_REPO/, f);
    assert.doesNotMatch(text, /NEXT_PUBLIC_ECHOTIDE/, f);
  }
  assert.deepEqual(all.filter((f) => fs.readFileSync(f, "utf8").includes("process.env.ECHOTIDE_SOURCE_REPO")), ["lib/showcase/echotide-source.ts"]);
  assert.match(fs.readFileSync("lib/showcase/echotide-source.ts", "utf8"), /^import "server-only";$/m);
  assert.match(fs.readFileSync(".env.example", "utf8"), /^ECHOTIDE_SOURCE_REPO=$/m, "the example carries no value");
});

test("release: matching player notes win without executing code when there are no later features", async () => {
  const news = `
    const KEY = 'news', VERSION = '13';
    const ITEMS: [string, string, string][] = [
      [svg('a,b]', fail()), 'Pilot\\'s choice', "Test your aim with \\"Dive\\"."],
      [PAD, "What's new", 'Turn faster!'],
      [PAD, "Secret", "Visit Example-Owner now."],
      [PAD, "example-game", "Try the new controls."],
      [PAD, "Credits", "Another contributor."],
      [PAD, "Storage", "Saved in localStorage."],
    ];
    throw Error("must never run");
  `;
  const { fetcher, asked } = fake({ "/package.json": '{"version":"13.0.1"}', "/src/ui/News.ts": news, "main.atom": feed(BODY.replace("v12", "v13")) });
  const release = await loadRelease(REPO, fetcher);
  assert.deepEqual(release?.highlights, [
    { title: "Pilot's choice", text: 'Test your aim with "Dive".' },
    { title: "What's new", text: "Turn faster!" },
  ]);
  assert.equal(asked.length, 3);
});

test("release: stale, malformed, dynamic and unsafe news fall back to safe developer copy", async () => {
  for (const news of [
    "const VERSION='11', ITEMS=[[i,'Old','Previous news.']];",
    "const VERSION='12', ITEMS=[[i,'Broken','Missing bracket.'];",
    "const VERSION='12', ITEMS=[[i,'Dynamic',getText()]];",
    "const VERSION='12', ITEMS=[[i,'Source','example-game']];",
  ]) {
    const { fetcher } = fake({
      "/package.json": '{"version":"12.0.0"}', "/src/ui/News.ts": news,
      "main.atom": feed("ECHOTIDE v12: Night Tides\n\n- Visit example-owner/example-game"),
      "/README.md": "## v12\n- Follow the stars home",
    });
    assert.deepEqual((await loadRelease(REPO, fetcher))?.highlights, [{ text: "Follow the stars home." }]);
  }
});

test("release: recover a full feed subject when available and never add a period to an ellipsis", async () => {
  const title = "ECHOTIDE v12: Intuitive controls…";
  const full = "ECHOTIDE v12: Intuitive controls and a new menu";
  for (const subject of [full, title]) {
    const { fetcher } = fake({ "/package.json": '{"version":"12.0.0"}', "main.atom": feed(subject).replace(subject, title) });
    assert.deepEqual((await loadRelease(REPO, fetcher))?.highlights, [
      { text: subject === full ? "Intuitive controls and a new menu." : "Intuitive controls…" },
    ]);
  }
});

const future = {
  "/package.json": '{"version":"22.0.0"}',
  "/src/ui/News.ts": "const VERSION='22', ITEMS=[[i,'Steering','Change controller pitch in settings.']];",
};

test("release: later merges enrich player news once, without branch names, attribution or maintenance", async () => {
  const title = "ECHOTIDE: polar voyages, hidden islands and storms (Claude Opus 5.6 Medium)";
  const merge = (s: string) => "Merge pull request #4 from example-owner/topic\n\n" + s;
  const { fetcher, asked } = fake({ ...future, "main.atom": feed(
    merge(title), title + "\n\nSail north to find\nnew islands and a Discovery Codex.\n\nModel: Codex",
    merge(title), merge("Controller pitch by default"), merge("WIP: experimental weather"),
    merge("Fixup! island textures"), merge("Written with Codex"), merge("Visit example-game today"),
    "feat: Moon races, night trails, glowing buoys", "Merge ECHOTIDE v22: Steering",
    "feat: Older features stay hidden",
  ) });
  assert.deepEqual((await loadRelease(REPO, fetcher))?.highlights, [
    { title: "Polar voyages", text: "Sail north to find new islands and a Discovery Codex." },
    { title: "Moon races", text: "Night trails, glowing buoys." },
    { title: "Steering", text: "Change controller pitch in settings." },
  ]);
  assert.equal(asked.length, 3);
});

test("release: one cached history lookup when the release has aged out, fail closed on missing boundaries", async () => {
  const feature = "feat: Explore the hidden lagoon";
  const history = (...messages: string[]) => JSON.stringify(messages.map((message) => ({ commit: { message } })));
  for (const data of [history(feature, "ECHOTIDE v22: Steering"), history(feature), history(feature, "v21"), "bad json", null]) {
    const { fetcher, asked } = fake({ ...future, "main.atom": feed(feature),
      ...(data ? { "/commits?per_page=100": data } : {}) });
    const release = await loadRelease(REPO, fetcher);
    assert.equal(release?.highlights.at(-1)?.title, "Steering");
    assert.equal(release?.highlights.length, data?.includes("v22") ? 2 : 1);
    assert.equal(asked.length, 4);
  }
});

test("release: colon merges use descriptive copy or their own feature title", async () => {
  const merge = (title: string, body = "Model: Claude") =>
    `Merge pull request #42: ECHOTIDE ${title} (Claude Opus 5.6 Medium)\n\n${body}`;
  const { fetcher } = fake({ ...future, "main.atom": feed(
    merge("WIP: distant mountains", "Adds distant mountains"),
    merge("unfinished coastal villages and camera fix"),
    merge("night lighting fixes", "Adds brighter lights"),
    merge("maintenance for boats"), merge("example-game sailing routes"),
    merge("secret locations", "Visit example-owner today"),
    merge("sunrise and sunset and fog-layer fix"),
    "ECHOTIDE: sunrise and sunset\n\nUnrelated implementation details.",
    merge("seasonal weather", ""),
    merge("hidden treasures", "Adds Coral Cove, buried gold, ancient ruins."),
    "ECHOTIDE v22: Steering",
  ) });
  assert.deepEqual((await loadRelease(REPO, fetcher))?.highlights, [
    { text: "Sunrise and sunset." },
    { text: "Seasonal weather." },
    { title: "Coral Cove", text: "Buried gold, ancient ruins." },
    { title: "Steering", text: "Change controller pitch in settings." },
  ]);
});
