import type { Metadata } from "next";
import Link from "next/link";
import { Reveal } from "@/components/Reveal";
import { SparkLink } from "@/components/SparkLink";
import { capabilities } from "@/lib/capabilities";
import { projectBySlug } from "@/lib/content/query";
import { services } from "@/lib/services";

export const metadata: Metadata = {
  title: "What I build",
  description: "Custom software, AI, automation, games and interactive work by Maurice Moe, each with a project you can open. Tell me what you want to build.",
};

const ways = [
  { id: "build", title: "Build something with me", body: "Custom software, automation, an AI integration, or something that doesn't exist yet. You see it working as it grows, not in one big reveal.", cta: "Start a project", href: "/connect", primary: true },
  { id: "hire", title: "Hire me", body: "I build across AI, software, games and mobile, with over a decade in fraud prevention behind it. Tell me about the role.", cta: "Tell me about the role", href: "/connect" },
  { id: "partner", title: "License or partner", body: "Pipeline CRM, Ultimate and Lumen are open to licensing. ThriftScout is open to partnerships.", cta: "Let's talk", href: "/connect" },
  { id: "learn", title: "Learn to build it yourself", body: "Work one-to-one on your own idea, at your level, with whichever tools fit.", cta: "How coaching works", href: "/coaching" },
];

export default function ServicesPage() {
  const specific = services.filter((s) => s.kind === "software");
  return (
    <div className="studio-wrap" style={{ paddingBottom: 90 }}>
      <header className="j-page-head">
        <p className="eyebrow">What I build</p>
        <h1 className="display">Bring me the ambitious version</h1>
        <p className="lede">Software, AI, games, and things that don&apos;t have a name yet. Tell me what you want to exist. If I&apos;m the wrong person for it, I&apos;ll say so.</p>
        <p className="j-actions"><Link className="btn btn-fill j-shine" href="/connect">Start a project</Link><Link className="j-link j-arrow" href="/projects">See the work</Link></p>
      </header>

      <section className="j-section" style={{ paddingTop: 24 }} aria-labelledby="cap-h">
        <Reveal><div className="j-head"><div><p className="eyebrow">Range</p><h2 className="display" id="cap-h">Open the proof</h2></div></div></Reveal>
        <ul className="j-caps">{capabilities.map((c, i) => (
          <Reveal as="li" key={c.id} delay={i * 50} className="j-cap-wrap"><div className="j-cap">
            <h3 className="display">{c.title}</h3><p>{c.line}</p>
            <p className="j-cap-proof">
              {c.proof.map((slug) => projectBySlug(slug)).filter(Boolean).map((p, k) => <span key={p!.slug}>{k > 0 && " · "}<Link className="j-link" href={`/projects/${p!.slug}`}>{p!.title}</Link></span>)}
              {c.href && <Link className="j-link j-arrow" href={c.href}>Start learning</Link>}
            </p>
          </div></Reveal>
        ))}</ul>
      </section>

      <section className="j-section" aria-labelledby="ways-h">
        <Reveal><div className="j-head"><div><p className="eyebrow">Work with me</p><h2 className="display" id="ways-h">Pick a way in</h2></div></div></Reveal>
        <div className="j-ways">
          {ways.map((w, i) => (
            <Reveal key={w.id} delay={i * 60}><div className="j-panel" id={w.id}><h3 className="display">{w.title}</h3><p>{w.body}</p><div className="actions"><Link className={w.primary ? "btn btn-fill j-shine" : "btn btn-ghost"} href={w.href}>{w.cta}</Link></div></div></Reveal>
          ))}
        </div>
      </section>

      <section className="j-section" aria-labelledby="start-h">
        <Reveal><div className="j-head"><div><p className="eyebrow">Common asks</p><h2 className="display" id="start-h">Need one of these?</h2></div></div></Reveal>
        <div className="j-caps">{specific.map((s, i) => (
          <Reveal key={s.slug} delay={i * 40}><article className="j-cap" style={{ height: "100%" }}><h3 className="display">{s.name}</h3><p>{s.summary}</p><p className="j-cap-proof"><SparkLink className="j-link j-arrow" spark={`I'm interested in this: ${s.name}.\n\nHere's my situation: `} data-track="connect_intent" data-track-service={s.slug} aria-label={`Ask about ${s.name}`}>Ask about this</SparkLink></p></article></Reveal>
        ))}</div>
        <p className="j-actions" style={{ marginTop: 28 }}><Link className="btn btn-fill" href="/connect">Tell me what you need</Link></p>
      </section>
    </div>
  );
}
