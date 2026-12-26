import { after } from "next/server";
import { cleanPage, cleanSession, cleanTopic, doNotRecord, readPost } from "@/lib/alfie/guard";
import { newId, saveInteraction } from "@/lib/alfie/store";
import { ALFIE_ACTIONS, type AlfieAction } from "@/lib/alfie/types";

/** Structured widget events only (opened, link followed, form started). Free text is not accepted. */
export async function POST(req: Request) {
  const post = await readPost(req, "log", 80, "Too many events", 1000);
  if (!post.ok) return post.res;
  const { action, topic, page, sessionId } = post.body;
  if (!ALFIE_ACTIONS.includes(action as AlfieAction)) return Response.json({ error: "Unknown action" }, { status: 400 });
  if (!doNotRecord(req)) after(() => saveInteraction({ id: newId(), at: new Date().toISOString(), sessionId: cleanSession(sessionId), action: action as AlfieAction, topic: cleanTopic(topic), page: cleanPage(page) }));
  return new Response(null, { status: 204 });
}
