import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Pause, Play, X } from 'lucide-react';
import { useReducedMotion } from '@/lib/motion';
import { VISUALS } from '@/lib/projects';
import { LINES, OVERVIEW, PLATES, REST, VIEWS, ends, length, type Pose } from './racks';
import { ENDS, NAMES, ROLE, joins, learned, trip, wire, type Build, type Device } from './network';
import { Scene, load, type Found } from './scene';
import { CHANGES, FAULTS, faultPose, type Change } from './steps';
import '@/styles/ospf.css';

const LAB = 'https://github.com/VijaysinghPuwar/ospf-multi-area-lab', COURSE = '/videos/ospf-course';
/** How long a state stays before the next, in milliseconds. */
const STAY = 4200;
const NAME = (d: Device) => (d === 'PARTNER' ? 'the partner' : d === 'ISP' ? 'the ISP' : d);
const LAST: Record<string, number> = Object.fromEntries(CHANGES.map(c => [c.id, c.states.length - 1])), NONE: Record<string, number> = Object.fromEntries(CHANGES.map(c => [c.id, 0]));

const Proof = ({ step }: { step?: string }) => <a href={step ? `${LAB}/tree/main/evidence/${step}` : `${LAB}/blob/main/docs/LAB-DESIGN.md`} target="_blank" rel="noopener noreferrer" className="link">{step ? 'What the routers said' : 'How it is wired'}</a>;

/** What was typed on a router. */
const Typed = ({ on, line, done = true }: { on: string; line: string; done?: boolean }) => (
  <p className="ol-typed" data-done={done || undefined}><b>{on}</b><code>{line}</code></p>
);

interface SwitchProps { label: string; names: readonly string[]; at: number; onPick: (i: number) => void; bar?: (i: number, el: HTMLElement | null) => void }
/** The states of one thing. Where they follow each other by themselves, a bar shows how long. */
const Switch = ({ label, names, at, onPick, bar }: SwitchProps) => (
  <div role="group" aria-label={label} className="ol-switch" style={{ '--n': names.length } as CSSProperties}>
    {names.map((name, i) => (
      <button key={name} type="button" aria-pressed={i === at} onClick={() => onPick(i)}>{name}{bar && <span><i ref={el => bar(i, el)} /></span>}</button>
    ))}
  </div>
);

/** What a device is and what it is joined to. Each line leads on to the device at the other end. */
const About = ({ d, onGo, onShow, onClose, moved }: { d: Device; moved: (e: PointerEvent) => boolean; onGo: (d: Device) => void; onShow: (found: Found) => void; onClose: () => void }) => {
  // A finger or a mouse that has just gone up to it is not pointing at the line that came under it.
  const known = /^R\d$/.test(d) ? learned(d) : 0, points = window.matchMedia('(hover: hover)').matches;
  return (
    <>
      <h3>{NAMES(d)}</h3>
      <p>{ROLE[d]}</p>
      <ul data-many={joins(d).length > 3 || undefined}>
        {joins(d).map(j => (
          <li key={j.cable}>
            <button type="button" onClick={() => onGo(j.to)} onPointerMove={e => { if (points && moved(e)) onShow({ cable: j.cable }); }} onPointerLeave={() => { if (points) onShow({ device: d }); }} aria-label={`Port ${j.port}${j.ip && `, ${j.ip}`}, to ${NAMES(j.to)}: go there`}>
              <i data-kind={LINES.find(l => l.id === j.cable)!.kind} /><span>{j.port}</span>{j.ip && <span>{j.ip}</span>}<b>{NAMES(j.to)}</b>
            </button>
          </li>
        ))}
      </ul>
      {known > 0 && <p><a href={`${LAB}/blob/main/evidence/50_final/${d}__show_ip_route_ospf.txt`} target="_blank" rel="noopener noreferrer" className="link">{known === 1 ? 'The one route it learned' : `The ${known} routes it learned`}</a></p>}
      <button type="button" className="ol-close" onClick={onClose} aria-label="Back to both racks"><X className="h-[18px] w-[18px]" aria-hidden="true" /></button>
    </>
  );
};

/*
  The racks stay in view while the page goes by, and the camera goes to whatever is being
  read about. What a step of the page says and what the picture shows come from the same
  state, and that state is what the lab recorded.
*/
export function Lab({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), page = useRef<HTMLDivElement>(null), scene = useRef<Scene | null>(null);
  const bars = useRef<Record<string, (HTMLElement | null)[]>>({}), bar = useRef<Animation | null>(null);
  const [reading, setReading] = useState('top');
  const [seen, setSeen] = useState(false);
  const [running, setRunning] = useState(!reduce);
  /** The racks are there, or never will be and a picture of them stands in. */
  const [ready, setReady] = useState(false), [flat, setFlat] = useState(false);
  const [held3d, setHeld3d] = useState(false), grip = useRef({ x: 0, y: 0, far: 0 }), last = useRef(''), pressed = useRef('');
  /** What somebody points at, and the device they have gone to. While they look, nothing moves on by itself. */
  const [found, setFound] = useState<Found | null>(null), [visited, setVisited] = useState<Device | null>(null);
  const tip = useRef<HTMLParagraphElement>(null), card = useRef<HTMLDivElement>(null), names = useRef<HTMLUListElement>(null);
  /** The state each change is in, and those that somebody has chosen, which stay. */
  const [at, setAt] = useState(reduce ? LAST : NONE), [held, setHeld] = useState<Record<string, boolean>>({});
  const [from, setFrom] = useState<Device>('PC-A'), [to, setTo] = useState<Device>('PC-B'), [build, setBuild] = useState<Build>('finished');
  const [fault, setFault] = useState(0), [wrong, setWrong] = useState<number[]>([]), [fixed, setFixed] = useState(false);
  const [leg, setLeg] = useState(-1);
  const change = CHANGES.find(c => c.id === reading), playing = running && seen, looking = !!found || !!visited;

  const sent = useMemo(() => {
    const [a, b] = [from, to].map(id => ENDS.find(e => e.id === id)!), there = trip(build, a.id, b.ip), back = there.result === 'arrived' ? trip(build, there.end, a.ip) : null;
    const legs = [...there.legs, ...(back?.legs ?? [])];
    return { there, back, legs, pose: { view: VIEWS.all, follow: true, dead: [], cards: null, carried: false, joined: build === 'finished', streams: legs.length ? [{ legs, gap: length(legs) + REST }] : [], kept: [from, ...ends(legs.map(l => l.cable))] } satisfies Pose };
  }, [from, to, build]);
  const broken = useMemo(() => faultPose(FAULTS[fault], fixed), [fault, fixed]);
  const pose = reading === 'send' ? sent.pose : reading === 'fault' ? broken : change ? change.states[at[change.id]].pose : OVERVIEW;
  const latest = useRef(pose);
  latest.current = pose;

  // The racks are fetched once the page itself is there, and shown when all of them has come.
  useEffect(() => {
    const given = new AbortController();
    let made: Scene | null = null, fit: ResizeObserver | null = null;
    const line = () => parseFloat(getComputedStyle(stage.current!).getPropertyValue('--line'));
    const build = async () => {
      const { clientWidth, clientHeight } = stage.current!;
      try {
        // Asked of another canvas first, so that nothing is fetched for a browser that cannot draw it.
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) throw new Error('no WebGL 2');
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        const { mesh, image } = await load(clientWidth * Math.min(window.devicePixelRatio, 2) > 1000 && Math.min(window.innerWidth, window.innerHeight) > 600, given.signal);
        if (given.signal.aborted) return;
        made = new Scene(canvas.current!, latest.current, CHANGES.flatMap(c => c.states.map(s => s.pose)), mesh);
        made.resize(clientWidth, clientHeight, Math.min(window.devicePixelRatio, 2), line());
        const whole = await made.picture(image);
        image.close();
        if (!whole || given.signal.aborted) return;
      } catch { if (!given.signal.aborted) setFlat(true); return; }
      const it = made;
      scene.current = it;
      // The test asks the picture what is in it.
      Object.assign(canvas.current!, { scene: it });
      it.onLost = () => { scene.current = null; setFlat(true); };
      it.show(latest.current); it.settle();
      fit = new ResizeObserver(() => { const { clientWidth, clientHeight } = stage.current!; it.resize(clientWidth, clientHeight, Math.min(window.devicePixelRatio, 2), line()); it.paint(); });
      fit.observe(stage.current!);
      it.paint();
      setReady(true);
    };
    const wait = setTimeout(() => void build(), 60);
    return () => { clearTimeout(wait); given.abort(); fit?.disconnect(); made?.destroy(); scene.current = null; };
  }, []);

  useEffect(() => {
    const look = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.05 });
    look.observe(stage.current!);
    return () => look.disconnect();
  }, []);

  // The part of the page that is being read: the one that a line across the space beside or under the picture goes through.
  useEffect(() => {
    let look: IntersectionObserver | undefined;
    const draw = () => {
      look?.disconnect();
      const high = window.innerHeight, { top, height, left } = stage.current!.getBoundingClientRect(), beside = left > 60, above = beside ? 64 : Math.min(top, 64) + height;
      // On a tall screen the first part can be seen at once, but it is not read before the page moves.
      const first = page.current!.querySelector('.ol-top')!.getBoundingClientRect().bottom + window.scrollY + height - 2;
      const line = Math.round(beside ? 64 + (high - 64) * 0.5 : Math.min(first, above + (high - above) * 0.45));
      look = new IntersectionObserver(all => { const now = all.filter(e => e.isIntersecting).at(-1); if (now) setReading((now.target as HTMLElement).dataset.read ?? 'top'); }, { rootMargin: `${-line}px 0px ${line + 1 - high}px 0px` });
      // Under the first words of the page, the picture is the last of them until it has reached the top.
      if (!beside) look.observe(stage.current!);
      page.current!.querySelectorAll('[data-read]').forEach(e => look!.observe(e));
    };
    draw();
    const size = new ResizeObserver(draw);
    size.observe(document.documentElement); size.observe(stage.current!);
    window.addEventListener('resize', draw);
    return () => { look?.disconnect(); size.disconnect(); window.removeEventListener('resize', draw); };
  }, []);

  useEffect(() => { if (reduce) { setRunning(false); setAt(LAST); } }, [reduce]);

  // The bar of a state is its clock.
  const state = change ? at[change.id] : 0, stays = !!change && !!held[change.id];
  useLayoutEffect(() => {
    if (!change) return;
    const fill = bars.current[change.id][state]!.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: STAY, fill: 'both' });
    fill.pause();
    if (stays || reduce) fill.currentTime = STAY - 1;
    else fill.onfinish = () => setAt(old => ({ ...old, [change.id]: (state + 1) % change.states.length }));
    bar.current = fill;
    return () => { fill.onfinish = null; fill.cancel(); bar.current = null; };
  }, [change, state, stays, reduce]);
  useLayoutEffect(() => { if (playing && !stays && !looking) bar.current?.play(); else bar.current?.pause(); }, [change, state, stays, reduce, playing, looking]);

  useLayoutEffect(() => { scene.current?.show(pose); if (reduce) scene.current?.settle(); setLeg(-1); }, [pose, reduce]);

  const point = useCallback((next: Found | null) => setFound(old => (old?.device === next?.device && old?.cable === next?.cable ? old : next)), []);
  /** Where the last click was, until the mouse has left it. */
  const clicked = useRef<{ x: number; y: number } | null>(null);
  const moved = useCallback((e: PointerEvent) => { const c = clicked.current; if (c && Math.hypot(e.clientX - c.x, e.clientY - c.y) < 16) return false; clicked.current = null; return true; }, []);
  const visit = useCallback((d: Device | null) => { setVisited(d); setFound(d && { device: d }); }, []);
  // Whatever is read next has the picture to itself again.
  useEffect(() => { visit(null); }, [reading, visit]);
  useLayoutEffect(() => { const it = scene.current; it?.point(found); it?.visit(visited); if (reduce) it?.settle(); }, [found, visited, reduce]);
  /** Beside the pointer, but never out of the picture, whatever it says. */
  const by = useRef([0, 0]);
  const beside = (x: number, y: number) => {
    const t = tip.current, { clientWidth: w, clientHeight: h } = stage.current!;
    by.current = [x, y];
    if (t) t.style.transform = `translate(${Math.round(x + 18 + t.offsetWidth > w - 8 ? Math.max(8, x - 14 - t.offsetWidth) : x + 18)}px, ${Math.round(Math.max(8, Math.min(h - t.offsetHeight - 8, y + 18)))}px)`;
  };
  useLayoutEffect(() => { const [x, y] = by.current; beside(x, y); }, [found]);
  /** Under the device it is about, and with it when the camera moves. */
  const follow = useCallback(() => {
    const it = scene.current, c = card.current, { clientWidth: w, clientHeight: h } = stage.current!;
    if (!it || !c || !visited) return;
    // On a small picture it is as wide as that, and lies at the bottom.
    const { left, bottom } = it.place(visited), small = c.offsetWidth === w, y = h - c.offsetHeight;
    c.style.transform = small ? `translate(0, ${y}px)` : `translate(${Math.round(Math.max(16, Math.min(w - c.offsetWidth - 16, left)))}px, ${Math.round(Math.max(16, Math.min(y - 16, bottom + 18)))}px)`;
  }, [visited]);
  useLayoutEffect(follow, [follow]);

  // Drawn while something moves, and only then.
  useEffect(() => {
    if (!seen || !ready) return;
    let frame = 0, last = performance.now(), slow = 0, many = 0;
    const show = (now: number) => {
      const it = scene.current;
      if (!it) return;
      const ms = now - last, busy = it.step(ms, playing);
      if (reduce && busy) it.settle();
      last = now;
      if (busy || playing || it.changed) it.paint();
      if (busy) follow();
      if (reading === 'send') { const i = it.leg; setLeg(old => (old === i ? old : i)); }
      // Thirty a second is a phone saving its battery. Less than that is too much to draw.
      if (ms < 200) { slow += ms; many++; }
      if (many === 45) { if (slow / many > 42) it.coarser(); slow = many = 0; }
      if (busy || playing || held3d) frame = requestAnimationFrame(show);
    };
    frame = requestAnimationFrame(show);
    return () => cancelAnimationFrame(frame);
  }, [pose, playing, seen, reading, ready, held3d, reduce, found, visited, follow]);

  // Taken by hand, the racks turn. Up and down still moves the page. A press that goes nowhere is a click.
  const inside = (e: MouseEvent) => { const { left, top } = stage.current!.getBoundingClientRect(); return [e.clientX - left, e.clientY - top] as const; };
  const own = (e: MouseEvent) => !(e.target as HTMLElement).closest('button, .ol-card');
  const hold = {
    onPointerDown: (e: PointerEvent) => { if (e.button || !own(e)) return; grip.current = { x: e.clientX, y: e.clientY, far: 0 }; e.currentTarget.setPointerCapture(e.pointerId); setHeld3d(true); },
    onPointerMove: (e: PointerEvent) => {
      const it = scene.current, [x, y] = inside(e), where = `${e.clientX} ${e.clientY}`;
      // A browser also says so when the page has moved under a pointer that has not.
      if (where === last.current) return;
      last.current = where;
      if (held3d) {
        const by = grip.current.x - e.clientX;
        grip.current = { ...grip.current, x: e.clientX, far: grip.current.far + Math.abs(by) };
        if (grip.current.far > 5) { it?.turn(by * 0.2); if (!visited) point(null); }
      } else if (e.pointerType === 'mouse' && it && !visited) { point(own(e) ? it.pick(x, y) : null); beside(x, y); }
    },
    onPointerUp: (e: PointerEvent) => {
      if (!held3d) return;
      setHeld3d(false);
      pressed.current = grip.current.far > 5 || Math.abs(e.clientY - grip.current.y) > 8 ? '' : e.pointerType;
    },
    // Not sooner: the click that follows a touch would land on the card that has just come under the finger.
    onClick: (e: MouseEvent) => {
      const it = scene.current, [x, y] = inside(e), kind = pressed.current;
      pressed.current = '';
      if (!it || !kind || !own(e)) return;
      const at = it.pick(x, y, kind !== 'mouse');
      // A cable has nothing to go up to. A finger cannot rest on one either, so for that a touch shows it.
      if (at?.device) visit(at.device === visited ? null : at.device); else if (visited) visit(null); else { point(at); beside(x, y); }
    },
    onPointerCancel: () => { setHeld3d(false); pressed.current = ''; },
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse' && !visited) point(null); },
  };
  // Left by the keyboard as it was entered: Escape goes back, and back to where one was.
  useEffect(() => {
    if (!visited) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) { const inCard = card.current?.contains(document.activeElement); visit(null); if (inCard) names.current?.querySelector<HTMLElement>(`[data-d="${visited}"]`)?.focus({ preventScroll: true }); } };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [visited, visit]);

  const pick = useCallback((c: Change, i: number) => { setHeld(old => ({ ...old, [c.id]: true })); setAt(old => ({ ...old, [c.id]: i })); }, []);
  const choose = (which: 'from' | 'to', id: Device) => {
    if (which === 'from') { if (id === to) setTo(from); setFrom(id); } else { if (id === from) setFrom(to); setTo(id); }
  };
  const next = () => { setFault((fault + 1) % FAULTS.length); setWrong([]); setFixed(false); };
  const f = FAULTS[fault], hop = leg >= 0 && leg < sent.there.of.length ? sent.there.of[leg] : -1;

  return (
    <div ref={page} className="ol page-gutter">
      <header data-read="top" className="ol-top">{children}</header>

      <div ref={stage} className="ol-stage" data-reading={reading} data-ready={ready || undefined} data-held={held3d || undefined} data-over={(!!found && !visited) || undefined} data-visited={!!visited || undefined} onClickCapture={e => { clicked.current = e.detail ? { x: e.clientX, y: e.clientY } : null; }} {...(ready ? hold : {})}>
        {(flat || !ready) && <img src="/projects/ospf/lab.webp" alt={VISUALS['ospf-multi-area-lab'].alt} width={1200} height={1160} draggable={false} />}
        {!flat && <canvas ref={canvas} aria-hidden="true" />}
        {ready && !flat && (
          <>
            <ul ref={names} className="sr-only" aria-label="Everything in the racks">
              {PLATES.map(({ d }) => <li key={d}><button type="button" data-d={d} onFocus={() => { if (visited) return; point({ device: d }); const p = scene.current?.place(d); if (p) beside(p.right - 60, p.bottom - 10); }} onBlur={() => { if (!visited) point(null); }} onClick={() => { visit(d); requestAnimationFrame(() => card.current?.focus({ preventScroll: true })); }}>{NAMES(d)}: {ROLE[d]}</button></li>)}
            </ul>
            <p className="ol-hint" aria-hidden="true" data-off={!!visited || reading !== 'top' || undefined}><span>Point at anything to see what it is. Click it to go there.</span><span>Tap a router to go there.</span></p>
            <p ref={tip} className="ol-tip" aria-hidden="true" data-on={(!!found && !visited) || undefined}>{found?.device ? <><b>{NAMES(found.device)}</b> {ROLE[found.device]}</> : found?.cable ? <><b>{wire(found.cable).name}</b> {wire(found.cable).says}</> : null}</p>
            {visited && <div ref={card} className="ol-card" tabIndex={-1} role="group" aria-label={NAMES(visited)}><About d={visited} onGo={d => { visit(d); card.current?.focus({ preventScroll: true }); }} onShow={point} moved={moved} onClose={() => visit(null)} /></div>}
          </>
        )}
        {!flat && (
          <button type="button" className="ol-run" onClick={() => setRunning(!running)} aria-label={running ? 'Pause the network' : 'Run the network'}>
            {running ? <Pause className="h-[18px] w-[18px]" aria-hidden="true" /> : <Play className="h-[18px] w-[18px]" aria-hidden="true" />}
          </button>
        )}
      </div>

      <div className="ol-steps">
        {CHANGES.map(c => (
          <section key={c.id} data-read={c.id} data-state={at[c.id]}>
            <h2>{c.title}</h2>
            <p>{c.text}</p>
            <Switch label={c.title} names={c.states.map(s => s.name)} at={at[c.id]} onPick={i => pick(c, i)} bar={(i, el) => { (bars.current[c.id] ??= [])[i] = el; }} />
            <div className="ol-result">{c.states.map((s, i) => <p key={s.name} data-on={i === at[c.id] || undefined}><b>{s.big}</b> <span>{s.words}</span></p>)}</div>
            {c.typed.map(t => <Typed key={t.line} on={t.on} line={t.line} done={at[c.id] >= t.at} />)}
            {c.note && <p className="ol-note">{c.note}</p>}
            <p className="ol-more"><Proof step={c.proof} /> <Link to={`${COURSE}?t=${c.watch}`} className="link">Watch this part of the course</Link></p>
          </section>
        ))}

        <section data-read="send" data-state={build}>
          <h2>Send a packet</h2>
          <p>Every router looks it up in its own table, as it was recorded, and passes it on.</p>
          <div className="ol-ends">
            {([['from', 'From', from], ['to', 'To', to]] as const).map(([which, label, value]) => (
              <label key={which}>{label}
                <select value={value} onChange={e => choose(which, e.target.value as Device)}>{ENDS.map(e => <option key={e.id} value={e.id}>{e.name}</option>)}</select>
              </label>
            ))}
          </div>
          <Switch label="Which network" names={['First build', 'Finished lab']} at={build === 'first' ? 0 : 1} onPick={i => setBuild(i ? 'finished' : 'first')} />
          <ol className="ol-hops">
            {sent.there.hops.map((h, i) => !h.at.startsWith('PC') && (
              <li key={h.at} data-now={i === hop || undefined}>
                <b>{h.at === 'PARTNER' ? 'Partner' : h.at}</b>
                <span>{h.route === null ? 'no route' : h.kind === 'C' ? 'right beside it' : h.route === '0.0.0.0/0' ? 'everything else' : h.route}{h.cost > 0 && <small> cost {h.cost}</small>}</span>
                <span>{h.to ? `to ${NAME(h.to)}` : ''}{h.either && <small> by either cable</small>}</span>
              </li>
            ))}
          </ol>
          <p className="ol-verdict" role="status">{
            sent.there.result === 'circle' ? 'R1 and the ISP pass it back and forth until it expires.'
              : sent.there.result === 'no route' ? `${sent.there.end} knows no way there, so it never leaves.`
              : sent.back!.result === 'arrived' ? 'It arrives, and the answer comes back the same way.'
              : `It arrives, but ${sent.back!.end} knows no way back, so nobody hears the answer.`
          }</p>
          <p className="ol-note">Try R8’s network in the first build: it had no way back. The lab’s own traceroute from PC-A to PC-B took the path shown here.</p>
        </section>

        <section data-read="fault" data-state={fixed ? 'fixed' : 'broken'}>
          <h2>What broke it?</h2>
          <p>I broke seven settings on purpose. This is what the routers said about six of them. Which setting was it?</p>
          <p className="ol-seen"><b>Fault {fault + 1} of {FAULTS.length}</b> <span>{f.seen}</span></p>
          {f.said.map(s => <Typed key={s.on} on={s.on} line={s.line} />)}
          <div className="ol-choices" role="group" aria-label="Which setting was it?">
            {f.choices.map((c, i) => (
              <button key={c} type="button" aria-pressed={wrong.includes(i) || (fixed && i === f.right)} data-is={wrong.includes(i) ? 'wrong' : fixed && i === f.right ? 'right' : undefined} disabled={fixed && i !== f.right} onClick={() => { if (i === f.right) setFixed(true); else if (!wrong.includes(i)) setWrong([...wrong, i]); }}>{c}</button>
            ))}
          </div>
          <div className="ol-answer" role="status">
            <div data-on={fixed || undefined}><p><b>Yes.</b> {f.why}</p><Typed on={f.typed.on} line={f.typed.line} /></div>
            <p data-on={(!fixed && wrong.length > 0) || undefined}>Not that one. Compare the two lines.</p>
          </div>
          <p className="ol-more"><button type="button" onClick={next}>{fault + 1 < FAULTS.length ? 'Next fault' : 'Start again'}</button> <Proof step={f.proof} /></p>
          <p className="ol-note">The seventh was a smaller packet size (MTU) on R2. Packet Tracer lets that pass. On real routers the two would get stuck.</p>
        </section>
      </div>
    </div>
  );
}
