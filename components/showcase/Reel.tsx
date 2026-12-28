"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CHAPTERS, chaptersFor } from "@/lib/showcase/reel";
import type { Release } from "@/lib/showcase/release";
import { site } from "@/lib/site";
import { Sfx } from "./audio";
import { Section } from "./Section";

/**
 * The playable showcase: one ordinary scrolling page, one section per project, with a sticky switcher that names them all.
 * Only the section most on screen builds and animates its scene, so there is never more than one canvas loop or WebGL sky.
 */
export function Reel({ font, release }: { font: string; release: Release }) {
  const chapters = chaptersFor(release.major);
  const root = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLElement>(null);
  const sfx = useRef<Sfx | null>(null);
  const here = useRef(0);
  const [current, setCurrent] = useState(0);
  const [live, setLive] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [resumes, setResumes] = useState(0);
  const [sound, setSound] = useState(false);
  const [reduced, setReduced] = useState<boolean | null>(null);

  // Site chrome and floating widgets step aside (showcase.css), and the site sky sleeps.
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute("data-immersive", "");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => { setReduced(motion.matches); setPlaying(!motion.matches); };
    set();
    motion.addEventListener("change", set);
    sfx.current = new Sfx();
    return () => { html.removeAttribute("data-immersive"); motion.removeEventListener("change", set); sfx.current?.close(); };
  }, []);

  // Follows the scroll: which section the visitor is in (for the switcher) and which scene should run.
  useEffect(() => {
    const box = root.current, bar = top.current;
    if (!box || !bar) return;
    const sections = Array.from(box.querySelectorAll<HTMLElement>(".sc-section"));
    let raf = 0, wait = 0;
    const measure = () => {
      raf = 0;
      // On a phone on its side the bar scrolls away, so it covers nothing and jumps need no offset.
      const head = getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0, view = window.innerHeight;
      box.style.setProperty("--sc-bar", `${head}px`);
      let at = 0, best = -1, most = 80;
      sections.forEach((s, i) => {
        if (s.getBoundingClientRect().top <= head + (view - head) * 0.4) at = i;
        const r = s.querySelector(".sc-stage")!.getBoundingClientRect();
        const seen = Math.min(r.bottom, view) - Math.max(r.top, head);
        if (seen > most) { most = seen; best = i; }
      });
      here.current = at;
      setCurrent(at);
      // A short pause, so a jump or a fling doesn't build every scene it passes.
      clearTimeout(wait);
      wait = window.setTimeout(() => setLive(best), 120);
    };
    const soon = () => { raf ||= requestAnimationFrame(measure); };
    const sizes = new ResizeObserver(soon);
    sizes.observe(box); sizes.observe(bar);
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    measure();
    // A shared link such as /showcase#echotide: land there again once the header's real height is known.
    const linked = sections.find((s) => `#${s.id}` === location.hash);
    linked?.scrollIntoView();
    return () => { cancelAnimationFrame(raf); clearTimeout(wait); sizes.disconnect(); window.removeEventListener("scroll", soon); window.removeEventListener("resize", soon); };
  }, []);

  const toggleDemo = useCallback(() => { setPlaying((p) => !p); setResumes((n) => n + 1); }, []);
  const toggleSound = useCallback(() => { const a = sfx.current; if (!a) return; a.set(!a.on); setSound(a.on); if (a.on) a.chime(); }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "n" || key === "p") {
        const next = CHAPTERS[here.current + (key === "n" ? 1 : -1)];
        if (next) document.getElementById(next.id)?.scrollIntoView();
      } else if (key === "k") toggleDemo();
      else if (key === "m") toggleSound();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [toggleDemo, toggleSound]);

  return (
    <div ref={root} className="sc-root sc-page" style={{ ["--sc-font" as string]: font }}>
      <header ref={top} className="sc-top">
        <div className="sc-row">
          <Link href="/" className="sc-home" aria-label={`${site.name}, back to the home page`}><span aria-hidden="true">←</span> Maurice Moe</Link>
          <button type="button" className="sc-toggle" onClick={toggleDemo}>{playing ? "Pause demo" : "Play demo"}</button>
          <button type="button" className="sc-toggle" onClick={toggleSound} aria-pressed={sound}>{sound ? "Sound on" : "Sound off"}</button>
        </div>
        <nav className="sc-tabs" aria-label="Jump to a project">
          {chapters.map((c, i) => <a key={c.id} href={`#${c.id}`} aria-current={i === current ? "location" : undefined}>{c.tab}</a>)}
          <Link href="/projects">All projects</Link>
        </nav>
      </header>

      <h1 className="sc-only">Playable showcase</h1>
      {chapters.map((c, i) => (
        <Section key={c.id} chapter={c} chapters={chapters} release={release} index={i} live={live === i} reduced={reduced} playing={playing} resumes={resumes} sfx={sfx} onSound={setSound} />
      ))}
    </div>
  );
}
