import { ReleaseBadge } from "@/components/ReleaseBadge";
import type { LiveRelease } from "@/lib/github-releases";

/** Compact live-release strip for project pages that publish GitHub Releases. */
export function ProjectRelease({ release }: { release: LiveRelease }) {
  const apk = release.assets.find((a) => a.name.toLowerCase().endsWith(".apk"));
  return (
    <aside className="proj-release" aria-label="Latest GitHub release">
      <ReleaseBadge release={release} />
      {release.highlights[0] && <p>{release.highlights[0]}</p>}
      <p className="j-actions">
        <a className="btn btn-ghost" href={release.url} rel="noopener noreferrer">Release notes</a>
        {apk && <a className="btn btn-fill" href={apk.url} rel="noopener noreferrer">Download {apk.name}</a>}
      </p>
    </aside>
  );
}
