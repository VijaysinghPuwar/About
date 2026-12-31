import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { useReducedMotion } from '@/lib/motion';
import { DEVICES } from './racks';
import { NAME, ROLE, cableName } from './network';
import { DESIGNS, DRILLS, answered, tried, type Drill, type Row } from './drills';
import { Scene, load, type Found } from './scene';
import '@/styles/dc1.css';

/** How much faster than the simulator's own clock it is played. */
const FAST = 7;
/** The run that is shown first: the one that changed the design. */
const FIRST = DRILLS.findIndex(d => d.id === 'F03');
const LAST = DRILLS.length - 1;

const outcome = (d: Drill) => d.instead ?? `${d.lost} of ${d.sent} lost`;

/** One row of pings, as they were printed: a mark for each that was answered, and a bar as long as the wait for each that was not. */
const Marks = ({ row, long }: { row: Row; long: number }) => (
  <svg viewBox={`0 0 ${long} 10`} preserveAspectRatio="none" aria-hidden="true">
    <path className="dc-ok" d={[...row.pings].map((c, i) => (c === '#' ? `M${row.at[i] + 0.28} 1h.44v8h-.44z` : '')).join('')} />
    <path className="dc-lost" d={[...row.pings].map((c, i) => (c === '.' ? `M${row.at[i] + 0.2} 1h5.6v8h-5.6z` : '')).join('')} />
  </svg>
);

/*
  The lab's failure tests, played back. The racks above and the rows of pings under them are
  one moment of one run, and either can be taken hold of. Without WebGL a picture of the
  racks stands in, and the rows still play.
*/
export function Recording() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), scene = useRef<Scene | null>(null), plot = useRef<HTMLDivElement>(null), slider = useRef<HTMLInputElement>(null), runs = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(FIRST), drill = DRILLS[at];
  const t = useRef(reduce ? DRILLS[FIRST].long : 0), latest = useRef(drill);
  latest.current = drill;
  const [running, setRunning] = useState(!reduce), [seen, setSeen] = useState(false), [over, setOver] = useState(reduce);
  const [ready, setReady] = useState(false), [flat, setFlat] = useState(false);
  const [found, setFound] = useState<Found | null>(null), [visited, setVisited] = useState<Found['device'] | null>(null);
  const [held, setHeld] = useState(false), grip = useRef({ x: 0, y: 0, far: 0 }), pressed = useRef(''), tip = useRef<HTMLParagraphElement>(null);

  /** Everything on the page that says what moment it is. */
  const draw = useCallback(() => {
    const d = latest.current, p = plot.current!, x = t.current / d.long;
    p.style.setProperty('--t', String(x));
    p.dataset.down = String(t.current >= d.fault);
    if (slider.current) { slider.current.value = String(t.current); slider.current.setAttribute('aria-valuetext', `${Math.round(t.current)} of ${Math.round(d.long)} seconds${t.current >= d.fault ? ', after the fault' : ''}`); }
    p.querySelectorAll<HTMLElement>('[data-row]').forEach((el, i) => {
      const row = d.rows[i], n = el.querySelector('output')!, says = tried(row, t.current);
      if (n.textContent !== says) n.textContent = says;
      el.dataset.now = answered(row, t.current) === false ? 'lost' : 'ok';
    });
    if (scene.current) scene.current.moment = t.current;
  }, []);
  const go = useCallback((to: number) => {
    const d = latest.current;
    t.current = Math.max(0, Math.min(d.long, to));
    setOver(t.current >= d.long);
    draw(); scene.current?.paint();
  }, [draw]);

  // The racks are fetched once the page itself is there, and shown when all of them has come.
  useEffect(() => {
    const given = new AbortController();
    let made: Scene | null = null, fit: ResizeObserver | null = null;
    const build = async () => {
      const { clientWidth, clientHeight } = stage.current!, ratio = () => Math.min(window.devicePixelRatio, 2);
      try {
        // Asked of another canvas first, so that nothing is fetched for a browser that cannot draw it.
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) throw new Error('no WebGL 2');
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        const { mesh, image } = await load(clientWidth * ratio() > 1100 && Math.min(window.innerWidth, window.innerHeight) > 600, given.signal);
        if (given.signal.aborted) return;
        made = new Scene(canvas.current!, latest.current, mesh);
        made.resize(clientWidth, clientHeight, ratio());
        const whole = await made.picture(image);
        image.close();
        if (!whole || given.signal.aborted) return;
      } catch { if (!given.signal.aborted) setFlat(true); return; }
      const it = made;
      scene.current = it;
      // The test asks the picture what is in it.
      Object.assign(canvas.current!, { scene: it });
      it.onLost = () => { scene.current = null; setFlat(true); };
      it.show(latest.current); it.moment = t.current; it.settle();
      fit = new ResizeObserver(() => { const { clientWidth, clientHeight } = stage.current!; it.resize(clientWidth, clientHeight, ratio()); it.paint(); });
      fit.observe(stage.current!);
      it.paint();
      setReady(true);
    };
    const wait = setTimeout(() => void build(), 60);
    return () => { clearTimeout(wait); given.abort(); fit?.disconnect(); made?.destroy(); scene.current = null; };
  }, []);

  useEffect(() => {
    const look = new IntersectionObserver(([e]) => setSeen(e.isIntersecting), { threshold: 0.15 });
    look.observe(stage.current!);
    return () => look.disconnect();
  }, []);
  useEffect(() => { if (reduce) { setRunning(false); go(latest.current.long); } }, [reduce, go]);

  useLayoutEffect(() => { scene.current?.show(drill); if (reduce) scene.current?.settle(); draw(); }, [drill, reduce, draw]);
  useLayoutEffect(() => { const it = scene.current; it?.point(found); it?.visit(visited ?? null); if (reduce) it?.settle(); it?.paint(); }, [found, visited, reduce]);

  // Drawn while something moves, and only then.
  const playing = running && seen && !over && (ready || flat);
  useEffect(() => {
    if (!seen) return;
    let frame = 0, last = performance.now(), slow = 0, many = 0;
    const show = (time: number) => {
      const it = scene.current, ms = Math.min(time - last, 100);
      last = time;
      if (playing) {
        const d = latest.current;
        t.current = Math.min(d.long, t.current + (ms / 1000) * FAST);
        draw();
        if (t.current >= d.long) { setOver(true); setRunning(false); }
      }
      const busy = it?.step(ms, playing) ?? false;
      if (reduce && busy) it?.settle();
      if (it && (busy || it.changed)) it.paint();
      // Thirty a second is a phone saving its battery. Less than that is too much to draw.
      if (playing) { slow += ms; many++; }
      if (many === 45) { if (slow / many > 42) it?.coarser(); slow = many = 0; }
      if (busy || playing || held) frame = requestAnimationFrame(show);
    };
    frame = requestAnimationFrame(show);
    return () => cancelAnimationFrame(frame);
  }, [playing, seen, ready, held, found, visited, drill, reduce, draw]);

  const choose = (i: number) => {
    latest.current = DRILLS[i];
    t.current = reduce ? DRILLS[i].long : 0;
    setAt(i); setOver(reduce); setRunning(!reduce); setFound(null); setVisited(null);
  };
  // On a phone the runs are a strip that is wider than the page: the chosen one is kept in it.
  useEffect(() => {
    const strip = runs.current!, b = strip.querySelector<HTMLElement>('[aria-pressed="true"]')!;
    if (strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  }, [at, reduce]);
  const press = () => {
    if (over) { go(0); setOver(false); setRunning(true); } else setRunning(!running);
  };

  // The rows can be taken hold of anywhere.
  const scrub = (e: PointerEvent) => { const r = plot.current!.querySelector('.dc-track')!.getBoundingClientRect(); go(((e.clientX - r.left) / r.width) * latest.current.long); };
  const [pulling, setPulling] = useState(false);
  const pull = {
    onPointerDown: (e: PointerEvent) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); setPulling(true); setRunning(false); scrub(e); },
    onPointerMove: (e: PointerEvent) => { if (pulling) scrub(e); },
    onPointerUp: () => setPulling(false),
    onPointerCancel: () => setPulling(false),
  };

  // Taken by hand, the racks turn, or go by where there is no room for all of them. A press that goes nowhere is a click.
  const inside = (e: MouseEvent) => { const { left, top } = stage.current!.getBoundingClientRect(); return [e.clientX - left, e.clientY - top] as const; };
  const beside = (x: number, y: number) => {
    const p = tip.current, { clientWidth: w, clientHeight: h } = stage.current!;
    if (p) p.style.transform = `translate(${Math.round(x + 18 + p.offsetWidth > w - 8 ? Math.max(8, x - 14 - p.offsetWidth) : x + 18)}px, ${Math.round(Math.max(8, Math.min(h - p.offsetHeight - 8, y + 18)))}px)`;
  };
  const by = useRef([0, 0]);
  useLayoutEffect(() => { beside(by.current[0], by.current[1]); }, [found]);
  const same = (a: Found | null, b: Found | null) => a?.device === b?.device && a?.cable === b?.cable && a?.row === b?.row;
  const point = (next: Found | null) => setFound(old => (same(old, next) ? old : next));
  const hold = {
    onPointerDown: (e: PointerEvent) => { if (e.button || (e.target as HTMLElement).closest('button')) return; grip.current = { x: e.clientX, y: e.clientY, far: 0 }; e.currentTarget.setPointerCapture(e.pointerId); setHeld(true); },
    onPointerMove: (e: PointerEvent) => {
      const it = scene.current, [x, y] = inside(e);
      if (held) {
        const dx = grip.current.x - e.clientX;
        grip.current = { ...grip.current, x: e.clientX, far: grip.current.far + Math.abs(dx) };
        if (grip.current.far > 5) { it?.drag(dx); point(null); }
      } else if (e.pointerType === 'mouse' && it) { by.current = [x, y]; point(it.pick(x, y)); beside(x, y); }
    },
    onPointerUp: (e: PointerEvent) => { if (!held) return; setHeld(false); pressed.current = grip.current.far > 5 || Math.abs(e.clientY - grip.current.y) > 8 ? '' : e.pointerType; },
    onClick: (e: MouseEvent) => {
      const it = scene.current, kind = pressed.current;
      pressed.current = '';
      if (!it || !kind || (e.target as HTMLElement).closest('button')) return;
      const [x, y] = inside(e), next = it.pick(x, y, kind !== 'mouse');
      by.current = [x, y];
      if (visited) { setVisited(null); if (kind !== 'mouse') point(null); }
      else if (next?.device && kind === 'mouse') setVisited(next.device);
      else point(kind !== 'mouse' && same(found, next) ? null : next);
    },
    onPointerCancel: () => { setHeld(false); pressed.current = ''; },
    onPointerLeave: (e: PointerEvent) => { if (e.pointerType === 'mouse') point(null); },
  };
  useEffect(() => {
    if (!visited) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) setVisited(null); };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [visited]);

  return (
    <section className="dc" aria-label="The failure tests, played back" data-drill={drill.id} data-over={over || undefined}>
      <div ref={stage} className="dc-stage" data-ready={ready || undefined} data-held={held || undefined} data-over={!!(found?.device || found?.cable) || undefined} {...(ready ? hold : {})}>
        {(flat || !ready) && <img src="/projects/dc1/lab.webp" alt="The lab as four open racks: the outside world, rack A, the network and rack B, with a tray of cables over them." width={1600} height={656} draggable={false} />}
        {!flat && <canvas ref={canvas} aria-hidden="true" />}
        {ready && !flat && (
          <>
            <ul className="sr-only" aria-label="Everything in the racks">{DEVICES.map(d => <li key={d}>{d}: {ROLE[d]}</li>)}</ul>
            <p ref={tip} className="dc-tip" aria-hidden="true" data-on={!!(found?.device || found?.cable) || undefined}>{found?.device ? <><b>{found.device}</b> {ROLE[found.device]}</> : found?.cable ? <><b>{cableName(found.cable)}</b> {found.cable.replace(' first', '')} in the cable map</> : null}</p>
          </>
        )}
      </div>

      <div ref={runs} className="dc-runs page-gutter">
        {DESIGNS.map(g => (
          <div key={g.design} role="group" aria-label={g.name} style={{ '--n': DRILLS.filter(d => d.design === g.design).length } as CSSProperties}>
            <h2>{g.name}</h2>
            <p>{g.text}</p>
            <div>
              {DRILLS.map((d, i) => d.design === g.design && (
                <button key={d.id} type="button" aria-pressed={i === at} data-bad={!!d.instead || undefined} onClick={() => choose(i)}><b>{d.short}</b><span>{outcome(d)}</span></button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="dc-run page-gutter">
        <div className="dc-said">
          <h3>{drill.title}</h3>
          <p>{drill.text}</p>
          <div>
            <button type="button" className="btn-solid dc-play" onClick={press}>
              {over ? <RotateCcw className="h-4 w-4" aria-hidden="true" /> : running ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
              {over ? 'Play again' : running ? 'Pause' : 'Play'}
            </button>
            <button type="button" className="btn-outline" onClick={() => choose(at === LAST ? 0 : at + 1)}>{at === LAST ? 'First run' : 'Next run'}</button>
          </div>
        </div>
        <div className="dc-pings">
          <div ref={plot} className="dc-plot" style={{ '--fault': drill.fault / drill.long } as CSSProperties}>
          <div className="dc-head" aria-hidden="true"><span>Pings from</span><span className="dc-track"><i>{drill.short}</i></span><span>Lost</span></div>
          {drill.rows.map(row => (
            <div key={`${drill.id} ${row.id}`} data-row={row.id} data-on={found?.row === row.id || undefined} onPointerEnter={e => { if (e.pointerType === 'mouse' && !pulling) point({ row: row.id }); }} onPointerLeave={e => { if (e.pointerType === 'mouse') point(null); }}>
              <button type="button" aria-pressed={found?.row === row.id} aria-label={`${row.from} to ${NAME(row.to)}: show its way`} onFocus={e => { if (e.currentTarget.matches(':focus-visible')) point({ row: row.id }); }} onBlur={() => point(null)} onClick={() => setFound(old => (old?.row === row.id && matchMedia('(hover: none)').matches ? null : { row: row.id }))}><b>{row.from}</b> <span>to {NAME(row.to)}</span></button>
              <span className="dc-track" {...pull}><Marks row={row} long={drill.long} /><i className="dc-cover" /></span>
              <output aria-label={`${row.from} to ${NAME(row.to)}, lost`} aria-live="off">{tried(row, t.current)}</output>
            </div>
          ))}
          <div className="dc-line" aria-hidden="true"><span className="dc-track"><i className="dc-fault" /><i className="dc-now" /></span></div>
          <div className="dc-foot"><span /><span className="dc-track"><input ref={slider} type="range" min={0} max={drill.long} step={0.5} defaultValue={t.current} aria-label="Where in the run" onChange={e => { setRunning(false); go(Number(e.target.value)); }} /></span><span /></div>
        </div>
        <p>Choose a row to see the way its pings take. Each mark is one ping, as Packet Tracer printed it, played seven times faster. A lost one took about six seconds to give up, so its bar is that long. The recording does not say where a lost ping stopped, and the picture does not guess.</p>
        </div>
      </div>
    </section>
  );
}
