"use client";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { copyText } from "@/lib/copy-text";
import type { LauncherApp } from "@/lib/launcher/apps";
import { ASSISTANTS, MAX_QUESTION, askPrompt } from "@/lib/launcher/ask";
import { LETTERS, isQuestion, nextLetter, searchApps, startingWith } from "@/lib/launcher/find";
import { useBot, type BotEvent } from "./useBot";

type View = { kind: "home" } | { kind: "letter"; at: number } | { kind: "search"; q: string } | { kind: "ask"; q: string };

function AppRow({ app }: { app: LauncherApp }) {
  return (
    <li><Link href={`/projects/${app.slug}`} className="lp-app" data-bump title={app.tagline}>
      <span className="lp-icon" aria-hidden="true">{app.image ? <Image src={app.image} alt="" width={64} height={64} sizes="34px" /> : app.title.slice(0, 1)}</span>
      <span className="lp-app-name">{app.title}<small>{app.state}{app.demo ? " · live demo" : ""}</small></span>
    </Link></li>
  );
}

/** The letter strip on the edge of the phone. Slide along it and it bends to your finger; arrow keys do the same job. */
function EdgeRail({ filled, at, onPick, onClose }: { filled: Set<string>; at: number | null; onPick: (i: number) => void; onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [finger, setFinger] = useState<number | null>(null); // 0..25, fractional, while sliding
  const pick = (clientY: number) => {
    const b = ref.current!.getBoundingClientRect();
    const f = Math.max(0, Math.min(LETTERS.length - 0.01, ((clientY - b.top) / b.height) * LETTERS.length));
    setFinger(f - 0.5);
    const i = Math.floor(f);
    if (i !== at) { navigator.vibrate?.(4); onPick(i); }
  };
  const count = at === null ? "" : filled.has(LETTERS[at]) ? LETTERS[at] : `${LETTERS[at]}, nothing yet`;
  return (
    <div ref={ref} className="lp-rail" role="slider" tabIndex={0} aria-label="Projects from A to Z" aria-orientation="vertical" aria-valuemin={1} aria-valuemax={26} aria-valuenow={(at ?? 0) + 1} aria-valuetext={count || "No letter chosen"}
      data-sliding={finger === null ? undefined : ""}
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); pick(e.clientY); }}
      onPointerMove={(e) => { if (finger !== null) pick(e.clientY); }}
      onPointerUp={() => setFinger(null)} onPointerCancel={() => setFinger(null)} onLostPointerCapture={() => setFinger(null)}
      onKeyDown={(e) => {
        const dir = e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : 0;
        if (dir) { e.preventDefault(); onPick(nextLetter(filled, at ?? (dir > 0 ? -1 : 26), dir)); }
        else if (e.key === "Home") { e.preventDefault(); onPick(nextLetter(filled, -1, 1)); }
        else if (e.key === "End") { e.preventDefault(); onPick(nextLetter(filled, 26, -1)); }
        else if (e.key === "Escape") onClose();
      }}>
      {LETTERS.map((l, i) => {
        const near = finger === null ? 0 : Math.exp(-((i - finger) ** 2) / 7);
        return <span key={l} aria-hidden="true" data-on={i === at ? "" : undefined} data-empty={filled.has(l) ? undefined : ""} style={{ "--near": near.toFixed(3) } as React.CSSProperties}>{l}</span>;
      })}
    </div>
  );
}

/**
 * A small working launcher whose apps are this site's projects. Alfie can be thrown, the edge strip opens projects by
 * letter, and the search box either finds a project or hands the question to the visitor's own assistant. Nothing
 * typed here is stored, tracked or sent; a question leaves only through the link the visitor taps.
 */
export function Sandbox({ apps, stats, torch, onTorch }: { apps: LauncherApp[]; stats: { projects: number; demos: number }; torch: boolean; onTorch: (on: boolean) => void }) {
  const router = useRouter();
  const screen = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), handle = useRef<HTMLButtonElement>(null), dock = useRef<HTMLFormElement>(null), input = useRef<HTMLInputElement>(null);
  const [view, setView] = useState<View>({ kind: "home" });
  const [now, setNow] = useState<Date | null>(null);
  const [score, setScore] = useState({ bounces: 0, splats: 0, best: 0 });
  const [say, setSay] = useState("");
  const [copied, setCopied] = useState("");

  const onEvent = (e: BotEvent) => {
    if (e.kind === "catch") setSay("Caught him.");
    else if (e.kind === "off") setSay("He let go.");
    else if (e.speed > 200) { // the little settling hops do not count
      setScore((s) => ({ bounces: s.bounces + (e.kind === "bounce" ? 1 : 0), splats: s.splats + (e.kind === "splat" ? 1 : 0), best: Math.max(s.best, Math.round(e.speed)) }));
      if (e.kind === "splat") setSay("Splat. Tap him, drag him off, or wait.");
    }
  };
  const bot = useBot({ screen, canvas, handle, floor: dock, onEvent });

  useEffect(() => { // the clock is the visitor's own; it only ticks when the minute changes
    let t = 0; const tick = () => { const d = new Date(); setNow(d); t = window.setTimeout(tick, 60_050 - (d.getSeconds() * 1000 + d.getMilliseconds())); };
    tick(); return () => clearTimeout(t);
  }, []);

  const favourites = useMemo(() => apps.slice(0, 5), [apps]);
  const filled = useMemo(() => new Set(apps.map((a) => a.title[0].toUpperCase())), [apps]);
  const q = view.kind === "search" ? view.q : "";
  const found = useMemo(() => searchApps(apps, q), [apps, q]);
  const home = () => { setView({ kind: "home" }); setCopied(""); };
  const typed = view.kind === "search" || view.kind === "ask" ? view.q : "";
  const wantsAsk = view.kind === "search" && (isQuestion(q) || found.length === 0);

  const letter = view.kind === "letter" ? LETTERS[view.at] : "";
  const underLetter = letter ? startingWith(apps, letter) : [];
  const prompt = view.kind === "ask" ? askPrompt(view.q) : "";
  const status = say || (view.kind === "letter" ? `${letter}: ${underLetter.length || "no"} project${underLetter.length === 1 ? "" : "s"}` : view.kind === "search" ? `${found.length} found` : "");

  return (
    <div className="lp-body">
      <div className="lp-phone">
        <div ref={screen} className="lp-screen lp-home" onKeyDown={(e) => { if (e.key === "Escape" && view.kind !== "home") { home(); input.current?.blur(); } }}>
          <div className="lp-top">
            <p className="lp-clock" data-bump>{now ? now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: false }) : "--:--"}</p>
            <p className="lp-date">{now ? now.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" }) : " "}</p>
          </div>

          <EdgeRail filled={filled} at={view.kind === "letter" ? view.at : null} onPick={(at) => { setSay(""); setView({ kind: "letter", at }); }} onClose={home} />

          <div className="lp-view">
            {view.kind === "home" && <>
              <Link href="/projects" className="lp-widget lp-stat" data-bump><b>{stats.projects} projects</b><small>{stats.demos} with a live demo</small></Link>
              <div className="lp-cols">
                <ul className="lp-apps" aria-label="Favourites">{favourites.map((a) => <AppRow key={a.slug} app={a} />)}</ul>
                <button type="button" className="lp-widget lp-torch" data-bump aria-pressed={torch} onClick={() => onTorch(!torch)}>
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M7 2h10v3H7zM7 6.5h10L14.5 11v11h-5V11zM11 13v3h2v-3z" fill="currentColor" /></svg>
                  <span>Torch<small>{torch ? "On" : "Off"}</small></span>
                </button>
              </div>
            </>}

            {view.kind === "letter" && <>
              <p className="lp-letter"><b>{letter}</b><button type="button" className="lp-text-btn" onClick={home}>Home</button></p>
              {underLetter.length ? <ul className="lp-apps">{underLetter.map((a) => <AppRow key={a.slug} app={a} />)}</ul> : <p className="lp-none">Nothing under {letter} yet.</p>}
            </>}

            {view.kind === "search" && <>
              {wantsAsk && q.trim() && <button type="button" className="lp-ask-row" onClick={() => setView({ kind: "ask", q })}>{found.length === 0 && !isQuestion(q) ? "Not on this phone. " : ""}Ask an AI about this <span aria-hidden="true">→</span></button>}
              <ul className="lp-apps">{found.slice(0, 12).map((a) => <AppRow key={a.slug} app={a} />)}</ul>
            </>}

            {view.kind === "ask" && (
              <div className="lp-ask">
                <p className="lp-quote">{view.q}</p>
                <h3>That&apos;s not something on this phone</h3>
                <p>I won&apos;t guess. Pass it on with one tap:</p>
                <ul>{ASSISTANTS.map((a) => (
                  <li key={a.id}><a href={a.url(prompt)} target="_blank" rel="noopener noreferrer" onClick={() => { void copyText(prompt).then((ok) => setCopied(ok ? (a.prefill ? "Also copied, in case the box is empty." : `Question copied. Paste it into ${a.name}.`) : "")); }}>Ask {a.name}{!a.prefill && <small>copies it, you paste</small>}</a></li>
                ))}</ul>
                <p className="lp-ask-note" role="status">{copied || "Opens in a new tab with your question and a pointer to this site's own facts. Nothing is sent until you tap."}</p>
              </div>
            )}
          </div>

          <form ref={dock} className="lp-dock" role="search" onSubmit={(e) => {
            e.preventDefault(); if (!typed.trim()) return;
            if (view.kind === "search" && found.length && !isQuestion(q)) router.push(`/projects/${found[0].slug}`);
            else setView({ kind: "ask", q: typed });
          }}>
            <span className="lp-orb" aria-hidden="true" />
            <input ref={input} type="text" enterKeyHint="go" autoComplete="off" maxLength={MAX_QUESTION} placeholder="Search or ask" aria-label="Search the projects or ask a question" value={typed}
              onChange={(e) => { setSay(""); setCopied(""); setView(e.target.value ? { kind: "search", q: e.target.value } : { kind: "home" }); }} />
            {typed && <button type="button" className="lp-clear" aria-label="Clear" onClick={() => { home(); input.current?.focus(); }}>×</button>}
          </form>

          <canvas ref={canvas} className="lp-canvas" aria-hidden="true" />
          <button ref={handle} type="button" className="lp-bot" aria-label="Alfie, a small round helper" aria-describedby="lp-help"
            onClick={(e) => { if (e.detail === 0) { setSay(""); bot.poke(); } }}
            onKeyDown={(e) => {
              const p = e.shiftKey ? 2400 : 760;
              const v = { ArrowLeft: [-p, -260], ArrowRight: [p, -260], ArrowUp: [0, -p], ArrowDown: [0, p] }[e.key];
              if (v) { e.preventDefault(); setSay(""); bot.flick(v[0], v[1]); }
            }} />
        </div>
      </div>

      <div className="lp-side">
        <dl className="lp-score">
          <div><dt>Bounces</dt><dd className="j-num">{score.bounces}</dd></div>
          <div><dt>Splats</dt><dd className="j-num">{score.splats}</dd></div>
          <div><dt>Hardest hit</dt><dd className="j-num">{score.best ? score.best.toLocaleString("en-US") : "0"}<small> px/s</small></dd></div>
        </dl>
        <ul className="lp-tips">
          <li><b>Throw Alfie.</b> Gently and he bounces. Hard at a wall and he splats.</li>
          <li><b>Slide the A to Z edge.</b> Every project is in there.</li>
          <li><b>Search or ask.</b> Try “game”, or ask a real question.</li>
        </ul>
        <p className="lp-foot" id="lp-help">Keyboard: with Alfie focused, arrow keys throw him, Shift throws harder, Enter pops him up or off the wall.</p>
        <p className="lp-foot">A browser sketch of the launcher&apos;s ideas, not the app itself.</p>
        <p className="play-sr" role="status" aria-live="polite">{status}</p>
      </div>
    </div>
  );
}
