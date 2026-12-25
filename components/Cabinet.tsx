"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { track } from "@/lib/analytics";
import type { Drawer } from "@/lib/cabinet";
import type { ProjectCard } from "@/lib/content/cards";
import { saveSpark, sparkFor, sparkFromIdea } from "@/lib/spark";
import { DarkPlate } from "./DarkPlate";
import { PreviewMedia } from "./PreviewMedia";
import { SparkLink } from "./SparkLink";

type Item = { drawer: Drawer; card: ProjectCard; words?: string[] };
const YOURS = "yours";
const pad = (n: number) => String(n).padStart(2, "0");

/**
 * Nine drawers labelled with questions. One opens at a time; its tray sits right after it in the DOM and spans the grid,
 * and dense auto-flow lets the neighbouring drawers fill the row above, so it works at any column count.
 */
export function Cabinet({ items, total }: { items: Item[]; total: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const [idea, setIdea] = useState("");
  const [nudge, setNudge] = useState(false);
  const tray = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const count = items.length + 1;

  const toggle = (id: string) => {
    if (open === id) { setOpen(null); return; }
    setOpen(id);
    if (!seen.includes(id)) { setSeen([...seen, id]); track("drawer_open", { drawer: id }); }
  };

  // A tray can open below the fold (always, on a phone), so bring it into view without moving more than needed.
  useEffect(() => {
    const el = tray.current; if (!open || !el) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = requestAnimationFrame(() => el.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" }));
    return () => cancelAnimationFrame(id);
  }, [open]);

  const sendIdea = (e: FormEvent) => {
    e.preventDefault();
    const spark = sparkFromIdea(idea);
    if (!spark) { setNudge(true); input.current?.focus(); return; }
    saveSpark(spark);
    track("drawer_to_contact", { drawer: YOURS });
    router.push("/connect");
  };

  const front = (id: string, n: number, question: string, name: string, state: string) => {
    const isOpen = open === id;
    return (
      <button type="button" className="cab-drawer" data-kind={state.toLowerCase()} data-seen={seen.includes(id) || undefined} aria-expanded={isOpen} aria-controls={isOpen ? `tray-${id}` : undefined} onClick={() => toggle(id)}>
        <span className="cab-slot" aria-hidden="true" />
        <span className="cab-front">
          <span className="cab-top"><span className="j-num">{pad(n)}</span><span className="cab-state">{seen.includes(id) ? name : state}</span></span>
          <span className="cab-q display"><em>What if</em> {question}</span>
          <span className="cab-pull" aria-hidden="true" />
        </span>
      </button>
    );
  };

  return (
    <section id="cabinet" className="studio-wrap j-section cab" aria-labelledby="cab-h">
      <div className="j-head">
        <div><p className="eyebrow">The cabinet</p><h2 className="display" id="cab-h">Everything I build starts with “what if.”</h2></div>
        <p className="cab-count" role="status">{seen.length === 0 ? `${count} drawers. One is locked. One is yours.` : seen.length < count ? `${seen.length} of ${count} opened` : "All nine. I like you already."}</p>
      </div>
      <div className="cab-grid" data-float-clear>
        {items.map(({ drawer: d, card, words }, i) => (
          <div className="cab-item" key={d.slug}>
            {front(d.slug, i + 1, d.question, card.title, d.locked ? "Locked" : "Closed")}
            {open === d.slug && (
              <div ref={tray} id={`tray-${d.slug}`} className="cab-tray" role="group" aria-label={card.title}>
                <div className="cab-media" data-card>
                  {words ? <DarkPlate words={words} /> : <PreviewMedia title={card.title} image={card.image} preview={card.preview} sizes="(max-width:900px) 100vw, 56vw" />}
                </div>
                <div className="cab-copy">
                  <p><span className="j-tag state">{card.stateLabel}</span></p>
                  <h3 className="display">{card.title}</h3>
                  <p className="cab-reveal">{d.reveal}</p>
                  <p className="cab-catch"><b>The catch:</b> {d.catch}</p>
                  <div className="cab-actions">
                    {!d.locked && (d.open ?? card.demo) && <a className="btn btn-fill" href={d.open ?? card.demo} {...(d.open ? {} : { target: "_blank", rel: "noopener noreferrer" })} data-track="demo_visit" data-track-project={d.slug}>Open it <span aria-hidden="true">{d.open ? "→" : "↗"}</span></a>}
                    <SparkLink spark={sparkFor(card.title)} className={d.locked ? "btn btn-fill" : "j-link"} data-track="drawer_to_contact" data-track-drawer={d.slug}>I want something like this</SparkLink>
                    <Link className="j-link" href={`/projects/${d.slug}`}>The full story</Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        ))}
        <div className="cab-item">
          {front(YOURS, count, "you filled this one?", "Yours", "Empty")}
          {open === YOURS && (
            <div ref={tray} id={`tray-${YOURS}`} className="cab-tray cab-tray--yours" role="group" aria-label="Your idea">
              <form onSubmit={sendIdea} noValidate>
                <label className="display" htmlFor="cab-idea">What if…</label>
                <input ref={input} id="cab-idea" value={idea} maxLength={200} autoComplete="off" placeholder="my shop could quote a job from one photo" aria-describedby="cab-idea-note" onChange={(e) => { setIdea(e.target.value); setNudge(false); }} />
                <p id="cab-idea-note" className={nudge ? "cab-note cab-note--ask" : "cab-note"} role={nudge ? "alert" : undefined}>{nudge ? "Finish the sentence first. Strange is fine." : "Finish the sentence. It goes with you to the contact form, and nothing is sent until you press send there."}</p>
                <button type="submit" className="btn btn-fill">Let&apos;s find out <span aria-hidden="true">→</span></button>
              </form>
            </div>
          )}
        </div>
      </div>
      <div className="cab-foot">
        {seen.length === count
          ? <button type="button" className="j-link" onClick={(e) => window.dispatchEvent(new CustomEvent("mg:open-secret-shelf", { detail: e.currentTarget }))}>There&apos;s one more place to look</button>
          : <Link className="j-link j-arrow" href="/projects">Not a drawer person? See all {total} projects</Link>}
      </div>
    </section>
  );
}
