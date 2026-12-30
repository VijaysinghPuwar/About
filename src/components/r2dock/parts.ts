/*
  One upload of a 300 MiB file, cut off and carried on: how R2Dock sends it, and
  where every part is at any moment. The sizes, the order and the times are the
  app's own, measured on version 0.5.3 with a test server that lets 33 MiB through
  a second. `r2dock-test.mjs` holds this to what the app did when it was killed at
  ten other moments. There is no drawing in here.
*/

export const PARTS = 19;
const AT_ONCE = 4, PART = 16, SIZE = 300, SPEED = 33;
/** Seconds until a part that has arrived is also in the app's journal. */
const SAVED = 0.2;

export const STEPS = ['Cut', 'Send', 'Quit', 'Ask', 'Resume', 'Done'] as const;
export const CUT = 0, SEND = 1, QUIT = 2, ASK = 3, RESUME = 4, DONE = 5;

/** `base` parts were in R2 when the sending began that was cut off after `cut` seconds. */
export interface Moment { step: number; base: number; cut: number }
/** The quit that was recorded, on film and in the server's log. */
export const RECORDED = { base: 0, cut: 6.81 };

const size = (i: number) => Math.min(PART, SIZE - i * PART);
interface Round { first: number; end: number; from: number; to: number }
/** Four parts share the line, and the next four go when they are through. */
export function rounds(base: number): Round[] {
  const out: Round[] = [];
  for (let first = base, from = 0; first < PARTS; first += AT_ONCE) {
    const end = Math.min(PARTS, first + AT_ONCE);
    let bytes = 0;
    for (let i = first; i < end; i++) bytes += size(i);
    out.push({ first, end, from, to: from + bytes / SPEED });
    from += bytes / SPEED;
  }
  return out;
}
/** The parts that count, if the app is killed `t` seconds into sending all after `base`. */
export const saved = (base: number, t: number) => rounds(base).reduce((n, r) => (r.to + SAVED <= t ? r.end : n), base);
export const kept = (m: Moment) => saved(m.base, m.cut);
/** How many were on their way then, and are lost. */
export const lost = (m: Moment) => Math.min(AT_ONCE, PARTS - kept(m));
/** How many parts R2 had when the sending in this step began. */
const began = (m: Moment) => (m.step === SEND ? 0 : kept(m));

/** How long a step lasts, in seconds. */
export function lasts(m: Moment): number {
  if (m.step === SEND) return RECORDED.cut;
  if (m.step === RESUME) return (rounds(kept(m)).at(-1)?.to ?? 0) + SAVED + 0.3;
  return [2.7, 0, 2.3, 1.7 + kept(m) * 0.07, 0, 3.4][m.step];
}
/** How many parts R2 has, as the page counts them. */
export function arrived(m: Moment, t: number): number {
  if (m.step === CUT) return 0;
  if (m.step === DONE) return PARTS;
  return m.step === SEND || m.step === RESUME ? saved(began(m), t) : kept(m);
}

/* ── where everything stands ── */

export const LEFT = -1.95, RIGHT = 1.95, THICK = 0.086;
const GAP = 0.03;
type Colour = readonly [number, number, number];
const PALE: Colour = [0.91, 0.92, 0.925], KNOWN: Colour = [0.55, 0.58, 0.6], GOING: Colour = [1, 0.4, 0.1], INK: Colour = [0.14, 0.165, 0.178];

const clamp = (v: number) => Math.max(0, Math.min(1, v));
/** 0 before `at`, 1 after `at + over`, and smooth between. */
const rise = (t: number, at: number, over: number) => { const k = clamp((t - at) / over); return k * k * (3 - 2 * k); };
const mix = (a: Colour, b: Colour, k: number): Colour => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

export const FLOATS = 12;
export const SLABS = PARTS * 2;
export interface Pose {
  /** For every slab: centre, half its size, colour, how solid, and how rounded its lower and upper edges are. */
  slabs: Float32Array;
  /** How far the app's window is open. */
  window: number;
}

/** The parts of the file first, from the bottom up, then the copy of each on its way or in R2. */
export function pose(m: Moment, t: number): Pose {
  const slabs = new Float32Array(SLABS * FLOATS), { step } = m, base = began(m), sending = step === SEND || step === RESUME;
  const plan = rounds(step === QUIT ? m.base : base), clock = step === QUIT ? m.cut : t, held = step === QUIT ? kept(m) : 0;

  /** How open the cut above part i is, in the file and in R2. */
  const cutHere = (i: number) => (step === CUT ? rise(t, 0.55 + (PARTS - 2 - i) * 0.065, 0.3) : step === DONE ? 1 - rise(t, 0.35 + i * 0.04, 0.3) : 1);
  let y = 0;
  for (let i = 0; i < PARTS; i++) {
    const thick = (THICK * size(i)) / PART, middle = y + thick / 2, above = i === PARTS - 1 ? 1 : cutHere(i), below = i ? cutHere(i - 1) : 1;
    y += thick + GAP * above;

    // Its part of the journey, if it has one: a little behind the one below it.
    const r = sending || step === QUIT ? plan.find(q => i >= q.first && i < q.end) : undefined;
    const leaves = r ? r.from + (i - r.first) * 0.06 : 0, way = r ? rise(clock, leaves, r.to - leaves) : 0;
    const going = r ? rise(clock, r.from, 0.16) : 0, there = r ? rise(clock, r.to, SAVED) : 0;

    let own = PALE, copy = INK, x = RIGHT, solid = 1, drop = 0, lean = 0;
    if (step === CUT) solid = 0;
    else if (step === DONE) own = mix(KNOWN, PALE, rise(t, 0.2, 0.5));
    else if (step === ASK) {
      const at = 0.75 + i * 0.07, asked = i < base ? rise(t, at, 0.22) : 0;
      if (i < base) lean = 0.13 * Math.sin(Math.PI * clamp((t - at) / 0.42)); else solid = 0;
      own = mix(PALE, KNOWN, asked);
    } else if (!r) own = KNOWN;
    else {
      // The copy starts inside the part it is made from, so the two have one colour there.
      const sent = mix(PALE, GOING, going);
      own = mix(sent, KNOWN, there);
      copy = mix(sent, INK, there);
      x = LEFT + (RIGHT - LEFT) * way;
      solid = clock > r.from ? 1 : 0;
    }
    if (step === QUIT) {
      own = mix(own, PALE, rise(t, 0.1, 0.5));
      // What had not been saved is gone, and its bytes with it.
      if (i >= held) { drop = Math.min(middle - thick / 2, 5.5 * t * t); solid *= 1 - rise(t, 0.08, 0.42); }
    }
    slabs.set([LEFT + lean, middle, 0, 0.72, thick / 2, 0.5, ...own, 1, below, above], i * FLOATS);
    slabs.set([x - lean, middle - drop, 0, 0.72, thick / 2, 0.5, ...copy, solid, below, above], (PARTS + i) * FLOATS);
  }
  return { slabs, window: step === QUIT ? 1 - rise(t, 0, 0.28) : step === ASK ? rise(t, 0.15, 0.35) : 1 };
}
