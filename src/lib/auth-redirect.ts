// Post-sign-in destination handling.
//
// The OAuth `redirectTo` must always be the public `/auth/callback` route, so
// the intended destination is carried separately: `/login?next=<path>` →
// sessionStorage → consumed by `/auth/callback` after the session lands.

const KEY = 'auth:next';

/** Any origin will do: it only has to be one the value cannot name by accident. */
const HERE = 'https://same-origin.invalid';

/**
 * The destination as a path on this site, or null.
 *
 * The value is read by the URL parser rather than by its first characters,
 * because a browser reads it that way too. Looking for a leading `//` let
 * `/<tab>/host` and `/\host` through: the parser drops the tab and turns the
 * backslash into a slash, so both are another site, and a signed-in reader who
 * followed such a link was sent there. The parsed path is what is returned, so
 * nothing the parser removed reaches the router.
 */
export function sanitizeNext(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/')) return null;
  let url: URL;
  try {
    url = new URL(value, HERE);
  } catch {
    return null;
  }
  if (url.origin !== HERE) return null;
  const path = url.pathname + url.search + url.hash;
  // `/.//host` parses to this origin with a path that is itself `//host`.
  if (path.startsWith('//')) return null;
  if (/^\/(login|auth\/callback)\b/.test(path)) return null;
  return path;
}

/** Build `/login?next=<current path>` for Sign In links and gated actions. */
export function loginHref(currentPath?: string): string {
  const path =
    sanitizeNext(currentPath) ??
    (typeof window !== 'undefined'
      ? sanitizeNext(window.location.pathname + window.location.search + window.location.hash)
      : null);
  return path ? `/login?next=${encodeURIComponent(path)}` : '/login';
}

export function storeNext(value: string | null | undefined): void {
  const safe = sanitizeNext(value);
  if (typeof window === 'undefined') return;
  try {
    if (safe) window.sessionStorage.setItem(KEY, safe);
  } catch {
    // storage unavailable (private mode), fall back to default destination
  }
}

export function consumeNext(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const value = window.sessionStorage.getItem(KEY);
    window.sessionStorage.removeItem(KEY);
    return sanitizeNext(value);
  } catch {
    return null;
  }
}
