/**
 * The cabinet on the home page: nine drawers, each labelled only with a question. Eight hold a real project from this
 * site and the last one is empty, for the visitor's own idea. Every `slug` must be a published project and every line
 * must be true of it (tests/cabinet.test.ts); `catch` says what it can't do yet, taken from that project's limitations.
 */
export type Drawer = {
  slug: string;
  /** Finishes "What if". It never names the project: finding out is the point of opening the drawer. */
  question: string;
  reveal: string;
  catch: string;
  /** No public demo or screenshots, so the drawer opens on a dark plate and a light instead. */
  locked?: true;
  /** Where "Open it" goes when that isn't the project's demo link. */
  open?: string;
};

export const drawers: Drawer[] = [
  { slug: "exit-pass", question: "checkout were finished before you reached the door?", reveal: "You pay as you shop. At the exit, someone looks at the one to three things that matter, and most trips skip even that.", catch: "It runs on a simulated store. No real one is connected." },
  { slug: "single-sun", question: "a film remembered the tune you played it?", reveal: "Touch a drop of water and play a few notes. Five worlds sing them back to you, all made live in your browser.", catch: "It needs a fairly recent phone or computer.", open: "/single-sun" },
  { slug: "ultron", question: "a noisy community could tell you one clear story?", reveal: "A Discord bot and dashboard that puts moderation, support, events and what actually shipped in one place.", catch: "The live dashboard needs a Discord login. The picture uses made-up project data." },
  { slug: "realmbreak", question: "the villain landed on your actual floor?", reveal: "A mixed-reality fight for Meta Quest that starts from a web link. Your room cracks open into an arena. No headset? It plays on a phone or desktop too.", catch: "It hasn't been tested on a physical headset yet." },
  { slug: "pipeline-crm", question: "a whole trade shop ran on one screen?", reveal: "One does. Leads, estimates, invoices, deposits and jobs, in one system that a real shop uses.", catch: "It's their private system, so there's no demo and no screenshot. You get a light and a dark room.", locked: true },
  { slug: "lumen", question: "the whiteboard had ideas too?", reveal: "Sketch something rough. It reads what's on the canvas and offers the next move right beside it.", catch: "It's built on Excalidraw, and working together live needs a small relay you run yourself." },
  { slug: "thriftscout", question: "someone was already in the aisle, looking for your thing?", reveal: "Say what you're after. Scouts who are already out thrifting keep an eye open for it.", catch: "It's a live pilot. No payments or payouts yet." },
  { slug: "ultimate", question: "your phone came with a toolbox and no tracking?", reveal: "Video, storage, automations, a terminal and more in one Android app, with no ads, no analytics and no accounts. Play with it here before you install anything.", catch: "Android 10 or newer, installed from GitHub instead of the Play Store.", open: "/ultimate" },
];

/** Words hidden on a dark plate, for projects with no public picture. Each one is a thing the project really handles. */
export const plateWords: Record<string, string[]> = {
  "pipeline-crm": ["Leads", "Estimates", "Invoices", "Deposits", "Jobs", "Payments", "Crew channel", "Job history"],
  aetheris: ["Star identities", "Numerology", "Tarot", "Runes", "I Ching", "Earned bonds"],
};
