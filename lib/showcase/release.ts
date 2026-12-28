/**
 * The ECHOTIDE release the showcase presents. Plain data and pure functions, safe on either side of the server boundary;
 * where it comes from is lib/showcase/echotide-source.ts (server only).
 */

export type Highlight = { title?: string; text: string };

export type Release = {
  version: string;
  /** Full form, shown on tags. */
  tag: string;
  /** Short form, shown on the switcher tab and buttons. */
  major: string;
  highlights: Highlight[];
  chips: string[];
};

type Copy = { highlights: Highlight[]; chips: string[] };

/** Chips that stay true across releases; uncurated versions lead with their own note titles. */
const STANDING_CHIPS = ["Quantum Forge", "Terraforming", "Supernovas", "God mode", "Xbox controller"];

/** Hand-written visitor copy, keyed by "major.minor". It overrides the automatic notes for that release and its patches only. */
export const CURATED: Readonly<Record<string, Copy>> = {
  "8.0": {
    highlights: [
      { title: "Three abilities for every animal", text: "Each playable animal has a signature, a tactical and an ultimate ability, plus a passive that is all its own." },
      { title: "Ability bar", text: "See cooldowns and key or controller prompts at a glance, or just tap an ability to use it." },
      { title: "Creature Lab kits", text: "The parts you choose for your own animal build its ability kit." },
      { title: "Species Mastery", text: "Rank up a species to shorten cooldowns, extend reach and earn an iridescent sheen." },
      { title: "Moved controls", text: "Dive, stalk and bat call are now on N, and reset is on Backspace." },
    ],
    chips: ["Animal abilities", "Species Mastery", "Quantum Forge", "Terraforming", "Supernovas", "Xbox controller"],
  },
};

export const VERSION = /^(\d{1,4})\.(\d{1,4})\.(\d{1,4})(?:-[0-9A-Za-z.-]{1,20})?$/;

export const curatedFor = (version: string): Copy | undefined => CURATED[version.split(".").slice(0, 2).join(".")];

/** Builds the release from a valid version and, when there is no curated copy, the notes found for it. */
export function toRelease(version: string, notes: Highlight[] = []): Release {
  const major = `v${version.split(".")[0]}`;
  const curated = curatedFor(version);
  const titles = notes.flatMap((n) => (n.title && n.title.length <= 24 ? [n.title] : [])).slice(0, 2);
  return {
    version,
    tag: `v${version}`,
    major,
    highlights: curated?.highlights ?? (notes.length ? notes : [{ text: `ECHOTIDE ${major} is the latest release. Jump in to see what changed.` }]),
    chips: curated?.chips ?? [...new Set([...titles, ...STANDING_CHIPS])].slice(0, 6),
  };
}

/** The committed snapshot, used whenever the source cannot be read. Update it now and then; the live page does not depend on it. */
export const FALLBACK: Release = toRelease("8.0.0");
