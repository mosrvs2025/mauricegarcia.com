/** Shared by the server routes and the widget. Nothing here may import server-only code. */
export type AlfieLink = {
  label: string;
  href: string;
  /** One short line under the label. */
  note?: string;
  image?: string;
  /** Demos and the self-contained pages in public/ open in a new tab, so the conversation stays where it was. */
  newTab?: true;
};

export type AlfieReply = {
  reply: string;
  links: AlfieLink[];
  /** True when the visitor sounds like they want to work with Maurice: the widget offers its short form. */
  suggestLead: boolean;
  /** An aggregate label ("project:ultron", "games", "hire"). Safe for analytics: never contains visitor text. */
  topic: string;
};

export const ALFIE_LIMITS = { question: 500, bodyBytes: 8000 } as const;
export const ALFIE_ACTIONS = ["open", "nav_click", "lead_start"] as const;
export type AlfieAction = (typeof ALFIE_ACTIONS)[number];

/** Any element can open Alfie: window.dispatchEvent(new CustomEvent(ALFIE_OPEN_EVENT, { detail })). */
export const ALFIE_OPEN_EVENT = "mg:alfie-open";
export type AlfieOpenDetail = { place?: string; ask?: string; lead?: boolean };

export const STARTERS = ["Explore Ultimate+", "What is Aetheris?", "Play a game", "Work with Maurice"] as const;
