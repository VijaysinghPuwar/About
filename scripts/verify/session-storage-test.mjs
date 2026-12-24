// Where the sign-in session is kept when the site runs inside the Lovable
// editor. `previewAuthStorage.ts` is generated and not ours to change, so this
// is a check that a regenerated copy still behaves: it is run here with a fake
// window, a fake editor and made-up values, and no network.
import { brokeredPreviewStorage } from '../../src/integrations/supabase/previewAuthStorage.ts';
import { suite } from './fixtures.mjs';

const { check, done } = suite();
const PROJECT = '11111111-1111-4111-8111-111111111111';
const PREVIEW = `id-preview--${PROJECT}.lovable.app`;
const KEY = 'test-key';

/** `editor(message)` returns the reply to send, or undefined to stay silent. */
function world({ host, framed, ancestor = 'https://lovable.dev', editor, blocked = false, from }) {
  const store = new Map(), listeners = new Set(), sent = [];
  const guard = fn => (...a) => { if (blocked) throw new Error('storage is blocked'); return fn(...a); };
  const localStorage = {
    getItem: guard(k => store.get(k) ?? null), setItem: guard((k, v) => { store.set(k, String(v)); }), removeItem: guard(k => { store.delete(k); }),
  };
  const window = { addEventListener: (_, f) => listeners.add(f), removeEventListener: (_, f) => listeners.delete(f) };
  window.parent = framed ? {
    postMessage(msg, origin) {
      sent.push({ ...msg, origin });
      const reply = editor?.(msg, sent.length);
      if (reply) setTimeout(() => { for (const f of [...listeners]) f({ origin: from ?? origin, data: { type: 'lovable-preview-auth:result', requestId: msg.requestId, ...reply } }); }, 5);
    },
  } : window;
  Object.assign(globalThis, { window, localStorage, location: { hostname: host, ancestorOrigins: framed ? [ancestor] : [] }, document: { referrer: '' } });
  return { store, sent, listeners, localStorage, storage: brokeredPreviewStorage() };
}

let w = world({ host: 'vijaysinghpuwar.com', framed: false });
check('the live site: plain local storage', w.storage === w.localStorage);
w = world({ host: 'vijaysinghpuwar.com', framed: true });
check('the live site inside a frame: plain local storage, nothing sent to the frame', w.storage === w.localStorage && w.sent.length === 0);
w = world({ host: PREVIEW, framed: false });
check('a preview opened in its own tab: plain local storage', w.storage === w.localStorage);
w = world({ host: `preview--${PROJECT}.lovable.app`, framed: true });
check('a preview whose name imitates a project id: plain local storage', w.storage === w.localStorage);

w = world({ host: PREVIEW, framed: true, editor: m => ({ ok: true, value: m.type.endsWith(':get') ? 'from-editor' : null }) });
check('in the editor: the session is read from it', (await w.storage.getItem(KEY)) === 'from-editor');
check('in the editor: and kept here for a new tab', w.store.get(KEY) === 'from-editor');
check('in the editor: messages go to the editor only', w.sent.every(m => m.origin === 'https://lovable.dev' && m.projectId === PROJECT));
check('in the editor: no listener is left behind', w.listeners.size === 0);

w = world({ host: PREVIEW, framed: true, ancestor: 'https://elsewhere.example', editor: () => undefined });
await w.storage.setItem(KEY, 'made-up');
check('framed by another site: nothing is ever addressed to it', w.sent.length > 0 && w.sent.every(m => m.origin === 'https://lovable.dev'));

w = world({ host: PREVIEW, framed: true, from: 'https://elsewhere.example', editor: () => ({ ok: true, value: 'planted' }) });
check('a reply from another origin is ignored', (await w.storage.getItem(KEY)) === null && !w.store.has(KEY));

w = world({ host: PREVIEW, framed: true, editor: (_, n) => (n < 2 ? undefined : { ok: true, value: 'late' }) });
check('an editor that is not listening yet is asked once more', (await w.storage.getItem(KEY)) === 'late' && w.sent.length === 2, String(w.sent.length));

w = world({ host: PREVIEW, framed: true, editor: () => undefined });
w.store.set(KEY, 'local');
check('an editor that never answers: the local copy is used', (await w.storage.getItem(KEY)) === 'local');

w = world({ host: PREVIEW, framed: true, editor: () => ({ ok: true, value: '' }) });
w.store.set(KEY, 'stale');
check('signed out in the editor: the stale local session is dropped', (await w.storage.getItem(KEY)) === null && !w.store.has(KEY));

w = world({ host: PREVIEW, framed: true, editor: m => ({ ok: true, value: m.type.endsWith(':remove') ? '' : null }) });
await w.storage.setItem(KEY, 'signed-in');
check('signing in is stored and sent', w.store.get(KEY) === 'signed-in' && w.sent.at(-1).type.endsWith(':set'));
await w.storage.removeItem(KEY);
check('signing out clears the local copy and tells the editor', !w.store.has(KEY) && w.sent.at(-1).type.endsWith(':remove'));

w = world({ host: PREVIEW, framed: true, blocked: true, editor: () => ({ ok: true, value: 'from-editor' }) });
check('local storage blocked: the editor\'s session is still read', (await w.storage.getItem(KEY).catch(() => 'threw')) === 'from-editor');

done();
