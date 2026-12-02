import fs from "node:fs";
import path from "node:path";
import { BUILD_LOG_FILE, KIND_LABELS, LINK_KINDS, STATUSES, buildLogProblems, entrySchema, loadBuildLog, slugify, type BuildLogEntry } from "../lib/build-log";

/**
 * Prepend one entry to content/build-log.json after validating it.
 *
 *   npm run buildlog:add -- --project "Ultimate Android" --title "Ultimate 2.48.0" --summary "What changed." \
 *     --status shipped --link release="Release v2.48.0=https://github.com/…" --tag android [--date 2026-12-02] [--id slug]
 *
 * --link is kind=label=url (repeatable). The date defaults to today, the id to a slug of the title. Private repositories,
 * non-https URLs and Discord invites are refused. The file is only written when the whole log still validates.
 */
export function parseArgs(argv: string[]): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) throw new Error(`Unexpected argument: ${a}`);
    const key = a.slice(2); const v = argv[++i];
    if (v === undefined || v.startsWith("--")) throw new Error(`--${key} needs a value`);
    (out[key] ??= []).push(v);
  }
  return out;
}

export function buildEntry(args: Record<string, string[]>, today = new Date().toISOString().slice(0, 10)): BuildLogEntry {
  const one = (k: string) => args[k]?.[0];
  for (const k of ["project", "title", "summary", "status"]) if (!one(k)) throw new Error(`--${k} is required`);
  const links = (args.link ?? []).map((spec) => {
    const m = /^([a-z]+)=([^=]+)=(https?:\/\/.+)$/.exec(spec);
    if (!m) throw new Error(`--link must be kind=label=url, got: ${spec}`);
    if (!(LINK_KINDS as readonly string[]).includes(m[1])) throw new Error(`link kind must be one of ${LINK_KINDS.map((k) => `${k} (${KIND_LABELS[k]})`).join(", ")}`);
    return { kind: m[1], label: m[2], url: m[3] };
  });
  const parsed = entrySchema.safeParse({
    id: one("id") ?? slugify(one("title")!), date: one("date") ?? today, project: one("project"), title: one("title"), summary: one("summary"), status: one("status"),
    links, tags: (args.tag ?? []).map(slugify), ...(one("image") ? { image: one("image"), imageAlt: one("image-alt") } : {}),
  });
  if (!parsed.success) throw new Error(parsed.error.issues.map((i) => `${i.path.join(".") || "(root)"}: ${i.message}`).join("\n"));
  return parsed.data;
}

function main() {
  const contentDir = process.env.CONTENT_DIR || path.join(process.cwd(), "content");
  const file = path.join(contentDir, BUILD_LOG_FILE);
  let entry: BuildLogEntry;
  try { entry = buildEntry(parseArgs(process.argv.slice(2))); }
  catch (e) { console.error(`${(e as Error).message}\n\nStatuses: ${STATUSES.join(", ")}. Link kinds: ${LINK_KINDS.join(", ")}.`); process.exit(1); }
  let existing: BuildLogEntry[];
  try { existing = loadBuildLog(contentDir); } catch (e) { console.error((e as Error).message); process.exit(1); }
  const next = [entry, ...existing].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); // stable: the new entry stays first within its date
  const problems = buildLogProblems(next, contentDir);
  if (problems.length) { console.error("Refusing to add the entry:\n" + problems.map((p) => `  - ${p}`).join("\n")); process.exit(1); }
  fs.writeFileSync(file, JSON.stringify(next, null, 2) + "\n");
  console.log(`Added "${entry.id}" (${entry.date}) to ${path.relative(process.cwd(), file) || file}. Review the diff, then commit.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename ?? "")) main();
