import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/lib/motion';
import { CAMERA, VOICE, WORDS } from './demo';

const LAYERS = [
  { id: 'picture', name: 'Your picture', text: 'A photo, a drawing or a page of comic panels.' },
  { id: 'depth', name: 'Near and far', text: 'It works out what is close, so the front of the picture moves more than the back.' },
  { id: 'camera', name: 'The camera', text: 'Here it starts wide, then goes to what the boy is thinking.' },
  { id: 'words', name: 'The subtitle', text: 'The word being said turns gold.' },
  { id: 'voice', name: 'The voice', text: 'The picture stays for as long as this lasts: 3.6\u00a0seconds.' },
] as const;
type Layer = (typeof LAYERS)[number]['id'];

/** The scene plays over and over, with a rest at the end of each. */
const ROUND = 5200, AT = (seconds: number) => (seconds * 1000) / ROUND;

const BARS = VOICE.map((v, i) => `M${i + 0.5} ${50 - v * 0.46}V${50 + v * 0.46}`).join('');

/*
  One scene of the film, taken apart into what Spoonstill made it from. Five
  sheets in the browser's own 3D, no WebGL: nothing here is drawn per frame by
  the page, and it all stops when it is off the screen.
*/
export function Layers() {
  const reduce = useReducedMotion();
  const stage = useRef<HTMLDivElement>(null), rig = useRef<HTMLDivElement>(null);
  const [apart, setApart] = useState(false);
  const [picked, setPicked] = useState<Layer | null>(null);
  const turn = useRef({ x: -11, y: 33 });

  // It opens the first time it is looked at.
  useEffect(() => {
    if (reduce) return setApart(true);
    let wait = 0;
    const seen = new IntersectionObserver(([e]) => {
      window.clearTimeout(wait);
      if (e.isIntersecting) wait = window.setTimeout(() => { setApart(true); seen.disconnect(); }, 500);
    }, { threshold: 0.5 });
    seen.observe(stage.current!);
    return () => { window.clearTimeout(wait); seen.disconnect(); };
  }, [reduce]);

  // The camera, the lit word and the place in the voice, all on one clock.
  useEffect(() => {
    if (reduce) return;
    const el = stage.current!, find = (s: string) => el.querySelector<HTMLElement>(s)!;
    const round = { duration: ROUND, iterations: Infinity };
    const at = (c: (typeof CAMERA)[number]) => `translate(${(c.x - 0.5) * 100}%, ${(c.y - 0.5) * 100}%) scale(${c.size})`;
    const last = CAMERA[CAMERA.length - 1];
    const all = [
      find('.sp-view').animate([...CAMERA.map(c => ({ transform: at(c), offset: AT(c.t), easing: 'ease-in-out' })), { transform: at(last), offset: 1 }], round),
      find('.sp-now').animate([{ transform: 'translateX(0)', offset: 0 }, { transform: 'translateX(100%)', offset: AT(last.t) }, { transform: 'translateX(100%)', offset: 1 }], round),
      ...[...el.querySelectorAll('.sp-word')].map((w, i) => {
        const [from, to] = WORDS[i], end = i === WORDS.length - 1 ? 1 : AT(to);
        return w.animate([{ opacity: from ? 0 : 1, offset: 0 }, ...(from ? [{ opacity: 1, offset: AT(from) }] : []), ...(end < 1 ? [{ opacity: 0, offset: end }] : []), { opacity: end < 1 ? 0 : 1, offset: 1 }].map(k => ({ ...k, easing: 'step-end' })), round);
      }),
    ];
    all.forEach(a => a.pause());
    const seen = new IntersectionObserver(([e]) => all.forEach(a => (e.isIntersecting ? a.play() : a.pause())));
    seen.observe(el);
    return () => { seen.disconnect(); all.forEach(a => a.cancel()); };
  }, [reduce]);

  // Turned by hand. A swipe up or down still scrolls the page.
  useEffect(() => {
    const el = stage.current!, r = rig.current!;
    let from: { x: number; y: number; turn: { x: number; y: number } } | null = null;
    const down = (e: PointerEvent) => {
      if (e.button !== 0 || r.dataset.apart === undefined) return;
      from = { x: e.clientX, y: e.clientY, turn: { ...turn.current } };
      el.setPointerCapture(e.pointerId);
      el.dataset.held = '';
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      const t = turn.current;
      t.y = Math.max(-48, Math.min(48, from.turn.y + (e.clientX - from.x) * 0.3));
      if (e.pointerType === 'mouse') t.x = Math.max(-16, Math.min(4, from.turn.x - (e.clientY - from.y) * 0.2));
      r.style.setProperty('--turn-x', `${t.x}deg`);
      r.style.setProperty('--turn-y', `${t.y}deg`);
    };
    const up = () => { from = null; delete el.dataset.held; };
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    };
  }, []);

  const sheet = (id: Layer) => ({ className: `sp-sheet sp-${id}`, 'data-dim': (picked !== null && picked !== id) || undefined, 'data-picked': picked === id || undefined });
  const tag = (id: Layer) => <span className="sp-tag">{LAYERS.findIndex(l => l.id === id) + 1}</span>;

  return (
    <div className="grid gap-x-[4vw] gap-y-6 wide:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] wide:items-center">
      <div className="sp-box">
        <div ref={stage} className="sp-stage" aria-hidden="true">
          <div ref={rig} className="sp-rig" data-apart={apart || undefined}>
            <div {...sheet('depth')}><img src="/projects/spoonstill/depth.webp" alt="" width={560} height={315} loading="lazy" draggable={false} />{tag('depth')}</div>
            <div {...sheet('picture')}><img src="/projects/spoonstill/picture.webp" alt="" width={1120} height={630} loading="lazy" draggable={false} />{tag('picture')}</div>
            <div {...sheet('camera')}><div className="sp-view" />{tag('camera')}</div>
            <div {...sheet('words')}>
              <div className="sp-line">
                {WORDS.map(([, , left, top, width, height], i) => (
                  <i key={i} className="sp-word" style={{ clipPath: `inset(${top}% ${100 - left - width}% ${100 - top - height}% ${left}%)` }} />
                ))}
              </div>
              {tag('words')}
            </div>
            <div {...sheet('voice')}>
              <div className="sp-track">
                <svg viewBox={`0 0 ${VOICE.length} 100`} preserveAspectRatio="none"><path d={BARS} /></svg>
                <div className="sp-now" />
              </div>
              {tag('voice')}
            </div>
            <div className="sp-sheet sp-frame"><img src="/projects/spoonstill/frame.webp" alt="" width={1120} height={630} loading="lazy" draggable={false} /></div>
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
          <button type="button" onClick={() => { setApart(!apart); setPicked(null); }} className="btn-outline inline-flex h-11 items-center rounded-md px-4 text-[15px] font-semibold">
            {apart ? 'Put it together' : 'Take it apart'}
          </button>
          {apart && <span className="text-[15px] text-muted-foreground">Drag to turn it.</span>}
        </div>
      </div>

      <ol>
        {LAYERS.map((l, i) => (
          <li key={l.id} className="border-t border-border-strong last:border-b">
            <button type="button" aria-pressed={picked === l.id} onClick={() => { setApart(true); setPicked(picked === l.id ? null : l.id); }} className="group grid w-full grid-cols-[28px_minmax(0,1fr)] gap-x-3 py-3.5 text-left">
              <span className={`mt-0.5 inline-flex h-6 w-6 items-center justify-center rounded-[3px] text-[14px] font-bold ${picked === l.id ? 'bg-signal text-signal-ink' : 'bg-secondary'}`}>{i + 1}</span>
              <span>
                <span className="block text-[18px] font-semibold leading-snug group-hover:underline group-hover:decoration-signal group-hover:underline-offset-4">{l.name}</span>
                <span className="mt-0.5 block text-[16px] leading-[1.45] text-muted-foreground">{l.text}</span>
              </span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
