"use client";
import dynamic from "next/dynamic";
import { useRef, useState } from "react";
import { track } from "@/lib/analytics";
import type { LauncherApp } from "@/lib/launcher/apps";
import { DemoPlayer } from "./DemoPlayer";

// The sandbox is only downloaded when someone asks to try it.
const loadSandbox = () => import("./Sandbox").then((m) => m.Sandbox);
const Sandbox = dynamic(loadSandbox, { ssr: false, loading: () => <div className="lp-body"><div className="lp-phone"><div className="lp-screen" aria-busy="true" /></div></div> });

/**
 * One phone, two modes: watch the 32-second recording of the Ultimate launcher, then try the same ideas by hand on a
 * small launcher whose apps are this site's own projects. The recording ends by offering the switch; nothing loops.
 */
export function LauncherStage({ apps, stats }: { apps: LauncherApp[]; stats: { projects: number; demos: number } }) {
  const [mode, setMode] = useState<"watch" | "try">("watch");
  const [torch, setTorch] = useState(false);
  const tryBtn = useRef<HTMLButtonElement>(null);
  const go = (next: "watch" | "try") => {
    if (next === mode) return;
    if (next === "try") track("demo_visit", { project: "ultimate", kind: "launcher_sandbox" });
    setTorch(false); setMode(next);
  };
  return (
    <div className="lp" role="group" aria-label="Ultimate launcher: watch it or try it" data-float-clear data-torch={torch ? "" : undefined}>
      <div className="lp-modes" role="group" aria-label="Choose a mode">
        <button type="button" aria-pressed={mode === "watch"} onClick={() => go("watch")}>Watch it <span className="lp-dim">0:32</span></button>
        <button ref={tryBtn} type="button" aria-pressed={mode === "try"} onClick={() => go("try")} onPointerEnter={() => void loadSandbox()} onFocus={() => void loadSandbox()}>Try it yourself</button>
      </div>
      {mode === "watch"
        ? <DemoPlayer onTry={() => { go("try"); tryBtn.current?.focus({ preventScroll: true }); }} />
        : <Sandbox apps={apps} stats={stats} torch={torch} onTorch={setTorch} />}
    </div>
  );
}
