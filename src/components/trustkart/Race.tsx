import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StepBar } from '@/components/project/StepBar';
import { useReducedMotion } from '@/lib/motion';
import { Scene } from './scene';
import { COUNT, ORDER, RACES, STEPS, STOCK, lasts, pose, says, told } from './model';
import '@/styles/trustkart.css';

interface Moment { race: number; step: number }
const START = { left: STOCK, sold: 0, refused: 0 };

/*
  Twelve shoppers and three boxes, one recorded race after another. The bar of a step
  is the clock: the picture and the numbers are worked out from where the bar is, so
  they cannot disagree, and pausing one pauses the others.
*/
export function Race() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), you = useRef<HTMLSpanElement>(null), bars = useRef<(HTMLElement | null)[]>([]);
  const scene = useRef<Scene | null>(null), bar = useRef<Animation | null>(null), touched = useRef(false);
  /** Less motion shows a step already settled, until somebody presses play. */
  const settled = useRef(reduce);
  const [moment, setMoment] = useState<Moment>({ race: 0, step: ORDER });
  /** Somebody chose this step, so it plays and then waits for them. */
  const [stay, setStay] = useState(false);
  const [running, setRunning] = useState(false);
  const [seen, setSeen] = useState(false);
  const [score, setScore] = useState(START);
  const [flat, setFlat] = useState(false);
  const { race, step } = moment, moving = running && seen;

  /** The name goes where your cart goes. */
  const follow = () => { const at = scene.current?.you; if (at && you.current) you.current.style.transform = `translate(${at.x}px, ${at.y}px) translate(-50%, -50%)`; };

  useEffect(() => {
    let made: Scene;
    try { made = new Scene(canvas.current!); } catch { setFlat(true); return; }
    scene.current = made;
    made.onLost = () => { scene.current = null; setFlat(true); };
    const fit = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = stage.current!;
      made.resize(clientWidth, clientHeight, Math.min(window.devicePixelRatio, 2));
      // The first picture, for a screen that shows only the top of it.
      if (!made.frames) made.draw(pose(0, ORDER, Number(bar.current?.currentTime ?? 0) / 1000));
      follow();
    });
    fit.observe(stage.current!);
    return () => { fit.disconnect(); made.destroy(); scene.current = null; };
  }, []);

  useEffect(() => {
    const look = new IntersectionObserver(([e]) => {
      setSeen(e.isIntersecting);
      if (e.isIntersecting && !touched.current && !reduce) { touched.current = true; setRunning(true); }
    }, { threshold: 0.25 });
    look.observe(stage.current!);
    return () => look.disconnect();
  }, [reduce]);

  // Turned off in the footer while it runs, it stops where it is.
  useEffect(() => { if (reduce) setRunning(false); }, [reduce]);

  // Before the browser paints, so that no frame has the new words over the old picture.
  useLayoutEffect(() => {
    const length = lasts(moment.race, moment.step) * 1000;
    const fill = bars.current[moment.step]!.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: length, fill: 'both' });
    fill.pause();
    if (settled.current) fill.currentTime = length;
    bar.current = fill;
    return () => { fill.onfinish = null; fill.cancel(); bar.current = null; };
  }, [moment]);

  useLayoutEffect(() => {
    bar.current!.onfinish = () => {
      if (stay) return setRunning(false);
      if (moment.step === COUNT) { scene.current?.glide(700); setMoment({ race: (moment.race + 1) % RACES.length, step: ORDER }); }
      else setMoment({ ...moment, step: moment.step + 1 });
    };
  }, [moment, stay]);

  useLayoutEffect(() => { if (moving) bar.current?.play(); else bar.current?.pause(); }, [moment, moving]);

  // Drawn only while something moves.
  useLayoutEffect(() => {
    if (!seen) return;
    let frame = 0;
    const show = () => {
      const t = Number(bar.current?.currentTime ?? 0) / 1000, gliding = scene.current?.draw(pose(moment.race, moment.step, t)), now = told(moment.race, moment.step, t);
      follow();
      setScore(old => (old.sold === now.sold && old.refused === now.refused ? old : now));
      if (moving || gliding) frame = requestAnimationFrame(show);
    };
    show();
    return () => cancelAnimationFrame(frame);
  }, [moment, moving, seen, flat]);

  // On a small phone the picture can still be below the screen.
  const reveal = () => stage.current!.scrollIntoView({ block: 'nearest', behavior: reduce ? 'instant' : 'smooth' });
  const go = (i: number) => {
    touched.current = true;
    settled.current = reduce;
    scene.current?.glide(reduce ? 0 : 350);
    setMoment({ race, step: i });
    setStay(true);
    setRunning(!reduce);
    reveal();
  };
  const run = () => {
    touched.current = true;
    if (running) return setRunning(false);
    settled.current = false;
    // From where it was, or, when this step is over, with the next one.
    if (Number(bar.current?.currentTime) >= lasts(race, step) * 1000) setMoment(step === COUNT ? { race: (race + 1) % RACES.length, step: ORDER } : { race, step: step + 1 });
    setStay(false);
    setRunning(true);
    reveal();
  };
  /** The next race. With less motion it is shown already run. */
  const again = () => {
    touched.current = true;
    settled.current = reduce;
    scene.current?.glide(reduce ? 0 : 500);
    setMoment({ race: (race + 1) % RACES.length, step: reduce ? COUNT : ORDER });
    setStay(false);
    setRunning(!reduce);
    reveal();
  };

  return (
    <div className="tk-box">
      <StepBar names={STEPS} step={step} running={running} full={false} bar={(i, el) => { bars.current[i] = el; }} onStep={go} onRun={run} />
      <p className="mt-3 min-h-[3em] text-[17px] leading-[1.5] sm:min-h-[1.5em]" aria-live={running && !stay ? 'off' : 'polite'}>{says(race, step)}</p>

      <div ref={stage} className="tk-stage" data-race={race} data-step={step} data-left={score.left} aria-hidden="true">
        {flat ? <img src="/projects/trustkart/race.webp" alt="" width={1200} height={646} /> : <canvas ref={canvas} />}
        {!flat && <span ref={you} className="tk-you">You</span>}
      </div>
      <div className="tk-foot">
        <dl>
          <div><dt>On the shelf</dt><dd>{score.left}</dd></div>
          <div><dt>Sold</dt><dd>{score.sold}</dd></div>
          <div><dt>Refused</dt><dd>{score.refused}</dd></div>
        </dl>
        <button type="button" onClick={again}>Race again</button>
      </div>
      <p className="mt-4 text-[15px] leading-[1.5] text-muted-foreground">Real races, recorded from the store on my computer and shown 1,000 times slower.</p>
    </div>
  );
}
