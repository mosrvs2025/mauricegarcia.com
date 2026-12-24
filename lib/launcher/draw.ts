import { RING, dripRoot, type Bot, type World } from "./physics";

/** Device colours, read from the --lp-* tokens in app/tokens.css. */
export type Paint = { gooA: string; gooB: string; band: string; face: string; eye: string };

export function readPaint(el: Element): Paint {
  const cs = getComputedStyle(el); const v = (n: string) => cs.getPropertyValue(n).trim();
  return { gooA: v("--lp-goo-a"), gooB: v("--lp-goo-b"), band: v("--lp-band"), face: v("--lp-face"), eye: v("--lp-eye") };
}

/** A closed, smooth curve through the points of his outline. */
function outline(ctx: CanvasRenderingContext2D, pts: { x: number; y: number }[]) {
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  const start = mid(pts[pts.length - 1], pts[0]);
  ctx.beginPath(); ctx.moveTo(start.x, start.y);
  pts.forEach((p, i) => { const m = mid(p, pts[(i + 1) % pts.length]); ctx.quadraticCurveTo(p.x, p.y, m.x, m.y); });
  ctx.closePath();
}

function drawTrail(ctx: CanvasRenderingContext2D, b: Bot, c: Paint) {
  const t = b.trail; if (t.length < 4) return;
  const goo = ctx.createLinearGradient(t[0].x, t[0].y, b.x, b.y);
  goo.addColorStop(0, c.gooB); goo.addColorStop(1, c.gooA);
  for (const [width, alpha] of [[0.95, 0.42], [0.55, 0.5]] as const) {
    const left: [number, number][] = [], right: [number, number][] = [];
    for (let i = 0; i < t.length; i++) {
      const a = t[Math.max(0, i - 2)], z = t[Math.min(t.length - 1, i + 2)];
      const len = Math.hypot(z.x - a.x, z.y - a.y) || 1;
      const nx = -(z.y - a.y) / len, ny = (z.x - a.x) / len, w = b.r * width * Math.max(0, t[i].life) ** 0.8 * ((i + 1) / t.length) ** 0.55;
      left.push([t[i].x + nx * w, t[i].y + ny * w]); right.unshift([t[i].x - nx * w, t[i].y - ny * w]);
    }
    ctx.beginPath(); [...left, ...right].forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
    ctx.globalAlpha = alpha; ctx.fillStyle = goo; ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFace(ctx: CanvasRenderingContext2D, b: Bot, c: Paint, look: { x: number; y: number } | null, blink: boolean) {
  const r = b.r; ctx.strokeStyle = c.eye; ctx.fillStyle = c.eye; ctx.lineWidth = r * 0.11; ctx.lineCap = "round";
  if (b.mode === "stuck") { // knocked silly
    for (const s of [-1, 1]) {
      const x = s * r * 0.34, d = r * 0.17;
      ctx.beginPath(); ctx.moveTo(x - d, -d); ctx.lineTo(x + d, d); ctx.moveTo(x + d, -d); ctx.lineTo(x - d, d); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-r * 0.14, r * 0.42); ctx.quadraticCurveTo(0, r * 0.3, r * 0.14, r * 0.42); ctx.stroke();
    return;
  }
  if (b.mode === "rest" && !look) { // content
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * r * 0.36, r * 0.02, r * 0.17, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, r * 0.2, r * 0.13, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
    return;
  }
  const sp = Math.hypot(b.vx, b.vy); // looks where he is going, or at the pointer
  const dx = look ? look.x - b.x : b.vx, dy = look ? look.y - b.y : b.vy, d = Math.hypot(dx, dy) || 1;
  const reach = look || sp > 60 ? r * 0.16 : 0;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(s * r * 0.32 + (dx / d) * reach, (dy / d) * reach, r * 0.15, blink ? r * 0.03 : r * 0.2, 0, 0, Math.PI * 2); ctx.fill();
  }
}

export function drawBot(ctx: CanvasRenderingContext2D, b: Bot, world: World, c: Paint, look: { x: number; y: number } | null, blink = false) {
  ctx.clearRect(0, 0, world.w, world.h);
  drawTrail(ctx, b, c);
  const stuck = b.mode === "stuck";
  // Half of a splat is off the edge of the screen, like something that hit the glass from inside.
  const cx = !stuck ? b.x : b.side === "left" ? b.r * 0.25 : b.side === "right" ? world.w - b.r * 0.25 : b.x;
  const cy = stuck && b.side === "top" ? b.r * 0.25 : b.y;
  const goo = ctx.createLinearGradient(cx, cy - b.r * 1.6, cx, cy + b.r * 1.9);
  goo.addColorStop(0, c.gooA); goo.addColorStop(1, c.gooB);

  ctx.fillStyle = goo; ctx.strokeStyle = goo; ctx.lineCap = "round";
  if (stuck) for (const d of b.drips) {
    const p = dripRoot(b, d, world);
    ctx.lineWidth = d.width * 1.5; ctx.beginPath(); ctx.moveTo(p.x, p.y - b.r * 0.3); ctx.lineTo(p.x, p.y + d.len); ctx.stroke();
    ctx.beginPath(); ctx.arc(p.x, p.y + d.len, d.width * 1.2, 0, Math.PI * 2); ctx.fill();
  }
  for (const d of b.drops) { ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r * 0.85, d.r * 1.25, 0, 0, Math.PI * 2); ctx.fill(); }

  const pts = b.ring.map((o, i) => { const a = (i / RING) * Math.PI * 2; return { x: cx + Math.cos(a) * (b.r + o), y: cy + Math.sin(a) * (b.r + o) }; });
  outline(ctx, pts); ctx.fillStyle = c.face; ctx.fill();
  if (stuck) { ctx.globalAlpha = 0.34; ctx.fillStyle = goo; ctx.fill(); ctx.globalAlpha = 1; }
  ctx.strokeStyle = goo; ctx.lineWidth = stuck ? b.r * 0.2 : b.r * 0.11; ctx.stroke();

  ctx.save();
  ctx.translate(stuck && b.side === "left" ? cx + b.r * 0.55 : stuck && b.side === "right" ? cx - b.r * 0.55 : cx, stuck && b.side === "top" ? cy + b.r * 0.35 : cy);
  ctx.rotate(stuck ? 0.12 : b.tilt);
  if (!stuck) { // headphones ride on the outline, so they squash with him
    const side = (i: number) => b.r + b.ring[i];
    ctx.strokeStyle = c.band; ctx.lineWidth = b.r * 0.12;
    ctx.beginPath(); ctx.ellipse(0, 0, (side(0) + side(RING / 2)) / 2, b.r + b.ring[(RING * 3) / 4], 0, Math.PI * 1.08, Math.PI * 1.92); ctx.stroke();
    ctx.fillStyle = c.band;
    for (const [x, w] of [[side(0), 1], [-side(RING / 2), -1]]) { ctx.beginPath(); ctx.roundRect(x - b.r * 0.13 + w * b.r * 0.04, -b.r * 0.26, b.r * 0.26, b.r * 0.52, b.r * 0.12); ctx.fill(); }
  }
  drawFace(ctx, b, c, look, blink);
  ctx.restore();
}
