import { track as vercelTrack } from "@vercel/analytics";

/**
 * Minimal, aggregate-only measurement of meaningful actions. No names, emails or
 * message text are ever sent. Respects Do Not Track and Global Privacy Control.
 */
export type TrackEvent = "demo_visit" | "source_click" | "project_to_contact" | "connect_intent" | "connect_submit" | "feed_click" | "post_read" | "surprise_me" | "style_switch"
  | "outbound_click" | "scroll_depth" | "engaged_time" | "connect_start" | "connect_error" | "web_vital";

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
