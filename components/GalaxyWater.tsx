"use client";
import { useEffect, useRef } from "react";
import type { Galaxy } from "@/lib/galaxy/renderer";

/**
 * Brings the Living Galaxy's sky to life: decides when the WebGL water may run, and nothing else. It runs only while this
 * skin is showing, the tab is visible and the visitor has not asked for reduced motion or forced colours. In every other
 * case, and wherever WebGL fails, the painted sky in GalaxyBackdrop stays. The renderer is a separate chunk that other
 * skins and reduced-motion visitors never download.
 */
export function GalaxyWater() {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = host.current, sky = el?.parentElement;
    if (!el || !sky) return;
    const root = document.documentElement;
    const blocked = [matchMedia("(prefers-reduced-motion: reduce)"), matchMedia("(forced-colors: active)")];
    let galaxy: Galaxy | null = null, asked = false, gone = false;
    // data-immersive: a full-screen page (the showcase) covers this sky, so it must not spend the battery.
    const showing = () => root.getAttribute("data-skin") === "living-galaxy" && !root.hasAttribute("data-immersive") && !blocked.some((m) => m.matches);
    const onLive = (live: boolean) => { sky.toggleAttribute("data-live", live); };

    const update = () => {
      if (gone) return;
      if (!showing()) { galaxy?.destroy(); galaxy = null; asked = false; return; }
      if (document.hidden) { galaxy?.stop(); return; }
      if (galaxy) { galaxy.start(); return; }
      if (asked) return;
      asked = true;
      import("@/lib/galaxy/renderer").then(({ createGalaxy }) => {
        if (gone || galaxy || !showing()) { asked = galaxy !== null; return; }
        galaxy = createGalaxy(el, onLive);
        if (galaxy) update();
      }).catch(() => { /* offline or blocked: the painted sky stays */ });
    };

    const skin = new MutationObserver(update);
    skin.observe(root, { attributes: true, attributeFilter: ["data-skin", "data-immersive"] });
    document.addEventListener("visibilitychange", update);
    blocked.forEach((m) => m.addEventListener("change", update));
    // After the page has settled, so the sky never competes with the first paint.
    const wait = setTimeout(update, 120);
    return () => {
      gone = true; clearTimeout(wait); skin.disconnect();
      document.removeEventListener("visibilitychange", update);
      blocked.forEach((m) => m.removeEventListener("change", update));
      galaxy?.destroy();
    };
  }, []);
  return <div ref={host} className="gx-water" />;
}
