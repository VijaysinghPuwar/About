import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownToLine } from 'lucide-react';
import { PageHead } from '@/components/PageHead';
import { AllWork, HowItIsBuilt, NextProject, Out, Results } from '@/components/project/parts';
import { Film } from '@/components/spoonstill/Film';
import { Layers } from '@/components/spoonstill/Layers';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';
import '@/styles/spoonstill.css';

/*
  Spoonstill as a product: what it makes, what goes into it, the window it is
  used in, and how to get it. Every picture, sound and subtitle here came out
  of Spoonstill, and every figure is in its README.
*/

const p = getProject('spoonstill')!;
const LATEST = `${p.links.demo}/download/`;

const CHOICES = [
  ['Voice', 'Your own recordings, about 310 online voices, or 27 that work offline.'],
  ['Camera', 'A slow zoom, or one that films each picture as a scene and reads a comic page panel by panel.'],
  ['Subtitles', '29 styles. 11 of them follow the voice word by word.'],
  ['Size', 'Wide, tall or square, from 720p to 4K.'],
];

const SYSTEMS = [
  { name: 'macOS', file: 'spoonstill-macOS.dmg', needs: 'macOS 12 or later, Apple silicon or Intel.', first: 'The first time, click Done on the warning. Then open System Settings, Privacy & Security, and choose Open Anyway.' },
  { name: 'Windows', file: 'spoonstill-Windows-Installer.exe', needs: 'Windows 10 or 11, 64-bit.', first: 'The first time, click More info on the warning, then Run anyway.' },
];

const LEARN = [
  { to: p.links.video!, name: 'Watch the video', text: '3 hours 23 minutes, line by line, for beginners.', image: '/videos/spoonstill-explained-640.webp', w: 640, h: 360 },
  { to: '/books/spoonstill', name: 'Read the book', text: '41 chapters, from the first idea to the tests.', image: '/books/spoonstill/cover.webp', w: 640, h: 905 },
];

export default function Spoonstill() {
  const { name, about } = splitTitle(p.title);
  // The browser looks for the section before this page has been fetched.
  useEffect(() => { if (window.location.hash === '#download') document.getElementById('download')?.scrollIntoView({ behavior: 'instant' }); }, []);
  const title = 'section-title', section = 'mt-20 sm:mt-28';

  return (
    <article className="page-gutter mx-auto min-h-[100dvh] max-w-[1600px] pb-24 pt-24 sm:pt-28">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={VISUALS[p.id].src} />
      <AllWork />

      <header className="mt-4 grid gap-x-[4vw] gap-y-8 wide:grid-cols-[minmax(0,34%)_minmax(0,1fr)]">
        <div>
          <h1 className="display !text-[clamp(2.5rem,4.6vw,4.75rem)]">{name}</h1>
          <p className="mt-3 text-[19px] font-semibold leading-snug [text-wrap:balance] sm:text-[22px]">{about}</p>
          <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.5] text-muted-foreground">{p.description}</p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <a href="#download" className="btn-solid inline-flex h-11 items-center gap-1.5 rounded-md px-4 text-[15px]">Download <ArrowDownToLine className="h-4 w-4" aria-hidden="true" /></a>
            <Out href={p.links.github!}>Source code</Out>
          </div>
        </div>
        <Film />
      </header>

      <section className={section}>
        <h2 className={title}>What goes into one scene</h2>
        <div className="mt-6 sm:mt-8"><Layers /></div>
      </section>

      <section className={section}>
        <div className="grid gap-x-[4vw] gap-y-3 wide:grid-cols-2 wide:items-end">
          <h2 className={title}>No timeline to edit</h2>
          <p className="max-w-[56ch] text-[17px] leading-[1.5] text-muted-foreground">Bring in the pictures and the text, choose a voice and a look, and press Render. There is a command-line version too.</p>
        </div>
        <img src="/projects/spoonstill/app.webp" width={1760} height={1084} loading="lazy" className="mt-8 w-full rounded-[1.2vw]"
          alt="The Spoonstill window with the raft film open: six scenes, each a picture and the line said over it, the steps Scenes, Voice, Subtitles, Output and Render, and a Render button." />
        <dl className="mt-10 grid gap-x-[3vw] gap-y-6 sm:grid-cols-2 wide:grid-cols-4">
          {CHOICES.map(([what, text]) => (
            <div key={what} className="border-t border-border-strong pt-3">
              <dt className="text-[18px] font-semibold">{what}</dt>
              <dd className="mt-1 text-[16px] leading-[1.5] text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section id="download" className={section}>
        <h2 className={title}>Download</h2>
        <p className="mt-3 max-w-[62ch] text-[17px] leading-[1.5] text-muted-foreground">The builds are not signed yet, so your computer will warn you once. Spoonstill also needs FFmpeg, and the app can install it for you.</p>
        <div className="mt-8 grid gap-x-[4vw] gap-y-10 wide:grid-cols-2">
          {SYSTEMS.map(s => (
            <div key={s.name} className="border-t-2 border-foreground pt-4">
              <a href={LATEST + s.file} className="btn-solid inline-flex h-12 items-center gap-2 rounded-md px-5 text-[16px]"><ArrowDownToLine className="h-[18px] w-[18px]" aria-hidden="true" /> Download for {s.name}</a>
              <p className="mt-4 text-[16px] font-medium">{s.needs}</p>
              <p className="mt-1 max-w-[52ch] text-[16px] leading-[1.5] text-muted-foreground">{s.first}</p>
            </div>
          ))}
        </div>
        <div className="mt-8"><Out href={p.links.demo!}>All downloads</Out></div>
      </section>

      <section className={section}>
        <h2 className={title}>Speed and testing</h2>
        <Results p={p} className="mt-8" />
        <HowItIsBuilt p={p} />
      </section>

      <section className="mt-16">
        <h2 className="text-[20px] font-semibold [font-stretch:108%]">See how the code works</h2>
        <ul className="mt-5 grid gap-x-[4vw] gap-y-6 wide:grid-cols-2">
          {LEARN.map(l => (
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

      <NextProject p={p} />
    </article>
  );
}
