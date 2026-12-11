import type { Metadata } from "next";
import Link from "next/link";
import { BuildLogRow } from "@/components/BuildLogEntry";
import { FEED_PATH, JSON_FEED_PATH, filterByProject, loadBuildLog, projectsOf, slugify } from "@/lib/build-log";
import { BuildLogGrokCredit } from "@/components/GrokBotReferral";
import { formatDate } from "@/lib/content/query";
import { site } from "@/lib/site";

export const metadata: Metadata = {
  title: "Build log",
  description: `A dated log of what ${site.name} is building: what shipped, what is in preview, and where to try or inspect each one.`,
  alternates: { canonical: "/build-log", types: { "application/rss+xml": [{ url: FEED_PATH, title: `${site.name}: build log` }], "application/feed+json": [{ url: JSON_FEED_PATH, title: `${site.name}: build log (JSON Feed)` }] } },
};

export default async function BuildLogPage({ searchParams }: { searchParams: Promise<{ project?: string | string[] }> }) {
  const raw = (await searchParams).project;
  const wanted = slugify(Array.isArray(raw) ? raw[0] ?? "" : raw ?? "");
  const all = loadBuildLog();
  const projects = projectsOf(all);
  const active = projects.find((p) => p.slug === wanted);
  const shown = filterByProject(all, wanted || undefined); // an unknown project shows nothing, never everything
  const total = all.length;
  return (
    <div className="studio-wrap">
      <header className="j-page-head bl-head">
        <p className="eyebrow">Build log</p>
        <h1 className="display">Logged as it ships</h1>
        <p className="lede">A dated ledger of what I have shipped, put up as a preview or started, each with a link to try or inspect it. Entries are written by hand from what is actually published, and unfinished work says so in the status column.</p>
        {total > 0 && <p className="bl-count">{total} entries · {projects.length} projects · latest {formatDate(all[0].date)}</p>}
        <p className="j-actions">
          <a className="j-link j-arrow" href={FEED_PATH} data-track="feed_click" data-vercel-event="feed_click" data-track-feed="build-log-rss">RSS feed</a>
          <a className="j-link j-arrow" href={JSON_FEED_PATH} data-track="feed_click" data-vercel-event="feed_click" data-track-feed="build-log-json">JSON feed</a>
        </p>
        <BuildLogGrokCredit />
      </header>
      <section className="j-section" style={{ paddingTop: 24 }} aria-label="Entries">
        <nav className="bl-filter" aria-label="Filter by project">
          <Link href="/build-log" aria-current={wanted ? undefined : "page"} scroll={false}>All projects <span>{total}</span></Link>
          {projects.map((p) => <Link key={p.slug} href={`/build-log?project=${p.slug}`} aria-current={active?.slug === p.slug ? "page" : undefined} scroll={false}>{p.name} <span>{p.count}</span></Link>)}
        </nav>
        {wanted && !active && <p className="j-empty">No entries for that project. <Link className="j-link" href="/build-log">Show all entries</Link></p>}
        {total === 0 && !wanted && <p className="j-empty">Nothing logged yet.</p>}
        {shown.length > 0 && (
          <ol className="bl-ledger" aria-label={active ? `Entries for ${active.name}, newest first` : "All entries, newest first"}>
            {shown.map((e) => <BuildLogRow key={e.id} entry={e} number={total - all.indexOf(e)} />)}
          </ol>
        )}
      </section>
    </div>
  );
}
