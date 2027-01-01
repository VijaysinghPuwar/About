/*
  The tape machine: a story on a reel, the gate it goes through, the loop that is already on the
  phone, the phone itself with the app on it, and the reel with what has been heard. It is given a
  moment of a recording and shows that. Where the tape goes is worked out in `tape.ts`.
*/

import { Stage, type Mesh, type Vec, type Drawn } from '@/components/project/stage';
import { Build, HEAD, PLATE, plate } from '@/components/project/gear';
import type { Sign } from './replay';
import { BENCH, FLANGE, HUB, LAYOUT, ROLL, WIDE, path, wound, type Place } from './tape';

/** What there is to show. Minutes of story; `ticket` is the minutes left on it, or null for none. */
export interface Moment { stored: number; held: number; heard: number; ticket: number | null; gate: number; spare: number; link: number; sign: Sign; pop: number; screen: number; strip: number }
export type Thing = 'storage' | 'gate' | 'loop' | 'phone' | 'heard';

const STEEL: Vec = [0.2, 0.215, 0.23], DARK: Vec = [0.085, 0.095, 0.105], ALU: Vec = [0.83, 0.85, 0.86], PAPER: Vec = [1.17, 1.16, 1.12], PANEL: Vec = [0.93, 0.94, 0.94], WHITE: Vec = [1.15, 1.15, 1.13], ORANGE: Vec = [1.2, 0.41, 0.12], GREY: Vec = [0.55, 0.57, 0.58], INK: Vec = [0.11, 0.115, 0.12];
const COLOUR = { stored: GREY, held: ORANGE, heard: INK };

/** A length of tape between two corners of its way. */
const STRIP = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec4 iEnds; layout(location = 2) in vec4 iOut; layout(location = 3) in vec4 iColour; ${HEAD}
void main() {
  vec2 n = mix(iOut.xy, iOut.zw, aAt.x); vec2 p = mix(iEnds.xy, iEnds.zw, aAt.x) + n * aAt.y * 0.0011;
  vAt = vec3(p, aAt.z * ${(WIDE / 2).toFixed(4)}); vNormal = abs(aAt.y) > 1.5 ? vec3(0.0, 0.0, 1.0) : vec3(n * aAt.y, 0.0); vColour = vec4(iColour.rgb, 1.0); vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0);
}`;
const strip = (): Mesh => ({ points: new Float32Array([0, 1, 1, 1, 1, 1, 0, 1, -1, 1, 1, -1, 0, -1, 1, 1, -1, 1, 0, -1, -1, 1, -1, -1]), index: new Uint16Array([0, 1, 2, 2, 1, 3, 5, 4, 7, 7, 4, 6, 4, 5, 0, 0, 5, 1]) });

/** Anything round that faces the viewer: its middle, how wide, how deep, and how far it has turned. */
const ROUND = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNormal; layout(location = 2) in vec3 iAt; layout(location = 3) in vec3 iSize; layout(location = 4) in vec4 iColour; ${HEAD}
void main() {
  float c = cos(iSize.z), s = sin(iSize.z); mat2 turn = mat2(c, s, -s, c);
  vAt = iAt + vec3(turn * aAt.xy * iSize.x, aAt.z * iSize.y); vNormal = vec3(turn * aNormal.xy, aNormal.z); vColour = iColour; vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0);
}`;
/** Turned on a lathe: rings from the back to the front, given as how far out, how far forward, and the way it faces. */
function lathe(rings: [number, number, number, number][], sides = 48): Mesh {
  const b = new Build(), at = rings.map(([r, z, out, on]) => { const first = b.points.length / 6; for (let i = 0; i < sides; i++) { const a = -(i / sides) * Math.PI * 2; b.add([Math.cos(a) * r, Math.sin(a) * r, z], [Math.cos(a) * out, Math.sin(a) * out, on], []); } return first; });
  for (let i = 0; i + 1 < at.length; i += 2) b.skin([at[i + 1], at[i]], sides);
  return b.mesh;
}
/** A disc whose edge is broken a little, so that it catches the light. */
const disc = () => lathe([[1, -1, 1, 0], [1, 0.86, 1, 0], [1, 0.86, 0.7, 0.7], [0.97, 1, 0.3, 0.95], [0.97, 1, 0, 1], [0, 1, 0, 1]]);
/** The side of a reel: a ring, three arms and a middle, with the tape to be seen between them. */
function flange(): Mesh {
  const points: number[] = [], index: number[] = [], IN = 0.36, OUT = 0.885, FULL = Math.PI * 2;
  const put = (r: number, a: number, z: number, n: Vec) => { points.push(Math.cos(a) * r, Math.sin(a) * r, z, ...n); return points.length / 6 - 1; };
  type P = [number, number];
  /** Rows of places, joined into a face; each row goes round the way the hands of a clock do not. */
  const face = (rows: P[][]) => { const at = rows.map(row => row.map(([r, a]) => put(r, a, 1, [0, 0, 1]))); for (let i = 1; i < at.length; i++) for (let k = 1; k < at[i].length; k++) index.push(at[i - 1][k - 1], at[i][k - 1], at[i - 1][k], at[i - 1][k], at[i][k - 1], at[i][k]); };
  /** The thickness under an edge, that faces to the left of the way it goes. */
  const wall = (edge: P[], flip = 1) => {
    const xy = edge.map(([r, a]) => [Math.cos(a) * r, Math.sin(a) * r]);
    const at = edge.map((q, i) => { const e = xy[Math.max(0, i - 1)], f = xy[Math.min(xy.length - 1, i + 1)], l = Math.hypot(f[0] - e[0], f[1] - e[1]) || 1, n: Vec = [flip * (f[1] - e[1]) / l, flip * -(f[0] - e[0]) / l, 0]; return [put(...q, 1, n), put(...q, -1, n)]; });
    for (let i = 1; i < at.length; i++) { const [a, b] = [at[i - 1], at[i]]; if (flip > 0) index.push(a[0], a[1], b[0], b[0], a[1], b[1]); else index.push(a[0], b[0], a[1], b[0], b[1], a[1]); }
  };
  const ring = (r: number, n = 96): P[] => Array.from({ length: n + 1 }, (_, i) => [r, (i / n) * FULL]);
  face([ring(0.12), ring(IN)]); face([ring(OUT), ring(1)]);
  wall(ring(1)); wall(ring(OUT), -1); wall(ring(IN));
  // An arm is wide where it joins, at both ends.
  const STEPS = 18, wide = (r: number) => (0.062 + 0.075 * ((OUT - r) / (OUT - IN)) ** 3 + 0.05 * ((r - IN) / (OUT - IN)) ** 6) / r;
  for (let k = 0; k < 3; k++) {
    const m = Math.PI / 2 + (k * FULL) / 3, rs = Array.from({ length: STEPS + 1 }, (_, i) => IN - 0.004 + ((OUT - IN + 0.008) * i) / STEPS);
    face(rs.map(r => [-1, 0, 1].map((side): P => [r, m + side * wide(r)])));
    wall(rs.map((r): P => [r, m - wide(r)])); wall(rs.map((r): P => [r, m + wide(r)]), -1);
  }
  return { points: new Float32Array(points), index: new Uint16Array(index) };
}

/** The app's own screen: a part of the picture, light and all, in a frame with round corners. */
const SCREEN = `layout(location = 0) in vec3 aCorner; layout(location = 1) in vec3 aOut; layout(location = 2) in vec3 aNormal; layout(location = 3) in vec4 iAt; layout(location = 4) in vec4 iFrom; layout(location = 5) in float iRound; ${HEAD} out vec3 vPrint;
void main() {
  vec2 h = vec2(iAt.w, iFrom.w), p = mix(sign(aCorner.xy) * h, aCorner.xy * h + aOut.xy, iRound); vAt = iAt.xyz + vec3(p, 0.0); vPrint = vec3(iFrom.xy + vec2(0.5 + 0.5 * p.x / h.x, 0.5 - 0.5 * p.y / h.y) * vec2(${'CELLW'}, iFrom.z), 0.25);
  vNormal = vec3(0.0); vColour = vec4(1.0); vEdge = 0.0; gl_Position = aNormal.z < 0.9 ? vec4(2.0, 2.0, 2.0, 1.0) : uView * vec4(vAt, 1.0);
}`;

/** The picture of the app: `cols` screens side by side in rows, and under them the strips with the time. */
export interface Sheet { width: number; height: number; cols: number; cell: [number, number]; strips: { top: number; high: number; from: number } }

type Rect = [number, number, number, number];
/** The scale has this many pixels to a minute. */
const PER = 24, NONE: Rect = [0, 0, 0, 0], SHEET = [1024, 1280] as const;
function words(narrow: boolean) {
  const canvas = document.createElement('canvas'), at = new Map<string, { rect: Rect; w: number; h: number }>();
  [canvas.width, canvas.height] = SHEET;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D & { fontStretch?: CanvasFontStretch };
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  let x = 0, y = 0, row = 0;
  const cell = (name: string, w: number, h: number, write: () => void) => { if (x + w > SHEET[0]) { x = 0; y += row; row = 0; } g.save(); g.translate(x, y); write(); g.restore(); at.set(name, { rect: [(x + 0.5) / SHEET[0], (y + 0.5) / SHEET[1], (x + w - 0.5) / SHEET[0], (y + h - 0.5) / SHEET[1]], w, h }); x += w; row = Math.max(row, h); };
  const font = (px: number, weight: number, wide: CanvasFontStretch = 'normal') => { g.font = `${weight} ${px}px "Archivo Variable", "Helvetica Neue", Arial, sans-serif`; g.fontStretch = wide; };
  const say = (name: string, text: string, px: number, weight = 650, wide: CanvasFontStretch = 'normal') => { font(px, weight, wide); const w = Math.ceil(g.measureText(text).width) + 8; cell(name, w, Math.ceil(px * 1.3), () => { font(px, weight, wide); g.textAlign = 'left'; g.fillText(text, 4, px * 0.98); }); };
  for (const [k, t] of [['storage', 'In storage'], ['gate', 'Ticket check'], ['loop', narrow ? 'On the phone' : 'Already on the phone'], ['heard', 'Heard']]) say(k, t, 46, 640);
  for (let n = 0; n <= 15; n++) say(`left ${n}`, String(n), 104, 740, 'expanded');
  say('min', 'min', 38, 640); say('ticket', 'Ticket', 38, 600);
  for (const [k, a, b] of [['off', 'No', 'connection'], ['down', 'Server', 'down'], ['spare', 'Backup', 'route']]) { say(`${k} 1`, a, 56, 700); say(`${k} 2`, b, 56, 700); }
  // The scale: a line for every minute, down the middle, where the loop is lowest.
  cell('scale', 200, 23.4 * PER, () => { font(34, 660); g.textAlign = 'center'; for (let n = 1; n <= 23; n++) if (n % 5) g.fillRect(80, n * PER - 1.5, 40, 3); else { g.fillRect(40, n * PER - 1.5, 26, 3); g.fillRect(134, n * PER - 1.5, 26, 3); g.fillText(String(n), 100, n * PER + 12); } });
  if (y + row > SHEET[1]) throw new Error('the words do not fit their sheet');
  return { canvas, at };
}

/** Room for so many of a kind. What is over is not drawn, so the test looks that nothing is. */
const MOST = { round: 32, plate: 64, tape: 120 };

export class Scene {
  private crowded = false;
  changed = true;
  /** Whether everything stands where the recording has it, with nothing on its way there. */
  still = true;
  size: [number, number] = [0, 0];
  place: Place = LAYOUT.wide;
  private stage: Stage;
  private print!: ReturnType<typeof words>;
  private now: Moment = { stored: 1, held: 0, heard: 0, ticket: null, gate: 1, spare: 0, link: 1, sign: '', pop: 1, screen: 0, strip: -1 };
  private ratio = 2;
  private narrow = false;
  private near: Thing | null = null;
  private close = 0;
  private pictured = false;

  /** Throws where there is no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, private whole: number, private sheet: Sheet) {
    const cell = (sheet.cell[0] / sheet.width).toFixed(6);
    this.stage = new Stage(canvas, { turn: 6, down: 10, away: 4.2, deep: 2, from: LAYOUT.wide.from, to: LAYOUT.wide.to, reach: 1.06, shade: 2048, soft: 0.7, lift: 0.002, sun: [-0.42, 1.05, 0.85] }, {
      plate: { ...plate(0.005, 0.0016), vertex: PLATE, corner: [3, 3, 3], place: [3, 4, 4, 4], most: MOST.plate, printed: true },
      body: { ...plate(0.03, 0.004), vertex: PLATE, corner: [3, 3, 3], place: [3, 4, 4, 4], most: 4, printed: true },
      round: { ...disc(), vertex: ROUND, corner: [3, 3], place: [3, 3, 4], most: MOST.round },
      reel: { ...flange(), vertex: ROUND, corner: [3, 3], place: [3, 3, 4], most: 4 },
      tape: { ...strip(), vertex: STRIP, corner: [3], place: [4, 4, 4], most: MOST.tape },
      screen: { ...plate(0.024, 0.0001), vertex: SCREEN.replace('CELLW', cell), corner: [3, 3, 3], place: [4, 4, 1], most: 2, painted: true },
    });
    this.write();
    void document.fonts?.load('700 36px "Archivo Variable"').then(() => { if (this.stage.ready) this.write(); }).catch(() => {});
  }
  private write() { this.print = words(this.narrow); this.stage.print(this.print.canvas); this.changed = true; }
  async pictures(image: ImageBitmap) { this.pictured = await this.stage.picture(image); this.changed = true; }
  set onLost(told: () => void) { this.stage.onLost = told; }
  get frames() { return this.stage.frames; }

  resize(width: number, height: number, ratio: number) {
    this.ratio = Math.min(this.ratio, ratio); this.size = [width, height];
    const narrow = height > width * 0.7;
    if (narrow !== this.narrow) { this.narrow = narrow; this.place = narrow ? LAYOUT.narrow : LAYOUT.wide; this.write(); }
    if (this.stage.resize(width, height, this.ratio)) this.changed = true;
    this.look();
  }
  show(m: Moment) { this.now = m; this.changed = true; }

  /** Goes up to a thing, or back. True while it is on its way. */
  go(to: Thing | null, ms: number): boolean {
    if (to && to !== this.near) { if (this.close < 0.02 || !this.near) this.near = to; else { this.close = Math.max(0, this.close - ms / 260); this.look(); return true; } }
    const want = to ? 1 : 0;
    if (this.close === want) return false;
    this.close = want > this.close ? Math.min(1, this.close + ms / 520) : Math.max(0, this.close - ms / 420);
    if (!this.close) this.near = null;
    this.look();
    return true;
  }
  private look() {
    // On the phone it goes to the app's player, at its foot: that is where the app says what is wrong.
    const { from, to, phone } = this.place, box = this.near === 'phone' ? [[phone.at[0] - phone.half[0], phone.at[1] - phone.half[1] - 0.01, 0], [phone.at[0] + phone.half[0], phone.at[1] - phone.half[1] * 0.18, 0.05]] as [Vec, Vec] : this.near && this.box(this.near), k = this.close * this.close * (3 - 2 * this.close);
    const mix = (a: Vec, b: Vec) => a.map((v, i) => v + (b[i] - v) * k) as Vec;
    this.stage.aim({ from: box ? mix(from, box[0]) : from, to: box ? mix(to, box[1]) : to, turn: 6 - 2 * k, down: 10 - 4 * k });
    this.changed = true;
  }
  /** Where a thing is, with a little room round it. */
  private box(t: Thing): [Vec, Vec] {
    const { supply, takeup, gate, rolls, phone, fall } = this.place, z = [-0.03, 0.03];
    const round = ([x, y]: [number, number], w: number, h: number): [Vec, Vec] => [[x - w, y - h, z[0]], [x + w, y + h, z[1]]];
    if (t === 'storage') return round(supply, FLANGE + 0.01, FLANGE + 0.03);
    if (t === 'heard') return round(takeup ?? phone.at, FLANGE + 0.01, FLANGE + 0.03);
    if (t === 'gate') return round([gate[0], gate[1] + (this.narrow ? -0.05 : 0.03)], 0.1, 0.105);
    if (t === 'phone') return round(phone.at, phone.half[0] + 0.012, phone.half[1] + 0.012);
    const mid = (rolls[1][0] + rolls[2][0]) / 2, high = fall * 24;
    return round([mid, rolls[1][1] - high / 2 + 0.01], (rolls[2][0] - rolls[1][0]) / 2 + 0.03, high / 2 + 0.03);
  }
  /** What is at a place in the picture, the phone first: it stands before the tape. */
  pick(x: number, y: number): Thing | null {
    for (const t of ['phone', 'gate', 'loop', 'storage', ...(this.place.takeup ? ['heard'] : [])] as Thing[]) { const q = this.spot(t); if (x >= q.left && x <= q.right && y >= q.top && y <= q.bottom) return t; }
    return null;
  }
  spot(t: Thing) { const [a, b] = this.box(t), q = [0, 1, 2, 3, 4, 5, 6, 7].map(i => this.stage.at([i & 1 ? a[0] : b[0], i & 2 ? a[1] : b[1], i & 4 ? a[2] : b[2]])); return { left: Math.min(...q.map(c => c.x)), right: Math.max(...q.map(c => c.x)), top: Math.min(...q.map(c => c.y)), bottom: Math.max(...q.map(c => c.y)) }; }

  paint() {
    if (!this.stage.ready) return;
    this.changed = false;
    const { now, place, whole, sheet } = this, { supply, takeup, rolls, gate, phone, fall } = place;
    const plates: number[] = [], text: number[] = [], bodies: number[] = [], rounds: number[] = [], reels: number[] = [], tape: number[] = [], screens: number[] = [];
    const block = (x: number, y: number, z: number, w: number, h: number, deep: number, colour: Vec, to = plates) => to.push(x, y, z - deep, w, h, deep, 0, ...colour, 1, ...NONE);
    /** Words of a height, on whatever is behind them. Lying on something, they are drawn after all of it. */
    const word = (name: string, x: number, y: number, z: number, high: number, ink: 'white' | 'ink', side: -1 | 0 | 1 = 0) => { const c = this.print.at.get(name); if (!c) return; const h = high / 2, w = h * c.w / c.h; text.push(x - side * w, y, z, w, h, 0.0001, ink === 'ink' ? 1 : 0, ...WHITE, -1, ...c.rect); };
    const round = (x: number, y: number, z: number, r: number, deep: number, colour: Vec, turn = 0, to = rounds) => to.push(x, y, z, r, deep, turn, ...colour, 1);
    const post = (x: number, up: number, z = -0.05, w = 0.0075) => block(x, up / 2 + BENCH / 2, z, w, up / 2 - BENCH / 2, 0.012, STEEL);

    // The bench, with a name under everything that stands on it.
    const [l, r] = place.bench;
    block((l + r) / 2, BENCH / 2, 0.055, (r - l) / 2, BENCH / 2, 0.13, STEEL);
    const mid = (rolls[1][0] + rolls[2][0]) / 2, size = this.narrow ? 0.029 : 0.0245;
    for (const [name, x] of [['storage', supply[0]], ['gate', gate[0]], ['loop', this.narrow ? mid + 0.012 : mid], ...(takeup ? [['heard', takeup[0]]] : [])] as [string, number][]) if (place.under && (name === 'storage' || name === 'heard')) word(name, x, supply[1] + FLANGE + 0.03, 0, 0.034, 'ink'); else word(name, x, BENCH / 2, 0.0556, size, 'white');
    // On a tape deck the reels hang on a bar over the rest.
    if (place.under && takeup) { post(0, supply[1], -0.075, 0.011); block(0, supply[1], -0.062, (takeup[0] - supply[0]) / 2, 0.011, 0.014, STEEL); }

    // The two reels: what is wound on them is what is left, and what has been heard.
    const wind = ([x, y]: [number, number], minutes: number, colour: Vec, way: number) => {
      const thick = wound(minutes, whole), turn = -(way * minutes) * 0.9 * (place.under ? -1 : 1);
      if (!place.under) post(x, y, -0.062, 0.012);
      round(x, y, 0, FLANGE, 0.0016, ALU, turn, reels); reels[reels.length - 8] = -WIDE / 2 - 0.004;
      if (minutes > 0.01) round(x, y, 0, thick, WIDE / 2, colour);
      round(x, y, 0, HUB * 0.98, WIDE / 2 + 0.0005, ALU);
      round(x, y, WIDE / 2 + 0.004, FLANGE, 0.0016, ALU, turn, reels);
      round(x, y, WIDE / 2 + 0.006, 0.021, 0.004, STEEL); round(x, y, WIDE / 2 + 0.011, 0.008, 0.003, ALU);
    };
    wind(supply, now.stored, GREY, -1);
    if (takeup) wind(takeup, now.heard, INK, 1);
    for (const [i, [x, y]] of rolls.entries()) if (takeup || i < 3) { post(x, y); round(x, y, -0.02, ROLL * 0.55, 0.03, STEEL); round(x, y, 0, ROLL - 0.0012, WIDE / 2 + 0.002, ALU); round(x, y, WIDE / 2 + 0.004, ROLL + 0.003, 0.002, ALU); round(x, y, WIDE / 2 + 0.007, 0.0045, 0.002, STEEL); }

    // The scale behind the loop: how many minutes of story hang there.
    const back = -0.046, top = rolls[1][1] + ROLL, long = fall * 23.4, half = (rolls[2][0] - rolls[1][0]) / 2 - 0.02;
    block(mid, top - long / 2, back, half, long / 2, 0.006, PANEL);
{ const c = this.print.at.get('scale')!; text.push(mid, top - long / 2, back + 0.0006, long / 2 * c.w / c.h, long / 2, 0.0001, 1, ...WHITE, -1, ...c.rect); }

    // Where the tape goes through: the ticket check, or a roller of the backup route. With the audio server gone neither stands.
    // The card on it says which, or why the tape is cut.
    const [gx, gy] = gate, up = now.gate, low = BENCH + 0.05, stands = low + (gy - low) * Math.max(up, now.spare), ty = stands + ROLL, big = Math.min(1, up * 3);
    post(gx, stands, -0.05, 0.012);
    if (big > 0.01) {
      block(gx, ty - 0.017 * big, WIDE / 2 + 0.008, 0.032 * big, 0.0125 * big, WIDE + 0.016, STEEL); block(gx, ty + 0.017 * big, WIDE / 2 + 0.008, 0.032 * big, 0.0125 * big, WIDE + 0.016, STEEL);
      block(gx, ty, -WIDE / 2 - 0.004, 0.032 * big, 0.012 * big, 0.006, DARK);
    }
    if (now.spare > 0.01) { const r = ROLL * now.spare; round(gx, stands, -0.02, r * 0.55, 0.03, STEEL); round(gx, stands, 0, r - 0.0012 * now.spare, WIDE / 2 + 0.002, ALU); round(gx, stands, WIDE / 2 + 0.004, r + 0.003 * now.spare, 0.002, ALU); round(gx, stands, WIDE / 2 + 0.007, 0.0045 * now.spare, 0.002, STEEL); }
    if (now.sign && now.pop > 0.01) {
      // Over the tape on a wide screen; on a tape deck the reels are there, so it hangs on the post.
      const high = Math.max(up, now.spare), front = place.under ? WIDE / 2 + 0.03 : 0.004, scale = (this.narrow ? 1.25 : 1) * now.pop;
      const middle = (h: number) => (place.under ? 0.15 + 0.215 * high : ty + 0.029 * big + 0.012 * now.spare + h);
      if (now.sign !== 'ticket') {
        const c = this.print.at.get(`${now.sign} 2`)!, w = Math.max(0.05, 0.014 * c.w / c.h + 0.009) * scale, h = 0.034 * scale, z = front, mid = middle(h), x = gx - w + 0.009 * scale;
        block(gx, mid, z, w, h, 0.0016, now.sign === 'spare' ? PAPER : ORANGE);
        word(`${now.sign} 1`, x, mid + 0.0135 * scale, z + 0.0004, 0.028 * scale, 'ink', -1);
        word(`${now.sign} 2`, x, mid - 0.0135 * scale, z + 0.0004, 0.028 * scale, 'ink', -1);
      } else if (now.ticket !== null) {
        const left = Math.max(0, Math.min(15, Math.ceil(now.ticket - 1e-6))), over = now.ticket <= 0;
        const k = scale, w = 0.058 * k, h = 0.04 * k, z = front, mid = middle(h), x = gx - w + 0.009 * k;
        block(gx, mid, z, w, h, 0.0016, over ? ORANGE : PAPER);
        word('ticket', x, mid + 0.0265 * k, z + 0.0004, 0.0195 * k, 'ink', -1);
        const c = this.print.at.get(`left ${left}`)!, high = 0.058 * k;
        word(`left ${left}`, x, mid - 0.009 * k, z + 0.0004, high, 'ink', -1);
        word('min', x + high * c.w / c.h + 0.0015, mid - 0.0165 * k, z + 0.0004, 0.0215 * k, 'ink', -1);
      }
    }

    // The tape. A connection that is down is a gap in it, between the gate and the loop.
    const way = path(place, wound(now.stored, whole), wound(now.heard, whole), now.held);
    for (let i = 0; i + 1 < way.length; i++) {
      const a = way[i], b = way[i + 1];
      const cut = a.part === 'stored' && b.part === 'held' ? now.link : 1;
      if (cut < 0.01) continue;
      tape.push(...a.at, a.at[0] + (b.at[0] - a.at[0]) * cut, a.at[1] + (b.at[1] - a.at[1]) * cut, ...a.out, ...b.out, ...COLOUR[a.part === 'stored' && b.part === 'held' ? 'stored' : b.part], 1);
    }

    // The phone, and the app on it as it was photographed at that moment.
    const [px, py] = phone.at, [pw, ph] = phone.half, pz = WIDE / 2 + 0.03, rim = pw * 0.045;
    block(px, py, pz, pw, ph, 0.016, DARK, bodies);
    block(px, BENCH + 0.004, pz + 0.009, pw * 0.7, 0.006, 0.05, ALU);
    if (this.pictured) {
      const { cols, cell, strips, width, height } = sheet, sw = pw - rim, sh = ph - rim, col = now.screen % cols, line = Math.floor(now.screen / cols);
      screens.push(px, py, pz + 0.0012, sw, col * cell[0] / width, line * cell[1] / height, cell[1] / height, sh, 1);
      if (now.strip >= 0) { const c = now.strip % cols, n = Math.floor(now.strip / cols), h = sh * strips.high / cell[1]; screens.push(px, py + sh - 2 * sh * strips.from / cell[1] - h, pz + 0.0018, sw, c * cell[0] / width, (strips.top + n * strips.high) / height, strips.high / height, h, 0); }
    }

    const f = (a: number[]) => new Float32Array(a), drawn: Drawn[] = [
      { part: 'plate', places: f([...plates, ...text]), count: (plates.length + text.length) / 15 },
      { part: 'body', places: f(bodies), count: bodies.length / 15 },
      { part: 'round', places: f(rounds), count: rounds.length / 10 },
      { part: 'reel', places: f(reels), count: reels.length / 10 },
      { part: 'tape', places: f(tape), count: tape.length / 12 },
      ...(screens.length ? [{ part: 'screen', places: f(screens), count: screens.length / 9 }] : []),
    ];
    this.crowded = drawn.some(d => d.count > (MOST[d.part as keyof typeof MOST] ?? 4));
    this.stage.paint(drawn);
  }
  /** What the picture has in it, for the test. */
  get told() { return { ...this.now, near: this.near, close: this.close, narrow: this.narrow, scale: this.stage.scale, pictured: this.pictured, crowded: this.crowded }; }
  coarser() { if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio * 0.75); this.resize(...this.size, this.ratio); } }
  destroy() { this.stage.destroy(); }
}
