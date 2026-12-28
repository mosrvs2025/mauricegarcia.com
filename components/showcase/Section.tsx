"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { OTHER_GAMES, PLAY_LINKS, SPELLS, demoing, interact, resume, startDemo, tick, type Chapter, type ChapterId } from "@/lib/showcase/reel";
import type { Release } from "@/lib/showcase/release";
import { site } from "@/lib/site";
import type { Sfx } from "./audio";
import { alfieScene } from "./scenes/alfie";
import { arcadeScene } from "./scenes/arcade";
import { echoScene } from "./scenes/echo";
import { echotideScene } from "./scenes/echotide";
import { EchotideDetails } from "./EchotideDetails";
import { galaxyScene } from "./scenes/galaxy";
import { lastprintScene } from "./scenes/lastprint";
import { thunderseedScene } from "./scenes/thunderseed";
import type { Env, Point, Scene, Ui } from "./scenes/types";

const BLANK: Ui = { line: "", pick: "", card: "none" };
const SHOTS: Partial<Record<ChapterId, [string, string][]>> = {
  echotide: [["echotide-dolphin", "swimming as the dolphin"], ["echotide-crab", "as a reef crab"], ["echotide-cosmic", "at the scale of a star"]],
  thunderseed: [["thunderseed-opening", "the glider above a valley"], ["thunderseed-liquid", "inside a raindrop"], ["thunderseed-return", "riding lightning"]],
  lastprint: [["lastprint-opening", "the opening print"], ["lastprint-fibers", "among the paper fibers"], ["lastprint-bloom", "the print in bloom"]],
};

const make = (id: ChapterId, env: Env, host: HTMLElement, reduced: boolean): Scene =>
  id === "galaxy" ? galaxyScene(env, host, reduced) : id === "alfie" ? alfieScene(env, host, reduced) : id === "echo" ? echoScene(env, host, reduced)
    : id === "echotide" ? echotideScene(env) : id === "thunderseed" ? thunderseedScene(env) : id === "lastprint" ? lastprintScene(env) : arcadeScene(env);

type Props = {
  chapter: Chapter;
  /** All sections in order, for the links either side. */
  chapters: readonly Chapter[];
  release: Release;
  index: number;
  /** Only the section most on screen runs a scene; the others show their still poster. */
  live: boolean;
  reduced: boolean | null;
  /** Whether the scripted demos are on. */
  playing: boolean;
  /** Goes up each time the visitor presses "Play demo", which ends any hold. */
  resumes: number;
  sfx: RefObject<Sfx | null>;
  onSound(on: boolean): void;
};

/** One project: its words, a touchable scene, its controls, and labelled links to the sections either side. */
export function Section({ chapter, chapters, release, index, live, reduced, playing, resumes, sfx, onSound }: Props) {
  const stage = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const water = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const demo = useRef(startDemo());
  const scene = useRef<Scene | null>(null);
  const touching = useRef(false);
  /** A finger that has landed but may still turn out to be scrolling the page. */
  const pending = useRef<{ id: number; at: Point } | null>(null);
  const lastInput = useRef(0);
  const on = useRef(playing);
  const [ui, setUi] = useState<Ui>(BLANK);
  const id = chapter.id;

  useEffect(() => { on.current = playing; }, [playing]);
  useEffect(() => { demo.current = resume(demo.current); }, [resumes]);

  // Builds the scene and runs its animation loop, only while this section is the live one.
  useEffect(() => {
    const c = canvas.current, box = stage.current, hole = art.current, host = water.current;
    if (!live || reduced === null || !c || !box || !hole || !host || !sfx.current) return;
    const g = c.getContext("2d");
    if (!g) return;
    const env: Env = { sfx: sfx.current, font: getComputedStyle(box).getPropertyValue("--sc-font") || "sans-serif", emit: (next) => setUi((u) => ({ ...u, ...next })) };
    setUi(BLANK);
    demo.current = startDemo();
    const s = make(id, env, host, reduced);
    scene.current = s;

    let dpr = 1, W = 0, H = 0;
    const fit = () => {
      W = box.clientWidth; H = box.clientHeight; dpr = Math.min(devicePixelRatio || 1, 1.75);
      const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
      if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
      s.layout({ W, H, art: { x: hole.offsetLeft, y: hole.offsetTop, w: hole.offsetWidth, h: hole.offsetHeight } });
    };
    const sizes = new ResizeObserver(fit);
    sizes.observe(box);
    fit();

    let raf = 0, last = performance.now(), clock = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      demo.current = tick(demo.current, dt, chapter.seconds, on.current, touching.current);
      // Reduced motion: hold a still picture, and animate only while the visitor is playing with it.
      if (reduced && !on.current && now - lastInput.current > 2500 && clock > 1.5) return;
      clock += dt;
      if (demoing(demo.current, on.current)) s.demo?.(demo.current.elapsed);
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      s.draw(g, clock, dt);
    };
    const run = () => { cancelAnimationFrame(raf); raf = 0; if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    document.addEventListener("visibilitychange", run);
    run();
    return () => {
      cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", run); sizes.disconnect(); s.dispose?.();
      scene.current = null; touching.current = false; pending.current = null;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
      setUi(BLANK);
    };
  }, [live, reduced, id, chapter.seconds, sfx]);

  /** Any play with the scene: hold the demo, and let the first touch bring the sound unless it was muted. */
  const engage = useCallback(() => {
    lastInput.current = performance.now();
    demo.current = interact(demo.current);
    if (sfx.current) onSound(sfx.current.invite());
  }, [sfx, onSound]);

  const act = (value: string) => { engage(); scene.current?.act?.(value); };
  const press = (value: string) => ({ type: "button" as const, onClick: () => act(value) });

  const point = (e: React.PointerEvent): Point => { const r = stage.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const start = (e: React.PointerEvent, at: Point) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    pending.current = null; touching.current = true; engage(); scene.current?.down?.(at);
  };
  const down = (e: React.PointerEvent) => {
    if (e.button > 0) return;
    if (e.pointerType === "mouse") start(e, point(e));
    else pending.current = { id: e.pointerId, at: point(e) };
  };
  const move = (e: React.PointerEvent) => {
    const p = point(e), wait = pending.current;
    if (wait?.id === e.pointerId) {
      const dx = Math.abs(p.x - wait.at.x), dy = Math.abs(p.y - wait.at.y);
      if (dx < 8 || dx < dy) return;
      start(e, wait.at);
    }
    if (touching.current) lastInput.current = performance.now();
    scene.current?.move?.(p, touching.current);
  };
  const up = (e: React.PointerEvent) => {
    if (pending.current?.id === e.pointerId) start(e, pending.current.at);
    if (!touching.current) return;
    touching.current = false; lastInput.current = performance.now(); scene.current?.up?.(point(e));
  };
  // The browser cancels a touch when it becomes a scroll: a tap that never started stays unstarted.
  const cancel = (e: React.PointerEvent) => { pending.current = null; if (touching.current) up(e); };

  const prev = chapters[index - 1], next = chapters[index + 1];
  const play = (href: string, label: string) => <a className="sc-cta" href={href} data-track="demo_visit">{label} <span aria-hidden="true">→</span></a>;
  const preview = (id === "echo" && ui.pick === "wand") || (id === "alfie" && !!ui.pick && ui.pick !== "plain");

  return (
    <section id={id} className="sc-section" data-chapter={id} data-live={live || undefined} aria-labelledby={`${id}-title`}>
      <div className="sc-head">
        <p className="sc-kicker">{chapter.kicker}{id === "echotide" && <span className="sc-tag">{release.tag}</span>}{preview && <span className="sc-tag">Preview</span>}</p>
        <h2 id={`${id}-title`}>{chapter.title}</h2>
        <p className="sc-line">{chapter.line}</p>
      </div>

      <div ref={stage} className="sc-stage">
        <div ref={water} className="sc-water" aria-hidden="true" />
        <canvas ref={canvas} className="sc-canvas" aria-hidden="true" />
        <div
          ref={art}
          className="sc-art"
          role="application"
          tabIndex={0}
          aria-label={`${chapter.title} playground. ${chapter.hint} Keyboard: Enter, Space and the arrow keys.`}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={cancel}
          onKeyDown={(e) => { if (["Enter", " ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) { e.preventDefault(); engage(); scene.current?.key?.(e.key); } }}
        />
      </div>

      <div className="sc-dock">
        <p className="sc-say" role="status">{ui.line || chapter.hint}</p>

        {id === "galaxy" && <div className="sc-actions"><a className="sc-cta" href="/ultimate">Watch it in action <span aria-hidden="true">→</span></a><Link className="sc-ghost" href="/projects/ultimate">About the app</Link></div>}

        {id === "alfie" && (
          // Both faces share one grid cell, so swapping them never moves the page.
          <div className="sc-swap">
            <div className="sc-prompts" data-off={ui.card !== "none" || undefined}>
              <div className="sc-chips" role="group" aria-label="Prompts">
                <button {...press("pickup")}>Pick up phone</button>
                <button {...press("who")}>Who needs me?</button>
                <button {...press("send")}>Send that</button>
                <button {...press("pirate")} aria-pressed={ui.pick === "pirate"}>Dress up as a pirate <em>preview</em></button>
              </div>
              <div className="sc-chips sc-small" role="group" aria-label="Wardrobe, preview">
                {["wizard", "cowboy", "royal", "chef", "plain"].map((o) => <button key={o} {...press(o)} aria-pressed={ui.pick === o}>{o}</button>)}
              </div>
            </div>
            {ui.card !== "none" && (
              <div className="sc-card">
                <p><small>Draft · to Mom (sample)</small>“On my way, see you at 7.”</p>
                <p className="sc-card-note">{ui.card === "sent" ? "Sent in the demo only. Nothing left this page." : "You still press send."}</p>
                <div>
                  {ui.card === "draft" ? <button className="sc-cta" {...press("press")}>Send (demo)</button> : <span className="sc-sent">Sent ✓</span>}
                  <button {...press("cancel")}>{ui.card === "draft" ? "Not now" : "Done"}</button>
                </div>
              </div>
            )}
          </div>
        )}

        {id === "echo" && (
          <>
            <div className="sc-chips" role="group" aria-label="Mode">
              <button {...press("volume")} aria-pressed={ui.pick === "volume" || !ui.pick}>Volume</button>
              <button {...press("notes")} aria-pressed={ui.pick === "notes"}>Play the air</button>
              <button {...press("wand")} aria-pressed={ui.pick === "wand"}>Magic wand <em>preview</em></button>
              <span className="sc-pair">
                <button {...press("quieter")} aria-label="Volume down">Vol −</button>
                <button {...press("louder")} aria-label="Volume up">Vol +</button>
              </span>
            </div>
            <div className="sc-spells" role="group" aria-label="Spells">
              {SPELLS.map((s) => <button key={s.key} {...press(s.key)} title={s.how}><b>{s.label}</b><small>{s.action}</small></button>)}
            </div>
            <p className="sc-note">Magic wand is a preview · opt in, needs a watch</p>
          </>
        )}

        {id === "echotide" && (
          <>
            <div className="sc-actions">{play(PLAY_LINKS.echotide, "Play ECHOTIDE")}<button className="sc-ghost" {...press("leap")}>Leap</button><button className="sc-ghost" {...press("flip")}>Flip</button><button className="sc-ghost" {...press("sonar")}>Sonar</button></div>
            <EchotideDetails release={release} onOpen={engage} />
          </>
        )}
        {id === "thunderseed" && <div className="sc-actions">{play(PLAY_LINKS.thunderseed, "Play THUNDERSEED")}<button className="sc-ghost" {...press("strike")}>Strike</button><button className="sc-ghost" {...press("dive")}>Dive deeper</button></div>}
        {id === "lastprint" && <div className="sc-actions">{play(PLAY_LINKS.lastprint, "Play The Last Print")}<button className="sc-ghost" {...press("fade")}>Fade</button><button className="sc-ghost" {...press("bloom")}>Bloom</button></div>}

        {SHOTS[id] && (
          <ul className="sc-shots" aria-label="Screenshots from the game">
            {SHOTS[id]!.map(([file, alt]) => (
              // eslint-disable-next-line @next/next/no-img-element
              <li key={file}><img src={`/showcase/${file}.webp`} alt={`${chapter.title} screenshot: ${alt}`} width={640} height={400} loading="lazy" /></li>
            ))}
          </ul>
        )}

        {id === "arcade" && (
          <ul className="sc-games">
            {OTHER_GAMES.map((game) => (
              <li key={game.title}><a href={game.href} data-track="demo_visit"><b>{game.title}</b><small>{game.line}</small></a></li>
            ))}
            <li className="sc-wide"><a href={`${site.hubUrl}/realmbreak`} rel="noopener noreferrer" data-track="demo_visit" data-track-project="realmbreak"><b>REALMBREAK</b><small>A villain lands on your floor. Fight back.</small></a></li>
            <li className="sc-wide"><Link className="sc-all" href="/projects">All projects <span aria-hidden="true">→</span></Link></li>
          </ul>
        )}
      </div>

      <nav className="sc-nav" aria-label={`Around ${chapter.tab}`}>
        {prev ? <a className="sc-prev" href={`#${prev.id}`}><small>← Previous</small><b>{prev.tab}</b></a> : <span />}
        {next ? <a className="sc-next" href={`#${next.id}`}><small>Next →</small><b>{next.tab}</b></a>
          : <a className="sc-next" href={`#${chapters[0].id}`}><small>Back to top ↑</small><b>{chapters[0].tab}</b></a>}
      </nav>
    </section>
  );
}
