import { useState } from 'react';

/*
  Who said it. The bubble, the two people it could be and the three answers were
  put to Recap Verse's own rules, with the AI model claiming the Warden each
  time. These are the answers that came back; the page works nothing out.
*/
const GUARD = { x: 44, y: 176, w: 90, h: 178 }, WARDEN = { x: 300, y: 52, w: 338, h: 346 };
const CASES = [
  { name: 'The tail points at the guard', text: 'The guard said it. The tail counts for more than the model’s answer.', who: GUARD, tail: 'M192 74 L106 198 L226 77 Z' },
  { name: 'The tail points at the Warden', text: 'The Warden said it.', who: WARDEN, tail: 'M340 40 L428 104 L340 66 Z' },
  { name: 'There is no tail', text: 'The Warden is the nearest, so it is the Warden. The model’s answer comes after that.', who: WARDEN, tail: '' },
];

export function Speaker() {
  const [picked, setPicked] = useState(0);
  return (
    <div className="grid gap-x-[4vw] gap-y-6 wide:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] wide:items-center">
      <div className="relative overflow-hidden rounded-md">
        <img src="/projects/recap-verse/panel-2.webp" width={1200} height={750} loading="lazy" className="block h-auto w-full" alt="A panel of the sample chapter: three guards on the left, the Warden’s back on the right, and a speech bubble between them that says “Close the gate.”" />
        <svg viewBox="0 0 640 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {CASES.map((c, i) => (
            <g key={c.name} className={`transition-opacity ${i === picked ? '' : 'opacity-0'}`}>
              <rect x={c.who.x} y={c.who.y} width={c.who.w} height={c.who.h} fill="none" stroke="hsl(var(--signal))" strokeWidth="5" />
              {c.tail && <path d={c.tail} fill="#fff" stroke="#14130f" strokeWidth="3" strokeLinejoin="round" />}
            </g>
          ))}
          <rect x="176" y="18" width="176" height="60" rx="30" fill="#fff" stroke="#14130f" strokeWidth="3" />
          {CASES.map((c, i) => c.tail && <path key={c.name} d={c.tail} fill="#fff" className={`transition-opacity ${i === picked ? '' : 'opacity-0'}`} />)}
          <text x="264" y="55" textAnchor="middle" fontSize="19" fontWeight="600" fill="#14130f">Close the gate.</text>
        </svg>
      </div>
      <ol>
        {CASES.map((c, i) => (
          <li key={c.name} className="border-t border-border-strong last:border-b">
            <button type="button" aria-pressed={picked === i} onClick={() => setPicked(i)} className="group grid w-full grid-cols-[28px_minmax(0,1fr)] gap-x-3 py-3.5 text-left">
              <span className={`mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-[3px] text-[14px] font-bold ${picked === i ? 'bg-signal text-signal-ink' : 'bg-secondary'}`}>{i + 1}</span>
              <span>
                <span className="block text-[18px] font-semibold leading-snug group-hover:underline group-hover:decoration-signal group-hover:underline-offset-4">{c.name}</span>
                <span className="mt-0.5 block text-[16px] leading-[1.45] text-muted-foreground">{c.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
