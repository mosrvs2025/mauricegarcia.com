import { ogImage, ogSize } from "@/lib/og";
import { site } from "@/lib/site";

export const alt = `${site.name}'s portfolio as a level-select game`;
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ kicker: "Press start", title: "Choose your level", subtitle: "Every project is a level. Walk the map, then play.", seed: "game", accent: "#5E6B14", badge: "Play" });
}
