import type { Vec } from './stage.ts';

/* How a cable runs from port to port. No drawing in here: the tests read this too. */

export interface Port { at: Vec; /** The latch is above. */ up: boolean }
/** Where a cable turns, and how wide it does. */
export type Bend = [x: number, y: number, z: number, round?: number];
export interface Run { points: Vec[]; /** How far along each of them is. */ far: number[]; long: number }
export const lerp = (a: Vec, b: Vec, k: number): Vec => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
export const apart = (a: Vec, b: Vec) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);

/** A cable from one end to the other, with its corners rounded, and hanging a little where it goes level. */
export function laid(bends: Bend[]): Run {
  const BEND = 0.042, points: Vec[] = [[bends[0][0], bends[0][1], bends[0][2]]], place = ([x, y, z]: Bend): Vec => [x, y, z];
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
  on(place(bends.at(-1)!));
  const kept = points.filter((p, i) => !i || apart(p, points[i - 1]) > 0.0008), far = [0];
  for (let i = 1; i < kept.length; i++) far.push(far[i - 1] + apart(kept[i - 1], kept[i]));
  return { points: kept, far, long: far.at(-1)! };
}
