import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Search } from 'lucide-react';
import { toast } from 'sonner';
import { PROJECTS, splitTitle } from '@/lib/projects';
import { SKILL_GROUPS, countProjectsUsing } from '@/lib/skills';
import { BOOKS } from '@/lib/books';
import { VIDEOS } from '@/data/videos';
import { lockScroll } from '@/lib/scroll-lock';
import { useAuth } from '@/hooks/useAuth';
import { loginHref } from '@/lib/auth-redirect';
import { GITHUB_URL, LINKEDIN_URL } from '@/lib/profile';
import { isReducedMotion, setReducedMotion } from '@/lib/motion';

/* Search across the whole site: Ctrl/Cmd+K, or Search in the menu on a phone. */

interface Item { group: string; label: string; hint?: string; words?: string; act: () => void }
const GROUPS = ['Pages', 'Projects', 'Library', 'Skills', 'Settings and links'];

export function CommandPalette({ open, setOpen }: { open: boolean; setOpen: (o: boolean) => void }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { user, signOut } = useAuth();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null), list = useRef<HTMLDivElement>(null), dialog = useRef<HTMLDivElement>(null);

  const items = useMemo<Item[]>(() => {
    const go = (path: string) => () => navigate(path);
    const section = (id: string) => () => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' }); else navigate(id === 'home' ? '/' : `/#${id}`);
    };
    const out = (url: string) => () => { window.open(url, '_blank', 'noopener'); };
    const all: Item[] = [
      { group: 'Pages', label: 'Home', words: 'lab rack break network top', act: section('home') },
      { group: 'Pages', label: 'Work', words: 'projects portfolio', act: go('/work') },
      { group: 'Pages', label: 'Experience', words: 'about jobs education certifications journey', act: section('experience') },
      { group: 'Pages', label: 'Résumé', words: 'resume cv', act: go('/resume') },
      { group: 'Pages', label: 'Contact', words: 'email message hire linkedin', act: section('contact') },
      { group: 'Pages', label: 'Books', words: 'library read guides', act: go('/books') },
      { group: 'Pages', label: 'Videos', words: 'library youtube watch course', act: go('/videos') },
      { group: 'Pages', label: 'How an alert is handled', words: 'environment splunk active directory firewall', act: go('/environment') },
      ...PROJECTS.map(p => ({ group: 'Projects', label: splitTitle(p.title).name, hint: p.category, words: [p.title, ...p.tech, ...p.tags].join(' '), act: go(`/work/${p.id}`) })),
      ...BOOKS.map(b => ({ group: 'Library', label: b.title, hint: 'Book', words: b.subjects.join(' '), act: go(`/books/${b.slug}`) })),
      ...VIDEOS.map(v => ({ group: 'Library', label: v.title, hint: 'Video', words: v.topics.join(' '), act: go(`/videos/${v.slug}`) })),
      ...SKILL_GROUPS.flatMap(g => g.skills).flatMap(s => {
        const n = s.match ? countProjectsUsing(PROJECTS, s.match) : 0;
        return n ? [{ group: 'Skills', label: s.label, hint: `${n} project${n === 1 ? '' : 's'}`, act: go(`/work?skill=${encodeURIComponent(s.label)}`) }] : [];
      }),
      { group: 'Settings and links', label: isReducedMotion() ? 'Turn animation on' : 'Turn animation off', words: 'reduced motion accessibility', act: () => { const r = !isReducedMotion(); setReducedMotion(r); toast(r ? 'Animation is off' : 'Animation is on'); } },
      { group: 'Settings and links', label: 'Download résumé', hint: 'PDF', words: 'cv resume', act: () => { const a = document.createElement('a'); a.href = '/resume.pdf'; a.download = ''; a.click(); } },
      user
        ? { group: 'Settings and links', label: 'Sign out', words: 'account log out logout signout', act: () => { void signOut(); } }
        : { group: 'Settings and links', label: 'Sign in', words: 'account log in login signin', act: go(loginHref()) },
      { group: 'Settings and links', label: 'LinkedIn', words: 'contact message', act: out(LINKEDIN_URL) },
      { group: 'Settings and links', label: 'GitHub', words: 'code source', act: out(GITHUB_URL) },
    ];
    return all;
    // Rebuilt when it opens, so the animation row names the state it is in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigate, pathname, user, signOut, open]);

  const found = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const score = (i: Item) => (i.label.toLowerCase().includes(words[0] ?? '') ? 0 : 1);
    // Nothing typed: the pages and the projects, not every skill and setting.
    if (!words.length) return items.filter(i => i.group !== 'Skills' && i.group !== 'Library');
    return items.filter(i => { const t = `${i.label} ${i.hint ?? ''} ${i.words ?? ''}`.toLowerCase(); return words.every(w => t.includes(w)); })
      .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group) || score(a) - score(b));
  }, [items, query]);

  const run = useCallback((i: Item | undefined) => {
    if (!i) return;
    setOpen(false);
    // After the page has been let go of, so a scroll is not swallowed by the lock.
    window.setTimeout(i.act, 40);
  }, [setOpen]);

  useEffect(() => {
    if (!open) return;
    const before = document.activeElement as HTMLElement | null, unlock = lockScroll();
    setQuery('');
    setIndex(0);
    input.current?.focus();
    return () => { unlock(); before?.focus?.({ preventScroll: true }); };
  }, [open]);

  useEffect(() => setIndex(0), [query]);
  useEffect(() => { list.current?.querySelector(`[data-idx="${index}"]`)?.scrollIntoView({ block: 'nearest' }); }, [index]);

  if (!open) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') { e.preventDefault(); setOpen(false); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setIndex(i => Math.min(i + 1, found.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIndex(i => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); run(found[index]); }
    // One field and a list the arrows move through: Tab has nowhere to go.
    else if (e.key === 'Tab') { e.preventDefault(); input.current?.focus(); }
  };

  return (
    <div className="fixed inset-0 z-[100] flex justify-center px-3 pt-[8vh] animate-in fade-in duration-150 sm:pt-[14vh]" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-foreground/40" onClick={() => setOpen(false)} />
      <div ref={dialog} role="dialog" aria-modal="true" aria-label="Search the site" className="relative flex h-fit max-h-[min(560px,70dvh)] w-full max-w-[600px] flex-col overflow-hidden rounded-lg bg-popover">
        <div className="flex items-center gap-3 border-b border-border px-4">
          <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            ref={input}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search projects, books, videos and pages"
            aria-label="Search the site"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={found[index] ? `palette-${index}` : undefined}
            // It always has focus while the dialog is open; a ring round the
            // whole top of the dialog says nothing.
            className="h-14 min-w-0 flex-1 bg-transparent text-[17px] placeholder:text-muted-dim focus-visible:!outline-none"
          />
          <button type="button" tabIndex={-1} onClick={() => setOpen(false)} className="-mr-2 flex h-11 items-center px-2 text-[14px] text-muted-foreground hover:text-foreground">Close</button>
        </div>
        <div ref={list} id="palette-list" role="listbox" aria-label="Results" className="overflow-y-auto overscroll-contain pb-2">
          {!found.length && <p className="px-4 py-8 text-[15px] text-muted-foreground">Nothing matches “{query}”.</p>}
          {found.map((i, n) => (
            <div key={`${i.group}-${i.label}`} role="presentation">
              {found[n - 1]?.group !== i.group && <p className="px-4 pb-1 pt-4 text-[13.5px] font-semibold text-muted-dim" role="presentation">{i.group}</p>}
              <div
                id={`palette-${n}`}
                data-idx={n}
                role="option"
                aria-selected={n === index}
                onClick={() => run(i)}
                onMouseMove={() => { if (n !== index) setIndex(n); }}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-4 border-l-[3px] px-4 py-2 ${n === index ? 'border-signal bg-muted' : 'border-transparent'}`}
              >
                <span className="min-w-0 text-[16px] font-medium">{i.label}</span>
                {i.hint && <span className="shrink-0 text-[14px] text-muted-foreground">{i.hint}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
