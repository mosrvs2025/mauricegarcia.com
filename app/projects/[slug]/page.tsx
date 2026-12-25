import type { Metadata } from "next";
import { Gallery } from "@/components/Gallery";
import Link from "next/link";
import { SparkLink } from "@/components/SparkLink";
import { sparkFor } from "@/lib/spark";
import { notFound } from "next/navigation";
import { ProjectRelease } from "@/components/ProjectRelease";
import { Proposed, StateTag, UpdateItem } from "@/components/ProjectParts";
import { ReleaseBadge } from "@/components/ReleaseBadge";
import { UltimateDownloads } from "@/components/UltimateDownloads";
import { editionAsset } from "@/lib/github-releases";
import { ultimateApkAttrs, ultimateReleaseAttrs } from "@/lib/analytics";
import { formatDate, projectBySlug, shownProjects, CHANNEL_LABELS, MATURITY_HELP, MATURITY_LABELS, THEME_LABELS, TRACK_LABELS, updatesForProject, postsForProject, listedProjects } from "@/lib/content/query";
import { isListed, isProposed } from "@/lib/content/visibility";
import { getLatestRelease, getUltimateRelease, githubRepoFromUrl } from "@/lib/github-releases";
import { LauncherStage } from "@/components/launcher/LauncherStage";
import { launcherApps } from "@/lib/launcher/apps";
import { ldScript, projectLd } from "@/lib/jsonld";
import { site } from "@/lib/site";

export const dynamicParams = false;
export const revalidate = 900;
export const generateStaticParams = () => shownProjects().map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = projectBySlug((await params).slug);
  if (!p) return {};
  return {
    title: p.title, description: p.tagline,
    alternates: { canonical: `/projects/${p.slug}` },
    robots: isListed(p) ? undefined : { index: false, follow: false },
    openGraph: { title: `${p.title} · ${site.name}`, description: p.tagline, type: "article", url: `/projects/${p.slug}` },
    twitter: { card: "summary_large_image", title: p.title, description: p.tagline },
  };
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const p = projectBySlug((await params).slug);
  if (!p) notFound();
  const updates = updatesForProject(p.id);
  const posts = postsForProject(p.id);
  const apps = p.slug === "ultimate" ? listedProjects() : [];
  const ultimate = p.slug === "ultimate" ? await getUltimateRelease() : null;
  const repo = githubRepoFromUrl(p.links.repo);
  // Other public repos are checked only when a token is present, so an unauthenticated build still has quota for Ultimate.
  const live = ultimate ?? (repo && process.env.GITHUB_TOKEN?.trim() ? await getLatestRelease(repo) : null);
  const lastChange = live?.publishedAt?.slice(0, 10) ?? p.dates.lastChange;
  const lastChangeSource = live ? `GitHub release ${live.tag}` : p.dates.lastChangeSource;
  return (
    <article className="studio-wrap j-article">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldScript(projectLd(p)) }} />
      <header className="j-page-head">
        <p className="eyebrow"><Link href="/projects" className="j-link">Projects</Link> / {p.themes.map((t) => THEME_LABELS[t]).join(" · ")}</p>
        <h1 className="display">{p.title}</h1>
        <p className="lede">{p.tagline}</p>
        <div className="j-tags" style={{ marginTop: 18 }}><StateTag project={p} />{isProposed(p) && <Proposed />}</div>
        {ultimate && <ReleaseBadge release={ultimate} trackUltimate />}
        {p.stateNote && <p className="j-muted" style={{ marginTop: 12, maxWidth: "40em" }}>{p.stateNote}</p>}
        <div className="j-actions">
          {ultimate && editionAsset(ultimate, "squeeze") && <a className="btn btn-fill" href={editionAsset(ultimate, "squeeze")!.url} rel="noopener noreferrer" {...ultimateApkAttrs("squeeze", editionAsset(ultimate, "squeeze")!.url)}>Download Squeeze</a>}
          {ultimate && editionAsset(ultimate, "ultimatePlus") && <a className="btn btn-ghost" href={editionAsset(ultimate, "ultimatePlus")!.url} rel="noopener noreferrer" {...ultimateApkAttrs("ultimatePlus", editionAsset(ultimate, "ultimatePlus")!.url)}>Download Ultimate+</a>}
          {p.links.demo && <a className="btn btn-fill" href={p.links.demo} rel="noopener noreferrer" data-track="demo_visit" data-track-project={p.slug}>{p.themes.includes("games") ? "▶ Play now" : p.links.other.find((l) => l.url === p.links.demo)?.label || "Live site"}</a>}
          {p.links.repo && <a className={ultimate ? "j-link j-arrow" : "btn btn-ghost"} href={p.links.repo} rel="noopener noreferrer" data-track="source_click" data-track-project={p.slug}>See the source</a>}
          {p.links.other.filter((l) => l.url !== p.links.demo).map((l) => {
            const releaseLink = /\/releases(\/|$)/.test(l.url);
            const href = releaseLink && live ? live.url : l.url;
            return <a key={l.url} className="j-link j-arrow" href={href} rel="noopener noreferrer" {...(ultimate && releaseLink ? ultimateReleaseAttrs("tag", href) : ultimate && /\/ultimate\/?$/.test(l.url) ? { "data-track": "demo_visit", "data-track-project": "ultimate", "data-vercel-event": "ultimate_film_open" } : {})}>{releaseLink && live ? `Release ${live.tag}` : l.label}</a>;
          })}
          <SparkLink className="j-link j-arrow" spark={sparkFor(p.title)} data-track="project_to_contact" data-track-project={p.slug}>Talk to me about this</SparkLink>
        </div>
      </header>

      {p.slug === "ultimate" && (
        <section className="lp-section" aria-labelledby="lp-h">
          <h2 className="display" id="lp-h">See the launcher, then try it</h2>
          <LauncherStage apps={launcherApps(apps)} stats={{ projects: apps.length, demos: apps.filter((a) => a.links.demo).length }} />
        </section>
      )}
      {ultimate && <UltimateDownloads release={ultimate} />}
      {!ultimate && live && <ProjectRelease release={live} />}

      <Gallery title={p.title} media={p.media} preview={p.preview} captured={p.preview?.capturedAt ? formatDate(p.preview.capturedAt) : p.media[0]?.capturedAt ? formatDate(p.media[0].capturedAt) : undefined} />

      <dl className="j-facts">
        <div><dt>Maturity</dt><dd>{MATURITY_LABELS[p.maturity]} <span className="j-muted">· {MATURITY_HELP[p.maturity]}</span></dd></div>
        <div><dt>Track</dt><dd><Link className="j-link" href={`/projects?track=${p.track}`}>{TRACK_LABELS[p.track].title}</Link></dd></div>
        {lastChange && <div><dt>Last change</dt><dd>{formatDate(lastChange)}{lastChangeSource ? <span className="j-muted"> · {lastChangeSource}</span> : null}</dd></div>}
        <div><dt>Page last reviewed</dt><dd>{formatDate(p.dates.reviewed)}</dd></div>
        {p.openTo.length > 0 && <div><dt>Open to</dt><dd>{p.openTo.map((c) => CHANNEL_LABELS[c]).join(", ")} <span className="j-muted">· conversations, not claims of traction</span></dd></div>}
        {p.ai.assisted === "yes" && <div><dt>Built with</dt><dd>AI coding assistants. {p.ai.note}</dd></div>}
      </dl>

      <section className="j-block"><h2>Why it exists</h2><p>{p.problem}</p></section>
      <section className="j-block"><h2>Who it's for</h2><p>{p.audience}</p></section>
      <section className="j-block"><h2>What I did</h2><div><p>{p.contribution}</p>{p.upstream && <p style={{ marginTop: 12 }}><strong>Upstream work:</strong> built on <a className="j-link" href={p.upstream.url} rel="noopener noreferrer">{p.upstream.name}</a>{p.upstream.license ? ` (${p.upstream.license})` : ""}. {p.upstream.note}</p>}</div></section>
      {p.worksToday.length > 0 && <section className="j-block"><h2>What works today</h2><ul>{p.worksToday.map((w) => <li key={w}>{w}</li>)}</ul></section>}
      {p.caseStudy && (
        <section className="j-callout j-case" aria-labelledby="case-h">
          <p className="eyebrow">Case study</p>
          <h2 className="display" id="case-h">How it was built</h2>
          <ol className="j-case-steps">{p.caseStudy.approach.map((a) => <li key={a}>{a}</li>)}</ol>
          {p.caseStudy.decisions.length > 0 && <>
            <h3>Key decisions</h3>
            <dl className="j-case-decisions">{p.caseStudy.decisions.map((d) => <div key={d.choice}><dt>{d.choice}</dt><dd>{d.why}</dd></div>)}</dl>
          </>}
          {p.caseStudy.outcome && <><h3>Outcome</h3><p>{p.caseStudy.outcome}</p></>}
          <p className="j-muted" style={{ marginTop: 14, fontSize: ".85rem" }}>Source: {p.caseStudy.source}</p>
        </section>
      )}
      {p.limitations.length > 0 && <section className="j-block"><h2>Limitations</h2><ul>{p.limitations.map((w) => <li key={w}>{w}</li>)}</ul></section>}
      {p.evidence.length > 0 && <section className="j-block"><h2>Evidence</h2><ul>{p.evidence.map((e) => <li key={e.url}><a className="j-link" href={e.url} rel="noopener noreferrer" {...(p.slug === "ultimate" && e.kind === "release" ? ultimateReleaseAttrs("list", e.url) : {})}>{e.label}</a>{e.verifiedAt ? <span className="j-muted"> · checked {formatDate(e.verifiedAt)}</span> : null}</li>)}</ul></section>}

      {updates.length > 0 && <section className="j-block"><h2>Updates</h2><ul className="j-updates">{updates.map((u) => <UpdateItem key={u.id} update={u} />)}</ul></section>}
      {posts.length > 0 && <section className="j-block"><h2>Writing</h2><ul>{posts.map((w) => <li key={w.id}><Link className="j-link" href={`/writing/${w.slug}`}>{w.title}</Link></li>)}</ul></section>}

      <section className="j-block"><h2>About this page</h2><p className="j-muted">{p.disclosure.note}{p.disclosure.documentedAt ? ` Documented ${formatDate(p.disclosure.documentedAt)}.` : ""}</p></section>

      <section className="j-callout" style={{ marginTop: 40 }} aria-labelledby="involve">
        <h2 className="display" id="involve">Get involved</h2>
        <p className="j-muted" style={{ marginBottom: 12 }}>{p.involve.headline}</p>
        <ul>{p.involve.asks.map((a) => <li key={a}>{a}</li>)}</ul>
        <SparkLink className="btn btn-fill" spark={sparkFor(p.title)} data-track="project_to_contact" data-track-project={p.slug}>Write to me about {p.title}</SparkLink>
      </section>
    </article>
  );
}
