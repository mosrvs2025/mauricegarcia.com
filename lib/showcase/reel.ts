/**
 * The playable showcase (/showcase): its sections, the demo clock and the few pieces of arithmetic its scenes share.
 * Pure, with no DOM, so it is tested on its own (tests/showcase.test.ts).
 */

export type ChapterId = "galaxy" | "alfie" | "echo" | "echotide" | "thunderseed" | "lastprint" | "arcade";

/** `tab` is the short name in the project switcher; `id` is also the section's anchor, so links like /showcase#echotide work. */
export type Chapter = { id: ChapterId; tab: string; kicker: string; title: string; line: string; hint: string; seconds: number };

export const CHAPTERS: readonly Chapter[] = [
  { id: "galaxy", tab: "Galaxy", kicker: "Ultimate Android", title: "A galaxy you can touch", line: "Your home screen is a living sky, on the phone and the wrist.", hint: "Tap for ripples. Drag to leave a wake.", seconds: 9 },
  { id: "alfie", tab: "Alfie", kicker: "Ultimate Android", title: "Meet Alfie", line: "Pick up the phone and Alfie says who needs you.", hint: "Try a prompt below. Nothing is ever sent.", seconds: 13 },
  { id: "echo", tab: "Echo", kicker: "Ultimate Android", title: "Echo and the wand", line: "Set the volume by hand, or play notes in the air.", hint: "Drag across the dial, or use the buttons.", seconds: 12 },
  { id: "echotide", tab: "ECHOTIDE", kicker: "Game", title: "ECHOTIDE", line: "Forge elements, terraform planets and set off supernovas. Every change ripples across 7 scales, from a star down to an atom.", hint: "Tap above the water to leap. Swipe sideways to flip.", seconds: 11 },
  { id: "thunderseed", tab: "Thunderseed", kicker: "Game", title: "THUNDERSEED", line: "Fly into a supercell, down to a molecule, and ride your lightning out.", hint: "Drag to fly. Tap to call lightning.", seconds: 11 },
  { id: "lastprint", tab: "Last Print", kicker: "Game", title: "THE LAST PRINT", line: "A living woodblock print is fading. Brush it back to life.", hint: "Drag across the paper to paint.", seconds: 11 },
  { id: "arcade", tab: "More games", kicker: "More games", title: "Keep playing", line: "Checkout lanes, store shifts and a fight in your room.", hint: "Tap the groceries to scan them.", seconds: 10 },
];

/** The sections with ECHOTIDE's tab carrying the current major version, with the major version after the name. */
export const chaptersFor = (major: string): Chapter[] => CHAPTERS.map((c) => (c.id === "echotide" ? { ...c, tab: `${c.tab} ${major}` } : c));

/** How long the scripted demo waits after the visitor's last touch before it takes over again. */
export const HOLD_SECONDS = 14;

/** The demo clock of the one section that is running. It loops inside that section: nothing ever changes page on its own. */
export type Demo = { elapsed: number; hold: number };

export const startDemo = (): Demo => ({ elapsed: 0, hold: 0 });

/** The visitor touched the scene: freeze the demo for a while. */
export const interact = (d: Demo): Demo => ({ ...d, hold: HOLD_SECONDS });

export const resume = (d: Demo): Demo => ({ ...d, hold: 0 });

/** Advances the clock. `touching` keeps a hold fresh while a finger stays on the glass. */
export function tick(d: Demo, dt: number, seconds: number, playing: boolean, touching = false): Demo {
  if (touching) return interact(d);
  if (d.hold > 0) return { ...d, hold: Math.max(0, d.hold - dt) };
  return playing ? { ...d, elapsed: (d.elapsed + dt) % seconds } : d;
}

/** The scripted demo only drives a scene while demos are on and the visitor is not playing. */
export const demoing = (d: Demo, playing: boolean) => playing && d.hold === 0;

/** The watch wand's spells and their default actions, from the app's WandSpells.kt. */
export const SPELLS = [
  { key: "cast", label: "Cast forward", action: "Alfie", how: "Push your hand at the phone" },
  { key: "circle_right", label: "Circle", action: "Play / pause", how: "Draw a circle, clockwise" },
  { key: "circle_left", label: "Circle back", action: "Keep that", how: "Draw it the other way" },
  { key: "left", label: "Flick left", action: "Previous", how: "Swing your hand left and back" },
  { key: "right", label: "Flick right", action: "Next", how: "Swing your hand right and back" },
  { key: "up", label: "Flick up", action: "Volume up", how: "Tip your hand up and back" },
  { key: "down", label: "Flick down", action: "Volume down", how: "Tip your hand down and back" },
  { key: "turn_right", label: "Twist right", action: "Flashlight", how: "Turn your wrist right and back" },
  { key: "turn_left", label: "Twist left", action: "Home", how: "Turn your wrist left and back" },
] as const;

export type SpellKey = (typeof SPELLS)[number]["key"];

/** Reads a gesture as a spell: a tap casts, a loop is a circle (by direction), anything else is a flick. */
export function classifyGesture(points: readonly { x: number; y: number }[]): SpellKey {
  if (points.length < 2) return "cast";
  const a = points[0], b = points[points.length - 1];
  let turn = 0, length = 0, heading: number | null = null;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i].x - points[i - 1].x, dy = points[i].y - points[i - 1].y, d = Math.hypot(dx, dy);
    if (d < 4) continue;
    length += d;
    const h = Math.atan2(dy, dx);
    if (heading !== null) turn += Math.atan2(Math.sin(h - heading), Math.cos(h - heading));
    heading = h;
  }
  if (length < 24) return "cast";
  // Screen y points down, so a positive turn is clockwise to the eye.
  if (Math.abs(turn) > Math.PI * 1.4) return turn > 0 ? "circle_right" : "circle_left";
  const dx = b.x - a.x, dy = b.y - a.y;
  return Math.abs(dx) >= Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "down" : "up";
}

/** A pentatonic scale, so any path across the air sounds like music. */
export const NOTES = [
  { name: "C4", hz: 261.63 }, { name: "D4", hz: 293.66 }, { name: "E4", hz: 329.63 }, { name: "G4", hz: 392 }, { name: "A4", hz: 440 },
  { name: "C5", hz: 523.25 }, { name: "D5", hz: 587.33 }, { name: "E5", hz: 659.25 },
] as const;

/** Which note sits at a fraction (0..1) across the air. */
export const noteAt = (f: number) => Math.max(0, Math.min(NOTES.length - 1, Math.floor(f * NOTES.length)));

/** Every game plays on this site, at /showcase/<slug>, inside components/showcase's player. `src` is only ever a frame source. */
export const GAMES = {
  echotide: { title: "ECHOTIDE", src: "https://echotide-dolphin.vercel.app/" },
  thunderseed: { title: "THUNDERSEED", src: "https://thunderseed-stormflight.vercel.app" },
  "last-print": { title: "THE LAST PRINT", src: "https://the-last-print-inkworld.vercel.app" },
  "checkout-vr": { title: "Checkout VR", src: "https://checkout-vr.vercel.app" },
  "store-shift-tycoon": { title: "Store Shift Tycoon", src: "https://store-shift-tycoon.vercel.app" },
  "bag-rush-mobile": { title: "Bag Rush Mobile", src: "https://bag-rush-mobile.vercel.app" },
  "grocery-shift": { title: "Grocery Shift", src: "https://grocery-shift-opus.vercel.app" },
} as const;

export type GameSlug = keyof typeof GAMES;

export const PLAY_LINKS = {
  echotide: "/showcase/echotide",
  thunderseed: "/showcase/thunderseed",
  lastprint: "/showcase/last-print",
} as const;

export const OTHER_GAMES = [
  { title: "Checkout VR", line: "First-person checkout lane", href: "/showcase/checkout-vr" },
  { title: "Store Shift Tycoon", line: "Run a live grocery shift", href: "/showcase/store-shift-tycoon" },
  { title: "Bag Rush Mobile", line: "Fast bagging arcade", href: "/showcase/bag-rush-mobile" },
  { title: "Grocery Shift", line: "3D supermarket sim", href: "/showcase/grocery-shift" },
] as const;
