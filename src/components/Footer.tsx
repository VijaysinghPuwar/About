import { Link, useLocation } from 'react-router-dom';
import { GITHUB_URL, LINKEDIN_URL, NAME } from '@/lib/profile';
import { isReaderPath } from '@/lib/routes';
import { setReducedMotion, useReducedMotion } from '@/lib/motion';

/** Who, where else, and the one setting the site has. */
export function Footer() {
  const { pathname } = useLocation();
  const still = useReducedMotion();
  if (isReaderPath(pathname)) return null;
  const link = 'inline-flex h-11 items-center hover:underline hover:underline-offset-4';
  return (
    <footer className="relative z-[3] border-t border-border-strong bg-background">
      <div className="page-gutter mx-auto flex max-w-[1600px] flex-col gap-x-8 py-4 text-[15px] sm:flex-row sm:items-center">
        <span className="py-2 text-muted-foreground sm:mr-auto">© {new Date().getFullYear()} {NAME}</span>
        <div className="flex flex-wrap gap-x-6">
          <a href={LINKEDIN_URL} target="_blank" rel="noopener noreferrer" className={link}>LinkedIn</a>
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className={link}>GitHub</a>
          <Link to="/environment" className={link}>How an alert is handled</Link>
          <button type="button" aria-pressed={still} onClick={() => setReducedMotion(!still)} className={link}>
            {still ? 'Turn animation on' : 'Turn animation off'}
          </button>
        </div>
      </div>
    </footer>
  );
}
