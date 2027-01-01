import { PageHead } from '@/components/PageHead';
import { AllWork, HowItIsBuilt, NextProject, Out, Results } from '@/components/project/parts';
import { InUse } from '@/components/webaudio/InUse';
import { Machine } from '@/components/webaudio/Machine';
import { Tickets } from '@/components/webaudio/Tickets';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  WebAudioTV by one story on its way to a phone, and what is left of it when a part of the site is
  taken away. The five listens, the sound, the screens and the answers were recorded from the
  product's own code on one computer, with stories nobody owns in place of its catalogue.
*/

const p = getProject('web-audio-tv')!;

export default function WebAudioTv() {
  const { name, about } = splitTitle(p.title), section = 'mt-20 sm:mt-28', lede = 'max-w-[56ch] text-[17px] leading-[1.5] text-muted-foreground';
  return (
    <article className="min-h-[100dvh] pb-24 pt-20 wide:pt-[72px] short:pt-[60px]">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={VISUALS[p.id].src} />
      <header className="page-gutter mx-auto grid max-w-[1600px] gap-x-[4vw] wide:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] wide:items-end">
        <div>
          <AllWork />
          <h1 className="display mt-2 !text-[clamp(2rem,11.4vw,2.75rem)] wide:!text-[clamp(2.5rem,4.4vw,4.5rem)]">{name}</h1>
          <p className="mt-2 text-[19px] font-semibold leading-snug">{about}</p>
        </div>
        <div className="mt-4 wide:mt-0">
          <p className="max-w-[62ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">{p.description}</p>
          <div className="mt-4"><Out href={p.links.demo!} solid>Open webaudiotv.com</Out></div>
        </div>
      </header>

      <div className="mt-4"><Machine /></div>

      <div className="page-gutter mx-auto max-w-[1600px]">
        <p className="mt-8 max-w-[92ch] text-[15px] leading-[1.5] text-muted-foreground">Recorded from the real app and its audio server, running on my computer, not from the live site. The story is <em>The Signal-Man</em> by Charles Dickens, read by a computer voice. The app takes a story in pieces of a few minutes; the reel shows them as one steady pull.</p>

        <section className={section}><InUse /></section>

        <section className={section}>
          <h2 className="section-title">Who gets a ticket</h2>
          <p className={`${lede} mt-4`}>One function decides who may listen. These are its answers for six people and four kinds of story. A ticket is for one person and one story, and never lasts longer than their PRO does.</p>
          <Tickets />
        </section>

        <section className={`${section} wa-saved`}>
          <div>
            <h2 className="section-title">Open while the database is down</h2>
            <p className="mt-4 max-w-[48ch] text-[17px] leading-[1.5]">The audio server keeps a copy of the free catalogue and renews it every six hours. When the database does not answer, the site opens with that copy, and free chapters still play.</p>
            <p className="mt-3 max-w-[48ch] text-[17px] leading-[1.5] text-muted-foreground">Signing in, PRO and saved progress wait until the database is back.</p>
          </div>
          <img src="/projects/webaudio/saved.webp" alt="The site during maintenance: a line says that free chapters are still playing, and under it are the covers of twelve stories." width={640} height={1385} loading="lazy" />
          <img src="/projects/webaudio/saved-playing.webp" alt="One of those stories, playing, seven seconds in." width={640} height={1385} loading="lazy" />
        </section>

        <section className={section}>
          <h2 className="section-title">Testing</h2>
          <Results p={p} className="mt-8" />
          <HowItIsBuilt p={p} />
        </section>
        <NextProject p={p} />
      </div>
    </article>
  );
}
