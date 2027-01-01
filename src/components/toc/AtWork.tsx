import { useMemo, useRef, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { onPhone, useFilm } from '@/components/project/useFilm';

export interface Part { name: string; says?: string; seconds: number }
interface Film { src: string; poster: string; width: number; height: number }

/** A film of the app, and its parts: a line fills under each while it runs, and pressing one goes there. */
export function AtWork({ film, small, parts, posterAt, label, className = '' }: { film: Film; small: Film; parts: readonly Part[]; posterAt: number; label: string; className?: string }) {
  const list = useRef<HTMLOListElement>(null), [phone] = useState(onPhone), it = phone ? small : film;
  const starts = useMemo(() => parts.map((_, i) => parts.slice(0, i).reduce((sum, p) => sum + p.seconds, 0)), [parts]), length = useMemo(() => parts.reduce((sum, p) => sum + p.seconds, 0), [parts]);
  const { video, scene, playing, state, start, togglePlay } = useFilm({ src: film.src, small: small.src, posterAt, starts, length, tell: (now, part) => {
    list.current?.querySelectorAll('i').forEach((line, i) => { line.style.transform = `scaleX(${i < now ? 1 : i === now ? Math.min(1, part) : 0})`; });
  } });
  return (
    <div className={`toc-film ${className}`} data-phone={phone || undefined}>
      <video ref={video} poster={it.poster} width={it.width} height={it.height} preload="none" muted loop playsInline aria-label={label} />
      <div className="toc-parts">
        <button type="button" onClick={togglePlay} aria-label={playing ? 'Pause the film' : 'Play the film'} className="btn-outline">
          {playing ? <Pause className="h-[18px] w-[18px]" aria-hidden="true" /> : <Play className="h-[18px] w-[18px]" aria-hidden="true" />}
        </button>
        <ol ref={list}>
          {parts.map((p, i) => (
            <li key={p.name}>
              <button type="button" aria-label={p.name} onClick={() => void start(starts[i] + 0.05, false)} aria-current={i === scene || undefined}><span>{p.name}</span><i aria-hidden="true" /></button>
              {p.says && <p>{p.says}</p>}
            </li>
          ))}
        </ol>
        {/* On a narrow screen the parts are only their lines, and this says which one is running: all of them, on top of each other, so that nothing below moves. */}
        <div className="toc-now" aria-hidden="true">{parts.map((p, i) => <p key={p.name} data-on={i === scene || undefined}><b>{p.name}</b> {p.says}</p>)}</div>
        <p role="status" className={state === 'idle' ? 'sr-only' : 'toc-small'}>{state === 'loading' ? 'Loading the film' : state === 'failed' ? 'The film did not load. Press play to try again.' : ''}</p>
      </div>
    </div>
  );
}
