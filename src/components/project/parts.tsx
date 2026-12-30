import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, ChevronLeft } from 'lucide-react';
import { PROJECTS, splitTitle, type PortfolioProject } from '@/lib/projects';

/* What every project page has, whichever page draws it. */

const NOTES = [['constraint', 'The problem'], ['choice', 'What I did'], ['tested', 'How it was tested'], ['limits', 'What it does not do']] as const;

export const AllWork = () => (
  <Link to="/work" className="-ml-2 inline-flex h-11 items-center gap-1 px-2 text-[15px] text-muted-foreground hover:text-foreground">
    <ChevronLeft className="h-4 w-4" aria-hidden="true" /> All work
  </Link>
);

export function Out({ href, solid, children }: { href: string; solid?: boolean; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${solid ? 'btn-solid' : 'btn-outline font-semibold'} inline-flex h-11 items-center gap-1.5 rounded-md px-4 text-[15px]`}>
      {children} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
    </a>
  );
}

/** The three results that come first, large. */
export const Results = ({ p, className = '' }: { p: PortfolioProject; className?: string }) => (
  <ul className={`grid gap-x-[4vw] gap-y-8 wide:grid-cols-3 ${className}`}>
    {p.keyResults.slice(0, 3).map(r => <li key={r} className="border-t-2 border-foreground pt-4 text-[18px] font-medium leading-[1.4] [overflow-wrap:anywhere]">{r}.</li>)}
  </ul>
);

/** Folded, for the engineer who wants it. */
export function HowItIsBuilt({ p }: { p: PortfolioProject }) {
  const more = p.keyResults.slice(3), notes = p.notes as Partial<Record<(typeof NOTES)[number][0], string>> | undefined;
  return (
    <details className="group mt-14 border-y border-border-strong">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-4 text-[20px] font-semibold [font-stretch:108%] [&::-webkit-details-marker]:hidden">
        How it is built
        <ChevronDown className="h-5 w-5 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <div className="grid max-w-[1200px] gap-x-[4vw] gap-y-8 pb-10 pt-2 wide:grid-cols-2">
        {notes && NOTES.map(([k, label]) => notes[k] && (
          <section key={k}>
            <h2 className="text-[16px] font-semibold">{label}</h2>
            <p className="mt-1.5 text-[16px] leading-[1.6] text-muted-foreground">{notes[k]}</p>
          </section>
        ))}
        {more.length > 0 && (
          <section className={notes ? 'wide:col-span-2' : ''}>
            <h2 className="text-[16px] font-semibold">Also</h2>
            <ul className="mt-1.5 list-disc space-y-1.5 pl-5 text-[16px] leading-[1.55] text-muted-foreground marker:text-border-strong">
              {more.map(r => <li key={r}>{r}.</li>)}
            </ul>
          </section>
        )}
        <section>
          <h2 className="text-[16px] font-semibold">Built with</h2>
          <p className="mt-1.5 text-[16px] leading-[1.6] text-muted-foreground">{p.tech.join(', ')}</p>
        </section>
      </div>
    </details>
  );
}

export interface Lesson { to: string; name: string; text: string; image: string; w: number; h: number }

/** The site's own video or book about the project. */
export const Learn = ({ title, items }: { title: string; items: Lesson[] }) => (
  <section className="mt-16">
    <h2 className="text-[20px] font-semibold [font-stretch:108%]">{title}</h2>
    <ul className={`mt-5 grid gap-x-[4vw] gap-y-6 ${items.length > 1 ? 'wide:grid-cols-2' : ''}`}>
      {items.map(l => (
        <li key={l.to}>
          <Link to={l.to} className="group grid grid-cols-[128px_minmax(0,1fr)] items-center gap-5 sm:grid-cols-[192px_minmax(0,1fr)]">
            <span className="flex aspect-video items-center justify-center overflow-hidden rounded-[4px] bg-secondary"><img src={l.image} alt="" width={l.w} height={l.h} loading="lazy" className="h-full w-auto" /></span>
            <span>
              <span className="block text-[18px] font-semibold leading-snug group-hover:underline group-hover:decoration-signal group-hover:underline-offset-4">{l.name}</span>
              <span className="mt-0.5 block text-[16px] text-muted-foreground">{l.text}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
);

export function NextProject({ p }: { p: PortfolioProject }) {
  const next = PROJECTS[(PROJECTS.indexOf(p) + 1) % PROJECTS.length];
  return (
    <>
      <p className="mt-16 text-[15px] text-muted-foreground">Next project</p>
      <Link to={`/work/${next.id}`} className="link mt-1 inline-block text-[clamp(1.5rem,3.4vw,2.5rem)] font-bold leading-tight tracking-[-0.02em] [font-stretch:114%]">{splitTitle(next.title).name}</Link>
    </>
  );
}
