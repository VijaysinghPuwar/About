/*
  Five listens to one story, recorded from the app at its real speed: one left alone and four with
  something taken away. This reads what was so at any second of one. `recorded.json` is written by
  a script from the recordings and is not edited by hand.
*/

import data from './recorded.json' with { type: 'json' };

export const RUNS = ['calm', 'short', 'long', 'server', 'database'] as const;
export type Name = (typeof RUNS)[number];
/** The way the sound comes: from the audio server, by the spare route, or not at all. */
export type Way = 'server' | 'spare' | 'none';
/** A ticket, no connection, no audio server, the backup route, or nothing yet. */
export type Sign = 'ticket' | 'off' | 'down' | 'spare' | '';
export interface Run {
  /** Seconds from the first sound to the end. */
  end: number;
  /** Second, how far into the story, and how far it is loaded. What is between two of them lies on a line. */
  line: [number, number, number][];
  /** When a ticket was handed out, and when it runs out. */
  tickets: [number, number][];
  /** From when the sound came from where. */
  ways: [number, Way][];
  fault?: [number, number];
  /** From when the app was stopped with its message up. */
  stopped?: [number, number];
  /** Seconds in which nothing was heard before the end of the story. */
  silent: number;
  /** Seconds without sound at the change to the backup route, measured in the sound. */
  gap?: number;
  /** How loud each part of what came out of the app was, 0 to 99, two figures each. */
  loud: string;
  hear: { from: number; long: number };
}
export const STORY: number = data.story;
export const recorded = data.runs as unknown as Record<Name, Run>;
export const SHEET = data.sheet;
/** The seconds whose time row was photographed. */
export const ROWS: number[] = data.rows;

const last = <T,>(list: readonly (readonly [number, T, ...unknown[]])[], t: number) => { let found: T | null = null; for (const [at, what] of list) if (at <= t) found = what; return found; };

export function at(name: Name, t: number) {
  const run = recorded[name], { line, fault, stopped } = run;
  let i = line.findIndex(p => p[0] > t);
  i = i < 0 ? line.length - 1 : Math.max(1, i);
  const [a, b] = [line[i - 1], line[i]], k = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0] || 1)));
  const heard = a[1] + (b[1] - a[1]) * k, loaded = Math.max(heard, Math.min(STORY, a[2] + (b[2] - a[2]) * k)), down = !!fault && t >= fault[0] && t < fault[1];
  const way = last(run.ways, t) ?? 'server', link = way === 'spare' || (way === 'server' && !(down && name !== 'database')), until = last(run.tickets, t), halted = !!stopped && t >= stopped[0] && (t < stopped[1] || stopped[1] >= run.end);
  return {
    heard, loaded, down, way, halted,
    ticket: until === null ? null : (until - t) / 60,
    /** Whether anything can come from storage now: past the ticket check, or by the backup route. */
    link,
    /** What the card says where the tape goes through. */
    sign: (way === 'spare' ? 'spare' : way === 'none' ? 'down' : !link ? 'off' : until === null ? '' : 'ticket') as Sign,
    screen: halted ? 1 : t >= run.end ? 2 : 0,
    row: ROWS.reduce((best, s, n) => (s <= heard + 0.05 ? n : best), 0),
  };
}

const EVERY = 5, BEHIND = 150, AHEAD = 260, pulls = new Map<Name, number[]>();
/**
  How much of the story has come off the reel, for the picture. The app takes minutes of it at once and has
  them in a moment, which at forty times the speed is one frame: the reel stood still and then jumped. This is
  the evenest pull that keeps to what was loaded, at most a piece ahead of it, is right where the way is cut,
  and takes nothing while it is.
*/
function even(name: Name): number[] {
  const n = Math.ceil(recorded[name].end / EVERY) + 1, s = Array.from({ length: n }, (_, i) => at(name, Math.min(recorded[name].end, i * EVERY))), open = s.map(q => q.link && !q.halted), v = s.map(q => q.loaded);
  for (let i = 0; i < n; i++) {
    if (!open[i]) { v[i] = i ? v[i - 1] : 0; continue; }
    let to = i; while (to + 1 < n && open[to + 1]) to++;
    const from = Math.max(0, i - 1), first = i ? v[from] : 0, last = s[to].loaded;
    v[from] = first; v[to] = last;
    const low: number[] = [], high: number[] = [];
    for (let k = from; k <= to; k++) { const gone = (k - from) * EVERY; low[k] = Math.min(last, Math.max(Math.min(s[k].loaded, s[k].heard + Math.min(60, gone)), Math.min(s[k].loaded - BEHIND, first + gone * 2.5))); high[k] = Math.min(last, s[k].loaded + AHEAD); v[k] = k === from ? first : k === to ? last : low[k]; }
    // A string pulled tight between the two.
    for (let round = 0; round < 1500; round++) for (let k = from + 1; k < to; k++) v[k] = Math.max(low[k], Math.min(high[k], v[k] + 1.9 * ((v[k - 1] + v[k + 1]) / 2 - v[k])));
    i = to;
  }
  return v.map((_, i) => { let sum = 0; for (let k = -3; k <= 3; k++) sum += v[Math.max(0, Math.min(n - 1, i + k))]; return sum / 7; });
}
export function pulled(name: Name, t: number): number {
  if (!pulls.has(name)) pulls.set(name, even(name));
  const v = pulls.get(name)!, x = Math.max(0, Math.min(v.length - 1, t / EVERY)), i = Math.min(v.length - 2, Math.floor(x));
  return Math.max(at(name, t).heard, v[i] + (v[i + 1] - v[i]) * (x - i));
}

export const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
export const loudness = (name: Name) => { const s = recorded[name].loud; return Array.from({ length: s.length / 2 }, (_, i) => Number(s.slice(i * 2, i * 2 + 2)) / 99); };
