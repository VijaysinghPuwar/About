import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StepBar } from '@/components/project/StepBar';
import { useReducedMotion } from '@/lib/motion';
import { Scene } from './scene';
import { ASK, CUT, DONE, PARTS, QUIT, RECORDED, RESUME, SEND, STEPS, arrived, kept, lasts, lost, pose, type Moment } from './parts';
import '@/styles/r2dock.css';

const first = (step: number): Moment => ({ step, ...RECORDED });

function says(m: Moment): string {
  const has = kept(m), left = PARTS - has;
  switch (m.step) {
    case CUT: return `A 315 MB file is cut into ${PARTS} parts.`;
    case SEND: return 'Four parts go at a time, each with a checksum.';
    case QUIT: return `Force quit. ${has || 'No'} parts have arrived. The ${lost(m)} on their way are lost.`;
    case ASK: return has ? 'Opened again, it asks R2 which parts it already has.' : 'Opened again, it asks R2 what it has. Nothing yet.';
    case RESUME: return has ? `Only the other ${left} are sent.` : `All ${left} are sent again.`;
    default: return 'R2 joins the parts, and the file is whole.';
  }
}

/*
  An upload that is force quit and carried on, over and over. The bar of a step is
  the clock: the picture is worked out from where the bar is, so the two cannot
  disagree, and pausing one pauses the other. Anybody can quit the app at a moment
  of their own, and what is kept then is what R2Dock itself would keep.
*/
export function Upload() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), bars = useRef<(HTMLElement | null)[]>([]);
  const scene = useRef<Scene | null>(null), bar = useRef<Animation | null>(null), touched = useRef(false);
  /** Less motion shows a step already settled, until somebody presses play. */
  const settled = useRef(reduce);
  const [moment, setMoment] = useState<Moment>(() => first(CUT));
  /** Somebody chose this step, so it plays and then waits for them. */
  const [stay, setStay] = useState(false);
  const [running, setRunning] = useState(false);
  const [seen, setSeen] = useState(false);
  const [there, setThere] = useState(0);
  const [feet, setFeet] = useState<number[]>([]);
  const [flat, setFlat] = useState(false);
  const { step } = moment, moving = running && seen;
  // Once the last part is in, there is nothing left to lose.
  const sending = (step === SEND || step === RESUME) && there < PARTS;

  useEffect(() => {
    let made: Scene;
    try { made = new Scene(canvas.current!); } catch { setFlat(true); return; }
    scene.current = made;
    made.onLost = () => { scene.current = null; setFlat(true); };
    const fit = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = stage.current!;
      made.resize(clientWidth, clientHeight, Math.min(window.devicePixelRatio, 2));
      setFeet(made.feet);
      // The first picture, for a screen that shows only the top of it.
      if (!made.frames) made.draw(pose(first(CUT), Number(bar.current?.currentTime ?? 0) / 1000));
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
    const length = lasts(moment) * 1000;
    const fill = bars.current[moment.step]!.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: length, fill: 'both' });
    fill.pause();
    if (settled.current) fill.currentTime = length;
    bar.current = fill;
    return () => { fill.onfinish = null; fill.cancel(); bar.current = null; };
  }, [moment]);

  useLayoutEffect(() => {
    bar.current!.onfinish = () => {
      if (stay) return setRunning(false);
      if (moment.step === DONE) scene.current?.glide(500);
      setMoment(moment.step === DONE ? first(CUT) : { ...moment, step: moment.step + 1 });
    };
  }, [moment, stay]);

  useLayoutEffect(() => { if (moving) bar.current?.play(); else bar.current?.pause(); }, [moment, moving]);

  // Drawn only while something moves.
  useLayoutEffect(() => {
    if (!seen) return;
    let frame = 0;
    const show = () => {
      const t = Number(bar.current?.currentTime ?? 0) / 1000, gliding = scene.current?.draw(pose(moment, t));
      setThere(arrived(moment, t));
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
    // The moment they quit at stays, for the steps that follow from it.
    setMoment(i <= SEND ? first(i) : { ...moment, step: i });
    setStay(true);
    setRunning(!reduce);
    reveal();
  };
  const run = () => {
    touched.current = true;
    if (running) return setRunning(false);
    settled.current = false;
    // From where it was, or, when this step is over, with the next one.
    if (Number(bar.current?.currentTime) >= lasts(moment) * 1000) setMoment(step === DONE ? first(CUT) : { ...moment, step: step + 1 });
    setStay(false);
    setRunning(true);
    reveal();
  };
  const quit = () => {
    if (!sending) return;
    touched.current = true;
    settled.current = false;
    setMoment({ step: QUIT, base: step === SEND ? 0 : kept(moment), cut: Number(bar.current?.currentTime ?? 0) / 1000 });
    setStay(false);
    setRunning(true);
  };

  const left = (i: number) => ({ left: feet.length ? feet[i] : `${[23, 52, 79][i]}%` });
  return (
    <div className="rd-box">
      <StepBar names={STEPS} step={step} running={running} full={false} bar={(i, el) => { bars.current[i] = el; }} onStep={go} onRun={run} />
      <p className="mt-3 min-h-[3em] text-[17px] leading-[1.5] sm:min-h-[1.5em]" aria-live={running && !stay ? 'off' : 'polite'}>{says(moment)}</p>

      <div ref={stage} className="rd-stage" data-step={step} data-there={there} aria-hidden="true">
        {flat ? <img src="/projects/r2dock/upload.webp" alt="" width={1600} height={1000} /> : <canvas ref={canvas} />}
      </div>
      <div className="rd-feet">
        <p style={left(0)}><b>Your computer</b>315 MB</p>
        <p style={left(1)}>
          <b>R2Dock</b>
          <button type="button" onClick={quit} aria-disabled={!sending}>{sending ? 'Force quit' : step === QUIT ? 'Not running' : 'Running'}</button>
        </p>
        <p style={left(2)}><b>Cloudflare R2</b><span>{step === DONE ? '315 MB' : `${there} of ${PARTS} parts`}</span></p>
      </div>
    </div>
  );
}
