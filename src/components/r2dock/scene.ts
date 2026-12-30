/*
  The parts of a file, the app's window they pass through, and their shadows.
  Plain WebGL 2: one mesh for every slab, drawn once with 38 places, so a frame
  is three draws and the same again for the shadows. three.js belongs to the room
  on the home page and is not fetched for this.
*/

import { FLOATS, LEFT, RIGHT, SLABS, type Pose } from './parts';

type Vec = [number, number, number];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec): Vec => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

/** Where the camera stands, in degrees, and how far: a long lens, so that the two piles are nearly one size. */
const TURN = -31, DOWN = 20, AWAY = 17;
/** What has to be in the picture: the piles, the window over them and the ground they stand on. */
const BOX = { x: 2.72, z: 0.52, top: 2.62 };
const SUN = unit([-0.5, 1.15, 0.62]);
const SHADOW = 1024, REACH = 3.6;

const SLAB = `
layout(location = 0) in vec3 aCorner; layout(location = 1) in vec3 aOut; layout(location = 2) in vec3 aFlat; layout(location = 3) in vec3 aNormal;
layout(location = 4) in vec3 iAt; layout(location = 5) in vec3 iHalf; layout(location = 6) in vec4 iColour; layout(location = 7) in vec2 iOpen;
uniform mat4 uView;
out vec3 vAt, vNormal; out vec4 vColour; out float vEdge;
void main() {
  // Where the cut has not opened the edge is square, so two parts that touch look like one.
  float open = aCorner.y > 0.0 ? iOpen.y : iOpen.x;
  vec3 from = mix(aFlat, aOut, open);
  vNormal = mix(vec3(aNormal.xz, 0.0).xzy, aNormal, max(open, step(0.99, abs(aNormal.y))));
  vAt = iAt + aCorner * iHalf + from; vColour = iColour; vEdge = aCorner.y * open;
  gl_Position = uView * vec4(vAt, 1.0);
}`;
const WINDOW = `
layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNormal; layout(location = 2) in vec3 aColour;
uniform mat4 uView; uniform float uSize, uSolid;
out vec3 vAt, vNormal; out vec4 vColour; out float vEdge;
void main() { vAt = vec3(aAt.x, 1.3 + (aAt.y - 1.3) * uSize, aAt.z * uSize); vNormal = aNormal; vColour = vec4(aColour, uSolid); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;
const LIGHT = `
uniform highp sampler2DShadow uShade;
uniform mat4 uSunView;
/** How much of the Sun gets here, softened over a few pixels of the shadow. */
float sunAt(vec3 p, vec3 n, float wide) {
  vec4 q = uSunView * vec4(p + n * 0.02, 1.0); vec3 s = q.xyz * 0.5 + 0.5; float sum = 0.0;
  // A turn of its own for every pixel, or the soft edge comes out in steps.
  float turn = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + 0.5) / 16.0) * wide;
    sum += texture(uShade, vec3(s.xy + vec2(cos(a), sin(a)) * r, s.z - 0.0012));
  }
  return sum / 16.0;
}`;
const FILL = `#version 300 es
precision highp float;
in vec3 vAt, vNormal; in vec4 vColour; in float vEdge; out vec4 colour;
uniform vec3 uEye, uSun;
${LIGHT}
void main() {
  vec3 n = normalize(vNormal), eye = normalize(uEye - vAt);
  float sun = max(0.0, dot(n, uSun)) * sunAt(vAt, n, 0.006);
  float sky = 0.5 + 0.5 * n.y, ground = mix(0.78, 1.0, smoothstep(0.0, 0.5, vAt.y));
  // Between two parts there is less light, and none of it straight from the sky.
  float between = 1.0 - 0.42 * smoothstep(0.55, 1.0, abs(vEdge)) * (1.0 - abs(n.y));
  vec3 c = vColour.rgb * (mix(0.56, 0.7, sky) * ground * between + 0.4 * sun);
  c += pow(max(0.0, dot(n, normalize(uSun + eye))), 48.0) * sun * 0.12 + pow(1.0 - max(0.0, dot(n, eye)), 4.0) * 0.05;
  colour = vec4(c, 1.0) * vColour.a;
}`;
const GROUND = `#version 300 es
precision highp float;
layout(location = 0) in vec2 aAt;
uniform mat4 uView; out vec3 vAt;
void main() { vAt = vec3(aAt.x, 0.0, aAt.y); gl_Position = uView * vec4(vAt, 1.0); }`;
const GROUND_FILL = `#version 300 es
precision highp float;
in vec3 vAt; out vec4 colour;
${LIGHT}
void main() { colour = vec4(0.0, 0.0, 0.0, (1.0 - sunAt(vAt, vec3(0.0, 1.0, 0.0), 0.022)) * 0.26); }`;
const NOTHING = `#version 300 es
precision highp float; in vec4 vColour; void main() { if (vColour.a < 0.5) discard; }`;

/** A slab with round corners and edges, built from its corners outwards so that any size keeps the same edge. */
function slab() {
  const R = 0.15, EDGE = 0.013, ARC = 7, points: number[] = [], index: number[] = [];
  const outline: [number, number, number, number][] = [];
  for (const [q, [sx, sz]] of ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).entries())
    for (let k = 0; k <= ARC; k++) { const a = (q + k / ARC) * Math.PI / 2; outline.push([sx, sz, Math.cos(a), Math.sin(a)]); }
  // Four rings: the edge of the bottom, the side at its two ends, the edge of the top.
  const rings = [[-1, R - EDGE, 0, -1], [-1, R, EDGE, 0], [1, R, -EDGE, 0], [1, R - EDGE, 0, 1]];
  const caps = [[-1, R - EDGE, 0, -1], [1, R - EDGE, 0, 1]];
  for (const [side, out, up, flat] of [...rings, ...caps])
    for (const [sx, sz, c, s] of outline) {
      const n = flat ? [c * 0.55, flat * 0.84, s * 0.55] : [c, 0, s];
      points.push(sx, side, sz, (out * c) - sx * R, up, (out * s) - sz * R, (R * c) - sx * R, 0, (R * s) - sz * R, ...n);
    }
  const N = outline.length;
  for (let r = 0; r < 3; r++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = r * N; index.push(a + i, a + N + i, a + j, a + j, a + N + i, a + N + j); }
  for (const [c, up] of [[4, 0], [5, 1]]) {
    for (let i = 0; i < N; i++) points.splice((c * N + i) * 12 + 9, 3, 0, up ? 1 : -1, 0);
    for (let i = 1; i < N - 1; i++) index.push(c * N, c * N + (up ? i + 1 : i), c * N + (up ? i : i + 1));
  }
  return { points: new Float32Array(points), index: new Uint16Array(index) };
}

/** The app's window: a frame that the parts go through, with a title bar and its three buttons. */
function frame() {
  const points: number[] = [], index: number[] = [], INK: Vec = [0.105, 0.125, 0.135];
  const half = 1.02, low = 0.015, high = 2.6, R = 0.13, BAR = 0.05, DEEP = 0.045, SOFT = 0.014;
  const add = (p: Vec, n: Vec, c: Vec) => points.push(...p, ...n, ...c) / 9 - 1;
  const path: { z: number; y: number; nz: number; ny: number }[] = [];
  for (const [q, [z, y]] of ([[half - R, high - R], [R - half, high - R], [R - half, low + R], [half - R, low + R]] as const).entries())
    for (let k = 0; k <= 8; k++) { const a = (q + k / 8) * Math.PI / 2; path.push({ z, y, nz: Math.cos(a), ny: Math.sin(a) }); }
  // Round the bar: how far out from the path, how far along x, and which way it faces.
  const round: number[][] = [];
  for (const [q, [o, x]] of ([[R - SOFT, DEEP - SOFT], [R - BAR + SOFT, DEEP - SOFT], [R - BAR + SOFT, SOFT - DEEP], [R - SOFT, SOFT - DEEP]] as const).entries())
    for (let k = 0; k <= 3; k++) { const a = (q + k / 3) * Math.PI / 2; round.push([o + Math.cos(a) * SOFT, x + Math.sin(a) * SOFT, Math.cos(a), Math.sin(a)]); }
  const at = path.map(p => round.map(([o, x, no, nx]) => add([x, p.y + p.ny * o, p.z + p.nz * o], [nx, p.ny * no, p.nz * no], INK)));
  for (let i = 0; i < path.length; i++) for (let k = 0; k < round.length; k++) {
    const a = at[i], b = at[(i + 1) % path.length], l = (k + 1) % round.length;
    index.push(a[k], a[l], b[k], b[k], a[l], b[l]);
  }
  const face = (corners: Vec[], n: Vec, c: Vec) => { const v = corners.map(p => add(p, n, c)); for (let i = 1; i < v.length - 1; i++) index.push(v[0], v[i], v[i + 1]); };
  const top = high - 0.02, foot = high - 0.27, w = half - 0.03;
  for (const s of [-1, 1]) face([[s * 0.03, foot, -w], [s * 0.03, foot, w], [s * 0.03, top, w], [s * 0.03, top, -w]], [s, 0, 0], INK);
  face([[-0.03, foot, -w], [0.03, foot, -w], [0.03, foot, w], [-0.03, foot, w]], [0, -1, 0], INK);
  for (const s of [-1, 1]) for (const [i, c] of ([[1, 0.4, 0.1], [0.72, 0.75, 0.76], [0.72, 0.75, 0.76]] as Vec[]).entries()) {
    const z = s * (i * 0.14 - 0.82);
    face(Array.from({ length: 16 }, (_, k) => { const a = (k / 16) * Math.PI * 2; return [s * 0.034, high - 0.15 + Math.sin(a) * 0.043, z + Math.cos(a) * 0.043] as Vec; }), [s, 0, 0], c);
  }
  return { points: new Float32Array(points), index: new Uint16Array(index) };
}

export class Scene {
  /** Told when the browser takes the graphics away. */
  onLost: () => void = () => {};
  frames = 0;
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private programs: Record<string, { run: WebGLProgram; at: Record<string, WebGLUniformLocation | null> }> = {};
  private places: WebGLBuffer;
  private meshes: Record<'slab' | 'frame' | 'ground', { array: WebGLVertexArrayObject; count: number }>;
  private shade: WebGLFramebuffer;
  private sunView: Float32Array;
  private view = new Float32Array(16);
  private eye: Vec;
  private basis: [Vec, Vec, Vec];
  private gone = false;
  private width = 0;
  private height = 0;
  private last: Pose | null = null;
  private from: { pose: Pose; start: number; ms: number } | null = null;

  /** Throws where there is no WebGL 2. */
  constructor(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('no WebGL 2');
    this.gl = gl;
    this.canvas = canvas;
    const program = (name: string, vertex: string, fragment: string) => {
      const run = gl.createProgram()!;
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, source.startsWith('#') ? source : `#version 300 es\nprecision highp float;${source}`); gl.compileShader(s); gl.attachShader(run, s); gl.deleteShader(s);
      }
      gl.linkProgram(run);
      if (!gl.getProgramParameter(run, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(run)}`);
      this.programs[name] = { run, at: Object.fromEntries(['uView', 'uEye', 'uSun', 'uSunView', 'uShade', 'uSize', 'uSolid'].map(u => [u, gl.getUniformLocation(run, u)])) };
    };
    program('slab', SLAB, FILL); program('frame', WINDOW, FILL); program('ground', GROUND, GROUND_FILL);
    program('slabShade', SLAB, NOTHING); program('frameShade', WINDOW, NOTHING);

    const buffer = (kind: number, data: BufferSource) => { const b = gl.createBuffer()!; gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); return b; };
    const mesh = ({ points, index }: { points: Float32Array; index: Uint16Array }, sizes: number[]) => {
      const array = gl.createVertexArray()!, stride = sizes.reduce((a, b) => a + b, 0) * 4;
      gl.bindVertexArray(array);
      buffer(gl.ARRAY_BUFFER, points); buffer(gl.ELEMENT_ARRAY_BUFFER, index);
      sizes.reduce((offset, n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, offset); return offset + n * 4; }, 0);
      return { array, count: index.length };
    };
    this.meshes = { slab: mesh(slab(), [3, 3, 3, 3]), frame: mesh(frame(), [3, 3, 3]), ground: mesh({ points: new Float32Array([-7, -7, 7, -7, -7, 7, 7, 7]), index: new Uint16Array([0, 2, 1, 1, 2, 3]) }, [2]) };
    this.places = gl.createBuffer()!;
    gl.bindVertexArray(this.meshes.slab.array);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.places);
    gl.bufferData(gl.ARRAY_BUFFER, SLABS * FLOATS * 4, gl.DYNAMIC_DRAW);
    [3, 3, 4, 2].reduce((offset, n, i) => { gl.enableVertexAttribArray(4 + i); gl.vertexAttribPointer(4 + i, n, gl.FLOAT, false, FLOATS * 4, offset); gl.vertexAttribDivisor(4 + i, 1); return offset + n * 4; }, 0);
    gl.bindVertexArray(null);

    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shade = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const right = unit(cross([0, 1, 0], SUN)), up = cross(SUN, right);
    // Straight along the light: everything within REACH of the middle.
    this.sunView = new Float32Array([0, 1, 2].flatMap(k => [right[k] / REACH, up[k] / REACH, -SUN[k] / 6, 0]).concat([0, -dot([0, 1.1, 0], up) / REACH, dot([0, 1.1, 0], SUN) / 6, 1]));
    const a = (TURN * Math.PI) / 180, b = (DOWN * Math.PI) / 180, back: Vec = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
    this.eye = [back[0] * AWAY, back[1] * AWAY + BOX.top / 2, back[2] * AWAY];
    const side = unit(cross([0, 1, 0], back));
    this.basis = [side, cross(back, side), back];
    canvas.addEventListener('webglcontextlost', () => { if (this.gone) return; this.gone = true; this.onLost(); });
  }

  resize(width: number, height: number, ratio: number) {
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (this.gone || !w || !h || (w === this.canvas.width && h === this.canvas.height)) return;
    this.canvas.width = w; this.canvas.height = h; this.width = width; this.height = height;
    // As large as the box allows, and in the middle.
    const flat: [number, number][] = [];
    for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0, BOX.top]) flat.push(this.flat([x * BOX.x, y, z * BOX.z]));
    const xs = flat.map(p => p[0]), ys = flat.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), b = Math.min(...ys), t = Math.max(...ys);
    const s = Math.min(width / (r - l), height / (t - b)), fx = (2 * s) / width, fy = (2 * s) / height, mx = (l + r) / 2, my = (b + t) / 2;
    const [side, up, back] = this.basis, NEAR = AWAY - 8, FAR = AWAY + 8, A = (FAR + NEAR) / (FAR - NEAR), B = (-2 * FAR * NEAR) / (FAR - NEAR);
    const row = (v: Vec, w0: number) => [v[0], v[1], v[2], w0 - dot(v, this.eye)];
    const away = row([-back[0], -back[1], -back[2]], 0), x = row(side, 0).map((v, k) => (v - mx * away[k]) * fx), y = row(up, 0).map((v, k) => (v - my * away[k]) * fy), z = away.map((v, k) => v * A + (k === 3 ? B : 0));
    this.view = new Float32Array([0, 1, 2, 3].flatMap(k => [x[k], y[k], z[k], away[k]]));
    if (this.last) this.paint(this.last);
  }

  /** Where the middle of the left pile, the window and the right pile is, in CSS pixels from the left. */
  get feet(): number[] {
    return [LEFT, 0, RIGHT].map(x => { const v = this.view, p = [x, 1, 0, 1], at = (r: number) => p.reduce((n, c, k) => n + c * v[k * 4 + r], 0); return (at(0) / at(3) * 0.5 + 0.5) * this.width; });
  }

  /** The next pictures glide from this one instead of jumping. */
  glide(ms: number) { if (this.last) this.from = { pose: this.last, start: performance.now(), ms }; }

  /** Draws a pose. True while it is still gliding there. */
  draw(to: Pose): boolean {
    if (this.gone || !this.width) return false;
    let pose = to;
    if (this.from) {
      const k = Math.min(1, (performance.now() - this.from.start) / this.from.ms), e = k * k * (3 - 2 * k), old = this.from.pose;
      if (k < 1) pose = { slabs: to.slabs.map((v, i) => old.slabs[i] + (v - old.slabs[i]) * e), window: old.window + (to.window - old.window) * e };
      else this.from = null;
    }
    this.last = pose;
    this.paint(pose);
    return !!this.from;
  }

  destroy() { this.gone = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }

  private flat(p: Vec): [number, number] {
    const to: Vec = [p[0] - this.eye[0], p[1] - this.eye[1], p[2] - this.eye[2]], d = -dot(to, this.basis[2]);
    return [dot(to, this.basis[0]) / d, dot(to, this.basis[1]) / d];
  }

  private paint({ slabs, window }: Pose) {
    const { gl, meshes } = this;
    // The solid ones first: what fades is laid over them.
    const order = Array.from({ length: SLABS }, (_, i) => i).filter(i => slabs[i * FLOATS + 9] > 0.004).sort((a, b) => slabs[b * FLOATS + 9] - slabs[a * FLOATS + 9]);
    const some = new Float32Array(order.length * FLOATS);
    order.forEach((i, k) => some.set(slabs.subarray(i * FLOATS, (i + 1) * FLOATS), k * FLOATS));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.places);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, some);
    const begin = (name: string, view: Float32Array) => {
      const { run, at } = this.programs[name];
      gl.useProgram(run);
      gl.uniformMatrix4fv(at.uView, false, view); gl.uniformMatrix4fv(at.uSunView, false, this.sunView); gl.uniform3fv(at.uEye, this.eye); gl.uniform3fv(at.uSun, SUN); gl.uniform1i(at.uShade, 0);
      gl.uniform1f(at.uSize, 0.88 + 0.12 * window); gl.uniform1f(at.uSolid, window);
    };
    const all = (kind: '' | 'Shade', view: Float32Array) => {
      begin('slab' + kind, view);
      gl.bindVertexArray(meshes.slab.array);
      gl.drawElementsInstanced(gl.TRIANGLES, meshes.slab.count, gl.UNSIGNED_SHORT, 0, order.length);
      if (window < 0.004) return;
      begin('frame' + kind, view);
      gl.bindVertexArray(meshes.frame.array);
      gl.drawElements(gl.TRIANGLES, meshes.frame.count, gl.UNSIGNED_SHORT, 0);
    };
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade);
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    all('Shade', this.sunView);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    begin('ground', this.view);
    gl.bindVertexArray(meshes.ground.array);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    gl.depthMask(true);
    all('', this.view);
    gl.bindVertexArray(null);
    this.frames++;
  }
}
