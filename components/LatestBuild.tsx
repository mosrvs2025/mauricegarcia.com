import Link from "next/link";
import type { Project } from "@/lib/content/schemas";
import { MATURITY_LABELS } from "@/lib/content/query";
import { PreviewMedia } from "./PreviewMedia";
import { Reveal } from "./Reveal";

/**
 * The newest playable build, directly under the hero. Shares the case-file hub layout (.cf-hub-grid) so every skin and
 * identity already knows how to dress it; the picture is the way in.
 */
export function LatestBuild({ project: p }: { project: Project }) {
  const play = p.links.demo ? new URL(p.links.demo).pathname : `/projects/${p.slug}`;
  return (
    <section className="studio-wrap j-section cf cf-spread cf-hub cf-latest" aria-labelledby="latest-h">
      <Reveal><div className="cf-hub-grid" data-card>
        <figure className="cf-media">
          <a className="cf-play" href={play} aria-label={`Play ${p.title}`} data-track="demo_visit" data-track-project={p.slug}>
            <PreviewMedia title={p.title} image={p.media[0] && { src: p.media[0].src, alt: p.media[0].alt }} preview={p.preview} sizes="(max-width:900px) 100vw, 58vw" />
          </a>
        </figure>
        <div className="cf-copy">
          <p className="eyebrow">Latest project · Built with Claude Opus 5.6</p>
          <h2 className="display" id="latest-h">{p.title}</h2>
          <p className="lede">{p.tagline}</p>
          <p className="cf-said">I asked Claude Opus 5.6 for something that would make me say “how did you do that?” It did, and I&apos;m still not over it. Put headphones on and touch the drop.</p>
          <p className="us-note"><span className="j-tag state">{MATURITY_LABELS[p.maturity]}</span> No video, no game engine. Every frame and every note is made live in your browser.</p>
          <div className="j-actions" data-float-clear>
            <a className="btn btn-fill j-shine" href={play} data-verb="Try it" data-track="demo_visit" data-track-project={p.slug}>Play it now <span aria-hidden="true">→</span></a>
            <Link className="j-link j-arrow" href={`/projects/${p.slug}`} data-verb="Understand it">How it was made</Link>
          </div>
        </div>
      </div></Reveal>
    </section>
  );
}
