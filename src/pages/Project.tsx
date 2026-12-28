import { Link, useParams } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, ChevronLeft } from 'lucide-react';
import { PageHead } from '@/components/PageHead';
import NotFound from '@/pages/NotFound';
import { PROJECTS, VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  One project: what it is, a real picture of it, three things that are true of
  it, and where to see it. How it was built is folded underneath, for the
  engineer who wants it.
*/

const NOTES = [['constraint', 'The problem'], ['choice', 'What I did'], ['tested', 'How it was tested'], ['limits', 'What it does not do']] as const;

export default function Project() {
  const { id } = useParams();
  const p = getProject(id);
  if (!p) return <NotFound />;
  const { name, about } = splitTitle(p.title), v = VISUALS[p.id];
  const links = p.links as { github: string | null; demo: string | null; writeup: string | null; video?: string };
  const more = p.keyResults.slice(3), notes = p.notes as Partial<Record<(typeof NOTES)[number][0], string>> | undefined;
  const next = PROJECTS[(PROJECTS.indexOf(p) + 1) % PROJECTS.length];
  const small = v && v.w < 1000;

  return (
    <article className="page-gutter mx-auto min-h-[100dvh] max-w-[1600px] pb-24 pt-24 sm:pt-28">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={v?.src} />
      <Link to="/work" className="-ml-2 inline-flex h-11 items-center gap-1 px-2 text-[15px] text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" aria-hidden="true" /> All work
      </Link>

      <header className="mt-4 grid gap-x-[4vw] gap-y-6 wide:grid-cols-[minmax(0,1fr)_minmax(0,38%)] wide:items-end">
        <div>
          <h1 className={name.length > 26 ? 'section-title' : 'display'}>{name}</h1>
          {about && <p className="mt-3 text-[19px] font-semibold leading-snug sm:text-[22px]">{about}</p>}
        </div>
        <div>
          <p className="max-w-[56ch] text-[17px] leading-[1.5] text-muted-foreground">{p.description}</p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            {links.demo && <Out href={links.demo} solid>{links.demo.includes('/releases') ? 'Download' : 'Open it'}</Out>}
            {links.github && <Out href={links.github} solid={!links.demo}>Source code</Out>}
            {links.writeup && <Out href={links.writeup}>Write-up</Out>}
            {links.video && <Link to={links.video} className="btn-outline inline-flex h-11 items-center rounded-md px-4 text-[15px] font-semibold">Watch the video</Link>}
          </div>
          {!links.github && <p className="mt-3 text-[14.5px] text-muted-dim">The source code is private.</p>}
        </div>
      </header>

      {v && (
        <img src={v.src} alt={v.alt} width={v.w} height={v.h} className={small ? 'mt-10 w-full max-w-[767px] rounded-md sm:mt-14' : 'mt-10 w-full rounded-md sm:mt-14'} />
      )}

      <ul className="mt-12 grid gap-x-[4vw] gap-y-8 sm:mt-16 wide:grid-cols-3">
        {p.keyResults.slice(0, 3).map(r => <li key={r} className="border-t-2 border-foreground pt-4 text-[18px] font-medium leading-[1.4] [overflow-wrap:anywhere]">{r}.</li>)}
      </ul>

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

      <p className="mt-16 text-[15px] text-muted-foreground">Next project</p>
      <Link to={`/work/${next.id}`} className="link mt-1 inline-block text-[clamp(1.5rem,3.4vw,2.5rem)] font-bold leading-tight tracking-[-0.02em] [font-stretch:114%]">{splitTitle(next.title).name}</Link>
    </article>
  );
}

function Out({ href, solid, children }: { href: string; solid?: boolean; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`${solid ? 'btn-solid' : 'btn-outline font-semibold'} inline-flex h-11 items-center gap-1.5 rounded-md px-4 text-[15px]`}>
      {children} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
    </a>
  );
}
