import type { BuildLogEntry as Entry } from "@/lib/build-log";
import { KIND_LABELS, STATUS_LABELS, hostOf, isPublishableUrl, trackAttrs } from "@/lib/build-log";
import { BuildLogCopy } from "./BuildLogCopy";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const parts = (d: string) => ({ y: d.slice(0, 4), m: MONTHS[Number(d.slice(5, 7)) - 1], day: String(Number(d.slice(8, 10))) });
const longDate = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

/** The status is always spelled out; solid = shipped, dashed = not finished. Colour never carries it alone. */
export const StatusStamp = ({ status }: { status: Entry["status"] }) => <span className="bl-status" data-status={status}>{STATUS_LABELS[status]}</span>;

export function BuildLogRow({ entry, number }: { entry: Entry; number: number }) {
  const d = parts(entry.date);
  const links = entry.links.filter((l) => isPublishableUrl(l.url)); // defence in depth: the schema already refuses anything but https
  return (
    <li className="bl-entry" id={entry.id}>
      <div className="bl-date">
        <time dateTime={entry.date}><span className="cx-status">{longDate(entry.date)}</span><span className="bl-day" aria-hidden="true">{d.day}</span><span className="bl-month" aria-hidden="true">{d.m} {d.y}</span></time>
        <span className="bl-no">Entry {String(number).padStart(2, "0")}</span>
      </div>
      <div className="bl-body">
        <p className="bl-project">{entry.project}</p>
        <h2 className="display bl-title">{entry.title}</h2>
        <p className="bl-summary">{entry.summary}</p>
        {entry.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <figure className="bl-figure"><img src={entry.image} alt={entry.imageAlt ?? ""} loading="lazy" /></figure>
        )}
        {links.length > 0 && (
          <ul className="bl-links" aria-label={`Links for ${entry.title}`}>
            {links.map((l) => (
              <li key={l.url + l.label}>
                <a className="bl-link" href={l.url} rel="noopener noreferrer" {...trackAttrs(entry, l)}>
                  <span className="bl-kind">{KIND_LABELS[l.kind]}</span>
                  <span className="bl-label">{l.label}</span>
                  <span className="bl-host">{hostOf(l.url)} <span aria-hidden="true">↗</span></span>
                </a>
              </li>
            ))}
          </ul>
        )}
        {entry.tags.length > 0 && <p className="bl-tags">{entry.tags.map((t) => <span key={t}>#{t}</span>)}</p>}
      </div>
      {/* DOM order is tab order: the body's links come first, then the permalink controls, at every width. Only CSS places them. */}
      <div className="bl-side"><StatusStamp status={entry.status} /></div>
      <div className="bl-perma">
        <a href={`#${entry.id}`} aria-label={`Permalink to “${entry.title}”`}>#</a>
        <BuildLogCopy id={entry.id} title={entry.title} />
      </div>
    </li>
  );
}
