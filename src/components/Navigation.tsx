import { useState, useEffect, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { LogOut, Settings } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { ThemeToggle } from '@/components/ThemeToggle';
import { LogoIcon } from '@/components/LogoIcon';
import { loginHref } from '@/lib/auth-redirect';
import { isReaderPath } from '@/lib/routes';
import { lockScroll } from '@/lib/scroll-lock';
import { emitOpenPalette } from '@/lib/portfolio-events';

// Order mirrors the page: work first, then the record, then supporting detail.
const sections = [
  { name: 'Work', id: 'projects' },
  { name: 'Journey', id: 'experience' },
  { name: 'Capabilities', id: 'skills' },
  { name: 'Contact', id: 'contact' },
];

/** Distance the fixed bar covers, so a scrolled-to heading clears it. */
const BAR_HEIGHT = 72;

/** One link in the desktop bar. Closer together below 1080px, where the full
    spacing and an account control do not both fit beside the name. */
const BAR_LINK = 'relative flex h-11 items-center px-[9px] text-[14px] transition-colors min-[1080px]:px-[13px]';

export function Navigation() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const location = useLocation();
  const { user, profile, loading, isAdmin, signOut } = useAuth();
  const isHomePage = location.pathname === '/';
  const onBooks = location.pathname.startsWith('/books');
  const onVideos = location.pathname.startsWith('/videos');
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Which section sits in the band just above the middle of the viewport.
  //
  // The hero is watched too, though it has no link of its own. Without it
  // nothing ever cleared the highlight: scroll down to Capabilities and back to
  // the top, and the bar went on underlining Capabilities over the hero.
  useEffect(() => {
    if (!isHomePage) return;
    const observers: IntersectionObserver[] = [];
    [{ id: 'home' }, ...sections].forEach(({ id }) => {
      const el = document.getElementById(id);
      if (!el) return;
      const obs = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) setActiveSection(id);
        },
        { rootMargin: '-40% 0px -55% 0px' }
      );
      obs.observe(el);
      observers.push(obs);
    });
    return () => observers.forEach(o => o.disconnect());
  }, [isHomePage]);

  /**
   * The open menu holds the page still and closes on Escape.
   *
   * `scrollbar-gutter: stable` in `index.css` reserves the scrollbar's width,
   * so the lock does not shift the layout on a platform whose scrollbars take
   * up room. See `lockScroll` for why the lock is not on `body`.
   */
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    const unlock = lockScroll();
    return () => {
      window.removeEventListener('keydown', onKey);
      unlock();
    };
  }, [menuOpen]);

  /** A route change must never leave the panel open over the new page. */
  useEffect(() => setMenuOpen(false), [location.pathname]);

  const scrollTo = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      const top = el.getBoundingClientRect().top + window.scrollY - BAR_HEIGHT;
      window.scrollTo({ top, behavior: 'smooth' });
    } else if (id === 'home') {
      // The logo off the home page: it used to do nothing at all here.
      navigate('/');
    }
    setMenuOpen(false);
  }, [navigate]);

  const handleSignOut = async () => {
    await signOut();
    setMenuOpen(false);
  };

  // The reader has its own bar. Hooks above this line still run, so the
  // listeners stay balanced when the reader is entered and left.
  if (isReaderPath(location.pathname)) return null;

  const userInitials = profile?.full_name
    ? profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || '?';

  // Not while a stored session is being restored, or everyone who is signed in
  // would see "Sign in" for a moment on every page; and not on the sign-in
  // pages, where it would lead to the page it is on.
  const offerSignIn = !user && !loading && !/^\/(login|auth\/)/.test(location.pathname);
  // A link and nothing more: the auth client is loaded by the page it opens.
  const signIn = (className: string) => (
    <Link
      to={loginHref(location.pathname + location.search + location.hash)}
      onClick={() => setMenuOpen(false)}
      className={cn('flex h-11 shrink-0 items-center px-[13px] text-[14px] font-medium text-foreground transition-colors hover:text-primary', className)}
    >
      Sign in
    </Link>
  );

  return (
    // Solid on scroll rather than translucent-with-blur: the rule grid behind
    // the hero was showing through the bar and vibrating against the nav text.
    // The open menu takes the solid treatment too, so the panel and the bar it
    // hangs from read as one surface.
    <nav className={cn(
      'fixed top-0 z-50 w-full border-b transition-colors duration-200',
      scrolled || menuOpen ? 'border-border bg-background' : 'border-transparent bg-transparent'
    )}>
      <div className="page-gutter container mx-auto flex h-16 max-w-[1180px] items-center gap-3 wide:gap-6">
        <button
          onClick={() => scrollTo('home')}
          className="flex h-11 shrink-0 items-center"
        >
          <LogoIcon size={26} withName />
          {/* Added to the visible name rather than replacing it with a label,
              so the button answers to the words printed on it. */}
          <span className="sr-only">{isHomePage ? ', back to top' : ', home page'}</span>
        </button>

        {/* Desktop and tablet.

            The section links and the résumé button used to part company here:
            links appeared at `md`, the résumé only at `lg`. A tablet therefore
            got a navigation bar with no way to take the document away, which
            is the one thing a recruiter on an iPad is there to do. Both now
            appear together. */}
        <div className="ml-auto hidden items-center gap-px wide:flex">
          {isHomePage ? (
            sections.map((item) => (
              <button
                key={item.id}
                onClick={() => scrollTo(item.id)}
                aria-current={activeSection === item.id ? 'true' : undefined}
                className={cn(
                  BAR_LINK,
                  activeSection === item.id
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {item.name}
                {activeSection === item.id && (
                  <span className="absolute inset-x-[9px] bottom-[13px] h-px bg-primary min-[1080px]:inset-x-[13px]" />
                )}
              </button>
            ))
          ) : (
            <Link to="/" className={cn(BAR_LINK, 'text-muted-foreground hover:text-foreground')}>
              ← Back home
            </Link>
          )}

          {/* A page, not a section, so it is a link rather than a scroll. */}
          <Link
            to="/books"
            aria-current={onBooks ? 'page' : undefined}
            className={cn(
              BAR_LINK,
              onBooks ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Books
            {onBooks && <span className="absolute inset-x-[9px] bottom-[13px] h-px bg-primary min-[1080px]:inset-x-[13px]" />}
          </Link>

          <Link
            to="/videos"
            aria-current={onVideos ? 'page' : undefined}
            className={cn(
              BAR_LINK,
              onVideos ? 'text-foreground' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            Videos
            {onVideos && <span className="absolute inset-x-[9px] bottom-[13px] h-px bg-primary min-[1080px]:inset-x-[13px]" />}
          </Link>

          <a
            href="/resume.pdf"
            download
            className="btn-outline ml-3.5 inline-flex h-[34px] items-center gap-2 rounded-md px-[15px] text-[13.5px] font-medium"
          >
            Résumé <span className="hidden font-mono text-[11px] text-muted-dim min-[1080px]:inline">PDF</span>
          </a>

          <div className="ml-2.5">
            <ThemeToggle />
          </div>

          {/* The account's place in the bar: "Sign in", or the avatar it turns
              into. Between the two, while a session is being restored, the
              avatar's width is held so the links do not move when it comes. */}
          {offerSignIn && signIn('-mr-[13px] ml-1')}
          {!user && loading && <span className="ml-1.5 h-8 w-8" aria-hidden="true" />}
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="ml-1.5 h-8 w-8 rounded-full p-0">
                  <Avatar className="h-8 w-8 border border-border">
                    <AvatarImage src={profile?.avatar_url || undefined} alt="" />
                    <AvatarFallback className="bg-muted text-xs">{userInitials}</AvatarFallback>
                  </Avatar>
                  <span className="sr-only"> account menu</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48 border-border bg-card">
                <div className="px-3 py-2">
                  <p className="truncate text-sm font-medium">{profile?.full_name || 'User'}</p>
                  <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
                </div>
                <DropdownMenuSeparator />
                {isAdmin && (
                  <DropdownMenuItem asChild>
                    <Link to="/admin" className="cursor-pointer">
                      <Settings className="mr-2 h-4 w-4" /> Admin
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={handleSignOut} className="cursor-pointer text-destructive">
                  <LogOut className="mr-2 h-4 w-4" /> Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>

        {/* Mobile. The mode switch is in the menu, where there is room to
            name both modes; see ThemeToggle. */}
        <div className="ml-auto flex items-center gap-1 wide:hidden">
          {offerSignIn && signIn('px-[9px]')}
          <button
            type="button"
            onClick={() => setMenuOpen(o => !o)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-border bg-card"
          >
            {/* Three rules rather than a glyph, so the closed and open states
                are the same object rotated instead of two different icons. */}
            <span className="flex w-[15px] flex-col gap-[3px]" aria-hidden="true">
              <span className={cn('h-px w-full bg-foreground transition-transform duration-200', menuOpen && 'translate-y-1 rotate-45')} />
              <span className={cn('h-px w-full bg-foreground transition-opacity duration-200', menuOpen && 'opacity-0')} />
              <span className={cn('h-px w-full bg-foreground transition-transform duration-200', menuOpen && '-translate-y-1 -rotate-45')} />
            </span>
          </button>
        </div>
      </div>

      {/* The panel drops inline from the bar rather than sliding in from the
          right. A slide-in sheet is a second surface with its own scroll and
          its own close affordance; this is the same bar, longer, and the
          résumé download the old mobile menu never offered at all. */}
      {/* Everything under the open menu. It dims the page, takes the taps that
          would otherwise have gone through to it (one below the panel used to
          open whatever card was there, with the menu still showing), and
          closes the menu, which is what a tap outside a menu is for. Behind
          the panel in the bar's own stacking context, so the panel is not
          dimmed with the page. */}
      {menuOpen && (
        <div
          aria-hidden="true"
          onClick={() => setMenuOpen(false)}
          className="fixed inset-0 top-16 -z-10 bg-background/70 wide:hidden"
        />
      )}

      {menuOpen && (
        <div
          id="mobile-menu"
          // One rule above. The bar's own bottom border closes the panel; a
          // second one here drew a doubled line under it.
          className="page-gutter flex max-h-[calc(100dvh-4rem)] flex-col overflow-y-auto border-t border-border bg-background pb-4 pt-1.5 wide:hidden"
        >
          {isHomePage ? (
            sections.map((item, i) => (
              <button
                key={item.id}
                onClick={() => scrollTo(item.id)}
                className={cn(
                  'flex h-12 items-center text-left text-[15px] transition-colors',
                  i < sections.length - 1 && 'border-b border-border',
                  activeSection === item.id ? 'text-primary' : 'text-foreground'
                )}
              >
                {item.name}
              </button>
            ))
          ) : (
            <Link to="/" className="flex h-12 items-center border-b border-border text-[15px] text-foreground">
              ← Back home
            </Link>
          )}

          <Link
            to="/books"
            aria-current={onBooks ? 'page' : undefined}
            className={cn(
              'flex h-12 items-center border-t border-border text-[15px] transition-colors',
              !isHomePage && 'border-t-0',
              onBooks ? 'text-primary' : 'text-foreground'
            )}
          >
            Books
          </Link>

          <Link
            to="/videos"
            aria-current={onVideos ? 'page' : undefined}
            className={cn(
              'flex h-12 items-center border-t border-border text-[15px] transition-colors',
              onVideos ? 'text-primary' : 'text-foreground'
            )}
          >
            Videos
          </Link>

          <div className="flex h-14 items-center justify-between gap-4 border-t border-border">
            <span className="text-[15px] text-foreground">Mode</span>
            <ThemeToggle className="h-10 w-[200px]" onToggle={() => setMenuOpen(false)} />
          </div>

          {/* The command palette opens on a key chord, so on a phone this row
              is the only way in. It is also where the sound and motion
              settings live. */}
          <button
            type="button"
            onClick={() => { setMenuOpen(false); emitOpenPalette(); }}
            className="flex h-12 items-center justify-between gap-4 border-t border-border text-left text-[15px] text-foreground"
          >
            Search
            <span className="font-mono text-[11px] text-muted-dim">projects · sound · motion</span>
          </button>

          <div className="mt-3.5 grid flex-none grid-cols-2 gap-2.5">
            <Link
              to="/resume"
              className="flex h-[46px] items-center justify-center rounded-md bg-primary text-[15px] font-semibold text-primary-foreground"
            >
              Read résumé
            </Link>
            <a
              href="/resume.pdf"
              download
              onClick={() => setMenuOpen(false)}
              className="btn-outline flex h-[46px] items-center justify-center gap-2 rounded-md text-[15px] font-medium"
            >
              Download <span className="font-mono text-[11px] text-muted-dim">PDF</span>
            </a>
          </div>

          {user && (
            <div className="mt-3.5 flex flex-col gap-1 border-t border-border pt-3">
              {isAdmin && (
                <Link
                  to="/admin"
                  onClick={() => setMenuOpen(false)}
                  className="flex h-11 items-center text-[14px] text-muted-foreground"
                >
                  <Settings className="mr-2 h-4 w-4" /> Admin
                </Link>
              )}
              <button
                onClick={handleSignOut}
                className="flex h-11 items-center text-left text-[14px] text-destructive"
              >
                <LogOut className="mr-2 h-4 w-4" /> Sign out
              </button>
            </div>
          )}
        </div>
      )}
    </nav>
  );
}
