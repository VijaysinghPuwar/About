/** Lets the menu open search, which on a keyboard opens with Ctrl/Cmd+K. */
const OPEN_PALETTE = 'portfolio:open-palette';

export const emitOpenPalette = () => window.dispatchEvent(new Event(OPEN_PALETTE));

export function onOpenPalette(handler: () => void) {
  window.addEventListener(OPEN_PALETTE, handler);
  return () => window.removeEventListener(OPEN_PALETTE, handler);
}
