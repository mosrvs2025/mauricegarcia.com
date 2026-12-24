// ---------- GL core: context, programs, targets, meshes, camera math ----------
export const canvas = document.getElementById('c');
export const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: /debug/.test(location.search) });
export const ok = !!gl;
export const ext = {};
if (gl) {
  ext.f32 = gl.getExtension('EXT_color_buffer_float');
  ext.f16 = ext.f32 || gl.getExtension('EXT_color_buffer_half_float');
  ext.par = gl.getExtension('KHR_parallel_shader_compile');
  gl.getExtension('OES_texture_float_linear');
}
export const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
export const ease = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
let seed = 7; export const srand = s => { seed = s; };
export const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: a => Math.hypot(a[0], a[1], a[2]), norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  mix: (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]
};

// ---------- camera ----------
export const cam = { pos: [0, 1, 5], R: [1, 0, 0], U: [0, 1, 0], F: [0, 0, -1], tx: 1, ty: 1, shift: 0, fov: 42, near: .05, far: 2500, vp: new Float32Array(16) };
export function lookAt(pos, target, roll = 0) {
  const F = v3.norm(v3.sub(target, pos)); let up = Math.abs(F[1]) > .9995 ? [0, 0, -1] : [0, 1, 0];
  let R = v3.norm(v3.cross(F, up)), U = v3.cross(R, F);
  if (roll) { const c = Math.cos(roll), s = Math.sin(roll); const R2 = v3.add(v3.mul(R, c), v3.mul(U, s)); U = v3.add(v3.mul(U, c), v3.mul(R, -s)); R = R2; }
  cam.pos = pos; cam.F = F; cam.R = R; cam.U = U;
}
export function setLens(aspect) {
  // `fov` is the angle across the SHORT side, eased so a narrow cover screen still breathes
  let t = Math.tan(cam.fov * Math.PI / 360);
  if (aspect >= 1) { cam.ty = t; cam.tx = t * aspect; }
  else { const k = Math.pow(aspect, .42); cam.tx = t * k * 1.02; cam.ty = cam.tx / aspect; }
}
export function buildVP(flip = false) {
  const { R, U, F, pos: p, near: n, far: f, tx, ty, shift } = cam;
  // clip = P * V ; P has a vertical lens shift
  const a = 1 / tx, b = 1 / ty, c = (f + n) / (f - n), d = -2 * f * n / (f - n);
  const y = flip ? -1 : 1, m = cam.vp;
  const dR = -v3.dot(R, p), dU = -v3.dot(U, p), dF = -v3.dot(F, p);
  for (let i = 0; i < 3; i++) {
    const s = i === 1 ? y : 1;
    m[i * 4] = R[i] * a * s; m[i * 4 + 1] = (U[i] * b - F[i] * shift) * s; m[i * 4 + 2] = F[i] * c * s; m[i * 4 + 3] = F[i] * s;
  }
  m[12] = dR * a; m[13] = dU * b - dF * shift; m[14] = dF * c + d; m[15] = dF;
  return m;
}
export function ray(nx, ny) { return v3.norm(v3.add(cam.F, v3.add(v3.mul(cam.R, nx * cam.tx), v3.mul(cam.U, (ny + cam.shift) * cam.ty)))); }
export function project(p) { const d = v3.sub(p, cam.pos), z = v3.dot(d, cam.F); return [v3.dot(d, cam.R) / (z * cam.tx), v3.dot(d, cam.U) / (z * cam.ty) - cam.shift, z]; }

// ---------- programs (compiled in parallel where the driver allows) ----------
const HEAD = '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;\n';
export const FSV = 'out vec2 vUv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);vUv=p;gl_Position=vec4(p*2.-1.,0.,1.);}';
export class Prog {
  constructor(vs, fs, name) {
    this.name = name; this.p = gl.createProgram(); this.sh = [];
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, HEAD + s); gl.compileShader(h); gl.attachShader(this.p, h); this.sh.push(h); }
    gl.linkProgram(this.p); this.u = {}; this.done = false;
  }
  ready() {
    if (this.done) return true;
    if (ext.par && !gl.getProgramParameter(this.p, ext.par.COMPLETION_STATUS_KHR)) return false;
    return this.finish();
  }
  finish() {
    if (this.done) return true;
    if (!gl.getProgramParameter(this.p, gl.LINK_STATUS)) {
      const log = this.sh.map(h => gl.getShaderInfoLog(h)).join('\n') + gl.getProgramInfoLog(this.p);
      console.error('SHADER ' + this.name + '\n' + log); throw new Error('shader ' + this.name);
    }
    const n = gl.getProgramParameter(this.p, gl.ACTIVE_UNIFORMS); let unit = 0; gl.useProgram(this.p);
    for (let i = 0; i < n; i++) {
      const a = gl.getActiveUniform(this.p, i), k = a.name.replace('[0]', ''), loc = gl.getUniformLocation(this.p, a.name);
      const s = a.type === gl.SAMPLER_2D || a.type === gl.SAMPLER_3D; this.u[k] = { loc, type: a.type, unit: s ? unit : -1, size: a.size };
      if (s) gl.uniform1i(loc, unit++);
    }
    return this.done = true;
  }
  use(...sets) { this.finish(); gl.useProgram(this.p); for (const s of sets) for (const k in s) this.set(k, s[k]); return this; }
  set(k, v) {
    const u = this.u[k]; if (!u || v == null) return;
    switch (u.type) {
      case gl.FLOAT: (v.length !== undefined) ? gl.uniform1fv(u.loc, v) : gl.uniform1f(u.loc, v); break;
      case gl.INT: gl.uniform1i(u.loc, v); break;
      case gl.FLOAT_VEC2: gl.uniform2fv(u.loc, v); break;
      case gl.FLOAT_VEC3: gl.uniform3fv(u.loc, v); break;
      case gl.FLOAT_VEC4: gl.uniform4fv(u.loc, v); break;
      case gl.FLOAT_MAT4: gl.uniformMatrix4fv(u.loc, false, v); break;
      case gl.SAMPLER_2D: gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_2D, v); break;
      case gl.SAMPLER_3D: gl.activeTexture(gl.TEXTURE0 + u.unit); gl.bindTexture(gl.TEXTURE_3D, v); break;
    }
  }
}
const emptyVAO = gl && gl.createVertexArray();
export function tri() { gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.TRIANGLES, 0, 3); }
export function points(n) { gl.bindVertexArray(emptyVAO); gl.drawArrays(gl.POINTS, 0, n); }

// ---------- render targets ----------
export function tex(w, h, ifmt = gl.RGBA16F, filter = gl.LINEAR, wrap = gl.CLAMP_TO_EDGE) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, ifmt, w, h);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap); return t;
}
export class RT {
  constructor(w, h, { n = 1, fmt = gl.RGBA16F, filter = gl.LINEAR, depth = false } = {}) {
    this.w = w; this.h = h; this.f = gl.createFramebuffer(); this.t = []; gl.bindFramebuffer(gl.FRAMEBUFFER, this.f);
    for (let i = 0; i < n; i++) { this.t.push(tex(w, h, fmt, filter)); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, this.t[i], 0); }
    if (n > 1) gl.drawBuffers(this.t.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
    if (depth) { this.d = gl.createRenderbuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, this.d); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, this.d); }
    gl.clearColor(0, 0, 0, 0); gl.viewport(0, 0, w, h); gl.clear(gl.COLOR_BUFFER_BIT);
  }
  get tex() { return this.t[0]; }
  bind(vw, vh) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.viewport(0, 0, vw || this.w, vh || this.h); return this; }
  free() { this.t.forEach(t => gl.deleteTexture(t)); if (this.d) gl.deleteRenderbuffer(this.d); gl.deleteFramebuffer(this.f); }
}
export class MSRT { // multisampled HDR colour + depth, resolved into an RT
  constructor(w, h, samples) {
    this.w = w; this.h = h; this.f = gl.createFramebuffer(); this.r = [gl.createRenderbuffer(), gl.createRenderbuffer()]; gl.bindFramebuffer(gl.FRAMEBUFFER, this.f);
    [[gl.RGBA16F, gl.COLOR_ATTACHMENT0], [gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT]].forEach(([f, a], i) => { gl.bindRenderbuffer(gl.RENDERBUFFER, this.r[i]); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, this.r[i]); });
    this.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
  }
  bind() { gl.bindFramebuffer(gl.FRAMEBUFFER, this.f); gl.viewport(0, 0, this.w, this.h); return this; }
  resolve(rt) { gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.f); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, rt.f); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
  free() { this.r.forEach(r => gl.deleteRenderbuffer(r)); gl.deleteFramebuffer(this.f); }
}

// ---------- meshes ----------
export class Geo { // pos(3) nrm(3) aux(4)
  constructor() { this.v = []; this.i = []; }
  get n() { return this.v.length / 10; }
  vert(p, n, a = [0, 0, 0, 0]) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], a[0], a[1], a[2], a[3]); return this.n - 1; }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  tube(path, rad, seg, aux = [0, 0, 0, 0]) {
    let prevU = null; const base = this.n;
    for (let k = 0; k < path.length; k++) {
      const T = v3.norm(v3.sub(path[Math.min(k + 1, path.length - 1)], path[Math.max(k - 1, 0)]));
      let A = prevU || (Math.abs(T[1]) > .9 ? [1, 0, 0] : [0, 1, 0]); const B = v3.norm(v3.cross(T, A)); A = v3.cross(B, T); prevU = A;
      for (let s = 0; s <= seg; s++) { const g = s / seg * Math.PI * 2, n = v3.add(v3.mul(A, Math.cos(g)), v3.mul(B, Math.sin(g))); const r = typeof rad === 'function' ? rad(k / (path.length - 1), g) : rad[k]; this.vert(v3.add(path[k], v3.mul(n, r)), n, [aux[0], k / (path.length - 1), s / seg, aux[3]]); }
    }
    for (let k = 0; k < path.length - 1; k++) for (let s = 0; s < seg; s++) { const a = base + k * (seg + 1) + s; this.quad(a, a + 1, a + seg + 2, a + seg + 1); }
  }
  lathe(prof, seg, aux = [0, 0, 0, 0], sx = 1, sz = 1, off = [0, 0, 0]) {
    const base = this.n;
    prof.forEach(([r, y], k) => {
      const q = prof[Math.min(k + 1, prof.length - 1)], o = prof[Math.max(k - 1, 0)]; let ny = -(q[0] - o[0]), nr = q[1] - o[1]; const l = Math.hypot(ny, nr) || 1; ny /= l; nr /= l;
      for (let s = 0; s <= seg; s++) { const g = s / seg * Math.PI * 2, c = Math.cos(g), d = Math.sin(g); this.vert([c * r * sx + off[0], y + off[1], d * r * sz + off[2]], [c * nr, ny, d * nr], [aux[0], k / (prof.length - 1), s / seg, aux[3]]); }
    });
    for (let k = 0; k < prof.length - 1; k++) for (let s = 0; s < seg; s++) { const a = base + k * (seg + 1) + s; this.quad(a, a + seg + 1, a + seg + 2, a + 1); }
  }
  build() { return new Mesh(this); }
}
export class Mesh {
  constructor(g) {
    this.vb = gl.createBuffer(); this.ib = gl.createBuffer(); this.count = g.i.length;
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g.v), gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.i), gl.STATIC_DRAW);
  }
  // instanced view: data has `stride` floats made of vec4s -> attributes i0,i1...
  inst(data, vec4s, dynamic) {
    const o = { vao: gl.createVertexArray(), buf: gl.createBuffer(), n: data ? data.length / (vec4s * 4) : 1, count: this.count };
    gl.bindVertexArray(o.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.vb);
    [[3, 0], [3, 12], [4, 24]].forEach(([n, off], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, off); });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.ib);
    if (data) {
      gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferData(gl.ARRAY_BUFFER, data, dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
      for (let i = 0; i < vec4s; i++) { gl.enableVertexAttribArray(3 + i); gl.vertexAttribPointer(3 + i, 4, gl.FLOAT, false, vec4s * 16, i * 16); gl.vertexAttribDivisor(3 + i, 1); }
    }
    gl.bindVertexArray(null);
    o.update = (d, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, o.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); if (n != null) o.n = n; };
    o.draw = (n = o.n) => { gl.bindVertexArray(o.vao); gl.drawElementsInstanced(gl.TRIANGLES, o.count, gl.UNSIGNED_INT, 0, Math.floor(n)); };
    return o;
  }
}
export const VIN = 'layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aA;layout(location=3) in vec4 i0;layout(location=4) in vec4 i1;layout(location=5) in vec4 i2;\n';
