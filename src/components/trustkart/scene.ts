/*
  Twelve shopping carts round a shelf with three boxes on it. One mesh for every cart
  and one for every box, so a frame is four draws and the same again for the shadows.
*/

import { Stage, cross, unit, type Mesh, type Vec } from '@/components/project/stage';
import { BOX, CART, FAR, NEAR, SHELF, SHOPPERS, SIZE, STOCK, YOU, seat, type Pose } from './model';

const INK: Vec = [0.105, 0.125, 0.135], ORANGE: Vec = [1, 0.36, 0.11], LABEL: Vec = [0.93, 0.94, 0.95];
/** Behind every cart, on the floor and as high as it is, with its shadow on the right; then the boxes on the shelf, and your name. */
const EDGE = Array.from({ length: SHOPPERS }, (_, i) => seat(i)).flatMap(a => [[0, 0.52], [0.88, 0.45]].map(([y, out]) => [Math.sin(a) * (FAR + out + (a > 0.6 && !y ? 0.35 : 0)), y, Math.cos(a) * (FAR + out)] as Vec));
const LOOK = { turn: -9, down: 36, away: 19, from: [-3.1, 0, -0.5] as Vec, to: [3.1, 1.36, 3.5] as Vec, edge: [...EDGE, [-0.9, 1.6, 0], [0.9, 1.6, 0], [0.5, 0, FAR + 0.88]] as Vec[], reach: 4.6 };
/** The camera stands higher over a narrow picture, so that the carts fill it. */
const WIDE = 2, NARROW = 1.25, HIGH = 50;

const HEAD = 'uniform mat4 uView; out vec3 vAt, vNormal; out vec4 vColour; out float vEdge; vec3 turned(vec3 v, float a) { return vec3(v.x * cos(a) + v.z * sin(a), v.y, v.z * cos(a) - v.x * sin(a)); }';
const STANDING = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNormal; layout(location = 2) in vec3 aColour; ${HEAD}
void main() { vAt = aAt; vNormal = aNormal; vColour = vec4(aColour, 1.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;
const BOXES = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNormal; layout(location = 2) in vec3 aColour; layout(location = 3) in vec4 iPlace; ${HEAD}
void main() { vAt = iPlace.xyz + turned(aAt, iPlace.w); vNormal = turned(aNormal, iPlace.w); vColour = vec4(aColour, 1.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;
const CARTS = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNormal; layout(location = 2) in float aDark; layout(location = 3) in vec4 iPlace; layout(location = 4) in float iYours; ${HEAD}
void main() {
  // Turned away, a cart goes pale; yours less, so that you can still find it.
  float pale = iPlace.w * (1.0 - 0.55 * iYours);
  vec3 ink = vec3(${INK.join()}), steel = mix(mix(vec3(0.4, 0.43, 0.45), ink, iYours), vec3(0.68, 0.7, 0.72), pale);
  vAt = vec3(iPlace.x, 0.0, iPlace.y) + turned(aAt * ${SIZE}, iPlace.z); vNormal = turned(aNormal, iPlace.z);
  vColour = vec4(mix(steel, mix(ink, vec3(0.5, 0.52, 0.54), pale), aDark), 1.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0);
}`;
const LINE = `layout(location = 0) in vec2 aAt; layout(location = 1) in vec4 iPlace; ${HEAD}
void main() { vAt = turned(vec3(aAt.x * 0.06, 0.006, mix(iPlace.y, iPlace.z, aAt.y)), iPlace.x); vNormal = vec3(0.0, 1.0, 0.0); vColour = vec4(${ORANGE.join()}, iPlace.w); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;

/** Collects corners and triangles. `more` is what a corner has after its place and the way it faces. */
class Build {
  points: number[] = [];
  index: number[] = [];
  private n = 0;
  add(p: Vec, n: Vec, more: number[]) { this.points.push(...p, ...n, ...more); return this.n++; }

  /** A round bar from one place to another. */
  bar(a: Vec, b: Vec, r: number, more: number[], sides = 6) {
    const way = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), side = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), up = cross(side, way);
    const first = this.n;
    for (let i = 0; i < sides; i++) {
      const t = (i / sides) * Math.PI * 2, n = [0, 1, 2].map(k => side[k] * Math.cos(t) + up[k] * Math.sin(t)) as Vec;
      for (const [end, out] of [[a, -r * 0.6], [b, r * 0.6]] as const) this.add([0, 1, 2].map(k => end[k] + n[k] * r + way[k] * out) as Vec, n, more);
    }
    for (let i = 0; i < sides; i++) { const p = first + i * 2, q = first + ((i + 1) % sides) * 2; this.index.push(p, q, p + 1, p + 1, q, q + 1); }
  }

  /** A wheel lying across x. */
  wheel([x, y, z]: Vec, r: number, w: number, more: number[]) {
    this.bar([x - w, y, z], [x + w, y, z], r, more, 14);
    for (const s of [-1, 1]) {
      const m = this.add([x + s * (w + r * 0.6), y, z], [s, 0, 0], more), ring = Array.from({ length: 14 }, (_, i) => { const t = (i / 14) * Math.PI * 2; return this.add([x + s * (w + r * 0.6), y + Math.sin(t) * r, z + Math.cos(t) * r], [s, 0, 0], more); });
      ring.forEach((v, i) => this.index.push(m, v, ring[(i + 1) % 14]));
    }
  }

  /** A block with soft edges. */
  block(middle: Vec, half: Vec, soft: number, more: number[]) {
    for (let axis = 0; axis < 3; axis++) for (const s of [-1, 1]) {
      const u = (axis + 1) % 3, v = (axis + 2) % 3, at: number[] = [], steps = (h: number) => [-h, -h + soft * 0.4, -h + soft, h - soft, h - soft * 0.4, h];
      for (const a of steps(half[u])) for (const b of steps(half[v])) {
        const p: Vec = [0, 0, 0]; p[axis] = s * half[axis]; p[u] = a; p[v] = b;
        const inner = p.map((c, k) => Math.max(soft - half[k], Math.min(half[k] - soft, c))) as Vec, n = unit(p.map((c, k) => c - inner[k]) as Vec);
        at.push(this.add(inner.map((c, k) => middle[k] + c + n[k] * soft) as Vec, n, more));
      }
      for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const q = i * 6 + j, c = [at[q], at[q + 6], at[q + 1], at[q + 1], at[q + 6], at[q + 7]]; this.index.push(...c); }
    }
  }

  get mesh(): Mesh { return { points: new Float32Array(this.points), index: new Uint16Array(this.index) }; }
}

/** A cart that faces z: four wheels, a frame, and a basket of wire that is wider at the back and at the top. */
function cart(): Mesh {
  const b = new Build(), WIRE = [0], DARK = [1];
  // How wide the basket is, and where, going from the back to the front and from the floor of it to the rim.
  const place = (side: number, along: number, up: number): Vec => {
    const z = -0.34 + along * (0.66 + 0.16 * up), half = 0.27 - 0.06 * along - 0.045 * (1 - up);
    return [side * half, 0.5 + up * (0.36 - 0.05 * along), z - 0.03 * (1 - along) * up];
  };
  for (const s of [-1, 1]) {
    for (const [z, x] of [[-0.36, 0.23], [0.34, 0.17]]) { b.wheel([s * x, 0.065, z], 0.062, 0.006, DARK); b.bar([s * x, 0.12, z], [s * x, 0.2, z], 0.014, WIRE); }
    b.bar([s * 0.23, 0.2, -0.38], [s * 0.17, 0.2, 0.36], 0.016, WIRE);
    b.bar([s * 0.23, 0.2, -0.38], place(s, 0, 0), 0.016, WIRE);
    b.bar(place(s, 0, 0), place(s, 0, 1), 0.016, WIRE);
    b.bar(place(s, 0, 1), [s * 0.27, 0.99, -0.46], 0.016, WIRE);
    b.bar([s * 0.17, 0.2, 0.3], place(s, 0.62, 0), 0.013, WIRE);
    b.bar(place(s, 0, 1), place(s, 1, 1), 0.017, WIRE);
    b.bar(place(s, 0, 0), place(s, 1, 0), 0.012, WIRE);
    for (const up of [0.34, 0.67]) b.bar(place(s, 0, up), place(s, 1, up), 0.0065, WIRE, 4);
    for (let i = 1; i < 8; i++) b.bar(place(s, i / 8, 0), place(s, i / 8, 1), 0.0065, WIRE, 4);
  }
  for (const [along, up, r] of [[0, 1, 0.013], [1, 1, 0.017], [0, 0, 0.012], [1, 0, 0.012], [1, 0.34, 0.0065], [1, 0.67, 0.0065], [0, 0.5, 0.0065]]) b.bar(place(-1, along, up), place(1, along, up), r, WIRE, r < 0.01 ? 4 : 6);
  for (const along of [0, 1]) for (const k of [-0.5, 0, 0.5]) { const from = place(1, along, 0), to = place(1, along, 1); b.bar([from[0] * k, from[1], from[2]], [to[0] * k, to[1], to[2]], 0.0065, WIRE, 4); }
  for (let i = 1; i < 6; i++) b.bar(place(-1, i / 6, 0), place(1, i / 6, 0), 0.0065, WIRE, 4);
  b.bar([-0.17, 0.2, 0.34], [0.17, 0.2, 0.34], 0.013, WIRE); b.bar([-0.23, 0.2, -0.36], [0.23, 0.2, -0.36], 0.013, WIRE);
  b.bar([-0.28, 0.99, -0.46], [0.28, 0.99, -0.46], 0.026, DARK, 10);
  return b.mesh;
}

/** What they are all here for. It stands on its middle at the bottom. */
function goods(): Mesh {
  const b = new Build();
  b.block([0, 0.2, 0], [0.175, 0.2, 0.095], 0.014, ORANGE);
  for (const s of [-1, 1]) b.block([0, 0.235, s * 0.092], [0.115, 0.065, 0.006], 0.004, LABEL);
  return b.mesh;
}

function shelf(): Mesh {
  const b = new Build(), { half, deep, top } = SHELF;
  for (const y of [top - 0.035, 0.5, 0.09]) b.block([0, y, 0], [half, 0.035, deep], 0.012, INK);
  for (const s of [-1, 1]) b.block([s * (half - 0.03), top / 2, 0], [0.03, top / 2, deep], 0.012, INK);
  // A price for each place on it.
  for (const x of [-0.52, 0, 0.52]) b.block([x, top - 0.035, deep], [0.085, 0.024, 0.006], 0.004, LABEL);
  b.block([0, top / 2, 0.02 - deep], [half - 0.03, top / 2 - 0.02, 0.014], 0.006, [0.17, 0.195, 0.21]);
  return b.mesh;
}

export class Scene {
  private stage: Stage;
  private last: Pose | null = null;
  private from: { pose: Pose; start: number; ms: number } | null = null;

  /** Throws where there is no WebGL 2. */
  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas, LOOK, {
      line: { points: new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]), index: new Uint16Array([0, 2, 1, 1, 2, 3]), vertex: LINE, corner: [2], place: [4], most: 1 },
      shelf: { ...shelf(), vertex: STANDING, corner: [3, 3, 3] },
      box: { ...goods(), vertex: BOXES, corner: [3, 3, 3], place: [BOX], most: STOCK },
      cart: { ...cart(), vertex: CARTS, corner: [3, 3, 1], place: [CART, 1], most: SHOPPERS },
    });
  }

  set onLost(told: () => void) { this.stage.onLost = told; }
  get frames() { return this.stage.frames; }

  resize(width: number, height: number, ratio: number) {
    const k = Math.min(1, Math.max(0, (WIDE - width / height) / (WIDE - NARROW)));
    this.stage.stand(LOOK.down + (HIGH - LOOK.down) * k);
    if (this.stage.resize(width, height, ratio) && this.last) this.paint(this.last);
  }

  /** The floor in front of your cart, in CSS pixels from the top left. */
  get you(): { x: number; y: number } {
    const cart = this.last?.carts, a = seat(YOU), r = (cart ? Math.hypot(cart[YOU * CART], cart[YOU * CART + 1]) : FAR) + 0.68;
    return this.stage.at([Math.sin(a) * r, 0, Math.cos(a) * r]);
  }

  /** The next pictures glide from this one instead of jumping. */
  glide(ms: number) { if (this.last) this.from = { pose: this.last, start: performance.now(), ms }; }

  /** Draws a pose. True while it is still gliding there. */
  draw(to: Pose): boolean {
    if (!this.stage.ready) return false;
    let pose = to;
    if (this.from) {
      const k = Math.min(1, (performance.now() - this.from.start) / this.from.ms), e = k * k * (3 - 2 * k), old = this.from.pose, mix = (a: Float32Array, b: Float32Array) => b.map((v, i) => a[i] + (v - a[i]) * e);
      if (k < 1) pose = { carts: mix(old.carts, to.carts), boxes: mix(old.boxes, to.boxes), line: { ...to.line, solid: to.line.solid * e } };
      else this.from = null;
    }
    this.last = pose;
    this.paint(pose);
    return !!this.from;
  }

  destroy() { this.stage.destroy(); }

  private paint({ carts, boxes, line }: Pose) {
    const places = new Float32Array(SHOPPERS * (CART + 1));
    for (let i = 0; i < SHOPPERS; i++) { places.set(carts.subarray(i * CART, (i + 1) * CART), i * (CART + 1)); places[i * (CART + 1) + CART] = i === YOU ? 1 : 0; }
    const start = SHELF.deep + 0.02;
    this.stage.paint([
      ...(line.solid > 0.004 ? [{ part: 'line', places: new Float32Array([line.to, start, start + (NEAR - 0.5 - start) * line.reach, line.solid]), count: 1 }] : []),
      { part: 'shelf' }, { part: 'box', places: boxes, count: STOCK }, { part: 'cart', places, count: SHOPPERS },
    ]);
  }
}
