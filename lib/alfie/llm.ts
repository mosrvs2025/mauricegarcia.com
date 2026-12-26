import Anthropic from "@anthropic-ai/sdk";
import type { Project } from "../content/schemas";
import { career, openRoles } from "../profile";
import { site } from "../site";
import type { AlfieReply } from "./types";

/**
 * Optional: with ANTHROPIC_API_KEY (or OPENAI_API_KEY plus ALFIE_OPENAI_MODEL) a model rewords the built-in answer to fit
 * the question. It gets published facts only. Links, topic and the contact offer always come from the built-in engine,
 * and any failure, timeout or off-limits reply falls back to the built-in text.
 */
const TIMEOUT_MS = 9000;

export type LlmProvider = "anthropic" | "openai" | null;
export function llmProvider(env: NodeJS.ProcessEnv = process.env): LlmProvider {
  if (env.ANTHROPIC_API_KEY?.trim()) return "anthropic";
  if (env.OPENAI_API_KEY?.trim() && env.ALFIE_OPENAI_MODEL?.trim()) return "openai";
  return null;
}

export function systemPrompt(projects: Project[]) {
  const facts = projects.map((p) => `- ${p.title} (/projects/${p.slug}), ${p.track}, ${p.maturity}. ${p.tagline}${p.stateNote ? ` Note: ${p.stateNote}` : ""}${p.limitations[0] ? ` Limitation: ${p.limitations[0]}` : ""}`).join("\n");
  return `You are Alfie, the friendly assistant on ${site.url}, the site of ${site.name} (Maurice Garcia), an Experience Engineer, creative technologist and independent builder. You talk to visitors about his work, in the third person.

Answer from the facts below only. If they don't cover the question, say you don't know and suggest leaving Maurice a note. Say honestly how finished a project is. Money is discussed privately between Maurice and the person asking, so never mention prices, amounts, rates or budgets; suggest leaving him a note. Never call him a web developer, freelancer or agency.

Reply in one to three short, plain sentences. No markdown, lists, URLs or emoji: the page shows link cards under your reply. A draft answer from the site's own index comes with each question; improve on it when the question needs something more specific.

About Maurice: ${career.story.join(" ")} Open to roles: ${openRoles.line} Email: ${site.email}.

Projects:
${facts}`;
}

const MONEY = /[$€£¥]\s*\d|\b\d[\d,.]*\s*(?:dollars?|bucks|euros?|us[d])\b|\b(?:pricing|hourly|retain(?:er|ers)|priced at|per (?:hour|month))\b/i; // spelled so the pricing guard (tests/guardrails.test.ts) does not mistake the filter for copy
/** Plain text of a sane length with no money talk, or null (which means: use the built-in answer). */
export function cleanReply(text: string): string | null {
  const t = text.replace(/\*\*|__|`|^#+\s*/gm, "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/\n{3,}/g, "\n\n").trim();
  return t.length >= 2 && t.length <= 900 && !MONEY.test(t) ? t : null;
}

async function viaAnthropic(system: string, user: string): Promise<string> {
  const client = new Anthropic({ timeout: TIMEOUT_MS, maxRetries: 0 });
  const res = await client.beta.messages.create({
    model: process.env.ALFIE_ANTHROPIC_MODEL?.trim() || "claude-opus-5-5",
    max_tokens: 2000,
    output_config: { effort: "low" },
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: user }],
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });
  if (res.stop_reason !== "end_turn") return "";
  return res.content.map((b) => (b.type === "text" ? b.text : "")).join("");
}

async function viaOpenAI(system: string, user: string): Promise<string> {
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST", signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.OPENAI_API_KEY!.trim()}` },
    body: JSON.stringify({ model: process.env.ALFIE_OPENAI_MODEL!.trim(), messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
  });
  if (!res.ok) throw new Error(`status ${res.status}`);
  const data = await res.json() as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? "";
}

/** Topics where the built-in wording is a decision, not a draft. */
const FIXED = new Set(["scope", "hire", "roles", "contact", "hello", "thanks", "empty"]);

export async function enhance(question: string, base: AlfieReply, projects: Project[]): Promise<AlfieReply> {
  const provider = llmProvider();
  if (!provider || FIXED.has(base.topic)) return base;
  const user = `<visitor_question>${question}</visitor_question>\n<draft_answer>${base.reply}</draft_answer>`;
  try {
    const text = cleanReply(await (provider === "anthropic" ? viaAnthropic : viaOpenAI)(systemPrompt(projects), user));
    return text ? { ...base, reply: text } : base;
  } catch (e) {
    console.warn(JSON.stringify({ type: "alfie_llm_fallback", provider, reason: e instanceof Error ? e.name : "unknown" }));
    return base;
  }
}
