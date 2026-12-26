import { MAX_RINGS } from "./water";

/*
 * Ultimate's GalaxyShader.kt for the web, in two passes. GAS paints the swirling gas, which is soft and expensive, into a
 * small texture. SKY draws the screen: it bends that texture and the stars through the water, then lights the water.
 * GLSL ES 1.00 on purpose: the same source runs on WebGL2 and WebGL1. All positions are CSS pixels, y down.
 */

/** The gas texture reaches past the screen by this much, so bending it never shows an edge. */
const OVER = "1.14";

export const VERTEX = `attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

const COMMON = `
precision highp float;
uniform vec2 uSize; uniform float uTime; uniform vec3 uMint; uniform vec3 uTeal; uniform vec3 uViolet; uniform vec3 uLilac;
const vec3 CYAN = vec3(0.31, 0.76, 0.97);
float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
`;

export const GAS = `${COMMON}
uniform vec2 uGasSize;
float noise(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p) { return noise(p) * 0.53 + noise(p * 2.07 + 3.3) * 0.30 + noise(p * 4.21 + 7.9) * 0.17; }
float ridge(float v, float wide) { float k = clamp(1.0 - abs(v) * wide, 0.0, 1.0); return k * k * k; }
void main() {
  vec2 p = (gl_FragCoord.xy / uGasSize - 0.5) * uSize * ${OVER} + uSize * 0.5;
  vec2 c = (p - uSize * vec2(0.66, 0.30)) / min(uSize.x, uSize.y); float t = uTime * 0.03;
  vec2 e = vec2(c.x * 0.86 + c.y * 0.50, (c.y * 0.86 - c.x * 0.50) * 1.55); float r = length(e);
  float turn = 2.6 * exp(-r * 1.5) + 0.9 * log(r + 0.12) + t; float cs = cos(turn); float sn = sin(turn);
  vec2 n = vec2(e.x * cs - e.y * sn, e.x * sn + e.y * cs) * 2.1;
  // Folding the gas through itself is what makes it pour like liquid instead of drifting like smoke.
  vec2 bend = vec2(fbm(n + vec2(t * 1.7, 3.1)), fbm(n + vec2(5.2, -t * 1.4))) - 0.5;
  float a = fbm(n * 1.25 + bend * 2.9 + vec2(0.0, t * 2.2)); float b = fbm(n * 1.6 - bend * 2.5 + vec2(9.7, 1.3 - t * 1.8));
  float arm = 0.5 + 0.5 * cos(2.0 * atan(n.y, n.x + 0.0001) + bend.x * 3.0);
  arm = mix(1.0, arm, smoothstep(0.05, 0.5, r)) * (0.22 + 0.78 * exp(-r * r * 0.42));
  float gas = smoothstep(0.30, 0.86, a); float gas2 = smoothstep(0.32, 0.88, b);
  float dust = smoothstep(0.50, 0.80, fbm(n * 2.3 + bend * 3.4 + 21.0)) * (0.35 + 0.65 * arm);
  vec3 tintA = mix(uTeal, uMint, 0.55); vec3 A = tintA * tintA; vec3 B = uViolet * uViolet;
  vec3 col = vec3(0.008, 0.011, 0.026) + B * 0.045 * b + A * 0.022 * a;
  col += (A * gas * 0.72 + B * gas2 * 0.84 + CYAN * uLilac * gas * gas2 * 0.50) * (0.10 + 0.95 * arm) * (1.0 - 0.80 * dust);
  // Caustics: thin bright folds where the two fluids level out, coloured like light through a film of oil.
  vec3 film = mix(tintA, mix(CYAN, uViolet, smoothstep(0.42, 0.66, b)), smoothstep(0.36, 0.56, b));
  col += film * (ridge(a - 0.56, 9.0) * 0.52 + ridge(a - 0.45, 15.0) * 0.34 + ridge(b - 0.52, 12.0) * 0.30) * (0.22 + 0.78 * arm) * (1.0 - 0.9 * dust);
  col += (vec3(1.0, 0.90, 0.84) * 0.60 * exp(-r * r * 70.0) + mix(uViolet, uLilac, 0.5) * 0.34 * exp(-r * r * 9.0)) * (1.0 - 0.55 * dust);
  gl_FragColor = vec4(sqrt(clamp(col * 0.5, 0.0, 1.0)), arm);
}`;

export const SKY = `${COMMON}
uniform sampler2D uGas; uniform sampler2D uPond; uniform vec2 uPondSize; uniform vec2 uPondSpan; uniform float uWet;
uniform vec2 uGasSize; uniform float uScale; uniform float uHeight; uniform vec2 uLean; uniform vec3 uLight; uniform vec4 uR[${MAX_RINGS}]; uniform float uCount;
vec3 stars(vec2 p, float cell, float many, float big) {
  vec2 g = p / cell; vec2 k = floor(g); float h = hash(k);
  if (h > many) return vec3(0.0);
  vec2 o = vec2(hash(k + 17.0), hash(k + 41.0)) * 0.7 + 0.15; float d = length(g - k - o) * cell;
  float b = 0.35 + 0.65 * hash(k + 71.0); float tw = 0.72 + 0.28 * sin(uTime * (0.6 + 1.8 * hash(k + 5.0)) + h * 900.0);
  float s = big * (0.55 + 0.9 * b * b); float core = exp(-d * d / (s * s)); float halo = 0.16 * b * b * exp(-d / (s * 3.2));
  return (core + halo) * b * tw * mix(vec3(1.0, 0.88, 0.80), vec3(0.74, 0.88, 1.0), hash(k + 29.0));
}
// Both textures are much coarser than the screen; a cubic read keeps thin folds and round waves smooth.
vec4 cubic(sampler2D tex, vec2 uv, vec2 size) {
  vec2 x = uv * size - 0.5; vec2 i = floor(x); vec2 f = x - i; vec2 f2 = f * f; vec2 f3 = f2 * f;
  vec2 w0 = (1.0 - 3.0 * f + 3.0 * f2 - f3) / 6.0; vec2 w1 = (4.0 - 6.0 * f2 + 3.0 * f3) / 6.0; vec2 w3 = f3 / 6.0; vec2 w2 = 1.0 - w0 - w1 - w3;
  vec2 g0 = w0 + w1; vec2 g1 = w2 + w3; vec2 h0 = (i - 0.5 + w1 / g0) / size; vec2 h1 = (i + 1.5 + w3 / g1) / size;
  return (texture2D(tex, h0) * g0.x + texture2D(tex, vec2(h1.x, h0.y)) * g1.x) * g0.y + (texture2D(tex, vec2(h0.x, h1.y)) * g0.x + texture2D(tex, h1) * g1.x) * g1.y;
}
vec2 gasUv(vec2 p) { return (p - uSize * 0.5) / (uSize * ${OVER}) + 0.5; }
void main() {
  vec2 q = vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y) / uScale;
  // Rings of water, one for each tap.
  vec2 w = vec2(0.0); float crest = 0.0; float wake = 0.0; float hot = 0.0; float hue = 0.0;
  for (int i = 0; i < ${MAX_RINGS}; i++) {
    if (float(i) >= uCount) break;
    vec4 r = uR[i]; vec2 d = q - r.xy; float l = length(d); float x = (l - r.z * 300.0) / 30.0;
    if (abs(x) > 4.0) continue;
    float s = r.w * exp(-r.z * 1.9);
    w += d / max(l, 1.0) * exp(-x * x) * sin(x * 2.6) * s;
    float y = x - 0.55; float z = x + 1.0;
    float c = exp(-y * y * 5.0) * s; crest += c; wake += exp(-z * z * 2.6) * s; hot += exp(-y * y * 70.0) * s;
    // Colour runs round the ring, the way it does round a soap bubble.
    hue += c * (0.5 + 0.5 * sin(atan(d.y, d.x) * 2.0 + r.z * 5.0 + y * 1.6));
  }
  // The pond: what dragging leaves behind.
  vec2 slope = vec2(0.0); vec2 bank = vec2(0.0); float glow = 0.0; float trough = 0.0;
  if (uWet > 0.5) {
    vec4 v = cubic(uPond, q / uPondSpan, uPondSize); slope = (v.xy - 128.0 / 255.0) * 2.0; trough = max(0.0, 128.0 / 255.0 - v.w) * 2.0;
    // The glow is stirred by the gas and the waves under it, so a wake frays into silk instead of staying a stripe.
    vec2 stir = texture2D(uGas, gasUv(q)).gb - texture2D(uGas, gasUv(q + 9.0)).bg;
    glow = cubic(uPond, (q + stir * 20.0 + slope * 12.0) / uPondSpan, uPondSize).z;
    // Which way the wake's light rises: the sky bends along its banks, so the stars part around the finger's path.
    vec2 b = vec2(9.0, 0.0);
    bank = vec2(texture2D(uPond, (q + b.xy) / uPondSpan).z - texture2D(uPond, (q - b.xy) / uPondSpan).z, texture2D(uPond, (q + b.yx) / uPondSpan).z - texture2D(uPond, (q - b.yx) / uPondSpan).z);
  }
  vec2 push = w * 26.0 + slope * 44.0 + bank * 20.0; vec2 p = q + push;
  vec2 g = p + uLean * min(uSize.x, uSize.y) * 0.018;
  vec4 gas = cubic(uGas, gasUv(g), uGasSize);
  // Moving water splits the colours a little, as glass does.
  if (dot(push, push) > 0.04) { gas.r = texture2D(uGas, gasUv(g - push * 0.16)).r; gas.b = texture2D(uGas, gasUv(g + push * 0.2)).b; }
  vec3 col = gas.rgb * gas.rgb * 2.0; float arm = gas.a;
  float near = 1.0 + glow * 2.6 + crest * 1.2;
  vec3 st = stars(p + uLean * 5.0 + 31.0, 13.0, 0.30 + 0.38 * arm, 0.50) * 0.50;
  st += stars(p + uLean * 12.0 + 97.0, 34.0, 0.34, 0.85) * 0.85;
  st += stars(p + uLean * 24.0 + 211.0, 96.0, 0.26, 1.35) * 1.15;
  col += st * near;
  float id = floor(uTime / 17.0); float f = uTime - id * 17.0;
  if (f < 0.9) {
    vec2 from = uSize * vec2(0.15 + 0.7 * hash(vec2(id, 3.0)), 0.06 + 0.3 * hash(vec2(id, 8.0)));
    vec2 dir = normalize(vec2(hash(vec2(id, 5.0)) > 0.5 ? 1.0 : -1.0, 0.42)); vec2 e = p - from - dir * f * 520.0;
    float along = dot(e, dir); float off = dot(e, vec2(-dir.y, dir.x));
    if (along < 0.0) col += vec3(0.85, 0.95, 1.0) * exp(along / 70.0) * exp(-off * off / 1.1) * sin(f / 0.9 * 3.14159) * 0.9;
  }
  vec2 fl = q - uLight.xy; col += mix(uMint, CYAN, 0.5) * 0.17 * uLight.z * exp(-dot(fl, fl) / 9000.0);
  // The light on the water: teal to white where it faces the light, violet in the troughs.
  vec3 shine = mix(uMint, vec3(0.8, 1.0, 1.0), 0.3); vec2 sun = vec2(-0.6, -0.8);
  col += shine * (0.20 * length(w) + 0.55 * pow(max(dot(w, sun), 0.0), 1.5));
  vec3 bubble = mix(uMint * uMint, mix(CYAN, uViolet, 0.6), clamp(hue / max(crest, 0.001), 0.0, 1.0));
  col += bubble * crest * 1.5 + mix(uMint, vec3(1.0), 0.6) * hot * 1.2 + uViolet * uViolet * wake * 0.42;
  float lit = clamp(dot(slope, sun) * 2.4, 0.0, 1.0);
  col += mix(shine, vec3(1.0), lit * lit) * lit * 0.62 + uViolet * trough * 0.30;
  // The wake: a wide halo, a luminous body and a pale core. It is screened on, not added, so it has a ceiling and text over it stays readable.
  float halo = 1.0 - exp(-glow * 5.0); float body = smoothstep(0.12, 0.60, glow); float core = smoothstep(0.35, 0.95, glow);
  float silk = 0.72 + 0.56 * smoothstep(0.05, 0.55, dot(gas.rgb, vec3(0.33)));
  vec3 light = mix(uTeal, mix(CYAN, uViolet, 0.35), 0.5 - 0.5 * body) * halo * 0.55 + mix(uMint * uMint, CYAN * CYAN, 0.4) * body * silk * 1.05 + vec3(0.10, 0.9, 1.0) * core * 0.30;
  light += mix(uMint, vec3(1.0), 0.4) * max(dot(bank, sun), 0.0) * 0.7;
  col = col * (1.0 - 0.7 * body) + light * (1.0 - 0.6 * clamp(col, 0.0, 1.0));
  col = col / (1.0 + 0.35 * col); col = pow(max(col, 0.0), vec3(0.92)); col += (hash(gl_FragCoord.xy) - 0.5) / 160.0;
  gl_FragColor = vec4(col, 1.0);
}`;
