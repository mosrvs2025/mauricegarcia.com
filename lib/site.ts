export const site = {
  name: "Maurice Garcia",
  title: "Maurice Garcia (Maurice Alexander Garcia): Experience Engineer and independent builder",
  description:
    "Maurice Garcia (Maurice Alexander Garcia, also known as Moe) is an Experience Engineer and independent builder working across AI, software, automation, interactive experiences, games, Android and experimental technology. See what he has built, learn to build with AI, or work with him.",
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
  instagramPhoto: "/images/maurice-instagram.jpg",
  photo: "/images/maurice.jpg",
  /** The mixed-reality hub (REALMBREAK) on its own subdomain. Linked from the site, never mixed into this host's sitemap. */
  hubUrl: "https://mr.mauricegarcia.com",
  pipelineUrl: "https://pl.donhowardconstruction.com/",
  /** Public Grok Bot referral. A friend's first two weeks are free. Never mention the referrer's reward in UI copy. */
  grokBotReferralUrl: "https://grok.com/refer/bot?code=HSKSRKHDDH5D",
} as const;
// Location is intentionally omitted until the owner resolves the California / Salt Lake City conflict.

export function linkedInUrl(): string | null {
  const value = process.env.NEXT_PUBLIC_LINKEDIN_URL?.trim();
  return value ? value : null;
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
