"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { CHAPTERS, OTHER_GAMES, PLAY_LINKS, SPELLS, demoing, goTo, interact, nudge, resume, seek, startReel, tick, type ChapterId, type Reel as State } from "@/lib/showcase/reel";
import { site } from "@/lib/site";
import { Sfx } from "./audio";
import { alfieScene } from "./scenes/alfie";
import { arcadeScene } from "./scenes/arcade";
import { echoScene } from "./scenes/echo";
import { echotideScene } from "./scenes/echotide";
import { EchotideDetails } from "./EchotideDetails";
import { galaxyScene } from "./scenes/galaxy";
import { lastprintScene } from "./scenes/lastprint";
import { thunderseedScene } from "./scenes/thunderseed";
import type { Env, Scene, Ui } from "./scenes/types";

const BLANK: Ui = { line: "", pick: "", card: "none" };
const SHOTS: Partial<Record<ChapterId, [string, string][]>> = {
  echotide: [["echotide-dolphin", "swimming as the dolphin"], ["echotide-crab", "as a reef crab"], ["echotide-cosmic", "at the scale of a star"]],
  thunderseed: [["thunderseed-opening", "the glider above a valley"], ["thunderseed-liquid", "inside a raindrop"], ["thunderseed-return", "riding lightning"]],
  lastprint: [["lastprint-opening", "the opening print"], ["lastprint-fibers", "among the paper fibers"], ["lastprint-bloom", "the print in bloom"]],
};

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={d} /></svg>;
const ICONS = {
  play: "M8 5v14l11-7z", pause: "M7 5h4v14H7z M13 5h4v14h-4z", prev: "M15.5 5 8 12l7.5 7z", next: "M8.5 5 16 12l-7.5 7z",
  sound: "M4 9h4l5-4v14l-5-4H4z M16 8.5a5 5 0 0 1 0 7l-1-1a3.6 3.6 0 0 0 0-5z", mute: "M4 9h4l5-4v14l-5-4H4z M15 9.4l1-1 2 2 2-2 1 1-2 2 2 2-1 1-2-2-2 2-1-1 2-2z",
};

/**
 * The playable reel. One canvas fills the screen and only the current chapter's scene exists; the headings and controls are
 * ordinary page elements laid over it, and the scene draws its subject in the space they leave (the .sc-art box).
 */
export function Reel({ font }: { font: string }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const water = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const state = useRef<State>(startReel(false));
  const scene = useRef<Scene | null>(null);
  const sfx = useRef<Sfx | null>(null);
  const touching = useRef(false);
  const lastInput = useRef(0);
  const scrub = useRef<{ x: number; dragging: boolean } | null>(null);
  const jumped = useRef(false);
  const [view, setView] = useState({ index: 0, playing: false, hold: 0 });
  const [ui, setUi] = useState<Ui>(BLANK);
  const [sound, setSound] = useState(false);
  const [reduced, setReduced] = useState<boolean | null>(null);

  const publish = useCallback(() => {
    const s = state.current, hold = Math.ceil(s.hold);
    setView((v) => (v.index === s.index && v.playing === s.playing && v.hold === hold ? v : { index: s.index, playing: s.playing, hold }));
    CHAPTERS.forEach((c, i) => bars.current[i]?.style.setProperty("--fill", String(i < s.index ? 1 : i > s.index ? 0 : s.elapsed / c.seconds)));
  }, []);

  // The page takes the whole screen: site chrome and floating widgets step aside (showcase.css), and the site sky sleeps.
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute("data-immersive", "");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const set = () => { setReduced(motion.matches); state.current = { ...state.current, playing: !motion.matches }; publish(); };
    set();
    motion.addEventListener("change", set);
    sfx.current = new Sfx();
    return () => { html.removeAttribute("data-immersive"); motion.removeEventListener("change", set); sfx.current?.close(); };
  }, [publish]);

  const chapter = CHAPTERS[view.index];

  // Builds the current scene, and runs the only animation loop.
  useEffect(() => {
    const c = canvas.current, box = root.current, hole = art.current, host = water.current;
    if (reduced === null || !c || !box || !hole || !host || !sfx.current) return;
    const g = c.getContext("2d");
    if (!g) return;
    const env: Env = { sfx: sfx.current, font: getComputedStyle(box).getPropertyValue("--sc-font") || "sans-serif", emit: (next) => setUi((u) => ({ ...u, ...next })) };
    setUi(BLANK);
    const id = CHAPTERS[view.index].id;
    const s: Scene = id === "galaxy" ? galaxyScene(env, host, reduced) : id === "alfie" ? alfieScene(env, host, reduced) : id === "echo" ? echoScene(env, host, reduced)
      : id === "echotide" ? echotideScene(env) : id === "thunderseed" ? thunderseedScene(env) : id === "lastprint" ? lastprintScene(env) : arcadeScene(env);
    scene.current = s;

    let dpr = 1, W = 0, H = 0;
    const fit = () => {
      const all = box.getBoundingClientRect(), a = hole.getBoundingClientRect();
      W = all.width; H = all.height; dpr = Math.min(devicePixelRatio || 1, 1.75);
      const pw = Math.round(W * dpr), ph = Math.round(H * dpr);
      if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; }
      s.layout({ W, H, art: { x: a.left - all.left, y: a.top - all.top, w: a.width, h: a.height } });
    };
    const sizes = new ResizeObserver(fit);
    sizes.observe(box); sizes.observe(hole);
    fit();

    let raf = 0, last = performance.now(), clock = 0, shown = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
      const before = state.current.index;
      if (!scrub.current?.dragging) state.current = tick(state.current, dt, touching.current);
      if (now - shown > 60 || state.current.index !== before) { shown = now; publish(); }
      if (state.current.index !== before) return;
      // Reduced motion: hold a still picture, and animate only while the visitor is playing with it.
      const still = reduced && !state.current.playing && now - lastInput.current > 2500 && clock > 0.5;
      if (still) return;
      clock += dt;
      // After a scrub the demo catches up to the new moment, even while paused, and silently.
      const seeking = jumped.current;
      if (seeking) { jumped.current = false; env.sfx.quiet = true; }
      if (seeking || demoing(state.current)) s.demo?.(state.current.elapsed);
      env.sfx.quiet = false;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      s.draw(g, clock, dt);
    };
    const run = () => { cancelAnimationFrame(raf); raf = 0; if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(loop); } };
    document.addEventListener("visibilitychange", run);
    run();
    return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", run); sizes.disconnect(); s.dispose?.(); scene.current = null; touching.current = false; };
  }, [view.index, reduced, publish]);

  const go = useCallback((i: number) => { state.current = goTo(state.current, i); publish(); }, [publish]);

  const jump = useCallback((next: State) => { state.current = next; jumped.current = true; lastInput.current = performance.now(); publish(); }, [publish]);
  const scrubTo = (e: React.PointerEvent<HTMLElement>) => { const r = e.currentTarget.getBoundingClientRect(); jump(seek(state.current, (e.clientX - r.left) / r.width)); };
  // A tap is left to the button under it; once the pointer travels, the whole bar becomes a scrubber.
  const scrubEnd = () => { if (scrub.current && !scrub.current.dragging) scrub.current = null; else setTimeout(() => { scrub.current = null; }, 0); };

  /** Any play with the scene: hold the chapter, and let the first touch bring the sound unless it was muted. */
  const engage = useCallback(() => {
    lastInput.current = performance.now();
    state.current = interact(state.current);
    if (sfx.current) setSound(sfx.current.invite());
    publish();
  }, [publish]);

  const togglePlay = useCallback(() => {
    const s = state.current;
    state.current = s.playing && s.hold === 0 ? { ...s, playing: false } : resume(s);
    publish();
  }, [publish]);

  const toggleSound = useCallback(() => { const a = sfx.current; if (!a) return; a.set(!a.on); setSound(a.on); if (a.on) a.chime(); }, []);

  const act = useCallback((id: string) => { engage(); scene.current?.act?.(id); }, [engage]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key === "n") go(state.current.index + 1);
      else if (key === "p") go(state.current.index - 1);
      else if (key === "k") togglePlay();
      else if (key === "m") toggleSound();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, togglePlay, toggleSound]);

  const point = (e: React.PointerEvent) => { const r = root.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const release = (e: React.PointerEvent) => { if (!touching.current) return; touching.current = false; lastInput.current = performance.now(); scene.current?.up?.(point(e)); };

  const playing = view.playing && view.hold === 0;
  const status = view.hold > 0 ? (view.playing ? `Held for you · ${view.hold}s` : "Paused") : view.playing ? "" : "Paused";
  const id = chapter.id;
  const press = (value: string) => ({ type: "button" as const, onClick: () => act(value) });
  const playLink = (href: string, label: string) => (
    <a className="sc-cta" href={href} target="_blank" rel="noopener noreferrer" data-track="demo_visit">{label} <span aria-hidden="true">↗</span></a>
  );

  return (
    <div ref={root} className="sc-root" data-chapter={id} style={{ ["--sc-font" as string]: font }}>
      <div ref={water} className="sc-water" data-on={id === "galaxy" || id === "alfie" || id === "echo" || undefined} aria-hidden="true" />
      <canvas ref={canvas} className="sc-canvas" aria-hidden="true" />

      <header className="sc-top">
        <ol
          className="sc-bars"
          aria-label="Chapters. Drag to seek; on a chapter, the left and right arrows seek within it."
          onPointerDown={(e) => { scrub.current = { x: e.clientX, dragging: false }; }}
          onPointerMove={(e) => {
            const s = scrub.current;
            if (!s || (e.pointerType === "mouse" && !e.buttons)) return;
            if (!s.dragging && Math.abs(e.clientX - s.x) < 6) return;
            if (!s.dragging) { s.dragging = true; e.currentTarget.setPointerCapture(e.pointerId); }
            scrubTo(e);
          }}
          onPointerUp={scrubEnd}
          onPointerCancel={scrubEnd}
        >
          {CHAPTERS.map((c, i) => (
            <li key={c.id}>
              <button type="button" aria-current={i === view.index ? "step" : undefined} aria-label={`Chapter ${i + 1}: ${c.title}`} onClick={() => { if (!scrub.current?.dragging) go(i); }}
                onKeyDown={(e) => { if (e.key === "ArrowLeft" || e.key === "ArrowRight") { e.preventDefault(); jump(nudge(state.current, e.key === "ArrowLeft" ? -2 : 2)); } }}>
                <i ref={(el) => { bars.current[i] = el; }} />
              </button>
            </li>
          ))}
        </ol>
        <div className="sc-row">
          <Link href="/" className="sc-home" aria-label={`${site.name}, back to the home page`}><span aria-hidden="true">←</span> Maurice Moe</Link>
          <button type="button" className="sc-icon" onClick={togglePlay} aria-label={playing ? "Pause the reel" : "Play the reel"}><Icon d={playing ? ICONS.pause : ICONS.play} /></button>
          <button type="button" className="sc-icon" onClick={toggleSound} aria-pressed={sound} aria-label="Sound"><Icon d={sound ? ICONS.sound : ICONS.mute} /></button>
        </div>
      </header>

      <div className="sc-head">
        <p className="sc-kicker">{chapter.kicker}{id === "echotide" && <span className="sc-tag">v7.0.0</span>}{(id === "echo" && ui.pick === "wand") || (id === "alfie" && ui.pick && ui.pick !== "plain") ? <span className="sc-tag">Preview</span> : null}</p>
        <h1>{chapter.title}</h1>
        <p className="sc-line">{chapter.line}</p>
      </div>

      <div
        ref={art}
        className="sc-art"
        role="application"
        tabIndex={0}
        aria-label={`${chapter.title} playground. ${chapter.hint} Keyboard: Enter, Space and the arrow keys.`}
        onPointerDown={(e) => { if (e.button > 0) return; e.currentTarget.setPointerCapture(e.pointerId); touching.current = true; engage(); scene.current?.down?.(point(e)); }}
        onPointerMove={(e) => { if (touching.current) lastInput.current = performance.now(); scene.current?.move?.(point(e), touching.current); }}
        onPointerUp={release}
        onPointerCancel={release}
        onKeyDown={(e) => { if (["Enter", " ", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) { e.preventDefault(); engage(); scene.current?.key?.(e.key); } }}
      />

      <div className="sc-dock">
        <p className="sc-say" role="status">{ui.line || chapter.hint}</p>

        {id === "alfie" && (
          ui.card === "none" ? (
            <>
              <div className="sc-chips" role="group" aria-label="Prompts">
                <button {...press("pickup")}>Pick up phone</button>
                <button {...press("who")}>Who needs me?</button>
                <button {...press("send")}>Send that</button>
                <button {...press("pirate")} aria-pressed={ui.pick === "pirate"}>Dress up as a pirate <em>preview</em></button>
              </div>
              <div className="sc-chips sc-small" role="group" aria-label="Wardrobe, preview">
                {["wizard", "cowboy", "royal", "chef", "plain"].map((o) => <button key={o} {...press(o)} aria-pressed={ui.pick === o}>{o}</button>)}
              </div>
            </>
          ) : (
            <div className="sc-card">
              <p><small>Draft · to Mom (sample)</small>“On my way, see you at 7.”</p>
              <p className="sc-card-note">{ui.card === "sent" ? "Sent in the demo only. Nothing left this page." : "You still press send."}</p>
              <div>
                {ui.card === "draft" ? <button className="sc-cta" {...press("press")}>Send (demo)</button> : <span className="sc-sent">Sent ✓</span>}
                <button {...press("cancel")}>{ui.card === "draft" ? "Not now" : "Done"}</button>
              </div>
            </div>
          )
        )}

        {id === "echo" && (
          <>
            <div className="sc-chips" role="group" aria-label="Mode">
              <button {...press("volume")} aria-pressed={ui.pick === "volume" || !ui.pick}>Volume</button>
              <button {...press("notes")} aria-pressed={ui.pick === "notes"}>Play the air</button>
              <button {...press("wand")} aria-pressed={ui.pick === "wand"}>Magic wand <em>preview</em></button>
            </div>
            {ui.pick === "wand" && (
              <>
                <div className="sc-spells" role="group" aria-label="Spells">
                  {SPELLS.map((s) => <button key={s.key} {...press(s.key)} title={s.how}><b>{s.label}</b><small>{s.action}</small></button>)}
                </div>
                <p className="sc-note">Preview · opt in, needs a watch</p>
              </>
            )}
          </>
        )}

        {id === "galaxy" && <div className="sc-actions"><a className="sc-cta" href="/ultimate">Watch it in action <span aria-hidden="true">→</span></a><Link className="sc-ghost" href="/projects/ultimate">About the app</Link></div>}

        {id === "echotide" && <EchotideDetails onOpen={engage} />}
        {id === "echotide" && <div className="sc-actions"><button className="sc-ghost" {...press("leap")}>Leap</button><button className="sc-ghost" {...press("flip")}>Flip</button><button className="sc-ghost" {...press("sonar")}>Sonar</button>{playLink(PLAY_LINKS.echotide, "Play ECHOTIDE")}</div>}
        {id === "thunderseed" && <div className="sc-actions"><button className="sc-ghost" {...press("strike")}>Strike</button><button className="sc-ghost" {...press("dive")}>Dive deeper</button>{playLink(PLAY_LINKS.thunderseed, "Play THUNDERSEED")}</div>}
        {id === "lastprint" && <div className="sc-actions"><button className="sc-ghost" {...press("fade")}>Fade</button><button className="sc-ghost" {...press("bloom")}>Bloom</button>{playLink(PLAY_LINKS.lastprint, "Play The Last Print")}</div>}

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
              <li key={game.title}><a href={game.href} target="_blank" rel="noopener noreferrer" data-track="demo_visit"><b>{game.title}</b><small>{game.line}</small></a></li>
            ))}
            <li className="sc-wide"><a href={`${site.hubUrl}/realmbreak`} rel="noopener noreferrer" data-track="demo_visit" data-track-project="realmbreak"><b>REALMBREAK</b><small>A villain lands on your floor. Fight back.</small></a></li>
            <li className="sc-wide"><Link className="sc-all" href="/projects">All projects <span aria-hidden="true">→</span></Link></li>
          </ul>
        )}
      </div>

      <nav className="sc-nav" aria-label="Reel">
        <button type="button" onClick={() => go(view.index - 1)} aria-label="Previous chapter"><Icon d={ICONS.prev} /><b>Prev</b></button>
        {status ? (
          <div className="sc-status">
            <span>{status}</span>
            <button type="button" onClick={() => { state.current = resume(state.current); publish(); }}>Resume</button>
          </div>
        ) : <span aria-hidden="true">{view.index + 1} / {CHAPTERS.length}</span>}
        <button type="button" onClick={() => go(view.index + 1)} aria-label="Next chapter"><b>Next</b><Icon d={ICONS.next} /></button>
      </nav>
    </div>
  );
}
