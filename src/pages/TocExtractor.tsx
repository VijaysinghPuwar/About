import { useCallback, useState } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { PageHead } from '@/components/PageHead';
import { Download, type System } from '@/components/project/Download';
import { AllWork, HowItIsBuilt, NextProject, Out, Results } from '@/components/project/parts';
import { AtWork, type Part } from '@/components/toc/AtWork';
import { Busy } from '@/components/toc/Busy';
import { Read } from '@/components/toc/Read';
import { Shelf } from '@/components/toc/Shelf';
import { VERSION } from '@/components/toc/save';
import { useReducedMotion } from '@/lib/motion';
import { VISUALS, getProject, splitTitle } from '@/lib/projects';

/*
  TOC Extractor by what it does when something goes wrong: a chapter that does not come, a
  paragraph that looks like an advert, a site that is busy, and a check for people. The book,
  the text and the times were recorded from the app itself.
*/

const p = getProject('toc-extractor')!;

/** What is done in the films, and for how many seconds. `film/cut.mjs` and `film/chrome-cut.py` say them. */
const WORK: Part[] = [
  { name: 'Paste its page', says: 'It finds the chapter list and the story by itself.', seconds: 6.64 },
  { name: 'Choose and save', says: 'As one TXT, one PDF, or both.', seconds: 4.77 },
  { name: 'Start another', says: 'The first keeps going. Books from one site share its pace, so ten ask no more of it than one.', seconds: 11.1 },
  { name: 'Do the check', says: 'The app never solves one. Once you have, it reads that site at a page every 12 seconds.', seconds: 12.62 },
  { name: 'Read what it flagged', says: 'All 24 are saved. Chapter 9 is marked, because words on its page were left out.', seconds: 10.31 },
];
const RANGE: Part[] = [{ name: 'Type the chapters', seconds: 6.97 }, { name: 'It turns the pages', seconds: 6 }, { name: 'Save one TXT', seconds: 3.73 }];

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
        <section className={section}>
          <h2 className="section-title">From a page to a book</h2>
          <p className="mb-7 mt-3 max-w-[62ch] text-[17px] leading-[1.5]">The app itself, version {VERSION}, saving from two small sites I made for this page. The waiting is cut short.</p>
          <AtWork className="toc-app" parts={WORK} posterAt={0} film={{ src: '/projects/toc/app.mp4', poster: '/projects/toc/app.webp', width: 1920, height: 1230 }} small={{ src: '/projects/toc/app-small.mp4', poster: '/projects/toc/app-small.webp', width: 780, height: 1020 }}
            label="TOC Extractor at work: a book is scanned and saved, a second is started beside it, its site asks for a check, and the first book is read" />
        </section>
        <Read n={n} set={setN} all={all} show={setAll} />

        <section className={section}>
          <div className={heading}>
            <h2 className="section-title">A busy site gets time</h2>
            <p className={lede}>In the save above, the site said it was busy when chapter 17 was asked for. The app waited longer after each try. Then it left that chapter and read the rest at one page every 15 seconds.</p>
          </div>
          <Busy />
          <p className="mt-7 max-w-[72ch] text-[17px] leading-[1.5]">It reads robots.txt first and keeps to it, unless you have signed in to the site yourself. You do that on the site’s own page, and the app never sees your password. Press Stop at any time, and what is saved so far becomes a book.</p>
        </section>

        <section className={`${section} toc-chrome`}>
          <div>
            <h2 className="section-title">Or stay in Chrome</h2>
            <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.5]">The extension starts from the page you are reading. On chapter 3, ask for 10 to 20. It turns the pages in that tab, one about every seven seconds, and you can close its window while it works. Then one TXT has those chapters, in order.</p>
            <p className="mt-3 max-w-[52ch] text-[17px] leading-[1.5]">It knows six sites. One of them does not allow this, so there you turn the pages and it keeps them. The desktop app is not tied to a list.</p>
            <div className="mt-5"><Out href={`${p.links.github}#which-sites-work-in-chrome`}>Sites and what was tested</Out></div>
          </div>
          <div>
            <AtWork parts={RANGE} posterAt={0} film={{ src: '/projects/toc/chrome.mp4', poster: '/projects/toc/chrome.webp', width: 1600, height: 1000 }} small={{ src: '/projects/toc/chrome-small.mp4', poster: '/projects/toc/chrome-small.webp', width: 780, height: 1208 }}
              label="The extension over a page in Chrome: 10 and 20 are typed in, the page goes from chapter 10 to chapter 20 by itself, and one TXT is saved" />
            <p className="toc-small">Filmed on sample pages with version {VERSION}. The pages turn 12 times faster here.</p>
          </div>
        </section>

        <section id="download" className={`${section} scroll-mt-20`}>
          <h2 className="section-title">Download</h2>
          <p className="mt-3 max-w-[62ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">Always the newest version, from GitHub. Only save what you have permission to keep.</p>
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
