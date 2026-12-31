/*
  The two racks, drawn: a baked model of the equipment, and on it what changes, which is
  the cables, their lamps, the packets, the name plates and the labels on the board.
  What is pointed at stays as it is, with all it is joined to, and the rest steps back.
  `show` says what it should be; the scene moves there on its own, from wherever it is.
*/

import { Stage, cross, unit, type Drawn, type Mesh, type Vec } from '@/components/project/stage';
import { BEAD, Build, HEAD, INK, LAMP, LAMP_FILL, ORANGE, PLATE, QUAD, RACK, bead, plate, read, tube } from '@/components/project/gear';
import { AREAS, FLAG, FRONT, HOOK, HOOKS, INSIDE, LINES, PLACED, PLATES, PLUG, RING, RINGS, SIDE, VIEWS, WIRE, along, length, port, slot, spot, type Board, type Card, type Kind, type Pose, type View } from './racks';
import { CABLES, joins, type Cable, type Device } from './network';

const GREY: Vec = [0.33, 0.36, 0.38], PAPER: Vec = [0.93, 0.93, 0.91];
const COLOUR: Record<Kind, Vec> = { lan: [0.12, 0.29, 0.86], direct: [0.93, 0.68, 0.08], area: [0.1, 0.11, 0.12], outside: [0.56, 0.59, 0.61] };
/** The page the racks stand on, and how far what is not pointed at goes back into it. */
const PAGE: Vec = [0.875, 0.882, 0.886], BACK = 0.74;
/** Metres in a second, and how wide a picture is that is a phone's. */
const SPEED = 0.95, SMALL = 560;

/** `uSolid` is 0 when it is dead, 1 as it should be and 2 where the fault is; `uSize` is how far area 0's colour has come along it. */
const CABLE = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNormal; layout(location = 2) in vec4 aColour; layout(location = 3) in float aFar; ${HEAD}
void main() {
  vec3 c = mix(aColour.rgb, vec3(${COLOUR.lan.join()}), smoothstep(-0.02, 0.02, uSize - aFar));
  c = mix(mix(vec3(0.3, 0.32, 0.33), c, min(uSolid, 1.0)), vec3(${ORANGE.join()}), max(uSolid - 1.0, 0.0));
  vAt = aAt; vNormal = aNormal; vColour = vec4(mix(c, aColour.rgb, aColour.a), 1.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0);
}`;
const WIRES = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNormal; layout(location = 2) in vec3 iAt; ${HEAD}
void main() { vAt = iAt + aAt; vNormal = aNormal; vColour = vec4(0.72, 0.75, 0.77, 1.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;
const FLOOR = `layout(location = 0) in vec2 aAt; ${HEAD} out vec3 vPrint;
void main() { vAt = vec3(aAt.x, 0.0, aAt.y); vPrint = vec3(0.0); vNormal = vec3(0.0); vColour = vec4(0.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;
/** The shadow of the two racks: close under the feet and the bar between them, and a wide soft one of all that hangs above. */
const FLOOR_FILL = `float a = 0.0;
  for (int k = 0; k < 2; k++) {
    vec2 p = vAt.xz - vec2(k == 0 ? ${SIDE.L.toFixed(3)} : ${SIDE.R.toFixed(3)}, 0.258), q = vec2(abs(p.x) - 0.35, p.y);
    vec2 foot = smoothstep(vec2(-1.0), vec2(1.0), (vec2(0.036, 0.25) - abs(q)) / 0.022), bar = smoothstep(vec2(-1.0), vec2(1.0), (vec2(0.38, 0.062) - abs(p)) / 0.05), far = smoothstep(vec2(-1.0), vec2(1.0), (vec2(0.36, 0.17) - abs(p - vec2(0.05, -0.13))) / 0.2);
    a += foot.x * foot.y * 0.4 + bar.x * bar.y * 0.3 + far.x * far.y * 0.2;
  }
  colour = vec4(0.05, 0.06, 0.07, 1.0) * min(a, 0.62);`;

/** One cable from port to port. */
const cable = ({ id, points, far, kind, long }: (typeof LINES)[number]): Mesh => { const { a, b } = CABLES.find(c => c.id === id)!; return tube({ points, far, long, colour: COLOUR[kind], ends: [port(a[0], a[1]), port(b[0], b[1])], wire: WIRE, plug: PLUG }); };

/** A wire ring that cables run through: from `low` to `high`, and `out` from what it is fixed to. `lay` says which way that is. */
function ring(low: number, high: number, out: number, R: number, lay: (along: number, out: number) => Vec): Mesh {
  const b = new Build(), SIDES = 8, C = R * 6, path: Vec[] = [lay(high, 0)], rows: number[] = [], flat = cross(lay(1, 0), lay(0, 1));
  for (const [u, q] of [[high - C, 0], [low + C, 1]]) for (let k = 0; k <= 6; k++) { const t = (q + k / 6) * Math.PI / 2; path.push(lay(u + Math.cos(t) * C, out - C + Math.sin(t) * C)); }
  path.push(lay(low, 0));
  path.forEach((p, i) => {
    const q = path[Math.max(0, i - 1)], r = path[Math.min(path.length - 1, i + 1)], up = cross(unit([r[0] - q[0], r[1] - q[1], r[2] - q[2]]), flat);
    rows.push(b.points.length / 6);
    for (let k = 0; k < SIDES; k++) { const t = (k / SIDES) * Math.PI * 2, n = [0, 1, 2].map(a => flat[a] * Math.cos(t) + up[a] * Math.sin(t)) as Vec; b.add([0, 1, 2].map(a => p[a] + n[a] * R) as Vec, n, []); }
  });
  b.skin(rows, SIDES);
  for (const u of [low, high]) { const p = lay(u, 0.001), h = lay(R * 2.3, 0.0014).map((v, k) => Math.abs(v) || Math.abs(flat[k]) * R * 2.3) as Vec; b.block(p, h, 0.0012, []); }
  return b.mesh;
}

/** The model as racks.py wrote it: how many corners and indices, places, places on the picture, and the triangles. */
export interface Model { mesh: Mesh; image: ImageBitmap }
/** Fetched and decoded away from the page. `fine` is for a screen that can show it. */
export async function load(fine: boolean, given: AbortSignal): Promise<Model> {
  const get = async (path: string) => { const r = await fetch(path, { signal: given }); if (!r.ok) throw new Error(path); return r; };
  const [mesh, image] = await Promise.all([get('/projects/ospf/racks.bin').then(r => r.arrayBuffer()).then(read), get(fine ? '/projects/ospf/racks-4096.webp' : '/projects/ospf/racks-2048.webp').then(r => r.blob()).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))]);
  return { mesh, image };
}

type Rect = [number, number, number, number];
const WIDTH = 2048, HEIGHT = 1536, NONE: Rect = [0, 0, 0, 0];
const key = (c: Card) => `${c.name} ${c.kind}`;
const NAME: Partial<Record<Device, string>> = { SW: 'Switch', PARTNER: 'Partner' };
/** Every word there is, once, in one picture. On a small one the labels say only the address, larger. */
function words(cards: { by: Board; card: Card }[], small: boolean) {
  const canvas = document.createElement('canvas'), at = new Map<string, Rect>();
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D & { fontStretch?: string };
  g.fillStyle = '#fff'; g.textBaseline = 'middle';
  let x = 0, y = 0, high = 0;
  const place = (name: string, [w, h]: [number, number], tall: number, write: (w: number, h: number) => void) => {
    const wide = Math.round((w / h) * tall);
    if (x + wide > WIDTH) { x = 0; y += high; high = 0; }
    g.save(); g.beginPath(); g.rect(x, y, wide, tall); g.clip(); g.translate(x, y); write(wide, tall); g.restore();
    // Half a pixel in, so that a neighbour does not show at the edge.
    at.set(name, [(x + 0.5) / WIDTH, (y + 0.5) / HEIGHT, (x + wide - 0.5) / WIDTH, (y + tall - 0.5) / HEIGHT]); x += wide; high = Math.max(high, tall);
  };
  const say = (text: string, px: number, weight: number, at: number, right = false, solid = 1, wide = false, tall = 0) => { g.font = `${weight} ${px}px "Archivo Variable", "Helvetica Neue", Arial, sans-serif`; g.fontStretch = wide ? 'expanded' : 'normal'; g.textAlign = right ? 'right' : 'left'; g.globalAlpha = solid; g.fillText(text, at, tall / 2 + px * 0.05); g.globalAlpha = 1; };
  for (const { d, half } of PLATES) for (const more of [...new Set([...(AREAS[d] ?? ['']), 'leads', 'backup'])]) {
    if ((more === 'leads' || more === 'backup') && !/^R[1-4]$/.test(d)) continue;
    place(`${d} ${more}`, half, 128, (w, h) => { say(NAME[d] ?? d, d === 'PARTNER' ? 88 : d === 'SW' ? 74 : 96, 720, h * 0.17, false, 1, true, h); if (more) say(more, 54, more === 'leads' ? 650 : 540, w - h * 0.17, true, more === 'leads' ? 1 : 0.86, false, h); });
  }
  place(FLAG.name, FLAG.half, 96, (w, h) => { g.textAlign = 'center'; g.font = '680 66px "Archivo Variable", "Helvetica Neue", Arial, sans-serif'; g.fillText(FLAG.name, w / 2, h / 2 + 3); });
  for (const { by, card } of cards) {
    if (at.has(`${by} ${key(card)}`)) continue;
    place(`${by} ${key(card)}`, slot(by, 0).half, 52, (w, h) => { const alone = small || by === 'R8'; say(card.name, alone ? 45 : 36, 660, 14, false, 1, false, h); if (!alone) say(card.kind, 29, 480, w - 14, true, 0.8, false, h); });
  }
  return { canvas, at };
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.0015;

/** What somebody points at. */
export interface Found { device?: Device; cable?: Cable }

export class Scene {
  /** How far the packets have gone since this was first shown. */
  far = 0;
  pose: Pose;
  /** Something other than the packets is still on its way. */
  moving = false;
  /** Something other than time has changed the picture. */
  changed = true;
  size: [number, number] = [0, 0];
  private stage: Stage;
  private words!: ReturnType<typeof words>;
  private look: number[];
  private speed: number[];
  private lead = new Map<Device, number>();
  private live = new Map<Cable, number>(LINES.map(l => [l.id, 1]));
  private carried = 0;
  private joined = 0;
  private flag = 0;
  private cards = new Map<string, { by: Board; card: Card; there: number; slot: number; wait: number }>();
  private every: { by: Board; card: Card }[];
  private small = false;
  private under = 0;
  private ratio = 2;
  private rings = new Float32Array(RINGS.flatMap(([x, y]) => [x, y, FRONT]));
  private hooks = new Float32Array(HOOKS.flatMap(([x, y]) => [x, y, FRONT]));
  /** What is pointed at, or what the camera has gone to; how far the rest has stepped back; and what has not. */
  private found: Found | null = null;
  private visited: Device | null = null;
  private pale = 0;
  private lit = new Map<Device | Cable, number>();
  /** How far somebody has turned the racks, in degrees. */
  private spin = 0;

  /** Throws where there is no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, first: Pose, all: Pose[], model: Mesh) {
    this.pose = first;
    this.every = all.flatMap(p => p.cards?.list.map(card => ({ by: p.cards!.by, card })) ?? []);
    this.stage = new Stage(canvas, { ...VIEWS.all, away: 6.6, deep: 1.5, reach: 1.24, shade: 2048, soft: 0.72, paper: PAGE, across: [0.356, 0.327, FRONT - 0.0036], lift: 0.002, sun: [-0.42, 0.62, 1], floorless: true }, {
      floor: { points: new Float32Array([-1.6, -0.6, 1.6, -0.6, -1.6, 0.8, 1.6, 0.8]), index: new Uint16Array([0, 2, 1, 1, 2, 3]), vertex: FLOOR, corner: [2], fill: FLOOR_FILL },
      racks: { ...model, vertex: RACK, corner: [3, 3], painted: true },
      ...Object.fromEntries(LINES.map(l => [l.id, { ...cable(l), vertex: CABLE, corner: [3, 3, 4, 1] }])),
      plate: { ...plate(0.0045, 0.0009), vertex: PLATE, corner: [3, 3, 3], place: [3, 4, 4, 4], most: PLATES.length + 62, printed: true },
      ring: { ...ring(-RING[0], RING[0], RING[1], 0.0023, (u, out) => [0, u, out]), vertex: WIRES, corner: [3, 3], place: [3], most: RINGS.length },
      hook: { ...ring(HOOK[1], HOOK[2], HOOK[0], 0.0032, (u, out) => [out, 0, u]), vertex: WIRES, corner: [3, 3], place: [3], most: HOOKS.length },
      bead: { ...bead(), vertex: BEAD, corner: [3, 3], place: [4, 3], most: 40 },
      lamp: { ...QUAD, vertex: LAMP, corner: [2], place: [3, 4], most: CABLES.length * 4, fill: LAMP_FILL },
    });
    this.write();
    // Again in the site's own letters, once they are here.
    void document.fonts?.load('650 36px "Archivo Variable"').then(() => { if (this.stage.ready) this.write(); }).catch(() => {});
    this.look = this.flat(first.view); this.speed = this.look.map(() => 0);
    this.settle();
  }

  private write() { this.words = words(this.every, this.small); this.stage.print(this.words.canvas); this.changed = true; }
  /** The picture on the racks. Nothing is worth showing before it is there. */
  picture(image: ImageBitmap) { return this.stage.picture(image); }

  set onLost(told: () => void) { this.stage.onLost = told; }
  get frames() { return this.stage.frames; }
  /** Where the things of the picture are, for the test. */
  at(p: Vec) { return this.stage.at(p); }

  /** `under` is a line at the bottom that the racks stay above when both are shown whole. */
  resize(width: number, height: number, ratio: number, under = this.under) {
    this.under = under;
    this.ratio = Math.min(this.ratio, ratio); this.size = [width, height];
    const small = width < SMALL;
    if (small !== this.small) { this.small = small; this.write(); }
    if (this.stage.resize(width, height, this.ratio)) { this.look = this.flat(this.sight()); this.speed = this.look.map(() => 0); this.aim(); this.changed = true; }
  }

  /** Everything that `found` is, or is joined to, stays; the rest steps back. */
  point(found: Found | null) { this.found = found; this.changed = true; }
  /** Goes up to one device, or back to what the page is about. */
  visit(d: Device | null) { if (d !== this.visited) { this.visited = d; this.spin = 0; this.changed = true; } }
  /** What is at a place in the picture. A finger is wider than a cable, so for one the devices come first. */
  pick(x: number, y: number, finger = false): Found | null {
    let cable: Cable | null = null, best = finger ? 12 : 6;
    for (const l of LINES) l.points.map(p => this.stage.at(p)).forEach((b, i, all) => {
      if (!i) return;
      const a = all[i - 1], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y);
      if (d < best) { best = d; cable = l.id; }
    });
    const device = PLATES.map(p => p.d).find(d => {
      const { x: at, y: high, h } = PLACED[d], face = (z: number, y1: number, y2: number, back = z) => {
        const q = [[at - 0.353, y1, z], [at + 0.353, y1, z], [at + 0.353, y2, back], [at - 0.353, y2, back]].map(p => this.stage.at(p as Vec)), sides = q.map((a, i) => { const b = q[(i + 1) % 4]; return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x); });
        return sides.every(s => s <= 0) || sides.every(s => s >= 0);
      };
      return face(FRONT, high - h / 2, high + h / 2) || face(FRONT, high + h / 2, high + h / 2, FRONT - 0.3);
    });
    return cable && !(finger && device) ? { cable } : device ? { device } : null;
  }
  /** Where a device is in the picture: its left and right edge, its top and its bottom. */
  place(d: Device) { const { x, y, h } = PLACED[d], a = this.stage.at([x - 0.353, y + h / 2, FRONT]), b = this.stage.at([x + 0.353, y - h / 2, FRONT]), c = this.stage.at([x - 0.353, y - h / 2, FRONT]); return { left: a.x, right: b.x, top: a.y, bottom: Math.max(b.y, c.y) }; }

  show(pose: Pose) { if (pose.view !== this.pose.view) this.spin = 0; this.pose = pose; this.far = 0; this.changed = true; }

  /** Everything where it is going, at once. */
  settle() {
    const { pose } = this;
    this.look = this.flat(this.sight()); this.speed = this.look.map(() => 0); this.aim();
    for (const { d } of PLATES) this.lead.set(d, pose.leads === d ? 1 : 0);
    for (const l of LINES) this.live.set(l.id, this.alive(l.id));
    this.carried = pose.carried ? 1 : 0; this.joined = pose.joined ? 1 : 0; this.flag = pose.speeds ? 1 : 0;
    this.pale = this.back; for (const k of [...PLATES.map(p => p.d), ...LINES.map(l => l.id)]) this.lit.set(k, this.kept(k));
    this.deal();
    for (const [k, c] of this.cards) if (this.slot(c.by, c.card) < 0) this.cards.delete(k); else { c.there = 1; c.wait = 0; c.slot = this.slot(c.by, c.card); }
    this.changed = true;
  }

  /** `ms` later. True while something other than the packets is still on its way. */
  step(ms: number, going: boolean): boolean {
    const dt = Math.min(ms, 50) / 1000, { pose } = this;
    let busy = false;
    const to = (now: number, want: number, rate: number) => { const next = now + (want - now) * (1 - Math.exp(-rate * dt)); if (near(next, want)) return want; busy = true; return next; };
    if (going) this.far += dt * SPEED;
    // As a spring that does not swing: it starts and stops gently, and can be sent elsewhere on the way.
    // Going with a packet it aims ahead of it, by as much as it is behind.
    const W = this.follows ? 4.2 : 5, want = this.flat(this.sight(going ? (2 / W) * SPEED : 0));
    this.look = this.look.map((x, i) => {
      let v = this.speed[i], p = x;
      for (let k = 0; k < 4; k++) { const h = dt / 4; v += (W * W * (want[i] - p) - 2 * W * v) * h; p += v * h; }
      // Metres, and then degrees and pixels: near enough is when nobody sees the rest.
      const close = i < 6 ? 0.0006 : 0.03;
      if (Math.abs(want[i] - p) < close && Math.abs(v) < close * 10) { this.speed[i] = 0; return want[i]; }
      busy = true; this.speed[i] = v; return p;
    });
    if (busy) this.aim();
    for (const { d } of PLATES) this.lead.set(d, to(this.lead.get(d) ?? 0, pose.leads === d ? 1 : 0, 7));
    for (const l of LINES) this.live.set(l.id, to(this.live.get(l.id)!, this.alive(l.id), 9));
    this.carried = to(this.carried, pose.carried ? 1 : 0, 2.6); this.joined = to(this.joined, pose.joined ? 1 : 0, 6); this.flag = to(this.flag, pose.speeds ? 1 : 0, 6);
    this.pale = to(this.pale, this.back, 11);
    if (this.back) for (const k of [...PLATES.map(p => p.d), ...LINES.map(l => l.id)]) this.lit.set(k, to(this.lit.get(k) ?? 0, this.kept(k), 14));
    this.deal();
    for (const [k, c] of this.cards) {
      const slot = this.slot(c.by, c.card);
      if (c.wait > 0) { c.wait -= dt; busy = true; continue; }
      c.there = Math.max(0, Math.min(1, c.there + (slot < 0 ? -dt : dt) * 2.6));
      if (slot >= 0) c.slot = to(c.slot, slot, 6);
      if (slot < 0 && !c.there) this.cards.delete(k); else if (c.there < 1) busy = true;
    }
    this.changed ||= busy;
    return this.moving = busy;
  }

  paint() {
    if (!this.stage.ready) return;
    this.changed = false;
    const { pose } = this, word = (name: string) => this.words.at.get(name) ?? NONE, mix = (a: Vec, b: Vec, k: number) => a.map((v, i) => v + (b[i] - v) * k);
    const plates = PLATES.flatMap(({ d, at, half }) => {
      const k = this.lead.get(d) ?? 0, [area = '', later] = AREAS[d] ?? [], more = pose.leads === d ? 'leads' : pose.next === d ? 'backup' : later && this.joined > 0.5 ? later : area;
      return [...at, ...half, 0.0045, k, ...mix(d === 'ISP' || d === 'PARTNER' ? GREY : INK, ORANGE, k), 1, ...word(`${d} ${more}`)];
    });
    if (this.flag > 0.004) plates.push(...FLAG.at, ...FLAG.half, 0.002, 1, ...PAPER, this.flag, ...word(FLAG.name));
    const cards = [...this.cards.values()].flatMap(c => {
      // Stuck on from the front; when it goes, it comes off and drops.
      const n = Math.floor(c.slot + 1e-4), a = slot(c.by, n), b = slot(c.by, n + 1), f = c.slot - n, e = c.there * c.there * (3 - 2 * c.there), gone = this.slot(c.by, c.card) < 0;
      const [x, y, z] = a.at.map((v, i) => v + (b.at[i] - v) * (f < 1e-3 ? 0 : f)) as Vec;
      return [x, y - (gone ? (1 - e) * 0.05 : 0), z + 0.0008 + (1 - e) * 0.11, ...a.half, 0.0012, 1, ...PAPER, e, ...word(`${c.by} ${key(c.card)}`)];
    });
    const back = (id: Cable) => this.pale * (1 - (this.lit.get(id) ?? 0)), pale = this.pale * BACK;
    PLATES.forEach(({ d }, i) => this.stage.lit.set([PLACED[d].x, PLACED[d].y, PLACED[d].h / 2 + 0.001, this.lit.get(d) ?? 0], i * 4));
    const thick = 0.0068 + 2.6 / this.stage.scale, busy = new Set<Cable>();
    const beads = pose.streams.flatMap(s => {
      const all = length(s.legs), start = (((this.far + (s.first ?? 0)) % s.gap) + s.gap) % s.gap, list: number[] = [];
      if (this.far + Math.min(0, s.first ?? 0) < 0) return list;
      for (let f = start; f < all; f += s.gap) {
        const p = along(s.legs, f);
        if (!p) continue;
        const l = LINES.find(q => q.id === s.legs[p.leg].cable)!, end = Math.min(p.done, l.long - p.done) - 0.02;
        busy.add(l.id);
        if (end > 0) list.push(...p.at, Math.min(1, end / 0.05) * thick * (1 - back(l.id)), ...p.to);
      }
      return list;
    });
    const lamps = CABLES.flatMap(({ id, a, b }) => {
      const on = this.live.get(id)! < 0.5 ? 0 : 1, dim = 1 - back(id) * 0.85, blink = dim * (busy.has(id) && Math.sin(this.far * 34) < 0 ? 0.15 : 1);
      return on ? [a, b].flatMap(([d, n]) => { const { at: [x, y, z], up } = port(d, n), v = y + (up ? 0.0066 : -0.0066); return [x - 0.0062, v, z + 0.0012, 0.2, 0.95, 0.42, dim, x + 0.0062, v, z + 0.0012, 1, 0.66, 0.15, blink]; }) : [];
    });
    const drawn: Drawn[] = [
      { part: 'racks', pale },
      ...LINES.map(l => ({ part: l.id, solid: this.live.get(l.id)!, size: l.id === 'R2-R5' ? this.carried * 1.06 - 0.03 : -1, pale: -back(l.id) * BACK })),
      { part: 'ring', places: this.rings, count: RINGS.length, pale },
      { part: 'hook', places: this.hooks, count: HOOKS.length, pale },
      { part: 'floor', pale: pale * 0.6 },
      { part: 'plate', places: new Float32Array([...plates, ...cards]), count: (plates.length + cards.length) / 15, pale },
      ...(beads.length ? [{ part: 'bead', places: new Float32Array(beads), count: beads.length / 7 }] : []),
      { part: 'lamp', places: new Float32Array(lamps), count: lamps.length / 7 },
    ];
    this.stage.paint(drawn);
  }

  /** Which leg of its way the first packet is on, or was on last while it is inside a device; none when it rests. */
  get leg() { const s = this.pose.streams[0]; return s ? this.legAt(this.far % s.gap) : -1; }
  private legAt(far: number) {
    const s = this.pose.streams[0];
    let rest = far;
    for (let i = 0; i < s.legs.length; i++) { rest -= length([s.legs[i]]) + INSIDE; if (rest < 0) return i; }
    return -1;
  }

  /** Turned by hand, in degrees. It stays so until the page shows something else. */
  turn(by: number) { this.spin = Math.max(-26, Math.min(40, this.spin + by)); this.changed = true; }

  /** Fewer pixels, for a screen that cannot keep up. */
  coarser() { if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio * 0.75); this.resize(...this.size, this.ratio); } }

  /** Where the first packet is, for the test. */
  get packet() { const s = this.pose.streams[0]; return s ? along(s.legs, this.far % s.gap)?.at ?? null : null; }
  /** What the picture has in it, for the test. */
  get told() {
    const { pose } = this;
    return { cards: [...this.cards.values()].filter(c => c.there > 0.99).map(c => key(c.card)), leads: [...this.lead].filter(([, k]) => k > 0.5).map(([d]) => d), dead: [...this.live].filter(([, k]) => k < 0.5).map(([c]) => c), found: this.found, pale: this.pale, visited: this.visited, kept: [...this.lit].filter(([, k]) => k > 0.99).map(([k]) => k), carried: this.carried > 0.99, joined: this.joined > 0.99, streams: pose.streams.length, far: this.far, turned: this.look[6] };
  }

  destroy() { this.stage.destroy(); }

  /** How far the rest steps back. */
  private get back() { return this.found ? 1 : this.pose.kept ? 0.82 : 0; }
  /** How much of a device or a cable stays while something is pointed at: all of that and its cables, and most of what they lead to. */
  private kept(k: Device | Cable) {
    const { found } = this, id = found?.cable, d = found?.device;
    if (id) { const c = CABLES.find(q => q.id === id)!; return k === id || k === c.a[0] || k === c.b[0] ? 1 : 0; }
    if (!d) return !this.pose.kept || this.pose.kept.includes(k) ? 1 : 0;
    return k === d ? 1 : joins(d).some(j => j.cable === k) ? 1 : joins(d).some(j => j.to === k) ? 0.62 : 0;
  }
  /** Whether the camera goes with the packet: only where the racks are too small to read. */
  private get follows() { return this.small && !this.visited && !!this.pose.follow && !!this.pose.streams.length; }
  /** What the camera should see, for where the packet will be `ahead` metres on. */
  private sight(ahead = 0): View {
    const { view, near: closer, streams } = this.pose;
    if (this.visited) return spot(this.visited, this.small);
    if (!this.follows) return this.small ? closer ?? view : view;
    // When it has arrived, the camera goes back to where the next one will leave from.
    const s = streams[0], gone = this.far % s.gap, all = length(s.legs), far = gone > all + 0.3 ? 0 : Math.min(gone + ahead, all - 0.001), p = along(s.legs, far), leg = Math.max(0, this.legAt(far)), l = s.legs[leg], end = LINES.find(q => q.id === l.cable)!, [x, y] = p?.at ?? end.points[l.back ? 0 : end.points.length - 1];
    const cx = Math.max(-0.62, Math.min(0.72, x)), cy = Math.max(0.28, Math.min(1.68, y));
    return { from: [cx - 0.37, cy - 0.27, VIEWS.r6.from[2]], to: [cx + 0.37, cy + 0.27, VIEWS.r6.to[2]], turn: -7, down: 4 };
  }
  private flat({ from, to, turn, down }: View) { return [...from, ...to, Math.max(-40, Math.min(40, turn + this.spin)), down, to[0] - from[0] > 2 ? this.under : 0]; }
  /** 0 is dead, 1 is as it should be, 2 is where the fault is. */
  private alive(id: Cable) { return this.pose.bad === id ? 2 : this.pose.dead.includes(id) ? 0 : 1; }
  private aim() {
    const [a, b, c, d, e, f, turn, down, under] = this.look;
    // From further away for more of it, so that it is always seen as by somebody who stands there.
    this.stage.aim({ from: [a, b, c], to: [d, e, f], turn, down, under, away: Math.max(2.8, 3.5 * Math.max(d - a, e - b)) });
  }
  private slot(by: Board, card: Card) { const { cards } = this.pose; return cards?.by === by ? cards.list.findIndex(c => key(c) === key(card)) : -1; }
  /** Labels that are new in this picture. */
  private deal() {
    const { cards } = this.pose;
    cards?.list.forEach((card, i) => { const k = `${cards.by} ${key(card)}`; if (!this.cards.has(k)) this.cards.set(k, { by: cards.by, card, there: 0, slot: i, wait: i * 0.02 }); });
  }
}
