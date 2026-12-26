"use client";
import { ALFIE_OPEN_EVENT, type AlfieOpenDetail } from "@/lib/alfie/types";
import { AlfieAvatar } from "./AlfieAvatar";

/** Opens Alfie from anywhere on the page. `ask` sends a first question; `lead` goes straight to the note form. */
export function AlfieTrigger({ place, ask, lead, children = "Ask Alfie", className = "alfie-trigger" }: AlfieOpenDetail & { place: string; children?: React.ReactNode; className?: string }) {
  return (
    <button type="button" className={className} aria-haspopup="dialog" onClick={() => window.dispatchEvent(new CustomEvent<AlfieOpenDetail>(ALFIE_OPEN_EVENT, { detail: { place, ask, lead } }))}>
      <AlfieAvatar /><span>{children}</span>
    </button>
  );
}
