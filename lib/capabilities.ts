/**
 * What the owner builds, in his own framing, each tied to real projects on this site.
 * "proof" slugs must exist as published projects (checked in tests), so no capability is claimed without work behind it.
 */
export type Capability = { id: string; title: string; line: string; proof: string[]; href?: string };

export const capabilities: Capability[] = [
  { id: "ai", title: "AI and automation", line: "Agents and integrations that do real work, with the failure cases designed in.", proof: ["ultron", "lumen", "thriftscout"] },
  { id: "software", title: "Custom software and products", line: "Web apps, internal tools and data-heavy systems, from first sketch to deployed.", proof: ["ultron", "pipeline-crm", "thriftscout"] },
  { id: "experiences", title: "Interactive experiences and games", line: "Real-time 3D, games and interactive pieces that run in a browser tab.", proof: ["thornwild", "lineage", "mosslight"] },
  { id: "android", title: "Android and mobile", line: "Offline-first tools and phone-first web apps.", proof: ["ultimate"] },
  { id: "experimental", title: "Experimental technology", line: "Quick prototypes of odd ideas, to find out if they're worth building.", proof: ["reality-research", "swirl-room", "roomspace"] },
  { id: "teaching", title: "Teaching people to build with AI", line: "Make something useful with whatever tools you like, even if you've barely coded.", proof: [], href: "/learn" },
];
