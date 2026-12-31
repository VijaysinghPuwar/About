import { useCallback, useEffect, useRef, useState } from 'react';
import { isReducedMotion } from '@/lib/motion';

export const onPhone = () => Math.min(window.innerWidth, window.innerHeight) < 500;

/**
  The workings of a film: fetched whole, silent on its own when it is on screen, with sound when
  somebody asks. `tell` hears which scene it is in and how far through that is, on every frame.
*/
export function useFilm({ src, small, posterAt, starts, length, tell }: { src: string; small: string; posterAt: number; starts: number[]; length: number; tell: (scene: number, part: number) => void }) {
  const told = useRef(tell);
  useEffect(() => { told.current = tell; });
  const video = useRef<HTMLVideoElement>(null);
  const file = useRef<Promise<string> | null>(null), made = useRef(''), leaving = useRef(new AbortController());
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const [state, setState] = useState<'idle' | 'loading' | 'failed'>('idle');
  /** Set by the pause button, so that scrolling back does not start it again. */
  const stopped = useRef(false);

  /** The film in the player, fetched once. */
  const load = useCallback(async () => {
    file.current ??= (async () => {
      const r = await fetch(onPhone() ? small : src, { signal: leaving.current.signal });
      if (!r.ok) throw new Error(String(r.status));
      return URL.createObjectURL(await r.blob());
    })();
    try {
      const url = await file.current;
      if (made.current !== url && video.current) { made.current = url; video.current.src = url; }
      return true;
    } catch {
      file.current = null;
      return false;
    }
  }, [src, small]);

  const start = useCallback(async (at: number | null, withSound: boolean) => {
    const v = video.current!;
    stopped.current = false;
    setSound(withSound);
    v.loop = !withSound;
    const waiting = window.setTimeout(() => setState('loading'), 250);
    const ok = await load();
    window.clearTimeout(waiting);
    if (!video.current) return;
    setState(ok ? 'idle' : 'failed');
    if (!ok) setSound(false);
    if (!ok || stopped.current) return;
    v.muted = !withSound;
    if (at !== null) v.currentTime = at;
    // Refused when the film took so long to come that the press no longer
    // counts. It is here now, so the next press plays it.
    v.play().catch(() => {});
  }, [load]);

  useEffect(() => {
    const v = video.current!;
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    const seen = new IntersectionObserver(([e]) => {
      if (!v.muted) return;
      if (!e.isIntersecting) return v.pause();
      if (!stopped.current && !isReducedMotion() && !saver) void start(made.current ? null : posterAt, false);
    }, { threshold: 0.35 });
    seen.observe(v);
    if (leaving.current.signal.aborted) leaving.current = new AbortController();
    return () => {
      seen.disconnect();
      v.pause();
      leaving.current.abort();
      if (made.current) URL.revokeObjectURL(made.current);
      made.current = '';
      file.current = null;
    };
  }, [start, posterAt]);

  // The mark over the pictures, moved only while the film does.
  useEffect(() => {
    const v = video.current!;
    let frame = 0;
    const show = () => {
      const t = Math.min(v.currentTime, length);
      const now = starts.filter(s => s <= t + 0.02).length - 1;
      told.current(now, Math.max(0, t - starts[now]) / ((starts[now + 1] ?? length) - starts[now]));
      setScene(now);
    };
    const tick = () => { show(); frame = requestAnimationFrame(tick); };
    const on = () => { setPlaying(true); cancelAnimationFrame(frame); tick(); };
    const off = () => { setPlaying(false); cancelAnimationFrame(frame); show(); };
    // The browser's own player, over the whole screen, has a sound button too. With
    // sound it is played once: only the silent one goes round.
    const heard = () => { setSound(!v.muted); v.loop = v.muted; };
    v.addEventListener('play', on); v.addEventListener('pause', off); v.addEventListener('ended', off); v.addEventListener('seeked', show); v.addEventListener('volumechange', heard);
    return () => {
      cancelAnimationFrame(frame);
      v.removeEventListener('volumechange', heard);
      v.removeEventListener('play', on); v.removeEventListener('pause', off); v.removeEventListener('ended', off); v.removeEventListener('seeked', show);
    };
  }, [starts, length]);

  const toggleSound = () => {
    if (!sound) return void start(0, true);
    video.current!.muted = true;
    video.current!.loop = true;
    setSound(false);
  };
  const togglePlay = () => {
    const v = video.current!;
    if (!v.paused) { stopped.current = true; return v.pause(); }
    void start(!made.current ? posterAt : v.ended ? 0 : null, sound);
  };
  return { video, scene, playing, sound, state, made, start, toggleSound, togglePlay };
}
