import { ultimateReleaseAttrs } from "@/lib/analytics";
import { formatDate } from "@/lib/content/query";
import type { LiveRelease } from "@/lib/github-releases";

export function ReleaseBadge({ release, synced, trackUltimate }: { release: LiveRelease; synced?: boolean; trackUltimate?: boolean }) {
  const day = release.publishedAt ? formatDate(release.publishedAt) : null;
  return (
    <p className="rel-badge">
      <span className="rel-live">{synced === false || release.source === "fallback" ? "Release snapshot" : "Auto-synced from GitHub Releases"}</span>
      <a className="j-link" href={release.url} rel="noopener noreferrer" {...(trackUltimate ? ultimateReleaseAttrs("tag", release.url) : {})}>{release.tag}</a>
      {release.prerelease && <span className="j-tag">Pre-release</span>}
      {day && <time dateTime={release.publishedAt ?? undefined}>{day}</time>}
    </p>
  );
}
