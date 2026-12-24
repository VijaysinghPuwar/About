import { useEffect, type RefObject } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keyboard focus for a dialog that is drawn by hand.
 *
 * `aria-modal` tells a screen reader that the page behind is out of reach. It
 * does nothing about the keyboard: opening a project from its card left focus
 * on the card, so Tab walked on through the page under the overlay, the links
 * in the dialog could not be reached, and closing it left focus nowhere.
 *
 * While `open`, focus moves into the dialog, Tab and Shift+Tab go round inside
 * it, and on close focus returns to whatever opened it. The dialog element
 * takes focus itself unless something in it is marked `data-initial-focus`. Do
 * not use `autoFocus` for that: it moves focus before this can see the opener.
 */
export function useDialogFocus(open: boolean, dialog: RefObject<HTMLElement>) {
  useEffect(() => {
    const el = dialog.current;
    if (!open || !el) return;

    const opener = document.activeElement as HTMLElement | null;
    (el.querySelector<HTMLElement>('[data-initial-focus]') ?? el).focus({ preventScroll: true });

    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const stops = [...el.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(n => n.getClientRects().length > 0);
      const first = stops[0];
      const last = stops[stops.length - 1];
      const at = document.activeElement;
      const outside = !el.contains(at);
      if (!first) {
        e.preventDefault();
      } else if (e.shiftKey && (at === first || at === el || outside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (at === last || outside)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);

    return () => {
      document.removeEventListener('keydown', onKey);
      if (!opener?.isConnected || opener === document.body) return;
      // Going back to a text field on a touch screen would raise the keyboard
      // over the page the reader has just returned to.
      if (opener.matches('input, textarea') && window.matchMedia('(pointer: coarse)').matches) return;
      opener.focus({ preventScroll: true });
    };
  }, [open, dialog]);
}
