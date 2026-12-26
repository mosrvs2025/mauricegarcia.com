import type { Project } from "../content/schemas";
import { career, openRoles } from "../profile";
import { site } from "../site";
import type { AlfieLink, AlfieReply } from "./types";

/**
 * Alfie's built-in answers: no key, no network, no model. It finds what the question is about and replies with facts
 * from the published project files, so it can never know more (or claim more) than the site does.
 * When it has no answer it says so and points at the nearest useful page.
 */

/** Other names people use. Titles and slugs are matched automatically. */
const ALIASES: Record<string, string[]> = {
  ultimate: ["ultimate plus", "ultimate android", "squeeze", "chakra"],
  "single-sun": ["single sun"],
  "pipeline-crm": ["pipeline", "crm"],
  "swirl-room": ["oddly satisfying"],
  embervale: ["embervale"],
};

/** Demos that live on this site, so the newest build opens here and not on an older host. */
const LOCAL_DEMO: Record<string, string> = { ultimate: "/ultimate", "single-sun": "/single-sun" };

const MATURITY: Record<string, string> = {
  production: "It's in production: real people use it.",
  beta: "It's in beta, so it works today with some rough edges.",
  prototype: "It's a prototype.",
  concept: "It's a concept, so mostly an idea for now.",
};

export const normalize = (s: string) => ` ${s.toLowerCase().replace(/[’']/g, "").replace(/[^a-z0-9]+/g, " ").trim()} `;
const has = (q: string, re: RegExp) => re.test(q);

const RE = {
  price: /\b(price|prices|priced|pricing|costs?|budget|quote|rates?|charges?|fees?|afford|expensive|cheap|dollars?|bucks|how much (does|do|would|will|is|are|for|to))\b/,
  hire: /\b(hire|hiring|freelance|commission|collab\w*|consult\w*|partner(ship)?|invest\w*|work (with|together)|working (with|together)|recruit\w*|available for|(build|make|design|create|develop) (me|us|my|our|something|one)|(can|could|would|will) (you|he|maurice|moe) (build|make|design|create|develop|help)|i (need|want|have) (an?|some|someone|help|to (build|make|create|hire|start))|my (business|company|shop|startup|team|idea|app|project|website)|start a project|have an idea)\b/,
  contact: /\b(contact|email|e mail|reach|message|talk to|get in touch|phone|call|linkedin|instagram|github|twitter|socials?|youtube)\b/,
  resume: /\b(resume|cv|job|jobs|role|roles|full time|employ\w*)\b/,
  play: /\b(play|games?|gaming|arcade|fun|bored)\b/,
  android: /\b(android|phone app|mobile app|apk|galaxy watch|wear os)\b/,
  ai: /\b(ai|agents?|automat\w*|llm|chatbots?|bots?|machine learning|claude|gpt)\b/,
  labs: /\b(labs?|experiments?|experimental|weird|strange|science|toys?)\b/,
  products: /\b(products?|tools?|software|saas|business software|useful)\b/,
  learn: /\b(learn|lessons?|teach\w*|courses?|coaching|tutorials?|beginner)\b/,
  latest: /\b(latest|newest|recent|new|updates?|shipped|shipping|build log|working on|now)\b/,
  about: /\b(who is|who are you|about (maurice|moe|him)|maurice|moe|background|experience|career|bio|fraud|galileo|fintech|where (is|does) he|based|spanish|bilingual|story|(do|did|work\w*) before)\b/,
  self: /\b(are you (an? )?(ai|bot|real|human|robot)|who are you|what are you|your name|alfie|what can you do)\b/,
  site: /\b(this (site|website)|skins?|themes?|identity|design|easter egg|secret)\b/,
  all: /\b(all|every|list|projects?|portfolio|work|everything|what (has|did|does) (he|maurice|moe) (built|build|made|make|do))\b/,
  hello: /^ (hi|hey|hello|yo|sup|hola|good (morning|afternoon|evening)|howdy)( there| alfie)* $/,
  thanks: /\b(thanks|thank you|thx|cool|awesome|great|nice|bye|goodbye)\b/,
  // What someone wants to know about a project
  status: /\b(finished|done|ready|status|production|beta|prototype|works?|working|live|stable|limitations?|limits?|catch|missing|problems?|cant|bugs?)\b/,
  how: /\b(how (is|was|did|does)|built|made|tech|stack|code|source|repo|open source|written|language)\b/,
  try: /\b(try|play|open|demo|download|install|get it|use it|link|see it|where)\b/,
  pronoun: /\b(it|its|that|this|this one|that one)\b/,
};

const page = (href: string, label: string, note?: string): AlfieLink => ({ href, label, ...(note ? { note } : {}) });
const PAGES = {
  projects: page("/projects", "All projects", "Each one labelled with how finished it is"),
  connect: page("/connect", "Contact Maurice", "A few lines and an email is enough"),
  about: page("/about", "About Maurice"),
  learn: page("/learn", "Learn", "Lessons on building with AI"),
  log: page("/build-log", "Build log", "What shipped, and when"),
  products: page("/products", "Products"),
  services: page("/services", "What Maurice builds"),
  lab: page("/lab", "Design lab"),
  game: page("/v/game", "Play this site as a game"),
};

const playable = (p: Project) => LOCAL_DEMO[p.slug] ?? p.links.demo;
const thumb = (p: Project) => p.preview?.poster ?? p.media[0]?.src;
const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

function projectLink(p: Project): AlfieLink {
  const image = thumb(p);
  return { href: `/projects/${p.slug}`, label: p.title, note: `${p.maturity.charAt(0).toUpperCase()}${p.maturity.slice(1)} · project page`, ...(image ? { image } : {}) };
}
function demoLink(p: Project): AlfieLink | null {
  const href = playable(p);
  if (!href) return null;
  return { href, label: p.themes.includes("games") ? `Play ${p.title}` : p.slug === "ultimate" ? "Try Ultimate+ in your browser" : `Open ${p.title}`, newTab: true };
}
const withDemo = (p: Project): AlfieLink[] => { const d = demoLink(p); return d ? [projectLink(p), d] : [projectLink(p)]; };

/** Projects named in the question, in the order they appear. Longer names win, so "Echobound" never reads as something shorter. */
export function findProjects(question: string, projects: Project[]): Project[] {
  let q = normalize(question);
  const names = projects.flatMap((p) => [p.title, p.slug, ...(ALIASES[p.slug] ?? [])].map((n) => ({ p, n: normalize(n.replace(/\(.*?\)/g, "").split(":")[0]) })))
    .filter(({ n }) => n.trim().length >= 3).sort((a, b) => b.n.length - a.n.length);
  const found = new Map<Project, number>();
  for (const { p, n } of names) {
    const at = q.indexOf(n);
    if (at < 0) continue;
    if (!found.has(p)) found.set(p, at);
    q = q.replace(n, ` ${"_".repeat(n.trim().length)} `);
  }
  return [...found].sort((a, b) => a[1] - b[1]).map(([p]) => p);
}

const STOP = new Set("a an and are about any can do does for from have how i in is it me my of on or show tell that the there this to us want was what when where which who why will with you your maurice moe something".split(" "));

/** Plain word overlap across what each project says about itself. Good enough for "anything for thrift stores?" */
export function searchProjects(question: string, projects: Project[], limit = 3): Project[] {
  const words = [...new Set(normalize(question).trim().split(" "))].filter((w) => w.length > 2 && !STOP.has(w)).map((w) => (w.length > 4 ? w.replace(/(ing|ers?|es|s)$/, "") : w));
  if (!words.length) return [];
  const ranked = projects.map((p) => {
    const strong = normalize(`${p.title} ${p.tagline} ${p.themes.join(" ")}`), weak = normalize(`${p.problem} ${p.audience} ${p.worksToday.join(" ")}`);
    return { p, score: words.reduce((n, w) => n + (strong.includes(` ${w}`) ? 3 : weak.includes(` ${w}`) ? 1 : 0), 0) };
  }).filter((r) => r.score >= Math.min(3, words.length)).sort((a, b) => b.score - a.score || Number(b.p.tier === "featured") - Number(a.p.tier === "featured") || a.p.order - b.p.order);
  // A clear winner should not drag along projects that only share one passing word.
  return ranked.filter((r) => r.score * 2 >= ranked[0].score).slice(0, limit).map((r) => r.p);
}

/** Project files are written by Maurice, for a page. Alfie is neither, so "my" becomes "Maurice's" and page-only sentences go. */
export const inAlfiesVoice = (text: string) => text.split(/(?<=[.!?])\s+/).filter((s) => !/\b(this|the) (page|site)\b/i.test(s) && !/^It is my project\.?$/i.test(s)).join(" ")
  .replace(/\bI'm\b/g, "Maurice is").replace(/\bI\b(?! Ching)/g, "Maurice").replace(/\b(my|My)\b/g, "Maurice's").trim();

function aboutProject(p: Project, q: string): string {
  if (has(q, RE.status)) {
    const note = inAlfiesVoice(p.stateNote ?? "") || inAlfiesVoice(p.limitations.find((l) => !/screenshot|\bstills?\b|photos?/i.test(l)) ?? "");
    return `${MATURITY[p.maturity].replace("It's", `${p.title} is`)}${note ? ` ${note}` : ""}`;
  }
  if (has(q, RE.how)) return `${inAlfiesVoice(p.contribution) || p.tagline}${p.links.repo ? " The source is on GitHub." : ""}`;
  if (has(q, RE.try) && playable(p)) return `${p.title} is one tap away. ${p.tagline}${p.slug === "ultron" ? " The live dashboard needs a Discord login." : ""}`;
  return `${p.tagline} ${MATURITY[p.maturity]}`;
}

const reply = (topic: string, text: string, links: AlfieLink[] = [], suggestLead = false): AlfieReply => ({ topic, reply: text, links: links.slice(0, 4), suggestLead });

/** `context` is the project the last answer was about, so "is it finished?" works. */
export function answer(question: string, projects: Project[], context?: string): AlfieReply {
  const q = normalize(question);
  const bySlug = (s: string) => projects.find((p) => p.slug === s);
  const pick = (...slugs: string[]) => slugs.flatMap((s) => { const p = bySlug(s); return p ? [p] : []; });
  const named = findProjects(question, projects);
  const last = context ? bySlug(context) : undefined;
  const products = () => reply("products", "The practical side: Ultimate+ is a toolbox for your Android phone, Ultron runs a Discord community, Aetheris is a private observatory of symbols, and Pipeline CRM runs a real trade shop.", pick("ultimate", "ultron", "aetheris", "pipeline-crm").map(projectLink));
  if (!q.trim()) return reply("empty", "Ask me about anything Maurice has built, or pick one of the suggestions.", [PAGES.projects]);

  // Money is agreed privately, so Alfie never discusses it: the question goes straight to a person.
  if (has(q, RE.price)) return reply("scope", "That one's for Maurice, not me. It depends on what you're making, so tell him the idea and talk it through with him directly.", [PAGES.connect], true);
  if (has(q, RE.resume)) return reply("roles", `Yes, Maurice is open to roles. ${openRoles.line} There's no résumé posted here, but he'll send one if you ask.`, [PAGES.about, PAGES.connect], true);
  if (has(q, RE.hire)) {
    const near = named.length ? named.slice(0, 2) : [];
    return reply("hire", "Good, that's the best kind of question. Leave a few lines here and it goes straight to Maurice. Rough is fine, and he reads every message himself.", near.length ? near.map(projectLink) : [PAGES.services, PAGES.projects], true);
  }

  if (named.length > 1) return reply("compare", named.slice(0, 3).map((p) => `${p.title}: ${p.tagline}`).join("\n\n"), named.slice(0, 4).map(projectLink));
  if (named.length === 1) return reply(`project:${named[0].slug}`, aboutProject(named[0], q), withDemo(named[0]));
  if (last && !/\b(games?|projects?|something|anything)\b/.test(q) && (has(q, RE.pronoun) || q.trim().split(" ").length <= 4) && (has(q, RE.status) || has(q, RE.how) || has(q, RE.try))) return reply(`project:${last.slug}`, aboutProject(last, q), withDemo(last));

  if (has(q, RE.hello)) return reply("hello", "Hi! I'm Alfie. I know my way around everything Maurice has built. What are you curious about?", [PAGES.projects]);
  if (has(q, RE.contact)) return reply("contact", `Email is best: ${site.email}. Or leave a note here and I'll pass it along.`, [PAGES.connect, { href: site.linkedin, label: "LinkedIn", newTab: true }, { href: site.github, label: "GitHub", newTab: true }], true);
  if (has(q, RE.self)) return reply("alfie", "I'm Alfie, the assistant on this site. I'm software, not a person, and I only know what's published here. I can find a project, tell you how finished it is, or pass a note to Maurice.", [PAGES.projects, PAGES.about]);
  if (has(q, RE.android)) { const p = bySlug("ultimate"); if (p) return reply("project:ultimate", aboutProject(p, " "), withDemo(p)); }
  if (has(q, RE.play)) {
    const games = pick("single-sun", "realmbreak", "thornwild");
    const n = projects.filter((p) => p.track === "experiences" && playable(p)).length;
    return reply("games", `Headphones on? Start with Children of a Single Sun: play it a tune and five worlds sing it back. REALMBREAK drops a villain on your floor, and Thornwild is a proper platformer. ${n} games and worlds open right in your browser.`,
      [...games.flatMap((p) => { const d = demoLink(p); return d ? [{ ...d, image: thumb(p), note: p.maturity === "prototype" ? "Prototype" : "Beta" }] : []; }), page("/projects?track=experiences", "All games and worlds")]);
  }
  if (has(q, RE.learn)) return reply("learn", "Maurice teaches people to build with AI, even if they've barely coded. The lessons are here, and he also does one-to-one coaching on your own project.", [PAGES.learn, page("/coaching", "AI coaching")]);
  if (has(q, RE.ai)) return reply("ai", "AI shows up across the work. Ultron helps run a Discord community and turns shipped code into readable stories, Lumen suggests the next move on a whiteboard, and ThriftScout matches what you want with people already out thrifting.", pick("ultron", "lumen", "thriftscout").map(projectLink));
  if (has(q, RE.about)) return reply("about", `${site.name} (Maurice Garcia) is an Experience Engineer, creative technologist and independent builder. ${career.story[0]} Now he builds software, AI tools, Android apps and games.`, [PAGES.about, PAGES.projects]);
  if (has(q, RE.site)) return reply("site", "This site has more than one look. Open Identity in the menu to change it, or play the whole portfolio as a game. And yes, there are secrets. I'm not telling.", [PAGES.game, PAGES.lab]);
  if (has(q, RE.labs)) return reply("labs", "The labs are where the odd ideas go: fluid and slime you can poke, honest tests of coincidence, and a sandbox that bends gravity.", [...pick("swirl-room", "reality-research", "voidlab").map(projectLink), page("/projects?track=labs", "All labs")]);
  if (has(q, RE.latest)) return reply("latest", "The build log has every release with its date. The newest thing to play is Children of a Single Sun.", [PAGES.log, ...pick("single-sun").flatMap(withDemo)]);

  if (has(q, RE.products) && q.trim().split(" ").length <= 4) return products();
  const hits = searchProjects(question, projects);
  if (hits.length && !(has(q, RE.all) && q.trim().split(" ").length <= 5)) return reply("search", hits.length === 1 ? `Closest match is ${hits[0].title}: ${lower(hits[0].tagline)}` : `These look closest: ${hits.map((p) => p.title).join(", ")}.`, hits.map(projectLink));
  if (has(q, RE.products)) return products();
  if (has(q, RE.all)) return reply("projects", `There are ${projects.length} projects here: products, games and worlds, and labs. A good first three are Ultimate+, Aetheris and Ultron.`, [...pick("ultimate", "aetheris", "ultron").map(projectLink), PAGES.projects]);
  if (has(q, RE.thanks)) return reply("thanks", "Any time. I'll be down here if you need me.", []);
  return reply("unknown", "I don't know that one. I only know what's on this site. Maurice would, though, and I can pass him a note.", [PAGES.projects, PAGES.connect], true);
}
