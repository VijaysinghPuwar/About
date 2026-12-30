import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Pause, Play } from 'lucide-react';
import { useReducedMotion } from '@/lib/motion';
import { CAST, PANELS, STRIP } from './chapter';
import '@/styles/recapverse.css';

const STEPS = [
  { name: 'Import', text: 'One tall strip goes in. Separate pictures work too.' },
  { name: 'Cut', text: 'It finds the borders and cuts along them. You can move any cut.' },
  { name: 'Sequence', text: 'The panels are put in order, and you can change it.' },
  { name: 'Cast', text: 'You name each person once. The name holds for the whole chapter.' },
  { name: 'Narrate', text: 'An AI model writes a line for each panel. You can change every word.' },
  { name: 'Voice', text: 'A voice reads the lines, and each picture stays as long as its line.' },
  { name: 'Render', text: 'Your browser makes the video: wide, tall or square.' },
];
const LAST = STEPS.length - 1;
/** How long each step stays, in milliseconds. The last one stays for the whole video. */
const STAY = [2400, 2800, 2800, 3200, 3200, 3200, 10750];

type Pose = [x: number, y: number, z: number, scale: number, opacity?: number];
/** Lengths are in hundredths of the stage's width; angles are in degrees. */
const put = ([x, y, z, scale]: Pose, turnY = 0) => `translate3d(calc(${x} * var(--u)), calc(${y} * var(--u)), calc(${z} * var(--u))) rotateY(${turnY}deg) scale(${scale})`;

/** A panel is 40 by 25 before it is scaled, and the strip 28 wide. */
const WIDE = 40, STRIP_WIDE = 28, onStrip = STRIP_WIDE / STRIP.w;
const strip = (i: number, lift: number): Pose => [0, (STRIP.cuts[i] + STRIP.cutHeight / 2 - STRIP.h / 2) * onStrip, lift, STRIP_WIDE / WIDE];
const grid = (i: number): Pose => [i % 2 ? 19 : -19, i < 2 ? -12.4 : 12.4, 0, 0.88];

/** The film as a track: every panel as wide as its line is long. */
const TRACK = 90, GAP = 1.2, length = PANELS.reduce((sum, p) => sum + p.seconds, 0), perSecond = (TRACK - GAP * 3) / length;
const CLIPS = PANELS.map((p, i) => ({ w: p.seconds * perSecond, x: PANELS.slice(0, i).reduce((sum, q) => sum + q.seconds * perSecond + GAP, 0) }));
const track = (i: number): Pose => { const { w, x } = CLIPS[i], s = w / WIDE; return [x + w / 2 - TRACK / 2, -1 - (25 * s) / 2, 0, s]; };

const RIG = ['translateY(calc(-3 * var(--u))) rotateX(57deg) rotateY(0deg) rotateZ(-27deg)', 'translateY(calc(-3 * var(--u))) rotateX(57deg) rotateY(0deg) rotateZ(-27deg)', 'translateY(0px) rotateX(-7deg) rotateY(-34deg) rotateZ(0deg)', 'translateY(0px) rotateX(5deg) rotateY(-15deg) rotateZ(0deg)', 'translateY(0px) rotateX(0deg) rotateY(-9deg) rotateZ(0deg)', 'translateY(0px) rotateX(20deg) rotateY(0deg) rotateZ(0deg)', 'translateY(0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg)'];
const POSES: ((i: number) => Pose)[] = [
  i => strip(i, 0.1),
  i => strip(i, 8.5),
  i => [(i - 1.5) * 8, (1.5 - i) * 1.5, (1.5 - i) * 21, 0.82],
  grid,
  i => [i * 12 - 12, -5 - i * 3.6, i * -26, 1.18],
  track,
  i => [-23, 0, i * -1.5 - 1, 0.7, 0],
];

/** They turn in and then stand straight: Chrome shows a video that stays tilted at a
 *  fraction of its sharpness on a phone. */
const SHAPES = [
  { name: '16:9', src: '/projects/recap-verse/wide.webp', film: '/projects/recap-verse/wide.mp4', w: 960, h: 540, wide: 42, x: -25, turn: 50 },
  { name: '9:16', src: '/projects/recap-verse/tall.webp', film: '/projects/recap-verse/tall.mp4', w: 540, h: 960, wide: 18.5, x: 9.5, turn: -30 },
  { name: '1:1', src: '/projects/recap-verse/square.webp', film: '/projects/recap-verse/square.mp4', w: 640, h: 640, wide: 24, x: 34, turn: -50 },
];

const BARS = PANELS.flatMap((p, i) => p.voice.map((v, k) => {
  const x = CLIPS[i].x + ((k + 0.5) / p.voice.length) * CLIPS[i].w, tall = Math.max(0.25, v * 0.05);
  return `M${x.toFixed(2)} ${(5 - tall).toFixed(2)}V${(5 + tall).toFixed(2)}`;
})).join('');

/*
  One chapter through Recap Verse's seven steps, over and over. The same four
  panels move from pose to pose in the browser's own 3D, so nothing is drawn per
  frame here. The bar of a step fills while it is shown, and the end of the bar is
  what moves it on, so the two cannot disagree. It waits when it is off the screen.
*/
export function Steps() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null), bars = useRef<(HTMLElement | null)[]>([]), films = useRef<(HTMLVideoElement | null)[]>([]);
  const bar = useRef<Animation | null>(null), touched = useRef(false);
  /** `held`: somebody chose this step, so it stays until they press play. */
  const [at, setAt] = useState({ step: 0, held: false });
  const [running, setRunning] = useState(false);
  const [seen, setSeen] = useState(false);
  const [ready, setReady] = useState(false);
  const { step, held } = at, moving = running && seen;

  useEffect(() => {
    const look = new IntersectionObserver(([e]) => {
      setSeen(e.isIntersecting);
      if (e.isIntersecting && !touched.current && !reduce) { touched.current = true; setRunning(true); }
    }, { threshold: 0.4 });
    look.observe(stage.current!);
    return () => look.disconnect();
  }, [reduce]);

  useEffect(() => {
    if (at.held) return;
    const fill = bars.current[at.step]!.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: STAY[at.step], fill: 'both' });
    fill.pause();
    fill.onfinish = () => setAt({ step: (at.step + 1) % STEPS.length, held: false });
    bar.current = fill;
    return () => { fill.onfinish = null; fill.cancel(); bar.current = null; };
  }, [at]);

  useEffect(() => { if (moving) bar.current?.play(); else bar.current?.pause(); }, [at, moving]);

  // The three videos, fetched whole when their step is near: the site's host does
  // not answer a request for part of a file, and Safari plays nothing without it.
  const near = step >= LAST - 2 && seen && !reduce;
  useEffect(() => {
    if (!near || ready || (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    const leaving = new AbortController();
    Promise.all(SHAPES.map(async s => {
      const r = await fetch(s.film, { signal: leaving.signal });
      if (!r.ok) throw new Error(String(r.status));
      return r.blob();
    })).then(all => {
      if (leaving.signal.aborted) return;
      all.forEach((b, i) => { films.current[i]!.src = URL.createObjectURL(b); });
      setReady(true);
    }).catch(() => { /* The stills stay. */ });
    return () => leaving.abort();
  }, [near, ready]);
  useEffect(() => { const all = films.current; return () => all.forEach(v => { if (v?.src) URL.revokeObjectURL(v.src); }); }, []);

  // They start with the bar, or where it has got to if they came late.
  const playing = ready && step === LAST && seen && !reduce && (running || held);
  useEffect(() => {
    if (at.step === LAST) films.current.forEach(v => { if (v?.src) v.currentTime = Number(bar.current?.currentTime ?? 0) / 1000; });
  }, [at, ready]);
  useEffect(() => { films.current.forEach(v => { if (playing) v?.play().catch(() => {}); else v?.pause(); }); }, [playing]);

  const go = (i: number) => { touched.current = true; setRunning(false); setAt({ step: i, held: true }); };
  const run = () => { touched.current = true; if (!running && held) setAt({ step, held: false }); setRunning(!running); };

  return (
    <div className="rv-box">
      <ol className="rv-steps">
        {STEPS.map((s, i) => (
          <li key={s.name}>
            <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}>
              <span className="rv-bar"><i ref={el => { bars.current[i] = el; }} data-full={i < step || (i === step && (held || reduce)) || undefined} /></span>
              {s.name}
            </button>
          </li>
        ))}
        <li>
          <button type="button" onClick={run} aria-label={running ? 'Pause the steps' : 'Play the steps'} className="rv-run">
            {running ? <Pause className="h-[18px] w-[18px]" aria-hidden="true" /> : <Play className="h-[18px] w-[18px]" aria-hidden="true" />}
          </button>
        </li>
      </ol>
      <p className="mt-3 min-h-[3em] text-[17px] leading-[1.5] sm:min-h-[1.5em]" aria-live={running ? 'off' : 'polite'}>{STEPS[step].text}</p>

      <div ref={stage} className="rv-stage" data-step={step} aria-hidden="true">
        <div className="rv-rig" style={{ transform: RIG[step] }}>
          <div className="rv-sheet">
            {STRIP.cuts.map(y => <i key={y} style={{ top: `${(y / STRIP.h) * 100}%`, height: `${(STRIP.cutHeight / STRIP.h) * 100}%` }} />)}
          </div>
          {PANELS.map((p, i) => {
            const pose = POSES[step](i), who = CAST[i];
            return (
              <div key={p.src} className="rv-panel" style={{ transform: put(pose), opacity: pose[4] ?? 1, '--i': i } as CSSProperties}>
                <img src={p.src} alt="" width={1200} height={750} draggable={false} />
                <b className="rv-number">{i + 1}</b>
                <span className="rv-who" style={{ left: `${who.x * 100}%`, top: `${who.y * 100}%`, width: `${who.w * 100}%`, height: `${who.h * 100}%` }}><b>{who.name}</b></span>
              </div>
            );
          })}
          <div className="rv-track">
            <svg viewBox={`0 0 ${TRACK} 10`}><path d={BARS} /></svg>
            {CLIPS.map((c, i) => <span key={c.x} style={{ left: `${(c.x / TRACK) * 100}%`, width: `${(c.w / TRACK) * 100}%` }}>{PANELS[i].seconds.toFixed(1)} s</span>)}
          </div>
          {SHAPES.map((s, i) => (
            <figure key={s.name} className="rv-shape" style={{ width: `calc(${s.wide} * var(--u))`, transform: step === LAST ? put([s.x, 0, 0, 1], 0) : put([0, 0, -10, 1], s.turn) }}>
              <video ref={el => { films.current[i] = el; }} poster={s.src} width={s.w} height={s.h} muted loop playsInline preload="none" tabIndex={-1} /><figcaption>{s.name}</figcaption>
            </figure>
          ))}
        </div>
        <p className="rv-line">{PANELS[0].line}</p>
      </div>
    </div>
  );
}
