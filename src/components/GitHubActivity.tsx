import { useEffect, useState } from 'react';
import { cn } from '@/lib/utils';

/*
  A one-line proof that the work is ongoing.

  Three most recently pushed public repositories, a thirty-day sparkline, and a
  link out. It is a strip rather than a panel on purpose: the page was already
  called cluttered, and "is this person still building" is a question worth one
  line, not a section.

  Everything here comes from GitHub's unauthenticated REST API, so there is no
  token in the bundle and nothing to leak. That has two consequences worth
  knowing. Private repositories never appear, and the visitor's own IP carries
  the rate limit of sixty requests an hour, which is why the answer is cached
  for six hours rather than fetched on every page view.

  The chart counts pushes, because that is what the public feed knows. The
  obvious thing to count would be commits, and the design this came from tried
  to take them from `payload.commits`, but the public events feed for this
  account returns PushEvent payloads carrying only `before`, `head`, `push_id`,
  `ref` and `repository_id`. There is no commit count in there to read.

  It used to ask a `github-activity` edge function first, for contribution
  counts that include private work. That function was never deployed, so every
  visit sent it a request and a preflight and got a 404 back before falling
  through to the feed. The site only shows public work now, and the public
  feed is the right source for it. Nothing here touches the site's own backend.
*/

const USER = 'VijaysinghPuwar';
const CACHE_KEY = 'vj-gh-activity-v4';
const TTL = 6 * 60 * 60 * 1000;
const DAYS = 30;


interface Repo {
  name: string;
  when: string;
  url: string;
}

/** One day of the chart. */
interface Day {
  date: string;
  count: number;
}

interface Activity {
  repos: Repo[];
  /** Oldest first. */
  days: Day[];
  total: number;
}

/**
 * Age only, at its shortest.
 *
 * This used to read "pushed 2d ago", which spends the words "pushed" and
 * "ago" three times over on a strip whose whole job is to be read at a glance.
 * The heading already says these are pushes, so a bare age next to a
 * repository name cannot mean anything else.
 */
function ago(iso: string): string {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 30) return `${days}d`;
  return `${Math.floor(days / 30)}mo`;
}

function dayKeys(): string[] {
  const out: string[] = [];
  for (let i = DAYS - 1; i >= 0; i--) {
    out.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
  }
  return out;
}

async function load(): Promise<Activity | null> {
  const [reposRes, eventsRes] = await Promise.all([
    fetch(`https://api.github.com/users/${USER}/repos?sort=pushed&per_page=4`),
    fetch(`https://api.github.com/users/${USER}/events/public?per_page=100`),
  ]);

  // A rate-limited or failed call renders nothing rather than a stale claim.
  if (!reposRes.ok) return null;

  const repoList = await reposRes.json();
  if (!Array.isArray(repoList) || repoList.length === 0) return null;

  // Not the repository that shares the account's name: it is the text of the
  // GitHub profile, and an edit to it is not work on anything.
  const repos: Repo[] = repoList
    .filter((r: { name: string }) => r.name !== USER)
    .slice(0, 3)
    .map((r: { name: string; pushed_at: string; html_url: string }) => ({
      name: r.name,
      when: ago(r.pushed_at),
      url: r.html_url,
    }));

  const keys = dayKeys();
  const index = new Map(keys.map((k, i) => [k, i]));
  const days: Day[] = keys.map(date => ({ date, count: 0 }));
  let total = 0;

  if (eventsRes.ok) {
    const events = await eventsRes.json();
    if (Array.isArray(events)) {
      for (const e of events) {
        if (e?.type !== 'PushEvent') continue;
        const i = index.get(String(e.created_at ?? '').slice(0, 10));
        if (i === undefined) continue;
        days[i].count += 1;
        total += 1;
      }
    }
  }

  return { repos, days, total };
}

/** A fresh answer from an earlier visit, read before the first render. */
function readCache(): Activity | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const cached = JSON.parse(raw);
    const v = cached?.v;
    const usable =
      v &&
      Array.isArray(v.repos) &&
      Array.isArray(v.days) &&
      typeof v.total === 'number' &&
      (v.days.length === 0 || typeof v.days[0] === 'object');
    return usable && Date.now() - cached.t < TTL ? v : null;
  } catch {
    // A locked-down profile throws on read; the network answers instead.
    return null;
  }
}

/** Holds the rows open while the first answer is on its way. */
const PENDING: Repo[] = [
  { name: ' ', when: '', url: '' },
  { name: ' ', when: '', url: '' },
  { name: ' ', when: '', url: '' },
];

/*
  The strip has a fixed shape at every width, and takes its place in the page
  before GitHub has answered.

  It used to render nothing until the data arrived and then appear, which on a
  first visit pushed everything below it down by 95px on a desktop and
  150px on a phone, a second or two after the page had settled. It also wrapped
  however the three repository names happened to fall, which left the total and
  the GitHub link stranded on a second row under nothing in particular.

  So the layout no longer depends on the data:

    - phone: the label and the total share a row; the repositories are a list
      beneath, one to a row, each name truncated if it has to be.
    - tablet: the same two rows, with the repositories set along the second.
    - desktop: one row, with two repositories. Names shrink before anything
      wraps.

  Until the answer lands the rows are held open by blanks and the data fades
  in over them. If GitHub never answers (rate limit, offline), the strip folds
  down to its label and a plain link: that is a small shift, but only for the
  visitor it failed for, and it makes no claim about activity it did not check.
*/
export function GitHubActivity() {
  // Read synchronously, so a returning visitor's first frame already has it.
  const [data, setData] = useState<Activity | null>(readCache);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (data) return;
    let live = true;

    load()
      .then(result => {
        if (!live) return;
        if (!result) { setFailed(true); return; }
        setData(result);
        try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), v: result }));
        } catch {
          /* Storage full or blocked: the strip still renders this visit. */
        }
      })
      .catch(() => {
        /* Offline, rate limited, or blocked. */
        if (live) setFailed(true);
      });

    return () => {
      live = false;
    };
    // Runs once: the cache either answered at mount or it did not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const profile = `https://github.com/${USER}`;
  const label = (
    <div className="flex min-w-0 items-center gap-2.5">
      <span aria-hidden="true" className="h-[7px] w-[7px] flex-none rounded-full bg-primary" />
      <span className="whitespace-nowrap font-mono text-[11px] tracking-[0.1em] text-muted-dim sm:text-[11.5px] sm:tracking-[0.14em]">
        RECENT PUSHES
      </span>
    </div>
  );

  if (failed) {
    return (
      <div className="page-gutter container mx-auto max-w-[1180px]">
        <div className="flex items-center justify-between gap-6 border-y border-border py-[18px]">
          {label}
          <a
            href={profile}
            target="_blank"
            rel="noopener noreferrer"
            className="tap-44 whitespace-nowrap font-mono text-[12.5px] text-muted-foreground transition-colors hover:text-primary"
          >
            github.com/{USER} ↗
          </a>
        </div>
      </div>
    );
  }

  const ready = data !== null;
  const repos = data?.repos ?? PENDING;
  const days = data?.days ?? [];
  const peak = Math.max(1, ...days.map(d => d.count));
  const reveal = cn('transition-opacity duration-300', ready ? 'opacity-100' : 'opacity-0');

  return (
    <div className="page-gutter container mx-auto max-w-[1180px]">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-1 border-y border-border py-[18px] sm:gap-y-2 wide:flex">
        <div className="col-start-1 row-start-1">{label}</div>

        <ul
          className={cn(
            'col-span-2 row-start-2 flex min-w-0 flex-col sm:flex-row sm:gap-6 wide:flex-1',
            reveal,
          )}
        >
          {repos.map((repo, i) => (
            <li
              key={ready ? repo.name : i}
              // Beside the chart there is room for two whole names. A third cut
              // all of them short.
              className={cn('min-w-0', i === 2 && 'wide:hidden')}
            >
              <a
                href={repo.url || profile}
                target="_blank"
                rel="noopener noreferrer"
                tabIndex={ready ? undefined : -1}
                className="flex items-baseline justify-between gap-2 py-1.5 font-mono text-[13px] text-foreground transition-colors hover:text-primary sm:justify-start sm:py-2 wide:py-0"
              >
                <span className="truncate">{repo.name}</span>
                <span className="flex-none text-[12px] text-muted-dim">{repo.when}</span>
              </a>
            </li>
          ))}
        </ul>

        {/* Thirty days, as one picture.

            Each bar used to be a link to that date on GitHub: thirty tab stops
            four pixels wide between the projects and the rest of the page, for
            a chart whose point is its outline. The count beside it is the
            link. Desktop only; on a phone the count says the same thing in a
            tenth of the width. */}
        <div
          role="img"
          aria-label={ready ? `Pushes per day over the last ${DAYS} days, ${data.total} in total` : 'Pushes per day'}
          className={cn('hidden h-6 flex-none items-end gap-[2px] wide:flex', reveal)}
        >
          {days.map(day => (
            <span
              key={day.date}
              className={cn('block w-[4px] rounded-[1px]', day.count ? 'bg-primary' : 'bg-border-strong')}
              style={{ height: day.count ? `${Math.max(4, Math.round((day.count / peak) * 19))}px` : '2px' }}
            />
          ))}
        </div>

        <a
          href={profile}
          target="_blank"
          rel="noopener noreferrer"
          tabIndex={ready ? undefined : -1}
          className={cn(
            'tap-44 col-start-2 row-start-1 flex-none whitespace-nowrap text-right font-mono text-[11.5px] text-muted-dim transition-colors hover:text-primary',
            reveal,
          )}
        >
          {ready ? `${data.total} pushes, ${DAYS}d` : ' '} ↗
        </a>
      </div>
    </div>
  );
}
