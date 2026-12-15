import { abs, linkedInUrl, site } from "./site";
import type { Project } from "./content/schemas";

const PERSON_ID = abs("/#person");
const WEBSITE_ID = abs("/#website");

/** The owner's verified public profiles (their own pages link back to this site). LinkedIn is the confirmed profile unless an env URL overrides it. */
export const profileLinks = (): string[] => [...new Set([site.github, site.instagram, site.x, site.youtubeChannel, site.linktree, linkedInUrl()].filter((u): u is string => Boolean(u)))];

/** Rendered once, in the root layout, so every page carries the same entity and nothing is duplicated per page. */
export const personLd = () => ({
  "@context": "https://schema.org",
  "@type": "Person",
  "@id": PERSON_ID,
  name: site.name,
  givenName: "Maurice",
  familyName: "Garcia",
  alternateName: ["Maurice Garcia", "Maurice Alexander Garcia", "Maurice A. Garcia", "Moe Garcia", "Moe"],
  jobTitle: "Experience Engineer",
  disambiguatingDescription: "Maurice Moe, Experience Engineer and independent builder behind mauricegarcia.com, with over a decade in fraud prevention and AML and software such as Ultron.",
  description: "Experience Engineer and independent builder with over a decade as a Fraud Prevention Specialist at Galileo Financial Technologies (fraud investigations, SAR preparation, AML/BSA support; bilingual English/Spanish), now building AI, software, automation and interactive work.",
  knowsAbout: ["Fraud prevention", "Anti-money laundering", "Artificial intelligence", "Software engineering", "Automation", "Interactive experiences", "Game development", "Android development"],
  homeLocation: { "@type": "Place", name: site.location, address: { "@type": "PostalAddress", addressRegion: "CA", addressCountry: "US" } },
  url: site.url,
  email: site.email,
  image: abs(site.photo),
  mainEntityOfPage: abs("/about"),
  sameAs: profileLinks(),
});

export const websiteLd = () => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": WEBSITE_ID,
  name: site.name,
  alternateName: ["Maurice Garcia", "Maurice Garcia, Experience Engineer"],
  url: site.url,
  description: site.description,
  inLanguage: "en-US",
  author: { "@id": PERSON_ID },
  publisher: { "@id": PERSON_ID },
});

/** The About page is a profile page about the Person already declared in the root layout; it points at that entity instead of repeating it. */
export const aboutPageLd = () => ({
  "@context": "https://schema.org",
  "@type": "ProfilePage",
  "@id": abs("/about#profile"),
  url: abs("/about"),
  name: `About ${site.name}`,
  description: site.description,
  inLanguage: "en-US",
  isPartOf: { "@id": WEBSITE_ID },
  mainEntity: { "@id": PERSON_ID },
});

/**
 * Only states what the project file says. A repo link yields SoftwareSourceCode, otherwise a CreativeWork.
 * A project with a public demo is also typed as software (a VideoGame when it is a game) and says it runs in a browser,
 * which is what the demo link is. Maturity is passed through as creativeWorkStatus so an honest "Prototype" stays honest.
 */
export const projectLd = (p: Project) => {
  const isGame = p.themes.includes("games");
  const types = [p.links.repo ? "SoftwareSourceCode" : "CreativeWork", ...(p.links.demo ? [isGame ? "VideoGame" : "SoftwareApplication"] : [])];
  return {
    "@context": "https://schema.org",
    "@type": types.length === 1 ? types[0] : types,
    "@id": abs(`/projects/${p.slug}#project`),
    name: p.title, description: p.tagline, url: abs(`/projects/${p.slug}`),
    mainEntityOfPage: abs(`/projects/${p.slug}`),
    isPartOf: { "@id": WEBSITE_ID },
    author: { "@id": PERSON_ID },
    creator: { "@id": PERSON_ID },
    creativeWorkStatus: p.maturity.charAt(0).toUpperCase() + p.maturity.slice(1),
    ...(p.links.demo ? { operatingSystem: "Web browser", ...(isGame ? { applicationCategory: "GameApplication", gamePlatform: "Web browser" } : { applicationCategory: "BrowserApplication" }), potentialAction: { "@type": isGame ? "PlayGameAction" : "UseAction", target: p.links.demo } } : {}),
    ...(p.links.repo ? { codeRepository: p.links.repo } : {}),
    ...(p.dates.started ? { dateCreated: p.dates.started } : {}),
    ...(p.dates.lastChange ? { dateModified: p.dates.lastChange } : {}),
    ...(p.media[0] ? { image: abs(p.media[0].src) } : {}),
    ...(p.upstream ? { isBasedOn: p.upstream.url } : {}),
  };
};

export const ldScript = (data: object) => JSON.stringify(data).replace(/</g, "\\u003c");
