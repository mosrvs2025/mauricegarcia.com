import { PreviewMedia } from "./PreviewMedia";

/** The way into /ultimate, the playable film about Ultimate+. Shares the case-file media frame, so every skin dresses it. */
export function UltimateFilm() {
  return (
    <div className="cf-hub-grid cf-film" data-card>
      <figure className="cf-media">
        <a className="cf-play" href="/ultimate" aria-label="Try Ultimate+ live in your browser" data-track="demo_visit" data-track-project="ultimate" data-vercel-event="ultimate_film_open">
          <PreviewMedia
            title="Ultimate+, the playable film"
            image={{ src: "/projects/ultimate-film.webp", alt: "Alfie, a glossy blue and violet blob with X eyes, splatted against the inside of your screen." }}
            preview={{ webm: "/projects/ultimate-film-preview.webm", mp4: "/projects/ultimate-film-preview.mp4", poster: "/projects/ultimate-film.webp" }}
            sizes="(max-width:900px) 100vw, 58vw"
          />
        </a>
      </figure>
      <div className="cf-copy">
        <p className="eyebrow">Ultimate+ for Android</p>
        <h2 className="display">Upgrade your phone. Free.</h2>
        <p className="lede">A dash cam, sonar like a bat, 3D room scans, your other phones&apos; cameras and more: 54 tools in one Android app. Try them live right here, then install it today.</p>
        <p className="us-note">Built with Claude Opus 5.6. The app screens are the app&apos;s own, with sample data. The 3D scenes and live views are made for the film.</p>
        <div className="j-actions" data-float-clear>
          <a className="btn btn-fill j-shine" href="/ultimate" data-verb="Try it" data-track="demo_visit" data-track-project="ultimate" data-vercel-event="ultimate_film_open">Try it live <span aria-hidden="true">→</span></a>
          <a className="btn btn-ghost" href="/projects/ultimate">Install it today</a>
        </div>
      </div>
    </div>
  );
}
