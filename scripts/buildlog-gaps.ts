import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { loadBuildLog } from "../lib/build-log";

/**
 * Lists public GitHub releases (from the public repos in content/sources.json) that have no Build Log entry yet.
 *
 *   npm run buildlog:gaps                 # report, exit 0
 *   npm run buildlog:gaps -- --strict     # exit 1 when there are gaps
 *   npm run buildlog:gaps -- --days 14    # look back 14 days (default 7)
 *
 * It only reads public data (uses `gh api` when available, else the anonymous GitHub API). It never writes.
 * Non-release work (a web app, a game, a bot) has no release to detect, so log those by hand when they ship: see docs/BUILD_LOG.md.
 */
const args = process.argv.slice(2);
const strict = args.includes("--strict");
const daysIdx = args.indexOf("--days");
const days = daysIdx >= 0 ? Number(args[daysIdx + 1]) : 7;
const since = Date.now() - days * 86_400_000;

const contentDir = process.env.CONTENT_DIR || path.join(process.cwd(), "content");
const { sources = [] } = JSON.parse(fs.readFileSync(path.join(contentDir, "sources.json"), "utf8")) as { sources?: { repo: string; visibility: string; enabled?: boolean }[] };
const repos = [...new Set(sources.filter((s) => s.visibility === "public" && s.enabled !== false).map((s) => s.repo))];
const logged = new Set(loadBuildLog(contentDir).flatMap((e) => e.links.map((l) => l.url.toLowerCase().replace(/\/+$/, ""))));

type Release = { tag_name: string; name: string | null; html_url: string; published_at: string | null; draft: boolean; prerelease: boolean };
function releases(repo: string): Release[] {
  const path = `repos/${repo}/releases?per_page=30`;
  try { return JSON.parse(execFileSync("gh", ["api", path], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })); } catch { /* fall through to anonymous */ }
  try { return JSON.parse(execFileSync("curl", ["-fsS", "-H", "Accept: application/vnd.github+json", `https://api.github.com/${path}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })); } catch { return []; }
}

let gaps = 0;
for (const repo of repos) {
  for (const r of releases(repo)) {
    if (r.draft || !r.published_at || Date.parse(r.published_at) < since) continue;
    if (logged.has(r.html_url.toLowerCase())) continue;
    gaps++;
    const date = r.published_at.slice(0, 10); // UTC date; adjust to the local ship date if it differs
    console.log(`MISSING  ${date}  ${repo} ${r.tag_name}  ${r.html_url}`);
    console.log(`  npm run buildlog:add -- --date ${date} --project "<Project>" --title "${(r.name || r.tag_name).replace(/"/g, "'")}" --summary "<what changed, one or two factual sentences>" --status shipped --link release="Release ${r.tag_name}=${r.html_url}" --tag release`);
  }
}
console.log(gaps ? `\n${gaps} public release(s) without a Build Log entry in the last ${days} days.` : `Build Log covers every public release from the last ${days} days.`);
if (strict && gaps) process.exit(1);
