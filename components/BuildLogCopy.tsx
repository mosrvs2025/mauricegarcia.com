"use client";
import { useEffect, useState } from "react";
import { copyText } from "@/lib/copy-text";

/**
 * Copies the permanent link to one entry. The button always takes its space, so nothing shifts when the page hydrates, but it
 * stays out of sight and out of the tab order until JavaScript is running (the "#" permalink beside it works without).
 * The outcome is announced from a separate live region, not from inside the button, and a failed copy says so.
 */
export function BuildLogCopy({ id, title }: { id: string; title: string }) {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => setReady(true), []);
  useEffect(() => { if (state === "idle") return; const t = setTimeout(() => setState("idle"), state === "copied" ? 2200 : 6000); return () => clearTimeout(t); }, [state]);
  const copy = async () => setState((await copyText(`${location.origin}/build-log#${id}`)) ? "copied" : "failed");
  return (
    <>
      <button type="button" className="bl-copy" onClick={copy} data-ready={ready} data-state={state} aria-label={`Copy link to “${title}”`}>
        {state === "copied" ? "Link copied" : state === "failed" ? "Copy failed" : "Copy link"}
      </button>
      <span className="cx-status" role="status" aria-live="polite">{state === "copied" ? "Link copied." : state === "failed" ? "Couldn't copy the link. Use the # link instead." : ""}</span>
    </>
  );
}
