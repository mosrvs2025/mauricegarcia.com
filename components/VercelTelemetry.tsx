"use client";
import { useEffect, useState } from "react";
import { Analytics as VercelAnalytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { optedOut, scrubEvent, type Opt } from "@/lib/telemetry";

const nav = (): Opt | undefined => (typeof navigator === "undefined" ? undefined : (navigator as Navigator & Opt));

/**
 * Vercel Web Analytics + Speed Insights, mounted only after hydration and never for visitors who send Do Not Track or
 * Global Privacy Control. Every event passes through scrubEvent (lib/telemetry.ts): query and hash are stripped, and
 * /studio, /shop/success and /api are not measured. The functions live here because a server layout cannot pass them.
 */
export function VercelTelemetry() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(!optedOut(nav())), []);
  if (!on) return null;
  return (
    <>
      <VercelAnalytics beforeSend={(e) => scrubEvent(e, nav())} />
      <SpeedInsights beforeSend={(e) => scrubEvent(e, nav())} />
    </>
  );
}
