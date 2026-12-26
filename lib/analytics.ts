import { track as vercelTrack } from "@vercel/analytics";

/**
 * Minimal, aggregate-only measurement of meaningful actions. No names, emails or
 * message text are ever sent. Respects Do Not Track and Global Privacy Control.
 */
export type TrackEvent = "demo_visit" | "source_click" | "project_to_contact" | "connect_intent" | "connect_submit" | "feed_click" | "post_read" | "surprise_me" | "style_switch"
  | "outbound_click" | "ultimate_apk_download" | "ultimate_release_click" | "scroll_depth" | "engaged_time" | "drawer_open" | "drawer_to_contact" | "connect_start" | "connect_error" | "web_vital"
  | "alfie_open" | "alfie_message" | "alfie_nav_click" | "alfie_lead_start" | "alfie_lead_submit";

export function track(event: TrackEvent, params: Record<string, string> = {}) {
  if (typeof window === "undefined") return;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;
  const gtag = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag;
  gtag?.("event", event, params);
}

/**
 * Vercel Web Analytics custom event (cookieless, aggregate). Same Do Not Track / Global Privacy Control rule as GA4,
 * strings only, and never names, emails or message text. Elements opt in with data-vercel-event="name" (see ActionTracker).
 */
export function trackVercel(name: string, props: Record<string, string> = {}) {
  if (typeof window === "undefined") return;
  const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;
  vercelTrack(name, props);
}

/** The same aggregate event to GA4 and Vercel. Used by Alfie: topics, targets and counts only, never what a visitor typed. */
export function trackBoth(event: TrackEvent, params: Record<string, string> = {}) {
  track(event, params);
  trackVercel(event, params);
}

/** Version tag inside a GitHub release URL (/releases/download/v3.33.0/X.apk or /releases/tag/v3.33.0), else "". */
export function releaseTagOf(url: string): string {
  return url.match(/\/releases\/(?:download|tag)\/([^/?#]+)/)?.[1] ?? "";
}

/**
 * Attributes for an Ultimate APK download link. Keeps the existing GA4 `outbound_click` (data-track) so older reports
 * stay comparable, and adds the named `ultimate_apk_download` event to GA4 (data-track-also) and to Vercel Web Analytics
 * (data-vercel-event), with the edition and release tag only. ActionTracker reads these.
 */
export function ultimateApkAttrs(edition: string, url: string) {
  const release = releaseTagOf(url);
  return { "data-track": "outbound_click", "data-track-also": "ultimate_apk_download", "data-vercel-event": "ultimate_apk_download", "data-track-project": "ultimate", "data-track-edition": edition, ...(release ? { "data-track-release": release } : {}) } as const;
}

/** Attributes for a link to an Ultimate GitHub release page (tag page, checksums): `ultimate_release_click`. */
export function ultimateReleaseAttrs(kind: "tag" | "list" | "checksums", url: string) {
  const release = releaseTagOf(url);
  return { "data-track": "ultimate_release_click", "data-vercel-event": "ultimate_release_click", "data-track-project": "ultimate", "data-track-kind": kind, ...(release ? { "data-track-release": release } : {}) } as const;
}
