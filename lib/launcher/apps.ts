import type { Project } from "@/lib/content/schemas";
import { MATURITY_LABELS, THEME_LABELS, TRACK_LABELS } from "@/lib/content/query";

/** One "app" in the launcher sandbox: a real project on this site, cut down to what the phone shows. */
export type LauncherApp = { slug: string; title: string; tagline: string; state: string; words: string; image?: string; demo: boolean };

export const toLauncherApp = (p: Project): LauncherApp => ({
  slug: p.slug, title: p.title, tagline: p.tagline.length > 110 ? `${p.tagline.slice(0, 107).trimEnd()}…` : p.tagline, state: MATURITY_LABELS[p.maturity],
  words: [...p.themes.map((t) => THEME_LABELS[t]), TRACK_LABELS[p.track].title].join(" "), image: p.media[0]?.src, demo: !!p.links.demo,
});

/** Favourites first (playable, featured work), then everything else. */
export const launcherApps = (projects: Project[]): LauncherApp[] =>
  [...projects].sort((a, b) => Number(!!b.links.demo) - Number(!!a.links.demo) || Number(b.tier === "featured") - Number(a.tier === "featured")).map(toLauncherApp);
