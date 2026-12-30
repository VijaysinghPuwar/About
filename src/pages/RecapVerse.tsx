import { PageHead } from '@/components/PageHead';
import { Film, type Scene } from '@/components/project/Film';
import { AllWork, HowItIsBuilt, Learn, NextProject, Out, Results } from '@/components/project/parts';
import { Speaker } from '@/components/recapverse/Speaker';
import { Steps } from '@/components/recapverse/Steps';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  Recap Verse as a product: a sample chapter taken through its seven steps, the
  video that came out, how it decides who is speaking, and the window it is used
  in. The chapter was drawn for this; everything done to it was done by Recap Verse.
*/

const p = getProject('recap-verse')!;

/** From the start of one line to the start of the next, in the finished video. */
const SCENES: Scene[] = [
  { seconds: 3.07, name: 'Ren', label: 'Go to panel 1: Ren steps into the courtyard as the gate seals behind him.', picture: '/projects/recap-verse/film-1.webp' },
  { seconds: 3.01, name: 'The Warden', label: 'Go to panel 2: The Warden does not turn around. The guards do.', picture: '/projects/recap-verse/film-2.webp' },
  { seconds: 2.34, name: 'Sae', label: 'Go to panel 3: Sae counts the torches along the wall.', picture: '/projects/recap-verse/film-3.webp' },
  { seconds: 2.33, name: 'Eleven', label: 'Go to panel 4: Eleven. Last night there were nine.', picture: '/projects/recap-verse/film-4.webp' },
];

const WORKSPACE = [
  ['Your own AI key', 'The panels are read and the lines written on your Anthropic, OpenAI or Google key, which is stored encrypted.'],
  ['Voices', 'Built-in voices in 15 languages are free. Your own ElevenLabs voices work too.'],
  ['Changes', 'Edit one line, and only that line is recorded again.'],
  ['The video', 'It is made in your browser, up to 1080p, and never uploaded.'],
];

const LEARN = [{ to: '/books/inside-the-projects', name: 'Read the chapter', text: 'Chapter 6 of Inside the Projects, on how the production platform works.', image: '/books/inside-the-projects/cover.webp', w: 640, h: 905 }];

export default function RecapVerse() {
  const { name, about } = splitTitle(p.title);
  const title = 'section-title', section = 'mt-20 sm:mt-28', lede = 'max-w-[56ch] text-[17px] leading-[1.5] text-muted-foreground';
  const heading = 'grid gap-x-[4vw] gap-y-3 wide:grid-cols-2 wide:items-end';

  return (
    <article className="page-gutter mx-auto min-h-[100dvh] max-w-[1600px] pb-24 pt-24 sm:pt-28">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={VISUALS[p.id].src} />
      <AllWork />

      <header className="mt-4 grid grid-cols-[minmax(0,1fr)] gap-x-[4vw] gap-y-8 wide:grid-cols-[minmax(0,32%)_minmax(0,1fr)] short:grid-cols-1">
        <div>
          <h1 className="display !text-[2.5rem] wide:!text-[clamp(2.4rem,4.2vw,4.25rem)] short:!text-[2.4rem]">{name}</h1>
          <p className="mt-3 text-[19px] font-semibold leading-snug [text-wrap:balance] sm:text-[22px]">{about}</p>
          <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.5] text-muted-foreground">{p.description}</p>
          <div className="mt-6"><Out href={p.links.demo!} solid>Open the live site</Out></div>
        </div>
        <Steps />
      </header>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>The video it made</h2>
          <p className={lede}>Four panels, eleven seconds, and a built-in voice.</p>
        </div>
        <div className="mt-8">
          <Film src="/projects/recap-verse/film.mp4" small="/projects/recap-verse/film-small.mp4" poster="/projects/recap-verse/film.webp" posterAt={0.8} scenes={SCENES} label="An 11-second video made with Recap Verse, about a gate, a warden and eleven torches">
            The chapter is a sample, drawn and written for this. The voice, the timing, the captions and the movement are Recap Verse’s.
          </Film>
        </div>
      </section>

      <section className={section}>
        <div className={heading}>
          <h2 className={title}>Who said it?</h2>
          <p className={lede}>An AI model reads the panel, but it does not get the last word on who is speaking. Here it says the Warden, every time.</p>
        </div>
        <div className="mt-8"><Speaker /></div>
      </section>

      <section className={section}>
        <h2 className={title}>The workspace</h2>
        <picture>
          <source media="(max-width: 639px)" srcSet="/projects/recap-verse/app-phone.webp" width={780} height={1560} />
          <img src="/projects/recap-verse/app.webp" width={1920} height={1200} loading="lazy" className="mt-8 h-auto w-full rounded-[10px]"
            alt="Recap Verse at its Narrate step: the seven steps along the top, the four panels with their lines, one panel large, and its line open for editing." />
        </picture>
        <dl className="mt-10 grid gap-x-[3vw] gap-y-6 sm:grid-cols-2 wide:grid-cols-4">
          {WORKSPACE.map(([what, text]) => (
            <div key={what} className="border-t border-border-strong pt-3">
              <dt className="text-[18px] font-semibold">{what}</dt>
              <dd className="mt-1 text-[16px] leading-[1.5] text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={section}>
        <h2 className={title}>Running it</h2>
        <Results p={p} className="mt-8" />
        <HowItIsBuilt p={p} />
      </section>

      <Learn title="See how it works" items={LEARN} />
      <NextProject p={p} />
    </article>
  );
}
