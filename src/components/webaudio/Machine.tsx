import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type PointerEvent } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useReducedMotion } from '@/lib/motion';
import { Flat } from './Flat';
import { RUNS, SHEET, STORY, at, clock, loudness, pulled, recorded, type Name, type Sign } from './replay';
import { Scene, type Moment, type Thing } from './scene';
import { gentle, winding } from './tape';
import { CHOICES, SOUNDS, story } from './words';
import '@/styles/webaudio.css';

/** How much faster than the recording it goes, and how long the end is held. */
const FAST = 40, HOLD = 3500;
/** What is drawn: the second, how far the story is heard and loaded there, and how far the gate is up and the tape through. */
interface Shown { when: number; heard: number; loaded: number; gate: number; spare: number; link: number; sign: Sign; pop: number }
const moment = (name: Name, t: number, { heard, loaded, gate, spare, link, sign, pop }: Shown): Moment => {
  const n = at(name, t);
  return { stored: (STORY - loaded) / 60, held: (loaded - heard) / 60, heard: heard / 60, ticket: n.ticket, gate, spare, link, sign, pop, screen: n.screen, strip: n.screen === 2 ? -1 : n.row };
};
const before = (name: Name) => Math.max(0, (recorded[name].fault?.[0] ?? 0) - 75);

/** What a thing in the picture is, and what is on it now. */
function told(thing: Thing, name: Name, t: number): [string, string] {
  const n = at(name, t), loaded = pulled(name, t), about = (s: number) => (s < 45 ? 'Less than a minute' : `About ${Math.round(s / 60)} ${Math.round(s / 60) === 1 ? 'minute' : 'minutes'}`);
  if (thing === 'gate' && n.sign === 'off') return ['No connection', 'Nothing reaches the phone until it is back'];
  switch (thing) {
    case 'storage': return ['In storage', STORY - loaded < 5 ? 'All of the story is on the phone' : `${about(STORY - loaded)} of the story that the phone does not have yet`];
    case 'gate': return n.way === 'server' ? ['Ticket check', n.ticket === null ? 'No ticket yet' : n.ticket <= 0 ? 'The ticket has run out, so nothing more is sent' : `This listener’s ticket is good for ${Math.ceil(n.ticket)} more ${Math.ceil(n.ticket) === 1 ? 'minute' : 'minutes'}`] : ['The audio server is gone', n.way === 'spare' ? 'The story comes by the backup route' : 'Nothing comes from storage'];
    case 'loop': return ['Already on the phone', `${about(loaded - n.heard)} of the story, ready to play without a connection`];
    case 'heard': return ['Heard', clock(n.heard)];
    default: return ['The app', n.halted ? 'It has stopped, and asks the listener to press Retry' : 'As it looked at this moment'];
  }
}

/** On its way from one listen, or one second of it, to another. */
interface Going { from: Shown; name: Name; ms: number; long: number }

/** The sound of the whole listen, coloured like the tape: heard, on the phone, still to come. */
function wave(canvas: HTMLCanvasElement, name: Name, { when: t, heard, loaded }: Shown, ink: string[], was: Name, k: number) {
  const g = canvas.getContext('2d')!, { width: w, height: h } = canvas, end = recorded[was].end + (recorded[name].end - recorded[was].end) * k, dpr = canvas.width / (canvas.clientWidth || 1);
  const old = k < 1 && was !== name ? loudness(was) : null, all = loudness(name).map((v, i) => (old ? old[i] + (v - old[i]) * k : v)), pitch = Math.max(3 * dpr, w / all.length), count = Math.floor(w / pitch), bars = new Path2D();
  for (let i = 0; i < count; i++) { const a = Math.floor((i / count) * all.length), b = Math.max(a + 1, Math.floor(((i + 1) / count) * all.length)), v = all.slice(a, b).reduce((s, x) => Math.max(s, x), 0), high = Math.max(1.5 * dpr, v * h * 0.96); bars.rect(i * pitch, (h - high) / 2, pitch * 0.62, high); }
  const x = (s: number) => Math.min(w, (s / end) * w), now = x(t), held = x(t + loaded - heard);
  g.clearRect(0, 0, w, h);
  for (const [from, to, colour] of [[0, now, ink[0]], [now, held, ink[1]], [held, w, ink[2]]] as const) { if (to <= from) continue; g.save(); g.beginPath(); g.rect(from, 0, to - from, h); g.clip(); g.fillStyle = colour; g.fill(bars); g.restore(); }
  g.fillStyle = ink[0]; g.fillRect(Math.max(0, Math.min(w - 2 * dpr, now - dpr)), 0, 2 * dpr, h);
}

/*
  One story, played five times in the real app. The visitor says what is taken away; the machine,
  the sound under it and the words are that recording, forty times faster, or at its own speed
  with its sound.
*/
export function Machine() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), strip = useRef<HTMLCanvasElement>(null), bar = useRef<HTMLInputElement>(null), face = useRef<HTMLSpanElement>(null), tip = useRef<HTMLParagraphElement>(null), scene = useRef<Scene | null>(null);
  const [name, setName] = useState<Name>('server'), [second, setSecond] = useState(0), [stopped, setStopped] = useState(false), [ready, setReady] = useState(false), [flat, setFlat] = useState(false), [seen, setSeen] = useState(false);
  const [near, setNear] = useState<Thing | null>(null), [found, setFound] = useState<Thing | null>(null), [hearing, setHearing] = useState(false), [failed, setFailed] = useState(false);
  const t = useRef(reduce ? recorded.server.hear.from + 9 : before('server')), held = useRef(0), shown = useRef<Shown | null>(null), going = useRef<Going | null>(null), busy = useRef(false), wake = useRef(() => {}), chosen = useRef(name), sound = useRef<HTMLAudioElement | null>(null), files = useRef(new Map<Name, Promise<string>>()), by = useRef([0, 0]), ink = useRef<string[]>([]);
  const run = recorded[name], words = useMemo(() => story(name), [name]);
  const reached = words.events.filter(([when]) => when <= second + 0.01).length - 1;

  /** Everything that shows the time, from the one clock. Told how long it has been, what moves goes on moving; told nothing, it is there. */
  const show = useCallback((ms?: number) => {
    const it = scene.current, now = chosen.current, c = strip.current!, n = at(now, t.current), gate = n.way === 'server' ? 1 : 0, spare = n.way === 'spare' ? 1 : 0, link = n.link ? 1 : 0, last = ms === undefined ? null : shown.current;
    const next: Shown = { when: t.current, heard: n.heard, loaded: pulled(now, t.current), gate, spare, link, sign: n.sign, pop: 1 };
    if (!last) going.current = null;
    else {
      const by = ms! / 380, toward = (a: number, b: number) => a + Math.max(-by, Math.min(by, b - a));
      next.gate = toward(last.gate, gate); next.link = toward(last.link, link); next.spare = toward(last.spare, spare);
      next.pop = n.sign === last.sign ? toward(last.pop, 1) : 0;
    }
    const g = going.current;
    let k = 1;
    if (g) {
      k = gentle((g.ms += ms!) / g.long);
      for (const part of ['when', 'heard', 'loaded'] as const) next[part] = g.from[part] + (next[part] - g.from[part]) * k;
      if (g.ms >= g.long) going.current = null;
    }
    shown.current = next;
    busy.current = !!going.current || next.gate !== gate || next.link !== link || next.spare !== spare || next.pop !== 1;
    if (it) { it.still = !busy.current; it.show(moment(now, t.current, next)); it.paint(); }
    if (!ink.current.length) { const s = getComputedStyle(c); ink.current = ['--foreground', '--signal', '--border-strong'].map(v => `hsl(${s.getPropertyValue(v)})`); }
    if (c.width) wave(c, now, next, ink.current, g?.name ?? now, k);
    if (bar.current) { bar.current.value = String(t.current); bar.current.setAttribute('aria-valuetext', `${clock(t.current)} of ${clock(recorded[now].end)}`); }
    if (face.current) face.current.textContent = clock(t.current);
    // The words follow by the moments that are told, and every five seconds for a tip that is open.
    setSecond(Math.max(Math.floor(t.current / 5) * 5, story(now).events.filter(([when]) => when <= t.current).at(-1)?.[0] ?? 0));
  }, []);
  /** To another second, or to another listen. The machine winds there from where it is, unless less motion is asked for. */
  const move = useCallback((n: Name, when: number) => {
    const was = chosen.current, from = shown.current;
    chosen.current = n; t.current = Math.max(0, Math.min(recorded[n].end, when)); held.current = 0;
    if (reduce || !from) { show(); return; }
    const { heard } = at(n, t.current), loaded = pulled(n, t.current);
    going.current = { from, name: was, ms: 0, long: winding(Math.max(Math.abs(heard - from.heard), Math.abs(loaded - from.loaded)) / 60) };
    show(0); wake.current();
  }, [reduce, show]);
  const to = useCallback((when: number) => move(chosen.current, when), [move]);

  const quiet = useCallback(() => { sound.current?.pause(); setHearing(false); }, []);
  const file = useCallback((n: Name) => {
    if (!files.current.has(n)) files.current.set(n, fetch(SOUNDS[n]).then(r => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then(b => URL.createObjectURL(b)));
    const got = files.current.get(n)!;
    got.catch(() => files.current.delete(n));
    return got;
  }, []);
  /** The recorded sound at its own speed, and the picture with it. */
  const hear = async () => {
    if (hearing) return quiet();
    const n = name, a = (sound.current ??= new Audio());
    setFailed(false);
    try {
      a.src = await file(n);
      if (chosen.current !== n) return;
      await a.play();
      setStopped(false); setHearing(true); to(recorded[n].hear.from);
    } catch { setFailed(true); }
  };
  /** On a phone what is pressed can be below the picture it changes, so the picture comes back. */
  const look = () => { const { bottom, height } = stage.current!.getBoundingClientRect(); if (bottom < height * 0.6 + 68) stage.current!.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' }); };
  const choose = (n: Name) => { look(); quiet(); setName(n); setStopped(false); setFailed(false); move(n, reduce ? recorded[n].hear.from + 9 : before(n)); if (reduce) setStopped(true); };
  // Again once the bar is as long as this listen.
  useLayoutEffect(() => show(0), [name, show]);

  useEffect(() => {
    let made: Scene | null = null, gone = false;
    const c = strip.current!, size = () => {
      const { clientWidth, clientHeight } = stage.current!, dpr = Math.min(window.devicePixelRatio, 2);
      c.width = Math.round(c.clientWidth * dpr); c.height = Math.round(c.clientHeight * dpr);
      scene.current?.resize(clientWidth, clientHeight, dpr); show(0);
    };
    const wait = setTimeout(async () => {
      try { made = new Scene(canvas.current!, STORY / 60, SHEET as never); } catch { setFlat(true); return; }
      const it = made;
      scene.current = it;
      // The test asks the picture what is in it.
      Object.assign(canvas.current!, { scene: it });
      it.onLost = () => { scene.current = null; setFlat(true); };
      size(); setReady(true);
      try { const r = await fetch('/projects/webaudio/screens.webp'); const image = await createImageBitmap(await r.blob()); if (!gone) { await it.pictures(image); show(0); } } catch { /* The phone stays dark; everything else is there. */ }
    }, 60);
    const fit = new ResizeObserver(size);
    fit.observe(stage.current!); fit.observe(c); size();
    return () => { gone = true; clearTimeout(wait); fit.disconnect(); made?.destroy(); scene.current = null; };
  }, [show]);
  useEffect(() => {
    const look = new IntersectionObserver(([e]) => { setSeen(e.isIntersecting); if (!e.isIntersecting) quiet(); }, { threshold: 0.15 });
    look.observe(stage.current!);
    return () => look.disconnect();
  }, [quiet]);
  useEffect(() => { setStopped(reduce); }, [reduce]);
  useEffect(() => { const made = files.current, a = () => sound.current; return () => { a()?.pause(); for (const f of made.values()) f.then(u => URL.revokeObjectURL(u)).catch(() => {}); made.clear(); }; }, []);
  // Fetched while nobody waits for it, so that a press is answered at once: some browsers refuse a sound that comes later.
  useEffect(() => { if (!seen || !ready) return; const wait = setTimeout(() => void file(name).catch(() => {}), 900); return () => clearTimeout(wait); }, [seen, ready, name, file]);

  const playing = seen && !stopped && (ready || flat);
  useEffect(() => {
    if (!seen) return;
    let frame = 0, then = performance.now(), slow = 0, count = 0;
    const turn = (time: number) => {
      const it = scene.current, ms = Math.min(time - then, 100), { end, hear } = recorded[chosen.current], a = sound.current;
      then = time;
      if (hearing && a) { if (a.ended) quiet(); t.current = Math.min(end, hear.from + Math.min(a.currentTime, hear.long)); show(ms); }
      else if (playing) {
        if (t.current < end) { t.current = Math.min(end, t.current + (ms / 1000) * FAST); show(ms); }
        else if ((held.current += ms) > HOLD) to(0);
        else if (busy.current) show(ms);
        slow += ms; count++;
      } else if (busy.current) show(ms);
      const moving = it?.go(near, reduce ? 1e4 : ms) ?? false;
      if (it?.changed) it.paint();
      // Thirty a second is a phone saving its battery. Less than that is too much to draw.
      if (count === 45) { if (slow / count > 42) it?.coarser(); slow = count = 0; }
      frame = moving || playing || hearing || busy.current ? requestAnimationFrame(turn) : 0;
    };
    frame = requestAnimationFrame(turn);
    wake.current = () => { if (!frame) { then = performance.now(); frame = requestAnimationFrame(turn); } };
    return () => { cancelAnimationFrame(frame); wake.current = () => {}; };
  }, [seen, playing, hearing, near, ready, reduce, name, show, to, quiet]);

  const inside = (e: MouseEvent) => { const { left, top } = stage.current!.getBoundingClientRect(); return [e.clientX - left, e.clientY - top] as const; };
  const beside = () => {
    const p = tip.current, [x, y] = by.current, { clientWidth: w, clientHeight: h } = stage.current!;
    if (p) p.style.transform = `translate(${Math.round(x + 18 + p.offsetWidth > w - 8 ? Math.max(8, x - 14 - p.offsetWidth) : x + 18)}px, ${Math.round(Math.max(8, Math.min(h - p.offsetHeight - 8, y + 18)))}px)`;
  };
  const say = found ?? near;
  useLayoutEffect(beside, [say]);
  const point = {
    onPointerMove: (e: PointerEvent) => { if (e.pointerType !== 'mouse') return; by.current = [...inside(e)]; setFound(scene.current?.pick(...inside(e)) ?? null); beside(); },
    onPointerLeave: () => setFound(null),
    onClick: (e: MouseEvent) => { const hit = scene.current?.pick(...inside(e)) ?? null; by.current = [...inside(e)]; setNear(hit === near ? null : hit); },
  };
  useEffect(() => { if (!near) return; const out = (e: KeyboardEvent) => { if (e.key === 'Escape') setNear(null); }; window.addEventListener('keydown', out); return () => window.removeEventListener('keydown', out); }, [near]);

  const span = run.fault && [(run.fault[0] / run.end) * 100, (Math.min(run.fault[1], run.end) / run.end) * 100];
  return (
    <section className="wa" aria-label="One story, played five times">
      <div ref={stage} className="wa-stage" data-over={found !== null || undefined} {...(ready && !flat ? point : {})}>
        {flat ? <Flat now={at(name, second)} /> : <canvas ref={canvas} aria-hidden="true" data-ready={ready || undefined} />}
        {!flat && <p ref={tip} className="wa-tip" aria-hidden="true" data-on={say !== null || undefined}>{say && <><b>{told(say, name, t.current)[0]}</b> {told(say, name, t.current)[1]}</>}</p>}
      </div>

      <div className="page-gutter wa-under">
        <div className="wa-bar">
          <button type="button" className="btn-solid" aria-label={stopped ? 'Play' : 'Pause'} onClick={() => { quiet(); if (stopped && t.current >= run.end) to(0); setStopped(!stopped); }}>{stopped ? <Play className="h-5 w-5" aria-hidden="true" /> : <Pause className="h-5 w-5" aria-hidden="true" />}</button>
          <div className="wa-wave">
            <canvas ref={strip} aria-hidden="true" />
            <input ref={bar} type="range" min={0} max={run.end} step={1} defaultValue={0} aria-label="Where in the listen" onChange={e => { quiet(); to(Number(e.target.value)); }} />
            <p className="wa-fault" aria-hidden="true"><i style={{ transform: span ? `translateX(${span[0]}%) scaleX(${(span[1] - span[0]) / 100})` : 'translateX(100%) scaleX(0)' }} />{span && <span key={name} style={{ left: `${span[0]}%` }}>{words.fault}</span>}</p>
          </div>
          <p className="wa-clock"><span ref={face}>0:00</span><small>{hearing ? 'Real speed' : `${FAST} times faster`}</small></p>
        </div>

        <div className="wa-tell">
          <fieldset className="wa-choose">
            <legend>Take something away</legend>
            {RUNS.map(n => <label key={n}><input type="radio" name="wa-run" checked={n === name} onChange={() => choose(n)} /><span>{CHOICES[n]}</span></label>)}
          </fieldset>
          <div className="wa-said">
            <h2 key={name}>{words.title}</h2>
            <p key={`${name} text`}>{words.text}</p>
            <button type="button" className="btn-signal" onClick={() => void hear()}>{hearing ? <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" /> : <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" />}{hearing ? 'Sound off' : `Hear it at ${clock(run.hear.from)}`}</button>
            <p role="status" className="wa-wrong">{failed ? 'The sound did not load. Press again to try once more.' : ''}</p>
          </div>
          <ol key={name} className="wa-events">
            {words.events.map(([when, what], i) => <li key={when}><button type="button" aria-current={i === reached || undefined} data-past={i < reached || undefined} onClick={() => { look(); quiet(); to(when); }}><b>{clock(when)}</b> <span>{what}</span></button></li>)}
          </ol>
        </div>
      </div>
    </section>
  );
}
