import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StepBar } from '@/components/project/StepBar';
import { useReducedMotion } from '@/lib/motion';
import { Scene, type Where } from './scene';
import { DETECTIONS, NAMES, boardAt, eventsAt, readoutAt, type Readout } from './parts';
import '@/styles/winseckit.css';

const DUR = 8200; // one pass of a detection, in ms

/*
  The detector you can run. A six-step intrusion plays on the Windows host on its own;
  turn monitoring off to watch each step slip by unseen, on to watch WinSecKit catch it
  and flag it with its MITRE ATT&CK technique. The bar is the clock: the events and the
  words are both read from where it is, so they cannot disagree, and pausing one pauses
  both. Point at a machine and the camera goes to it.
*/
export function Detect() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const bars = useRef<(HTMLElement | null)[]>([]);
  const scene = useRef<Scene | null>(null), clock = useRef<Animation | null>(null), touched = useRef(false);
  const settled = useRef(reduce);

  const [exp, setExp] = useState(0);
  const [on, setOn] = useState(true);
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

  // The clock for this detection. When it runs out it moves on to the next step on its
  // own, so the whole intrusion plays through without a click; less motion shows the end.
  useLayoutEffect(() => {
    const el = bars.current[exp]!;
    const fill = el.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: DUR, fill: 'forwards' });
    fill.pause();
    if (settled.current) fill.currentTime = DUR - 1;
    fill.onfinish = () => { if (!settled.current) setExp(i => (i + 1) % DETECTIONS.length); };
    clock.current = fill;
    draw(settled.current ? 1 : 0);
    return () => { fill.cancel(); clock.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exp, on]);

  useLayoutEffect(() => { if (moving) clock.current?.play(); else clock.current?.pause(); }, [moving, exp, on]);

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
  }, [moving, seen, flat, exp, on]);

  useEffect(() => { scene.current?.look(pinned); setMarks(scene.current?.marks() ?? null); }, [pinned]);

  function draw(t: number) {
    const { events, count } = eventsAt(exp, on, t), b = boardAt(exp, on, t);
    scene.current?.draw({ events, count, scan: b.scan, rows: b.rows });
    setRead(readoutAt(exp, on, t));
  }

  const reveal = () => stage.current!.scrollIntoView({ block: 'nearest', behavior: reduce ? 'instant' : 'smooth' });
  const pick = (i: number) => { touched.current = true; settled.current = reduce; setExp(i); setRunning(!reduce); reveal(); };
  const run = () => { touched.current = true; settled.current = false; setRunning(r => !r); };
  const flip = (next: boolean) => { touched.current = true; settled.current = reduce; setOn(next); setRunning(!reduce); };

  // Point at a thing to go to it; leave to come back; tap to pin.
  const peek = (w: Where) => { if (!reduce) scene.current?.look(w); };
  const leave = () => { scene.current?.look(pinned); };
  const toward = (w: Where) => setPinned(p => (p === w ? 'all' : w));

  const at = (m?: { x: number; y: number }) =>
    m && m.x > 2 && m.x < size.w - 2 && m.y > 0 && m.y < size.h ? { left: `${m.x}px`, top: `${m.y}px` } : { display: 'none' };
  const compact = size.w > 0 && size.w < 820;

  return (
    <div className="wsk-box">
      <div className="wsk-controls">
        <StepBar names={NAMES} step={exp} running={running} full={false} bar={(i, el) => { bars.current[i] = el; }} onStep={pick} onRun={run} />
        <div className="wsk-switch" role="group" aria-label="Monitoring">
          <span>Monitoring</span>
          <button type="button" aria-pressed={!on} onClick={() => flip(false)}>Off</button>
          <button type="button" aria-pressed={on} onClick={() => flip(true)}>On</button>
        </div>
      </div>

      <div ref={stage} className="wsk-stage" data-on={on || undefined} aria-hidden="true">
        {flat ? <img src="/projects/automating-infosec/bench.webp" alt="" width={1440} height={470} /> : <canvas ref={canvas} />}
        {!flat && marks && (
          <div className="wsk-marks">
            <button type="button" className="wsk-mark" data-at={pinned === 'host' || undefined} style={at(marks.host)}
              onPointerEnter={() => peek('host')} onPointerLeave={leave} onFocus={() => peek('host')} onBlur={leave} onClick={() => toward('host')}>
              <b>Host</b>{!compact && <span>Windows 11</span>}
            </button>
            <button type="button" className="wsk-mark" data-at={pinned === 'scanner' || undefined} style={at(marks.scanner)}
              onPointerEnter={() => peek('scanner')} onPointerLeave={leave} onFocus={() => peek('scanner')} onBlur={leave} onClick={() => toward('scanner')}>
              <b>WinSecKit</b>{!compact && <span>PowerShell</span>}
            </button>
            <button type="button" className="wsk-mark" data-at={pinned === 'board' || undefined} style={at(marks.board)}
              onPointerEnter={() => peek('board')} onPointerLeave={leave} onFocus={() => peek('board')} onBlur={leave} onClick={() => toward('board')}>
              <b>Report</b>{!compact && <span>HTML</span>}
            </button>
          </div>
        )}
      </div>

      <div className="wsk-read">
        <div className="wsk-figure" data-good={read.good || undefined}>
          <strong>{read.value}</strong>
          <span>{read.metric}</span>
        </div>
        <div className="wsk-say">
          <p aria-live={running ? 'off' : 'polite'}>{read.detail}</p>
        </div>
      </div>
    </div>
  );
}
