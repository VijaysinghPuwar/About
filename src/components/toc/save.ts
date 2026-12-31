import recorded from './recorded.json' with { type: 'json' };

/*
  What TOC Extractor does with a save, as its own code decides it (BookFiles.FirstRun and what
  follows it in RangePipeline.cs, version 2.6.19). toc-test.mjs holds this to every save that was
  made with the real app.
*/

export interface Line { text: string; /** Look-alike letters a site put after it. */ tail?: string; /** What it is, if it is not kept: the box it stands in, or a notice about theft. */ by?: string }
export interface Chapter { n: number; title: string; saved: number; /** Story that was left out, which the app flags, and how many words it says were. */ missed?: string; left?: number; lines: Line[] }
export const TITLE = 'The Lighthouse', VERSION = recorded.version, CHAPTERS = recorded.chapters as Chapter[], CLOCK = recorded.clock, BOOKS = recorded.books, LAST = CHAPTERS.length;

/** The folder as it is: the chapters that are saved, and the book files, the newest last. */
export interface Folder { saved: number[]; files: [number, number][] }
export const EMPTY: Folder = { saved: [], files: [] };
export interface Saved extends Folder {
  /** What this save asked the site for, what it did not get, and what the book holds; nothing if there is no book. */
  asked: number[]; missing: number[]; book: [number, number] | null; log: string[];
}

export const fileName = ([a, b]: [number, number]) => `${TITLE} ${a}-${b}.txt`;
const list = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
/** 2, 4-6 */
export const ranges = (n: number[]) => n.reduce<number[][]>((r, k) => { const l = r.at(-1); if (l && l[1] === k - 1) l[1] = k; else r.push([k, k]); return r; }, []).map(([a, b]) => (a === b ? `${a}` : `${a}-${b}`)).join(', ');

export function save(folder: Folder, from: number, to: number, failing: number[]): Saved {
  const range = list(from, to), before = range.filter(n => folder.saved.includes(n)), asked = range.filter(n => !folder.saved.includes(n)), missing = asked.filter(n => failing.includes(n));
  const saved = [...new Set([...folder.saved, ...asked.filter(n => !failing.includes(n))])].sort((a, b) => a - b), here = saved.filter(n => n >= from && n <= to), log: string[] = [];
  // An unbroken run, and named for exactly that run.
  let last = here[0];
  while (here.includes(last + 1)) last++;
  const book: [number, number] | null = here.length ? [here[0], last] : null, run = book ? last - book[0] + 1 : 0, later = here.length - run;
  if (before.length) log.push(`${before.length} chapter(s) in this range were saved before and are not fetched again.`);
  if (missing.length && book) log.push(`The book file holds chapters ${book[0]}-${book[1]} only, because chapter(s) ${ranges(missing)} are not saved yet${later ? `; ${later} chapter(s) after the gap are saved and join it once the gap is filled.` : '.'}`);
  let files = folder.files;
  if (book) { log.push(`Wrote ${fileName(book)} (${run} chapters).`); files = [...files.filter(f => fileName(f) !== fileName(book)), book]; }
  // Once the whole range is there, the shorter books inside it go.
  if (book && !missing.length) {
    const stale = files.filter(f => f !== book && f[0] >= from && f[1] <= to);
    log.push(...stale.map(f => `Removed ${fileName(f)}; ${fileName(book).slice(0, -4)} has all of it.`));
    files = files.filter(f => !stale.includes(f));
  }
  return { saved, files, asked, missing, book, log };
}
