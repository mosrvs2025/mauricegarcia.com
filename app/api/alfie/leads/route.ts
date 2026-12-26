import { NextResponse } from "next/server";
import { Resend } from "resend";
import { bearerIsAdmin, cleanPage, cleanSession, readPost } from "@/lib/alfie/guard";
import { listLeads, newId, saveLead } from "@/lib/alfie/store";
import { contactEmail, linkCount, parseInquiry } from "@/lib/contact";
import { contactEmails } from "@/lib/contact-emails";
import { requireOwner } from "@/lib/studio/session";

const noStore = { "Cache-Control": "no-store, private", "X-Robots-Tag": "noindex" };

/**
 * A lead from Alfie's short form. Same validation, honeypot and link rules as /api/contact.
 * Success is reported only when the lead is somewhere Maurice will see it: a database, or an accepted email.
 * (In local development the in-memory buffer counts, so the flow can be tried without any keys.)
 */
export async function POST(req: Request) {
  const post = await readPost(req, "leads", 5, "A few notes have come from this connection recently. Please wait a few minutes.", 20000);
  if (!post.ok) return post.res;
  const { projectIdea, email, name, companyFax } = post.body;
  const inquiry = parseInquiry({ message: projectIdea, email, name, companyFax });
  if (!inquiry) return NextResponse.json({ error: "Please check your email address, and tell Maurice a little more (at least 10 characters)." }, { status: 400 });
  if (inquiry.companyFax) return NextResponse.json({ error: "Unable to submit this request." }, { status: 400 });
  if (linkCount(inquiry.message) > 3) return NextResponse.json({ error: "That note has several links in it. Please trim it to one or two." }, { status: 400 });

  const page = cleanPage(post.body.page);
  const saved = await saveLead({ id: newId(), at: new Date().toISOString(), name: inquiry.name, email: inquiry.email, projectIdea: inquiry.message, page, sessionId: cleanSession(post.body.sessionId) });

  let emailed = false;
  const key = process.env.RESEND_API_KEY?.trim();
  if (key) {
    try {
      const { owner } = contactEmails(inquiry, new Date(), `Alfie, on mauricegarcia.com${page}`);
      const from = process.env.CONTACT_FROM_EMAIL?.trim() || "Maurice Moe <noreply@mauricegarcia.com>";
      const { error } = await new Resend(key).emails.send({ from, to: contactEmail, replyTo: inquiry.email, ...owner });
      emailed = !error;
    } catch { /* reported below */ }
    if (!emailed) console.error("Alfie lead notification was not accepted by the email provider");
  }
  if (!saved.durable && !emailed && process.env.NODE_ENV === "production") return NextResponse.json({ error: "I couldn't deliver that just now, but your note is still here." }, { status: 503 });
  return NextResponse.json({ ok: true }, { headers: noStore });
}

/** Private. Needs the admin bearer token or a signed-in studio session; everyone else gets a 401 and nothing more. */
export async function GET(req: Request) {
  if (!bearerIsAdmin(req.headers.get("authorization")) && !(await requireOwner()).ok) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { ...noStore, "WWW-Authenticate": "Bearer" } });
  const asked = Number(new URL(req.url).searchParams.get("limit"));
  try {
    return NextResponse.json(await listLeads(Number.isInteger(asked) && asked > 0 ? Math.min(asked, 500) : 100), { headers: noStore });
  } catch {
    return NextResponse.json({ error: "The lead store could not be read." }, { status: 502, headers: noStore });
  }
}
