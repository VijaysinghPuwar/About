import { PageHead } from '@/components/PageHead';
import { Film, type Scene } from '@/components/project/Film';
import { AllWork, HowItIsBuilt, Learn, NextProject, Out, Results } from '@/components/project/parts';
import { Cheats } from '@/components/trustkart/Cheats';
import { Race } from '@/components/trustkart/Race';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  TrustKart as a product: twelve shoppers after the last three of something, a whole
  order in the store itself, and what it answers to somebody who tries to cheat it.
  The races and the answers are recorded from the store, and the film is the store.
*/

const p = getProject('trustkart')!;

const SCENES: Scene[] = [
  { seconds: 4.8, name: 'Search', label: 'Go to the search for a gaming laptop under $2000.', picture: '/projects/trustkart/film-1.webp' },
  { seconds: 6.6, name: 'Choose', label: 'Go to the results and one of the laptops.', picture: '/projects/trustkart/film-2.webp' },
  { seconds: 9, name: 'Check out', label: 'Go to the cart and the checkout.', picture: '/projects/trustkart/film-3.webp' },
  { seconds: 6.6, name: 'Order', label: 'Go to the order being placed.', picture: '/projects/trustkart/film-4.webp' },
  { seconds: 4, name: 'Delivery', label: 'Go to the same order, delivered.', picture: '/projects/trustkart/film-5.webp' },
];

const FACTS = [
  ['Real products', '2,201 of them from 198 brands, with the makers’ own photos and specifications.'],
  ['Search in plain words', '“gaming laptop under $2000” becomes a category and a price limit. You can take either one off.'],
  ['After you buy', 'Follow the parcel for seven days, cancel before it ships, or return it within 30 days.'],
  ['With or without an account', 'Check out as a guest or signed in. A guest’s cart follows them when they sign in.'],
];

const LEARN = [{ to: '/books/inside-the-projects', name: 'Read the chapter', text: 'Chapter 7 of Inside the Projects has a section on how the store works.', image: '/books/inside-the-projects/cover.webp', w: 640, h: 905 }];

export default function TrustKart() {
  const { name, about } = splitTitle(p.title);
  const title = 'section-title', section = 'mt-20 sm:mt-28', lede = 'max-w-[56ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:balance]';
  const heading = 'grid gap-x-[4vw] gap-y-3 wide:grid-cols-2 wide:items-end';

  return (
    <article className="page-gutter mx-auto min-h-[100dvh] max-w-[1600px] pb-24 pt-24 sm:pt-28">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={VISUALS[p.id].src} />
      <AllWork />

      <header className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-x-[4vw] gap-y-8 wide:grid-cols-[minmax(0,32%)_minmax(0,1fr)] short:grid-cols-1">
        <div>
          <h1 className="display !text-[2.5rem] wide:!text-[clamp(2.5rem,4.6vw,4.75rem)] short:!text-[2.5rem]">{name}</h1>
          <p className="mt-3 text-[19px] font-semibold leading-snug [text-wrap:balance] sm:text-[22px]">{about}</p>
          <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">{p.description}</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Out href={p.links.demo!} solid>Open the store</Out>
            <Out href={p.links.github!}>Source code</Out>
          </div>
          <p className="mt-4 max-w-[46ch] text-[15px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">You can browse straight away. The free server sleeps when nobody visits, so the cart can take up to about two minutes to connect.</p>
        </div>
        <Race />
      </header>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>A whole order in the store</h2>
          <p className={lede}>From a search to the delivery. No real money is charged and nothing ships.</p>
        </div>
        <div className="mt-8">
          <Film src="/projects/trustkart/film.mp4" small="/projects/trustkart/film-small.mp4" poster="/projects/trustkart/film.webp" smallPoster="/projects/trustkart/film-phone.webp" posterAt={0.5} scenes={SCENES} silent room={54} label="A 31-second recording of TrustKart: searching for a laptop, checking out, and the order delivered">
            The real store with its server on my computer. For the last scene I moved the order back seven days, so that it had been delivered.
          </Film>
        </div>
        <dl className="mt-10 grid gap-x-[3vw] gap-y-6 sm:grid-cols-2 wide:grid-cols-4">
          {FACTS.map(([what, text]) => (
            <div key={what} className="border-t border-border-strong pt-3">
              <dt className="text-[18px] font-semibold">{what}</dt>
              <dd className="mt-1 text-[16px] leading-[1.5] text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>I tried to cheat it</h2>
          <p className={lede}>I sent the store orders that its own pages would never send.</p>
        </div>
        <Cheats />
      </section>

      <section className={section}>
        <h2 className={title}>Testing</h2>
        <Results p={p} className="mt-8" />
        <HowItIsBuilt p={p} />
        <p className="mt-4 max-w-[80ch] text-[15px] leading-[1.5] text-muted-foreground">Product names, logos and photos belong to their owners. TrustKart is not connected with any of them.</p>
      </section>

      <Learn title="See how it works" items={LEARN} />
      <NextProject p={p} />
    </article>
  );
}
