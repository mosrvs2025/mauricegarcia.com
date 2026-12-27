import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import { Reel } from "@/components/showcase/Reel";
import "./showcase.css";

const outfit = Outfit({ subsets: ["latin"], display: "swap", weight: "variable" });

export const metadata: Metadata = {
  title: "Playable showcase",
  description: "An interactive reel of Ultimate Android and Maurice Moe's games: touch a living galaxy, meet Alfie, make a dolphin leap, fly into a storm and paint a fading print back to life.",
};

export default function ShowcasePage() {
  return (
    <>
      <Reel font={outfit.style.fontFamily} />
      <noscript><p className="sc-noscript">The playable showcase needs JavaScript. <a href="/projects">Browse the projects instead</a>.</p></noscript>
    </>
  );
}
