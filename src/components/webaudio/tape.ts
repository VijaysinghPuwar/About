/*
  The way of the tape through the machine, for a story that is partly in storage, partly on the
  phone and partly heard. Numbers only: nothing here draws. Minutes of story go in, places come out.
*/

import type { Vec } from '@/components/project/stage';

/** The whole story is on one reel or the other, or between them. */
export const HUB = 0.05, FULL = 0.172, FLANGE = 0.186, ROLL = 0.0135, WIDE = 0.036;
export const BENCH = 0.034;

type At = [number, number];
export interface Place {
  supply: At;
  /** Where what has been heard is wound up. Left out where there is no room for it. */
  takeup?: At;
  /** The rollers: before the gate, both sides of the loop, and after the phone. */
  rolls: [At, At, At, At];
  gate: At;
  phone: { at: At; half: At };
  /** How far the tape hangs for a minute of it. */
  fall: number;
  /** The reels stand over the rest, and the tape comes off them downwards: the way of a tape deck, for a screen that is higher than it is wide. */
  under?: true;
  from: Vec; to: Vec; bench: [number, number];
}

export const LAYOUT: Record<'wide' | 'narrow', Place> = {
  wide: { supply: [-0.66, 0.256], takeup: [0.7, 0.256], rolls: [[-0.42, 0.4], [-0.215, 0.4], [-0.005, 0.4], [0.45, 0.4]], gate: [-0.318, 0.4], phone: { at: [0.22, 0.284], half: [0.111, 0.24] }, fall: 0.0138, from: [-0.87, 0, -0.06], to: [0.91, 0.53, 0.05], bench: [-0.86, 0.9] },
  narrow: { supply: [-0.235, 0.735], takeup: [0.235, 0.735], rolls: [[-0.445, 0.487], [-0.225, 0.46], [-0.01, 0.46], [0.445, 0.487]], gate: [-0.335, 0.46], phone: { at: [0.215, 0.302], half: [0.118, 0.255] }, fall: 0.0148, under: true, from: [-0.485, 0, -0.06], to: [0.485, 0.985, 0.05], bench: [-0.475, 0.475] },
};

/** How thick the tape lies on a reel with so much of the story on it. */
export const wound = (minutes: number, whole: number) => Math.sqrt(HUB ** 2 + (FULL ** 2 - HUB ** 2) * Math.max(0, minutes) / whole);

/** How long the reels take to wind to another place in the story, in milliseconds: longer for further, but never long. */
export const winding = (minutes: number) => Math.min(1500, 160 + Math.abs(minutes) * 75);
/** From one to the other and back to rest, for a part of the way from 0 to 1. */
export const gentle = (k: number) => { const u = Math.max(0, Math.min(1, k)); return u * u * (3 - 2 * u); };

/** Where something is: the tape's corner, the way it faces there, and which stretch it belongs to. */
export interface Point { at: At; out: At; part: 'stored' | 'held' | 'heard' }

const top = (c: At, r: number, a: number): Point['at'] => [c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r];

/** The line that touches two circles from above: how far round, from straight up, it does. */
const over = (a: At, ra: number, b: At, rb: number) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return -Math.atan2(dy, dx) - Math.asin((rb - ra) / Math.hypot(dx, dy)); };

function arc(out: Point[], c: At, r: number, from: number, to: number, part: Point['part'], n = 6) {
  for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; out.push({ at: top(c, r, a), out: [Math.sin(a), Math.cos(a)], part }); }
}

/** The line that touches a reel and the roller below it on their outer side: which way that side is. */
const beside = (c: At, r: number, a: At) => { const dx = a[0] - c[0], dy = a[1] - c[1]; return Math.atan2(dy, dx) - Math.acos((r - ROLL) / Math.hypot(dx, dy)); };
/** Part of a circle by its angle, with the tape's face to the middle of it. `flip` is the same on the other side of the machine. */
function bend(out: Point[], c: At, r: number, from: number, to: number, part: Point['part'], flip = 1, n = 6) {
  for (let i = 0; i <= n; i++) { const w = from + ((to - from) * i) / n, x = Math.cos(w) * flip, y = Math.sin(w); out.push({ at: [c[0] + x * r, c[1] + y * r], out: [-x, -y], part }); }
}

/** From the supply reel to the take-up reel, or to the phone where there is none. */
export function path({ supply, takeup, rolls: [a, b, c, d], fall, under }: Place, rs: number, rt: number, held: number): Point[] {
  const p: Point[] = [], hang = Math.max(0, held) * fall;
  const s0 = over(supply, rs, a, ROLL), s1 = under ? 0 : over(a, ROLL, b, ROLL);
  if (under) { const w = beside(supply, rs, a) + 2 * Math.PI; bend(p, supply, rs, w - 0.5, w, 'stored', 1, 5); bend(p, a, ROLL, w, 1.5 * Math.PI, 'stored'); }
  else { arc(p, supply, rs, s0 - 0.5, s0, 'stored', 5); arc(p, a, ROLL, s0, s1, 'stored'); }
  // Over the edge of a roller, down, and up again to the next: the more there is, the lower it hangs.
  const steep = (Math.PI / 2) * (1 - Math.exp(-hang / 0.045)), low = b[1] + ROLL - hang, mid = (b[0] + c[0]) / 2;
  arc(p, b, ROLL, s1, steep, 'held');
  const P = top(b, ROLL, steep), half = mid - P[0], drop = P[1] - low, N = 18;
  const curve = (t: number): At => {
    const u = 1 - t, h = Math.hypot(half, drop) * 0.42, k = half * 0.62, x = [P[0], P[0] + Math.cos(steep) * h, mid - k, mid], y = [P[1], P[1] - Math.sin(steep) * h, low, low];
    const f = (v: number[]) => u * u * u * v[0] + 3 * u * u * t * v[1] + 3 * u * t * t * v[2] + t * t * t * v[3];
    return [f(x), f(y)];
  };
  const side: At[] = Array.from({ length: N + 1 }, (_, i) => curve(i / N)), all = [...side, ...side.slice(0, N).reverse().map(([x, y]): At => [2 * mid - x, y])];
  all.forEach((q, i) => { const e = all[Math.max(0, i - 1)], f = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(f[0] - e[0], f[1] - e[1]) || 1; if (i > 0 && i < all.length - 1) p.push({ at: q, out: [-(f[1] - e[1]) / l, (f[0] - e[0]) / l], part: 'held' }); });
  const s2 = under ? 0 : over(c, ROLL, d, ROLL);
  arc(p, c, ROLL, -steep, s2, 'held');
  if (under && takeup) { const w = beside([-takeup[0], takeup[1]], rt, [-d[0], d[1]]) + 2 * Math.PI; bend(p, d, ROLL, 1.5 * Math.PI, w, 'heard', -1); bend(p, takeup, rt, w, w - 0.5, 'heard', -1, 5); return p; }
  if (!takeup) { p.push({ at: top(d, ROLL, s2), out: [Math.sin(s2), Math.cos(s2)], part: 'held' }); return p; }
  const s3 = over(d, ROLL, takeup, rt);
  arc(p, d, ROLL, s2, s3, 'heard');
  arc(p, takeup, rt, s3, s3 + 0.5, 'heard', 5);
  return p;
}
