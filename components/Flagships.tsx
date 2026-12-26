import Link from "next/link";
import type { ProjectCard } from "@/lib/content/cards";
import { plateWords } from "@/lib/cabinet";
import { DarkPlate } from "./DarkPlate";
import { PreviewMedia } from "./PreviewMedia";
import { Reveal } from "./Reveal";

/** The six to see first, in order, with the way in. `href` overrides the demo link when the newest build lives on this site. */
export const FLAGSHIPS = [
  { slug: "ultimate", line: "A whole toolbox for your Android phone, in one app.", action: "Try it here", href: "/ultimate" },
  { slug: "aetheris", line: "A private observatory of stars, tarot, runes and numbers.", action: "Open Aetheris" },
  { slug: "ultron", line: "Helps run a Discord server and tells the story of what shipped.", action: "Open Ultron", note: "Discord login" },
  { slug: "realmbreak", line: "A villain lands on your floor. Fight back.", action: "Play" },
  { slug: "single-sun", line: "Play a melody. Five worlds sing it back.", action: "Play", href: "/single-sun" },
  { slug: "thornwild", line: "Nine worlds, five companions, six giant guardians.", action: "Play" },
] as const satisfies readonly { slug: string; line: string; action: string; href?: string; note?: string }[];

export function Flagships({ projects }: { projects: ProjectCard[] }) {
  const items = FLAGSHIPS.flatMap((f) => { const p = projects.find((x) => x.slug === f.slug); return p ? [{ f, p }] : []; });
  return (
    <section className="studio-wrap j-section fl" aria-labelledby="fl-h">
      <Reveal><div className="j-head"><div><h2 className="display" id="fl-h">Open these first.</h2><p className="fl-sub">Three tools and three games. They all run in your browser.</p></div><Link href="/projects" className="j-link j-arrow">All projects</Link></div></Reveal>
      <ul className="fl-grid">
        {items.map(({ f, p }, i) => {
          const words = p.image ? undefined : plateWords[p.slug];
          const href = "href" in f ? f.href : p.demo;
          return (
            <li key={p.slug} className={`fl-card fl-${p.slug}`} data-card>
              <div className="fl-media">{words ? <DarkPlate words={words} /> : <PreviewMedia title={p.title} image={p.image} preview={p.preview} sizes={i === 0 ? "(max-width:900px) 100vw, 58vw" : "(max-width:900px) 50vw, 40vw"} />}</div>
              <div className="fl-body">
                <h3 className="display"><Link href={`/projects/${p.slug}`} className="fl-link">{p.title}</Link></h3>
                <p>{f.line}</p>
                <div className="fl-foot" data-float-clear>
                  {href && <a className="fl-go" href={href} data-track="demo_visit" data-track-project={p.slug} aria-label={`${f.action}: ${p.title}`}>{f.action} <span aria-hidden="true">↗</span></a>}
                  <span className="fl-state">{p.stateLabel}{"note" in f ? ` · ${f.note}` : ""}</span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
