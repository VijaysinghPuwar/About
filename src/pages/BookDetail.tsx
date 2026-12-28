import { PageHead } from '@/components/PageHead';
import { Link, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { BookCover } from '@/components/books/BookCover';
import { ChapterList } from '@/components/books/ChapterList';
import { useAuth } from '@/hooks/useAuth';
import { loginHref } from '@/lib/auth-redirect';
import {
  chapterLabel,
  chapterUrl,
  formatPercent,
  getBook,
  timeAgo,
} from '@/lib/books';
import { READ_THRESHOLD, resetBookProgress, useReadingProgress } from '@/lib/reading-progress';
import '@/styles/books.css';

/*
  One book: the cover, what it is, how long it is, and the contents.

  Public, so a link to a book can be shared and indexed. The reading itself
  is behind sign-in; every "read" action here routes through /login with the
  chapter as `next`, so signing in lands the reader on the page they asked for.
*/

export default function BookDetail() {
  const { slug } = useParams();
  const book = getBook(slug);
  const { user } = useAuth();
  const { books } = useReadingProgress();

  if (!book) return <BookNotFound />;

  const progress = books[book.slug];
  const current = progress ? book.chapters.find(c => c.id === progress.chapterId) : undefined;
  const target = current ? chapterUrl(book.slug, current.id) : chapterUrl(book.slug, book.chapters[0].id);
  const go = (path: string) => (user ? path : loginHref(path));
  const readCount = progress
    ? book.chapters.filter(c => (progress.chapters[c.id]?.p ?? 0) >= READ_THRESHOLD).length
    : 0;
  const published = formatPublished(book.date);
  const parts = new Set(book.chapters.map(c => c.part).filter(p => p && p !== 'Appendices')).size;

  const facts = [
    `${book.chapters.length} chapters`,
    parts ? `${parts} parts` : null,
    `${book.words.toLocaleString('en-US')} words`,
    published,
  ].filter(Boolean).join(' · ');

  return (
    <div className="min-h-[100dvh]">
      <PageHead
        title={`${book.title} | Books`}
        path={`/books/${book.slug}`}
        description={book.description ?? undefined}
        type="book"
      />

      <div className="page-gutter mx-auto max-w-[1600px] pb-24 pt-24 sm:pt-28">
        <Link
          to="/books"
          className="-ml-2 inline-flex h-11 items-center gap-1 rounded-md px-2 text-[14px] text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" /> Books
        </Link>

        <div className="mt-6 grid gap-10 md:grid-cols-[minmax(0,30%)_minmax(0,1fr)] md:gap-[5vw]">
          <div className="mx-auto w-[min(60vw,260px)] md:mx-0 md:w-full">
            <div className="md:sticky md:top-24">
              <BookCover book={book} eager />
            </div>
          </div>

          <div className="min-w-0">
            <h1 className="section-title">{book.title}</h1>
            {book.subtitle && (
              <p className="mt-3 text-[19px] font-medium leading-snug">{book.subtitle}</p>
            )}
            {book.description && (
              // Allowed to break inside a word. Two of the descriptions end
              // on a full commit hash, forty characters with nowhere to
              // break, which ran past the edge of a phone screen.
              <p className="mt-5 max-w-[62ch] text-[17px] leading-[1.55] text-muted-foreground [overflow-wrap:anywhere]">{book.description}</p>
            )}

            <p className="mt-5 text-[15.5px] text-muted-foreground">{facts}</p>

            {progress && current && (
              <div className="mt-7">
                <div className="flex items-baseline justify-between gap-4 text-[13.5px]">
                  <span className="truncate text-muted-foreground">
                    {progress.finishedAt ? 'Finished' : `${chapterLabel(current)}${current.number ? ` · ${current.title}` : ''}`}
                  </span>
                  <span className="shrink-0 text-[14px] tabular-nums text-muted-dim">
                    {formatPercent(progress.percent)} · {readCount}/{book.chapters.length} chapters · {timeAgo(progress.updatedAt)}
                  </span>
                </div>
                <div className="reading-meter mt-2.5" aria-hidden="true">
                  <span style={{ transform: `scaleX(${progress.percent / 100})` }} />
                </div>
              </div>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                to={go(target)}
                className="btn-solid inline-flex h-11 items-center rounded-md px-6 text-[15px]"
              >
                {!user ? 'Sign in to read' : progress ? 'Continue reading' : 'Start reading'}
              </Link>
              {user && progress && (
                <button
                  type="button"
                  onClick={() => { void resetBookProgress(book.slug); }}
                  className="btn-outline inline-flex h-11 items-center rounded-md px-5 text-[14px]"
                >
                  Start over
                </button>
              )}
            </div>
            {!user && (
              <p className="mt-3 text-[13px] text-muted-dim">
                Google or a one-time email link. Your place is kept across devices.
              </p>
            )}

            <section aria-labelledby="contents" className="mt-14">
              <h2 id="contents" className="section-heading mb-4">Contents</h2>
              <div className="book-tokens -mx-3">
                <ChapterList
                  book={book}
                  progress={progress}
                  hrefFor={(c, s) => go(chapterUrl(book.slug, c, s))}
                />
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * "7 October 2026", "October 2026" or "2026", as precise as the EPUB's
 * dc:date is. A bare year must not become "1 January".
 */
function formatPublished(date: string | null): string | null {
  const m = date?.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/);
  if (!m) return null;
  const [, y, mo, d] = m;
  if (!mo) return y;
  const at = new Date(Date.UTC(+y, +mo - 1, d ? +d : 1, 12));
  return at.toLocaleDateString('en-GB', { ...(d ? { day: 'numeric' } : {}), month: 'short', year: 'numeric', timeZone: 'UTC' });
}

export function BookNotFound() {
  return (
    <div className="page-gutter container mx-auto flex min-h-[100dvh] max-w-[640px] flex-col items-start justify-center pt-24">
      <PageHead title="Book not found" />
      <h1 className="section-title">That book is not on the shelf.</h1>
      <p className="mt-4 text-muted-foreground">The link may be old, or the book may have been renamed.</p>
      <Link to="/books" className="btn-solid mt-7 inline-flex h-11 items-center rounded-md px-6 text-[15px]">
        See all books
      </Link>
    </div>
  );
}
