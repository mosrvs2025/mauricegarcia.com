import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { abs, site } from "./site";
import type { FeedItem } from "./feeds";

/**
 * The public Build Log: content/build-log.json, validated here. The same module backs the page, both feeds,
 * `npm run content:validate`, the tests and scripts/add-build-log.ts, so there is one definition of a valid entry.
 *
 * Link policy (public repo, public page): https only; no Discord invite links; a github.com/<owner>/<repo> link on the
 * owner's account must point at a repository that content/sources.json lists as public (or this site's own repository).
 */
export const BUILD_LOG_FILE = "build-log.json";
export const STATUSES = ["shipped", "in-progress", "prototype", "preview", "experiment"] as const;
export const LINK_KINDS = ["live", "preview", "repo", "release", "screenshot", "pr"] as const;
export type BuildLogStatus = (typeof STATUSES)[number];
export type BuildLogLinkKind = (typeof LINK_KINDS)[number];

export const STATUS_LABELS: Record<BuildLogStatus, string> = { shipped: "Shipped", "in-progress": "In progress", prototype: "Prototype", preview: "Preview", experiment: "Experiment" };
export const KIND_LABELS: Record<BuildLogLinkKind, string> = { live: "Live", preview: "Preview", repo: "Source", release: "Release", screenshot: "Screenshot", pr: "Pull request" };

/** Repositories under the owner's account that are public even though they are not synced sources. */
const OWN_PUBLIC_REPOS = new Set(["mosrvs2025/mauricegarcia.com"]);
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
export const hostOf = (url: string) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return ""; } };

/** Repos from content/sources.json, split by visibility. Read from disk so scripts and tests share one source of truth. */
export function sourceRepos(contentDir = process.env.CONTENT_DIR || path.join(process.cwd(), "content")): { publicRepos: Set<string>; otherRepos: Set<string> } {
  const publicRepos = new Set<string>(OWN_PUBLIC_REPOS); const otherRepos = new Set<string>();
  try {
    const { sources = [] } = JSON.parse(fs.readFileSync(path.join(contentDir, "sources.json"), "utf8")) as { sources?: { repo: string; visibility: string }[] };
    for (const s of sources) (s.visibility === "public" ? publicRepos : otherRepos).add(s.repo.toLowerCase());
  } catch { /* content:validate reports an unreadable sources.json */ }
  for (const r of OWN_PUBLIC_REPOS) publicRepos.add(r.toLowerCase());
  return { publicRepos, otherRepos };
}

/** Host and path as the browser will resolve them: lower-case, no trailing dots, percent-decoded, repeated slashes collapsed. Null for malformed escapes. */
function normalized(u: URL): { host: string; path: string } | null {
  const host = u.hostname.toLowerCase().replace(/\.+$/, "");
  let path: string;
  try { path = decodeURIComponent(u.pathname); } catch { return null; }
  return { host, path: path.replace(/\/{2,}/g, "/") };
}

const isHost = (host: string, name: string) => host === name || host.endsWith(`.${name}`);
/** GitHub hosts that serve a repository's content; each names the repository in its path. */
const GITHUB_HOSTS = new Set(["github.com", "www.github.com", "gist.github.com", "raw.githubusercontent.com", "codeload.github.com", "api.github.com"]);

/** Returns a problem description, or null when the URL may be published on the Build Log. */
export function linkProblem(url: string, repos = sourceRepos()): string | null {
  let u: URL;
  try { u = new URL(url); } catch { return "not a valid URL"; }
  if (u.protocol !== "https:") return "must be https";
  if (u.username || u.password) return "must not contain credentials";
  const n = normalized(u);
  if (!n) return "has malformed percent-encoding in its path";
  const { host, path } = n;
  if (isHost(host, "discord.gg") || isHost(host, "discord.new") || ((isHost(host, "discord.com") || isHost(host, "discordapp.com")) && /^\/invites?(\/|$)/i.test(path))) return "Discord invite links are never published";
  if (GITHUB_HOSTS.has(host)) {
    const segs = path.split("/").filter(Boolean);
    const [owner, repo] = host === "api.github.com" ? (segs[0]?.toLowerCase() === "repos" ? segs.slice(1) : []) : segs;
    if (owner?.toLowerCase() === site.githubHandle.toLowerCase() && repo) {
      const key = `${owner}/${repo.replace(/\.git$/i, "")}`.toLowerCase();
      if (!repos.publicRepos.has(key)) return repos.otherRepos.has(key) ? "repository is not public" : "repository is not verified public in content/sources.json";
    }
  }
  return null;
}

/** https only and no embedded credentials: the schema's own guarantee, so a `javascript:` or `http:` URL can never be loaded or rendered. */
export const isPublishableUrl = (s: string) => { try { const u = new URL(s); return u.protocol === "https:" && !u.username && !u.password; } catch { return false; } };
const httpsUrl = z.string().url().max(300).refine(isPublishableUrl, "must be an https:// URL without credentials");
export const linkSchema = z.object({ label: z.string().trim().min(1).max(60), url: httpsUrl, kind: z.enum(LINK_KINDS) }).strict();
export const entrySchema = z.object({
  id: z.string().regex(ID, "id must be a lowercase slug").max(80),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date must be YYYY-MM-DD").refine((d) => !Number.isNaN(Date.parse(`${d}T12:00:00Z`)) && new Date(`${d}T12:00:00Z`).toISOString().startsWith(d), "not a real date"),
  project: z.string().trim().min(1).max(60),
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(300),
  status: z.enum(STATUSES),
  links: z.array(linkSchema).max(8),
  tags: z.array(z.string().regex(ID, "tags are lowercase slugs").max(40)).max(8),
  image: z.string().regex(/^\/build-log\/[\w.-]+\.(png|jpe?g|webp|avif|gif)$/i, "image must live under /public/build-log/").optional(),
  imageAlt: z.string().trim().min(1).max(200).optional(),
}).strict().refine((e) => !e.image || !!e.imageAlt, { message: "imageAlt is required with image", path: ["imageAlt"] });
export const buildLogSchema = z.array(entrySchema);
export type BuildLogEntry = z.infer<typeof entrySchema>;
export type BuildLogLink = z.infer<typeof linkSchema>;

export class BuildLogError extends Error {}

/** Cross-entry and link-policy checks that a per-entry schema cannot express. Empty array means valid. */
export function buildLogProblems(entries: BuildLogEntry[], contentDir?: string): string[] {
  const problems: string[] = []; const seen = new Set<string>(); const repos = sourceRepos(contentDir);
  entries.forEach((e, i) => {
    if (seen.has(e.id)) problems.push(`build-log ${e.id}: duplicate id`);
    seen.add(e.id);
    if (i > 0 && e.date > entries[i - 1].date) problems.push(`build-log ${e.id}: out of order, entries must be newest first (${e.date} is after ${entries[i - 1].date})`);
    for (const l of e.links) { const p = linkProblem(l.url, repos); if (p) problems.push(`build-log ${e.id}: link "${l.label}" ${p}`); }
    if (e.image && !fs.existsSync(path.join(process.cwd(), "public", e.image))) problems.push(`build-log ${e.id}: image ${e.image} does not exist in public/`);
  });
  return problems;
}

export function parseBuildLog(raw: unknown): BuildLogEntry[] {
  const r = buildLogSchema.safeParse(raw);
  if (!r.success) throw new BuildLogError(`Invalid content in content/${BUILD_LOG_FILE}\n` + r.error.issues.map((i) => `  ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n"));
  return r.data;
}

export function loadBuildLog(contentDir = process.env.CONTENT_DIR || path.join(process.cwd(), "content")): BuildLogEntry[] {
  const file = path.join(contentDir, BUILD_LOG_FILE);
  if (!fs.existsSync(file)) return [];
  let raw: unknown;
  try { raw = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) { throw new BuildLogError(`Cannot parse content/${BUILD_LOG_FILE}: ${(e as Error).message}`); }
  return parseBuildLog(raw);
}

/** Validation entry point used by content:validate. */
export function validateBuildLog(contentDir?: string): string[] {
  return buildLogProblems(loadBuildLog(contentDir), contentDir);
}

export const entryUrl = (id: string) => abs(`/build-log#${id}`);
export const entryDate = (e: BuildLogEntry) => `${e.date}T12:00:00Z`;
export const projectSlug = (e: BuildLogEntry) => slugify(e.project);

export function projectsOf(entries: BuildLogEntry[]): { slug: string; name: string; count: number }[] {
  const m = new Map<string, { slug: string; name: string; count: number }>();
  for (const e of entries) { const s = projectSlug(e); const cur = m.get(s); if (cur) cur.count++; else m.set(s, { slug: s, name: e.project, count: 1 }); }
  return [...m.values()];
}

export const filterByProject = (entries: BuildLogEntry[], slug?: string) => (slug ? entries.filter((e) => projectSlug(e) === slug) : entries);

/** The fixed, string-only parameters sent with every outbound click (GA4 `outbound_click` and Vercel `build_log_click`). No personal data. */
export function trackAttrs(e: BuildLogEntry, l: BuildLogLink) {
  return { "data-track": "outbound_click", "data-vercel-event": "build_log_click", "data-track-project": e.project, "data-track-entry": e.id, "data-track-kind": l.kind, "data-track-host": hostOf(l.url) } as const;
}

export const FEED_PATH = "/build-log/feed.xml";
export const JSON_FEED_PATH = "/build-log/feed.json";

/** One plain-text line per link ("Live: Try it - https://…"), for feed readers that show text only. */
export const linkLines = (e: BuildLogEntry) => e.links.map((l) => `${KIND_LABELS[l.kind]}: ${l.label} - ${l.url}`);
const withLinks = (e: BuildLogEntry) => [e.summary, ...(e.links.length ? ["", ...linkLines(e)] : [])].join("\n");
/** Link kinds that make a good JSON Feed `external_url`: somewhere to try or get the thing, in the entry's own order. */
const EXTERNAL_KINDS: readonly BuildLogLinkKind[] = ["live", "preview", "release"];

export function feedItems(entries: BuildLogEntry[]): FeedItem[] {
  return entries.map((e) => ({ id: entryUrl(e.id), title: `${e.project}: ${e.title}`, url: entryUrl(e.id), summary: withLinks(e), date: entryDate(e), categories: [e.project, STATUS_LABELS[e.status], ...e.tags] }));
}

/**
 * JSON Feed 1.1 (https://www.jsonfeed.org/version/1.1/). Each item's `content_text` ends with its links as plain text and
 * `external_url` is its first live, preview or release link. `_build_log` is a custom-object extension (documented in
 * docs/BUILD_LOG.md, read by the Ultron Discord bot): { project, status, links: [{ label, url, kind }] }.
 */
export function jsonFeed(entries: BuildLogEntry[]) {
  return {
    version: "https://jsonfeed.org/version/1.1",
    title: "Maurice Garcia: build log",
    home_page_url: abs("/build-log"),
    feed_url: abs(JSON_FEED_PATH),
    description: "A dated log of what I'm building, with links to the live demos, previews, releases and source.",
    language: "en-US",
    authors: [{ name: site.name, url: site.url }],
    items: entries.map((e) => {
      const external = e.links.find((l) => EXTERNAL_KINDS.includes(l.kind));
      return {
        id: entryUrl(e.id), url: entryUrl(e.id), ...(external ? { external_url: external.url } : {}),
        title: `${e.project}: ${e.title}`, content_text: withLinks(e), date_published: entryDate(e), tags: [e.project, ...e.tags],
        ...(e.image ? { image: abs(e.image) } : {}),
        _build_log: { project: e.project, status: e.status, links: e.links.map((l) => ({ label: l.label, url: l.url, kind: l.kind })) },
      };
    }),
  };
}
