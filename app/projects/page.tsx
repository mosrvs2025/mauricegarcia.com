import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { FeaturedGrid } from "@/components/FeaturedGrid";
import { ProjectBrowser } from "@/components/ProjectBrowser";
import { toCard } from "@/lib/content/cards";
import { featuredProjects, listedProjects, MATURITY_HELP, MATURITY_LABELS, TRACK_LABELS } from "@/lib/content/query";

export const metadata: Metadata = {
  title: "Projects",
  description: "Products, interactive experiences and experimental labs, each labelled production, beta, prototype or concept, with what works today and what doesn't.",
};

export default function ProjectsPage() {
  const projects = listedProjects().map(toCard);
  const featured = featuredProjects().map(toCard);
  const tracks = Object.entries(TRACK_LABELS).map(([id, t]) => ({ id, label: t.title }));
  return (
    <div className="studio-wrap">
      <header className="j-page-head">
        <p className="eyebrow">Projects</p>
        <h1 className="display">Useful tools. Strange worlds.</h1>
        <p className="lede"><strong>Products</strong> solve something. <strong>Experiences</strong> are built to be played. <strong>Labs</strong> find out what&apos;s possible. Each one is labelled with how finished it really is.</p>
        <p className="j-actions"><Link className="btn btn-fill j-shine" href="/products">Try the live product demos</Link> <Link className="j-link j-arrow" href="/build-log">Follow the build log</Link></p>
        <dl className="j-legend" aria-label="What the maturity labels mean">
          {Object.entries(MATURITY_LABELS).map(([id, label]) => <div key={id}><dt><span className="j-tag state">{label}</span></dt><dd>{MATURITY_HELP[id]}</dd></div>)}
        </dl>
      </header>
      {featured.length > 0 && (
        <section className="j-section" style={{ paddingTop: 24 }} aria-labelledby="feat-h">
          <div className="j-head"><div><p className="eyebrow">Start here</p><h2 className="display" id="feat-h">The work I&apos;d show first</h2></div></div>
          <p className="j-muted j-hint">Picked by hand. Cards with a ▶ Preview badge play a few seconds from the live site when you hover, focus or scroll to them.</p>
          <FeaturedGrid projects={featured} headingId="feat-h" />
        </section>
      )}
      <section className="j-section" style={{ paddingTop: 24 }} aria-labelledby="all-h">
        <h2 className="display j-subhead" id="all-h">Everything else</h2>
        <Suspense fallback={<p className="j-muted">Loading projects…</p>}><ProjectBrowser projects={projects} tracks={tracks} /></Suspense>
      </section>
    </div>
  );
}
