import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StepBar } from '@/components/project/StepBar';
import { useReducedMotion } from '@/lib/motion';
import { Scene, type Where } from './scene';
import { CHECKS, NAMES, packetsAt, readoutAt, stateAt, type Readout } from './parts';
import '@/styles/dualisp.css';

const DUR = 8200; // one pass of a check, in ms

/*
  The assessment you can run. Five checks play over the home network on their own; leave the
  fix on to see the remediated network — one gateway per segment, the NAS split — and turn it
  off to see the fault it started from: two routers on one subnet, the NAS homed twice. The
  bar is the clock: the traffic and the words are both read from where it is, so they cannot
  disagree, and pausing one pauses both. Point at a device and the camera goes to it.
*/
export function Survey() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const scene = useRef<Scene | null>(null), clock = useRef<Animation | null>(null), touched = useRef(false);
  const settled = useRef(reduce);

  const [exp, setExp] = useState(0);
  const [fixed, setFixed] = useState(true);
  const [running, setRunning] = useState(false);
  const [seen, setSeen] = useState(false);
  const [flat, setFlat] = useState(false);
  const [pinned, setPinned] = useState<Where>('all');
  const [marks, setMarks] = useState<ReturnType<Scene['marks']> | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [read, setRead] = useState<Readout>(() => readoutAt(0, true, 0));

  const moving = running && seen;

  useEffect(() => {
    let made: Scene;
    try { made = new Scene(canvas.current!); } catch { setFlat(true); return; }
    scene.current = made;
    made.onLost = () => { scene.current = null; setFlat(true); };
    const fit = new ResizeObserver(() => {
      const { clientWidth, clientHeight } = stage.current!;
      made.resize(clientWidth, clientHeight, Math.min(window.devicePixelRatio, 2));
      if (!made.frames) draw(0);
      setSize({ w: clientWidth, h: clientHeight });
      setMarks(made.marks());
    });
    fit.observe(stage.current!);
    return () => { fit.disconnect(); made.destroy(); scene.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const look = new IntersectionObserver(([e]) => {
      setSeen(e.isIntersecting);
      if (e.isIntersecting && !touched.current && !reduce) { touched.current = true; setRunning(true); }
    }, { threshold: 0.25 });
    look.observe(stage.current!);
    return () => look.disconnect();
  }, [reduce]);

  useEffect(() => { if (reduce) setRunning(false); }, [reduce]);

  // The clock for this check. When it runs out it moves on to the next on its own, so the
  // whole assessment plays through without a click; less motion shows the settled finding.
  useLayoutEffect(() => {
    const el = bars.current[exp]!;
    const fill = el.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: DUR, fill: 'forwards' });
    fill.pause();
    if (settled.current) fill.currentTime = DUR - 1;
    fill.onfinish = () => { if (!settled.current) setExp(i => (i + 1) % CHECKS.length); };
    clock.current = fill;
    draw(settled.current ? 1 : 0);
    return () => { fill.cancel(); clock.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exp, fixed]);

  useLayoutEffect(() => { if (moving) clock.current?.play(); else clock.current?.pause(); }, [moving, exp, fixed]);

  // Drawn only while it moves.
  useLayoutEffect(() => {
    if (!seen || flat) return;
    let frame = 0;
    const tick = () => {
      draw(Math.min(Number(clock.current?.currentTime ?? 0), DUR) / DUR);
      if (moving) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [moving, seen, flat, exp, fixed]);

  useEffect(() => { scene.current?.look(pinned); setMarks(scene.current?.marks() ?? null); }, [pinned]);

  function draw(t: number) {
    const { packets, count } = packetsAt(exp, fixed, t), s = stateAt(exp, fixed, t);
    scene.current?.draw({ packets, count, fixed: s.fixed, pulse: s.pulse, step: s.step });
    setRead(readoutAt(exp, fixed, t));
  }

  const reveal = () => stage.current!.scrollIntoView({ block: 'nearest', behavior: reduce ? 'instant' : 'smooth' });
  const pick = (i: number) => { touched.current = true; settled.current = reduce; setExp(i); setRunning(!reduce); reveal(); };
  const run = () => { touched.current = true; settled.current = false; setRunning(r => !r); };
  const flip = (next: boolean) => { touched.current = true; settled.current = reduce; setFixed(next); setRunning(!reduce); };

  // Point at a device to go to it; leave to come back; tap to pin.
  const peek = (w: Where) => { if (!reduce) scene.current?.look(w); };
  const leave = () => { scene.current?.look(pinned); };
  const toward = (w: Where) => setPinned(p => (p === w ? 'all' : w));

  const at = (m?: { x: number; y: number }) =>
    m && m.x > 2 && m.x < size.w - 2 && m.y > 0 && m.y < size.h ? { left: `${m.x}px`, top: `${m.y}px` } : { display: 'none' };
  const compact = size.w > 0 && size.w < 820;

  return (
    <div className="disp-box">
      <div className="disp-controls">
        <StepBar names={NAMES} step={exp} running={running} full={false} bar={(i, el) => { bars.current[i] = el; }} onStep={pick} onRun={run} />
        <div className="disp-switch" role="group" aria-label="Subnet fix">
          <span>Subnet</span>
          <button type="button" aria-pressed={!fixed} onClick={() => flip(false)}>Before</button>
          <button type="button" aria-pressed={fixed} onClick={() => flip(true)}>After</button>
        </div>
      </div>

      <div ref={stage} className="disp-stage" data-fixed={fixed || undefined} aria-hidden="true">
        {flat ? <img src="/projects/dual-isp-subnet-remediation/scene.webp" alt="" width={1440} height={470} /> : <canvas ref={canvas} />}
        {!flat && marks && (
          <div className="disp-marks">
            <button type="button" className="disp-mark" data-at={pinned === 'routerA' || undefined} style={at(marks.routerA)}
              onPointerEnter={() => peek('routerA')} onPointerLeave={leave} onFocus={() => peek('routerA')} onBlur={leave} onClick={() => toward('routerA')}>
              <b>Router A</b>{!compact && <span>192.168.0.1</span>}
            </button>
            <button type="button" className="disp-mark" data-clash={!fixed || undefined} data-at={pinned === 'routerB' || undefined} style={at(marks.routerB)}
              onPointerEnter={() => peek('routerB')} onPointerLeave={leave} onFocus={() => peek('routerB')} onBlur={leave} onClick={() => toward('routerB')}>
              <b>Router B</b>{!compact && <span>{fixed ? '192.168.20.1' : '192.168.0.1'}</span>}
            </button>
            <button type="button" className="disp-mark" data-at={pinned === 'nas' || undefined} style={at(marks.nas)}
              onPointerEnter={() => peek('nas')} onPointerLeave={leave} onFocus={() => peek('nas')} onBlur={leave} onClick={() => toward('nas')}>
              <b>NAS-01</b>{!compact && <span>{fixed ? '.2 · 20.2' : '.2 · .242'}</span>}
            </button>
          </div>
        )}
      </div>

      <div className="disp-read">
        <div className="disp-figure" data-good={read.good || undefined}>
          <strong>{read.value}</strong>
          <span>{read.metric}</span>
        </div>
        <div className="disp-say">
          <p aria-live={running ? 'off' : 'polite'}>{read.detail}</p>
        </div>
      </div>
    </div>
  );
}
