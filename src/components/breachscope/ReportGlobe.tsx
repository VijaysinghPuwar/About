import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useReducedMotion } from '@/lib/motion';
import { Globe } from './globe';
import { BOTNETS, COUNTRIES, DAY, REPORTS, SCANNING } from './day';

/** Both America and Europe, which is where most of the reports are. */
const FROM = { lng: -48, lat: 30 };
const saving = () => !!(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;

/** The middle of a country's reports, a busy city counting for more. */
function middle(places: number[]) {
  const RAD = Math.PI / 180, v = [0, 0, 0];
  for (const i of places) {
    const { lat, lng, count } = REPORTS[i];
    v[0] += Math.sin(lng * RAD) * Math.cos(lat * RAD) * count; v[1] += Math.sin(lat * RAD) * count; v[2] += Math.cos(lng * RAD) * Math.cos(lat * RAD) * count;
  }
  return { lng: Math.atan2(v[0], v[2]) / RAD, lat: Math.atan2(v[1], Math.hypot(v[0], v[2])) / RAD };
}

/*
  One day of reports on BreachScope's own globe. It turns by itself until it is
  touched, and draws nothing while it is off the screen. The still under it is
  what shows first, and all there is without WebGL 2.
*/
export function ReportGlobe() {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null), globe = useRef<Globe | null>(null);
  const [ready, setReady] = useState(false);
  /** Counts the times the graphics were taken away, and starts the globe again. */
  const [lost, setLost] = useState(0);
  const [none, setNone] = useState(false);
  /** Where it starts, and whether motion was allowed when it last began to turn. */
  const from = useRef(FROM), began = useRef<boolean | null>(null);
  const [turning, setTurning] = useState(false);
  const [country, setCountry] = useState<number | null>(null);
  const [place, setPlace] = useState<number | null>(null);
  const labelled = useRef({ place: null as number | null, half: 0 });

  useEffect(() => {
    if (lost > 3) return setNone(true);
    const el = box.current!, canvas = document.createElement('canvas'), leaving = new AbortController();
    canvas.className = 'absolute inset-0 h-full w-full';
    let g: Globe;
    try { g = new Globe(canvas, REPORTS, from.current); } catch { return setNone(true); }
    el.prepend(canvas);
    globe.current = g;
    // For the tests, which cannot see where a globe is pointing.
    Object.defineProperty(canvas, 'view', { get: () => g.view });
    g.onDraw = () => {
      const { place, half } = labelled.current;
      if (place === null) return;
      const s = g.spot(place), size = el.clientWidth;
      tag.current!.style.transform = `translate(${Math.max(half, Math.min(size - half, s.x))}px, ${s.y}px)`;
      tag.current!.style.opacity = s.front ? '1' : '0';
    };
    g.onLost = () => { from.current = { lng: g.view.lng, lat: g.view.lat }; setLost(n => n + 1); };
    const fit = () => g.resize(el.clientWidth, Math.min(2, window.devicePixelRatio || 1));
    const sized = new ResizeObserver(fit), seen = new IntersectionObserver(([e]) => g.show(e.isIntersecting));
    fit(); sized.observe(el); seen.observe(el);
    void (async () => {
      try {
        await g.dress('/projects/breachscope/day.webp', '/projects/breachscope/night.webp', leaving.signal);
        if (leaving.signal.aborted) return;
        setReady(true);
        // Twice as fine, where the screen can show it.
        if (canvas.width > 1000 && !saving()) await g.dress('/projects/breachscope/day-large.webp', '/projects/breachscope/night-large.webp', leaving.signal);
      } catch { /* The still, or the first pictures, stay. */ }
    })();
    return () => { leaving.abort(); sized.disconnect(); seen.disconnect(); g.destroy(); canvas.remove(); globe.current = null; setReady(false); };
  }, [lost]);

  useEffect(() => {
    if (!ready || began.current === reduce) return;
    began.current = reduce;
    setTurning(!reduce);
  }, [ready, reduce]);
  // A globe that had to be made again is told what the last one knew.
  useEffect(() => { globe.current?.turn(turning); }, [turning, lost]);
  useEffect(() => { globe.current?.pick(country === null ? null : COUNTRIES[country].places); }, [country, lost]);

  // The label follows its place, and is measured only when its words change.
  useLayoutEffect(() => {
    labelled.current = { place, half: place === null ? 0 : (tag.current!.firstElementChild as HTMLElement).offsetWidth / 2 };
    globe.current?.onDraw();
  }, [place, ready]);

  // Turned by hand. A swipe up or down still scrolls the page.
  useEffect(() => {
    const el = box.current!;
    let last: { x: number; y: number; moved: number; at: number } | null = null;
    const nearest = (e: PointerEvent, reach: number) => {
      const g = globe.current, r = el.getBoundingClientRect();
      if (!g) return null;
      let best: number | null = null, gap = reach;
      REPORTS.forEach((_, i) => {
        const s = g.spot(i), d = Math.hypot(s.x - (e.clientX - r.left), s.y - (e.clientY - r.top));
        if (s.front && d < gap) { best = i; gap = d; }
      });
      return best as number | null;
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || !globe.current) return;
      last = { x: e.clientX, y: e.clientY, moved: 0, at: e.timeStamp };
      el.setPointerCapture(e.pointerId);
      globe.current.held = true;
      globe.current.hold();
    };
    const move = (e: PointerEvent) => {
      if (!last) {
        if (e.pointerType !== 'mouse') return;
        const i = nearest(e, 14);
        el.style.cursor = i === null ? '' : 'pointer';
        return setPlace(i);
      }
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY, moved: last.moved + Math.abs(dx) + Math.abs(dy), at: e.timeStamp };
      if (last.moved < 5) return;
      setTurning(false);
      globe.current?.drag(dx, e.pointerType === 'mouse' ? dy : 0);
    };
    const up = (e: PointerEvent) => {
      if (!last || !globe.current) return;
      globe.current.held = false;
      if (last.moved < 5 && e.type === 'pointerup') setPlace(nearest(e, 26));
      globe.current.release(e.timeStamp - last.at > 80 || document.documentElement.dataset.motion === 'reduce');
      last = null;
    };
    const leave = (e: PointerEvent) => { if (!last && e.pointerType === 'mouse') setPlace(null); };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', leave);
    return () => { el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up); el.removeEventListener('pointerleave', leave); };
  }, []);

  const choose = (i: number) => {
    const on = country === i ? null : i;
    setCountry(on);
    setPlace(on === null ? null : COUNTRIES[on].places[0]);
    if (on === null) return;
    setTurning(false);
    const to = middle(COUNTRIES[on].places);
    globe.current?.flyTo(to.lng, to.lat, reduce ? 0 : 1000);
  };
  const spot = place === null ? null : REPORTS[place];
  const chosen = country === null ? null : COUNTRIES[country], top = chosen && REPORTS[chosen.places[0]];

  return (
    <div className="grid items-center gap-x-[2.4vw] gap-y-5 wide:grid-cols-[minmax(0,1fr)_minmax(168px,200px)]">
      <div className="mx-auto w-full max-w-[min(100%,78svh)] short:max-w-[min(100%,88svh)] wide:mx-0 wide:justify-self-center">
        <div ref={box} role="img" aria-label={`The Earth, with ${SCANNING + BOTNETS} reported addresses marked at their cities`} className="relative aspect-square cursor-grab touch-pan-y select-none overflow-clip active:cursor-grabbing [-webkit-tap-highlight-color:transparent]">
          <img src="/projects/breachscope/globe.webp" alt="" width={960} height={960} draggable={false} className={`absolute inset-0 h-full w-full transition-opacity duration-500 ${ready ? 'opacity-0' : ''}`} />
          <div ref={tag} className="pointer-events-none absolute left-0 top-0 opacity-0" aria-hidden="true">
            <span className={`absolute bottom-3 left-0 -translate-x-1/2 whitespace-nowrap rounded-[4px] bg-background px-2 py-1 text-[14px] leading-tight text-foreground ${spot ? '' : 'invisible'}`}>{spot ? <>{spot.city} <b className="tabular-nums">{spot.count}</b></> : '·'}</span>
          </div>
        </div>
      </div>

      <div>
        <h2 className="text-[16px] font-semibold">Where they are</h2>
        <ul className="mt-2 grid grid-cols-2 gap-x-5 wide:grid-cols-1">
          {COUNTRIES.map((c, i) => (
            <li key={c.name} className="border-t border-border-strong">
              <button type="button" aria-pressed={country === i} onClick={() => choose(i)} className="group flex min-h-11 w-full items-center justify-between gap-2 text-left text-[15px] short:min-h-9">
                <span className={`group-hover:underline group-hover:decoration-signal group-hover:underline-offset-4 ${country === i ? 'font-semibold underline decoration-signal decoration-2 underline-offset-4' : ''}`}>{c.name}</span>
                <span className="font-semibold tabular-nums">{c.count}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex items-start gap-4 wide:col-span-2">
        {!none && <button type="button" onClick={() => { setTurning(!turning); if (!turning) { setCountry(null); setPlace(null); } }} aria-label={turning ? 'Stop the globe' : 'Turn the globe'} className="btn-outline inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md">
          {turning ? <Pause className="h-[18px] w-[18px]" aria-hidden="true" /> : <Play className="h-[18px] w-[18px]" aria-hidden="true" />}
        </button>}
        <div className="min-w-0 text-[16px] leading-[1.45]">
          <p className="flex flex-wrap gap-x-5">
            <span className="inline-flex items-center gap-2"><i className="h-3 w-3 rounded-full border-2 border-foreground bg-signal" aria-hidden="true" />{SCANNING} addresses scanning the internet</span>
            <span className="inline-flex items-center gap-2"><i className="h-3 w-3 rounded-full border-2 border-foreground bg-[#ffcc40]" aria-hidden="true" />{BOTNETS} botnet servers</span>
          </p>
          <p role="status" className="mt-0.5 text-muted-foreground">
            {chosen && top ? `${chosen.name}: ${chosen.places.length === 1 ? top.city : `${chosen.places.length} cities, most in ${top.city}`}.` : `What the feeds listed on ${DAY}. Day and night are as they are now.`}
          </p>
        </div>
      </div>
    </div>
  );
}
