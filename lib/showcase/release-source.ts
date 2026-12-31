/**
 * Reads the latest release from the game's source and turns developer notes into visitor copy. Pure apart from the
 * injected `fetch`, so it is tested on its own. Only lib/showcase/echotide-source.ts (server only) may supply the repo.
 */
import { parse } from "@babel/parser";
import { VERSION, curatedFor, toRelease, type Highlight, type Release } from "./release";

/** How long a fetched file is reused, in seconds. The showcase pages export the same number. */
export const REVALIDATE_SECONDS = 600;
const TIMEOUT_MS = 5000;

export const validRepo = (repo: string | undefined): repo is string =>
  !!repo && /^[A-Za-z0-9][A-Za-z0-9-]{0,38}\/[A-Za-z0-9._-]{1,100}$/.test(repo) && !/\/\.{1,2}$/.test(repo);

export function parseVersion(packageJson: string): string | null {
  try {
    const v: unknown = JSON.parse(packageJson)?.version;
    return typeof v === "string" && VERSION.test(v) ? v : null;
  } catch {
    return null;
  }
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, e: string) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? all;
    const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n <= 0x10ffff ? String.fromCodePoint(n) : all;
  });

export type Commit = { title: string; body: string };

/** Entries of GitHub's commits feed, newest first. The message is HTML inside XML, so it is decoded twice. */
export function parseFeed(xml: string): Commit[] {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, entry]) => {
    const title = decode(entry.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "").trim();
    const html = decode(entry.match(/<content[^>]*>([\s\S]*?)<\/content>/)?.[1] ?? "").trim();
    const message = decode(html.replace(/^<pre[^>]*>|<\/pre>$/g, ""));
    const [subject, ...body] = message.split("\n");
    const prefix = title.replace(/(?:…|\.{3})$/, "");
    const full = prefix !== title && subject.startsWith(prefix) && subject.length > title.length;
    return { title: full ? subject.trim() : title, body: body.join("\n").trim() };
  });
}

/** Does this text name the release? "v9" and "v9.0" do for 9.0.x; "v9.1" does not. */
function names(text: string, version: string): boolean {
  const [major, minor] = version.split(".");
  return [...text.matchAll(/\bv(\d+)(?:\.(\d+))?/gi)].some(([, a, b]) => a === major && (b === undefined || b === minor));
}

/** Bullets or paragraphs about the project rather than the game. */
const BOOKKEEPING = /\b(tests?|specs?|readme|changelog|docs?|documentation|package(-lock)?|bump(s|ed)?|versions?|lint|typecheck|build|ci|deploy(ed|ment)?|refactor(s|ed|ing)?|chore|merged?|commit|branch|pr)\b/i;
/** Attribution and trailers. */
const ATTRIBUTION = /^(model|co-authored-by|signed-off-by|generated (with|by)|reviewed-by|author|credits?)\b|\b(claude|anthropic|opus|sonnet|haiku|fable|gpt|openai|gemini|grok|(?<!discovery )codex|copilot)\b|@/i;
/** Internals: identifiers, paths, storage, layout plumbing. A line that still has any of these is dropped, not patched up. */
const TECHNICAL = [
  /[`{}<>\\=|]|\w\(|\(\)|=>|::|https?:/,
  /[\w-]+\/[\w.-]+\/|\b[\w-]+\.(tsx?|jsx?|mjs|cjs|json|md|css|html|py|sh|ya?ml|png|webp|glsl)\b|\b(src|lib|app|tests?|public|dist)\//i,
  /\b[a-z]+[A-Z]\w*|\b[A-Z][a-z0-9]+[A-Z]\w*|\b[a-z0-9]+_[a-z0-9_]+\b|\b[A-Z0-9]+_[A-Z0-9_]+\b/,
  /\b(local ?storage|session ?storage|indexed ?db|hud|dom|z-index|css|schema|serializ\w*|state machine|api|webgl|shader|npm|regression|fixture)\b/i,
];

/** Read only literal player copy. In particular, never evaluate icon expressions. */
function playerNotes(source: string, version: string): Highlight[] {
  try {
    const { program } = parse(source, { sourceType: "module", plugins: ["typescript"] });
    const declarations = program.body.flatMap((statement) => {
      const node = statement.type === "ExportNamedDeclaration" ? statement.declaration : statement;
      return node?.type === "VariableDeclaration" && node.kind === "const" ? node.declarations : [];
    });
    const value = (name: string) => declarations.find(({ id }) => id.type === "Identifier" && id.name === name)?.init;
    const newsVersion = value("VERSION");
    const items = value("ITEMS");
    if (newsVersion?.type !== "StringLiteral" || newsVersion.value !== version.split(".")[0] || items?.type !== "ArrayExpression") return [];

    const notes: Highlight[] = [];
    for (const item of items.elements) {
      if (item?.type !== "ArrayExpression" || item.elements.length !== 3) return [];
      const [icon, label, description] = item.elements;
      if (!icon || icon.type === "SpreadElement" || label?.type !== "StringLiteral" || description?.type !== "StringLiteral") return [];
      const title = label.value.trim(), text = description.value.trim();
      if (!title || !text || title.length > 80 || text.length > 300) continue;
      // "Test your skills" is player copy. Keep the stricter rules for developer notes.
      if ([title, text].some((s) => ATTRIBUTION.test(s) || TECHNICAL.some((r) => r.test(s)) ||
        BOOKKEEPING.test(s.replace(/\btest\b/gi, "")) ||
        /\b(unit|integration|automated|smoke) test\b|\btest (suite|coverage|cases?|runner|files?|passed|failed)\b/i.test(s))) continue;
      notes.push({ title, text });
    }
    return notes;
  } catch {
    return [];
  }
}

const clip = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** One developer bullet as a short visitor line, or null if it is not for visitors. */
export function cleanLine(raw: string): Highlight | null {
  let line = raw.replace(/\*\*|__/g, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim();
  if (ATTRIBUTION.test(line) || BOOKKEEPING.test(line)) return null;
  // Asides that hold code or paths go; the sentence around them stays.
  line = line.replace(/\s*\(([^()]*(\(\))?[^()]*)\)/g, (all, inner: string) => (TECHNICAL.some((r) => r.test(inner)) ? "" : all));
  if (TECHNICAL.some((r) => r.test(line))) return null;
  line = line.replace(/^(feat|fix)(\([^)]*\))?!?:\s*/i, "").replace(/^(add(s|ed)?|implement(s|ed)?|introduce(s|d)?)\s+(an?\s+|the\s+)?/i, "").replace(/\s*(->|→)\s*/g, " to ").replace(/[\s;,.:]+$/, "");
  const split = line.match(/^([^:.]{3,40}):\s+(.+)$/) ?? line.match(/^(.{3,40}?)\s+[—–-]\s+(.+)$/);
  const text = clip(split ? split[2] : line);
  if (text.length < 12 || text.length > 200) return null;
  return { ...(split && { title: clip(split[1]) }), text: `${text}.`.replace(/([!?…])\.$/, "$1") };
}

/** Bullets, with wrapped continuation lines joined back on. Without bullets, the first sentence of each paragraph. */
export function cleanNotes(markdown: string): Highlight[] {
  const bullets: string[] = [], paragraphs: string[] = [];
  let open: string[] | null = null;
  for (const line of markdown.replace(/```[\s\S]*?```/g, "").split("\n")) {
    const bullet = line.match(/^\s*(?:[-*•]|\d+\.)\s+(.*)$/);
    if (bullet) { bullets.push(bullet[1]); open = bullets; }
    else if (!line.trim() || /^\s*(#|\|)/.test(line)) open = null;
    else if (open) open[open.length - 1] += ` ${line.trim()}`;
    else { paragraphs.push(line.trim()); open = paragraphs; }
  }
  const lines = bullets.length ? bullets : paragraphs.map((p) => p.split(/(?<=[.!?])\s/)[0]);
  const seen = new Set<string>();
  return lines.flatMap((l) => { const h = cleanLine(l); if (!h || seen.has(h.text)) return []; seen.add(h.text); return [h]; }).slice(0, 6);
}

/** The subtitle of a release commit, such as "ECHOTIDE v9: Night Tides". */
const headline = (title: string) => title.match(/\bv\d+(?:\.\d+)*\s*(?:[:—–]|\s-\s)\s*(.+)$/i)?.[1] ?? title.match(/^Merge\b.*\bv\d+(?:\.\d+)*\s*\((.+?)\)/i)?.[1];

/** Notes from the commits that name the release: the most detailed one wins, else its headline. */
export function commitNotes(commits: Commit[], version: string): { notes: Highlight[]; headline?: string } {
  const named = commits.filter((c) => names(c.title, version));
  const notes = named.map((c) => cleanNotes(c.body)).sort((a, b) => b.length - a.length)[0] ?? [];
  return { notes, headline: named.map((c) => headline(c.title)).find(Boolean) };
}

const words = (s: string) => new Set((s.toLowerCase().match(/[a-z]{4,}/g) ?? []).map((w) => w.replace(/(ies|y|s)$/, "")));

/** The README section for the release: a heading that names it, or one sharing a word with the release headline. */
export function readmeNotes(readme: string, version: string, subtitle = ""): Highlight[] {
  const sections = readme.split(/^(?=## )/m).filter((s) => s.startsWith("## ")).map((s) => ({ heading: s.slice(3, s.indexOf("\n")), body: s.slice(s.indexOf("\n") + 1) }));
  const wanted = words(subtitle);
  const section = sections.find((s) => names(s.heading, version)) ?? sections.find((s) => [...words(s.heading)].some((w) => wanted.has(w)));
  return section ? cleanNotes(section.body) : [];
}

// Newest first. Never cross into another release or guess when the marker is missing.
function laterCommits(history: Commit[], version: string): Commit[] | null {
  const boundary = history.findIndex(({ title }) => /^(?:Merge )?(?:ECHOTIDE\s+|release\s+)?v\d+\b/i.test(title));
  if (boundary < 0) return null;
  return names(history[boundary].title, version) ? history.slice(0, boundary) : [];
}

function longerHistory(json: string): Commit[] {
  try {
    return JSON.parse(json).map(({ commit }: { commit: { message: string } }) => {
      const [title, ...body] = commit.message.split("\n");
      return { title, body: body.join("\n").trim() };
    });
  } catch {
    return [];
  }
}

const noise = /\b(wip|unfinished|incomplete|maintenance|fixups?|fix(es|ed)?|squash|revert|debug|checks?|cleanup|hotfix|work in progress|pull request|testing|broken|todo)\b/i;
const subject = (s: string) => s.replace(/\s*\(([^()]*)\)$/, (all, aside: string) =>
  ATTRIBUTION.test(aside) ? "" : all).replace(/^(?:Merge )?ECHOTIDE:\s*|^Merge ECHOTIDE\s+|^feat(?:\([^)]*\))?!?:\s*/i, "").trim();

function mergeSummary(commit: Commit, inline: string | undefined): string {
  if (!inline) {
    // Older PR subjects contain branch names. Only their body is visitor copy.
    if (/^Merge pull request #\d+ /i.test(commit.title)) return subject(commit.body.split("\n")[0]);
    if (/^(?:Merge ECHOTIDE\b|feat(?:\([^)]*\))?!?:|ECHOTIDE:.*\(#\d+\)$)/i.test(commit.title)) {
      return subject(commit.title.replace(/\s*\(#\d+\)$/, ""));
    }
    return "";
  }

  const title = subject(inline).replace(/^ECHOTIDE\s+/i, "");
  // Remove only a final, separately joined fix. Keep earlier feature conjunctions.
  const feature = title.replace(/\s+and\s+(?:(?!and\b)[\w-]+\s+){0,4}fix(?:es)?$/i, "");
  const check = feature === title ? title : title.replace(/fix(?:es)?$/i, "");
  if (noise.test(check) || BOOKKEEPING.test(title)) return "";
  const description = commit.body.split("\n").map((line) => line.trim())
    .find((line) => line && !/^(?:model|co-authored-by|signed-off-by|reviewed-by):/i.test(line));
  return description ? subject(description) : feature;
}

function additions(history: Commit[], players: Highlight[]): Highlight[] {
  const result: Highlight[] = [];
  const covered = words(players.map(({ title, text }) => title + " " + text).join(" "));
  for (const commit of history) {
    const inline = commit.title.match(/^Merge pull request #\d+:\s*(.+)$/i)?.[1];
    const summary = mergeSummary(commit, inline);
    if (!summary || noise.test(summary) || /…$|\.\.\.$|\bv\d+\b/i.test(summary)) continue;
    const line = cleanLine(summary);
    if (!line) continue;
    const topic = [...words(summary)].filter((w) => !["with", "from", "that", "into", "more"].includes(w));
    if (!topic.length || topic.filter((w) => covered.has(w)).length >= Math.min(2, topic.length)) continue;

    // A matching feature commit can have a richer opening paragraph than the merge.
    const detail = inline ? undefined : history.find((c) => c !== commit && subject(c.title) === summary);
    const intro = detail?.body.split(/\n\s*\n/)[0].replace(/\s+/g, " ").trim() ?? "";
    const concise = intro.length > 200 ? intro.replace(/\s*\([^()]{60,}\)/g, "") : intro;
    const visitorIntro = concise.replace(/\s+streamed one at a time\b/gi, "");
    const richer = !/^[-*#]/.test(visitorIntro) && !noise.test(visitorIntro) && cleanLine(visitorIntro);
    const label = line.text.split(",")[0];
    if (richer && !line.title && label.length <= 40 && !richer.title) {
      result.push({ title: clip(label), text: richer.text });
    } else if (!line.title && label.length <= 24 && line.text.split(",").length >= 3) {
      result.push({ title: clip(label), text: clip(line.text.slice(label.length + 1).trim()) });
    } else {
      result.push(line);
    }
    topic.forEach((w) => covered.add(w));
  }
  return result;
}

export type Fetcher = (url: string, init: RequestInit & { next?: { revalidate: number } }) => Promise<Response>;

/** The latest release, or null when the version cannot be read. Notes are fetched only for releases without curated copy. */
export async function loadRelease(repo: string | undefined, fetcher: Fetcher = fetch): Promise<Release | null> {
  if (!validRepo(repo)) return null;
  const get = async (url: string) => {
    try {
      const res = await fetcher(url, { next: { revalidate: REVALIDATE_SECONDS }, signal: AbortSignal.timeout(TIMEOUT_MS) });
      return res.ok ? await res.text() : null;
    } catch {
      return null;
    }
  };
  const raw = `https://raw.githubusercontent.com/${repo}/main`;
  const version = parseVersion((await get(`${raw}/package.json`)) ?? "");
  if (!version) return null;
  if (curatedFor(version)) return toRelease(version);
  // Match whole names so a short owner handle doesn't suppress unrelated words.
  const identifiers = repo.split("/").map((id) => new RegExp(`(?<![\\w-])${id.replaceAll(".", "\\.")}(?![\\w-])`, "i"));
  const safe = (notes: Highlight[]) => notes.filter(({ title = "", text }) =>
    !identifiers.some((id) => [title, text].some((s) => id.test(s))));
  const news = await get(`${raw}/src/ui/News.ts`);
  const players = news ? safe(playerNotes(news, version)) : [];
  const history = parseFeed((await get(`https://github.com/${repo}/commits/main.atom`)) ?? "");
  if (players.length) {
    // Only spend an API request if the short Atom window has lost the release marker.
    const later = laterCommits(history, version) ?? (history.length
      ? laterCommits(longerHistory((await get(`https://api.github.com/repos/${repo}/commits?per_page=100`)) ?? ""), version)
      : null);
    const extra = safe(additions(later ?? [], players)).slice(0, 4);
    return toRelease(version, extra.length ? [...extra, ...players].slice(0, 6) : players);
  }
  const commits = commitNotes(history, version);
  let notes = safe(commits.notes);
  if (!notes.length) notes = safe(readmeNotes((await get(`${raw}/README.md`)) ?? "", version, commits.headline));
  if (!notes.length && commits.headline) {
    const line = cleanLine(commits.headline);
    if (line) notes = safe([line]);
  }
  return toRelease(version, notes);
}

