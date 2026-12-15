"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

/** How much height above the bottom edge (or above the mobile contact rail) the Playground pill occupies, plus margin. */
const BAND = 88;
/** The footer is left out on purpose: it fills the bottom of every page at the end of a scroll (and of short pages
 * from the start), so including it would hide the Playground there for good. Its padding already clears the pill. */
const CLEAR_SELECTOR = "[data-float-clear], .j-actions, .actions";

/**
 * Lets the floating controls step aside instead of covering content. Anything matching CLEAR_SELECTOR (marked
 * `data-float-clear`, or primary action button rows) sets `data-float-clear` on <html> while any
 * part of it is in the bottom band where the Playground floats; CSS then fades the floating controls out (see
 * "Floating controls" in journal.css). On phones with the sticky Email/Copy rail, the band lifts by the rail's height
 * to match where the pill actually rides (re-measured on resize and on a skin switch, which can show or hide the
 * rail). Controls that have focus, or are in use, stay put.
 */
export function FloatGuard() {
  const path = usePathname();
  useEffect(() => {
    const root = document.documentElement;
    const marked = Array.from(document.querySelectorAll(CLEAR_SELECTOR));
    if (!marked.length || !("IntersectionObserver" in window)) return;
    const hits = new Set<Element>();
    let io: IntersectionObserver | null = null;
    const build = () => {
      io?.disconnect(); hits.clear(); root.removeAttribute("data-float-clear");
      const rail = document.querySelector<HTMLElement>(".cx-rail");
      const railH = rail && getComputedStyle(rail).display !== "none" ? Math.ceil(rail.getBoundingClientRect().height) : 0;
      const band = BAND + railH;
      io = new IntersectionObserver((entries) => {
        for (const e of entries) { if (e.isIntersecting) hits.add(e.target); else hits.delete(e.target); }
        if (hits.size) root.setAttribute("data-float-clear", ""); else root.removeAttribute("data-float-clear");
      }, { rootMargin: `-${Math.max(0, window.innerHeight - band)}px 0px 0px 0px` });
      marked.forEach((el) => io?.observe(el));
    };
    build();
    window.addEventListener("resize", build);
    const skinWatch = new MutationObserver(build);
    skinWatch.observe(root, { attributes: true, attributeFilter: ["data-skin"] });
    return () => { window.removeEventListener("resize", build); skinWatch.disconnect(); io?.disconnect(); root.removeAttribute("data-float-clear"); };
  }, [path]);
  return null;
}
