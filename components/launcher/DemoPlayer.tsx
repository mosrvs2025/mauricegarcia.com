"use client";
import { useEffect, useRef, useState } from "react";
import { DEMO, chapterAt, clock } from "@/lib/launcher/demo";

const Icon = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d={d} fill="currentColor" /></svg>;
const PLAY = "M8 5v14l11-7z", PAUSE = "M6 5h4v14H6zM14 5h4v14h-4z", REPLAY = "M12 5V1L7 6l5 5V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z";
const MUTED = "M4 9v6h4l5 5V4L8 9zm16.5 3 2-2-1.4-1.4-2 2-2-2L15.7 10l2 2-2 2 1.4 1.4 2-2 2 2L22.5 14z", LOUD = "M4 9v6h4l5 5V4L8 9zm12 3a4 4 0 0 0-2-3.5v7A4 4 0 0 0 16 12zm-2-8.7v2.1a7 7 0 0 1 0 13.2v2.1a9 9 0 0 0 0-17.4z";

/**
 * Plays muted when it is mostly on screen, pauses when it leaves, and stops at the end. Never starts by itself under
 * reduced motion or Data Saver, and never restarts after the visitor has paused it. Without JavaScript the browser's own controls show.
 */
export function DemoPlayer({ onTry }: { onTry: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [captions, setCaptions] = useState(true);
  const [line, setLine] = useState("");
  const [ended, setEnded] = useState(false);
  const [time, setTime] = useState(0);
  const byHand = useRef(false); // once the visitor has pressed play or pause, scrolling no longer starts it
  const chapter = chapterAt(time);

  useEffect(() => {
    const v = video.current; if (!v) return;
    setReady(true); v.muted = true;
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches || !!saver;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) v.pause();
      else if (e.intersectionRatio > 0.55 && !still && !byHand.current && !v.ended && v.paused) v.play().catch(() => {});
    }, { threshold: [0, 0.6] });
    io.observe(v);
    return () => io.disconnect();
  }, []);
  // The browser's own captions get cut off by the phone's rounded corners, so the track is read here and drawn below.
  useEffect(() => {
    const t = video.current?.textTracks[0]; if (!t) return;
    t.mode = "hidden";
    const read = () => setLine(Array.from(t.activeCues ?? []).map((c) => (c as VTTCue).text).join(" "));
    t.addEventListener("cuechange", read); return () => t.removeEventListener("cuechange", read);
  }, []);
  // timeupdate only fires about 4 times a second; while playing, follow the frames so the bar moves smoothly.
  useEffect(() => {
    if (!playing) return;
    let raf = 0; const tick = () => { if (video.current) setTime(video.current.currentTime); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [playing]);

  const play = () => { byHand.current = true; setEnded(false); void video.current?.play().catch(() => {}); };
  const toggle = () => { if (video.current?.paused) play(); else { byHand.current = true; video.current?.pause(); } };
  const seek = (t: number) => { const v = video.current; if (!v) return; v.currentTime = t; setTime(t); if (t < DEMO.seconds - 0.2) setEnded(false); };
  const sound = () => { const v = video.current; if (!v) return; v.muted = !v.muted; setMuted(v.muted); if (!v.muted && v.paused && !v.ended) play(); };

  return (
    <div className="lp-body">
      <div className="lp-phone">
        <div className="lp-screen">
          <video ref={video} className="lp-video" src={DEMO.src} poster={DEMO.poster} width={576} height={1280} preload="none" playsInline muted controls={!ready}
            aria-label="Screen recording of the Ultimate launcher, 32 seconds"
            onPlay={() => { setPlaying(true); setEnded(false); }} onPause={() => setPlaying(false)} onEnded={() => { setPlaying(false); setEnded(true); }}
            onClick={ready ? toggle : undefined}>
            <track kind="captions" src={DEMO.captions} srcLang="en" label="English" default />
          </video>
          {ready && captions && line && !ended && <p className="lp-caption">{line}</p>}
          {ready && !playing && !ended && <button type="button" className="lp-bigplay" onClick={play} aria-label="Play the demo"><Icon d={PLAY} /></button>}
          {ended && (
            <div className="lp-end">
              <p className="display">Your turn.</p>
              <button type="button" className="btn btn-fill" onClick={onTry}>Throw him yourself</button>
              <button type="button" className="lp-text-btn" onClick={() => { seek(0); play(); }}>Watch again</button>
            </div>
          )}
        </div>
      </div>

      {ready && (
        <div className="lp-controls">
          <button type="button" onClick={() => { if (ended) seek(0); toggle(); }} aria-label={ended ? "Replay" : playing ? "Pause" : "Play"}><Icon d={ended ? REPLAY : playing ? PAUSE : PLAY} /></button>
          <input type="range" min={0} max={DEMO.seconds} step={0.1} value={time} aria-label="Position in the demo" aria-valuetext={`${clock(time)} of ${clock(DEMO.seconds)}, ${DEMO.chapters[chapter].title}`}
            style={{ "--at": `${(time / DEMO.seconds) * 100}%` } as React.CSSProperties} onChange={(e) => seek(Number(e.target.value))} />
          <button type="button" onClick={sound} aria-label={muted ? "Turn sound on" : "Mute"}><Icon d={muted ? MUTED : LOUD} /></button>
          <button type="button" onClick={() => setCaptions(!captions)} aria-pressed={captions} aria-label="Captions" className="lp-cc">CC</button>
        </div>
      )}

      <div className="lp-side">
        <ol className="lp-chapters" aria-label="Chapters">
          {DEMO.chapters.map((c, i) => (
            <li key={c.at}><button type="button" aria-current={i === chapter ? "true" : undefined} onClick={() => { seek(c.at); play(); }}>
              <span className="j-num">{clock(c.at)}</span><span><b>{c.title}</b><small>{c.note}</small></span>
            </button></li>
          ))}
        </ol>
        <p className="lp-foot">A screen recording of the launcher. <a className="j-link" href={DEMO.short} target="_blank" rel="noopener noreferrer" data-track="outbound_click" data-track-project="ultimate">Watch the full Short on YouTube</a></p>
      </div>
    </div>
  );
}
