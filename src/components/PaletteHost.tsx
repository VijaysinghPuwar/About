import { lazy, Suspense, useEffect, useState } from 'react';
import { onOpenPalette } from '@/lib/portfolio-events';

const CommandPalette = lazy(() => import('@/components/CommandPalette').then(m => ({ default: m.CommandPalette })));

/**
 * Listens for the ways into search and fetches it the first time one is used.
 * It carries the whole book catalogue, which no other page needs.
 */
export function PaletteHost() {
  const [open, setOpen] = useState(false);
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setAsked(true); setOpen(o => !o); }
    };
    window.addEventListener('keydown', onKey);
    const off = onOpenPalette(() => { setAsked(true); setOpen(true); });
    return () => { window.removeEventListener('keydown', onKey); off(); };
  }, []);
  return asked ? <Suspense fallback={null}><CommandPalette open={open} setOpen={setOpen} /></Suspense> : null;
}
