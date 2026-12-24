import type { LauncherApp } from "./apps";

export const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

export const byTitle = (a: LauncherApp, b: LauncherApp) => a.title.localeCompare(b.title);
export const startingWith = (apps: LauncherApp[], letter: string) => apps.filter((a) => a.title.toUpperCase().startsWith(letter)).sort(byTitle);

/** The next letter that has a project, in either direction; stays put at the ends. */
export function nextLetter(filled: ReadonlySet<string>, from: number, dir: 1 | -1): number {
  for (let i = from + dir; i >= 0 && i < LETTERS.length; i += dir) if (filled.has(LETTERS[i])) return i;
  return from;
}

/** Every word must appear somewhere. Titles that start with the query come first, then titles that contain it. */
export function searchApps(apps: LauncherApp[], query: string): LauncherApp[] {
  const q = query.trim().toLowerCase(); if (!q) return [];
  const words = q.split(/\s+/);
  const rank = (a: LauncherApp) => { const t = a.title.toLowerCase(); return t.startsWith(q) ? 0 : t.includes(q) ? 1 : 2; };
  return apps.filter((a) => { const hay = `${a.title} ${a.tagline} ${a.words}`.toLowerCase(); return words.every((w) => hay.includes(w)); })
    .sort((a, b) => rank(a) - rank(b) || byTitle(a, b));
}

/** "who built this?" is a question for an AI, "lumen" is a project to open. */
export const isQuestion = (query: string) => { const q = query.trim(); return /\?$/.test(q) || (/^(who|what|why|how|when|where|which|is|are|can|could|does|do|did|should|would|tell|explain|compare)\b/i.test(q) && q.split(/\s+/).length > 2); };
