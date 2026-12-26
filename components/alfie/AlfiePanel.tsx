"use client";
import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ALFIE_LIMITS, STARTERS, type AlfieLink, type AlfieReply } from "@/lib/alfie/types";
import { trackBoth } from "@/lib/analytics";
import { contactEmail } from "@/lib/contact";
import type { AlfieRequest } from "./AlfieAssistant";
import { AlfieAvatar } from "./AlfieAvatar";
import { AlfieLeadForm } from "./AlfieLeadForm";
import { logAlfie, postAlfie } from "./client";

type Turn = { id: number; from: "you" | "alfie"; text: string; links?: AlfieLink[]; lead?: "offer" | "form" | "sent"; idea?: string; failed?: boolean };
const HELLO: Turn = { id: 0, from: "alfie", text: "Hi, I'm Alfie. I can show you what Maurice has built, find you something to play, or pass him a note." };
const PHONE = "(max-width: 760px)";
/** Topics where the visitor clearly wants to reach Maurice, so the form is already open. Otherwise it is one tap away. */
const FORM_TOPICS = new Set(["hire", "scope", "roles"]);

export function AlfiePanel({ open, request, onClose }: { open: boolean; request: AlfieRequest; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null), log = useRef<HTMLDivElement>(null);
  const [turns, setTurns] = useState<Turn[]>([HELLO]);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const context = useRef<string | undefined>(undefined);
  const nextId = useRef(1), working = useRef(false), handled = useRef(0);
  const add = useCallback((t: Omit<Turn, "id">) => setTurns((all) => [...all, { ...t, id: nextId.current++ }]), []);
  const patch = (id: number, p: Partial<Turn>) => setTurns((all) => all.map((t) => (t.id === id ? { ...t, ...p } : t)));

  const ask = useCallback(async (text: string, source: "typed" | "starter" | "page") => {
    const message = text.trim();
    if (!message || working.current) return;
    working.current = true; setBusy(true); setDraft("");
    add({ from: "you", text: message });
    try {
      const res = await postAlfie("chat", { message, context: context.current });
      const out = await res.json() as AlfieReply & { error?: string };
      if (!res.ok) add({ from: "alfie", text: out.error ?? "Something went wrong on my side. Try again?", failed: true });
      else {
        context.current = out.topic.startsWith("project:") ? out.topic.slice(8) : context.current;
        // Only the topic is measured. The question itself never goes to analytics.
        trackBoth("alfie_message", { topic: out.topic, source });
        add({ from: "alfie", text: out.reply, links: out.links, lead: out.suggestLead ? (FORM_TOPICS.has(out.topic) ? "form" : "offer") : undefined, idea: out.topic === "hire" && source === "typed" && message.length > 30 ? message : undefined });
      }
    } catch { add({ from: "alfie", text: "I can't reach my notes right now. Check your connection and try again.", failed: true }); }
    working.current = false; setBusy(false);
  }, [add]);

  // Native <dialog>: modal (focus trap, backdrop) as a sheet on phones, non-modal beside the page on desktop.
  useEffect(() => {
    const d = dialog.current; if (!d) return;
    if (!open) { if (d.open) d.close(); return; }
    if (!d.open) {
      if (matchMedia(PHONE).matches) d.showModal(); else { d.show(); input.current?.focus({ preventScroll: true }); }
    }
  }, [open]);
  // On the document, not the dialog: sending a form removes the focused button, which leaves focus on the page.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); onClose(); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);
  useEffect(() => {
    if (!open || handled.current === request.n) return;
    handled.current = request.n;
    if (request.lead) add({ from: "alfie", text: "Tell me what you have in mind and I'll take it straight to Maurice.", lead: "form" });
    else if (request.ask) void ask(request.ask, "page");
  }, [open, request, add, ask]);
  // Bring the newest turn to the top of the view, so a long answer is read from its first line.
  useEffect(() => {
    const el = log.current; if (!el || turns.length < 2) return;
    const lastYou = [...el.querySelectorAll<HTMLElement>("[data-from]")].at(turns.at(-1)?.from === "alfie" ? -2 : -1);
    el.scrollTo({ top: lastYou ? lastYou.offsetTop - 12 : el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [turns, busy]);

  const followed = (l: AlfieLink) => {
    const target = l.href.startsWith("/") ? l.href : new URL(l.href).hostname;
    trackBoth("alfie_nav_click", { target }); logAlfie("nav_click", target.replace(/[^a-z0-9:/_-]/gi, "-"));
    if (!l.newTab && matchMedia(PHONE).matches) onClose();
  };
  const card = (l: AlfieLink) => {
    const inner = <>{l.image && <span className="alfie-thumb"><Image src={l.image} alt="" fill sizes="64px" /></span>}<span className="alfie-link-text"><b>{l.label}</b>{l.note && <small>{l.note}</small>}</span><span className="alfie-link-go" aria-hidden="true">{l.newTab ? "↗" : "→"}</span></>;
    return l.newTab
      ? <a className="alfie-link" href={l.href} target="_blank" rel="noopener noreferrer" onClick={() => followed(l)}>{inner}<span className="cx-status"> (opens in a new tab)</span></a>
      : <Link className="alfie-link" href={l.href} onClick={() => followed(l)}>{inner}</Link>;
  };

  return (
    <dialog ref={dialog} className="alfie-panel" aria-label="Alfie, the site assistant" onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === dialog.current && dialog.current?.matches(":modal")) onClose(); }}>
      <div className="alfie-in">
        <header className="alfie-head" data-busy={busy || undefined}>
          <AlfieAvatar /><p><b>Alfie</b><small>{busy ? "Looking…" : "Site assistant"}</small></p>
          <button type="button" className="alfie-close" onClick={onClose} aria-label="Close Alfie"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button>
        </header>
        <div className="alfie-log" ref={log} role="log" aria-live="polite" tabIndex={0} aria-label="Conversation">
          {turns.map((t) => (
            <div key={t.id} className="alfie-turn" data-from={t.from}>
              <p className="alfie-say"><span className="cx-status">{t.from === "you" ? "You: " : "Alfie: "}</span>{t.text}{t.failed && <> You can also email <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.</>}</p>
              {t.lead === "form" && <AlfieLeadForm idea={t.idea} onSent={(name) => { patch(t.id, { lead: "sent" }); add({ from: "alfie", text: `Got it${name ? `, ${name}` : ""}. Your note is with Maurice, and he reads every one himself. Want to look around while you wait?` }); }} />}
              {t.lead === "sent" && <p className="alfie-sent">✓ Note sent</p>}
              {!!t.links?.length && <ul className="alfie-links">{t.links.map((l) => <li key={l.href}>{card(l)}</li>)}</ul>}
              {t.lead === "offer" && <button type="button" className="alfie-chip alfie-chip--hot" onClick={() => patch(t.id, { lead: "form" })}>Leave Maurice a note</button>}
            </div>
          ))}
          {turns.length === 1 && <div className="alfie-starters" role="group" aria-label="Suggestions">{STARTERS.map((s) => <button key={s} type="button" className="alfie-chip" onClick={() => void ask(s, "starter")}>{s}</button>)}</div>}
          {busy && <p className="alfie-dots" aria-hidden="true"><i /><i /><i /></p>}
        </div>
        <form className="alfie-ask" onSubmit={(e) => { e.preventDefault(); void ask(draft, "typed"); }}>
          <input ref={input} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={ALFIE_LIMITS.question} aria-label="Ask Alfie a question" placeholder="Ask about a project" autoComplete="off" enterKeyHint="send" />
          <button type="submit" aria-label="Send" disabled={busy || !draft.trim()}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg></button>
        </form>
        <p className="alfie-fine">Automated answers, sometimes worded by an AI service. Questions may be saved, so keep private details out.</p>
      </div>
    </dialog>
  );
}
