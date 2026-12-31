import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { RotateCcw } from 'lucide-react';
import { useReducedMotion } from '@/lib/motion';
import { CHAPTERS, EMPTY, LAST, fileName, ranges, save } from './save';
import { FLIGHT, STEP, state, times, type Play, type State } from './row';
import { Scene } from './scene';
import '@/styles/toc.css';

/** The chapter that failed in the recorded save, and does here until another is chosen. */
const FIRST = [17];
const start = (failing: number[]): Play => ({ before: EMPTY, book: null, after: save(EMPTY, 1, LAST, failing) });
const again = ({ after }: Play): Play => ({ before: after, book: after.book, after: save(after, 1, LAST, []) });
const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
const chapters = (n: number[]) => `${n.length === 1 ? 'Chapter' : 'Chapters'} ${ranges(n).replace(/, ([^,]*)$/, ' and $1')}`;

/** What happened, once it has. */
function said({ before, after }: Play): [string, string] {
  const { missing, book, asked, saved } = after;
  if (!book) return ['No chapter came, so there is no book', 'The app does not write an empty file. Save again, and it asks for all 24.'];
  const [a, b] = book, run = a === b ? `only chapter ${a}` : `chapters ${a} ${b === a + 1 ? 'and' : 'to'} ${b}`, behind = saved.length - (b - a + 1);
  if (missing.length) return [a > 1 ? `The book starts at ${a}` : 'The book stops at the gap', `${chapters(missing)} did not come. The book holds ${run}, and its name says so.${behind ? ` The ${many(behind, 'chapter')} after the gap ${behind === 1 ? 'is' : 'are'} saved too, and ${behind === 1 ? 'waits' : 'wait'} for it.` : ''}`];
  if (before.saved.length) return ['The gap is filled', `Only ${chapters(asked).toLowerCase()} ${asked.length === 1 ? 'was' : 'were'} fetched. The ${before.saved.length} saved before were not asked for again, and the shorter book is gone.`];
  return ['All 24 came', 'Nothing is missing, so the book is the whole range. Hold a chapter back to see what happens to it.'];
}

/** The same row without WebGL: a page for every chapter, and a line round the ones the book holds. */
function Flat({ play, t }: { play: Play; t: number }) {
  const { book } = play.after, done = t >= times(play).close;
  return (
    <svg className="toc-flat" viewBox="0 0 1000 190" role="img" aria-label="The 24 chapters in a row">
      {CHAPTERS.map(({ n }) => {
        const x = 24 + (n - 1) * 40, is = state(play, n, t), kept = done && !!book && n >= book[0] && n <= book[1];
        return is !== 'none' && <path key={n} data-is={is} data-kept={kept || undefined} d={is === 'missing' ? `M${x} 160v-26l30-10v26z` : `M${x} 160v-120l30-10v120z`} />;
      })}
      <path className="toc-rail" d="M10 162h976v12h-976z" />
    </svg>
  );
}

/*
  One book, saved with a chapter missing and then saved again. The visitor says which chapters
  the site does not give; what the app makes of that is its own rule, in `save.ts`.
*/
export function Shelf({ onRead }: { onRead: (n: number) => void }) {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<Scene | null>(null), tip = useRef<HTMLParagraphElement>(null);
  const [failing, setFailing] = useState(FIRST), [play, setPlay] = useState(() => start(FIRST)), end = times(play).end;
  const t = useRef(reduce ? end : 0), latest = useRef(play), by = useRef([0, 0]);
  const [now, setNow] = useState(t.current), [ready, setReady] = useState(false), [flat, setFlat] = useState(false), [seen, setSeen] = useState(false);
  const [found, setFound] = useState<number | null>(null);
  const over = now >= end, whole = over && !play.after.missing.length;

  /** The page's words follow the picture, a chapter at a time. */
  const tell = useCallback(() => {
    const p = latest.current, { close, end } = times(p), marks = p.after.asked.map((_, i) => i * STEP + FLIGHT * 0.7);
    const last = [...marks, close, end].filter(m => m <= t.current + 1e-6).at(-1) ?? 0;
    setNow(old => (old === last ? old : last));
  }, []);
  const run = (next: Play) => {
    latest.current = next; t.current = reduce ? times(next).end : 0;
    setPlay(next); setNow(t.current); setFound(null);
  };

  useEffect(() => {
    let made: Scene | null = null, fit: ResizeObserver | null = null;
    const wait = setTimeout(() => {
      const size = () => { const { clientWidth, clientHeight } = stage.current!; return [clientWidth, clientHeight, Math.min(window.devicePixelRatio, 2)] as const; };
      try { made = new Scene(canvas.current!, latest.current); } catch { setFlat(true); return; }
      const it = made;
      scene.current = it;
      // The test asks the picture what is in it.
      Object.assign(canvas.current!, { scene: it });
      it.onLost = () => { scene.current = null; setFlat(true); };
      it.resize(...size()); it.show(latest.current); it.moment = t.current;
      fit = new ResizeObserver(() => { it.resize(...size()); it.paint(); });
      fit.observe(stage.current!);
      it.paint();
      setReady(true);
    }, 60);
    return () => { clearTimeout(wait); fit?.disconnect(); made?.destroy(); scene.current = null; };
  }, []);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.2 });
    look.observe(stage.current!);
    return () => look.disconnect();
  }, []);
  useEffect(() => { if (reduce) { t.current = times(latest.current).end; tell(); const it = scene.current; if (it) { it.moment = t.current; it.paint(); } } }, [reduce, tell]);
  useLayoutEffect(() => { const it = scene.current; if (!it) return; it.show(play); it.moment = t.current; it.paint(); }, [play]);
  useLayoutEffect(() => { const it = scene.current; it?.point(found, null); if (reduce) { it?.settle(); it?.paint(); } }, [found, reduce]);

  // Drawn while something moves, and only then.
  const playing = seen && !over && (ready || flat);
  useEffect(() => {
    if (!seen) return;
    let frame = 0, last = performance.now(), slow = 0, count = 0;
    const show = (time: number) => {
      const it = scene.current, ms = Math.min(time - last, 100);
      last = time;
      if (playing) { t.current = Math.min(times(latest.current).end, t.current + ms / 1000); if (it) it.moment = t.current; tell(); slow += ms; count++; }
      const busy = it?.step(ms) ?? false;
      if (it && (busy || it.changed)) it.paint();
      // Thirty a second is a phone saving its battery. Less than that is too much to draw.
      if (count === 45) { if (slow / count > 42) it?.coarser(); slow = count = 0; }
      if (busy || playing) frame = requestAnimationFrame(show);
    };
    frame = requestAnimationFrame(show);
    return () => cancelAnimationFrame(frame);
  }, [playing, seen, ready, found, play, tell]);

  const hold = (n: number) => { const next = failing.includes(n) ? failing.filter(k => k !== n) : [...failing, n].sort((a, b) => a - b); setFailing(next); run(start(next)); };
  const press = () => {
    if (play.after.missing.length) run(again(play)); else run(start(failing.length ? failing : FIRST));
    if (!failing.length) setFailing(FIRST);
  };

  const inside = (e: MouseEvent) => { const { left, top } = stage.current!.getBoundingClientRect(); return [e.clientX - left, e.clientY - top] as const; };
  const beside = () => {
    const p = tip.current, [x, y] = by.current, { clientWidth: w, clientHeight: h } = stage.current!;
    if (p) p.style.transform = `translate(${Math.round(x + 18 + p.offsetWidth > w - 8 ? Math.max(8, x - 14 - p.offsetWidth) : x + 18)}px, ${Math.round(Math.max(8, Math.min(h - p.offsetHeight - 8, y + 18)))}px)`;
  };
  useLayoutEffect(beside, [found]);
  const point = {
    onPointerMove: (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; by.current = [...inside(e)]; setFound(scene.current?.pick(...inside(e)) ?? null); beside(); },
    onPointerLeave: () => setFound(null),
    onClick: (e: MouseEvent) => { const n = scene.current?.pick(...inside(e)); if (n) onRead(n); },
  };

  const [title, text] = said(play), { asked, files, saved, log, book } = play.after, came = asked.filter(n => state(play, n, now) === 'saved').length;
  const known = useMemo(() => new Map<number, State>(CHAPTERS.map(({ n }) => [n, state(play, n, now)])), [play, now]);
  const shown = over ? files : play.before.files, inBook = over && !!book && found !== null && found >= book[0] && found <= book[1];
  const kept = play.before.saved.length + came;

  return (
    <section className="toc" aria-label="A book saved with a chapter missing" data-over={over || undefined}>
      <div ref={stage} className="toc-stage" data-over={found !== null || undefined} {...(ready ? point : {})}>
        {flat ? <Flat play={play} t={now} /> : <canvas ref={canvas} aria-hidden="true" data-ready={ready || undefined} />}
        {!flat && <p ref={tip} className="toc-tip" aria-hidden="true" data-on={found !== null || undefined}>{found === null ? null : inBook ? <><b>{fileName(book!).slice(0, -4)}</b> {many(book![1] - book![0] + 1, 'chapter')} in one file</> : <><b>{found}. {CHAPTERS[found - 1].title}</b> Press to read it</>}</p>}
      </div>

      <div className="toc-under page-gutter">
        <div className="toc-said">
          <div role="status">
            <h2>{over ? title : play.before.saved.length ? 'Saving again' : 'Saving chapters 1 to 24'}</h2>
            <p>{over ? text : `${kept} of ${LAST} saved.`}</p>
          </div>
          <button type="button" className="btn-solid" disabled={!over} onClick={press}>{whole ? <><RotateCcw className="h-4 w-4" aria-hidden="true" /> Start again</> : 'Save again'}</button>
        </div>

        <div className="toc-pick" role="group" aria-label="Chapters that fail">
          <h3>Choose the chapters that fail</h3>
          <div>
            {CHAPTERS.map(({ n, title }) => <button key={n} type="button" aria-pressed={failing.includes(n)} aria-label={`Chapter ${n}, ${title}`} data-is={known.get(n)} onClick={() => hold(n)}>{n}</button>)}
          </div>
        </div>

        <div className="toc-folder">
          <h3>In the folder</h3>
          <ul>
            {shown.map(f => <li key={fileName(f)}><b>{fileName(f)}</b> <span>{many(f[1] - f[0] + 1, 'chapter')}</span></li>)}
            {!shown.length && <li><b>No book yet</b></li>}
            <li>Chapters <span>{many(over ? saved.length : kept, 'file')}</span></li>
          </ul>
          <div className="toc-log">{over && log.map(l => <p key={l}>{l}</p>)}</div>
        </div>
      </div>
    </section>
  );
}
