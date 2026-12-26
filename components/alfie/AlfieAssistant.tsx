"use client";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ALFIE_OPEN_EVENT, type AlfieOpenDetail } from "@/lib/alfie/types";
import { trackBoth } from "@/lib/analytics";
import { AlfieAvatar } from "./AlfieAvatar";
import { logAlfie } from "./client";

const loadPanel = () => import("./AlfiePanel").then((m) => m.AlfiePanel);
// The conversation is only downloaded when someone reaches for it.
const AlfiePanel = dynamic(loadPanel, { ssr: false });

/** The owner's studio, the game version and the full-page style demos keep the whole screen to themselves. */
const QUIET = /^\/(studio|v|lab\/[^/]+)(\/|$)/;

export type AlfieRequest = AlfieOpenDetail & { n: number };

/**
 * Alfie, docked. On desktop a pill in the bottom-right corner; on phones just his face, sitting inside the contact rail
 * so he never covers the page (app/alfie.css). He opens into a panel (desktop) or a bottom sheet (phones).
 */
export function AlfieAssistant() {
  const path = usePathname() || "/";
  const quiet = QUIET.test(path);
  const [open, setOpen] = useState(false);
  const [request, setRequest] = useState<AlfieRequest | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const isOpen = useRef(false);

  const show = useCallback((detail: AlfieOpenDetail) => {
    if (!isOpen.current) {
      opener.current = document.activeElement as HTMLElement | null;
      trackBoth("alfie_open", { place: detail.place ?? "dock" });
      logAlfie("open", detail.place ?? "dock");
    }
    isOpen.current = true;
    setRequest((r) => ({ ...detail, n: (r?.n ?? 0) + 1 }));
    setOpen(true);
  }, []);
  const hide = useCallback(() => {
    isOpen.current = false; setOpen(false);
    const back = opener.current?.isConnected ? opener.current : document.querySelector<HTMLElement>(".alfie-pill");
    requestAnimationFrame(() => back?.focus({ preventScroll: true }));
  }, []);

  useEffect(() => {
    const onOpen = (e: Event) => show((e as CustomEvent<AlfieOpenDetail>).detail ?? {});
    window.addEventListener(ALFIE_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(ALFIE_OPEN_EVENT, onOpen);
  }, [show]);
  useEffect(() => { if (quiet) { isOpen.current = false; setOpen(false); } }, [quiet]);

  if (quiet) return null;
  return (
    <>
      <div className="alfie-dock" data-open={open || undefined}>
        <button type="button" className="alfie-pill" aria-haspopup="dialog" aria-expanded={open} aria-label="Ask Alfie, the site assistant" onPointerEnter={() => void loadPanel()} onClick={() => (open ? hide() : show({ place: "dock" }))}>
          <AlfieAvatar /><span className="alfie-pill-text">Ask Alfie</span>
        </button>
      </div>
      {request && <AlfiePanel open={open} request={request} onClose={hide} />}
    </>
  );
}
