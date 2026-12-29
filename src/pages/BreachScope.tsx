import { PageHead } from '@/components/PageHead';
import { Record } from '@/components/breachscope/Record';
import { DAY, FEEDS } from '@/components/breachscope/day';
import { ReportGlobe } from '@/components/breachscope/ReportGlobe';
import { Film, type Scene } from '@/components/project/Film';
import { AllWork, HowItIsBuilt, Learn, NextProject, Out, Results } from '@/components/project/parts';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  BreachScope as a product: its globe with a day of real reports on it, what one
  record tells you, the window it is used in, and the feeds behind it. Every
  picture is of BreachScope and every number is from its own snapshot or README.
*/

const p = getProject('breachscope')!;

/** How long the film stays at each stop, the way there included. */
const STOPS: Scene[] = [
  { seconds: 2.9, name: 'Earth', label: 'Go to the Earth, with the reported addresses on it', picture: '/projects/breachscope/zoom-1.webp' },
  { seconds: 3.25, name: 'Planets', label: 'Go to the Solar System, with the planets where they are today', picture: '/projects/breachscope/zoom-2.webp' },
  { seconds: 3.25, name: 'Stars', label: 'Go to the nearest stars', picture: '/projects/breachscope/zoom-3.webp' },
  { seconds: 3.25, name: 'Milky Way', label: 'Go to the Milky Way', picture: '/projects/breachscope/zoom-4.webp' },
  { seconds: 3.25, name: 'Galaxies', label: 'Go to the nearest galaxies', picture: '/projects/breachscope/zoom-5.webp' },
  { seconds: 2.43, name: 'Edge', label: 'Go to the edge of the observable universe', picture: '/projects/breachscope/zoom-6.webp' },
];

const CONSOLE = [
  ['Map', 'A globe or a flat map, from the whole Earth down to street names.'],
  ['List', 'Vulnerabilities and breaches have no place on a map, so they are here.'],
  ['Replay', 'The last 24 hours again, in the order they were reported.'],
  ['Status', 'Names the feeds that are failing or off. In an outage the last records stay, with their age.'],
];

const LEARN = [{ to: '/books/inside-the-projects', name: 'Read the chapter', text: 'Chapter 4 of Inside the Projects, from the feeds to the map.', image: '/books/inside-the-projects/cover.webp', w: 640, h: 905 }];

const credit = { target: '_blank', rel: 'noopener noreferrer', 'data-credit': '', className: 'link' };

export default function BreachScope() {
  const { name, about } = splitTitle(p.title);
  const title = 'section-title', section = 'mt-20 sm:mt-28', lede = 'max-w-[56ch] text-[17px] leading-[1.5] text-muted-foreground';

  return (
    <article className="page-gutter mx-auto min-h-[100dvh] max-w-[1600px] pb-24 pt-24 sm:pt-28">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={VISUALS[p.id].src} />
      <AllWork />

      <header className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-x-[4vw] gap-y-8 wide:grid-cols-[minmax(0,32%)_minmax(0,1fr)] short:grid-cols-1">
        <div>
          <h1 className="display !text-[min(2.4rem,10.8vw)] wide:!text-[clamp(2.2rem,3.7vw,3.6rem)] short:!text-[2.4rem]">{name}</h1>
          <p className="mt-3 text-[19px] font-semibold leading-snug [text-wrap:balance] sm:text-[22px]">{about}</p>
          <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.5] text-muted-foreground">{p.description}</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Out href={p.links.demo!} solid>Open the live site</Out>
            <Out href={p.links.github!}>Source code</Out>
          </div>
        </div>
        <ReportGlobe />
      </header>

      <section className={section}>
        <h2 className={title}>Every record shows its source</h2>
        <div className="mt-8 sm:mt-10"><Record /></div>
      </section>

      <section className={section}>
        <div className="grid gap-x-[4vw] gap-y-3 wide:grid-cols-2 wide:items-end">
          <h2 className={title}>The console</h2>
          <p className={lede}>196 records when this was taken: 105 on the map, and 66 exploited vulnerabilities and 25 data breaches in the list.</p>
        </div>
        <picture>
          <source media="(max-width: 639px)" srcSet="/projects/breachscope/console-phone.webp" width={780} height={1560} />
          <img src="/projects/breachscope/console.webp" width={1920} height={1200} loading="lazy" className="mt-8 h-auto w-full rounded-[10px]"
            alt="The BreachScope console: a list of records, the globe with a dot at each city, and a timeline of the last 24 hours." />
        </picture>
        <dl className="mt-10 grid gap-x-[3vw] gap-y-6 sm:grid-cols-2 wide:grid-cols-4">
          {CONSOLE.map(([what, text]) => (
            <div key={what} className="border-t border-border-strong pt-3">
              <dt className="text-[18px] font-semibold">{what}</dt>
              <dd className="mt-1 text-[16px] leading-[1.5] text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={section}>
        <div className="grid gap-x-[4vw] gap-y-3 wide:grid-cols-2 wide:items-end">
          <h2 className={title}>Keep zooming out</h2>
          <p className={lede}>Past the planets at their real positions and the Milky Way, to 27,000 surveyed galaxies and quasars. It is one movement, with no cut.</p>
        </div>
        <div className="mt-8">
          <Film silent src="/projects/breachscope/zoom.mp4" small="/projects/breachscope/zoom-small.mp4" poster="/projects/breachscope/zoom.webp" posterAt={0.8} scenes={STOPS} label="Zooming out in BreachScope, from the Earth to the edge of the observable universe">
            Filmed in BreachScope. From outside, the shape of the Milky Way is an artist’s impression.
          </Film>
        </div>
      </section>

      <section className={section}>
        <div className="grid gap-x-[4vw] gap-y-3 wide:grid-cols-2 wide:items-end">
          <h2 className={title}>The feeds</h2>
          <p className={lede}>Seven are built. The live site was reading four on {DAY}. The other three need a key.</p>
        </div>
        <ul className="mt-8 border-b border-border-strong">
          {FEEDS.map(f => (
            <li key={f.name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-5 gap-y-0.5 border-t border-border-strong py-3.5 text-[16px] leading-[1.45] wide:grid-cols-[minmax(0,1.1fr)_minmax(0,1.6fr)_minmax(0,1fr)_56px] wide:items-baseline">
              <a href={f.url} {...credit} className="link justify-self-start text-[18px] font-semibold">{f.name}</a>
              <span className="order-last text-muted-foreground wide:order-none">{f.adds}</span>
              <span className="order-last col-span-2 text-[15px] text-muted-foreground wide:order-none wide:col-span-1 wide:text-[16px]">{f.licence}</span>
              <span className={f.on ? 'font-semibold' : 'text-muted-foreground'}>{f.on ? 'On' : 'Off'}</span>
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-[80ch] text-[15px] leading-[1.5] text-muted-foreground">
          Locations by <a href="https://db-ip.com" {...credit}>DB-IP</a>. Pictures of the Earth by NASA. The other pictures in the film are by NASA, ESA, ESO and others, <a href="https://breachscope-live.vercel.app/about#sources" {...credit}>each listed with its licence</a>.
        </p>
      </section>

      <section className={section}>
        <h2 className={title}>Speed and testing</h2>
        <Results p={p} className="mt-8" />
        <HowItIsBuilt p={p} />
      </section>

      <Learn title="See how it works" items={LEARN} />
      <NextProject p={p} />
    </article>
  );
}
