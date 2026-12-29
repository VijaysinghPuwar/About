// A signed-in reader who does not exist, and a backend that is not there.
//
// Everything behind sign-in is tested against these. The browser answers every
// request to the backend host itself, so nothing reaches the real project, no
// account is used, and a test can ask for the answers that are hard to get from
// a real server: an expired session, a refused sign-in, a profile that will not
// load. Passing here says the site handles those answers. It says nothing about
// whether the hosted sign-in works.
import { Page } from './cdp.mjs';

export const BASE = process.env.BASE ?? 'http://localhost:4173';
export const REF = 'xyhyqukvfcshqwengxth';
export const SESSION_KEY = `sb-${REF}-auth-token`;
const USER_ID = '00000000-0000-4000-8000-000000000001';

/** Any email address. Reserved example domains are the only ones a page may show. */
export const EMAIL = /[a-z0-9._%+-]+@(?!example\.(?:com|test|org)\b)[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/i;

export function suite() {
  let pass = 0, fail = 0;
  const check = (name, ok, detail = '') => {
    ok ? pass++ : fail++;
    // A failure is quoted in logs and pull requests, so it never carries an address.
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : '   → ' + String(detail).replace(new RegExp(EMAIL, 'gi'), '(an address)')}`);
  };
  const done = (label = '') => {
    console.log(`\n${pass} passed, ${fail} failed${label ? `  (${label})` : ''}`);
    process.exit(fail ? 1 : 0);
  };
  return { check, done };
}

export function fakeUser(signedInAt = '2026-11-24T10:00:00Z') {
  return {
    id: USER_ID, aud: 'authenticated', role: 'authenticated', email: 'reader@example.test',
    app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z', last_sign_in_at: signedInAt,
  };
}

/** A session in the shape the auth client stores. `expiresIn` may be negative. */
export function fakeSession({ expiresIn = 3600, signedInAt } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const claims = { sub: USER_ID, role: 'authenticated', aud: 'authenticated', exp: now + expiresIn, iat: now - 60 };
  return {
    access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64(claims)}.sig`,
    refresh_token: 'not-a-real-refresh-token', token_type: 'bearer',
    expires_in: expiresIn, expires_at: now + expiresIn, user: fakeUser(signedInAt),
  };
}

const profile = status => ({
  id: USER_ID, user_id: USER_ID, email: 'reader@example.test', full_name: 'Test Reader',
  avatar_url: null, status, last_login_at: null, created_at: '2026-01-01T00:00:00Z',
});

/**
 * Answers the backend from inside the browser.
 *
 *   status    'approved' | 'blocked' | 'error': what reading the profile returns
 *   admin     whether the roles query finds one
 *   broker    'success' | 'cancel' | 'conflict': how the sign-in service replies
 *   otp       'sent' | 'limited': how asking for an email link is answered
 */
export async function stubBackend(page, answers = {}) {
  page.answers = { status: 'approved', admin: false, broker: 'success', otp: 'sent', ...answers };
  page.attempts = [];
  await page.send('Fetch.enable', { patterns: [{ urlPattern: `*${REF}.supabase.co*` }, { urlPattern: '*/~oauth/initiate*' }] });
  page.on('Fetch.requestPaused', e => {
    const { method, url } = e.request;
    const at = new URL(url);
    const reply = (code, body, headers = []) => page.send('Fetch.fulfillRequest', {
      requestId: e.requestId, responseCode: code,
      responseHeaders: [
        { name: 'access-control-allow-origin', value: '*' },
        { name: 'access-control-allow-headers', value: '*, authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile, x-supabase-api-version' },
        { name: 'access-control-allow-methods', value: 'GET, POST, PATCH, DELETE, OPTIONS' },
        { name: 'content-type', value: 'application/json' }, ...headers,
      ],
      body: Buffer.from(body === undefined ? '' : JSON.stringify(body)).toString('base64'),
    }).catch(() => { /* the page moved on */ });

    if (at.pathname === '/~oauth/initiate') {
      page.broker = Object.fromEntries(at.searchParams);
      const back = new URL(at.searchParams.get('redirect_uri'));
      if (page.answers.broker === 'success') {
        const s = fakeSession();
        back.hash = new URLSearchParams({ access_token: s.access_token, refresh_token: s.refresh_token, expires_in: '3600', token_type: 'bearer' }).toString();
      } else if (page.answers.broker === 'cancel') {
        back.search = new URLSearchParams({ error: 'access_denied', error_description: 'Sign in was cancelled' }).toString();
      } else {
        back.search = new URLSearchParams({ error: 'server_error', error_code: 'identity_already_exists' }).toString();
      }
      return reply(302, undefined, [{ name: 'location', value: back.href }]);
    }

    if (method === 'OPTIONS') return reply(204);
    page.attempts.push(`${method} ${at.pathname}`);
    const { status, admin, otp } = page.answers;
    if (at.pathname === '/auth/v1/user') return reply(200, fakeUser());
    if (at.pathname === '/auth/v1/otp') return otp === 'sent' ? reply(200, {}) : reply(429, { code: 429, error_code: 'over_email_send_rate_limit', msg: 'Too many requests' });
    if (at.pathname === '/auth/v1/token') return reply(400, { code: 400, error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token: Refresh Token Not Found' });
    if (at.pathname.startsWith('/auth/')) return reply(204);
    if (method !== 'GET') return at.pathname.startsWith('/functions/') ? reply(200, { ok: true }) : reply(204);
    if (at.pathname === '/rest/v1/profiles') return status === 'error' ? reply(500, { message: 'The profile service is down' }) : reply(200, [profile(status)]);
    if (at.pathname === '/rest/v1/user_roles') return reply(200, admin ? [{ role: 'admin' }] : []);
    return reply(200, []);
  });
}

/** A page with the backend stubbed and, unless `session` is null, a reader signed in. */
export async function openSignedIn({ session = fakeSession(), viewport = { width: 1440, height: 900, dpr: 1 }, ...answers } = {}) {
  const page = await Page.open();
  await page.viewport(viewport);
  await stubBackend(page, answers);
  await page.goto(BASE + '/robots.txt', { settle: 50 });
  await page.eval(`localStorage.clear(); sessionStorage.clear(); ${session ? `localStorage.setItem(${JSON.stringify(SESSION_KEY)}, ${JSON.stringify(JSON.stringify(session))});` : ''} 1`);
  return page;
}

/** Polls until an expression is truthy. Returns its value, or null on timeout. */
export async function until(page, expression, ms = 8000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    // Throws while a navigation is replacing the document. That is not an answer.
    const v = await page.eval(expression).catch(() => null);
    if (v) return v;
    await new Promise(r => setTimeout(r, 80));
  }
  return null;
}

/** Opens a page and waits for its own code, which comes after the site's: over a real network it is not there yet when the site is. */
export async function arrive(page, url, selector, settle = 400) {
  await page.goto(url, { settle: 0 });
  if (!await until(page, `!!document.querySelector(${JSON.stringify(selector)})`, 15000)) throw new Error(`${url} did not arrive`);
  await new Promise(r => setTimeout(r, settle));
}
