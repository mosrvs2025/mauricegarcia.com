import type { Metadata } from "next";
import Link from "next/link";
import "../showcase.css";

export const metadata: Metadata = {
  title: "Play ECHOTIDE v7",
  description: "Play ECHOTIDE v7, a cross-scale 3D sandbox RPG from a star down to an atom.",
};

export default function PlayEchotide() {
  return (
    <div className="sc-root sc-echo-play">
      <div className="sc-echo-playbar">
        <Link href="/showcase" className="sc-home">← Maurice Moe · Showcase</Link>
        <span>ECHOTIDE <span className="sc-tag">v7.0.0</span></span>
      </div>
      <iframe
        title="ECHOTIDE v7 game"
        src="https://echotide-dolphin.vercel.app/"
        allow="autoplay; fullscreen; gamepad"
        allowFullScreen
      />
    </div>
  );
}
