import type { Metadata } from "next";
import Link from "next/link";
import { SampleReel } from "@/components/SampleReel";
import { services } from "@/lib/services";

export const metadata: Metadata = {
  title: "Video ads",
  description: "Short video ads for local shops, cut for Reels, Shorts and Facebook.",
};

const ads = services.filter((s) => s.kind === "video");

export default function AdsPage() {
  return (
    <div>
      <section className="relative overflow-hidden">
        <img
          src="/promo/workshop-still.jpg"
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-void)] via-[rgba(7,6,5,0.7)] to-transparent" />
        <div className="relative mx-auto max-w-6xl px-5 py-24">
          <p className="stamp">Video ads</p>
          <h1 className="display mt-4 max-w-3xl text-5xl sm:text-7xl">
            Ads local shops can actually run.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-[var(--color-ink-soft)]">
            Short spots for Reels, Shorts and Facebook. One limit: I don&apos;t take
            painting, deck or pressure-washing shops in Chesapeake.
          </p>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-4 px-5 py-16 lg:grid-cols-3">
        {ads.map((s) => (
          <article key={s.slug} className="flex flex-col border border-[var(--color-rule)] p-7">
            <h2 className="display text-3xl">{s.name}</h2>
            <p className="mt-4 flex-1 leading-relaxed text-[var(--color-ink-soft)]">{s.summary}</p>
            <ul className="mt-5 space-y-2 text-sm text-[var(--color-ink-soft)]">
              {s.details?.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
            <Link href="/connect" className="btn btn-fill mt-8 self-start">
              Tell me about your shop
            </Link>
          </article>
        ))}
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-24">
        <p className="stamp">Samples</p>
        <h2 className="display mt-3 text-4xl">The format.</h2>
        <p className="mt-4 max-w-2xl text-[var(--color-ink-soft)]">
          Placeholder cuts that show the shape and length, not client work.
        </p>
        <div className="mt-10">
          <SampleReel />
        </div>
        <Link href="/connect" className="btn btn-ghost mt-10">
          Start a project
        </Link>
      </section>
    </div>
  );
}
