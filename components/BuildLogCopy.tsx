"use client";
import { useEffect, useState } from "react";

/** Copies the permanent link to one entry. Rendered only once JavaScript is running; the "#" permalink beside it works without. */
export function BuildLogCopy({ id, title }: { id: string; title: string }) {
  const [ready, setReady] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => setReady(true), []);
  useEffect(() => { if (!copied) return; const t = setTimeout(() => setCopied(false), 2200); return () => clearTimeout(t); }, [copied]);
  if (!ready) return null;
  const copy = async () => {
    const url = `${location.origin}/build-log#${id}`;
    try { await navigator.clipboard.writeText(url); setCopied(true); }
    catch { location.hash = id; }
  };
  return (
    <button type="button" className="bl-copy" onClick={copy} aria-label={`Copy link to “${title}”`}>
      <span aria-live="polite">{copied ? "Link copied" : "Copy link"}</span>
    </button>
  );
}
