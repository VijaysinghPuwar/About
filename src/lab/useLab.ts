import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useReducedMotion } from '@/lib/motion';
import type { Lab, Shot } from './scene';
import type { PartId } from './network';
import type { Rect, ShotName, View } from './views';

/** Whether this browser can draw the room at all. */
function canDraw(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

export interface LabRefs {
  canvas: RefObject<HTMLCanvasElement>;
  tags: RefObject<HTMLDivElement>;
  /** The rectangles the camera has to fill, and the sections they belong to. */
  hero: RefObject<HTMLDivElement>;
  work: RefObject<HTMLDivElement>;
  contact: RefObject<HTMLDivElement>;
  track: RefObject<HTMLElement>;
  contactSection: RefObject<HTMLElement>;
}

/**
 * Joins the page to the drawing: loads it once the page has painted, tells it
 * where the page's rectangles are, and turns the scroll position into a shot.
 *
 * `ready` is false until the first frame is up, and for good in a browser that
 * cannot draw it. The page shows a still picture while it is.
 */
export function useLab(refs: LabRefs, screens: string[], broken: ReadonlySet<PartId>) {
  const [ready, setReady] = useState(false);
  const [step, setStep] = useState(0);
  const lab = useRef<Lab | null>(null);
  const still = useReducedMotion();
  const parts = useRef(broken);
  parts.current = broken;

  useEffect(() => {
    let gone = false, frame = 0, floor = 0;
    const el = (r: RefObject<HTMLElement>) => r.current;

    /* A rectangle where it rests: the hero's with the page at the top, the
       work stage's while its section is pinned, the contact one likewise. */
    const measure = () => {
      const l = lab.current, hero = el(refs.hero), work = el(refs.work), contact = el(refs.contact), cs = el(refs.contactSection);
      if (!l || !hero || !work || !contact || !cs) return;
      const y = window.scrollY, sticky = work.closest('[data-pin]')!.getBoundingClientRect();
      const at = (e: HTMLElement, dy: number): Rect => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top + dy, w: r.width, h: r.height }; };
      const c = cs.getBoundingClientRect(), end = Math.min(Math.max(c.top, c.bottom - window.innerHeight) + y, document.documentElement.scrollHeight - window.innerHeight);
      const rects: Record<View, Rect> = { hero: at(hero, y), work: at(work, -sticky.top), contact: at(contact, y - end) };
      floor = rects.contact.y + rects.contact.h;
      l.setRects(rects);
    };

    let was: Shot | null = null;
    const scroll = () => {
      frame = 0;
      const track = el(refs.track), cs = el(refs.contactSection);
      if (!track || !cs) return;
      const H = window.innerHeight, t = track.getBoundingClientRect(), c = cs.getBoundingClientRect();
      const pin = track.querySelector('[data-pin]')!.getBoundingClientRect().height;
      // Between the two sections the racks pass behind the words. The status row
      // goes as it leaves, and the project's words come as they arrive.
      const part = (v: number) => String(Math.min(1, Math.max(0, v)));
      track.style.setProperty('--in', part((0.42 - t.top / H) / 0.3));
      refs.hero.current?.closest('section')?.style.setProperty('--out', part((t.top / H - 0.8) / 0.14));
      // Four steps share the distance the pinned part travels.
      const steps = 4, walk = Math.max(1, t.height - pin), f = Math.min(Math.max(-t.top / walk, 0), 1) * (steps - 1);
      const active = Math.round(f);
      setStep(active);
      const l = lab.current;
      if (!l) return;
      let shot: Shot;
      if (c.top < H) shot = { from: 'contact', to: 'contact', t: 0 };
      else if (t.top > 0) {
        // From the opening view to the first drawer, over the hero's own height.
        // Where the opening is taller than the screen, it is read to its end first.
        const tall = t.top + window.scrollY || 1, p = Math.min(1, Math.max(0, 1 - t.top / tall)), start = Math.max(0.12, 1 - H / tall + 0.06);
        shot = { from: 'hero', to: 'work-0', t: Math.min(1, Math.max(0, (p - start) / (0.92 - start))) };
      } else {
        const i = Math.min(Math.floor(f), steps - 2), k = f - i;
        shot = { from: `work-${i}` as ShotName, to: `work-${i + 1}` as ShotName, t: Math.min(1, Math.max(0, (k - 0.28) / 0.44)) };
      }
      if (still) shot = { ...shot, from: shot.t > 0.5 ? shot.to : shot.from, to: shot.t > 0.5 ? shot.to : shot.from, t: 0 };
      // The experience section paints its own floor. While that is all there is
      // to see, nothing behind it is drawn.
      const covered = t.bottom <= 0 && c.top >= H;
      if (covered) l.stop(); else l.start();
      // The footer pushes the last view up when it reaches the floor, so it
      // comes up under his feet and not over them.
      const lift = Math.max(0, floor - c.bottom), move = lift > 0.5 ? `translateY(${-lift}px)` : '';
      for (const e of [refs.canvas.current, refs.tags.current]) if (e && e.style.transform !== move) e.style.transform = move;
      const jump = !was || (was.to === 'contact') !== (shot.to === 'contact') || still;
      l.setShot(shot, jump);
      was = shot;
    };
    const onScroll = () => { frame ||= requestAnimationFrame(scroll); };
    const onResize = () => { lab.current?.resize(); measure(); scroll(); };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize);
    const watch = new ResizeObserver(onResize);
    for (const r of [refs.hero, refs.work, refs.contact]) if (r.current) watch.observe(r.current);
    scroll();

    const load = async () => {
      if (gone || !canDraw() || !refs.canvas.current || !refs.tags.current) return;
      try {
        const { createLab } = await import('./scene');
        if (gone) return;
        const made = await createLab({ canvas: refs.canvas.current, tags: refs.tags.current, still, screens, onLost: () => { lab.current = null; setReady(false); } });
        if (gone) { made.dispose(); return; }
        lab.current = made;
        if (import.meta.env.DEV || location.hostname === 'localhost') (window as unknown as { __lab: Lab }).__lab = made;
        made.setBroken(parts.current);
        measure();
        scroll();
        made.warm();
        setReady(true);
      } catch {
        /* The page is complete without it; the still picture stays. */
      }
    };
    // After the first paint, and after whatever else the page is still doing.
    const idle = window.requestIdleCallback ? window.requestIdleCallback(() => void load(), { timeout: 600 }) : window.setTimeout(() => void load(), 200);

    return () => {
      gone = true;
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle as number); else clearTimeout(idle as number);
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      watch.disconnect();
      lab.current?.dispose();
      lab.current = null;
      setReady(false);
    };
    // The refs and the screens are fixed for the life of the page.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  useEffect(() => { lab.current?.setBroken(broken); }, [broken]);

  return { lab, ready, step, still, get: useCallback(() => lab.current, []) };
}
