import type { Vec } from '../project/stage.ts';
import { laid, lerp, type Bend, type Port, type Run } from '../project/runs.ts';
import { LINKS, type Cable, type Device, type Leg } from './network.ts';
import rack from './rack.json' with { type: 'json' };

/*
  Where everything on the four racks is, how the cables run, and what the camera can see.
  Places and ports come from rack.json, which the model was built from. Metres, at 1.46
  times life size, with the front of the racks towards z. No drawing in here.
*/

export const FRONT = rack.front, SIDE = rack.rack, WIRE = 0.0050, PLUG = 0.05, TRAY = rack.tray;
export const PLACED = rack.devices as Record<Device, { x: number; y: number; h: number; rack: keyof typeof SIDE; units: number }>;
export const DEVICES = Object.keys(PLACED) as Device[];
/** Half the width of a panel, over its ears. */
export const PANEL = 0.353;

/** A cable's end on this device. */
const end = (id: Cable, d: Device): Port => { const l = rack.links.find(k => k.id === id)!; return l.ends[l.a === d ? 0 : 1] as { at: Vec; up: boolean }; };
export const ends = (id: Cable) => rack.links.find(k => k.id === id)!.ends as unknown as [Port, Port];

/** How far in front of the panels a cable is beside a post. */
const DEEP = FRONT + 0.012;
/**
 * In the air under a device every cable has a way of its own: `k` further down and further
 * out than the first. So one that comes down from a port passes in front of those that
 * have already turned, and none goes through another.
 */
const out = (k: number) => FRONT + 0.058 + 0.0125 * k;
const under = (d: Device, k: number) => PLACED[d].y - PLACED[d].h / 2 - 0.015 - 0.0135 * k;
/** Beside a post, from the outside of it: `g` further from the rack than the first. */
const beside = (d: Device, right: boolean, g: number) => SIDE[PLACED[d].rack] + (right ? 1 : -1) * (rack.post + 0.013 + 0.0155 * g);
type Way = [d: Device, k: number];

/** Down from a port, and across to `x`. */
const leave = (p: Vec, x: number, [d, k]: Way): Bend[] => [[p[0], p[1], out(k)], [p[0], under(d, k), out(k)], [x, under(d, k), out(k)]];
/** Within one rack: out of one device to a post, down beside it, and into the other. */
const within = (id: Cable, a: Way, b: Way, right: boolean, g: number): Bend[] => {
  const lane = beside(a[0], right, g), ya = under(...a), yb = under(...b), s = Math.sign(yb - ya) * Math.min(0.055, Math.abs(yb - ya) * 0.35);
  return [...leave(end(id, a[0]).at, lane, a), [lane, ya + s, DEEP], [lane, yb - s, DEEP], ...leave(end(id, b[0]).at, lane, b).reverse()];
};
/** Over the edge of the tray and down to its floor, `row` further back than the first. */
const FLOOR = TRAY.y + 0.0045 + WIRE, LIP = TRAY.y + 0.076, back = (row: number) => TRAY.z[1] - 0.022 - 0.0155 * row;
const dip = (x: number, z: number, row: number): Bend[] => [[x, LIP + 0.011 * row, z, 0.03], [x, LIP + 0.011 * row, back(row), 0.03], [x, FLOOR, back(row), 0.03]];
/** Straight up from a port at the top of a rack; or by way of a post. */
const rise = (id: Cable, d: Device, k: number, row: number): Bend[] => { const p = end(id, d).at; return [[p[0], p[1], out(k)], ...dip(p[0], out(k), row)]; };
const climb = (id: Cable, a: Way, right: boolean, g: number, row: number): Bend[] => { const lane = beside(a[0], right, g); return [...leave(end(id, a[0]).at, lane, a), [lane, under(...a) + 0.055, DEEP], [lane, TRAY.y - 0.06, FRONT + 0.034], ...dip(lane, FRONT + 0.045, row)]; };
/** Out of one device, down or across under it, and straight down into another. */
const drop = (id: Cable, a: Way, b: Device): Bend[] => { const p = end(id, a[0]).at, q = end(id, b).at; return [...leave(p, q[0], a), [q[0], q[1], out(a[1])]]; };
const slack = (id: Cable, a: Device, b: Device): Bend[] => { const p = end(id, a).at, q = end(id, b).at; return [[p[0], p[1], out(1.4)], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, out(2.2), 0.08], [q[0], q[1], out(1.4)]]; };

const RUN: Record<Cable, () => Bend[]> = {
  L1: () => within('L1', ['INET-R', 2], ['ISP1-R', 0], true, 1),
  L2: () => within('L2', ['INET-R', 0], ['ISP2-R', 0], true, 0),
  L3: () => drop('L3', ['INET-R', 1], 'INET-SRV'),
  L4: () => [...rise('L4', 'ISP1-R', 0, 3), ...rise('L4', 'EDGE-R1', 0, 3).reverse()],
  L5: () => [...climb('L5', ['ISP2-R', 1], true, 2, 4), ...rise('L5', 'EDGE-R1', 1, 4).reverse()],
  L6: () => slack('L6', 'EDGE-R1', 'FW-1'),
  L7: () => [...climb('L7', ['FW-1', 0], false, 0, 0), ...rise('L7', 'ACC-1', 0, 0).reverse()],
  L11: () => [...climb('L11', ['CORE-1', 1], false, 1, 1), ...rise('L11', 'ACC-1', 0, 1).reverse()],
  L12: () => [...climb('L12', ['CORE-2', 1], false, 2, 2), ...rise('L12', 'ACC-1', 0, 2).reverse()],
  L26: () => [...climb('L26', ['FW-1', 1], true, 0, 0), ...rise('L26', 'ACC-2', 0, 0).reverse()],
  L13: () => [...climb('L13', ['CORE-1', 0], true, 2, 1), ...rise('L13', 'ACC-2', 0, 1).reverse()],
  L14: () => [...climb('L14', ['CORE-2', 0], true, 3, 2), ...rise('L14', 'ACC-2', 0, 2).reverse()],
  L8: () => within('L8', ['FW-1', 2], ['DMZ-SW', 0], true, 0),
  L9: () => slack('L9', 'CORE-1', 'CORE-2'),
  L10: () => slack('L10', 'CORE-1', 'CORE-2'),
  L15: () => within('L15', ['ACC-1', 1], ['WEB-01', 0], false, 2),
  L16: () => within('L16', ['ACC-1', 0], ['APP-01', 0], false, 3),
  L17: () => within('L17', ['ACC-1', 2], ['DB-01', 0], false, 1),
  L18: () => within('L18', ['ACC-1', 3], ['NOC-PC', 0], false, 0),
  L19: () => within('L19', ['ACC-2', 1], ['WEB-02', 0], false, 3),
  L20: () => within('L20', ['ACC-2', 0], ['APP-02', 0], false, 4),
  L21: () => within('L21', ['ACC-2', 2], ['DB-02', 0], false, 2),
  L22: () => within('L22', ['ACC-2', 4], ['SVC-DNS', 0], false, 0),
  L23: () => within('L23', ['ACC-2', 3], ['SVC-MON', 0], false, 1),
  L24: () => within('L24', ['DMZ-SW', 1], ['DMZ-WEB', 0], false, 0),
  L25: () => within('L25', ['DMZ-SW', 0], ['DMZ-DNS', 0], false, 1),
  'L7 first': () => drop('L7 first', ['FW-1', 0], 'CORE-1'),
  'L26 first': () => within('L26 first', ['FW-1', 1], ['CORE-2', 3], true, 1),
};

/** What a cable belongs to, by its colour: a core, the pair between them, the firewall, a server, or the world outside. */
export type Kind = 'one' | 'two' | 'pair' | 'wall' | 'host' | 'outside';
const KIND = (id: Cable): Kind => (/^L(1|2|3|4|5)$/.test(id) ? 'outside' : /^L(6|7|8|26)( first)?$/.test(id) ? 'wall' : /^L(9|10)$/.test(id) ? 'pair' : /^L(11|13)$/.test(id) ? 'one' : /^L(12|14)$/.test(id) ? 'two' : 'host');
export interface Line extends Run { id: Cable; kind: Kind }
export const LINES: Line[] = LINKS.map(({ id }) => {
  const [a, b] = ends(id), run = RUN[id](), near = (p: Vec, q: Bend) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  // Drawn from either end; the cable map says which one comes first.
  const from = near(a.at, run[0]) <= near(b.at, run[0]) ? run : [...run].reverse();
  return { id, kind: KIND(id), ...laid([a.at, ...from, b.at]) };
});
export const line = (id: Cable) => LINES.find(l => l.id === id)!;

/** What a packet spends inside a device, as if it were cable. */
export const INSIDE = 0.2;
export const length = (legs: Leg[]) => legs.reduce((n, l) => n + line(l.cable).long, 0) + INSIDE * Math.max(0, legs.length - 1);
/** Where on its way something is after `far`: on which leg, how far from its nearest end, where, and which way it goes. Nowhere while it is inside a device. */
export function along(legs: Leg[], far: number): { leg: number; clear: number; at: Vec; to: Vec } | null {
  let rest = far;
  for (let i = 0; i < legs.length; i++) {
    const { points, far: at, long } = line(legs[i].cable);
    if (rest < long) {
      const s = legs[i].back ? long - rest : rest;
      let k = 1;
      while (k < at.length - 1 && at[k] < s) k++;
      const p = points[k - 1], q = points[k], sign = legs[i].back ? -1 : 1, d = at[k] - at[k - 1];
      return { leg: i, clear: Math.min(rest, long - rest), at: lerp(p, q, (s - at[k - 1]) / d), to: [0, 1, 2].map(n => ((q[n] - p[n]) / d) * sign) as Vec };
    }
    rest -= long + INSIDE;
    if (rest < 0) return null;
  }
  return null;
}

/** A plate with a name on it, on the plain part of each device or at the front of its shelf. */
export const PLATES = DEVICES.map(d => {
  const { x, y, units } = PLACED[d], shelf = d === 'FW-1' || d === 'NOC-PC', at: Vec = shelf ? [x - 0.243, y - 0.0165, FRONT - 0.006] : /^(CORE|ACC|DMZ-SW)/.test(d) ? [x - 0.176, y, FRONT + 0.001] : d === 'EDGE-R1' ? [x + 0.172, y, FRONT + 0.001] : units === 2 ? [x - 0.155, y - 0.0315, FRONT + 0.001] : [x - 0.198, y, FRONT + 0.001];
  return { d, at, half: [shelf ? 0.088 : 0.101, 0.0262] as [number, number] };
});

export interface View { from: Vec; to: Vec; turn: number; down: number }
const DEPTH = [FRONT - 0.12, FRONT + 0.06] as const;
export const ALL: View = { from: [-2.075, -0.02, DEPTH[0]], to: [2.075, TRAY.y + 0.135, DEPTH[1]], turn: -5, down: 4.5 };
/** One stretch of the racks, for a picture that is too narrow for all of them. */
export const stretch = (x: number, wide: number, high: number): View => {
  const c = Math.max(-2.075 + wide / 2, Math.min(2.075 - wide / 2, x)), top = TRAY.y + 0.12, h = Math.min(high, top + 0.03);
  return { from: [c - wide / 2, top - h, DEPTH[0]], to: [c + wide / 2, top, DEPTH[1]], turn: -4, down: 4 };
};
