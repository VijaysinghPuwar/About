import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import { PageHead } from '@/components/PageHead';
import { Experience } from '@/components/Experience';
import { cn } from '@/lib/utils';
import { CITY, GITHUB_URL, LINKEDIN_URL, META_DESCRIPTION, NAME, ROLE } from '@/lib/profile';
import { FEATURED, PROJECTS, VISUALS, getProject, splitTitle } from '@/lib/projects';
import { DRILLS, RECORDED, ROLE as PART_ROLE, partName, status, type PartId } from '@/lab/network';
import { useLab } from '@/lab/useLab';
import { BOXES, POSTER_BLEED } from '@/lab/views';

/*
  The home page is a room: the DC1 lab, drawn from its own cabling record. It
  opens on the racks, moves to the rack that holds the work, and ends at the
  desk. The drawing is one fixed canvas behind the page (src/lab); everything a
  visitor needs to read or press is ordinary HTML over it, so the page is whole
  with the drawing missing.
*/

const SCREENS = FEATURED.map(f => VISUALS[f.id].src);

/** The still picture, exactly where the drawing will be: see `poseFor` in scene.ts. */
function Still({ view, ready }: { view: 'hero' | 'contact'; ready: boolean }) {
  const { w, h } = BOXES[view], { x, y } = POSTER_BLEED;
  return (
    <div className="absolute inset-0 [container-type:size]">
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2" style={{ width: `min(100cqw, ${(100 * w) / h}cqh)`, aspectRatio: `${w} / ${h}` }}>
        <img
          src={`/lab/${view}.webp`}
          alt=""
          data-audit-skip /* wider than the screen on purpose; the page is not */
          {...(view === 'hero' ? { fetchPriority: 'high' as const } : { loading: 'lazy' as const })}
          className={cn('pointer-events-none absolute max-w-none transition-opacity duration-500', ready && 'opacity-0')}
          style={{ left: `${-x * 100}%`, top: `${-y * 100}%`, width: `${100 + x * 200}%`, height: `${100 + y * 200}%` }}
        />
      </div>
    </div>
  );
}

export default function Index() {
  useScrollToHashOnArrival();
  const canvas = useRef<HTMLCanvasElement>(null), tags = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null), work = useRef<HTMLDivElement>(null), contact = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLElement>(null), contactSection = useRef<HTMLElement>(null);
  const [broken, setBroken] = useState<ReadonlySet<PartId>>(() => new Set());
  const { get, ready, step } = useLab({ canvas, tags, hero, work, contact, track, contactSection }, SCREENS, broken);
  const next = useRef(0);
  const now = status(broken);

  const toggle = useCallback((id: PartId) => setBroken(b => {
    const n = new Set(b);
    if (!n.delete(id)) n.add(id);
    return n;
  }), []);
  /** One of the recorded drills on its own: the state its result belongs to. */
  const drill = useCallback((id: PartId) => setBroken(b => (b.size === 1 && b.has(id) ? new Set() : new Set([id]))), []);
  const main = () => {
    if (broken.size) { setBroken(new Set()); return; }
    setBroken(new Set([DRILLS[next.current++ % DRILLS.length]]));
  };

  return (
    <div>
      <PageHead title={`${NAME} | ${ROLE}`} bare path="/" description={META_DESCRIPTION} type="profile" />
      <canvas ref={canvas} className="lab-canvas" data-ready={ready || undefined} aria-hidden="true" />
      <div ref={tags} className="lab-tags z-[1]" aria-hidden="true" />

      {/* ── Opening ── */}
      <section id="home" aria-labelledby="name" className="relative z-[2] mx-auto flex min-h-[100svh] max-w-[1600px] flex-col pt-[68px] wide:h-[100svh] wide:min-h-[640px] wide:pt-0 low:min-h-[580px] short:min-h-[316px]">
        <div className="page-gutter pointer-events-none relative z-[2] pt-3 wide:absolute wide:left-0 wide:top-0 wide:w-[46%] wide:pt-[clamp(76px,13vh,136px)] short:pt-[54px]">
          <h1 id="name" className="display short:!text-[3.7vw]">Vijaysingh <br className="short:hidden" />Puwar</h1>
          <p className="mt-3 text-[19px] font-semibold leading-tight wide:mt-5 wide:text-[22px] low:mt-3 short:mt-2 short:text-[17px]">{ROLE}</p>
          <p className="mt-2.5 max-w-[39ch] text-[15.5px] leading-[1.45] text-muted-foreground wide:mt-3 wide:text-[17px] low:max-w-[36ch] low:text-[16px] short:mt-1.5 short:text-[14.5px]">
            This is a data center network I built in a lab. Break something and watch the traffic find another way.
          </p>
          <div className="pointer-events-auto mt-5 flex flex-wrap gap-2 wide:mt-7 low:mt-5 short:mt-3 sm:gap-2.5 short:gap-1.5">
            <button type="button" onClick={main} className="btn-signal h-12 rounded-md px-4 text-[15px] xs:px-5 xs:text-[16px] tiny:px-3.5 short:h-11 short:px-2.5 short:text-[14px]">
              {broken.size ? 'Fix it' : 'Break something'}
            </button>
            <Link to="/#projects" onClick={e => { e.preventDefault(); document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' }); }} className="btn-outline inline-flex h-12 items-center rounded-md bg-background px-4 text-[15px] font-semibold xs:px-5 xs:text-[16px] tiny:px-3.5 short:h-11 short:px-2.5 short:text-[14px]">
              See my work
            </Link>
          </div>
        </div>

        <Stage innerRef={hero} get={get} ready={ready} broken={broken} onPick={toggle} />

        <div className="page-gutter pointer-events-none relative z-[2] pb-5 opacity-[var(--out,1)] has-[:focus-visible]:opacity-100 wide:mt-auto wide:pb-7 low:pb-5 short:pb-2 [&_a]:pointer-events-auto [&_button]:pointer-events-auto">
          <div className="flex flex-col gap-3 wide:flex-row wide:items-end wide:justify-between wide:gap-10">
            <p role="status" className="min-h-[4.2em] tiny:min-h-[5.6em] max-w-[62ch] text-[15px] leading-[1.4] wide:min-h-[2.8em] wide:text-[16px] text-pretty low:text-[15px] short:text-[13.5px]">
              <strong className="font-bold">{now.title}</strong>{' '}
              <span className="text-muted-foreground">{now.detail}</span>
              {now.recorded && <> <Link to="/work/enterprise-datacenter-network-lab" className="link whitespace-nowrap font-medium">See the lab</Link></>}
            </p>
            <div role="group" aria-label="Failures I tested in the lab" className="flex flex-wrap gap-2 wide:shrink-0 wide:justify-end short:gap-1.5">
              {DRILLS.map(id => {
                const on = broken.has(id);
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => drill(id)}
                    className={cn('h-10 rounded-md border px-3 text-[14px] font-medium short:h-[39px] short:px-2 short:text-[13px]', on ? 'border-signal bg-signal text-signal-ink' : 'border-border-strong bg-background text-foreground hover:border-foreground')}
                  >
                    {RECORDED[id].button}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* ── Work: the page pins, and the camera goes down the rack ── */}
      <section ref={track} id="projects" aria-labelledby="work" className="relative z-[2] h-[calc(100svh+255vh)] scroll-mt-[-4.5rem]">
        <div data-pin className="sticky top-0 h-[100svh] min-h-[440px] overflow-hidden short:min-h-[280px]">
          <div className="page-gutter mx-auto flex h-full max-w-[1600px] flex-col pb-6 pt-[72px] wide:grid wide:grid-cols-[minmax(0,34%)_minmax(0,1fr)] wide:items-center wide:gap-[4vw] wide:pb-8 short:grid-cols-[minmax(0,44%)_minmax(0,1fr)] tiny:pb-2 short:pb-1 short:pt-[66px]">
            {/* Stacked, the words take the height they need and the rack the rest, so no
                screen is too short for both. The rack goes on down behind the words, so
                they bring their own floor. */}
            <div className="relative isolate order-2 flex shrink-0 flex-col has-[:focus-visible]:opacity-100 wide:opacity-[var(--in,1)] before:absolute before:inset-x-[calc(-1*var(--gutter))] before:-bottom-24 before:top-0 before:-z-10 before:bg-background wide:order-none wide:h-[min(560px,76svh)] wide:before:hidden low:h-[min(520px,82svh)] short:h-full">
              <h2 id="work" className="sr-only wide:not-sr-only wide:text-[17px] wide:font-semibold low:hidden">Work</h2>
              <div className="mt-4 grid flex-1 content-start pb-4 wide:mt-8 low:mt-0 tiny:mt-2 tiny:pb-2.5 short:pb-2">
                {FEATURED.map((f, i) => <Panel key={f.id} {...f} active={i === step} />)}
              </div>
              <div className="flex flex-col items-start gap-1 border-t border-border-strong pt-3 tiny:gap-0 tiny:pt-1 short:gap-0 short:pt-1">
                <div className="-ml-1.5 flex flex-wrap sm:-ml-2 short:-ml-1">
                  {FEATURED.map((f, i) => (
                    <button
                      key={f.id}
                      type="button"
                      aria-current={i === step ? 'step' : undefined}
                      onClick={() => goToStep(track.current, i)}
                      className={cn('h-10 px-1.5 text-[13px] font-medium xs:text-[13.5px] min-w-0 sm:px-2 sm:text-[14px] short:h-9 short:px-1 short:text-[12.5px]', i === step ? 'text-foreground' : 'text-muted-dim hover:text-foreground')}
                    >
                      <span className={cn('border-b-2 pb-0.5', i === step ? 'border-signal' : 'border-transparent')}>{splitTitle(getProject(f.id)!.title).name}</span>
                    </button>
                  ))}
                </div>
                <Link to="/work" className="link inline-flex h-10 items-center text-[15px] font-semibold short:h-9 short:text-[14px]">See all {PROJECTS.length} projects</Link>
              </div>
            </div>

            <div ref={work} className="relative order-1 min-h-0 flex-1 wide:order-none wide:flex-none wide:h-[min(640px,76svh)] short:h-[74svh]">
              {!ready && FEATURED.map((f, i) => (
                <img key={f.id} src={VISUALS[f.id].src} alt="" width={1440} height={854} loading="lazy" className={cn('absolute inset-0 m-auto max-h-full w-auto max-w-full rounded-md', i !== step && 'invisible')} />
              ))}
            </div>
          </div>
        </div>
      </section>

      <Experience />

      {/* ── Contact ── */}
      <section ref={contactSection} id="contact" aria-labelledby="contact-title" className="relative scroll-mt-[-4.5rem] z-[2] mx-auto flex min-h-[100svh] max-w-[1600px] flex-col pb-8 pt-[76px] wide:grid wide:grid-cols-2 wide:items-center wide:pt-16 short:pb-0 short:pt-[68px]">
        <div className="page-gutter">
          <h2 id="contact-title" className="section-title short:!text-[27px]">Open to systems and security engineering roles</h2>
          <p className="mt-4 max-w-[40ch] text-[17px] text-muted-foreground short:mt-2 short:text-[15px]">
            {CITY} or remote, from January 2027. LinkedIn is the quickest way to reach me.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5 low:gap-2 short:mt-4">
            <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" className="btn-solid inline-flex h-12 items-center gap-1.5 rounded-md px-5 text-[16px] low:px-3.5 low:text-[15px]">
              Message me on LinkedIn <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </a>
            <Link to="/resume" className="btn-outline inline-flex h-12 items-center rounded-md px-5 text-[16px] font-semibold low:px-3.5 low:text-[15px]">Résumé</Link>
            <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="btn-outline inline-flex h-12 items-center rounded-md px-5 text-[16px] font-semibold low:px-3.5 low:text-[15px]">GitHub</a>
          </div>
        </div>
        <div ref={contact} className="relative min-h-[300px] flex-1 wide:mr-[6%] wide:h-[74svh] wide:flex-none">
          <Still view="contact" ready={ready} />
        </div>
      </section>
    </div>
  );
}

/** One project's words, in the same place as the others'. Only one shows. */
function Panel({ id, line, fact, active }: { id: string; line: string; fact: string; active: boolean }) {
  const p = getProject(id)!;
  const { name } = splitTitle(p.title);
  return (
    <article
      aria-hidden={!active}
      className={cn('col-start-1 row-start-1 transition-[opacity,transform,visibility] duration-300', active ? 'visible opacity-100' : 'invisible translate-y-2 opacity-0')}
    >
      <h3 className="section-title tiny:!text-[27px] short:!text-[26px]">{name}</h3>
      <p className="mt-3 max-w-[34ch] text-[17px] leading-[1.4] tiny:mt-2 tiny:text-[16px] wide:mt-5 wide:text-[20px] low:mt-3 low:text-[18px] short:mt-1.5 short:text-[15px]">{line}</p>
      <p className="mt-2.5 max-w-[40ch] text-[15px] leading-[1.45] text-muted-foreground wide:mt-4 wide:text-[16.5px] low:mt-2.5 low:text-[15px] tiny:hidden short:hidden">{fact}</p>
      <div className="mt-4 flex flex-wrap gap-2.5 wide:mt-7 low:mt-4 tiny:mt-3 short:mt-3 short:gap-2">
        <Link to={`/work/${id}`} className="btn-solid inline-flex h-11 items-center rounded-md px-4 text-[15px] short:px-3 short:text-[14px]">How it works<span className="sr-only">: {name}</span></Link>
        {p.links.demo && (
          <a href={p.links.demo} target="_blank" rel="noopener noreferrer" className="btn-outline inline-flex h-11 items-center gap-1.5 rounded-md px-4 text-[15px] font-semibold short:px-3 short:text-[14px]">
            {p.links.demo.includes('/releases') ? 'Download' : 'Open it'}<span className="sr-only">: {name}</span> <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}

function goToStep(track: HTMLElement | null, i: number) {
  if (!track) return;
  const pin = track.querySelector('[data-pin]')!.getBoundingClientRect().height;
  const top = track.getBoundingClientRect().top + window.scrollY;
  window.scrollTo({ top: top + ((track.offsetHeight - pin) * i) / (FEATURED.length - 1), behavior: 'smooth' });
}

/* ── The racks, under the pointer ── */

function Stage({ innerRef, get, ready, broken, onPick }: {
  innerRef: React.RefObject<HTMLDivElement>;
  get: () => import('@/lab/scene').Lab | null;
  ready: boolean;
  broken: ReadonlySet<PartId>;
  onPick: (id: PartId) => void;
}) {
  const [tip, setTip] = useState<{ id: PartId; x: number; y: number } | null>(null);
  const press = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  // The figure looks at the pointer wherever it is on the page.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') get()?.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, [get]);

  const move = (e: ReactPointerEvent) => {
    const lab = get();
    if (!lab) return;
    const p = press.current;
    if (p) {
      const dx = e.clientX - p.x;
      if (Math.abs(dx) > 6) p.moved = true;
      if (p.moved) { lab.setDrag(-dx * 0.0035, true); lab.setHover(null); setTip(null); }
      return;
    }
    if (e.pointerType === 'touch') return;
    const id = lab.pick(e.clientX, e.clientY);
    lab.setHover(id);
    setTip(id && id !== 'me' ? { id, x: e.clientX, y: e.clientY } : null);
  };
  const leave = () => { press.current = null; get()?.setDrag(0, false); get()?.setHover(null); setTip(null); };
  const up = (e: ReactPointerEvent) => {
    const lab = get(), p = press.current;
    press.current = null;
    if (!lab || !p) return;
    if (p.moved) { lab.releaseDrag(); return; }
    const id = lab.pick(e.clientX, e.clientY, e.pointerType === 'touch' ? 0.05 : 0.024);
    if (id === 'me') lab.wave();
    else if (id) onPick(id);
    setTip(null);
  };
  const hovering = tip && ready;

  return (
    <div
      className={cn('lab-stage relative min-h-[250px] flex-1 wide:absolute wide:inset-y-0 wide:right-0 wide:w-[72%] wide:min-h-0', hovering ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing')}
      onPointerDown={e => { press.current = { x: e.clientX, y: e.clientY, moved: false }; }}
      onPointerMove={move}
      onPointerUp={up}
      onPointerLeave={leave}
      onPointerCancel={leave}
      data-stage=""
    >
      {/* What the camera has to fit in: the pressable area is larger. */}
      <div ref={innerRef} className="absolute inset-x-[4%] bottom-6 top-3 sm:left-[23%] wide:bottom-[104px] wide:left-[11%] wide:right-[4.5%] wide:top-[84px] low:left-[calc(324px-17.7%)] low:top-[64px] short:bottom-[60px] short:top-[56px]">
        <Still view="hero" ready={ready} />
      </div>
      {hovering && (
        <span className="lab-tip" aria-hidden="true" style={{ transform: `translate(${Math.min(tip.x + 14, window.innerWidth - 250)}px, ${tip.y + 18}px)` }}>
          <b>{partName(tip.id)}</b>{PART_ROLE[tip.id] && <><br />{PART_ROLE[tip.id]}</>}
          <br />{broken.has(tip.id) ? 'Click to restore' : /^L\d/.test(tip.id) ? 'Click to unplug' : 'Click to turn off'}
        </span>
      )}
    </div>
  );
}

/**
 * Arriving from another page at `/#contact`. Holds the target in place for a
 * few seconds while late content settles, and lets go at the first sign the
 * reader has taken over.
 */
function useScrollToHashOnArrival() {
  useEffect(() => {
    // `#skills` was a section until December 2026; links to it still exist.
    const id = window.location.hash.slice(1).replace(/^skills$/, 'projects');
    if (!id || !document.getElementById(id)) return;
    let ticks = 0;
    const stop = () => window.clearInterval(timer);
    const place = () => {
      const el = document.getElementById(id);
      if (!el || ++ticks > 25) return stop();
      const off = el.getBoundingClientRect().top;
      if (Math.abs(off) > 4) window.scrollTo({ top: window.scrollY + off, behavior: 'instant' as ScrollBehavior });
    };
    const timer = window.setInterval(place, 100);
    place();
    const events = ['wheel', 'touchstart', 'keydown', 'pointerdown'] as const;
    for (const e of events) window.addEventListener(e, stop, { passive: true, once: true });
    return () => { stop(); for (const e of events) window.removeEventListener(e, stop); };
  }, []);
}
