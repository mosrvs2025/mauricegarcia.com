import { NextResponse, after } from "next/server";
import { answer } from "@/lib/alfie/engine";
import { cleanPage, cleanSession, doNotRecord, readPost } from "@/lib/alfie/guard";
import { enhance } from "@/lib/alfie/llm";
import { newId, redact, saveInteraction } from "@/lib/alfie/store";
import { ALFIE_LIMITS } from "@/lib/alfie/types";
import { listedProjects } from "@/lib/content/query";

/** A visitor's question in, { reply, links, suggestLead, topic } out. Works with no keys; see lib/alfie/engine.ts and llm.ts. */
export async function POST(req: Request) {
  const post = await readPost(req, "chat", 40, "That's a lot of questions! Give me a few minutes.");
  if (!post.ok) return post.res;
  const { message, context, sessionId, page } = post.body;
  const question = typeof message === "string" ? message.trim() : "";
  if (!question || question.length > ALFIE_LIMITS.question) return NextResponse.json({ error: `Questions can be up to ${ALFIE_LIMITS.question} characters.` }, { status: 400 });
  const projects = listedProjects();
  const result = await enhance(question, answer(question, projects, typeof context === "string" ? context.slice(0, 80) : undefined), projects);
  if (!doNotRecord(req)) after(() => saveInteraction({ id: newId(), at: new Date().toISOString(), sessionId: cleanSession(sessionId), action: "message", topic: result.topic, page: cleanPage(page), question: redact(question) }));
  return NextResponse.json(result, { headers: { "Cache-Control": "no-store" } });
}
