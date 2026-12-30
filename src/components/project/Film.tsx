import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Maximize, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { isReducedMotion } from '@/lib/motion';

export interface Scene { seconds: number; picture: string; /** Read out. */ label: string; /** Shown under the picture. */ name: React.ReactNode }
interface FilmProps {
  src: string;
  /** For a phone. */
  small: string;
  poster: string;
  /** For a phone, when its film is not framed the same. */
  smallPoster?: string;
  /** The poster is the frame at this second, so the silent preview starts without a jump. */
  posterAt: number;
  label: string;
  scenes: readonly Scene[];
  silent?: boolean;
  /** How wide the shortest scene is where there is space, so that its name fits. */
  room?: number;
  children: React.ReactNode;
}

const onPhone = () => Math.min(window.innerWidth, window.innerHeight) < 500;

/*
  A film, and a strip of its scenes, each as wide as it is long, but never too
  narrow to press. It plays without
  sound when it is on screen, and with sound when somebody asks.

  It is fetched whole and played from memory. The site's host answers a request
  for part of a file with all of it: Safari will not play a video from such a
  server, and no browser can jump to a place it has not reached yet.
*/
export function Film({ src, small, poster, smallPoster, posterAt, label, scenes, silent, room = 44, children }: FilmProps) {
  const [starts, length] = useMemo(() => [scenes.map((_, i) => scenes.slice(0, i).reduce((sum, s) => sum + s.seconds, 0)), scenes.reduce((sum, s) => sum + s.seconds, 0)], [scenes]);
  const video = useRef<HTMLVideoElement>(null), marker = useRef<HTMLDivElement>(null), strip = useRef<HTMLOListElement>(null);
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
      const now = starts.filter(s => s <= t + 0.02).length - 1, tile = strip.current!.children[now] as HTMLElement;
      const part = Math.max(0, t - starts[now]) / (length - starts[now] - (now + 1 < starts.length ? length - starts[now + 1] : 0));
      marker.current!.style.transform = `translateX(${((tile.offsetLeft + tile.offsetWidth * part) / strip.current!.offsetWidth) * 100}%)`;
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
  // Only there does the browser's own player show: an iPhone brings its own.
  const fill = async () => {
    const v = video.current! as HTMLVideoElement & { webkitEnterFullscreen?: () => void };
    if (!made.current) await start(posterAt, sound);
    if (!v.requestFullscreen) return v.webkitEnterFullscreen?.();
    v.controls = true;
    v.addEventListener('fullscreenchange', function over() {
      if (document.fullscreenElement) return;
      v.controls = false;
      v.removeEventListener('fullscreenchange', over);
    });
    v.requestFullscreen().catch(() => { v.controls = false; });
  };

  return (
    <figure>
      <div className="relative overflow-hidden rounded-md bg-black">
        <video ref={video} className="block aspect-video w-full" poster={smallPoster && onPhone() ? smallPoster : poster} width={1280} height={720} preload="none" muted loop playsInline aria-label={label} />
        <p role="status" className={state === 'idle' ? 'sr-only' : 'absolute right-3 top-3 rounded-md bg-foreground px-3 py-1.5 text-[14px] text-background'}>
          {state === 'loading' ? 'Loading the film' : state === 'failed' ? 'The film did not load. Press play to try again.' : ''}
        </p>
      </div>

      <div className="relative mt-2">
        <ol ref={strip} className="grid gap-[3px]" style={{ gridTemplateColumns: scenes.map(s => `minmax(clamp(44px, ${(100 / scenes.length).toFixed(2)}% - 3px, ${room}px), ${s.seconds}fr)`).join(' ') }}>
          {scenes.map((s, i) => (
            <li key={s.picture}>
              <button type="button" onClick={() => void start(starts[i] + 0.05, sound)} aria-current={i === scene || undefined} aria-label={s.label} className="block w-full text-left">
                <img src={s.picture} alt="" width={400} height={224} className={`h-12 w-full rounded-[3px] object-cover transition-opacity sm:h-16 ${i === scene ? '' : 'opacity-55'}`} />
                <span className={`mt-1 block text-[12px] leading-tight tracking-[-0.02em] xs:text-[13px] xs:tracking-normal tabular-nums ${i === scene ? 'font-semibold' : 'text-muted-foreground'}`}>{s.name}</span>
              </button>
            </li>
          ))}
        </ol>
        <div className="pointer-events-none absolute inset-x-0 -top-1 h-14 overflow-hidden sm:h-[72px]" aria-hidden="true">
          <div ref={marker} className="h-full w-full border-l-[3px] border-signal" />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
        <div className="flex gap-2">
          {!silent && (
            <button type="button" onClick={toggleSound} className="btn-signal inline-flex h-11 min-w-[168px] items-center justify-center gap-2 rounded-md px-4 text-[15px]">
              {sound ? <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" /> : <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" />} {sound ? 'Sound off' : 'Play with sound'}
            </button>
          )}
          <button type="button" onClick={togglePlay} aria-label={playing ? 'Pause the film' : 'Play the film'} className="btn-outline inline-flex h-11 w-11 items-center justify-center rounded-md">
            {playing ? <Pause className="h-[18px] w-[18px]" aria-hidden="true" /> : <Play className="h-[18px] w-[18px]" aria-hidden="true" />}
          </button>
          <button type="button" onClick={fill} aria-label="Full screen" className="btn-outline inline-flex h-11 w-11 items-center justify-center rounded-md">
            <Maximize className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
        </div>
        <figcaption className="min-w-0 flex-1 basis-[300px] text-[16px] leading-[1.45] text-muted-foreground">{children}</figcaption>
      </div>
    </figure>
  );
}
