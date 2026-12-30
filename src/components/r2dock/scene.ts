/*
  The parts of a file, the app's window they pass through, and their shadows: one
  mesh for every slab, drawn once with 38 places, and the window.
*/

import { Stage, type Vec } from '@/components/project/stage';
import { FLOATS, LEFT, RIGHT, SLABS, type Pose } from './parts';

const LOOK = { turn: -31, down: 20, away: 17, from: [-2.72, 0, -0.52] as Vec, to: [2.72, 2.62, 0.52] as Vec, reach: 3.6 };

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
  private stage: Stage;
  private last: Pose | null = null;
  private from: { pose: Pose; start: number; ms: number } | null = null;

  /** Throws where there is no WebGL 2. */
  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas, LOOK, {
      slab: { ...slab(), vertex: SLAB, corner: [3, 3, 3, 3], place: [3, 3, 4, 2], most: SLABS },
      frame: { ...frame(), vertex: WINDOW, corner: [3, 3, 3] },
    });
  }

  set onLost(told: () => void) { this.stage.onLost = told; }
  get frames() { return this.stage.frames; }

  resize(width: number, height: number, ratio: number) { if (this.stage.resize(width, height, ratio) && this.last) this.paint(this.last); }

  /** Where the middle of the left pile, the window and the right pile is, in CSS pixels from the left. */
  get feet(): number[] { return [LEFT, 0, RIGHT].map(x => this.stage.at([x, 1, 0]).x); }

  /** The next pictures glide from this one instead of jumping. */
  glide(ms: number) { if (this.last) this.from = { pose: this.last, start: performance.now(), ms }; }

  /** Draws a pose. True while it is still gliding there. */
  draw(to: Pose): boolean {
    if (!this.stage.ready) return false;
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

  destroy() { this.stage.destroy(); }

  private paint({ slabs, window }: Pose) {
    // The solid ones first: what fades is laid over them.
    const order = Array.from({ length: SLABS }, (_, i) => i).filter(i => slabs[i * FLOATS + 9] > 0.004).sort((a, b) => slabs[b * FLOATS + 9] - slabs[a * FLOATS + 9]);
    const places = new Float32Array(order.length * FLOATS);
    order.forEach((i, k) => places.set(slabs.subarray(i * FLOATS, (i + 1) * FLOATS), k * FLOATS));
    this.stage.paint([{ part: 'slab', places, count: order.length }, ...(window < 0.004 ? [] : [{ part: 'frame', size: 0.88 + 0.12 * window, solid: window }])]);
  }
}
