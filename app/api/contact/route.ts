import { contactEmails } from "@/lib/contact-emails";
import { NextResponse } from "next/server";
import { Resend } from "resend";
import { allowSubmission, contactEmail, linkCount, parseInquiry } from "@/lib/contact";
import { newId, saveLead } from "@/lib/alfie/store";

/**
 * The single contact endpoint behind /connect. Message and email are required, name is optional (lib/contact.ts).
 * Origin check, size cap, honeypot, link-flood refusal and a per-client rate limit run before anything is sent.
 * The sender address is fixed; the visitor's address is only ever a validated replyTo. Message bodies are never logged.
 * Success is reported when the lead is saved durably or the email provider accepts the owner notification.
 */
export async function POST(req: Request) {
  const origin = req.headers.get("origin");
  if (origin && origin !== new URL(req.url).origin) return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  const raw = await req.text();
  if (raw.length > 20000) return NextResponse.json({ error: "Request too large" }, { status: 413 });
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid request" }, { status: 400 }); }
  const inquiry = parseInquiry(value);
  if (!inquiry) return NextResponse.json({ error: "Please check your email address and message (10 to 3,000 characters)." }, { status: 400 });
  if (inquiry.companyFax) return NextResponse.json({ error: "Unable to submit this request." }, { status: 400 });
  if (linkCount(inquiry.message) > 3) return NextResponse.json({ error: "That message has several links in it. Please trim it to one or two, or email me directly." }, { status: 400 });
  const client = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown";
  if (!allowSubmission(client)) return NextResponse.json({ error: "A few messages have come from this connection recently. Please wait a few minutes, or email me directly." }, { status: 429 });
  // Both destinations are independent: a failure in one must not prevent the other.
  const saving = (async () => {
    try {
      const saved = await saveLead({ id: newId(), at: new Date().toISOString(), name: inquiry.name, email: inquiry.email, projectIdea: inquiry.message, page: "/contact", sessionId: "contact-form" });
      return saved.durable;
    } catch {
      console.error("Contact lead could not be saved");
      return false;
    }
  })();

  const emailing = async (): Promise<{ ok: boolean; confirmationSent: boolean; status: number; error: string }> => {
    const key = process.env.RESEND_API_KEY?.trim();
    if (!key) return { ok: false, confirmationSent: false, status: 503, error: "Email is temporarily unavailable. Please email Maurice directly." };
    try {
      const { owner, visitor } = contactEmails(inquiry);
      const resend = new Resend(key);
      const from = process.env.CONTACT_FROM_EMAIL?.trim() || "Maurice Moe <noreply@mauricegarcia.com>";
      const { error } = await resend.emails.send({ from, to: contactEmail, replyTo: inquiry.email, ...owner });
      if (error) return { ok: false, confirmationSent: false, status: 502, error: "Email could not be sent. Please try again or email Maurice directly." };
      // Once the owner notification is accepted, never invite a duplicate submission
      // because the secondary confirmation failed.
      let confirmationSent = false;
      try {
        const confirmation = await resend.emails.send({ from, to: inquiry.email, replyTo: contactEmail, ...visitor });
        confirmationSent = !confirmation.error;
        if (!confirmationSent) console.error("Contact confirmation rejected by email provider");
      } catch {
        console.error("Contact confirmation failed");
      }
      return { ok: true, confirmationSent, status: 200, error: "" };
    } catch {
      return { ok: false, confirmationSent: false, status: 502, error: "Email could not be sent. Please try again or email Maurice directly." };
    }
  };

  const [durable, email] = await Promise.all([saving, emailing()]);
  if (durable || email.ok) return NextResponse.json({ ok: true, confirmationSent: email.confirmationSent });
  return NextResponse.json({ error: email.error }, { status: email.status });
}
