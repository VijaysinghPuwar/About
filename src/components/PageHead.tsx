import { Helmet } from 'react-helmet-async';
import { NAME, SITE_URL } from '@/lib/profile';

/** 1200x630, printed from scripts/og/og.html. */
const SHARE_CARD = '/og.png';

interface PageHeadProps {
  /** The page's own title. The site name is added unless `bare`. */
  title: string;
  /** Use the title exactly as given (the home page, which leads with the name). */
  bare?: boolean;
  description?: string;
  /** Route path. Omit it on a page that must not be indexed. */
  path?: string;
  /** Path of the preview image, from the site root. */
  image?: string;
  type?: 'website' | 'article' | 'video.other' | 'book' | 'profile';
}

/**
 * Everything a page says about itself in <head>, in one place.
 *
 * `index.html` carries the home page's tags for crawlers that do not run
 * scripts, each marked `data-rh` so that Helmet replaces it. They were not
 * marked, and pages set their own tags one at a time, so every page but the
 * home page had two canonical links with the home page's first, and shared as
 * the home page whatever its title said. A page with no `path` has no
 * canonical and asks not to be indexed.
 */
export function PageHead({ title, bare, description, path, image = SHARE_CARD, type = 'website' }: PageHeadProps) {
  const full = bare ? title : `${title} | ${NAME}`;
  const url = path === undefined ? undefined : `${SITE_URL}${path}`;
  const card = `${SITE_URL}${image}`;
  return (
    <Helmet>
      <title>{full}</title>
      {description && <meta name="description" content={description} />}
      {url ? <link rel="canonical" href={url} /> : <meta name="robots" content="noindex" />}
      <meta property="og:title" content={full} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:type" content={type} />
      {url && <meta property="og:url" content={url} />}
      <meta property="og:image" content={card} />
      {image === SHARE_CARD && <meta property="og:image:width" content="1200" />}
      {image === SHARE_CARD && <meta property="og:image:height" content="630" />}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={full} />
      {description && <meta name="twitter:description" content={description} />}
      <meta name="twitter:image" content={card} />
    </Helmet>
  );
}
