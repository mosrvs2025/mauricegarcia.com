import { GAS, SKY, VERTEX } from "./shaders";
import { MAX_RINGS, Pond, Rings, renderScale } from "./water";

export type Galaxy = {
  start(): void; stop(): void; destroy(): void;
  /** A tap or a drag made by code (the showcase demos itself). Pointer input is already heard on window. */
  tap(x: number, y: number): void;
  stroke(x0: number, y0: number, x1: number, y1: number): void;
};

type Gl = WebGLRenderingContext | WebGL2RenderingContext;
type Program = { id: WebGLProgram; u: (name: string) => WebGLUniformLocation | null };
type Scene = { gas: Program; sky: Program; gasTex: WebGLTexture; gasFbo: WebGLFramebuffer; pondTex: WebGLTexture };

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Reads a #rrggbb design token as linear-looking 0..1 parts, so the sky always wears the skin's own colours. */
function token(name: string, fallback: string): [number, number, number] {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const n = parseInt((/^#[0-9a-f]{6}$/i.test(v) ? v : fallback).slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/**
 * Draws the living sky into a canvas inside host. It only ever listens (passively, on window), so nothing on the page
 * loses a tap or a scroll to it. onLive(true) fires after the first good frame and onLive(false) whenever there is no
 * picture to show, so the painted sky underneath can take over. Returns null where WebGL can't be used.
 */
export function createGalaxy(host: HTMLElement, onLive: (live: boolean) => void): Galaxy | null {
  const canvas = document.createElement("canvas");
  const opts: WebGLContextAttributes = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" };
  const gl = (canvas.getContext("webgl2", opts) ?? canvas.getContext("webgl", opts)) as Gl | null;
  if (!gl || !gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT)?.precision) return null;
  host.appendChild(canvas);

  const rings = new Rings();
  const packed = new Float32Array(MAX_RINGS * 4);
  let pond = Pond.covering(1, 1);
  let scene: Scene | null = null;
  let building: ReturnType<typeof compile> | null = null;
  let wanted = false, broken = false, live = false, dirty = true;
  let raf = 0, last = 0, drawn = 0, time = 40, frame = 0, owed = 0, touchedAt = -10;
  let width = 0, height = 0, scale = 1, gasW = 1, gasH = 1;
  let quality = 1, slowSum = 0, slowCount = 0;
  const lean = { x: 0, y: 0, tx: 0, ty: 0 };
  const light = { x: 0, y: 0, on: 0, target: 0 };

  function setLive(v: boolean) { if (live !== v) { live = v; onLive(v); } }

  /* ---------- Setting up ---------- */
  function compile(gl: Gl) {
    const make = (fragment: string) => {
      const id = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s); gl.deleteShader(s);
      }
      gl.bindAttribLocation(id, 0, "a"); gl.linkProgram(id);
      return id;
    };
    return { ids: [make(GAS), make(SKY)], parallel: gl.getExtension("KHR_parallel_shader_compile") };
  }

  /** True once the shaders are ready. Where the browser compiles in the background, the page never waits for it. */
  function build(gl: Gl): boolean {
    if (scene) return true;
    building ??= compile(gl);
    const { ids, parallel } = building;
    if (parallel && !ids.every((id) => gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR))) return false;
    building = null;
    if (!ids.every((id) => gl.getProgramParameter(id, gl.LINK_STATUS))) {
      if (!gl.isContextLost()) { console.warn("Living Galaxy: shader failed, keeping the painted sky.", ids.map((id) => gl.getProgramInfoLog(id)).join(" ")); broken = true; }
      return false;
    }
    const [gas, sky] = ids.map((id): Program => {
      const seen = new Map<string, WebGLUniformLocation | null>();
      return { id, u: (name) => { if (!seen.has(name)) seen.set(name, gl.getUniformLocation(id, name)); return seen.get(name)!; } };
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const texture = (unit: number) => {
      const t = gl.createTexture()!; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      return t;
    };
    scene = { gas, sky, gasTex: texture(0), pondTex: texture(1), gasFbo: gl.createFramebuffer()! };
    const colours = { uMint: token("--g-mint", "#3ee6c4"), uTeal: token("--g-aurora", "#26b8a0"), uViolet: token("--g-violet", "#8b6bff"), uLilac: token("--g-lilac", "#b9a8ff") };
    for (const p of [gas, sky]) { gl.useProgram(p.id); for (const [k, v] of Object.entries(colours)) gl.uniform3fv(p.u(k), v); }
    gl.uniform1i(sky.u("uGas"), 0); gl.uniform1i(sky.u("uPond"), 1);
    dirty = true;
    return true;
  }

  /** Sizes everything to the host. Runs inside a frame, right before drawing, so a resize never flashes. */
  function fit(gl: Gl, s: Scene) {
    dirty = false;
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== height) { width = w; height = h; pond = Pond.covering(w, h); }
    scale = renderScale(w, h, devicePixelRatio, quality);
    canvas.width = Math.max(1, Math.round(w * scale)); canvas.height = Math.max(1, Math.round(h * scale));
    const g = Math.min(0.55, Math.sqrt(220_000 / (w * h))) * Math.max(quality, 0.78);
    gasW = Math.max(1, Math.round(w * g)); gasH = Math.max(1, Math.round(h * g));
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, s.gasTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gasW, gasH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.gasFbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.gasTex, 0);
    sendPond(gl);
    frame = 0;
  }

  function sendPond(gl: Gl) {
    pond.pack();
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, scene!.pondTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, pond.w, pond.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, pond.texels);
  }

  /* ---------- Every frame ---------- */
  function tick(ms: number) {
    raf = requestAnimationFrame(tick);
    if (!gl || !build(gl)) { if (broken) { stop(); setLive(false); } return; }
    const now = ms / 1000, count = rings.pack(packed, performance.now() / 1000);
    watchSpeed(ms - last); last = ms;
    // Full speed while the water moves, about half when it only drifts: nobody sees the difference and the battery does.
    const busy = count > 0 || !pond.calm || now - touchedAt < 1.5;
    if (ms - drawn < (busy ? 10 : 30)) return;
    const dt = Math.min(0.1, (ms - drawn) / 1000); drawn = ms;
    if (dirty) fit(gl, scene!);
    if (!width) return;
    time += dt;
    const ease = 1 - Math.exp(-dt * 4);
    lean.x += (lean.tx - lean.x) * ease; lean.y += (lean.ty - lean.y) * ease;
    if (now - touchedAt > 0.9) light.target = 0;
    light.on += (light.target - light.on) * (1 - Math.exp(-dt * (light.target ? 12 : 2.6)));
    // A finger resting on the water keeps it lit.
    for (const f of fingers.values()) { pond.drop(f.x, f.y, 26, 0, dt * 0.9); shine(f.x, f.y, 1); }
    const wet = !pond.calm;
    if (wet) {
      owed = Math.min(owed + dt * 60, 6);
      while (owed >= 1) { pond.step(); owed--; }
      sendPond(gl);
    }
    draw(gl, scene!, count, wet);
    setLive(true);
  }

  function draw(gl: Gl, s: Scene, count: number, wet: boolean) {
    // The gas moves so slowly that every other frame is plenty.
    if (frame++ % 2 === 0) {
      gl.useProgram(s.gas.id); gl.bindFramebuffer(gl.FRAMEBUFFER, s.gasFbo); gl.viewport(0, 0, gasW, gasH);
      // Never leave the texture being drawn to bound for reading.
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
      gl.uniform2f(s.gas.u("uSize"), width, height); gl.uniform2f(s.gas.u("uGasSize"), gasW, gasH); gl.uniform1f(s.gas.u("uTime"), time);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindTexture(gl.TEXTURE_2D, s.gasTex);
    }
    const { u, id } = s.sky;
    gl.useProgram(id); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(u("uSize"), width, height); gl.uniform1f(u("uTime"), time);
    gl.uniform2f(u("uGasSize"), gasW, gasH); gl.uniform1f(u("uScale"), scale); gl.uniform1f(u("uHeight"), canvas.height);
    gl.uniform2f(u("uLean"), lean.x, lean.y); gl.uniform3f(u("uLight"), light.x, light.y, light.on);
    gl.uniform4fv(u("uR[0]"), packed); gl.uniform1f(u("uCount"), count);
    gl.uniform1f(u("uWet"), wet ? 1 : 0); gl.uniform2f(u("uPondSize"), pond.w, pond.h); gl.uniform2f(u("uPondSpan"), pond.w * pond.cell, pond.h * pond.cell);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** A device that can't keep up gets fewer pixels, in two steps, rather than a stuttering page. */
  function watchSpeed(ms: number) {
    if (ms <= 0 || ms > 400 || quality <= 0.6) return;
    slowSum += ms;
    if (++slowCount < 50) return;
    if (slowSum / slowCount > 24) { quality = quality > 0.8 ? 0.78 : 0.6; dirty = true; }
    slowSum = 0; slowCount = 0;
  }

  /* ---------- Touch, pointer and tilt ---------- */
  const fingers = new Map<number, { x: number; y: number }>();
  let mouse: { x: number; y: number } | null = null;
  let rest: { x: number; y: number } | null = null;

  function shine(x: number, y: number, strength: number) {
    touchedAt = performance.now() / 1000;
    // A light that is off starts where the finger is; one that is on glides there.
    const k = light.on < 0.05 ? 1 : 0.5;
    light.x += (x - light.x) * k; light.y += (y - light.y) * k; light.target = strength;
  }
  function glide(from: { x: number; y: number }, x: number, y: number, pressed: boolean) {
    const far = Math.hypot(x - from.x, y - from.y);
    if (far < 1) return;
    const speed = clamp(far / 26, 0.25, 1);
    // Pressed: a bright narrow path inside a wide faint one.
    if (pressed) { pond.drag(from.x, from.y, x, y, 26, 0.28 * speed, 0.72); pond.drag(from.x, from.y, x, y, 72, 0, 0.07); }
    else pond.drag(from.x, from.y, x, y, 20, 0.07 * speed, 0.05);
    shine(x, y, pressed ? 1 : 0.55);
  }
  function lookAt(x: number, y: number) { if (!rest && width) { lean.tx = (x / width) * 2 - 1; lean.ty = (y / height) * 2 - 1; } }

  /** Window coordinates to the host's own, which differ when the host is a box inside a scrolling page. */
  const local = (clientX: number, clientY: number) => { const r = host.getBoundingClientRect(); return { x: clientX - r.left, y: clientY - r.top }; };

  const onDown = (e: PointerEvent) => {
    const { x, y } = local(e.clientX, e.clientY);
    rings.add(x, y, performance.now() / 1000);
    pond.drop(x, y, 30, 0.5, 0.3);
    shine(x, y, 1); lookAt(x, y);
    if (e.pointerType === "mouse") mouse = { x, y };
  };
  // Touch pointers are cancelled as soon as the page scrolls, so fingers are followed by touchmove and all else by pointermove.
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === "touch" || fingers.size) return;
    const at = local(e.clientX, e.clientY);
    if (mouse) glide(mouse, at.x, at.y, e.buttons > 0);
    mouse = at; lookAt(at.x, at.y);
  };
  const onLeave = () => { mouse = null; };
  const onTouch = (e: TouchEvent) => {
    for (const t of Array.from(e.changedTouches)) {
      const from = fingers.get(t.identifier), at = local(t.clientX, t.clientY);
      if (from && e.type === "touchmove") { glide(from, at.x, at.y, true); lookAt(at.x, at.y); }
      fingers.set(t.identifier, at);
    }
  };
  const onLift = (e: TouchEvent) => { for (const t of Array.from(e.changedTouches)) fingers.delete(t.identifier); };
  // Where the browser gives tilt freely (Android). iOS asks the visitor first, which a backdrop should never do; there the stars follow touch.
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.beta === null || e.gamma === null) return;
    const turn = ((screen.orientation?.angle ?? 0) * Math.PI) / 180, c = Math.cos(turn), s = Math.sin(turn);
    const x = e.gamma * c + e.beta * s, y = e.beta * c - e.gamma * s;
    rest ??= { x, y };
    // However the phone is held becomes level again after a few seconds.
    rest.x += (x - rest.x) * 0.004; rest.y += (y - rest.y) * 0.004;
    lean.tx = clamp((x - rest.x) / 22, -1, 1); lean.ty = clamp((y - rest.y) / 22, -1, 1);
  };

  let ears: AbortController | null = null;
  function listen() {
    ears = new AbortController();
    const o = { passive: true, signal: ears.signal } as const;
    window.addEventListener("pointerdown", onDown, o); window.addEventListener("pointermove", onMove, o);
    document.documentElement.addEventListener("pointerleave", onLeave, o);
    window.addEventListener("touchstart", onTouch, o); window.addEventListener("touchmove", onTouch, o);
    window.addEventListener("touchend", onLift, o); window.addEventListener("touchcancel", onLift, o);
    window.addEventListener("deviceorientation", onTilt, o);
  }

  /* ---------- Life ---------- */
  function start() {
    wanted = true;
    if (raf || broken || gl!.isContextLost()) return;
    dirty = true; slowSum = 0; slowCount = 0;
    last = drawn = performance.now();
    listen();
    raf = requestAnimationFrame(tick);
  }
  function halt() {
    cancelAnimationFrame(raf); raf = 0;
    ears?.abort(); ears = null;
    fingers.clear(); mouse = null; rest = null; light.on = light.target = 0;
    rings.clear(); pond.still();
  }
  function stop() { wanted = false; halt(); }

  const onLost = (e: Event) => { e.preventDefault(); halt(); scene = null; building = null; setLive(false); };
  const onRestored = () => { if (wanted) start(); };
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  const sizes = new ResizeObserver(() => { dirty = true; });
  sizes.observe(host);

  return {
    start, stop,
    tap(x, y) { rings.add(x, y, performance.now() / 1000); pond.drop(x, y, 30, 0.5, 0.3); shine(x, y, 1); },
    stroke(x0, y0, x1, y1) { glide({ x: x0, y: y0 }, x1, y1, true); },
    destroy() {
      stop(); sizes.disconnect(); setLive(false);
      canvas.removeEventListener("webglcontextlost", onLost); canvas.removeEventListener("webglcontextrestored", onRestored);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      canvas.remove();
    },
  };
}
