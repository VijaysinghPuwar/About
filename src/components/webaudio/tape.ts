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
  from: Vec; to: Vec; bench: [number, number];
}

export const LAYOUT: Record<'wide' | 'narrow', Place> = {
  wide: { supply: [-0.66, 0.256], takeup: [0.7, 0.256], rolls: [[-0.42, 0.4], [-0.215, 0.4], [-0.005, 0.4], [0.45, 0.4]], gate: [-0.318, 0.4], phone: { at: [0.22, 0.284], half: [0.111, 0.24] }, fall: 0.0138, from: [-0.87, 0, -0.06], to: [0.91, 0.53, 0.05], bench: [-0.86, 0.9] },
  narrow: { supply: [-0.29, 0.42], rolls: [[-0.085, 0.585], [0.045, 0.585], [0.165, 0.585], [0.42, 0.585]], gate: [-0.02, 0.585], phone: { at: [0.345, 0.379], half: [0.153, 0.331] }, fall: 0.0205, from: [-0.485, -0.015, -0.06], to: [0.505, 0.745, 0.05], bench: [-0.47, 0.49] },
};

/** How thick the tape lies on a reel with so much of the story on it. */
export const wound = (minutes: number, whole: number) => Math.sqrt(HUB ** 2 + (FULL ** 2 - HUB ** 2) * Math.max(0, minutes) / whole);

/** Where something is: the tape's corner, the way it faces there, and which stretch it belongs to. */
export interface Point { at: At; out: At; part: 'stored' | 'held' | 'heard' }

const top = (c: At, r: number, a: number): Point['at'] => [c[0] + Math.sin(a) * r, c[1] + Math.cos(a) * r];

/** The line that touches two circles from above: how far round, from straight up, it does. */
const over = (a: At, ra: number, b: At, rb: number) => { const dx = b[0] - a[0], dy = b[1] - a[1]; return -Math.atan2(dy, dx) - Math.asin((rb - ra) / Math.hypot(dx, dy)); };

function arc(out: Point[], c: At, r: number, from: number, to: number, part: Point['part'], n = 6) {
  for (let i = 0; i <= n; i++) { const a = from + ((to - from) * i) / n; out.push({ at: top(c, r, a), out: [Math.sin(a), Math.cos(a)], part }); }
}

/** From the supply reel to the take-up reel, or to the phone where there is none. */
export function path({ supply, takeup, rolls: [a, b, c, d], fall }: Place, rs: number, rt: number, held: number): Point[] {
  const p: Point[] = [], hang = Math.max(0, held) * fall;
  const s0 = over(supply, rs, a, ROLL), s1 = over(a, ROLL, b, ROLL);
  arc(p, supply, rs, s0 - 0.5, s0, 'stored', 5);
  arc(p, a, ROLL, s0, s1, 'stored');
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
  const s2 = over(c, ROLL, d, ROLL);
  arc(p, c, ROLL, -steep, s2, 'held');
  if (!takeup) { p.push({ at: top(d, ROLL, s2), out: [Math.sin(s2), Math.cos(s2)], part: 'held' }); return p; }
  const s3 = over(d, ROLL, takeup, rt);
  arc(p, d, ROLL, s2, s3, 'heard');
  arc(p, takeup, rt, s3, s3 + 0.5, 'heard', 5);
  return p;
}
