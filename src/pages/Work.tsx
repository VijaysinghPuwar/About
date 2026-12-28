import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { PageHead } from '@/components/PageHead';
import { cn } from '@/lib/utils';
import { FEATURED, PROJECTS, VISUALS, getProject, splitTitle, type PortfolioProject } from '@/lib/projects';
import { countProjectsUsing, findSkill, usesSkill } from '@/lib/skills';

/*
  Every project. The four the résumé names lead with their pictures; the rest
  are a list to scan. Searching or choosing a skill turns the whole page into
  one list of matches, and both are in the address, so a filtered view can be
  linked to and Back undoes it.
*/

const SKILLS = ['Python', 'Rust', 'Go', 'TypeScript', 'PowerShell', 'Cisco Routing & Switching', 'AWS', 'Linux'];

export default function Work() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '', skill = params.get('skill') ?? '';
  const set = (next: { q?: string; skill?: string }) => {
    const p = new URLSearchParams(params);
    for (const [k, v] of Object.entries(next)) if (v) p.set(k, v); else p.delete(k);
    setParams(p, { replace: true, preventScrollReset: true });
  };
  const matches = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean), aliases = findSkill(skill)?.match;
    return PROJECTS.filter(p => {
      const text = [p.title, p.description, p.category, ...p.tech, ...p.tags].join(' ').toLowerCase();
      return words.every(w => text.includes(w)) && (!skill || (aliases ? usesSkill(p.tech, aliases) : text.includes(skill.toLowerCase())));
    });
  }, [q, skill]);
  const filtering = !!(q.trim() || skill);
  const lead = FEATURED.map(f => f.id);
  const rest = PROJECTS.filter(p => !lead.includes(p.id));
  const skills = SKILLS.includes(skill) || !skill ? SKILLS : [skill, ...SKILLS];

  return (
    <div className="page-gutter mx-auto min-h-[100dvh] max-w-[1600px] pb-24 pt-28 sm:pt-36">
      <PageHead title="Work" path="/work" description="Every project by Vijaysingh Puwar: live products, open-source tools, network labs and security automation, with the source code where it is public." />
      <h1 className="display">Work</h1>

      <div className="mt-8 flex flex-col gap-4 wide:flex-row wide:items-center wide:justify-between">
        <label className="relative block wide:w-[340px]">
          <span className="sr-only">Search projects</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <input type="search" value={q} onChange={e => set({ q: e.target.value })} placeholder={`Search ${PROJECTS.length} projects`} className="h-12 w-full rounded-md border border-input bg-card pl-11 pr-3 text-[16px] placeholder:text-muted-dim" />
        </label>
        <div role="group" aria-label="Filter by skill" className="flex flex-wrap gap-2">
          {skills.map(s => (
            <button key={s} type="button" aria-pressed={s === skill} onClick={() => set({ skill: s === skill ? '' : s })} className={cn('h-10 rounded-md border px-3 text-[14px] font-medium', s === skill ? 'border-foreground bg-foreground text-background' : 'border-border-strong hover:border-foreground')}>
              {s === 'Cisco Routing & Switching' ? 'Cisco' : s} <span className={cn('tabular-nums', s === skill ? 'opacity-70' : 'text-muted-dim')}>{countProjectsUsing(PROJECTS, findSkill(s)?.match ?? [])}</span>
            </button>
          ))}
        </div>
      </div>

      <p role="status" className={cn(filtering ? 'mt-10 text-[16px] text-muted-foreground' : 'sr-only')}>
        {filtering && <>{matches.length === 0 ? 'No project matches.' : `${matches.length} ${matches.length === 1 ? 'project' : 'projects'}`} <button type="button" onClick={() => setParams({}, { replace: true })} className="link ml-2 inline-flex h-10 items-center font-medium text-foreground">Clear</button></>}
      </p>

      {filtering ? <List items={matches} /> : (
        <>
          <ul className="mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 sm:gap-x-10">
            {lead.map(id => getProject(id)!).map((p, i) => {
              const { name, about } = splitTitle(p.title), v = VISUALS[p.id];
              return (
                <li key={p.id}>
                  <Link to={`/work/${p.id}`} className="group block">
                    <img src={v.src} alt="" width={v.w} height={v.h} loading={i < 2 ? 'eager' : 'lazy'} className="w-full rounded-md" />
                    <h2 className="mt-5 text-[26px] leading-tight [font-stretch:114%] group-hover:underline group-hover:decoration-signal group-hover:underline-offset-4 sm:text-[30px]">{name}</h2>
                    <p className="mt-1 text-[16.5px] text-muted-foreground">{about}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
          <h2 className="mt-20 text-[17px] font-semibold">More projects</h2>
          <List items={rest} />
        </>
      )}
    </div>
  );
}

function List({ items }: { items: PortfolioProject[] }) {
  if (!items.length) return null;
  return (
    <ul className="mt-4 border-t border-border-strong">
      {items.map(p => {
        const { name, about } = splitTitle(p.title);
        return (
          <li key={p.id} className="border-b border-border">
            <Link to={`/work/${p.id}`} className="group grid gap-x-10 gap-y-0.5 py-4 sm:py-5 wide:grid-cols-[minmax(0,5fr)_minmax(0,6fr)_auto] wide:items-baseline">
              <span className="text-[20px] font-semibold leading-snug [font-stretch:108%] group-hover:underline group-hover:decoration-signal group-hover:underline-offset-4 sm:text-[22px]">{name}</span>
              <span className="text-[15.5px] text-muted-foreground">{about || p.category}</span>
              <span className="hidden text-[15px] tabular-nums text-muted-dim wide:block">{p.year}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
