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
  const heard = a[1] + (b[1] - a[1]) * k, loaded = Math.max(heard, a[2] + (b[2] - a[2]) * k), down = !!fault && t >= fault[0] && t < fault[1];
  const way = last(run.ways, t) ?? 'server', until = last(run.tickets, t), halted = !!stopped && t >= stopped[0] && (t < stopped[1] || stopped[1] >= run.end);
  return {
    heard, loaded, down, way, halted,
    ticket: until === null ? null : (until - t) / 60,
    /** Whether anything can come from storage now. */
    link: way !== 'none' && !(down && name !== 'database'),
    screen: halted ? 1 : t >= run.end ? 2 : 0,
    row: ROWS.reduce((best, s, n) => (s <= heard + 0.05 ? n : best), 0),
  };
}

export const clock = (s: number) => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`;
export const loudness = (name: Name) => { const s = recorded[name].loud; return Array.from({ length: s.length / 2 }, (_, i) => Number(s.slice(i * 2, i * 2 + 2)) / 99); };
