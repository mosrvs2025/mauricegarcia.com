import assert from "node:assert/strict";
import { test } from "node:test";
import {
  editionAsset, getLatestRelease, getUltimateRelease, githubRepoFromUrl, highlightsFromBody,
  pickNewestRelease, ULTIMATE_FALLBACK, ULTIMATE_REPO,
} from "../lib/github-releases";

const sample = [
  { tag_name: "v3.4.0", name: "Ultimate 3.4.0", draft: false, prerelease: true, published_at: "2026-12-19T22:56:15Z", html_url: "https://github.com/mosrvs2025/ultimate-android/releases/tag/v3.4.0", body: "## What's new in 3.4.0\n- The You tab comes first by default.\n- Go straight to Chakra.\n\n## Which file do I want?\n- Ultimate-Plus", assets: [
    { name: "Squeeze-3.4.0.apk", browser_download_url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Squeeze-3.4.0.apk", size: 10 },
    { name: "Ultimate-3.4.0.apk", browser_download_url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Ultimate-3.4.0.apk", size: 20 },
    { name: "Ultimate-Plus-3.4.0.apk", browser_download_url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Ultimate-Plus-3.4.0.apk", size: 30 },
    { name: "Ultimate-Plus-Watch-3.4.0.apk", browser_download_url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Ultimate-Plus-Watch-3.4.0.apk", size: 4 },
    { name: "SHA256SUMS.txt", browser_download_url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/SHA256SUMS.txt", size: 1 },
  ] },
  { tag_name: "v2.75.0", name: "Ultimate 2.75.0", draft: false, prerelease: false, published_at: "2026-12-19T04:00:00Z", html_url: "https://github.com/mosrvs2025/ultimate-android/releases/tag/v2.75.0", body: "", assets: [] },
  { tag_name: "v9.9.9", name: "draft", draft: true, prerelease: false, published_at: "2026-12-20T00:00:00Z", html_url: "https://example.com", body: "", assets: [] },
];

test("newest non-draft release wins, including a newer pre-release", () => {
  const picked = pickNewestRelease(sample);
  assert.equal(picked?.tag_name, "v3.4.0");
  assert.equal(picked?.prerelease, true);
});

test("highlights come from the What's new section only", () => {
  assert.deepEqual(highlightsFromBody(sample[0].body), ["The You tab comes first by default.", "Go straight to Chakra."]);
});

test("GitHub repo URLs parse, other hosts do not", () => {
  assert.equal(githubRepoFromUrl("https://github.com/mosrvs2025/ultimate-android"), ULTIMATE_REPO);
  assert.equal(githubRepoFromUrl("https://ultron.mosrvs.com"), null);
});

test("live fetch uses the releases list, not /releases/latest, and maps APK editions", async () => {
  const fetchImpl = (async (url: string) => {
    assert.match(String(url), /\/releases\?per_page=10$/);
    assert.doesNotMatch(String(url), /releases\/latest/);
    return new Response(JSON.stringify(sample), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  const release = await getUltimateRelease(fetchImpl);
  assert.equal(release.version, "3.4.0");
  assert.equal(release.source, "github");
  assert.equal(editionAsset(release, "squeeze")?.name, "Squeeze-3.4.0.apk");
  assert.equal(editionAsset(release, "ultimate")?.name, "Ultimate-3.4.0.apk");
  assert.equal(editionAsset(release, "ultimatePlus")?.name, "Ultimate-Plus-3.4.0.apk");
  assert.equal(editionAsset(release, "watch")?.name, "Ultimate-Plus-Watch-3.4.0.apk");
  assert.equal(editionAsset(release, "checksums")?.name, "SHA256SUMS.txt");
});

test("rate limits and network errors fall back to the static 3.4.0 snapshot", async () => {
  const limited = (async () => new Response("nope", { status: 403 })) as typeof fetch;
  const fallen = await getUltimateRelease(limited);
  assert.equal(fallen.version, ULTIMATE_FALLBACK.version);
  assert.equal(fallen.source, "fallback");
  const broken = (async () => { throw new Error("offline"); }) as typeof fetch;
  assert.equal((await getUltimateRelease(broken)).source, "fallback");
  assert.equal(await getLatestRelease("mosrvs2025/ultron", limited), null);
});
