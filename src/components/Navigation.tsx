import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Settings } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useAuth } from '@/hooks/useAuth';
import { loginHref } from '@/lib/auth-redirect';
import { NAME } from '@/lib/profile';
import { isReaderPath } from '@/lib/routes';
import { lockScroll } from '@/lib/scroll-lock';
import { emitOpenPalette } from '@/lib/portfolio-events';

/*
  Five places and an account. The same words lead to the same places from
  every page; on the home page the first two are further down it.
*/
const LINKS = [
  { name: 'Work', to: '/work', section: 'projects', at: /^\/work/ },
  { name: 'About', to: '/#experience', section: 'experience', at: /^$/ },
  { name: 'Books', to: '/books', at: /^\/books/ },
  { name: 'Videos', to: '/videos', at: /^\/videos/ },
  { name: 'Résumé', to: '/resume', at: /^\/resume/ },
];

export function Navigation() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [top, setTop] = useState(true);
  const location = useLocation(), navigate = useNavigate();
  const { user, profile, loading, isAdmin, signOut } = useAuth();
  const home = location.pathname === '/';

  useEffect(() => {
    const onScroll = () => setTop(window.scrollY < 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // The open menu holds the page still and closes on Escape.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false); };
    window.addEventListener('keydown', onKey);
    const unlock = lockScroll();
    // It covers the page, so the page behind it is out of the keyboard's reach.
    const behind = document.querySelectorAll('main, footer');
    behind.forEach(e => e.toggleAttribute('inert', true));
    return () => { window.removeEventListener('keydown', onKey); unlock(); behind.forEach(e => e.removeAttribute('inert')); };
  }, [menuOpen]);

  useEffect(() => setMenuOpen(false), [location.pathname]);

  const go = useCallback((e: React.MouseEvent, section?: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    setMenuOpen(false);
    const el = section && document.getElementById(section);
    if (!el) return;
    e.preventDefault();
    // After the menu has let go of the page.
    requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth' }));
  }, []);

  // The reader has its own bar.
  if (isReaderPath(location.pathname)) return null;

  const initials = profile?.full_name
    ? profile.full_name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : user?.email?.[0]?.toUpperCase() || '?';
  // Not while a session is being restored, or it would flash for everyone who
  // is signed in, and not on the sign-in pages themselves.
  const offerSignIn = !user && !loading && !/^\/(login|auth\/)/.test(location.pathname);
  const bare = home && top && !menuOpen;

  return (
    <nav aria-label="Main" className={cn('fixed top-0 z-50 w-full transition-colors duration-200', bare ? 'bg-transparent' : 'bg-background')}>
      <div className="page-gutter mx-auto flex h-16 max-w-[1600px] items-center gap-2">
        {/* On the home page the name is already on the screen, at full size. */}
        <Link
          to="/"
          onClick={e => { if (home) { e.preventDefault(); setMenuOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }); } }}
          className={cn('-ml-1 flex h-11 shrink-0 items-center px-1 text-[15.5px] xs:text-[17px] font-bold tracking-[-0.02em] [font-stretch:118%]', bare && 'invisible')}
        >
          {NAME}
        </Link>

        <div className="ml-auto hidden items-center wide:flex">
          {LINKS.map(l => {
            const on = l.at.test(location.pathname);
            return (
              <Link key={l.name} to={l.to} onClick={e => go(e, home ? l.section : undefined)} aria-current={on ? 'page' : undefined} className="group flex h-11 items-center px-3.5 text-[16px] font-medium short:px-2 short:text-[15px]">
                <span className={cn('border-b-2 pb-0.5 transition-colors', on ? 'border-signal' : 'border-transparent group-hover:border-border-strong')}>{l.name}</span>
              </Link>
            );
          })}
        </div>

        <div className="ml-auto flex items-center gap-1 wide:ml-2">
          {offerSignIn && (
            <Link to={loginHref(location.pathname + location.search + location.hash)} onClick={() => setMenuOpen(false)} className="flex h-11 shrink-0 items-center px-2 text-[16px] font-medium xs:px-3 hover:underline hover:underline-offset-4 wide:-mr-3">
              <span className="border-b-2 border-transparent pb-0.5">Sign in</span>
            </Link>
          )}
          {!user && loading && <span className="h-11 w-11" aria-hidden="true" />}
          {user && (
            <DropdownMenu>
              <DropdownMenuTrigger aria-label="Account menu" className="hidden h-11 w-11 items-center justify-center rounded-full wide:flex">
                <Avatar className="h-9 w-9">
                  <AvatarImage src={profile?.avatar_url || undefined} alt="" />
                  <AvatarFallback className="bg-foreground text-[13px] font-semibold text-background">{initials}</AvatarFallback>
                </Avatar>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-52 bg-popover">
                <div className="px-3 py-2">
                  <p className="truncate text-[14px] font-semibold">{profile?.full_name || 'User'}</p>
                  <p className="truncate text-[13px] text-muted-foreground">{user.email}</p>
                </div>
                <DropdownMenuSeparator />
                {isAdmin && <DropdownMenuItem asChild><Link to="/admin" className="cursor-pointer"><Settings className="mr-2 h-4 w-4" /> Admin</Link></DropdownMenuItem>}
                <DropdownMenuItem onClick={() => void signOut()} className="cursor-pointer text-destructive"><LogOut className="mr-2 h-4 w-4" /> Sign out</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <button
            type="button"
            onClick={() => setMenuOpen(o => !o)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            className="-mr-2 flex h-11 items-center px-2 text-[16px] xs:-mr-3 xs:px-3 font-semibold wide:hidden"
          >
            <span className="border-b-2 border-transparent pb-0.5">{menuOpen ? 'Close' : 'Menu'}</span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <div id="mobile-menu" className="page-gutter flex h-[calc(100dvh-4rem)] flex-col overflow-y-auto bg-background pb-8 pt-4 wide:hidden">
          {LINKS.map(l => (
            <Link key={l.name} to={l.to} onClick={e => go(e, home ? l.section : undefined)} aria-current={l.at.test(location.pathname) ? 'page' : undefined} className="flex min-h-[60px] items-center text-[34px] font-bold leading-none tracking-[-0.03em] [font-stretch:120%] aria-[current=page]:underline aria-[current=page]:decoration-signal aria-[current=page]:underline-offset-8">
              {l.name}
            </Link>
          ))}
          <div className="mt-6 flex flex-col items-start border-t border-border-strong pt-4 text-[18px] font-medium">
            <Link to="/#contact" onClick={e => go(e, home ? 'contact' : undefined)} className="flex h-12 items-center">Contact</Link>
            <button type="button" onClick={() => { setMenuOpen(false); emitOpenPalette(); }} className="flex h-12 items-center">Search</button>
            {user && isAdmin && <Link to="/admin" className="flex h-12 items-center">Admin</Link>}
            {user && <button type="button" onClick={() => { setMenuOpen(false); void signOut().then(() => navigate('/')); }} className="flex h-12 items-center text-destructive">Sign out</button>}
          </div>
        </div>
      )}
    </nav>
  );
}
