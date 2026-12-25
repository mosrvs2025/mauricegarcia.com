"use client";
import { useRef } from "react";

/**
 * What a project shows when it has no public picture: a dark plate with a light the visitor moves. The words under the
 * light are things the project really handles. Decorative, so it is hidden from assistive tech; the text beside it says the same.
 */
export function DarkPlate({ words }: { words: string[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const move = (e: React.PointerEvent) => {
    const el = ref.current; if (!el) return;
    const b = el.getBoundingClientRect();
    el.style.setProperty("--lx", `${e.clientX - b.left}px`);
    el.style.setProperty("--ly", `${e.clientY - b.top}px`);
  };
  const rows = Array.from({ length: 7 }, (_, r) => Array.from({ length: 8 }, (_, c) => words[(r * 3 + c) % words.length]));
  const sheet = (kind: "dark" | "lit") => (
    <div className={`dp-sheet dp-${kind}`}>{rows.map((row, r) => <p key={r}>{row.map((w, c) => <span key={c}>{w}</span>)}</p>)}</div>
  );
  return <div ref={ref} className="dp" aria-hidden="true" onPointerMove={move} onPointerDown={move}>{sheet("dark")}{sheet("lit")}</div>;
}
