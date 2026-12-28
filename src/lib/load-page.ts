import { lazy, type ComponentType } from 'react';

const KEY = 'reloaded-for';

/**
 * A page fetched when it is first opened. Publishing replaces every file, so a
 * tab left open since before asks for one that is gone; loading the address
 * again brings the new version. Once per address: if it fails twice the cause
 * is something else, and `PageError` says so.
 */
export function page<T extends ComponentType<unknown>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      const made = await load();
      try { sessionStorage.removeItem(KEY); } catch { /* no storage */ }
      return made;
    } catch (e) {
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
