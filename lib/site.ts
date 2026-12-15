export const site = {
  name: "Maurice Moe",
  title: "Maurice Moe: Experience Engineer, fraud prevention and AI",
  description:
    "Maurice Moe is an Experience Engineer and independent builder with over a decade in fraud prevention and AML at Galileo, now building AI and software. Greater LA / Long Beach.",
  // The single canonical origin. Production serves www (the apex 308-redirects to it), so every canonical tag,
  // OG/Twitter URL, sitemap entry, JSON-LD id and llms.txt link is built from this constant. It is deliberately
  // not overridable by an environment variable: a stale NEXT_PUBLIC_SITE_URL must never reintroduce the apex.
  url: "https://www.mauricegarcia.com",
  email: "hello@mauricegarcia.com",
  github: "https://github.com/mosrvs2025",
  githubHandle: "mosrvs2025",
  instagram: "https://instagram.com/itstherealmoe",
  instagramHandle: "itstherealmoe",
  x: "https://x.com/itstherealmoe",
  xHandle: "itstherealmoe",
  youtubeChannel: "https://www.youtube.com/channel/UCI71g4kouajh1ouKhBghN9g",
  linktree: "https://linktr.ee/itstherealmoe",
  /** Owner-supplied public profile. Domain and email stay on mauricegarcia.com. */
  linkedin: "https://www.linkedin.com/in/maurice-garcia-099736146/",
  /** Public area only: no street address and no phone number. */
  location: "Southern California (Greater LA / Long Beach / Camarillo)",
  instagramPhoto: "/images/maurice-instagram.jpg",
  photo: "/images/maurice.jpg",
  /** The mixed-reality hub (REALMBREAK) on its own subdomain. Linked from the site, never mixed into this host's sitemap. */
  hubUrl: "https://mr.mauricegarcia.com",
  pipelineUrl: "https://pl.donhowardconstruction.com/",
  /** Public Grok Bot referral. A friend's first two weeks are free. Never mention the referrer's reward in UI copy. */
  grokBotReferralUrl: "https://grok.com/refer/bot?code=HSKSRKHDDH5D",
} as const;

/** The confirmed LinkedIn profile, unless a well-formed NEXT_PUBLIC_LINKEDIN_URL overrides it. */
export function linkedInUrl(): string | null {
  const value = process.env.NEXT_PUBLIC_LINKEDIN_URL?.trim();
  if (value && /^https:\/\/(www\.)?linkedin\.com\/in\/[\w-]+\/?$/.test(value)) return value;
  return site.linkedin;
}

export const abs = (path: string) => `${site.url}${path}`;

/**
 * The owner's YouTube channel, configured by environment variable and never invented.
 * Only a well-formed https youtube.com channel URL is accepted; anything else is treated as "not set".
 */
export function youtubeChannelUrl(): string | null {
  const v = process.env.NEXT_PUBLIC_YOUTUBE_CHANNEL_URL?.trim();
  return v && /^https:\/\/(www\.)?youtube\.com\/(@[\w.-]+|channel\/[\w-]+|c\/[\w.-]+|user\/[\w.-]+)\/?$/.test(v) ? v : null;
}
