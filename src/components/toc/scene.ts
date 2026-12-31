/*
  The sample book on a rail: pages that stand in a row, and the book they close into. Every
  page has the text on it that the app saved. It is given a save and a moment in it, and shows that.
*/

import { Stage, type Mesh, type Vec } from '@/components/project/stage';
import { HEAD } from '@/components/project/gear';
import { CHAPTERS, LAST, TITLE } from './save';
import { BOARD, GAP, LEAF, PAGE, RAIL, ROW, covers, pose, sight, slot, state, times, type Play, type Pose } from './row';

const PAPER: Vec = [1.17, 1.16, 1.125], CLOTH: Vec = [0.105, 0.13, 0.145], INK: Vec = [0.09, 0.1, 0.11], WHITE: Vec = [1.15, 1.15, 1.13], ORANGE: Vec = [1.22, 0.42, 0.13], STEEL: Vec = [0.2, 0.22, 0.235];
/** Closed, the edges of the chapters show as lines, a little darker than a page that stands alone. */
const tone = (thick: number, n: number) => { const t = (thick - PAGE[2]) / (LEAF - PAGE[2]) * (n % 2 ? 0.1 : 0.17); return PAPER.map(v => v * (1 - t)) as Vec; };
/** A box of any size, turned about its own middle, with words on its front if it has any. */
const BOX = `layout(location = 0) in vec3 aAt; layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 aPlace; layout(location = 3) in vec2 aTurn; layout(location = 4) in vec3 aSize; layout(location = 5) in vec4 aOwn; layout(location = 6) in vec4 aInk; layout(location = 7) in vec4 aWords;
${HEAD} out vec3 vPrint, vInk;
vec3 turned(vec3 v) {
  float a = aTurn.y, b = aTurn.x; v.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * v.yz;
  return vec3(v.x * cos(b) + v.z * sin(b), v.y, v.z * cos(b) - v.x * sin(b));
}
void main() {
  vAt = turned(aAt * aSize) + aPlace; vNormal = turned(aNormal); vColour = aOwn; vEdge = 0.0; vInk = aInk.rgb;
  vPrint = vec3(mix(aWords.xy, aWords.zw, vec2(aAt.x + 0.5, 0.5 - aAt.y)), aNormal.z > 0.5 ? aInk.a : 0.0);
  if (aOwn.a < 0.0 && aNormal.z < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); else gl_Position = uView * vec4(vAt, 1.0);
}`;
function box(): Mesh {
  const points: number[] = [], index: number[] = [];
  for (const [axis, way] of [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]]) {
    const n = [0, 0, 0], u = (axis + 1) % 3, v = (axis + 2) % 3, first = points.length / 6;
    n[axis] = way;
    for (const [a, b] of [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]) { const p = [0, 0, 0]; p[axis] = way / 2; p[u] = a * way; p[v] = b; points.push(...p, ...n); }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return { points: new Float32Array(points), index: new Uint16Array(index) };
}

type Rect = [number, number, number, number];
const NONE: Rect = [0, 0, 0, 0], WIDE = 2048, HIGH = 2400, MM = 2.28;
/** Every page as it is printed, and the words on the covers and the rail, in one picture. */
function print() {
  const canvas = document.createElement('canvas'), at = new Map<string, Rect>(), ink = new Map<string, [number, number]>();
  canvas.width = WIDE; canvas.height = HIGH;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D & { fontStretch?: string };
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  let x = 0, y = 0, row = 0;
  const cell = (name: string, w: number, h: number, write: () => void) => {
    w = Math.round(w); h = Math.round(h);
    if (x + w > WIDE) { x = 0; y += row; row = 0; }
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); write(); g.restore();
    at.set(name, [(x + 0.5) / WIDE, (y + 0.5) / HIGH, (x + w - 0.5) / WIDE, (y + h - 0.5) / HIGH]); x += w; row = Math.max(row, h);
  };
  const serif = (px: number, weight = 400) => `${weight} ${px}px Georgia, "Noto Serif", serif`, sans = (px: number, weight: number) => { g.font = `${weight} ${px}px "Archivo Variable", "Helvetica Neue", Arial, sans-serif`; g.fontStretch = 'expanded'; };
  const wrap = (text: string, wide: number, line: (s: string) => void) => { let s = ''; for (const w of text.split(' ')) { const n = s ? `${s} ${w}` : w; if (g.measureText(n).width > wide && s) { line(s); s = w; } else s = n; } line(s); };
  /** How far what is written reaches from the middle of its cell. */
  const set = (name: string, text: string) => { const m = g.measureText(text); ink.set(name, [m.actualBoundingBoxLeft, m.actualBoundingBoxRight]); };
  for (const c of CHAPTERS) cell(`page ${c.n}`, 148 * MM, 210 * MM, () => {
    const l = 15 * MM, wide = 118 * MM;
    sans(20 * MM * 0.62, 720); g.textAlign = 'right'; g.fillText(String(c.n), 140 * MM, 18 * MM); g.textAlign = 'left';
    let down = 46 * MM;
    g.font = serif(7.4 * MM, 700); wrap(c.title, wide, s => { g.fillText(s, l, down); down += 9 * MM; });
    down += 5 * MM; g.font = serif(5.3 * MM);
    for (const p of c.lines.filter(q => !q.by)) { wrap(p.text, wide, s => { g.fillText(s, l, down); down += 8.4 * MM; }); down += 4 * MM; }
  });
  for (let n = 1; n <= LAST; n++) cell(`no ${n}`, 92, 72, () => { sans(62, 740); g.textAlign = 'center'; g.fillText(String(n), 46, 58); set(`no ${n}`, String(n)); });
  cell('to', 60, 72, () => { sans(62, 700); g.textAlign = 'center'; g.fillText('–', 30, 56); set('to', '–'); });
  cell('title', 560, 172, () => { g.font = serif(78, 700); g.textAlign = 'left'; g.fillText('The', 6, 66); g.fillText(TITLE.replace('The ', ''), 6, 150); });
  return { canvas, at, ink };
}

export class Scene {
  play: Play;
  t = 0;
  changed = true;
  size: [number, number] = [0, 0];
  private stage: Stage;
  private words!: ReturnType<typeof print>;
  private per = 24;
  private up = new Map<number, number>();
  private found: number | null = null;
  private held: number | null = null;
  private ratio = 2;
  /** How far from the middle the picture ends. */
  private get edge() { return this.size[0] / 2 / this.stage.scale; }

  /** Throws where there is no WebGL 2. */
  constructor(canvas: HTMLCanvasElement, first: Play) {
    this.play = first;
    this.stage = new Stage(canvas, { turn: 0, down: 15, away: 3.4, deep: 1.6, from: [-0.62, 0, -0.3], to: [0.62, 0.25, 0.1], reach: 0.78, shade: 2048, soft: 0.8, lift: 0.0016, sun: [-0.32, 1.1, 0.75] }, {
      box: { ...box(), vertex: BOX, corner: [3, 3], place: [3, 2, 3, 4, 4, 4], most: 160, printed: true },
    });
    this.write();
    void document.fonts?.load('700 36px "Archivo Variable"').then(() => { if (this.stage.ready) this.write(); }).catch(() => {});
  }
  private write() { this.words = print(); this.stage.print(this.words.canvas); this.changed = true; }
  set onLost(told: () => void) { this.stage.onLost = told; }
  get frames() { return this.stage.frames; }

  resize(width: number, height: number, ratio: number) {
    this.ratio = Math.min(this.ratio, ratio); this.size = [width, height];
    this.per = width < 560 ? 8 : width < 900 && height > 330 ? 12 : 24;
    if (this.stage.resize(width, height, this.ratio)) this.changed = true;
  }
  show(play: Play) { this.play = play; this.changed = true; }
  set moment(t: number) { if (t !== this.t) { this.t = t; this.changed = true; } }
  /** Pointed at, and the one being read: they stand a little higher. */
  point(n: number | null, held: number | null) { if (n !== this.found || held !== this.held) { this.found = n; this.held = held; this.changed = true; } }

  /** `ms` later. True while a page is still on its way up or down. */
  step(ms: number): boolean {
    let busy = false;
    for (const { n } of CHAPTERS) {
      const want = n === this.found ? 1 : n === this.held ? 0.55 : 0, now = this.up.get(n) ?? 0;
      if (now === want) continue;
      const next = now + (want - now) * (1 - Math.exp(-ms / 70));
      this.up.set(n, Math.abs(next - want) < 0.004 ? want : next); busy = true;
    }
    this.changed ||= busy;
    return busy;
  }
  settle() { while (this.step(1000)); }

  /** Which page is at a place in the picture. An earlier one stands before a later one. */
  pick(x: number, y: number): number | null {
    const book = this.t >= times(this.play).end ? this.play.after.book : null;
    for (const { n } of CHAPTERS) {
      if (book && n > book[0] && n <= book[1]) continue;
      const p = pose(this.play, n, this.t, this.per, this.edge);
      if (!p) continue;
      const q = this.corners(p).map(c => this.stage.at(c));
      if (q.every((a, i) => { const b = q[(i + 1) % 4]; return (b.x - a.x) * (y - a.y) - (b.y - a.y) * (x - a.x) >= 0; })) return n;
    }
    return null;
  }
  private corners({ at: [x, y, z], yaw }: Pose): Vec[] { const a = yaw * Math.PI / 180, w = PAGE[0] / 2, h = PAGE[1] / 2, c = Math.cos(a) * w, s = Math.sin(a) * w; return [[x - c, y + h, z + s], [x + c, y + h, z - s], [x + c, y - h, z - s], [x - c, y - h, z + s]]; }
  /** Where a page is in the picture. */
  place(n: number) { const p = pose(this.play, n, this.t, this.per, this.edge); if (!p) return null; const q = this.corners(p).map(c => this.stage.at(c)); return { left: Math.min(...q.map(c => c.x)), right: Math.max(...q.map(c => c.x)), top: Math.min(...q.map(c => c.y)), bottom: Math.max(...q.map(c => c.y)) }; }

  paint() {
    if (!this.stage.ready) return;
    this.changed = false;
    const { play, t, per } = this, places: number[] = [], RAD = Math.PI / 180, rows = Math.ceil(LAST / per);
    const word = (name: string) => this.words.at.get(name) ?? NONE;
    const add = (at: Vec, yaw: number, lean: number, size: Vec, own: Vec, a = 1, ink: Vec = INK, much = 0, rect: Rect = NONE) => places.push(...at, yaw * RAD, lean * RAD, ...size, ...own, a, ...ink, much, ...rect);
    /** Something fixed to a box at `at`, `x` and `y` from its middle and `z` before it. */
    const on = (at: Vec, yaw: number, x: number, y: number, z: number): Vec => { const c = Math.cos(yaw * RAD), s = Math.sin(yaw * RAD); return [at[0] + x * c + z * s, at[1] + y, at[2] + z * c - x * s]; };

    this.stage.aim({ ...sight(play, t, per, LAST), down: per === 24 ? 15 : per === 12 ? 21 : 27 });
    for (let r = 0; r < rows; r++) add([0, RAIL.high / 2, -r * ROW], 0, 0, [per * GAP + 0.07, RAIL.high, RAIL.deep], STEEL);
    const words: Parameters<typeof add>[] = [];
    let shown = 0;
    for (const { n, missed } of CHAPTERS) {
      const place = slot(n, per), known = state(play, n, t), p = pose(play, n, t, per, this.edge);
      words.push([[place.at[0], RAIL.high / 2, place.at[2] + RAIL.deep / 2 + 0.0004], 0, 0, [0.0235, 0.0184, 0.0002], WHITE, -1, known === 'missing' ? ORANGE : WHITE, 1, word(`no ${n}`)]);
      if (known === 'missing') {
        const at: Vec = [place.at[0], RAIL.high + 0.03, place.at[2]];
        add(at, place.yaw, place.lean, [PAGE[0], 0.06, PAGE[2]], ORANGE);
        words.push([on(at, place.yaw, PAGE[0] / 2 - 0.02, 0.012, PAGE[2] / 2 + 0.0004), place.yaw, place.lean, [0.034, 0.0266, 0.0002], WHITE, -1, INK, 1, word(`no ${n}`)]);
      }
      if (!p) continue;
      shown++;
      const at: Vec = [p.at[0], p.at[1] + (this.up.get(n) ?? 0) * 0.05, p.at[2]];
      add(at, p.yaw, p.lean, [PAGE[0], PAGE[1], p.thick], tone(p.thick, n), 1, INK, 1, word(`page ${n}`));
      if (missed) add(on(at, p.yaw, 0.03, PAGE[1] / 2 + 0.006, 0), p.yaw, p.lean, [0.03, 0.026, 0.0012], ORANGE);
    }
    const c = covers(play, t, per);
    if (c) {
      const { front, back, spine, yaw, deep } = c.cover, high = c.up * 0.55, w = PAGE[0] + 0.007, h = PAGE[1] + 0.008, raise = ([x, y, z]: Vec): Vec => [x, y + high, z], face = raise(front), z = BOARD / 2 + 0.0004;
      add(face, yaw, 0, [w, h, BOARD], CLOTH); add(raise(back), yaw, 0, [w, h, BOARD], CLOTH); add(raise(spine), yaw, 0, [BOARD, h, deep], CLOTH);
      words.push([on(face, yaw, -0.003, 0.055, z), yaw, 0, [0.112, 0.0344, 0.0002], WHITE, -1, WHITE, 1, word('title')]);
      const [a, b] = c.book, s = 0.00048;
      let x = -0.058;
      // Each only as wide as what is written: they stand close, and one would hide the edge of the next.
      for (const name of [`no ${a}`, 'to', `no ${b}`]) {
        const [l, r] = this.words.ink.get(name) ?? [0, 0], [u, v, w, z2] = word(name), mid = (u + w) / 2;
        words.push([on(face, yaw, x + (l + r) / 2 * s, -0.066, z), yaw, 0, [(l + r + 4) * s, 72 * s, 0.0002], WHITE, -1, ORANGE, c.ink, [mid - (l + 2) / WIDE, v, mid + (r + 2) / WIDE, z2]]);
        x += (l + r + 9) * s;
      }
    }
    // Words lie on something, so they are drawn after all of it.
    for (const q of words) add(...q);
    this.stage.paint([{ part: 'box', places: new Float32Array(places), count: places.length / 20 }]);
    this.seen = { shown, book: c && !c.up ? c.book : null };
  }
  private seen: { shown: number; book: [number, number] | null } = { shown: 0, book: null };
  /** What the picture has in it, for the test. */
  get told() { return { ...this.seen, t: this.t, per: this.per, end: times(this.play).end, missing: CHAPTERS.filter(c => state(this.play, c.n, this.t) === 'missing').map(c => c.n), found: this.found, held: this.held, scale: this.stage.scale }; }
  coarser() { if (this.ratio > 1) { this.ratio = Math.max(1, this.ratio * 0.75); this.resize(...this.size, this.ratio); } }
  destroy() { this.stage.destroy(); }
}
