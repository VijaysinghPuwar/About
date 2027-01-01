import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StepBar } from '@/components/project/StepBar';
import { useReducedMotion } from '@/lib/motion';
import { Scene, type Where } from './scene';
import { EXPERIMENTS, NAMES, gateAt, packetsAt, readoutAt, type Readout } from './parts';
import '@/styles/iptables.css';

const DUR = 8200; // one pass of an experiment, in ms

/*
  The lab you can run. Pick one of the four attacks; turn the firewall off to watch it
  land, on to watch iptables stop it. The bar is the clock: the packets and the numbers
  are both read from where it is, so they cannot disagree, and pausing one pauses both.
  Point at a machine and the camera goes to it. The streams are the recorded run slowed
  down; the totals they climb to are the real counters.
*/
export function Firewall() {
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
  const [read, setRead] = useState<Readout>(() => readoutAt(EXPERIMENTS[0].id, true, 0));

  const id = EXPERIMENTS[exp].id, moving = running && seen;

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

  // The clock for this experiment. When it runs out it moves on to the next attack on its
  // own, so the whole thing plays through without a click; less motion shows the settled end.
  useLayoutEffect(() => {
    const el = bars.current[exp]!;
    const fill = el.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: DUR, fill: 'forwards' });
    fill.pause();
    if (settled.current) fill.currentTime = DUR - 1;
    fill.onfinish = () => { if (!settled.current) setExp(i => (i + 1) % EXPERIMENTS.length); };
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
    const { packets, count } = packetsAt(id, on, t), g = gateAt(id, on, t);
    scene.current?.draw({ packets, count, pane: g.pane, service: g.service });
    setRead(readoutAt(id, on, t));
  }

  const reveal = () => stage.current!.scrollIntoView({ block: 'nearest', behavior: reduce ? 'instant' : 'smooth' });
  const pick = (i: number) => { touched.current = true; settled.current = reduce; setExp(i); setRunning(!reduce); reveal(); };
  const run = () => { touched.current = true; settled.current = false; setRunning(r => !r); };
  const flip = (next: boolean) => { touched.current = true; settled.current = reduce; setOn(next); setRunning(!reduce); };

  // Point at a thing to go to it; leave to come back; tap to pin.
  const peek = (w: Where) => { if (!reduce) scene.current?.look(w); };
  const off = () => { scene.current?.look(pinned); };
  const toward = (w: Where) => setPinned(p => (p === w ? 'all' : w));

  // Off the stage (a machine behind the camera's edge when zoomed in) the label is hidden,
  // so it never floats over the words beside the scene.
  const at = (m?: { x: number; y: number }) =>
    m && m.x > 2 && m.x < size.w - 2 && m.y > 0 && m.y < size.h ? { left: `${m.x}px`, top: `${m.y}px` } : { display: 'none' };
  // On a narrow stage the three machines sit close together on screen, so the labels shed
  // their second line and keep only the name; the camera spreads them far enough apart.
  const compact = size.w > 0 && size.w < 820;

  return (
    <div className="ipt-box">
      <div className="ipt-controls">
        <StepBar names={NAMES} step={exp} running={running} full={false} bar={(i, el) => { bars.current[i] = el; }} onStep={pick} onRun={run} />
        <div className="ipt-switch" role="group" aria-label="Firewall">
          <span>Firewall</span>
          <button type="button" aria-pressed={!on} onClick={() => flip(false)}>Off</button>
          <button type="button" aria-pressed={on} onClick={() => flip(true)}>On</button>
        </div>
      </div>

      <div ref={stage} className="ipt-stage" data-on={on || undefined} aria-hidden="true">
        {flat ? <img src="/projects/iptables/bench.webp" alt="" width={1440} height={482} /> : <canvas ref={canvas} />}
        {!flat && marks && (
          <div className="ipt-marks">
            <button type="button" className="ipt-mark" data-at={pinned === 'attacker' || undefined} style={at(marks.attacker)}
              onPointerEnter={() => peek('attacker')} onPointerLeave={off} onFocus={() => peek('attacker')} onBlur={off} onClick={() => toward('attacker')}>
              <b>Attacker</b>{!compact && <span>Kali Linux</span>}
            </button>
            <button type="button" className="ipt-mark" data-at={pinned === 'gate' || undefined} style={at(marks.gate)}
              onPointerEnter={() => peek('gate')} onPointerLeave={off} onFocus={() => peek('gate')} onBlur={off} onClick={() => toward('gate')}>
              <b>Firewall</b>{!compact && <span>iptables</span>}
            </button>
            <button type="button" className="ipt-mark" data-at={pinned === 'defender' || undefined} style={at(marks.defender)}
              onPointerEnter={() => peek('defender')} onPointerLeave={off} onFocus={() => peek('defender')} onBlur={off} onClick={() => toward('defender')}>
              <b>Server</b>{!compact && <span>Ubuntu</span>}
            </button>
          </div>
        )}
      </div>

      <div className="ipt-read">
        <div className="ipt-figure" data-good={read.good || undefined}>
          <strong>{read.value}</strong>
          <span>{read.metric}</span>
        </div>
        <div className="ipt-say">
          <p aria-live={running ? 'off' : 'polite'}>{read.detail}</p>
        </div>
      </div>
    </div>
  );
}
