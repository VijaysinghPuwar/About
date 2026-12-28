import { Link } from 'react-router-dom';

/** The two shelves of the library: the one you are on is the page's title, the other is a link. */
export function LibraryTitle({ at }: { at: 'Books' | 'Videos' }) {
  const item = 'display text-[clamp(2.25rem,6vw,5rem)]';
  const other = (name: string, to: string) => <Link to={to} className={`${item} text-muted-dim/60 hover:text-foreground`}>{name}</Link>;
  return (
    <div className="flex flex-wrap items-baseline gap-x-[0.45em] gap-y-1 text-[clamp(2.25rem,6vw,5rem)]">
      {at === 'Books' ? <h1 className={item}>Books</h1> : other('Books', '/books')}
      {at === 'Videos' ? <h1 className={item}>Videos</h1> : other('Videos', '/videos')}
    </div>
  );
}
