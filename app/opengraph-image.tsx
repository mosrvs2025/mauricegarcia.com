import { ogImage, ogSize } from "@/lib/og";
import { site } from "@/lib/site";

export const alt = `${site.name}, Experience Engineer: useful products and unexpected worlds`;
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage({ kicker: "Experience Engineer", title: "Software, AI, and worlds you can step into.", subtitle: "Software, AI tools and interactive experiences, built to work.", seed: "home" });
}
