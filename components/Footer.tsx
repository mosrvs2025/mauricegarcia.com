import Link from "next/link";
import { linkedInUrl, site } from "@/lib/site";
import { FooterGrokCredit } from "./GrokBotReferral";
import { FooterIdentity } from "./SkinPicker";

export function Footer() {
  const linkedin = linkedInUrl();
  return (
    <footer className="j-footer">
      <div className="studio-wrap j-footer-grid">
        <div>
          <p className="display j-footer-mark">{site.name}</p>
          <p>Experience Engineer, creative technologist and independent builder.</p>
          <p className="j-muted">© {new Date().getFullYear()} {site.name}</p>
          <p className="j-muted j-footer-data">Weather by <a href="https://open-meteo.com/" rel="noopener noreferrer">Open-Meteo</a>, place by <a href="https://www.geojs.io/" rel="noopener noreferrer">GeoJS</a>.</p>
          <FooterGrokCredit />
        </div>
        <nav aria-label="Footer">
          <p className="eyebrow">Explore</p>
          <ul>
            <li><Link href="/projects">Projects</Link></li>
            <li><Link href="/products">Products</Link></li>
            <li><a href={site.hubUrl} rel="noopener noreferrer">Mixed-reality hub</a></li>
            <li><Link href="/learn">Learn</Link> · <a href="/learn/rss.xml" data-track="feed_click" data-track-feed="learn">RSS</a></li>
            <li><Link href="/writing">Writing</Link> · <a href="/writing/rss.xml" data-track="feed_click" data-track-feed="writing">RSS</a></li>
            <li><Link href="/updates">Updates</Link> · <a href="/updates/rss.xml" data-track="feed_click" data-track-feed="updates">RSS</a></li>
            <li><Link href="/build-log">Build log</Link> · <a href="/build-log/feed.xml" data-track="feed_click" data-vercel-event="feed_click" data-track-feed="build-log-rss">RSS</a> · <a href="/build-log/feed.json" data-track="feed_click" data-vercel-event="feed_click" data-track-feed="build-log-json">JSON</a></li>
            <li><Link href="/now">Now</Link></li>
            <li><Link href="/lab">Design lab</Link></li>
            <li><Link href="/v/game">Game version</Link></li>
          </ul>
        </nav>
        <nav aria-label="Work with me">
          <p className="eyebrow">Work with me</p>
          <ul>
            <li><Link href="/connect">Start a project</Link></li>
            <li><Link href="/services">What I build</Link></li>
            <li><Link href="/coaching">AI coaching</Link></li>
            <li><Link href="/ai-receptionist">AI receptionist pilots</Link></li>
            <li><Link href="/shop">Shop</Link></li>
          </ul>
        </nav>
        <nav aria-label="Elsewhere">
          <p className="eyebrow">Say hello</p>
          <ul>
            <li><a href={`mailto:${site.email}`}>{site.email}</a></li>
            <li><a href={site.github}>GitHub</a></li>
            <li><a href={site.instagram}>Instagram</a></li>
            <li><a href={site.x}>X</a></li>
            <li><a href={site.youtubeChannel}>YouTube</a></li>
            {linkedin ? <li><a href={linkedin} rel="me">LinkedIn</a></li> : null}
          </ul>
        </nav>
      </div>
      <div className="studio-wrap"><FooterIdentity /></div>
    </footer>
  );
}
