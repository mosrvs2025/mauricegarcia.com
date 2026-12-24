"use client";
import { useEffect } from "react";
import { track, trackVercel, type TrackEvent } from "@/lib/analytics";

/** One delegated listener: any element with data-track="event" reports it to GA4, with data-track-* as parameters. Adding data-vercel-event="name" also sends the same parameters as a Vercel Web Analytics custom event. data-track-also="name" sends a second, named GA4 event with the same parameters. */
export function ActionTracker() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const el = (e.target as Element | null)?.closest<HTMLElement>("[data-track]");
      if (!el) return;
      const { track: event, ...rest } = el.dataset;
      const params: Record<string, string> = {};
      for (const [k, v] of Object.entries(rest)) if (k.startsWith("track") && k !== "trackAlso" && v) params[k.slice(5).replace(/^./, (c) => c.toLowerCase())] = v;
      track(event as TrackEvent, params);
      if (el.dataset.trackAlso) track(el.dataset.trackAlso as TrackEvent, params);
      if (el.dataset.vercelEvent) trackVercel(el.dataset.vercelEvent, params);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);
  return null;
}
