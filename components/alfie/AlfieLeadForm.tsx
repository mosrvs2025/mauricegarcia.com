"use client";
import { useRef, useState } from "react";
import { trackBoth } from "@/lib/analytics";
import { CONTACT_LIMITS, EMAIL_PATTERN, contactEmail } from "@/lib/contact";
import { logAlfie, postAlfie } from "./client";

/** Alfie's short note form: an email, an idea, and a name if they like. Errors say what happened, and never claim a delivery that failed. */
export function AlfieLeadForm({ idea = "", onSent }: { idea?: string; onSent: (name: string) => void }) {
  const [state, setState] = useState<"idle" | "sending">("idle");
  const [error, setError] = useState<{ text: string; mail?: boolean } | null>(null);
  const started = useRef(false);
  const start = () => { if (started.current) return; started.current = true; trackBoth("alfie_lead_start", { place: "alfie" }); logAlfie("lead_start", "form"); };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    start();
    const form = e.currentTarget, data = new FormData(form);
    const value = (k: string) => String(data.get(k) ?? "").trim();
    const bad = value("projectIdea").length < CONTACT_LIMITS.messageMin ? "projectIdea" : !EMAIL_PATTERN.test(value("email")) ? "email" : null;
    if (bad) {
      setError({ text: bad === "email" ? "Maurice needs an email address he can reply to." : "Tell him a little more. A sentence is enough." });
      form.querySelector<HTMLElement>(`[name="${bad}"]`)?.focus();
      return;
    }
    setState("sending"); setError(null);
    try {
      const res = await postAlfie("leads", { name: value("name"), email: value("email"), projectIdea: value("projectIdea"), companyFax: value("companyFax") });
      const out = await res.json().catch(() => ({})) as { error?: string };
      if (!res.ok) { setError({ text: out.error ?? "I couldn't deliver that just now.", mail: res.status >= 429 }); setState("idle"); return; }
      trackBoth("alfie_lead_submit", { place: "alfie" });
      onSent(value("name").split(/\s+/)[0] ?? "");
    } catch {
      setError({ text: "That didn't go through. Your note is still here, so try again.", mail: true }); setState("idle");
    }
  }

  return (
    <form className="alfie-form" onSubmit={submit} onInput={start} noValidate aria-label="Leave Maurice a note">
      <label>What do you want to build?<textarea name="projectIdea" rows={3} required maxLength={CONTACT_LIMITS.messageMax} defaultValue={idea} placeholder="Rough is fine" /></label>
      <div className="alfie-two">
        <label>Email<input name="email" type="email" required autoComplete="email" inputMode="email" maxLength={CONTACT_LIMITS.emailMax} /></label>
        <label><span>Name <small>(optional)</small></span><input name="name" autoComplete="name" maxLength={CONTACT_LIMITS.nameMax} /></label>
      </div>
      <div className="alfie-trap" aria-hidden="true"><label>Leave this empty<input name="companyFax" tabIndex={-1} autoComplete="off" /></label></div>
      <p className="alfie-error" role="alert">{error && <>{error.text}{error.mail && <> Or email <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</>}</>}</p>
      <button type="submit" className="btn btn-fill btn-sm" disabled={state === "sending"}>{state === "sending" ? "Sending…" : "Send to Maurice"}</button>
    </form>
  );
}
