/**
 * Physics for the throwable helper in the launcher sandbox. Pure and deterministic (no DOM, no clock), so it can be
 * tested: a point mass that is thrown, falls and bounces, wearing a ring of springs that squashes on impact. Thrown
 * hard enough at a wall or the ceiling it splats, drips, slides a little and lets go by itself after a few seconds.
 */
export type Side = "left" | "right" | "top";
export type Mode = "rest" | "held" | "air" | "stuck";
export type World = { w: number; h: number; /** y of the surface he lands on */ floor: number };
export type Drip = { at: number; len: number; max: number; rate: number; width: number };
export type Drop = { x: number; y: number; vy: number; r: number };
export type Bot = {
  x: number; y: number; vx: number; vy: number; r: number;
  mode: Mode; side: Side | null; stuckFor: number;
  /** Radial offset and speed of each point on his outline. */
  ring: number[]; ringV: number[]; ringGoal: number[];
  drips: Drip[]; drops: Drop[];
  trail: { x: number; y: number; life: number }[];
  tilt: number;
};
export type Hit = { kind: "bounce" | "splat"; speed: number };

export const RING = 28;
export const STEP = 1 / 120;
export const GRAVITY = 1500;
export const SPLAT_SPEED = 1150;
export const MAX_SPEED = 3000;
export const STUCK_SECONDS = 4.2;
const TRAIL_SECONDS = 0.34;
const REST_SPEED = 70;

const zeros = () => new Array<number>(RING).fill(0);
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

export function createBot(x: number, y: number, r: number): Bot {
  return { x, y, vx: 0, vy: 0, r, mode: "rest", side: null, stuckFor: 0, ring: zeros(), ringV: zeros(), ringGoal: zeros(), drips: [], drops: [], trail: [], tilt: 0 };
}

/** Caps a throw without changing its direction, so one step can never carry him through a wall. */
export function capSpeed(vx: number, vy: number, max = MAX_SPEED) {
  const s = Math.hypot(vx, vy);
  return s > max ? { vx: (vx / s) * max, vy: (vy / s) * max } : { vx, vy };
}

/** Pointer velocity over the last moment of a drag. A pause before letting go means a drop, not a throw. */
export function flickVelocity(samples: { x: number; y: number; t: number }[], now: number, windowMs = 90) {
  const recent = samples.filter((s) => now - s.t <= windowMs);
  if (recent.length < 2) return { vx: 0, vy: 0 };
  const a = recent[0], b = recent[recent.length - 1];
  const dt = Math.max(b.t - a.t, 8) / 1000;
  return capSpeed((b.x - a.x) / dt, (b.y - a.y) / dt);
}

export function grab(b: Bot) { b.mode = "held"; release(b); }
export function throwBot(b: Bot, vx: number, vy: number) { release(b); Object.assign(b, capSpeed(vx, vy)); b.mode = "air"; }

/** Lets go of whatever he is stuck to. */
function release(b: Bot) { b.side = null; b.stuckFor = 0; b.ringGoal = zeros(); b.drips = []; }

export function unstick(b: Bot) {
  const side = b.side;
  release(b); b.mode = "air";
  b.vx = side === "left" ? 150 : side === "right" ? -150 : 0;
  b.vy = 0;
}

/** Squash: the outline dents where it hit (direction nx, ny points into the surface) and bulges sideways. */
function dent(b: Bot, nx: number, ny: number, speed: number) {
  const push = Math.min(speed, 1600) * 0.34;
  for (let i = 0; i < RING; i++) {
    const a = (i / RING) * Math.PI * 2;
    const into = Math.cos(a) * nx + Math.sin(a) * ny;
    b.ringV[i] += push * (0.55 * (1 - into * into) - Math.max(0, into) ** 2);
  }
}

export function stick(b: Bot, side: Side) {
  const nx = side === "left" ? -1 : side === "right" ? 1 : 0, ny = side === "top" ? -1 : 0;
  dent(b, nx, ny, 1600);
  b.mode = "stuck"; b.side = side; b.stuckFor = 0; b.vx = 0; b.vy = 0;
  // An uneven puddle, spread along the surface. The unevenness comes from where he landed, so no two look the same.
  const seed = b.x * 0.13 + b.y * 0.37;
  b.ringGoal = b.ring.map((_, i) => {
    const a = (i / RING) * Math.PI * 2;
    const into = Math.cos(a) * nx + Math.sin(a) * ny, along = 1 - into * into;
    const lumps = Math.sin(i * 2.3 + seed) * 0.16 + Math.sin(i * 4.1 + seed * 2) * 0.1;
    return b.r * (along * 0.95 - 0.12 + lumps);
  });
  b.drips = [-0.75, -0.2, 0.35, 0.85].map((at, i) => {
    const n = Math.abs(Math.sin(seed + i * 1.7));
    return { at, len: 0, max: b.r * (0.7 + n * 1.3), rate: 10 + n * 20, width: b.r * (0.11 + n * 0.08) };
  });
}

function stepRing(b: Bot, dt: number) {
  const limit = b.r * (b.mode === "stuck" ? 1.3 : 0.5);
  const prev = b.ring.slice();
  for (let i = 0; i < RING; i++) {
    const next = (prev[(i + 1) % RING] + prev[(i + RING - 1) % RING]) / 2;
    b.ringV[i] += (-420 * (prev[i] - b.ringGoal[i]) + 900 * (b.mode === "stuck" ? 0 : next - prev[i]) - 15 * b.ringV[i]) * dt;
    b.ring[i] = clamp(prev[i] + b.ringV[i] * dt, -limit * 0.8, limit);
  }
}

/** Advances one fixed step. `hand` is where a held bot is being pulled to. */
export function step(b: Bot, world: World, dt: number, hand: { x: number; y: number } | null, onHit?: (h: Hit) => void) {
  if (b.mode === "held" && hand) {
    // Critically damped: he has weight and trails the finger, but never overshoots it.
    const k = 900, c = 60;
    b.vx += (k * (hand.x - b.x) - c * b.vx) * dt; b.vy += (k * (hand.y - b.y) - c * b.vy) * dt;
    b.x = clamp(b.x + b.vx * dt, b.r, world.w - b.r); b.y = clamp(b.y + b.vy * dt, b.r, world.h - b.r);
  } else if (b.mode === "air") {
    b.vy += GRAVITY * dt;
    const drag = Math.exp(-0.25 * dt); b.vx *= drag; b.vy *= drag;
    b.x += b.vx * dt; b.y += b.vy * dt;
    const wall = (side: Side, speed: number, nx: number, ny: number) => {
      if (speed > SPLAT_SPEED) { onHit?.({ kind: "splat", speed }); stick(b, side); return; }
      if (speed > 90) { onHit?.({ kind: "bounce", speed }); dent(b, nx, ny, speed); }
      if (nx) b.vx = -b.vx * 0.74; else b.vy = -b.vy * 0.74;
    };
    if (b.x < b.r) { b.x = b.r; wall("left", -b.vx, -1, 0); }
    else if (b.x > world.w - b.r) { b.x = world.w - b.r; wall("right", b.vx, 1, 0); }
    if (b.side === null && b.y < b.r) { b.y = b.r; if (b.vy < 0) wall("top", -b.vy, 0, -1); }
    if (b.side === null && b.y > world.floor - b.r) {
      b.y = world.floor - b.r;
      if (b.vy > REST_SPEED) { onHit?.({ kind: "bounce", speed: b.vy }); dent(b, 0, 1, b.vy); b.vy *= -0.66; }
      else { b.vy = 0; b.vx *= Math.exp(-5 * dt); if (Math.abs(b.vx) < 6) { b.vx = 0; b.mode = "rest"; } }
    }
  } else if (b.mode === "stuck") {
    b.stuckFor += dt;
    // Side walls: he slides, slowly. He never slides into the dock.
    if (b.side !== "top") b.y = Math.min(b.y + 9 * dt, world.floor - b.r);
    for (const d of b.drips) {
      d.len += d.rate * dt;
      if (d.len > d.max) {
        const p = dripRoot(b, d, world);
        b.drops.push({ x: p.x, y: p.y + d.len, vy: 30, r: d.width * 1.15 });
        d.len = d.max * 0.25;
      }
    }
    if (b.stuckFor > STUCK_SECONDS) unstick(b);
  }

  for (const d of b.drops) { d.vy += GRAVITY * 0.7 * dt; d.y += d.vy * dt; }
  if (b.drops.length) b.drops = b.drops.filter((d) => d.y < world.floor);

  const speed = Math.hypot(b.vx, b.vy);
  for (const p of b.trail) p.life -= dt / TRAIL_SECONDS;
  if (b.trail.length) b.trail = b.trail.filter((p) => p.life > 0);
  if ((b.mode === "air" || b.mode === "held") && speed > 320) b.trail.push({ x: b.x, y: b.y, life: 1 });

  b.tilt += (clamp(b.vx * 0.00035, -0.45, 0.45) - b.tilt) * Math.min(1, 10 * dt);
  stepRing(b, dt);
}

/** Where on the splat a drip hangs from. */
export function dripRoot(b: Bot, d: Drip, world: World) {
  if (b.side !== "top") { // along the lower lip of the puddle: lowest at the wall, rising to where his face is
    const out = (d.at + 1) / 2, inset = b.r * (0.12 + out * 0.95);
    return { x: b.side === "left" ? inset : world.w - inset, y: b.y + b.r * (1.45 - out * out) };
  }
  return { x: b.x + d.at * b.r * 1.4, y: b.r * 0.6 };
}

/** True when nothing is left to animate, so the drawing loop can stop until the next touch. */
export function isStill(b: Bot) {
  return b.mode === "rest" && !b.trail.length && !b.drops.length && Math.abs(b.tilt) < 0.005
    && b.ring.every((o, i) => Math.abs(o) < 0.12 && Math.abs(b.ringV[i]) < 2);
}
