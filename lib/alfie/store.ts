import crypto from "node:crypto";

/**
 * Where Alfie's interactions and leads go. The first configured backend wins:
 *   1. Supabase REST   SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY   (tables: docs/ALFIE.md)
 *   2. Upstash / Vercel KV REST   KV_REST_API_URL + KV_REST_API_TOKEN
 * Every record also goes to an in-memory ring buffer (development and previews) and one structured log line.
 * The log line never holds a name, an email address or anything a visitor wrote: logs are kept and shared more loosely
 * than a database, and the contact form follows the same rule.
 */
export type Interaction = {
  id: string; at: string; sessionId: string;
  action: "message" | "open" | "nav_click" | "lead_start" | "lead_submit";
  topic: string; page: string;
  /** What was asked, with emails and phone numbers removed. Stored in the database only. */
  question?: string;
};
export type Lead = { id: string; at: string; name: string; email: string; projectIdea: string; page: string; sessionId: string };
export type Backend = "supabase" | "kv" | "memory";

const TIMEOUT_MS = 4000;
const RING = 200;
const TABLES = { interaction: "alfie_interactions", lead: "alfie_leads" } as const;
type Kind = keyof typeof TABLES;

// On globalThis because each route handler can be bundled with its own copy of this module.
type Memory = { interaction: Interaction[]; lead: Lead[] };
const g = globalThis as typeof globalThis & { __alfieMemory?: Memory };
const memory = (): Memory => (g.__alfieMemory ??= { interaction: [], lead: [] });

type Env = Record<string, string | undefined>;
const base = (url: string) => url.trim().replace(/\/+$/, "");
export function backend(env: Env = process.env): Backend {
  if (env.SUPABASE_URL?.trim() && env.SUPABASE_SERVICE_ROLE_KEY?.trim()) return "supabase";
  if (env.KV_REST_API_URL?.trim() && env.KV_REST_API_TOKEN?.trim()) return "kv";
  return "memory";
}

export const newId = () => crypto.randomUUID();
/** Emails and phone-like numbers are removed before a question is stored. */
export const redact = (text: string) => text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, "[email]").replace(/\+?\d[\d\s().-]{7,}\d/g, "[number]");

const toRow = (r: Interaction | Lead) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`), v]));
const fromRow = (r: Record<string, unknown>) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase()), v]));

function supabase(path: string, init: RequestInit = {}) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!.trim();
  return fetch(`${base(process.env.SUPABASE_URL!)}/rest/v1/${path}`, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { apikey: key, ...(key.startsWith("sb_secret_") ? {} : { Authorization: `Bearer ${key}` }), "Content-Type": "application/json", ...init.headers } });
}
async function kv(commands: (string | number)[][]) {
  const res = await fetch(`${base(process.env.KV_REST_API_URL!)}/pipeline`, { method: "POST", cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Authorization: `Bearer ${process.env.KV_REST_API_TOKEN!.trim()}`, "Content-Type": "application/json" }, body: JSON.stringify(commands) });
  if (!res.ok) throw new Error(`status ${res.status}`);
  const out = await res.json() as { result?: unknown; error?: string }[];
  if (out.some((r) => r.error)) throw new Error("command rejected");
  return out.map((r) => r.result);
}

async function save(kind: Kind, record: Interaction | Lead): Promise<{ durable: boolean; backend: Backend }> {
  const ring = memory()[kind] as (Interaction | Lead)[];
  ring.unshift(record); ring.length = Math.min(ring.length, RING);
  const to = backend();
  let durable = false;
  try {
    if (to === "supabase") {
      const res = await supabase(TABLES[kind], { method: "POST", headers: { Prefer: "return=minimal" }, body: JSON.stringify(toRow(record)) });
      if (!res.ok) throw new Error(`status ${res.status}`);
      durable = true;
    } else if (to === "kv") {
      const key = TABLES[kind];
      // Leads are never trimmed; interactions keep the newest 5,000.
      await kv([["LPUSH", key, JSON.stringify(record)], ...(kind === "interaction" ? [["LTRIM", key, 0, 4999]] : [])]);
      durable = true;
    }
  } catch (e) {
    console.error(JSON.stringify({ type: "alfie_store_error", kind, backend: to, reason: e instanceof Error ? e.message.slice(0, 80) : "unknown" }));
  }
  return { durable, backend: to };
}

export async function saveInteraction(i: Interaction) {
  const result = await save("interaction", i);
  console.info(JSON.stringify({ type: "alfie_interaction", id: i.id, at: i.at, sessionId: i.sessionId, action: i.action, topic: i.topic, page: i.page, ...(i.question ? { questionLength: i.question.length } : {}), ...result }));
  return result;
}

export async function saveLead(l: Lead) {
  const result = await save("lead", l);
  console.info(JSON.stringify({ type: "alfie_lead", id: l.id, at: l.at, sessionId: l.sessionId, page: l.page, named: Boolean(l.name), ideaLength: l.projectIdea.length, ...result }));
  return result;
}

/** Newest first. Callers must have checked authorization (lib/alfie/guard.ts). Throws when a configured backend cannot be read. */
export async function listLeads(limit = 100): Promise<{ leads: Lead[]; backend: Backend }> {
  const to = backend();
  if (to === "supabase") {
    const res = await supabase(`${TABLES.lead}?select=*&order=at.desc&limit=${limit}`);
    if (!res.ok) throw new Error(`status ${res.status}`);
    return { leads: (await res.json() as Record<string, unknown>[]).map((r) => fromRow(r) as Lead), backend: to };
  }
  if (to === "kv") {
    const [rows] = await kv([["LRANGE", TABLES.lead, 0, limit - 1]]);
    return { leads: (rows as string[]).map((r) => JSON.parse(r) as Lead), backend: to };
  }
  return { leads: memory().lead.slice(0, limit), backend: to };
}
export const recentInteractions = (limit = 50) => memory().interaction.slice(0, limit);
export const resetMemory = () => { g.__alfieMemory = undefined; };
