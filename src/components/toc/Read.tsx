import { useId } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CHAPTERS, LAST, VERSION, type Chapter } from './save';

/** What a line was, when it was not the story. */
const WAS: Record<string, string> = { tips: 'Tip box', ad: 'Advert', share: 'Share buttons', button: 'Button', theft: 'Theft notice', notice: 'In a box called “notice”' };

const Page = ({ c, all }: { c: Chapter; all: boolean }) => (
  <>
    <h3>{c.title}</h3>
    {c.lines.map((l, i) => {
      if (!l.by) return <p key={i}>{l.text}{all && l.tail && <> <del>{l.tail}</del><small>Look-alike letters</small></>}</p>;
      return all && <p key={i} data-story={l.text === c.missed || undefined}><del>{l.text}</del><small>{WAS[l.by]}</small></p>;
    })}
  </>
);

/*
  One chapter: everything the site had in its story box, and what the app kept of it. Both
  come from the recorded save. The two lie on each other, so the page keeps its height.
*/
export function Read({ n, set, all, show }: { n: number; set: (n: number) => void; all: boolean; show: (all: boolean) => void }) {
  const c = CHAPTERS[n - 1], id = useId();
  return (
    <section id="chapter" className="toc-read">
      <div className="toc-why">
        <h2 className="section-title">The story stays, the rest goes</h2>
        <p>Sites put adverts, buttons, tips and theft notices between the paragraphs. Some add symbols that look like letters.</p>
        <p>Taking those out is the one step that could lose a paragraph. So every chapter is compared with the whole page, and any line long enough to be story is flagged when it is left out.</p>
        <p>Chapter 9 shows why. A paragraph of it sat in a box called “notice”, so it was not saved, and the app says so.</p>
        <div className="toc-turn">
          <button type="button" className="btn-outline" aria-label="Previous chapter" onClick={() => set(n === 1 ? LAST : n - 1)}><ChevronLeft className="h-5 w-5" aria-hidden="true" /></button>
          <span aria-live="polite">Chapter {n} of {LAST}</span>
          <button type="button" className="btn-outline" aria-label="Next chapter" onClick={() => set(n === LAST ? 1 : n + 1)}><ChevronRight className="h-5 w-5" aria-hidden="true" /></button>
          {n !== 9 && <button type="button" className="link" onClick={() => set(9)}>Go to chapter 9</button>}
        </div>
      </div>
      <div>
        <div className="toc-switch" role="group" aria-label="What to show">
          <button type="button" aria-pressed={all} aria-controls={id} onClick={() => show(true)}>On the site</button>
          <button type="button" aria-pressed={!all} aria-controls={id} onClick={() => show(false)}>In the file</button>
        </div>
        <div id={id} className="toc-sheet">
          <div data-on={all || undefined} aria-hidden={!all}><Page c={c} all /></div>
          <div data-on={!all || undefined} aria-hidden={all}><Page c={c} all={false} /></div>
        </div>
        <p className="toc-status" data-flag={!!c.missed || undefined}>{c.missed ? `Saved, but ${c.left} words on the page were left out: check it` : `Saved, ${c.saved} words`}</p>
        <p className="toc-small">The line above is what the app writes beside the chapter. I wrote the story and made the messy site for this page. TOC Extractor {VERSION} did the saving.</p>
      </div>
    </section>
  );
}
