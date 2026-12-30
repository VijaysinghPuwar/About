import type { Vec } from '../project/stage.ts';
import { AREA1, CABLES, MEMORY, R8, way, type Cable, type Device, type Leg } from './network.ts';
import rack from './rack.json' with { type: 'json' };

/*
  The lab in two open racks: area 0 on the left, the areas round it on the right. Where
  everything stands is in rack.json, which the model was built from; here is how the
  cables run, what the camera looks at, and what the picture has to show at any moment.
  Metres, at 1.46 times life size, with the front of the racks towards z. No drawing in here.
*/

export const FRONT = rack.front, UNIT = rack.unit, HIGH = rack.high, SIDE = rack.rack, WIRE = 0.0054;
/** The wire rings that cables run through sideways, and how high and deep one is. */
export const RINGS = rack.rings as [number, number][], RING = [0.0215, 0.07] as const;
/** The larger ones beside the posts, for the cables that go up and down: where each begins, and how far it stands out and to the front. */
export const HOOKS: [number, number][] = [...[1.62, 1.16, 0.8, 0.56].map(y => [rack.rack.L + rack.post, y] as [number, number]), ...[1.7385, 1.534, 0.81, 0.39].map(y => [rack.rack.R + rack.post, y] as [number, number])], HOOK = [0.086, -0.022, 0.046] as const;
interface Placed { x: number; y: number; h: number; unit: number; ports: Record<string, { at: number[]; up: boolean }> }
export const PLACED = rack.devices as unknown as Record<Device, Placed>;
/** Half the width of a panel, over its ears. */
export const PANEL = 0.353;
/** The middle of a rack unit; the first is the lowest. */
const unit = (k: number) => rack.floor + (k - 0.5) * UNIT;
export const port = (d: Device, n: number) => PLACED[d].ports[n] as { at: Vec; up: boolean };

/** A plug and its boot stand this far out of the panel. */
export const PLUG = 0.05;
/** How far in front of the panels a cable goes: up or down beside a post, across a panel, and across the cables that go across. */
const DEEP = FRONT + 0.012, NEAR = FRONT + 0.044, OVER = FRONT + 0.064;
/** The rows of rings that a cable runs through sideways, and the ways up and down beside the two posts. */
const [UPPER, LOWER] = rack.lace.L, [FIVE, SIX, SEVEN] = rack.lace.R;
const ROW = { r1: UPPER + 0.0095, r3: UPPER - 0.009, r2: LOWER - 0.009, r4: LOWER + 0.0095 };
const LANE = { r4: -0.199, r3: -0.176, isp: -0.176, direct: -0.153, out: 1.003, up: 1.027 };

/** Where a cable turns, and how wide it does. */
type Bend = [x: number, y: number, z: number, round?: number];
const at = (d: Device, n: number) => port(d, n).at;
/** Up or down beside a post, going in and coming out on the way. */
const fall = (lane: number, ya: number, za: number, yb: number, zb: number): Bend[] => { const s = Math.sign(yb - ya) * Math.min(0.075, Math.abs(yb - ya) * 0.34); return [[lane, ya, za], [lane, ya + s, DEEP], [lane, yb - s, DEEP], [lane, yb, zb]]; };
/** Out of a port to the side, along a post, and into the other port from the side. */
const aside = (a: Vec, b: Vec, lane: number, za = OVER, zb = OVER): Bend[] => [[a[0], a[1], za], ...fall(lane, a[1], za, b[1], zb), [b[0], b[1], zb]];
/** Out of a port, over the gap in one slack curve, through a row of rings, and up into the port of the other rack. */
const across = (a: Vec, b: Vec, row: number): Bend[] => { const round = Math.min(0.13, 0.05 + Math.abs(row - a[1]) * 0.2); return [[a[0], a[1], OVER], [-0.045, a[1], OVER, round], [0.115, row, NEAR, round], [b[0], row, NEAR], [b[0], b[1], NEAR]]; };
const down = (d: Device, n: number, row: number): Bend[] => [[at(d, 0)[0], at(d, 0)[1], NEAR], [at(d, 0)[0], row, NEAR], [at('SW', n)[0], row, NEAR], [at('SW', n)[0], at('SW', n)[1], NEAR]];
const round = (d: Device, n: number, lane: number, row: number): Bend[] => [[at(d, 0)[0], at(d, 0)[1], NEAR], ...fall(lane, at(d, 0)[1], NEAR, row, NEAR), [at('SW', n)[0], row, NEAR], [at('SW', n)[0], at('SW', n)[1], NEAR]];
const RUN: Record<Cable, Bend[]> = {
  'R1-SW': down('R1', 1, ROW.r1),
  'R2-SW': down('R2', 2, ROW.r2),
  'R3-SW': round('R3', 3, LANE.r3, ROW.r3),
  'R4-SW': round('R4', 4, LANE.r4, ROW.r4),
  'R1-R2': aside(at('R1', 2), at('R2', 2), LANE.direct, OVER + 0.014),
  'R1-ISP': aside(at('R1', 1), at('ISP', 0), LANE.isp),
  'R2-R5': across(at('R2', 1), at('R5', 0), FIVE),
  'R3-R6': across(at('R3', 1), at('R6', 0), SIX),
  'R4-R7': across(at('R4', 1), at('R7', 0), SEVEN),
  'R5-R8': aside(at('R5', 1), at('R8', 0), LANE.out, OVER, NEAR),
  'R5-PC-A': aside(at('R5', 2), at('PC-A', 0), LANE.up, OVER, NEAR),
  'R6-PC-B': aside(at('R6', 1), at('PC-B', 0), LANE.out, OVER, NEAR),
  'R7-PARTNER': aside(at('R7', 1), at('PARTNER', 0), LANE.out, OVER, NEAR),
};

/** What a cable belongs to: area 0's switch, the cable R1 and R2 have to themselves, another area, or the world outside. */
export type Kind = 'lan' | 'direct' | 'area' | 'outside';
export interface Line { id: Cable; points: Vec[]; /** How far along each of them is. */ far: number[]; long: number; kind: Kind }
const lerp = (a: Vec, b: Vec, k: number): Vec => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const apart = (a: Vec, b: Vec) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** Every cable as a line with its corners rounded, and hanging a little where it crosses a gap. */
export const LINES: Line[] = CABLES.map(({ id, a, b }) => {
  const from = port(a[0], a[1]).at, to = port(b[0], b[1]).at, bends: Bend[] = [from, ...RUN[id], to], BEND = 0.042;
  const points: Vec[] = [from], place = ([x, y, z]: Bend): Vec => [x, y, z];
  const on = (p: Vec) => {
    const q = points.at(-1)!, d = apart(q, p), n = Math.max(1, Math.round(d / 0.03)), sag = Math.abs(p[1] - q[1]) < 0.002 ? Math.min(0.004, d * 0.016) : 0;
    for (let k = 1; k <= n; k++) { const t = k / n, m = lerp(q, p, t); points.push([m[0], m[1] - sag * 4 * t * (1 - t), m[2]]); }
  };
  for (let i = 1; i < bends.length - 1; i++) {
    const [p, q, r] = [bends[i - 1], bends[i], bends[i + 1]].map(place), wide = bends[i][3] ?? BEND, back = Math.min(wide, apart(p, q) / 2) / apart(p, q), out = Math.min(wide, apart(q, r) / 2) / apart(q, r), N = wide > BEND ? 14 : 6;
    const s = lerp(q, p, back), e = lerp(q, r, out);
    on(s);
    for (let k = 1; k <= N; k++) { const t = k / N; points.push(lerp(lerp(s, q, t), lerp(q, e, t), t)); }
  }
  on(to);
  const kept = points.filter((p, i) => !i || apart(p, points[i - 1]) > 0.0008), far = [0];
  for (let i = 1; i < kept.length; i++) far.push(far[i - 1] + apart(kept[i - 1], kept[i]));
  return { id, points: kept, far, long: far.at(-1)!, kind: id.endsWith('SW') ? 'lan' : id === 'R1-R2' ? 'direct' : /ISP|PARTNER/.test(id) ? 'outside' : 'area' };
});
const line = (id: Cable) => LINES.find(l => l.id === id)!;

/** What a packet spends inside a device, as if it were cable. */
export const INSIDE = 0.22;
/** Where on its way something is after `far`: which leg, how far along it, and where that is, or nowhere while it is inside a device. */
export function along(legs: Leg[], far: number): { leg: number; done: number; at: Vec; to: Vec } | null {
  let rest = far;
  for (let i = 0; i < legs.length; i++) {
    const { points, far: at, long } = line(legs[i].cable);
    if (rest < long) {
      const s = legs[i].back ? long - rest : rest;
      let k = 1;
      while (k < at.length - 1 && at[k] < s) k++;
      const p = points[k - 1], q = points[k], sign = legs[i].back ? -1 : 1, d = at[k] - at[k - 1];
      return { leg: i, done: rest, at: lerp(p, q, (s - at[k - 1]) / d), to: [((q[0] - p[0]) / d) * sign, ((q[1] - p[1]) / d) * sign, ((q[2] - p[2]) / d) * sign] };
    }
    rest -= long;
    if (rest < INSIDE) return null;
    rest -= INSIDE;
  }
  return null;
}
export const length = (legs: Leg[]) => legs.reduce((n, l) => n + line(l.cable).long, 0) + INSIDE * Math.max(0, legs.length - 1);

/** Packets on one way, `gap` apart; `first` is where the first one is at the start. */
export interface Stream { legs: Leg[]; gap: number; first?: number }
/** A label on the board beside a router: something the router has to know. */
export interface Card { name: string; kind: string }
export interface View { from: Vec; to: Vec; turn: number; down: number }
export interface Pose {
  view: View;
  /** The same for a picture as wide as a phone, where less fits. */
  near?: View;
  /** Where there is no room for all of it, the camera goes with the packet. */
  follow?: boolean;
  /** Who speaks for the backbone, and who is next. */
  leads?: Device; next?: Device;
  /** The cable the fault is on, while it is there. */
  bad?: Cable;
  /** Cables that carry nothing, and whose lamps are out at both ends. */
  dead: Cable[];
  /** The labels beside a router: what it has to know. */
  cards: { by: Board; list: Card[] } | null;
  /** Area 0 carried to R5. */
  carried: boolean;
  /** R8 in area 1, as the finished lab has it. */
  joined: boolean;
  /** The two ways from R1 to R2 say how fast they are. */
  speeds?: boolean;
  streams: Stream[];
  /** What it is about, where that is not all of it: the rest steps back. */
  kept?: (Device | Cable)[];
}

/** Some cables, and what is at their ends. */
export const ends = (ids: readonly Cable[]): (Device | Cable)[] => CABLES.filter(c => ids.includes(c.id)).flatMap(c => [c.id, c.a[0], c.b[0]]);
const kind = (...kinds: Kind[]) => ends(LINES.filter(l => kinds.includes(l.kind)).map(l => l.id));

/**
 * The empty panels where labels are stuck: how many side by side, how large each is,
 * and from which edge they are filled, so that they are always beside the router they
 * belong to.
 */
const board = (side: 'L' | 'R', low: number, high: number, columns: number, rows: number, up: boolean) => {
  const bottom = rack.floor + (low - 1) * UNIT, top = rack.floor + high * UNIT, step = (top - bottom) / rows, wide = 0.64 / columns;
  return { x: SIDE[side], bottom, top, columns, rows, step, wide, up };
};
const plain = (side: 'L' | 'R') => [rack.board[side][0], rack.board[side][0] + rack.board[side][1] - 1] as const;
export const BOARDS = { R1: board('L', ...plain('L'), 2, 3, true), R6: board('R', ...plain('R'), 3, 8, true), R8: board('R', ...plain('R'), 3, 8, false) };
export type Board = keyof typeof BOARDS;
export const slot = (by: Board, n: number): { at: Vec; half: [number, number] } => {
  const b = BOARDS[by], row = Math.floor(n / b.columns), y = b.up ? b.bottom + (row + 0.5) * b.step : b.top - (row + 0.5) * b.step;
  return { at: [b.x + ((n % b.columns) - (b.columns - 1) / 2) * b.wide, y, FRONT], half: [b.wide / 2 - 0.004, b.step / 2 - 0.0026] };
};

/** A plate with a name on it, on the plain half of a router, the empty end of the switch, or the shelf of a computer. */
export const PLATES = (Object.keys(PLACED) as Device[]).map(d => {
  const { x, y, unit: k } = PLACED[d], at: Vec = d === 'SW' ? [x - 0.156, y, FRONT + 0.001] : d.startsWith('PC') ? [x - 0.232, unit(k) - 0.004, FRONT + 0.001] : [x + 0.11, y - 0.0315, FRONT + 0.001];
  return { d, at, half: (d === 'SW' ? [0.118, 0.0235] : d.startsWith('PC') ? [0.077, 0.0235] : [0.094, 0.0252]) as [number, number] };
});
/** Which areas a router is in, in the first build and once R8 is in area 1. A provider is in none. */
export const AREAS: Partial<Record<Device, [string, string?]>> = {
  R1: ['Area 0'], R2: ['Areas 0, 1'], R3: ['Areas 0, 2'], R4: ['Areas 0, 3'], R5: ['Areas 1, 4', 'Area 1'], R6: ['Area 2'], R7: ['Area 3'], R8: ['Area 4', 'Area 1'], SW: ['100 Mb/s'],
};
/** A label on the cable that R1 and R2 have to themselves. */
export const FLAG = { name: '1 Gb/s', at: [LANE.direct, (at('R1', 2)[1] + at('R2', 2)[1]) / 2 - 0.02, FRONT + 0.088] as Vec, half: [0.056, 0.0165] as [number, number] };

const box = (x1: number, y1: number, x2: number, y2: number, turn: number, down: number): View => ({ from: [x1, y1, FRONT - 0.02], to: [x2, y2, FRONT + 0.08], turn, down });
/** From the lower edge of one unit to the upper edge of another, over the width of one rack or some of both. */
const units = (x1: number, low: number, x2: number, high: number, turn: number, down: number) => box(x1, rack.floor + (low - 1) * UNIT - 0.012, x2, rack.floor + high * UNIT + 0.012, turn, down);
const LEFT = [-1.0, -0.08] as const, RIGHT = [0.2, 1.12] as const;
export const VIEWS = {
  all: { from: [-1.03, -0.05, 0.0], to: [1.11, HIGH + 0.03, 0.36], turn: -13, down: 5 },
  areas: { from: [-1.03, -0.05, 0.0], to: [1.11, HIGH + 0.03, 0.36], turn: 12, down: 5 },
  backbone: units(LEFT[0], 5, LEFT[1], 21, -9, 4),
  twoWays: units(LEFT[0], 13, -0.02, 21, 8, 4),
  r6: units(RIGHT[0], 13, RIGHT[1], 18, -8, 4),
  r1: units(LEFT[0], 20, LEFT[1], 23, 8, 3),
  r1r2: units(LEFT[0], 13, LEFT[1], 23, 8, 4),
  r8: units(-0.62, 13, RIGHT[1], 25, -10, 4),
  r8only: units(RIGHT[0], 15, RIGHT[1], 21, -8, 4),
  r5r8: units(RIGHT[0], 20, RIGHT[1], 25, -8, 4),
  r3r6: units(-0.65, 9, 0.93, 14, -7, 4),
  r4: units(LEFT[0], 5, LEFT[1], 18, -9, 4),
  r4r7: units(-0.65, 4, 0.93, 8, -7, 4),
} satisfies Record<string, View>;
/** Close to one device, with room under it for what there is to say. A phone's picture is only as wide as the panel. */
export const spot = (d: Device, small: boolean): View => { const { x, y } = PLACED[d], w = small ? 0.39 : 0.45; return { from: [x - w, y - (small ? 0.5 : 0.52), FRONT - 0.02], to: [x + w, y + (small ? 0.08 : 0.17), FRONT + 0.08], turn: x < 0 ? 7 : -7, down: 6 }; };

/** Between two packets of a crowd; and after one that goes alone, so that a camera that went with it can get back. */
const CROWD = 1.1;
export const REST = 2;
const stream = (legs: Leg[], gap = CROWD, first = 0): Stream => ({ legs, gap, first });
const quiet = { dead: [], cards: null, carried: false, joined: false } satisfies Partial<Pose>;

const THROUGH = way('PC-A', 'R5', 'R2', 'SW', 'R3', 'R6', 'PC-B'), OUT = way('PARTNER', 'R7', 'R4', 'SW', 'R1', 'ISP');

export const OVERVIEW: Pose = { ...quiet, view: VIEWS.all, streams: [stream(THROUGH, 3.4), stream(OUT, 3.4, 1.7)] };

/** Area 0, the areas round it, and what is outside. A phone goes along with the packet to see them. */
export const TOUR: Pose[] = [
  { ...quiet, view: VIEWS.backbone, streams: [stream(way('R1', 'SW', 'R4'), 2.6), stream(way('R3', 'SW', 'R2'), 2.6, 1.3)], kept: kind('lan', 'direct') },
  { ...quiet, view: VIEWS.areas, follow: true, streams: [stream(THROUGH, length(THROUGH) + REST), stream(way('R8', 'R5', 'R2'), 2.4), stream(way('R7', 'R4'), 1.8, 0.6)], kept: kind('area') },
  { ...quiet, view: VIEWS.all, follow: true, streams: [stream(OUT, length(OUT) + REST)], kept: [...kind('outside'), ...ends(OUT.map(l => l.cable))] },
];

/** An update goes to the router that leads, and from there to the others. */
const news = (from: Device, leads: Device, others: Device[]): Stream[] => {
  const up = way(from, 'SW', leads), gap = 3.9;
  return [stream(up, gap), ...others.filter(d => d !== from).map(d => stream(way(leads, 'SW', d), gap, -length(up) - INSIDE))];
};
export const LEADER: Pose[] = [
  { ...quiet, view: VIEWS.backbone, leads: 'R4', next: 'R3', streams: news('R1', 'R4', ['R2', 'R3']) },
  { ...quiet, view: VIEWS.backbone, leads: 'R3', next: 'R2', dead: ['R4-SW'], streams: news('R1', 'R3', ['R2']) },
  { ...quiet, view: VIEWS.backbone, leads: 'R3', next: 'R2', streams: news('R1', 'R3', ['R2', 'R4']) },
];
export const COST: Pose[] = [
  { ...quiet, view: VIEWS.twoWays, speeds: true, streams: [stream(way('R1', 'R2')), stream(way('R1', 'SW', 'R2'), CROWD, CROWD / 2)] },
  { ...quiet, view: VIEWS.twoWays, speeds: true, streams: [stream(way('R1', 'R2'), CROWD / 2)] },
];

const WORDS: Record<string, string> = { router: 'router', network: 'network', 'other area': 'other area', 'way out': 'exit router', outside: 'outside' };
const cards = (list: [string, string][]): Card[] => list.map(([name, kind]) => ({ name, kind: name === '0.0.0.0' ? 'everything else' : WORDS[kind] }));
/** Always in the same order, so that what stays is seen to stay: the routers, the way to everything else, and then the rest as it was listed. */
const RANK = ['router', 'everything else', 'network', 'other area', 'exit router', 'outside'];
const listed = (list: [string, string][]) => cards(list).sort((a, b) => RANK.indexOf(a.kind) - RANK.indexOf(b.kind) || order(a) - order(b));
const order = (c: Card) => MEMORY[0].findIndex(([name]) => name === c.name || (name === '10.1.3.1' && c.name === '10.1.3.0'));
export const SMALLER: Pose[] = MEMORY.map(m => ({ ...quiet, view: VIEWS.r6, cards: { by: 'R6', list: listed(m) }, streams: [stream(way('PC-B', 'R6', 'R3'), 1.4)] }));
export const ONE: Pose[] = AREA1.map(list => ({ ...quiet, view: VIEWS.r1r2, near: VIEWS.r1, cards: { by: 'R1', list: list.map(name => ({ name, kind: 'by way of R2' })) }, streams: [stream(way('ISP', 'R1', 'R2', 'R5'), 1.4)] }));
export const REACH: Pose[] = R8.map((list, i) => ({
  ...quiet, view: VIEWS.r8, near: VIEWS.r8only, carried: i > 0, cards: { by: 'R8', list: list.map(name => ({ name: name === '0.0.0.0/0' ? 'everything else' : name, kind: 'by way of R5' })) },
  streams: i ? [stream(way('R8', 'R5', 'R2'), 1.2)] : [],
}));
