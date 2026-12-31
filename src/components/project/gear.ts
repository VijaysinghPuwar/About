import { cross, unit, type Mesh, type Vec } from './stage';
import type { Port, Run } from './runs';

/*
  What the pages with racks on them share: how a cable, a packet, a name plate and a lamp
  are made and drawn, and how the baked model of the racks is read. Nothing of any one lab.
*/

export const INK: Vec = [0.06, 0.07, 0.075], ORANGE: Vec = [1, 0.36, 0.11];

export const HEAD = 'uniform mat4 uView; uniform float uSolid, uSize; out vec3 vAt, vNormal; out vec4 vColour; out float vEdge;';
export const RACK = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aPaint; ${HEAD} out vec3 vPrint;
void main() { vAt = aAt; vPrint = vec3(aPaint.xy, aPaint.z * 0.52); vNormal = vec3(0.0); vColour = vec4(1.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;
export const BEAD = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNormal; layout(location = 2) in vec4 iPlace; layout(location = 3) in vec3 iTo; ${HEAD}
void main() {
  vec3 side = normalize(cross(abs(iTo.z) > 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0), iTo)), up = cross(iTo, side); mat3 turn = mat3(side, up, iTo);
  vAt = iPlace.xyz + turn * aAt * iPlace.w; vNormal = turn * aNormal; vColour = vec4(${ORANGE.join()}, 1.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0);
}`;
/** A plate or a strip of tape: any size, always the same edge, with words over all of its front. */
export const PLATE = `layout(location = 0) in vec3 aCorner; layout(location = 1) in vec3 aOut; layout(location = 2) in vec3 aNormal;
layout(location = 3) in vec3 iAt; layout(location = 4) in vec4 iHalf; layout(location = 5) in vec4 iColour; layout(location = 6) in vec4 iWord; ${HEAD} out vec3 vPrint, vInk;
void main() {
  vec2 p = aCorner.xy * iHalf.xy + aOut.xy;
  vAt = iAt + vec3(p, aCorner.z * iHalf.z + aOut.z); vNormal = aNormal; vColour = iColour; vEdge = 0.0;
  vPrint = vec3(mix(iWord.xy, iWord.zw, vec2(0.5, 0.5) + vec2(0.5, -0.5) * p / iHalf.xy), step(0.5, aNormal.z)); vInk = mix(vec3(0.97), vec3(0.07, 0.08, 0.085), iHalf.w);
  gl_Position = uView * vec4(vAt, 1.0);
}`;
export const LAMP = `layout(location = 0) in vec2 aAt; layout(location = 1) in vec3 iAt; layout(location = 2) in vec4 iColour; ${HEAD} out vec3 vPrint;
void main() { vAt = iAt + vec3(aAt * 0.0115, 0.0); vPrint = vec3(aAt, 0.0); vNormal = vec3(0.0); vColour = iColour; vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;
/** The lens, and a little of its light around it. */
export const LAMP_FILL = `float d = length(vPrint.xy), lens = 1.0 - smoothstep(0.02, 0.08, max(abs(vPrint.x) - 0.2, abs(vPrint.y) - 0.13)), halo = pow(max(0.0, 1.0 - d), 2.0) * 0.55, a = max(lens, halo) * vColour.a; colour = vec4(mix(vColour.rgb, vec3(1.0), lens * 0.25) * a, a * mix(0.35, 1.0, lens));`;

/** Collects corners and triangles. `more` is what a corner has after its place and the way it faces. */
export class Build {
  points: number[] = [];
  index: number[] = [];
  private n = 0;
  add(p: Vec, n: Vec, more: number[]) { this.points.push(...p, ...n, ...more); return this.n++; }
  /** Rings of `sides` corners, one after the other, joined into a skin. */
  skin(rings: number[], sides: number) { for (let r = 1; r < rings.length; r++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides, [a, b] = [rings[r - 1], rings[r]]; this.index.push(a + i, a + j, b + i, b + i, a + j, b + j); } }
  /** A block with soft edges. */
  block(middle: Vec, half: Vec, soft: number, more: number[]) {
    for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
      const u = (axis + 1) % 3, v = (axis + 2) % 3, at: number[] = [], steps = (h: number) => [-h, soft - h, h - soft, h];
      for (const a of steps(half[u])) for (const b of steps(half[v])) {
        const p: Vec = [0, 0, 0]; p[axis] = s * half[axis]; p[u] = a; p[v] = b;
        const inner = p.map((c, k) => Math.max(soft - half[k], Math.min(half[k] - soft, c))) as Vec, n = unit(p.map((c, k) => c - inner[k]) as Vec);
        at.push(this.add(inner.map((c, k) => middle[k] + c + n[k] * soft) as Vec, n, more));
      }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const q = i * 4 + j; this.index.push(at[q], at[q + 4], at[q + 1], at[q + 1], at[q + 4], at[q + 5]); }
    }
  }
  get mesh(): Mesh { return { points: new Float32Array(this.points), index: new Uint16Array(this.index) }; }
}

/** The skin of one cable, with a clear plug and a boot on each end. A corner has its colour, whether it keeps it, and how far along it is. */
export function tube({ points, far, long, colour, ends, wire, plug }: Run & { colour: Vec; ends: readonly [Port, Port]; wire: number; plug: number }): Mesh {
  const b = new Build(), SIDES = 10, rings: number[] = [];
  let up: Vec = [0.3, 0.2, 0.93];
  points.forEach((p, i) => {
    const q = points[Math.max(0, i - 1)], r = points[Math.min(points.length - 1, i + 1)], to = unit([r[0] - q[0], r[1] - q[1], r[2] - q[2]]), side = unit(cross(Math.abs(to[0] * up[0] + to[1] * up[1] + to[2] * up[2]) > 0.98 ? [up[2], up[0], up[1]] : up, to));
    up = cross(to, side);
    const first = b.points.length / 11;
    rings.push(first);
    for (let k = 0; k < SIDES; k++) { const t = (k / SIDES) * Math.PI * 2, n = [0, 1, 2].map(a => side[a] * Math.cos(t) + up[a] * Math.sin(t)) as Vec; b.add([0, 1, 2].map(a => p[a] + n[a] * wire) as Vec, n, [...colour, 0, far[i] / long]); }
  });
  b.skin(rings, SIDES);
  for (const end of [0, 1]) {
    const { at: [x, y, z], up: above } = ends[end], s = above ? 1 : -1;
    // The clear part, its latch, and the boot, which narrows towards the cable.
    b.block([x, y - s * 0.0006, z + 0.009], [0.0078, 0.0056, 0.011], 0.0012, [0.8, 0.83, 0.85, 1, end]);
    b.block([x, y + s * 0.0066, z + 0.010], [0.0030, 0.0011, 0.010], 0.0008, [0.74, 0.77, 0.79, 1, end]);
    const boot: number[] = [];
    for (const [k, w, h] of [[0.019, 0.0001, 0.0001], [0.019, 0.0084, 0.0068], [0.027, 0.0088, 0.0074], [0.035, 0.0080, 0.0076], [plug, wire * 1.12, wire * 1.12]]) {
      boot.push(b.points.length / 11);
      for (let i = 0; i < SIDES; i++) { const t = ((i + 0.5) / SIDES) * Math.PI * 2, c = Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.6, d = Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.6; b.add([x + c * w, y + d * h, z + k], unit([Math.cos(t), Math.sin(t), w < 0.001 ? -9 : 0.25]), [...colour, 0, end]); }
    }
    b.skin(boot, SIDES);
  }
  return b.mesh;
}

/** A packet: a short bar with round ends, along z, one metre thick; the scene makes it as small as it has to be. */
export function bead(): Mesh {
  const b = new Build(), HALF = 1.25, SIDES = 14, rows: number[] = [];
  for (const [end, from] of [[-1, 0], [1, 1]]) for (let k = 0; k <= 5; k++) {
    const t = ((from ? k : 5 - k) / 5) * Math.PI / 2;
    rows.push(b.points.length / 6);
    for (let i = 0; i < SIDES; i++) { const a = (i / SIDES) * Math.PI * 2, n: Vec = [Math.cos(a) * Math.cos(t), Math.sin(a) * Math.cos(t), end * Math.sin(t)]; b.add([n[0], n[1], end * HALF + n[2]], n, []); }
  }
  b.skin(rows, SIDES);
  return b.mesh;
}

/** A plate with round corners that faces the viewer, built from its corners outwards so that any size keeps the same edge. */
export function plate(R: number, EDGE: number): Mesh {
  const ARC = 5, outline: [number, number, number, number][] = [], points: number[] = [], index: number[] = [];
  for (const [q, [sx, sy]] of ([[1, 1], [-1, 1], [-1, -1], [1, -1]] as const).entries()) for (let k = 0; k <= ARC; k++) { const a = (q + k / ARC) * Math.PI / 2; outline.push([sx, sy, Math.cos(a), Math.sin(a)]); }
  const N = outline.length;
  for (const [side, out, z, face] of [[0, R, 0, 0], [1, R, -EDGE, 0], [1, R - EDGE, 0, 0.8], [1, R - EDGE, 0, 1]]) for (const [sx, sy, c, s] of outline) { const n = unit(face === 1 ? [0, 0, 1] : [c, s, face]); points.push(sx, sy, side, out * c - sx * R, out * s - sy * R, z, ...n); }
  for (let r = 0; r < 2; r++) for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = r * N; index.push(a + i, a + j, a + N + i, a + N + i, a + j, a + N + j); }
  for (let i = 1; i < N - 1; i++) index.push(3 * N, 3 * N + i, 3 * N + i + 1);
  return { points: new Float32Array(points), index: new Uint16Array(index) };
}

export const QUAD = { points: new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), index: new Uint16Array([0, 1, 2, 2, 1, 3]) };

/** The model as racks.py wrote it: how many corners and indices, places, places on the picture, and the triangles. */
export function read(file: ArrayBuffer): Mesh {
  const [n, m] = new Uint32Array(file, 0, 2), at = new Int16Array(file, 8, n * 3), paint = new Uint16Array(file, 8 + n * 6, n * 3), points = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { points[i * 6 + k] = at[i * 3 + k] / 16000; points[i * 6 + 3 + k] = k < 2 ? paint[i * 3 + k] / 65535 : paint[i * 3 + k]; }
  return { points, index: new Uint16Array(file, 8 + n * 12, m) };
}
