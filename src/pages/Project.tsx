import { Link, useParams } from 'react-router-dom';
import { PageHead } from '@/components/PageHead';
import { AllWork, HowItIsBuilt, NextProject, Out, Results } from '@/components/project/parts';
import NotFound from '@/pages/NotFound';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  One project: what it is, a real picture of it, three things that are true of
  it, and where to see it. How it was built is folded underneath, for the
  engineer who wants it. Spoonstill has a page of its own (`Spoonstill.tsx`).
*/

export default function Project() {
  const { id } = useParams();
  const p = getProject(id);
  if (!p) return <NotFound />;
  const { name, about } = splitTitle(p.title), v = VISUALS[p.id];
  const links = p.links as { github: string | null; demo: string | null; writeup: string | null; video?: string };
  const small = v && v.w < 1000;

  return (
    <article className="page-gutter mx-auto min-h-[100dvh] max-w-[1600px] pb-24 pt-24 sm:pt-28">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={v?.src} />
      <AllWork />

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

      <Results p={p} className="mt-12 sm:mt-16" />
      <HowItIsBuilt p={p} />
      <NextProject p={p} />
    </article>
  );
}
