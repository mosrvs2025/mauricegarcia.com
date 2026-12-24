/** Things people ask for by name. No prices here or anywhere else on the site: visitors describe the project at /connect. */
export type Service = {
  slug: string;
  name: string;
  summary: string;
  /** Shown on /ads only. */
  details?: string[];
  kind: "software" | "video";
};

export const services: Service[] = [
  { slug: "custom-ops-app", name: "Custom ops app", kind: "software", summary: "Leads, estimates, invoices and jobs in one app, built around how your shop actually works." },
  { slug: "product-sprint", name: "Product sprint", kind: "software", summary: "One messy workflow, turned into a working slice you can click and show your crew." },
  { slug: "business-website", name: "Business website", kind: "software", summary: "A site that says what you do and makes you easy to reach." },
  { slug: "website-redesign", name: "Website redesign", kind: "software", summary: "Same business, clearer site." },
  { slug: "website-care", name: "Website care", kind: "software", summary: "Updates and small improvements after launch, so the site keeps up with you." },
  { slug: "ai-receptionist", name: "AI receptionist pilot", kind: "software", summary: "A pilot for missed and after-hours calls, with a clean handoff to a person." },
  { slug: "ai-coaching", name: "AI tools and coding coaching", kind: "software", summary: "One-to-one, on your own project, with tools like Claude Code." },
  { slug: "advisory", name: "Advisory", kind: "software", summary: "Straight answers on architecture, vendors, and build versus buy." },
  {
    slug: "video-one-ad", name: "One ad", kind: "video",
    summary: "One 15–30 second spot: concept, cut and captions, ready for Reels, Shorts and Facebook.",
    details: ["Hook, offer, clear call to action", "Vertical and square exports", "You keep the files"],
  },
  {
    slug: "video-monthly", name: "Ongoing ads", kind: "video",
    summary: "New spots on a steady cadence, so the page doesn't go quiet after one post.",
    details: ["Fresh cuts from a simple brief", "Captions and platform-ready crops"],
  },
  {
    slug: "video-launch", name: "Launch campaign", kind: "video",
    summary: "Several ads plus matching stills, enough to run a real campaign.",
    details: ["Stills for posts and stories", "Script outlines you can reuse", "A call to pick what runs first"],
  },
];

export function serviceBySlug(slug: string | null | undefined) {
  if (!slug) return undefined;
  return services.find((s) => s.slug === slug);
}
