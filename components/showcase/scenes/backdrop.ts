import type { Galaxy } from "@/lib/galaxy/renderer";
import { picture, rand, TAU, type Frame, type Rect } from "./types";

export const ready = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

/**
 * Where a portrait capture of a game sits. On a phone it fills the screen, with source row `top` (0..1) at the top of the
 * art; on a wide screen it stands full height in the art's column, over a soft copy of itself.
 */
export function place(f: Frame, iw: number, ih: number, top = 0): Rect {
  if (f.W / f.H > 0.8) {
    const h = f.H, w = (h * iw) / ih;
    return { x: Math.min(Math.max(0, f.art.x + (f.art.w - w) / 2), f.W - w), y: 0, w, h };
  }
  const k = Math.max(f.W / iw, f.H / ih), w = iw * k, h = ih * k;
  return { x: (f.W - w) / 2, y: top ? f.art.y - top * h : 0, w, h };
}

/** A blurred, dimmed copy of a picture to fill whatever the picture itself does not. Painted once: scaling up blurs it. */
export function underlay() {
  let small: HTMLCanvasElement | null = null;
  return (g: CanvasRenderingContext2D, img: HTMLImageElement, f: Frame) => {
    g.fillStyle = "#0a1020"; g.fillRect(0, 0, f.W, f.H);
    if (!ready(img)) return;
    if (!small) {
      small = document.createElement("canvas"); small.width = 27; small.height = 48;
      small.getContext("2d")!.drawImage(img, 0, 0, 27, 48);
    }
    g.drawImage(small, 0, 0, f.W, f.H);
    g.fillStyle = "rgba(4,7,18,.5)"; g.fillRect(0, 0, f.W, f.H);
  };
}

/** A billowing cloud lit from the upper right: big masses, then ever smaller puffs crowding their rims. Painted once. */
export function cloudSprite(lit: string, shade: string) {
  const c = document.createElement("canvas"); c.width = 384; c.height = 256;
  const g = c.getContext("2d")!;
  // Each puff: a shadowed ball with its lit face offset toward the light.
  const puff = (x: number, y: number, r: number, a: number) => {
    for (const [dx, dy, size, tone, alpha] of [[0, 0, 1, shade, a], [0.22, -0.28, 0.72, lit, a * 0.85]] as const) {
      const px = x + dx * r, py = y + dy * r, q = g.createRadialGradient(px, py, 0, px, py, r * size);
      q.addColorStop(0, `rgba(${tone},${alpha})`); q.addColorStop(0.55, `rgba(${tone},${alpha * 0.55})`); q.addColorStop(1, `rgba(${tone},0)`);
      g.fillStyle = q; g.beginPath(); g.arc(px, py, r * size, 0, TAU); g.fill();
    }
  };
  const masses = Array.from({ length: 9 }, (_, i) => ({ x: 82 + i * 27 + rand(-12, 12), y: 150 - Math.sin((i / 8) * Math.PI) * rand(28, 66), r: 26 + Math.sin((i / 8) * Math.PI) * rand(16, 30) }));
  for (const m of masses) puff(m.x, m.y, m.r, 0.8);
  for (const m of masses) for (let i = 0; i < 13; i++) { const a = rand(Math.PI * 0.75, Math.PI * 2.25), d = m.r * rand(0.55, 0.9); puff(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d * 0.85, rand(10, 21), 0.45); }
  for (let i = 0; i < 60; i++) puff(rand(85, 300), rand(140, 178), rand(8, 22), 0.3);
  // Softened by a trip through a half-size copy (canvas blur filters are missing on some phones).
  const half = document.createElement("canvas"); half.width = 128; half.height = 86;
  half.getContext("2d")!.drawImage(c, 0, 0, 128, 86);
  g.globalAlpha = 0.65; g.drawImage(half, 0, 0, 384, 256); g.globalAlpha = 1;
  return c;
}

/**
 * The Living Galaxy behind a scene: the site's WebGL water in `host` once it is drawing, and until then (or with reduced
 * motion, or without WebGL) the site's painted nebula with stars. `veil` dims it so the subject stands out.
 */
export function livingSky(host: HTMLElement, reduced: boolean) {
  let sky: Galaxy | null = null, live = false, gone = false;
  const nebula = picture("/skins/galaxy-tall.webp");
  const stars = Array.from({ length: 110 }, () => ({ x: Math.random(), y: Math.random(), r: rand(0.4, 1.5), p: rand(0, TAU) }));
  if (!reduced) {
    import("@/lib/galaxy/renderer").then(({ createGalaxy }) => {
      if (gone) return;
      sky = createGalaxy(host, (v) => { live = v; });
      sky?.start();
    }).catch(() => { /* the painted sky stays */ });
  }
  return {
    get galaxy() { return sky; },
    draw(g: CanvasRenderingContext2D, f: Frame, t: number, veil = 0) {
      const { W, H } = f;
      if (!live) {
        g.fillStyle = "#090b1a"; g.fillRect(0, 0, W, H);
        if (ready(nebula)) {
          const k = Math.max(W / nebula.naturalWidth, H / nebula.naturalHeight) * (1.08 + 0.05 * Math.sin(t * 0.09));
          g.drawImage(nebula, (W - nebula.naturalWidth * k) / 2, (H - nebula.naturalHeight * k) / 2, nebula.naturalWidth * k, nebula.naturalHeight * k);
        }
        for (const s of stars) { g.fillStyle = `rgba(225,235,255,${0.45 + 0.4 * Math.sin(t * 1.3 + s.p)})`; g.beginPath(); g.arc(s.x * W, s.y * H, s.r, 0, TAU); g.fill(); }
      }
      if (veil) { g.fillStyle = `rgba(6,8,20,${veil})`; g.fillRect(0, 0, W, H); }
    },
    dispose() { gone = true; sky?.destroy(); sky = null; },
  };
}
