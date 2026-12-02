import Link from "next/link";
import { loadBuildLog } from "@/lib/build-log";
import { StatusStamp } from "./BuildLogEntry";
import { formatDate } from "@/lib/content/query";

/** "Latest from the build log": the three newest entries, each linking to its anchor on /build-log. */
export function BuildLogStrip() {
  const latest = loadBuildLog().slice(0, 3);
  if (latest.length === 0) return null;
  return (
    <section className="studio-wrap j-section" aria-labelledby="bl-strip-h">
      <div className="j-head">
        <div><p className="eyebrow">Build log</p><h2 className="display" id="bl-strip-h">Latest from the build log</h2></div>
        <Link href="/build-log" className="j-link j-arrow">Open the build log</Link>
      </div>
      <ol className="bl-strip">
        {latest.map((e) => (
          <li key={e.id}>
            <time dateTime={e.date}>{formatDate(e.date)}</time>
            <div><p className="bl-project">{e.project}</p><Link className="bl-strip-title display" href={`/build-log#${e.id}`}>{e.title}</Link></div>
            <StatusStamp status={e.status} />
          </li>
        ))}
      </ol>
    </section>
  );
}
