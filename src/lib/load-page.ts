import { lazy, type ComponentType } from 'react';

const KEY = 'reloaded-for';
const LEAVING = 10_000;

let left = -Infinity;
window.addEventListener('beforeunload', () => { left = performance.now(); });

/**
 * A page fetched when it is first opened. Publishing replaces every file, so a
 * tab left open since before asks for one that is gone; loading the address
 * again brings the new version. Once per address: if it fails twice the cause
 * is something else, and `PageError` says so.
 *
 * Safari and Firefox also drop a file that is still arriving when the reader
 * goes somewhere else. Nothing is missing then, and loading again would pull
 * them back to the page they were leaving.
 */
export function page<T extends ComponentType<unknown>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const made = await load();
      try { sessionStorage.removeItem(KEY); } catch { /* no storage */ }
      return made;
    } catch (e) {
      if (performance.now() - left < LEAVING) {
        return new Promise<never>((_, fail) => {
          // Back again, to a page kept as it was: half loaded.
          window.addEventListener('pageshow', () => location.reload(), { once: true });
          // They stopped it, and are still here.
          window.setTimeout(() => fail(e), LEAVING);
        });
      }
      let first = false;
      try {
        first = navigator.onLine && sessionStorage.getItem(KEY) !== location.pathname;
        if (first) sessionStorage.setItem(KEY, location.pathname);
      } catch { /* without storage it could go round for ever, so do not start */ }
      if (!first) throw e;
      location.reload();
      return new Promise<never>(() => {});
    }
  });
}
