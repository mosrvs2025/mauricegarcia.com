import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { echotideRelease } from "@/lib/showcase/echotide-source";
import { GAMES, type GameSlug } from "@/lib/showcase/reel";
import "../showcase.css";

type Props = { params: Promise<{ game: string }> };

/** Seconds before the ECHOTIDE version tag is refreshed. */
export const revalidate = 600;
export const dynamicParams = false;
export const generateStaticParams = () => Object.keys(GAMES).map((game) => ({ game }));

const find = async (params: Props["params"]) => {
  const { game } = await params;
  return Object.hasOwn(GAMES, game) ? { slug: game, ...GAMES[game as GameSlug] } : notFound();
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const game = await find(params);
  return { title: `Play ${game.title}`, description: `Play ${game.title} in the browser, from Maurice Moe's playable showcase.` };
}

/** Where to land back in the showcase: the game's own section, or the list of the others. */
const SECTIONS: Partial<Record<string, string>> = { echotide: "echotide", thunderseed: "thunderseed", "last-print": "lastprint" };

export default async function PlayGame({ params }: Props) {
  const game = await find(params);
  const tag = game.slug === "echotide" ? (await echotideRelease()).tag : null;
  return (
    <div className="sc-root sc-play">
      <div className="sc-playbar">
        {/* A plain link: a full load lands on the section named by the hash. */}
        <a href={`/showcase#${SECTIONS[game.slug] ?? "arcade"}`} className="sc-home">← Back to showcase</a>
        <span>{game.title} {tag && <span className="sc-tag">{tag}</span>}</span>
        <Link href="/" className="sc-home">Maurice Moe</Link>
      </div>
      <iframe title={`${game.title} game`} src={game.src} allow="autoplay; fullscreen; gamepad; xr-spatial-tracking; accelerometer; gyroscope" allowFullScreen />
    </div>
  );
}
