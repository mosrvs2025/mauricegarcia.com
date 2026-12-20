/**
 * Live GitHub Releases for the public site. Picks the newest non-draft release, including pre-releases,
 * because GitHub's /releases/latest endpoint skips those. Fetches are cached with ISR (15 minutes).
 * A token is optional: GITHUB_TOKEN stays on the server and is never sent to the browser.
 */

export const RELEASE_REVALIDATE_SECONDS = 900;
export const ULTIMATE_REPO = "mosrvs2025/ultimate-android";
export const ULTIMATE_RELEASES_API = `https://api.github.com/repos/${ULTIMATE_REPO}/releases?per_page=10`;

export type ReleaseAsset = { name: string; url: string; size: number };

export type LiveRelease = {
  repo: string;
  tag: string;
  version: string;
  name: string;
  url: string;
  publishedAt: string | null;
  prerelease: boolean;
  highlights: string[];
  assets: ReleaseAsset[];
  source: "github" | "fallback";
};

export type UltimateEditionId =
  | "squeeze"
  | "ultimate"
  | "ultimatePlus"
  | "studio"
  | "pluck"
  | "traffic"
  | "audio"
  | "watch"
  | "checksums";

export type UltimateEdition = {
  id: UltimateEditionId;
  label: string;
  filePrefix: string;
  blurb: string;
};

export const ULTIMATE_EDITIONS: UltimateEdition[] = [
  { id: "squeeze", label: "Squeeze", filePrefix: "Squeeze-", blurb: "Standalone video compressor. Hardware HEVC or H.264, Discord and email size targets, Original vs Squeezed playback." },
  { id: "ultimate", label: "Ultimate", filePrefix: "Ultimate-", blurb: "The offline suite. Same tools as Ultimate+, with no internet permission." },
  { id: "ultimatePlus", label: "Ultimate+", filePrefix: "Ultimate-Plus-", blurb: "The full suite, including SSH, send-to-computer and network tools. Uses the internet permission for those." },
  { id: "studio", label: "Studio", filePrefix: "Studio-", blurb: "Standalone offline video editor." },
  { id: "pluck", label: "Pluck", filePrefix: "Pluck-", blurb: "Extract and inspect installed apps." },
  { id: "traffic", label: "Traffic Inspector", filePrefix: "Traffic-Inspector-", blurb: "See which servers chosen apps talk to, on the phone." },
  { id: "audio", label: "Video-to-Audio", filePrefix: "Video-to-Audio-", blurb: "Pull sound out of a video as MP3, M4A, WAV or Opus." },
  { id: "watch", label: "Wear OS Watch", filePrefix: "Ultimate-Plus-Watch-", blurb: "Companion for a Wear OS watch, installed from Ultimate+ on the phone." },
  { id: "checksums", label: "SHA-256 checksums", filePrefix: "SHA256SUMS.txt", blurb: "Checksums for every file on this release." },
];

const APK_PREFIXES: { id: UltimateEditionId; test: (name: string) => boolean }[] = [
  { id: "watch", test: (n) => /^Ultimate-Plus-Watch-.+\.apk$/i.test(n) },
  { id: "ultimatePlus", test: (n) => /^Ultimate-Plus-(?!Watch-).+\.apk$/i.test(n) },
  { id: "ultimate", test: (n) => /^Ultimate-(?!Plus-).+\.apk$/i.test(n) },
  { id: "squeeze", test: (n) => /^Squeeze-.+\.apk$/i.test(n) },
  { id: "studio", test: (n) => /^Studio-.+\.apk$/i.test(n) },
  { id: "pluck", test: (n) => /^Pluck-.+\.apk$/i.test(n) },
  { id: "traffic", test: (n) => /^Traffic-Inspector-.+\.apk$/i.test(n) },
  { id: "audio", test: (n) => /^Video-to-Audio-.+\.apk$/i.test(n) },
  { id: "checksums", test: (n) => n === "SHA256SUMS.txt" },
];

const REPO_RE = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/;
const GITHUB_REPO_URL = /^https:\/\/github\.com\/([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\/?$/;

type GhAsset = { name?: string; browser_download_url?: string; size?: number };
type GhRelease = {
  tag_name?: string;
  name?: string;
  body?: string;
  html_url?: string;
  published_at?: string | null;
  draft?: boolean;
  prerelease?: boolean;
  assets?: GhAsset[];
};

export function githubRepoFromUrl(url: string | undefined): string | null {
  if (!url) return null;
  const m = GITHUB_REPO_URL.exec(url);
  return m && REPO_RE.test(m[1]) ? m[1] : null;
}

export function versionFromTag(tag: string): string {
  return tag.replace(/^v/i, "");
}

export function highlightsFromBody(body: string, limit = 6): string[] {
  const lines = body.replace(/\r/g, "").split("\n");
  const out: string[] = [];
  let inNotes = false;
  for (const raw of lines) {
    const line = raw.trim();
    if (/^##\s+what's new/i.test(line) || /^##\s+whats new/i.test(line)) { inNotes = true; continue; }
    if (inNotes && /^##\s+/.test(line)) break;
    if (!inNotes && /^##\s+/.test(line)) continue;
    const bullet = line.replace(/^[-*]\s+/, "").replace(/\*\*/g, "").trim();
    if ((inNotes || /^[-*]\s+/.test(line)) && bullet && !bullet.startsWith("#")) out.push(bullet);
    if (out.length >= limit) break;
  }
  return out;
}

export function pickNewestRelease(releases: GhRelease[]): GhRelease | null {
  const published = releases.filter((r) => !r.draft && r.tag_name);
  published.sort((a, b) => String(b.published_at ?? "").localeCompare(String(a.published_at ?? "")));
  return published[0] ?? null;
}

export function mapAssets(assets: GhAsset[] | undefined): ReleaseAsset[] {
  return (assets ?? [])
    .filter((a) => a.name && a.browser_download_url?.startsWith("https://github.com/"))
    .map((a) => ({ name: String(a.name), url: String(a.browser_download_url), size: Number(a.size) || 0 }));
}

export function editionAsset(release: LiveRelease, id: UltimateEditionId): ReleaseAsset | undefined {
  const rule = APK_PREFIXES.find((p) => p.id === id);
  return rule ? release.assets.find((a) => rule.test(a.name)) : undefined;
}

export function formatBytes(n: number): string {
  if (!n) return "";
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(n >= 100 * 1024 * 1024 ? 0 : 1)} MB`;
}

function githubHeaders(): HeadersInit {
  const token = process.env.GITHUB_TOKEN?.trim();
  return {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "mauricegarcia-site",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function toLive(repo: string, raw: GhRelease, source: LiveRelease["source"]): LiveRelease {
  const tag = String(raw.tag_name);
  return {
    repo,
    tag,
    version: versionFromTag(tag),
    name: String(raw.name || tag),
    url: String(raw.html_url || `https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}`),
    publishedAt: raw.published_at ?? null,
    prerelease: !!raw.prerelease,
    highlights: highlightsFromBody(String(raw.body || "")),
    assets: mapAssets(raw.assets),
    source,
  };
}

/** Safe static snapshot used when GitHub is unreachable or rate-limited. Matches the v3.4.0 pre-release. */
export const ULTIMATE_FALLBACK: LiveRelease = {
  repo: ULTIMATE_REPO,
  tag: "v3.4.0",
  version: "3.4.0",
  name: "Ultimate 3.4.0",
  url: "https://github.com/mosrvs2025/ultimate-android/releases/tag/v3.4.0",
  publishedAt: "2026-12-19T22:56:15Z",
  prerelease: true,
  highlights: [
    "The You tab comes first by default. If you already picked your tabs, they stay as you left them.",
    "Go straight to Chakra from the You card, Home, Edge gestures, the orb or search. If you locked You, unlock it first.",
    "Search understands energy centers, mood, journal, battery drain and replace apps. Shortcuts follow your motion settings.",
    "Safer JSON saves keep damaged files aside. Export You & settings (JSON) names what you get, and Declutter marks recovered space as an estimate.",
  ],
  assets: [
    { name: "Pluck-3.4.0.apk", url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Pluck-3.4.0.apk", size: 28288539 },
    { name: "SHA256SUMS.txt", url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/SHA256SUMS.txt", size: 705 },
    { name: "Squeeze-3.4.0.apk", url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Squeeze-3.4.0.apk", size: 28092355 },
    { name: "Studio-3.4.0.apk", url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Studio-3.4.0.apk", size: 28599458 },
    { name: "Traffic-Inspector-3.4.0.apk", url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Traffic-Inspector-3.4.0.apk", size: 28026911 },
    { name: "Ultimate-3.4.0.apk", url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Ultimate-3.4.0.apk", size: 92236476 },
    { name: "Ultimate-Plus-3.4.0.apk", url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Ultimate-Plus-3.4.0.apk", size: 109241651 },
    { name: "Ultimate-Plus-Watch-3.4.0.apk", url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Ultimate-Plus-Watch-3.4.0.apk", size: 2091490 },
    { name: "Video-to-Audio-3.4.0.apk", url: "https://github.com/mosrvs2025/ultimate-android/releases/download/v3.4.0/Video-to-Audio-3.4.0.apk", size: 28212307 },
  ],
  source: "fallback",
};

async function fetchReleases(repo: string, perPage: number, fetchImpl: typeof fetch): Promise<GhRelease[] | null> {
  if (!REPO_RE.test(repo)) return null;
  try {
    const res = await fetchImpl(`https://api.github.com/repos/${repo}/releases?per_page=${perPage}`, {
      headers: githubHeaders(),
      next: { revalidate: RELEASE_REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(12000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data as GhRelease[] : null;
  } catch {
    return null;
  }
}

export async function getLatestRelease(repo: string, fetchImpl: typeof fetch = fetch): Promise<LiveRelease | null> {
  const list = await fetchReleases(repo, repo === ULTIMATE_REPO ? 10 : 5, fetchImpl);
  const newest = list ? pickNewestRelease(list) : null;
  if (newest) return toLive(repo, newest, "github");
  return repo === ULTIMATE_REPO ? ULTIMATE_FALLBACK : null;
}

export async function getUltimateRelease(fetchImpl: typeof fetch = fetch): Promise<LiveRelease> {
  return (await getLatestRelease(ULTIMATE_REPO, fetchImpl)) ?? ULTIMATE_FALLBACK;
}
