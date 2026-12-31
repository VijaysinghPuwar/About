import { useCallback, useState } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { PageHead } from '@/components/PageHead';
import { Download, type System } from '@/components/project/Download';
import { AllWork, HowItIsBuilt, NextProject, Out, Results } from '@/components/project/parts';
import { Busy } from '@/components/toc/Busy';
import { Read } from '@/components/toc/Read';
import { Shelf } from '@/components/toc/Shelf';
import { useReducedMotion } from '@/lib/motion';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  TOC Extractor by what it does when something goes wrong: a chapter that does not come, a
  paragraph that looks like an advert, a site that is busy, and a check for people. The book,
  the text and the times were recorded from the app itself.
*/

const p = getProject('toc-extractor')!;

const FACTS = [
  ['Sign in yourself', 'If a site needs an account, you sign in on its own page. The app never sees your password.'],
  ['The site’s own rules', 'It reads robots.txt first and keeps to it, including the delay a site asks for.'],
  ['Ten books, one pace', 'Books from the same site take turns, so ten of them ask no more of it than one.'],
  ['Stop at any time', 'What is saved so far is written as a book straight away. The next save carries on from there.'],
];

const SYSTEMS: System[] = [
  { name: 'Google Chrome', files: [['Chrome', 'chrome-companion.zip']], needs: 'Google Chrome on a computer.', first: 'Unzip it into a folder you will keep. Open chrome://extensions, turn on Developer mode, choose Load unpacked and pick that folder.' },
  { name: 'macOS', files: [['Apple silicon', 'macos-arm64.dmg'], ['Intel', 'macos-x64.dmg']], needs: 'Mac with Apple silicon or Intel.', first: 'The first time, macOS may say it cannot check the app. Open System Settings, Privacy & Security, and choose Open Anyway.' },
  { name: 'Windows', files: [['Windows', 'windows-x64-setup.exe']], needs: 'Windows 10 or 11.', first: 'If a blue box appears, choose More info, then Run anyway. It installs without an administrator.' },
];

export default function TocExtractor() {
  const { name, about } = splitTitle(p.title), reduce = useReducedMotion();
  const [n, setN] = useState(9), [all, setAll] = useState(true);
  const read = useCallback((to: number) => { setN(to); setAll(false); document.getElementById('chapter')?.scrollIntoView({ behavior: reduce ? 'instant' : 'smooth' }); }, [reduce]);
  const section = 'mt-20 sm:mt-28', lede = 'max-w-[56ch] text-[17px] leading-[1.5] text-muted-foreground', heading = 'grid gap-x-[4vw] gap-y-3 wide:grid-cols-2 wide:items-end';

  return (
    <article className="min-h-[100dvh] pb-24 pt-20 wide:pt-[72px] short:pt-[60px]">
      <PageHead title={`${name} | Work`} path={`/work/${p.id}`} description={p.description} image={VISUALS[p.id].src} />
      <header className="page-gutter mx-auto grid max-w-[1600px] gap-x-[4vw] wide:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] wide:items-end">
        <div>
          <AllWork />
          <h1 className="display mt-2 !text-[2.75rem] wide:!text-[clamp(2.5rem,4.4vw,4.5rem)]">{name}</h1>
          <p className="mt-2 text-[19px] font-semibold leading-snug">{about}</p>
        </div>
        <div className="mt-4 wide:mt-0">
          <p className="max-w-[66ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">{p.description}</p>
          <div className="mt-4 flex flex-wrap gap-2.5">
            <a href="#download" className="btn-solid inline-flex h-11 items-center gap-1.5 rounded-md px-4 text-[15px]">Download <ArrowDownToLine className="h-4 w-4" aria-hidden="true" /></a>
            <Out href={p.links.github!}>Source code</Out>
          </div>
        </div>
      </header>

      <div className="mt-4"><Shelf onRead={read} /></div>

      <div className="page-gutter mx-auto max-w-[1600px]">
        <Read n={n} set={setN} all={all} show={setAll} />

        <section className={section}>
          <div className={heading}>
            <h2 className="section-title">A busy site gets time</h2>
            <p className={lede}>In the save above, the site said it was busy when chapter 17 was asked for. The app waited longer after each try. Then it left that chapter and read the rest at one page every 15 seconds.</p>
          </div>
          <Busy />
        </section>

        <section className={`${section} grid gap-x-[5vw] gap-y-8 wide:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] wide:items-center`}>
          <div>
            <h2 className="section-title">You click the check, not the app</h2>
            <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.5]">When a site asks if you are a person, that book waits and the others keep going. The app never tries to solve the check or get around it.</p>
            <p className="mt-3 max-w-[52ch] text-[17px] leading-[1.5]">It also takes it as a sign that it went too fast. From then on it reads that site at one page every 12 seconds, unless you change that in its settings.</p>
          </div>
          <img src="/projects/toc/person.webp" alt="TOC Extractor with three of nine chapters saved, and a bar across the top that says the site is asking to check you are a person, with a Show me button." width={1280} height={820} loading="lazy" className="w-full rounded-[4px]" />
        </section>
        <dl className="mt-12 grid gap-x-[3vw] gap-y-6 sm:grid-cols-2 wide:grid-cols-4">
          {FACTS.map(([what, text]) => (
            <div key={what} className="border-t border-border-strong pt-3">
              <dt className="text-[18px] font-semibold">{what}</dt>
              <dd className="mt-1 text-[16px] leading-[1.5] text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>

        <section className={`${section} grid gap-x-[5vw] gap-y-8 wide:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)] wide:items-center`}>
          <div className="wide:order-2 wide:max-w-[640px]">
            <h2 className="section-title">Or stay in Chrome</h2>
            <p className="mt-4 text-[17px] leading-[1.5]">The extension works from the page you are reading. On chapter 21, ask for 51 to 100, and it collects those fifty while you read on. Then Save TXT gives you one file with them in order.</p>
            <p className="mt-3 text-[17px] leading-[1.5]">It knows six sites. The desktop app finds the chapter list and the story on a site by itself, so it is not tied to a list.</p>
            <div className="mt-5"><Out href={`${p.links.github}#which-sites-work-in-chrome`}>Sites and what was tested</Out></div>
          </div>
          <img src="/projects/toc/chrome.webp" alt="The extension in Chrome on chapter 21 of a book, with 51 and 100 typed in as the first and last chapter." width={788} height={886} loading="lazy" className="w-full max-w-[420px] rounded-[4px]" />
        </section>

        <section id="download" className={`${section} scroll-mt-20`}>
          <h2 className="section-title">Download</h2>
          <p className="mt-3 max-w-[62ch] text-[17px] leading-[1.5] text-muted-foreground">Always the newest version, from GitHub. Only save what you have permission to keep.</p>
          <Download name="TOC Extractor" repo="TOC_Extractor" systems={SYSTEMS} />
          <div className="mt-4"><Out href={p.links.demo!}>All versions</Out></div>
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
