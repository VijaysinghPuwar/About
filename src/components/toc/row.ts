import type { Vec } from '@/components/project/stage';
import { LAST, type Folder, type Saved } from './save.ts';

/*
  Where every page is at any moment of a save, in metres. There is no drawing in it: the test
  and the page ask the same questions. A page flies to its place in the row as it is saved, and
  then the unbroken run closes into a book. What is missing stays a gap.
*/

export const PAGE: Vec = [0.148, 0.21, 0.0024];
/** Between two places in a row, between two rows, how thick a chapter is in a book, and a cover. */
export const GAP = 0.047, ROW = 0.17, LEAF = 0.0046, BOARD = 0.0036;
export const RAIL = { high: 0.02, deep: 0.132 };
const YAW = -52, BOOK_YAW = -25, RAD = Math.PI / 180;

/** Seconds: between two chapters, on its way, before the book closes, and closing. */
export const STEP = 0.13, FLIGHT = 0.85, WAIT = 0.4, CLOSE = 1.25;

export interface Pose { at: Vec; yaw: number; lean: number; thick: number }
export interface Cover { front: Vec; back: Vec; spine: Vec; yaw: number; deep: number }

/** What was there before a save and what is there after it. `book` is the one that is shown, the newest. */
export interface Play { before: Folder; book: [number, number] | null; after: Saved }
export const times = ({ after }: Play) => {
  const last = after.asked.length ? (after.asked.length - 1) * STEP + FLIGHT : 0, close = last + WAIT;
  return { close, end: close + CLOSE };
};
export const smooth = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
const mix = (a: Vec, b: Vec, t: number) => a.map((v, i) => v + (b[i] - v) * t) as Vec;
const blend = (a: Pose, b: Pose, t: number): Pose => ({ at: mix(a.at, b.at, t), yaw: a.yaw + (b.yaw - a.yaw) * t, lean: a.lean + (b.lean - a.lean) * t, thick: a.thick + (b.thick - a.thick) * t });

export const rank = (n: number, per: number) => Math.floor((n - 1) / per);
/** A chapter's place in the row it stands in, of `per` to a row. */
export const slot = (n: number, per: number): Pose => ({ at: [((n - 1) % per - (per - 1) / 2) * GAP, RAIL.high + PAGE[1] / 2, -rank(n, per) * ROW], yaw: YAW, lean: -4, thick: PAGE[2] });
const side = (yaw: number): Vec => [Math.cos(yaw * RAD), 0, -Math.sin(yaw * RAD)], out = (yaw: number): Vec => [Math.sin(yaw * RAD), 0, Math.cos(yaw * RAD)];
const go = (p: Vec, d: Vec, by: number) => p.map((v, i) => v + d[i] * by) as Vec;

/**
 * The middle of a book: before the places its chapters came from, or to one side of them where
 * it would hide the gap it stopped at.
 */
export const middle = ([a, b]: [number, number], per: number): Vec => {
  const x = (n: number) => slot(n, per).at[0], whole = a === 1 && b === LAST;
  const wide = b < LAST && x(b + 1) - (x(a) + x(b)) / 2 < 0.14 ? x(b + 1) + 0.16 : Math.max(-0.5, Math.min(0.5, (x(a) + x(b)) / 2));
  return [per >= LAST ? wide : whole ? 0 : (b % per < per / 2 ? 0.28 : -0.28) * per * GAP, PAGE[1] / 2 + 0.004, 0.17];
};
export const inBook = (n: number, book: [number, number], per: number): Pose => {
  const deep = (book[1] - book[0] + 1) * LEAF;
  return { at: go(middle(book, per), out(BOOK_YAW), deep / 2 - (n - book[0] + 0.5) * LEAF), yaw: BOOK_YAW, lean: 0, thick: LEAF };
};
export const cover = (book: [number, number], per: number): Cover => {
  const deep = (book[1] - book[0] + 1) * LEAF, at = middle(book, per), o = out(BOOK_YAW), s = side(BOOK_YAW);
  return { front: go(at, o, deep / 2 + BOARD / 2), back: go(at, o, -deep / 2 - BOARD / 2), spine: go(at, s, -PAGE[0] / 2 - BOARD / 2), yaw: BOOK_YAW, deep: deep + BOARD * 2 };
};
/**
 * On its way in: from the right, across the front of the row, and then along its own plane into
 * its place, as a card goes into a box. `edge` is how far from the middle the picture ends.
 */
function flight(p: Pose, x: number, per: number, edge: number): Pose {
  const s = side(YAW), start: Vec = [edge + 0.2, p.at[1] + (per === 24 ? 0 : 0.1), p.at[2] + 0.2], turn = go(p.at, s, per === 24 ? 0.3 : 0.12), e = 1 - (1 - x) ** 2.4;
  return { ...p, at: p.at.map((v, i) => start[i] * (1 - e) ** 2 + turn[i] * 2 * e * (1 - e) + v * e * e) as Vec, yaw: p.yaw + 34 * (1 - e), lean: p.lean };
}
const holds = (book: [number, number] | null, n: number): book is [number, number] => !!book && n >= book[0] && n <= book[1];

/** Where a chapter's page is; nothing while it is not there. */
export function pose(play: Play, n: number, t: number, per: number, edge = 0.7): Pose | null {
  const { before, book, after } = play, { close } = times(play), had = before.saved.includes(n);
  if (!after.saved.includes(n)) return null;
  const place = slot(n, per), was = had && holds(book, n) ? inBook(n, book, per) : place, will = holds(after.book, n) ? inBook(n, after.book, per) : place;
  if (t >= close) return blend(was, will, smooth((t - close) / (CLOSE * 0.8)));
  if (had) return was;
  const x = (t - after.asked.indexOf(n) * STEP) / FLIGHT;
  if (x <= 0) return null;
  return flight(place, Math.min(1, x), per, edge);
}
export type State = 'none' | 'saved' | 'missing';
/** What is known of a chapter at a time. */
export function state(play: Play, n: number, t: number): State {
  const { before, after } = play, k = after.asked.indexOf(n);
  if (before.saved.includes(n)) return 'saved';
  if (k < 0 || t < k * STEP + FLIGHT * 0.7) return 'none';
  return after.missing.includes(n) ? 'missing' : 'saved';
}
/** The covers, and how far they are from where they belong: 1 is out of the picture. */
export function covers(play: Play, t: number, per: number): { cover: Cover; up: number; book: [number, number]; ink: number } | null {
  const { book, after } = play, x = (t - times(play).close) / CLOSE, e = smooth(x);
  if (!after.book) return null;
  const to = cover(after.book, per);
  if (!book || !before(book, after.book)) return x <= 0 ? null : { cover: to, up: 1 - smooth((x - 0.25) / 0.7), book: after.book, ink: 1 };
  const from = cover(book, per), same = book[0] === after.book[0] && book[1] === after.book[1];
  return { cover: { front: mix(from.front, to.front, e), back: mix(from.back, to.back, e), spine: mix(from.spine, to.spine, e), yaw: to.yaw, deep: from.deep + (to.deep - from.deep) * e }, up: 0, book: x < 0.5 ? book : after.book, ink: same ? 1 : Math.abs(1 - 2 * Math.max(0, Math.min(1, x))) };
}
/** A book that grows into the next one, rather than being put aside for it. */
const before = (a: [number, number], b: [number, number]) => a[0] >= b[0] && a[1] <= b[1];

/** What the picture has to show, from corner to corner: every place, or once the book is whole just the book. */
export function sight(play: Play, t: number, per: number, count: number): { from: Vec; to: Vec } {
  const rows = Math.ceil(count / per), wide = (per - 1) / 2 * GAP + 0.075, all = { from: [-wide, 0, -(rows - 1) * ROW - 0.06] as Vec, to: [wide, RAIL.high + PAGE[1] + 0.02, 0.27] as Vec };
  const near = (book: [number, number]) => { const [x, , z] = middle(book, per); return { from: [x - 0.2, 0, z - 0.09] as Vec, to: [x + 0.2, PAGE[1] + 0.035, z + 0.09] as Vec }; };
  const whole = (f: Folder, book: [number, number] | null, missing: number) => !!book && !missing && f.saved.every(n => holds(book, n));
  const { before: b, book, after } = play, was = whole(b, book, 0) && !after.asked.length ? near(book!) : all, will = whole(after, after.book, after.missing.length) ? near(after.book!) : all, e = smooth((t - times(play).close) / CLOSE);
  return { from: mix(was.from, will.from, e), to: mix(was.to, will.to, e) };
}
