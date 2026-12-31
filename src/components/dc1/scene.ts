/*
  The four racks, drawn: a baked model of the equipment, and on it what changes, which is
  the cables, their lamps, the pings, the name plates and what is said beside them. It is
  given a run and a moment in it, and shows that.
*/

import { Stage, type Drawn, type Mesh, type Vec } from '@/components/project/stage';
import { BEAD, HEAD, INK, LAMP, LAMP_FILL, ORANGE, PLATE, QUAD, RACK, bead, plate, read, tube } from '@/components/project/gear';
import { ALL, DEVICES, FRONT, INSIDE, LINES, PLACED, PLATES, PLUG, SIDE, TRAY, WIRE, along, ends, length, line, stretch, type Kind, type View } from './racks';
import { LINKS, MOVED, cablesOf, there, type Cable, type Device } from './network';
import { answered, through, way, type Drill } from './drills';

const PAPER: Vec = [0.95, 0.95, 0.93];
const COLOUR: Record<Kind, Vec> = { one: [0.12, 0.29, 0.86], two: [0.93, 0.68, 0.08], pair: [0.1, 0.52, 0.5], wall: [0.2, 0.52, 0.3], host: [0.9, 0.9, 0.88], outside: [0.6, 0.63, 0.65] };
/** The page the racks stand on, and how far what is not pointed at goes back into it. */
const PAGE: Vec = [0.875, 0.882, 0.886], BACK = 0.76;
/** Metres in a second, between two pings, and how wide the racks have to be for their names to be read. */
const SPEED = 1.5, GAP = 1.3, READ = 1180;

/** `uSolid` is 0 when it is dead, 1 as it should be and 2 where the fault is. */
const CABLE = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNormal; layout(location = 2) in vec4 aColour; layout(location = 3) in float aFar; ${HEAD}
void main() {
  vec3 c = mix(mix(vec3(0.24, 0.25, 0.26), aColour.rgb, min(uSolid, 1.0)), vec3(${ORANGE.join()}), max(uSolid - 1.0, 0.0));
  vAt = aAt; vNormal = aNormal; vColour = vec4(mix(c, aColour.rgb, aColour.a), 1.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0);
}`;
const FLOOR = `layout(location = 0) in vec2 aAt; ${HEAD} out vec3 vPrint;
void main() { vAt = vec3(aAt.x, 0.0, aAt.y); vPrint = vec3(0.0); vNormal = vec3(0.0); vColour = vec4(0.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;
/** The shadow of the racks: close under the feet and the bar between them, and a wide soft one of all that hangs above. */
const FLOOR_FILL = `float a = 0.0; vec4 xs = vec4(${Object.values(SIDE).map(v => v.toFixed(3)).join()});
  for (int k = 0; k < 4; k++) {
    vec2 p = vAt.xz - vec2(xs[k], 0.258), q = vec2(abs(p.x) - 0.35, p.y);
    vec2 foot = smoothstep(vec2(-1.0), vec2(1.0), (vec2(0.036, 0.25) - abs(q)) / 0.022), bar = smoothstep(vec2(-1.0), vec2(1.0), (vec2(0.38, 0.062) - abs(p)) / 0.05), far = smoothstep(vec2(-1.0), vec2(1.0), (vec2(0.36, 0.17) - abs(p - vec2(0.05, -0.13))) / 0.2);
    a += foot.x * foot.y * 0.4 + bar.x * bar.y * 0.3 + far.x * far.y * 0.2;
  }
  colour = vec4(0.05, 0.06, 0.07, 1.0) * min(a, 0.62);`;

export interface Model { mesh: Mesh; image: ImageBitmap }
/** Fetched and decoded away from the page. `fine` is for a screen that can show it. */
export async function load(fine: boolean, given: AbortSignal): Promise<Model> {
  const get = async (path: string) => { const r = await fetch(path, { signal: given }); if (!r.ok) throw new Error(path); return r; };
  const [mesh, image] = await Promise.all([get('/projects/dc1/racks.bin').then(r => r.arrayBuffer()).then(read), get(fine ? '/projects/dc1/racks-4096.webp' : '/projects/dc1/racks-2048.webp').then(r => r.blob()).then(b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))]);
  return { mesh, image };
}

type Rect = [number, number, number, number];
const WIDTH = 1024, HEIGHT = 1024, SILENT = 'no answer', TAG: [number, number] = [0.072, 0.0215];
/** Every word there is, once, in one picture. */
function words() {
  const canvas = document.createElement('canvas'), at = new Map<string, Rect>();
  canvas.width = WIDTH; canvas.height = HEIGHT;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D & { fontStretch?: string };
  g.fillStyle = '#fff'; g.textBaseline = 'middle';
  let x = 0, y = 0;
  const place = (name: string, [w, h]: [number, number], write: (w: number, h: number) => void) => {
    const tall = 72, wide = Math.round((w / h) * tall);
    if (x + wide > WIDTH) { x = 0; y += tall; }
    g.save(); g.beginPath(); g.rect(x, y, wide, tall); g.clip(); g.translate(x, y); write(wide, tall); g.restore();
    at.set(name, [(x + 0.5) / WIDTH, (y + 0.5) / HEIGHT, (x + wide - 0.5) / WIDTH, (y + tall - 0.5) / HEIGHT]); x += wide;
  };
  const say = (text: string, px: number, weight: number, at: number, align: CanvasTextAlign, tall: number) => { g.font = `${weight} ${px}px "Archivo Variable", "Helvetica Neue", Arial, sans-serif`; g.fontStretch = 'semi-expanded'; g.textAlign = align; g.fillText(text, at, tall / 2 + px * 0.05); };
  for (const { d, half } of PLATES) {
    place(d, half, (w, h) => say(d, 47, 680, w / 2, 'center', h));
    if (d.startsWith('CORE')) place(`${d} off`, half, (w, h) => say(`${d} off`, 42, 700, w / 2, 'center', h));
  }
  place(SILENT, TAG, (w, h) => say(SILENT, 41, 660, w / 2, 'center', h));
  return { canvas, at };
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.0015;
export interface Found { device?: Device; cable?: Cable; /** A row of the run. */ row?: string }
const EVERY: string[] = [...DEVICES, ...LINES.map(l => l.id)];

export class Scene {
  drill: Drill;
  /** Where in the run it is, in the simulator's seconds. */
  t = 0;
  changed = true;
  size: [number, number] = [0, 0];
  private stage: Stage;
  private words!: ReturnType<typeof words>;
  private look: number[] = [];
  private speed: number[] = [];
  private far = 0;
  private live = new Map<Cable, number>();
  private new = 0;
  private found: Found | null = null;
  private visited: Device | null = null;
  private pale = 0;
  private lit = new Map<string, number>();
  private ratio = 2;
  /** The middle of what a narrow picture shows, once somebody has moved it; and how far a wide one is turned, in degrees. */
  private pan: number | null = null;
  private spin = 0;

  /** Throws where there is no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, first: Drill, model: Mesh) {
    this.drill = first;
    this.stage = new Stage(canvas, { ...ALL, away: 9.5, deep: 2.2, reach: 2.3, shade: 2048, soft: 0.5, paper: PAGE, across: [0.356, 0.327, FRONT - 0.0036], lit: DEVICES.length, lift: 0.002, sun: [-0.42, 0.62, 1], floorless: true }, {
      floor: { points: new Float32Array([-2.6, -0.6, 2.6, -0.6, -2.6, 0.8, 2.6, 0.8]), index: new Uint16Array([0, 2, 1, 1, 2, 3]), vertex: FLOOR, corner: [2], fill: FLOOR_FILL },
      racks: { ...model, vertex: RACK, corner: [3, 3], painted: true },
      ...Object.fromEntries(LINES.map(l => [l.id, { ...tube({ ...l, colour: COLOUR[l.kind], ends: ends(l.id), wire: WIRE, plug: PLUG }), vertex: CABLE, corner: [3, 3, 4, 1] }])),
      plate: { ...plate(0.0045, 0.0009), vertex: PLATE, corner: [3, 3, 3], place: [3, 4, 4, 4], most: PLATES.length + 8, printed: true },
      bead: { ...bead(), vertex: BEAD, corner: [3, 3], place: [4, 3], most: 220 },
      lamp: { ...QUAD, vertex: LAMP, corner: [2], place: [3, 4], most: LINES.length * 4, fill: LAMP_FILL },
    });
    this.write();
    // Again in the site's own letters, once they are here.
    void document.fonts?.load('650 36px "Archivo Variable"').then(() => { if (this.stage.ready) this.write(); }).catch(() => {});
    this.settle();
  }

  private write() { this.words = words(); this.stage.print(this.words.canvas); this.changed = true; }
  picture(image: ImageBitmap) { return this.stage.picture(image); }
  set onLost(told: () => void) { this.stage.onLost = told; }
  get frames() { return this.stage.frames; }
  at(p: Vec) { return this.stage.at(p); }
  /** Not all of the racks are in the picture: it is moved along them by hand. */
  get narrow() { return this.size[0] < READ; }

  resize(width: number, height: number, ratio: number) {
    this.ratio = Math.min(this.ratio, ratio); this.size = [width, height];
    if (this.stage.resize(width, height, this.ratio)) { this.look = this.flat(this.sight()); this.speed = this.look.map(() => 0); this.aim(); this.changed = true; }
  }

  show(drill: Drill) { if (drill !== this.drill) { const moved = (drill.design === 1) !== (this.drill.design === 1); this.drill = drill; this.pan = null; this.t = 0; if (moved) this.new = 1; } this.changed = true; }
  set moment(t: number) { if (t !== this.t) { this.t = t; this.changed = true; } }
  point(found: Found | null) { this.found = found; this.changed = true; }
  visit(d: Device | null) { if (d !== this.visited) { this.visited = d; this.spin = 0; this.changed = true; } }
  /** Taken by hand: a wide picture turns, a narrow one goes along the racks. In pixels. */
  drag(by: number) {
    if (this.narrow && !this.visited) this.pan = (this.pan ?? this.middle) + by / this.stage.scale; else this.spin = Math.max(-24, Math.min(24, this.spin + by * 0.1));
    this.changed = true;
  }

  /** What is at a place in the picture. A finger is wider than a cable, so for one the devices come first. */
  pick(x: number, y: number, finger = false): Found | null {
    let cable: Cable | null = null, best = finger ? 12 : 6;
    for (const l of LINES) if (there(l.id, this.drill.design)) l.points.map(p => this.stage.at(p)).forEach((b, i, all) => {
      if (!i) return;
      const a = all[i - 1], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(a.x + dx * t - x, a.y + dy * t - y);
      if (d < best) { best = d; cable = l.id; }
    });
    const device = DEVICES.find(d => { const { left, right, top, bottom } = this.place(d); return x >= left && x <= right && y >= top - 4 && y <= bottom + 4; });
    return cable && !(finger && device) ? { cable } : device ? { device } : null;
  }
  /** Where a device is in the picture. */
  place(d: Device) { const { x, y, h } = PLACED[d], q = [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => this.stage.at([x + a * 0.353, y + (b * h) / 2, FRONT])), xs = q.map(p => p.x), ys = q.map(p => p.y); return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) }; }

  /** Everything where it is going, at once. */
  settle() {
    this.look = this.flat(this.sight()); this.speed = this.look.map(() => 0); this.aim();
    for (const l of LINES) this.live.set(l.id, this.alive(l.id));
    this.pale = this.found ? 1 : 0; for (const k of EVERY) this.lit.set(k, this.kept(k));
    this.new = 0; this.changed = true;
  }

  /** `ms` later. True while something other than the pings is still on its way. */
  step(ms: number, going: boolean): boolean {
    const dt = Math.min(ms, 50) / 1000, W = 5, want = this.flat(this.sight());
    let busy = false;
    const to = (now: number, want: number, rate: number) => { const next = now + (want - now) * (1 - Math.exp(-rate * dt)); if (near(next, want)) return want; busy = true; return next; };
    if (going) { this.far += dt * SPEED; this.changed = true; }
    // As a spring that does not swing: it starts and stops gently, and can be sent elsewhere on the way.
    this.look = this.look.map((x, i) => {
      let v = this.speed[i], p = x;
      for (let k = 0; k < 4; k++) { const h = dt / 4; v += (W * W * (want[i] - p) - 2 * W * v) * h; p += v * h; }
      const close = i < 6 ? 0.0006 : 0.03;
      if (Math.abs(want[i] - p) < close && Math.abs(v) < close * 10) { this.speed[i] = 0; return want[i]; }
      busy = true; this.speed[i] = v; return p;
    });
    if (busy) this.aim();
    for (const l of LINES) this.live.set(l.id, to(this.live.get(l.id)!, this.alive(l.id), 10));
    this.pale = to(this.pale, this.found ? 1 : 0, 11);
    if (this.new > 0) { this.new = Math.max(0, this.new - dt / 2.4); busy = true; }
    if (this.found) for (const k of EVERY) this.lit.set(k, to(this.lit.get(k) ?? 0, this.kept(k), 14));
    this.changed ||= busy;
    return busy;
  }

  paint() {
    if (!this.stage.ready) return;
    this.changed = false;
    const { drill, t } = this, down = t >= drill.fault, word = (name: string): Rect => this.words.at.get(name) ?? [0, 0, 0, 0];
    const silent = new Set(drill.rows.filter(r => answered(r, t) === false).map(r => r.from));
    const plates = PLATES.flatMap(({ d, at, half }) => { const off = down && drill.broken === d, c = off ? ORANGE : INK; return [...at, ...half, 0.0045, off ? 1 : 0, ...c, 1, ...word(off ? `${d} off` : d)]; });
    for (const { d, at: [x, y, z], half } of PLATES) if (silent.has(d)) plates.push(x - half[0] + TAG[0], y + half[1] + TAG[1] + 0.0015, z + 0.001, ...TAG, 0.0045, 1, ...ORANGE, 1, ...word(SILENT));
    const back = (id: string) => this.pale * (1 - (this.lit.get(id) ?? 0)), pale = this.pale * BACK;
    DEVICES.forEach((d, i) => this.stage.lit.set([PLACED[d].x, PLACED[d].y, PLACED[d].h / 2 + 0.001, this.lit.get(d) ?? 0], i * 4));

    // A row whose pings are being answered is a stream of them, there and back. One that is not has none.
    const thick = 0.0055 + 1.75 / this.stage.scale, busy = new Set<Cable>(), beads: number[] = [];
    drill.rows.forEach((row, n) => {
      if (!answered(row, t) || (this.found?.row && this.found.row !== row.id)) return;
      const { out, back: home } = way(row, drill, t);
      if (!home) return;
      const legs = [...out, ...home], all = length(legs) + INSIDE;
      for (let f = (this.far + n * 0.37) % GAP; f < all; f += GAP) {
        const p = along(legs, f);
        if (!p) continue;
        const id = legs[p.leg].cable, room = p.clear - 0.02;
        busy.add(id);
        // Two that go opposite ways, or belong to two rows, are side by side on a cable.
        if (room > 0) beads.push(...p.at, Math.min(1, room / 0.05) * thick * (this.found?.row ? 1 : 1 - back(id)), ...p.to);
      }
    });
    const lamps = LINES.flatMap(({ id }) => {
      if (!there(id, drill.design) || this.live.get(id)! !== 1 && this.alive(id) !== 1) return [];
      const dim = 1 - back(id) * 0.85, blink = dim * (busy.has(id) && Math.sin(this.far * 30) < 0 ? 0.15 : 1);
      return ends(id).flatMap(({ at: [x, y, z], up }) => { const v = y + (up ? 0.0066 : -0.0066); return [x - 0.0062, v, z + 0.0012, 0.2, 0.95, 0.42, dim, x + 0.0062, v, z + 0.0012, 1, 0.66, 0.15, blink]; });
    });
    const fresh = this.new > 0 && drill.design !== 1 ? MOVED.now : this.new > 0 ? MOVED.first : [];
    const drawn: Drawn[] = [
      { part: 'racks', pale },
      ...LINES.filter(l => there(l.id, drill.design)).map(l => ({ part: l.id, solid: Math.max(this.live.get(l.id)!, fresh.some(f => f === l.id) ? 1 + Math.min(1, this.new * 2.4) : 0), pale: -back(l.id) * BACK })),
      { part: 'floor', pale: pale * 0.6 },
      { part: 'plate', places: new Float32Array(plates), count: plates.length / 15, pale },
      ...(beads.length ? [{ part: 'bead', places: new Float32Array(beads.slice(0, 220 * 7)), count: Math.min(220, beads.length / 7) }] : []),
      ...(lamps.length ? [{ part: 'lamp', places: new Float32Array(lamps), count: lamps.length / 7 }] : []),
    ];
    this.stage.paint(drawn);
    this.shown = { beads: beads.length / 7, lamps: lamps.length / 14, silent: [...silent], busy: [...busy], off: down ? drill.broken : null };
  }
  private shown: { beads: number; lamps: number; silent: string[]; busy: string[]; off: string | null } = { beads: 0, lamps: 0, silent: [], busy: [], off: null };
  /** What the picture has in it, for the test. */
  get told() { return { ...this.shown, drill: this.drill.id, t: this.t, dead: LINES.filter(l => there(l.id, this.drill.design) && this.alive(l.id) !== 1).map(l => l.id), cables: LINES.filter(l => there(l.id, this.drill.design)).map(l => l.id), found: this.found, visited: this.visited, kept: [...this.lit].filter(([, k]) => k > 0.99).map(([k]) => k), pale: this.pale, scale: this.stage.scale, look: this.look }; }

  /** Fewer pixels, for a screen that cannot keep up. */
  coarser() { if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio * 0.75); this.resize(...this.size, this.ratio); } }
  destroy() { this.stage.destroy(); }

  /** How much of something stays while something is pointed at. */
  private kept(k: string): number {
    const { found, drill } = this;
    if (!found) return 1;
    if (found.cable) { const l = LINKS.find(q => q.id === found.cable)!; return k === l.id || k === l.a || k === l.b ? 1 : 0; }
    if (found.row) {
      const row = drill.rows.find(r => r.id === found.row)!, { devices, cables } = through(row, drill, this.t);
      return cables.includes(k) || devices.includes(k as Device) || LINKS.some(l => cables.includes(l.id) && (l.a === k || l.b === k)) ? 1 : 0;
    }
    const own = cablesOf(found.device!, drill.design);
    return k === found.device || own.some(l => l.id === k) ? 1 : own.some(l => l.a === k || l.b === k) ? 0.6 : 0;
  }
  /** 0 is dead, 1 is as it should be, 2 is where the fault is. */
  private alive(id: Cable) {
    const { drill, t } = this;
    if (t < drill.fault) return 1;
    if (drill.broken === id) return 2;
    const l = LINKS.find(q => q.id === id)!;
    return l.a === drill.broken || l.b === drill.broken ? 0 : 1;
  }
  /** Where a narrow picture looks if nobody has moved it: at the fault. */
  private get middle() {
    const { broken } = this.drill;
    if (broken in PLACED) return PLACED[broken as Device].x;
    return broken === 'L11' ? -0.1 : broken === 'L5' ? 0.1 : line(broken).points[0][0];
  }
  private sight(): View {
    const [w, h] = this.size;
    if (this.visited) { const { x, y } = PLACED[this.visited], wide = 0.92, high = w ? (wide * h) / w : 0.4, c = Math.min(TRAY.y + 0.12 - high / 2, Math.max(high / 2 - 0.02, y)); return { from: [x - wide / 2, c - high / 2, FRONT - 0.06], to: [x + wide / 2, c + high / 2, FRONT + 0.06], turn: -4, down: 4 }; }
    if (!this.narrow || !w) return ALL;
    // As close as the names need, but never closer than the height allows. A chosen row is seen from end to end.
    const close = Math.max((w * 4.15) / READ, Math.min(4.15, (w / h) * 1.05)), row = this.found?.row && this.drill.rows.find(r => r.id === this.found?.row);
    if (row) {
      const { devices, cables } = through(row, this.drill, this.t), xs = [...devices, ...LINKS.filter(l => cables.includes(l.id)).flatMap(l => [l.a, l.b])].map(d => PLACED[d].x), lo = Math.min(...xs) - 0.5, hi = Math.max(...xs) + 0.5, wide = Math.max(close, hi - lo);
      return stretch((lo + hi) / 2, wide, (wide * h) / w);
    }
    const v = stretch(this.pan ?? this.middle, close, (close * h) / w);
    if (this.pan !== null) this.pan = (v.from[0] + v.to[0]) / 2;
    return v;
  }
  private flat({ from, to, turn, down }: View) { return [...from, ...to, turn + this.spin, down]; }
  private aim() {
    const [a, b, c, d, e, f, turn, down] = this.look;
    this.stage.aim({ from: [a, b, c], to: [d, e, f], turn, down, away: Math.max(3.4, 2.3 * (d - a)) });
  }
}
