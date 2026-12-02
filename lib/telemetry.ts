/**
 * Privacy rules for Vercel Web Analytics and Speed Insights, kept free of React so the tests can exercise them.
 * Mirrors the GA4 rule (components/Analytics.tsx, lib/analytics.ts): Do Not Track and Global Privacy Control switch
 * measurement off, and what is measured is the page path only: never a query string or fragment (a Stripe
 * `session_id` rides in the query of /shop/success), and nothing at all from the owner's /studio or from /api.
 */
export type Opt = { doNotTrack?: string | null; globalPrivacyControl?: boolean };

export const optedOut = (nav?: Opt) => !nav || nav.doNotTrack === "1" || !!nav.globalPrivacyControl;

/** Paths whose visits are never measured. Matched on whole segments after percent-decoding and slash collapsing. */
const PRIVATE_PATHS = /^\/(studio|shop\/success|api)(\/|$)/i;

function decoded(pathname: string): string {
  let p = pathname;
  try { p = decodeURIComponent(p); } catch { /* malformed escapes: judge the raw path */ }
  return p.replace(/\/{2,}/g, "/");
}

/** The URL to report (origin + path, no query, no hash), or null when the page must not be measured. */
export function cleanTelemetryUrl(url: string): string | null {
  const absolute = /^[a-z][a-z0-9+.-]*:/i.test(url);
  let u: URL;
  try { u = new URL(url, "https://placeholder.invalid"); } catch { return null; }
  if (PRIVATE_PATHS.test(u.pathname) || PRIVATE_PATHS.test(decoded(u.pathname))) return null;
  u.search = ""; u.hash = "";
  return absolute ? u.toString() : u.pathname;
}

/** Shared by both beforeSend hooks: returns the event with a cleaned url, or null to drop it. */
export function scrubEvent<T extends { url: string }>(event: T, nav?: Opt): T | null {
  if (optedOut(nav)) return null;
  const url = cleanTelemetryUrl(event.url);
  return url === null ? null : { ...event, url };
}
