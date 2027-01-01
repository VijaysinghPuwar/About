import { useMemo, useRef } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useFilm } from '@/components/project/useFilm';

/** What is done in the film, and for how many seconds. */
const SCENES = [
  { name: 'Find a story', seconds: 6.2 },
  { name: 'Play it', seconds: 6.25 },
  { name: 'Look for the next one', seconds: 7.9 },
  { name: 'The first is still playing', seconds: 5.45 },
] as const;
const STARTS = SCENES.map((_, i) => SCENES.slice(0, i).reduce((sum, s) => sum + s.seconds, 0)), LENGTH = 25.8;

/** The app on a phone, filmed with its sound. The list is the film's bar: a line fills under each part of it. */
export function InUse() {
  const list = useRef<HTMLOListElement>(null);
  const starts = useMemo(() => [...STARTS], []);
  const { video, scene, playing, sound, state, start, toggleSound, togglePlay } = useFilm({ src: '/projects/webaudio/app.mp4', small: '/projects/webaudio/app.mp4', posterAt: 11, starts, length: LENGTH, tell: (now, part) => {
    list.current?.querySelectorAll('i').forEach((line, i) => { line.style.transform = `scaleX(${i < now ? 1 : i === now ? Math.min(1, part) : 0})`; });
  } });
  return (
    <div className="wa-use">
      <div>
        <h2 className="section-title">The sound stays with you</h2>
        <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.5] text-muted-foreground [text-wrap:pretty]">A listener can look around the site while a story plays, and it never stops. With the phone locked, the lock screen controls it.</p>
        <ol ref={list} className="mt-8">
          {SCENES.map((s, i) => (
            <li key={s.name}>
              <button type="button" onClick={() => void start(STARTS[i] + 0.05, sound)} aria-current={i === scene || undefined}>{s.name}<i aria-hidden="true" /></button>
            </li>
          ))}
        </ol>
        <div className="mt-7 flex gap-2">
          <button type="button" onClick={toggleSound} className="btn-signal inline-flex h-11 min-w-[168px] items-center justify-center gap-2 rounded-md px-4 text-[15px]">
            {sound ? <VolumeX className="h-[18px] w-[18px]" aria-hidden="true" /> : <Volume2 className="h-[18px] w-[18px]" aria-hidden="true" />} {sound ? 'Sound off' : 'Play with sound'}
          </button>
          <button type="button" onClick={togglePlay} aria-label={playing ? 'Pause the film' : 'Play the film'} className="btn-outline inline-flex h-11 w-11 items-center justify-center rounded-md">
            {playing ? <Pause className="h-[18px] w-[18px]" aria-hidden="true" /> : <Play className="h-[18px] w-[18px]" aria-hidden="true" />}
          </button>
        </div>
        <p role="status" className={state === 'idle' ? 'sr-only' : 'mt-3 text-[15px]'}>{state === 'loading' ? 'Loading the film' : state === 'failed' ? 'The film did not load. Press play to try again.' : ''}</p>
      </div>
      <video ref={video} poster="/projects/webaudio/app.webp" width={600} height={1298} preload="none" muted loop playsInline aria-label="The app on a phone: a story is found and played, and goes on playing while another is looked for" />
    </div>
  );
}
