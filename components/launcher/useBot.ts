"use client";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { drawBot, readPaint, type Paint } from "@/lib/launcher/draw";
import { STEP, SPLAT_SPEED, capSpeed, createBot, flickVelocity, grab, isStill, stick, step, throwBot, unstick, type Bot, type Hit, type Side, type World } from "@/lib/launcher/physics";

type Bump = { el: HTMLElement; x: number; y: number; w: number; h: number; ox: number; oy: number; r: number; vx: number; vy: number; vr: number; inside: boolean };
export type BotEvent = Hit | { kind: "catch" } | { kind: "off" };
const R = 25;

/**
 * Runs the throwable helper on one canvas over the phone screen. A real <button> rides on top of him for pointer,
 * touch and keyboard. Anything in the screen marked data-bump gets knocked as he passes and springs back.
 * The frame loop stops when he is at rest, off screen, or the tab is hidden.
 */
export function useBot({ screen, canvas, handle, floor, onEvent }: {
  screen: RefObject<HTMLDivElement | null>; canvas: RefObject<HTMLCanvasElement | null>; handle: RefObject<HTMLButtonElement | null>; floor: RefObject<HTMLElement | null>;
  onEvent: (e: BotEvent) => void;
}) {
  const event = useRef(onEvent); useEffect(() => { event.current = onEvent; });
  const api = useRef<{ flick: (vx: number, vy: number) => void; poke: () => void } | null>(null);

  useEffect(() => {
    const box = screen.current, cv = canvas.current, btn = handle.current, dock = floor.current;
    const ctx = cv?.getContext("2d");
    if (!box || !cv || !btn || !dock || !ctx) return;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const world: World = { w: 0, h: 0, floor: 0 };
    let bot: Bot | null = null, paint: Paint = readPaint(box);
    let bumps: Bump[] = [], raf = 0, last = 0, acc = 0, shown = true, wasStuck = false, touched = false;
    let hand: { x: number; y: number } | null = null, look: { x: number; y: number } | null = null, lookUntil = 0;

    const size = () => {
      const w = box.clientWidth, h = box.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
      if (!w || !h) return;
      if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
      world.w = w; world.h = h; world.floor = dock.offsetTop;
      if (!bot) { bot = createBot(w * 0.72, still ? world.floor - R : h * 0.3, R); if (!still) throwBot(bot, -160, 0); }
      bot.x = Math.min(Math.max(bot.x, R), w - R); bot.y = Math.min(Math.max(bot.y, R), world.floor - R);
      wake();
    };
    /** Layout reads happen once, as a throw starts, never inside the frame loop. */
    const measure = () => {
      for (const b of bumps) b.el.style.transform = "";
      const o = box.getBoundingClientRect();
      bumps = still ? [] : [...box.querySelectorAll<HTMLElement>("[data-bump]")].map((el) => {
        const r = el.getBoundingClientRect();
        return { el, x: r.left - o.left - box.clientLeft + r.width / 2, y: r.top - o.top - box.clientTop + r.height / 2, w: r.width / 2, h: r.height / 2, ox: 0, oy: 0, r: 0, vx: 0, vy: 0, vr: 0, inside: false };
      });
    };
    const knock = (b: Bot, dt: number) => {
      let busy = false; const sp = Math.hypot(b.vx, b.vy);
      for (const p of bumps) {
        const dx = Math.max(Math.abs(b.x - p.x) - p.w, 0), dy = Math.max(Math.abs(b.y - p.y) - p.h, 0);
        const inside = b.mode !== "stuck" && dx * dx + dy * dy < b.r * b.r * 0.7;
        if (inside && !p.inside && sp > 140) {
          const k = Math.min(sp, 1500) / sp;
          p.vx += b.vx * k * 0.2; p.vy += b.vy * k * 0.2;
          p.vr += Math.max(-140, Math.min(140, ((b.y - p.y) * b.vx - (b.x - p.x) * b.vy) * -0.003));
        }
        p.inside = inside;
        p.vx += (-260 * p.ox - 13 * p.vx) * dt; p.vy += (-260 * p.oy - 13 * p.vy) * dt; p.vr += (-240 * p.r - 11 * p.vr) * dt;
        p.ox += p.vx * dt; p.oy += p.vy * dt; p.r += p.vr * dt;
        if (Math.abs(p.ox) + Math.abs(p.oy) + Math.abs(p.r) > 0.05 || Math.abs(p.vx) + Math.abs(p.vy) + Math.abs(p.vr) > 1) busy = true;
        else { p.ox = p.oy = p.r = p.vx = p.vy = p.vr = 0; }
      }
      return busy;
    };
    const paintFrame = () => {
      if (!bot) return;
      drawBot(ctx, bot, world, paint, look);
      const stuckX = bot.side === "left" ? bot.r * 0.6 : bot.side === "right" ? world.w - bot.r * 0.6 : bot.x;
      btn.style.transform = `translate3d(${stuckX - btn.offsetWidth / 2}px, ${bot.y - btn.offsetHeight / 2}px, 0)`;
      for (const p of bumps) p.el.style.transform = p.ox || p.oy || p.r ? `translate(${p.ox.toFixed(2)}px, ${p.oy.toFixed(2)}px) rotate(${p.r.toFixed(2)}deg)` : "";
    };
    const hit = (h: Hit) => {
      if (!touched) return; // his entrance is not the visitor's score
      if (h.kind === "splat" || h.speed > 380) navigator.vibrate?.(h.kind === "splat" ? [18, 30, 12] : 8);
      event.current(h);
    };
    const frame = (now: number) => {
      raf = 0; if (!bot) return;
      acc += Math.min((now - (last || now)) / 1000, 0.05); last = now;
      let moving = false;
      while (acc >= STEP) { step(bot, world, STEP, hand, hit); moving = knock(bot, STEP) || moving; acc -= STEP; }
      if (wasStuck && bot.mode !== "stuck") event.current({ kind: "off" });
      wasStuck = bot.mode === "stuck";
      if (look && now > lookUntil) look = null;
      paintFrame();
      if (shown && !document.hidden && (!isStill(bot) || moving || look)) raf = requestAnimationFrame(frame); else last = 0;
    };
    function wake() {
      if (still) { paintFrame(); return; } // reduced motion: he moves only while dragged or nudged, and nothing is animated
      if (!raf && shown && !document.hidden) { last = 0; acc = STEP; raf = requestAnimationFrame(frame); }
    }

    const at = (e: PointerEvent) => { const o = box.getBoundingClientRect(); return { x: e.clientX - o.left - box.clientLeft, y: e.clientY - o.top - box.clientTop }; };
    let samples: { x: number; y: number; t: number }[] = [], from = { x: 0, y: 0 }, travelled = 0, startedStuck = false, pointer = -1;
    const down = (e: PointerEvent) => {
      if (!bot || e.button !== 0 || pointer !== -1) return;
      touched = true; pointer = e.pointerId; btn.setPointerCapture(e.pointerId);
      const p = at(e); from = p; travelled = 0; samples = [{ ...p, t: e.timeStamp }]; startedStuck = bot.mode === "stuck";
      if (bot.mode === "air") event.current({ kind: "catch" });
      measure(); hand = p; look = null; grab(bot); wasStuck = false; btn.dataset.held = ""; wake();
    };
    const move = (e: PointerEvent) => {
      if (!bot || e.pointerId !== pointer) return;
      const p = at(e); travelled = Math.max(travelled, Math.hypot(p.x - from.x, p.y - from.y)); hand = p; samples.push({ ...p, t: e.timeStamp }); if (samples.length > 24) samples.shift();
      if (still) { bot.x = Math.min(Math.max(p.x, R), world.w - R); bot.y = Math.min(Math.max(p.y, R), world.floor - R); }
      wake();
    };
    const up = (e: PointerEvent) => {
      if (!bot || e.pointerId !== pointer) return;
      pointer = -1; hand = null; delete btn.dataset.held;
      if (still) { bot.mode = "rest"; wake(); return; }
      const v = e.type === "pointercancel" ? { vx: 0, vy: 0 } : flickVelocity(samples, e.timeStamp);
      if (travelled < 6) { if (startedStuck) { throwBot(bot, bot.x < world.w / 2 ? 170 : -170, 0); event.current({ kind: "off" }); } else throwBot(bot, (Math.random() - 0.5) * 300, -520); }
      else throwBot(bot, v.vx, v.vy);
      wake();
    };
    const watch = (e: PointerEvent) => { if (still || pointer !== -1 || e.pointerType !== "mouse" || !bot || bot.mode !== "rest") return; look = at(e); lookUntil = performance.now() + 900; wake(); };
    const nudge = (vx: number, vy: number) => {
      if (!bot) return;
      touched = true;
      if (still) { bot.x = Math.min(Math.max(bot.x + Math.sign(vx) * 28, R), world.w - R); bot.y = Math.min(Math.max(bot.y + Math.sign(vy) * 28, R), world.floor - R); wake(); return; }
      measure(); const v = capSpeed(vx, vy);
      // A hard keyboard throw always reaches the wall it was aimed at, even from the far side of the screen.
      const side: Side | null = Math.abs(vx) > SPLAT_SPEED * 1.3 && Math.abs(bot.x - (vx < 0 ? 0 : world.w)) < R * 1.5 ? (vx < 0 ? "left" : "right") : null;
      if (side) { stick(bot, side); hit({ kind: "splat", speed: Math.abs(vx) }); } else throwBot(bot, v.vx, v.vy);
      wake();
    };
    api.current = { flick: nudge, poke: () => { if (!bot) return; if (bot.mode === "stuck") { unstick(bot); wake(); } else nudge((Math.random() - 0.5) * 500, -620); } };

    size();
    const ro = new ResizeObserver(size); ro.observe(box); ro.observe(dock);
    const io = new IntersectionObserver(([e]) => { shown = e.isIntersecting; if (shown) wake(); }); io.observe(box);
    const vis = () => { if (!document.hidden) wake(); };
    const skin = () => { paint = readPaint(box); wake(); };
    btn.addEventListener("pointerdown", down); btn.addEventListener("pointermove", move); btn.addEventListener("pointerup", up); btn.addEventListener("pointercancel", up);
    box.addEventListener("pointermove", watch); document.addEventListener("visibilitychange", vis); window.addEventListener("mg-skin", skin);
    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); api.current = null;
      btn.removeEventListener("pointerdown", down); btn.removeEventListener("pointermove", move); btn.removeEventListener("pointerup", up); btn.removeEventListener("pointercancel", up);
      box.removeEventListener("pointermove", watch); document.removeEventListener("visibilitychange", vis); window.removeEventListener("mg-skin", skin);
    };
  }, [screen, canvas, handle, floor]);

  return {
    flick: useCallback((vx: number, vy: number) => api.current?.flick(vx, vy), []),
    poke: useCallback(() => api.current?.poke(), []),
  };
}
