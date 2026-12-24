import Link from "next/link";
import dynamic from "next/dynamic";
import { Proposed, UpdateItem } from "@/components/ProjectParts";
import { Reveal } from "@/components/Reveal";
import { SurpriseMe } from "@/components/SurpriseMe";
import { Ticker } from "@/components/Ticker";
import { WorldDoors } from "@/components/WorldDoors";
import { CountUp } from "@/components/CountUp";
import { career, confirmedStats } from "@/lib/profile";
import { site } from "@/lib/site";
import { capabilities } from "@/lib/capabilities";
import { toCard } from "@/lib/content/cards";
import { MATURITY_LABELS, TRACK_LABELS, featuredByTrack, formatDate, listedPosts, listedProjects, listedUpdates, projectById, projectBySlug, projectsByTrack, shownNow } from "@/lib/content/query";
import { isProposed } from "@/lib/content/visibility";
import { CaseAnnotation } from "@/components/CaseAnnotation";
import { HomeShowcase } from "@/components/HomeShowcase";
import { PlaygroundTrigger } from "@/components/PlaygroundTrigger";
import { UltimateFilm } from "@/components/UltimateFilm";
import { ProjectSpotlight } from "@/components/ProjectSpotlight";
import Image from "next/image";
import { InstagramPortrait } from "@/components/InstagramPortrait";
import { SecretShelf, SecretShelfTrigger } from "@/components/SecretShelf";
import { LatestBuild } from "@/components/LatestBuild";
import { HeroWork } from "@/components/HeroWork";
import { OpenToRoles } from "@/components/OpenToRoles";
import { DepthDrift } from "@/components/DepthDrift";
import { BuildLogStrip } from "@/components/BuildLogStrip";
import { getUltimateRelease } from "@/lib/github-releases";
import { LauncherStage } from "@/components/launcher/LauncherStage";
import { launcherApps } from "@/lib/launcher/apps";

export const revalidate = 900;

// The animated grid is decorative: load it after the page is interactive so it never delays first paint.
const HeroField = dynamic(() => import("@/components/HeroField").then((m) => m.HeroField));

export default async function HomePage() {
  const all = listedProjects();
  const ultimateRelease = await getUltimateRelease();
  const now = shownNow();
  const updates = listedUpdates().slice(0, 3);
  const posts = listedPosts().slice(0, 2);
  const withDemo = all.filter((p) => p.links.demo);
  const demos = withDemo.map((p) => ({ title: p.title, url: p.links.demo!, slug: p.slug }));
  const ticker = all.map((p) => ({ slug: p.slug, title: p.title, theme: p.themes[0], playable: !!p.links.demo }));
  const spotlight = projectBySlug("ultimate");
  const hub = projectBySlug("realmbreak");
  const latest = projectBySlug("single-sun");
  const showcase = ["pipeline-crm", "ultron", "aetheris"].flatMap((slug) => { const p = all.find((p) => p.slug === slug); return p ? [toCard(p)] : []; });
  const lead = showcase[0];
  return (
    <div className="home-page">
      {/*
        One hero, three compositions (app/identities.css). The same children are arranged per identity:
        SOFTWORKS a 7/5 split with raised project modules, MERCURY a 70/30 cinematic poster with a liquid-metal form and
        the work below, PARALLAX a stage of three overlapping depth planes. Classic skins keep the older two-column hero.
        Decorative layers (aurora, field, atmosphere, back plane, liquid form) are aria-hidden and never take pointer input.
      */}
      <section className="j-hero-wrap home-opening j-scene" aria-labelledby="home-title">
        <div className="j-aurora" aria-hidden="true"><i /><i /><i /></div>
        <HeroField />
        <div className="hero-atmos" aria-hidden="true"><i /><i /></div>
        <div className="studio-wrap j-hero home-hero">
          {lead?.image && (
            <div className="hero-backplane" aria-hidden="true">
              <Image src={lead.image.src} alt="" fill sizes="(max-width:900px) 100vw, 64vw" loading="lazy" />
            </div>
          )}
          <div className="hero-liquid" aria-hidden="true"><i /><i /><i /></div>
          <div className="hero-meta">
            <div className="home-byline">
              <InstagramPortrait size="hero" />
              <div>
                <p className="eyebrow">Maurice Moe / Experience Engineer</p>
                <a className="home-ig-handle" href={site.instagram} target="_blank" rel="noopener noreferrer">@{site.instagramHandle}</a>
                <SecretShelfTrigger />
              </div>
            </div>
            <div className="hero-note">
              <CaseAnnotation n={1} kind="experiment" label="What “break” means here" source="the Playground's own entry card and docs" align="start">
                Breaking is experimenting. The Playground is an opt-in mode that blasts this page with canvas debris and then repairs it. The page itself is never modified, and nothing connects to anyone until you choose to enter.
              </CaseAnnotation>
            </div>
            {/* One line per identity; CSS shows the one that matches the active skin (see app/identities.css). */}
            <p className="hero-tag">
              <span className="hv hv-case">Build / Test / Play</span>
              <span className="hv hv-rogue">Build / Test / Play · Mode: experiment</span>
              <span className="hv hv-manual">Unauthorized user manual · Rev. 001</span>
            </p>
          </div>
          <div className="hero-statement">
            <h1 id="home-title" className="display j-title home-title">
              <span className="hv hv-case">Software, AI, and worlds<br /><em>you can step into.</em></span>
              <span className="hv hv-rogue">Systems should<br /><em>do more.</em></span>
              <span className="hv hv-manual">Do not build<br /><em>normal.</em></span>
            </h1>
            <div className="hero-copy">
              <p className="lede">I&apos;m Maurice Moe. Over a decade in fraud prevention, and now I build practical software and strange digital worlds. Don&apos;t take my word for it. Open one.</p>
              <div className="j-actions">
                <Link href="#case-files" className="btn btn-fill j-shine j-pressable">See the work <span aria-hidden="true">↘</span></Link>
                <Link href="/connect" className="j-link j-arrow">Work with me</Link>
              </div>
              <div className="home-curiosity" data-float-clear><SurpriseMe demos={demos} /><Link href="/v/game" className="j-link" data-track="game_version">Play this site as a game</Link><SecretShelf /></div>
            </div>
          </div>
          <HeroWork projects={showcase} />
          <HomeShowcase projects={showcase} />
          <ol className="hero-verbs" aria-label="How to use this site">
            <li><a href="#case-files"><b>01</b> Try it<span>Open a live demo</span></a></li>
            <li><PlaygroundTrigger><b>02</b> Break it<span>Open the Playground</span></PlaygroundTrigger></li>
            <li><Link href="/projects/ultimate"><b>03</b> Understand it<span>Read a case study</span></Link></li>
          </ol>
        </div>
        <DepthDrift target=".home-opening" />
      </section>

      {latest && <LatestBuild project={latest} />}

      <OpenToRoles />

      <Ticker items={ticker} />

      <section id="case-files" className="studio-wrap j-section cases-head" aria-labelledby="cases-h">
        <Reveal><div className="j-head">
          <div><p className="eyebrow">Case files</p><h2 className="display" id="cases-h">Two builds, up close.</h2></div>
          <Link href="/projects" className="j-link j-arrow">All {all.length} projects</Link>
        </div></Reveal>
        <p className="cases-intro">What it is, how finished it is, and what it can&apos;t do yet. Tap a numbered note for a real engineering decision or limitation.</p>
      </section>

      {spotlight && (
        <ProjectSpotlight
          project={spotlight}
          number="01"
          eyebrow="Also new"
          headline="Ultimate+: one app, a whole toolbox"
          release={ultimateRelease}
          film={<UltimateFilm />}
          stage={<LauncherStage apps={launcherApps(all)} stats={{ projects: all.length, demos: withDemo.length }} />}
          inside={["Squeeze video compressor", "You tab and Chakra shortcuts", "Drive Flex dash cam", "Declutter", "Storage map", "Notification history", "Rules automation", "Galaxy Watch app"]}
          privacyNote="No ads, no analytics, no accounts. The offline edition has no internet permission. Stills are rendered on a simulated phone with sample data; the video is a screen recording."
          notes={<>
            <CaseAnnotation n={2} kind="decision" label="One interface, many tools" source="Ultimate+ case study (repository README and docs)">
              Every tool implements one small interface: an id, a screen, a library of what it made, and how to remove one. Home, the Library, the Activity tab and share routing pick up a new tool with no other changes.
            </CaseAnnotation>
            <CaseAnnotation n={3} kind="decision" label="An offline edition" source="repository README, via the project page">
              The offline edition, Ultimate, has no internet permission, so it cannot send anything anywhere. Ultimate+ does use the internet permission, for SSH, sending files and network tools.
            </CaseAnnotation>
            <CaseAnnotation n={4} kind="limitation" label="Still screens are simulated" source="project page, limitations">
              The screenshots are the app&apos;s own screens rendered on a simulated phone with sample data, not photos of a real device. The 32-second video is separate: a screen recording of the launcher in use.
            </CaseAnnotation>
          </>}
        />
      )}

      {hub && (
        <section className="studio-wrap j-section cf cf-spread cf-hub" aria-labelledby="hub-h">
          <Reveal><div className="cf-hub-grid">
            <figure className="cf-media" data-measure={hub.media[0] ? `${hub.media[0].width} × ${hub.media[0].height}` : undefined}>
              {hub.media[0] && <Image src={hub.media[0].src} alt={hub.media[0].alt} width={hub.media[0].width ?? 1280} height={hub.media[0].height ?? 720} sizes="(max-width:900px) 100vw, 58vw" loading="lazy" />}
              {hub.media[0]?.caption && <figcaption className="cf-cap">{hub.media[0].caption}</figcaption>}
            </figure>
            <div className="cf-copy">
              <p className="eyebrow"><span className="cf-no">File 02</span>Also live · {TRACK_LABELS[hub.track].title}</p>
              <h2 className="display" id="hub-h">REALMBREAK: the fight comes to your room.</h2>
              <p className="lede">{hub.tagline}</p>
              <p className="us-note"><span className="j-tag state">{MATURITY_LABELS[hub.maturity]}</span> Lives at mr.mauricegarcia.com, with a desktop and phone fallback. Not yet tested on a physical headset.</p>
              <div className="cf-notes" role="group" aria-label="Notes on REALMBREAK">
                <CaseAnnotation n={5} kind="limitation" label="Not yet tested on a headset" source="the REALMBREAK README, via the project page">
                  The README says it has not yet been tested on a physical headset. Hand-gesture and plane-detection behaviour is covered only by unit tests, and the automated XR smoke test is not part of CI.
                </CaseAnnotation>
                <CaseAnnotation n={6} kind="decision" label="It can't soft-lock" source="the REALMBREAK README, via the project page">
                  Hand tracking, controllers and mouse or touch are all supported, with an auto-fire assist and a gaze-dwell Replay, so the game does not get stuck waiting for an input you cannot give.
                </CaseAnnotation>
                <CaseAnnotation n={7} kind="decision" label="No backend" source="the REALMBREAK README, via the project page">
                  Vite, TypeScript and Three.js, with no backend. The README says every character, model, texture and sound is generated at runtime.
                </CaseAnnotation>
              </div>
              <div className="j-actions">
                <a href={site.hubUrl} className="btn btn-fill j-shine" rel="noopener noreferrer" data-verb="Try it">Open the hub <span aria-hidden="true">↗</span></a>
                <a href={`${site.hubUrl}/realmbreak`} className="j-link j-arrow" rel="noopener noreferrer" data-verb="Try it">Play REALMBREAK</a>
                <Link href="/projects/realmbreak" className="j-link" data-verb="Understand it">The project page</Link>
              </div>
            </div>
          </div></Reveal>
        </section>
      )}

      <section className="studio-wrap j-section tr" aria-labelledby="tr-h">
        <Reveal><div className="tr-grid">
          <div>
            <p className="eyebrow">Track record</p>
            <h2 className="display" id="tr-h">{career.headline}</h2>
            {career.story.map((line) => <p key={line} className="tr-story">{line}</p>)}
          </div>
          <dl className="tr-stats">
            {[...confirmedStats().map((s) => ({ value: s.value, label: s.label })),
              { value: String(all.length), label: "projects on this site" },
              { value: String(withDemo.length), label: "live demos, open right now" },
            ].map((s) => {
              const n = parseInt(s.value, 10); const suffix = s.value.replace(/^\d+/, "");
              return <div key={s.label}><dt>{Number.isFinite(n) ? <><CountUp to={n} />{suffix}</> : s.value}</dt><dd>{s.label}</dd></div>;
            })}
          </dl>
        </div></Reveal>
      </section>

      <WorldDoors worlds={(["experiences", "products", "labs"] as const).map((track) => {
        const shown = new Set([...showcase.map((c) => c.slug), ...(latest ? [latest.slug] : []), ...(spotlight ? [spotlight.slug] : []), ...(hub ? [hub.slug] : [])]);
        const rest = [...featuredByTrack(track), ...projectsByTrack(track).filter((p) => p.tier !== "featured")].filter((p) => !shown.has(p.slug));
        return { track, lead: { experiences: "Games and worlds built to be played.", products: "Software for real problems.", labs: "Experiments that start with “what if?”" }[track], total: projectsByTrack(track).length, projects: rest.map(toCard) };
      })} />

      <section className="studio-wrap j-section" aria-labelledby="cap-h">
        <Reveal><div className="j-head"><div><p className="eyebrow">Behind the work</p><h2 className="display" id="cap-h">What I build, and the proof.</h2></div></div></Reveal>
        <ul className="j-caps">
          {capabilities.map((c, i) => (
            <Reveal as="li" key={c.id} delay={i * 60} className="j-cap-wrap"><div className="j-cap">
              <h3 className="display">{c.title}</h3><p>{c.line}</p>
              <p className="j-cap-proof">
                {c.proof.map((slug) => projectBySlug(slug)).filter(Boolean).map((p, k) => <span key={p!.slug}>{k > 0 && " · "}<Link className="j-link" href={`/projects/${p!.slug}`}>{p!.title}</Link></span>)}
                {c.href && <Link className="j-link j-arrow" href={c.href}>Learn with me</Link>}
              </p>
            </div></Reveal>
          ))}
        </ul>
      </section>

      <BuildLogStrip />

      {updates.length > 0 && (
        <section className="studio-wrap j-section" aria-labelledby="updates-h">
          <Reveal><div className="j-head">
            <div><p className="eyebrow">Latest updates</p><h2 className="display" id="updates-h">What changed lately</h2></div>
            <Link href="/updates" className="j-link j-arrow">All updates</Link>
          </div></Reveal>
          <ul className="j-updates">{updates.map((u, i) => { const p = projectById(u.projectId); return <Reveal as="li" key={u.id} delay={i * 80} className="j-update-wrap"><UpdateItem update={u} projectTitle={p?.title} projectSlug={p?.slug} bare /></Reveal>; })}</ul>
        </section>
      )}

      {posts.length > 0 && (
        <section className="studio-wrap j-section" aria-labelledby="writing-h">
          <Reveal><div className="j-head">
            <div><p className="eyebrow">Recent writing</p><h2 className="display" id="writing-h">Longer thoughts</h2></div>
            <Link href="/writing" className="j-link j-arrow">All writing</Link>
          </div></Reveal>
          <ul className="j-updates">{posts.map((p) => (
            <Reveal as="li" key={p.id} className="j-update-wrap"><div className="j-update"><time dateTime={p.publishedAt}>{p.publishedAt ? formatDate(p.publishedAt) : ""}</time>
              <div><h3 className="display"><Link href={`/writing/${p.slug}`}>{p.title}</Link></h3><p>{p.description}</p>{isProposed(p) && <p style={{ marginTop: 8 }}><Proposed /></p>}</div></div></Reveal>
          ))}</ul>
        </section>
      )}

      {now && (
        <Reveal><section className="j-focus" aria-labelledby="focus-h">
          <div className="studio-wrap">
            <p className="eyebrow" id="focus-h">Current focus</p>
            <blockquote style={{ marginTop: 14 }}>{now.focus}</blockquote>
            <p className="j-meta">
              {now.reviewedBy === "owner" ? <span>Last reviewed {formatDate(now.reviewedAt)}</span> : <span>Updated {formatDate(now.reviewedAt)}</span>}
              {isProposed(now) && <Proposed />}
              <Link className="j-link" href="/now">More on the Now page</Link>
            </p>
          </div>
        </section></Reveal>
      )}

      <section className="studio-wrap j-section" aria-labelledby="work-h">
        <Reveal><div className="j-head">
          <div><p className="eyebrow">Work with me</p><h2 className="display" id="work-h">Got something worth building?</h2></div>
        </div>
        <p className="cases-intro">Tell me what it is. A rough idea and a few lines are enough to start.</p>
        <p className="j-actions"><Link href="/connect" className="btn btn-fill j-shine j-pressable">Start a project</Link></p></Reveal>
      </section>
    </div>
  );
}
