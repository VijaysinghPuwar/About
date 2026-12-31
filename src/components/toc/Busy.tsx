import { useState } from 'react';
import { CLOCK } from './save';

const { loads, waits, long } = CLOCK, at = (s: number) => `${(s / long) * 100}%`;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const says = (i: number) => { const l = loads[i], tried = loads.slice(0, i + 1).filter(k => k.n === l.n).length; return `${clock(l.at)}, chapter ${l.n}: ${l.ok ? 'it came' : `the site was busy, try ${tried} of ${loads.filter(k => k.n === l.n).length}`}`; };
const REST = `${clock(loads[0].at)} to ${clock(long)}, ${loads.length} pages asked for`;

/** The recorded save on its own clock: a mark for every page the app asked for. */
export function Busy() {
  const [on, setOn] = useState<number | null>(null);
  const near = (e: React.PointerEvent) => { const { left, width } = e.currentTarget.getBoundingClientRect(), s = (e.clientX - left) / width * long; setOn(loads.reduce((b, l, i) => (Math.abs(l.at - s) < Math.abs(loads[b].at - s) ? i : b), 0)); };
  return (
    <figure className="toc-busy">
      <div className="toc-clock" onPointerMove={near} onPointerDown={near} onPointerLeave={() => setOn(null)} role="img" aria-label={`The save above as it ran, ${REST}. The site was busy when chapter 17 was asked for, so the app waited ${waits.map(w => w.wait).join(', ')} seconds between its tries, and then asked for a page every ${waits.at(-1)!.then} seconds.`}>
        {loads.map((l, i) => <i key={i} data-ok={l.ok} data-on={on === i || undefined} style={{ left: at(l.at) }} />)}
        {waits.map((w, i) => w.wait >= 20 && <span key={i} data-short={w.wait < 40 || undefined} style={{ left: at(w.at + w.wait / 2) }}>{w.wait} s</span>)}
      </div>
      <figcaption><span>{on === null ? REST : says(on)}</span></figcaption>
    </figure>
  );
}
