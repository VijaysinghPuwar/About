import { useRef, useState } from 'react';
import { useReducedMotion } from '@/lib/motion';

/** Where each part is on the photograph, from its top, in its own pixels. */
const H = 787;
const PARTS = [
  { name: 'When it was seen', text: 'And when BreachScope fetched it.', top: 276, tall: 56 },
  { name: 'Who reported it', text: 'With a link to check it at the source.', top: 527, tall: 27 },
  { name: 'What that is based on', text: 'In the provider’s own numbers.', top: 554, tall: 46 },
  { name: 'What you may do with it', text: 'Every record carries its feed’s licence.', top: 600, tall: 27 },
  { name: 'How exact the place is', text: 'An address sits at its approximate city. If only the country is known, the country is shaded and gets no dot.', top: 671, tall: 106 },
];

/** A real record, and what each part of it is for. */
export function Record() {
  const [picked, setPicked] = useState<number | null>(null);
  const reduce = useReducedMotion(), marks = useRef<(HTMLSpanElement | null)[]>([]);

  const pick = (i: number) => {
    if (picked === i) return setPicked(null);
    setPicked(i);
    // On a phone the list is under the photograph, so the part may be off the screen.
    const r = marks.current[i]!.getBoundingClientRect();
    if (r.top < 80 || r.bottom > window.innerHeight - 16) marks.current[i]!.scrollIntoView({ block: 'center', behavior: reduce ? 'auto' : 'smooth' });
  };
  return (
    <div className="grid gap-x-[6vw] gap-y-8 pl-3 wide:grid-cols-[minmax(0,420px)_minmax(0,1fr)] wide:items-center wide:pl-0">
      <div className="relative w-full max-w-[420px]">
        <div className="relative overflow-hidden rounded-md">
          <img src="/projects/breachscope/record.webp" width={1137} height={2361} loading="lazy" className="block h-auto w-full" alt="A record in BreachScope: an address in Amsterdam that scans the internet, with the times it was observed and fetched, the source, the evidence, the licence and the place." />
          {PARTS.map((p, i) => (
            <span key={p.name} ref={el => { marks.current[i] = el; }} aria-hidden="true" className={`absolute inset-x-[2%] rounded-[3px] border-2 border-signal shadow-[0_0_0_1000px_rgb(13_17_23/0.72)] transition-opacity ${picked === i ? '' : 'opacity-0'}`} style={{ top: `${(p.top / H) * 100}%`, height: `${(p.tall / H) * 100}%` }} />
          ))}
        </div>
        {PARTS.map((p, i) => (
          <span key={p.name} aria-hidden="true" className={`absolute left-0 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-[3px] bg-signal text-[14px] font-bold text-signal-ink transition-opacity ${picked === null || picked === i ? '' : 'opacity-40'}`} style={{ top: `${((p.top + (p.tall > 60 ? 18 : p.tall / 2)) / H) * 100}%` }}>{i + 1}</span>
        ))}
      </div>
      <ol className="-ml-3 wide:ml-0">
        {PARTS.map((p, i) => (
          <li key={p.name} className="border-t border-border-strong last:border-b">
            <button type="button" aria-pressed={picked === i} onClick={() => pick(i)} className="group grid w-full grid-cols-[28px_minmax(0,1fr)] gap-x-3 py-3.5 text-left">
              <span className={`mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-[3px] text-[14px] font-bold ${picked === i ? 'bg-signal text-signal-ink' : 'bg-secondary'}`}>{i + 1}</span>
              <span>
                <span className="block text-[18px] font-semibold leading-snug group-hover:underline group-hover:decoration-signal group-hover:underline-offset-4">{p.name}</span>
                <span className="mt-0.5 block max-w-[52ch] text-[16px] leading-[1.45] text-muted-foreground">{p.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
