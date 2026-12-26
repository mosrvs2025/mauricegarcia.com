import { abs, site } from "@/lib/site";

/**
 * One-tap handoff, the way the launcher does it: this demo never answers a question itself and never sends one
 * anywhere (Alfie, the site assistant, is separate: docs/ALFIE.md). It builds a link to the visitor's own assistant; the question travels only when they tap it.
 */
export type Assistant = { id: "claude" | "chatgpt" | "gemini" | "grok"; name: string; /** false: the site has no documented way to fill in its box, so the question is only copied. */ prefill: boolean; url: (prompt: string) => string };

const q = (base: string) => (prompt: string) => `${base}?q=${encodeURIComponent(prompt)}`;

export const ASSISTANTS: Assistant[] = [
  { id: "claude", name: "Claude", prefill: true, url: q("https://claude.ai/new") },
  { id: "chatgpt", name: "ChatGPT", prefill: true, url: q("https://chatgpt.com/") },
  { id: "gemini", name: "Gemini", prefill: false, url: () => "https://gemini.google.com/app" },
  { id: "grok", name: "Grok", prefill: true, url: q("https://grok.com/") },
];

export const MAX_QUESTION = 300;

/** Points the assistant at the site's own machine-readable summary, so it reads sources instead of guessing. */
export function askPrompt(question: string) {
  const text = question.trim().replace(/\s+/g, " ").slice(0, MAX_QUESTION);
  return `My question is about ${site.name} (Maurice Alexander Garcia), an experience engineer. Read ${abs("/llms.txt")} first and answer from it. If the answer isn't there, say so. Question: ${text}`;
}
