// What sign-in state costs, and what it changes.
//
// A signed-out visitor must not download the backend client or send the backend
// a single request; a signed-in page view must read the profile and role once
// and write nothing; a sign-in is recorded once. The contact section is the
// same for everybody and holds no address. Signing in returns a reader to the
// page they asked for and never to another site.
//
// Nobody is signed in to run this and nothing reaches the real backend. See
// fixtures.mjs for what stands in for it.
import { Page, sleep } from './cdp.mjs';
import { BASE, EMAIL, fakeSession, openSignedIn, REF, SESSION_KEY, suite, until } from './fixtures.mjs';

const { check, done } = suite();
const LINKEDIN = 'https://www.linkedin.com/in/vijaysinghpuwar';

async function open() {
  const page = await Page.open();
  await page.viewport({ width: 1440, height: 900, dpr: 1 });
  await page.send('Network.enable');
  await page.send('Network.setCacheDisabled', { cacheDisabled: true });
  await page.send('Network.setBlockedURLs', { urls: [`*${REF}.supabase.co*`] });
  page.attempts = [];
  page.files = [];
  page.on('Network.requestWillBeSent', e => {
    const u = e.request.url;
    if (u.includes('supabase.co')) page.attempts.push(`${e.request.method} ${new URL(u).pathname}`);
    else if (u.startsWith(BASE)) page.files.push(u.replace(BASE, ''));
  });
  return page;
}
const reset = p => { p.attempts = []; p.files = []; p.errors = []; p.console = []; };
const loadedClient = p => p.files.some(f => /supabase-vendor/.test(f));
const tally = list => { const t = {}; for (const a of list) t[a] = (t[a] ?? 0) + 1; return t; };
const at = p => p.eval(`location.pathname + location.search`);

/** The contact section as a visitor finds it, and whether an address is anywhere in the page. */
async function contact(p, who) {
  const c = await p.eval(`(() => {
    const s = document.getElementById('contact');
    return { links: [...s.querySelectorAll('a')].map(a => a.getAttribute('href')), text: s.innerText, html: document.documentElement.outerHTML };
  })()`);
  check(`${who}: LinkedIn is a real link in the contact section`, c.links.includes(LINKEDIN), JSON.stringify(c.links));
  check(`${who}: the résumé is one too`, c.links.includes('/resume'), JSON.stringify(c.links));
  check(`${who}: contact asks nobody to sign in`, !/sign in/i.test(c.text), c.text.slice(0, 120));
  check(`${who}: no email address anywhere in the page`, !EMAIL.test(c.html.replace(/reader@example\.test/g, '')), 'an address was found (not printed)');
  return c.text;
}

// ── a visitor who has never signed in
let p = await open();
await p.goto(BASE + '/blocked', { settle: 300 });
await p.eval(`localStorage.clear(); sessionStorage.clear(); 1`);

reset(p);
await p.goto(BASE + '/', { settle: 2500 });
check('signed out, home: backend client not downloaded', !loadedClient(p), p.files.filter(f => /vendor/.test(f)).join(' '));
check('signed out, home: no request to the backend', p.attempts.length === 0, JSON.stringify(p.attempts));
const seenSignedOut = await contact(p, 'signed out');

for (const route of ['/work', '/work/r2dock', '/work/trustkart', '/work/ospf-multi-area-lab', '/work/enterprise-datacenter-network-lab', '/work/toc-extractor', '/work/web-audio-tv', '/work/spoonstill', '/work/breachscope', '/work/recap-verse', '/resume', '/videos', '/videos/ospf-course', '/books', '/books/r2dock', '/environment', '/no-such-page']) {
  reset(p);
  await p.goto(BASE + route, { settle: 1800 });
  check(`signed out, ${route}: no client, no backend request`, !loadedClient(p) && p.attempts.length === 0, JSON.stringify({ client: loadedClient(p), attempts: p.attempts }));
}

reset(p);
await p.goto(BASE + '/login', { settle: 2500 });
check('/login: backend client is loaded there', loadedClient(p));
check('/login: page renders', await p.eval(`/Sign in/.test(document.querySelector('h1')?.innerText ?? '') && !!document.querySelector('#email')`));
check('/login: nothing written or logged for a visitor who has not signed in', !p.attempts.some(a => /PATCH|log-auth-event/.test(a)), JSON.stringify(p.attempts));

for (const route of ['/admin', '/books/r2dock/read/ch002']) {
  reset(p);
  await p.goto(BASE + route, { settle: 2500 });
  const where = await at(p);
  check(`signed out, ${route}: sent to sign-in with the way back kept`, where === `/login?next=${encodeURIComponent(route)}`, where);
}

// in-app navigation from a public page to a protected one
reset(p);
await p.goto(BASE + '/books/r2dock', { settle: 1500 });
check('book page, signed out: still no client', !loadedClient(p));
await p.eval(`document.querySelector('main a[href*="/read"], a[href^="/books/r2dock/read"], a[href^="/login"]').click()`);
await sleep(2200);
check('opening a book signed out leads to sign-in, which loads the client', (await at(p)).startsWith('/login?next=%2Fbooks%2Fr2dock') && loadedClient(p), await at(p));
check('signed out: no console errors', p.errors.length === 0, JSON.stringify(p.errors.slice(0, 3)));
await p.close();

// ── a returning visitor with a stored session, and a backend that cannot be reached
p = await open();
await p.goto(BASE + '/blocked', { settle: 300 });
const session = fakeSession();
await p.eval(`localStorage.clear(); localStorage.setItem(${JSON.stringify(SESSION_KEY)}, ${JSON.stringify(JSON.stringify(session))}); 1`);

reset(p);
await p.goto(BASE + '/', { settle: 4500 });
let t = tally(p.attempts);
console.log('   first load with a stored session, attempted:', JSON.stringify(t));
check('stored session: backend client is loaded', loadedClient(p));
const reads = (t['GET /rest/v1/profiles'] ?? 0);
check('stored session: profile read once (plus its one retry, since the backend is blocked)', reads >= 1 && reads <= 2, String(reads));
check('stored session: role read once', (t['GET /rest/v1/user_roles'] ?? 0) === 1, String(t['GET /rest/v1/user_roles']));
check('first load after a sign-in: last_login_at written once', (t['PATCH /rest/v1/profiles'] ?? 0) === 1, String(t['PATCH /rest/v1/profiles']));
check('first load after a sign-in: audit function invoked once', (t['POST /functions/v1/log-auth-event'] ?? 0) === 1, String(t['POST /functions/v1/log-auth-event']));
const seenSignedIn = await contact(p, 'signed in');
check('signed in: the contact section reads exactly as it does signed out', seenSignedIn === seenSignedOut);
check('signed in: account avatar is in the bar', await p.eval(`!!document.querySelector('nav [class*="rounded-full"]')`));

reset(p);
await p.goto(BASE + '/', { settle: 4500 });
t = tally(p.attempts);
console.log('   second load, same session, attempted:', JSON.stringify(t));
check('page view by the same signed-in person: nothing written', !(t['PATCH /rest/v1/profiles']), String(t['PATCH /rest/v1/profiles']));
check('page view by the same signed-in person: audit function not invoked', !(t['POST /functions/v1/log-auth-event']), String(t['POST /functions/v1/log-auth-event']));
check('page view by the same signed-in person: role read once', (t['GET /rest/v1/user_roles'] ?? 0) === 1, String(t['GET /rest/v1/user_roles']));

// a new sign-in is a new last_sign_in_at
session.user.last_sign_in_at = '2026-11-25T09:00:00Z';
await p.eval(`localStorage.setItem(${JSON.stringify(SESSION_KEY)}, ${JSON.stringify(JSON.stringify(session))}); 1`);
reset(p);
await p.goto(BASE + '/', { settle: 4500 });
t = tally(p.attempts);
check('a later sign-in is recorded again, once', (t['POST /functions/v1/log-auth-event'] ?? 0) === 1 && (t['PATCH /rest/v1/profiles'] ?? 0) === 1, JSON.stringify(t));
await p.eval(`localStorage.clear(); 1`);
await p.close();

// ── signing in, start to finish, with the sign-in service answered locally
const google = `[...document.querySelectorAll('button')].find(b => /Google/.test(b.innerText))`;
const chapter = '/books/r2dock/read/ch002';

// The way in from the bar. For three months there was none: the only link to the
// sign-in page was on a book, so a visitor had to find one to find it.
const inBar = `[...document.querySelectorAll('nav a')].find(a => a.innerText.trim() === 'Sign in' && a.getBoundingClientRect().width > 0)`;
/** Where to press it, or null if something else would take the press. */
const pressable = `(() => {
  const a = ${inBar}; if (!a) return null;
  const r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  return a.contains(document.elementFromPoint(x, y)) && r.height >= 44 && r.left >= 0 && r.right <= innerWidth ? { x, y } : null;
})()`;
for (const [size, viewport] of [['desktop', { width: 1440, height: 900, dpr: 1 }], ['phone', { width: 375, height: 812, dpr: 2, mobile: true }], ['small phone', { width: 320, height: 568, dpr: 2, mobile: true }]]) {
  p = await openSignedIn({ session: null, viewport });
  await p.goto(BASE + '/', { settle: 1200 });
  check(`${size}: "Sign in" is in the bar on the home page, unopened`, !!(await p.eval(pressable)));
  await p.goto(BASE + '/videos/ospf-course', { settle: 1200 });
  const spot = await p.eval(pressable);
  check(`${size}: and on every other page`, !!spot);
  check(`${size}: showing it sends the backend nothing`, p.attempts.length === 0, JSON.stringify(p.attempts));
  if (spot) await p.click(spot.x, spot.y);
  check(`${size}: it opens the sign-in page, which does not link to itself`, !!(await until(p, `location.pathname === '/login' && !!document.querySelector('#email') && !(${inBar})`)), await at(p));
  await p.eval(`${google}?.click(), 1`);
  check(`${size}: signing in returns to the page it was pressed on`, !!(await until(p, `location.pathname === '/videos/ospf-course' && !!localStorage.getItem(${JSON.stringify(SESSION_KEY)})`)), await at(p));
  check(`${size}: and "Sign in" is gone`, !!(await until(p, `!(${inBar})`)));
  if (viewport.mobile) {
    await p.eval(`document.querySelector('[aria-controls="mobile-menu"]').click(), 1`);
    check(`${size}: the menu offers the way out`, !!(await until(p, `[...document.querySelectorAll('#mobile-menu button')].some(b => b.innerText.trim() === 'Sign out')`)));
    await p.eval(`[...document.querySelectorAll('#mobile-menu button')].find(b => b.innerText.trim() === 'Sign out')?.click(), 1`);
    check(`${size}: signing out brings "Sign in" back`, !!(await until(p, inBar + ' && true')));
  }
  await p.close();
}

// Someone already signed in never sees it, not even while the session is being
// restored, and the links beside it do not move when the avatar arrives. At the
// narrowest desktop bar, where the avatar used to run off the page.
p = await openSignedIn({ viewport: { width: 980, height: 800, dpr: 1 } });
await p.send('Page.enable');
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__bar = { offered: 0, books: new Set() };
  (function look() {
    const links = [...document.querySelectorAll('nav a')].filter(a => a.getBoundingClientRect().width > 0 && !a.closest('footer'));
    if (links.some(a => a.innerText.trim() === 'Sign in')) window.__bar.offered++;
    const b = links.find(a => a.innerText.trim() === 'Books'); if (b && document.fonts.status === 'loaded') window.__bar.books.add(Math.round(b.getBoundingClientRect().left));
    requestAnimationFrame(look);
  })();` });
await p.goto(BASE + '/videos', { settle: 2500 });
const bar = await p.eval(`(() => {
  const a = document.querySelector('nav button[aria-haspopup="menu"]')?.getBoundingClientRect();
  return { offered: __bar.offered, books: [...__bar.books], avatarRight: a && Math.round(a.right), margin: Math.round(innerWidth - parseFloat(getComputedStyle(document.querySelector('nav > div')).paddingRight)), name: document.querySelector('nav button[aria-haspopup="menu"]')?.getAttribute('aria-label') };
})()`);
check('signed in: "Sign in" never flashes while the session is restored', bar.offered === 0, JSON.stringify(bar));
check('signed in: the bar does not move when the avatar arrives', bar.books.length === 1, JSON.stringify(bar));
check('signed in, 980px: the avatar is inside the page margin', bar.avatarRight > 0 && bar.avatarRight <= bar.margin, JSON.stringify(bar));
check('signed in: the avatar says what it is', bar.name === 'Account menu', String(bar.name));
await p.close();
p = await openSignedIn({ session: null });
await p.goto(BASE + chapter, { settle: 1200 });
await until(p, `!!${google}`);
await p.eval(`${google}.click(), 1`);
let ok = await until(p, `location.pathname === ${JSON.stringify(chapter)} && !!document.querySelector('.book-prose')`, 12000);
check('Google sign-in returns to the chapter that was asked for', !!ok, await at(p));
check('Google sign-in: the service is asked to return to this site', p.broker?.provider === 'google' && p.broker?.redirect_uri === `${BASE}/auth/callback` && !!p.broker?.state, JSON.stringify({ ...p.broker, state: !!p.broker?.state }));
check('Google sign-in: no token is left in the address', !(await p.eval(`/token/.test(location.href)`)));
await p.goto(BASE + '/', { settle: 1500 });
check('a reload keeps the reader signed in', await p.eval(`!!document.querySelector('nav [class*="rounded-full"]')`));
await p.close();

for (const [broker, heading, text] of [['cancel', 'Sign-in failed', /cancelled/i], ['conflict', 'Account already exists', /already linked/i]]) {
  p = await openSignedIn({ session: null, broker });
  await p.goto(BASE + '/login?next=' + encodeURIComponent(chapter), { settle: 1200 });
  await p.eval(`${google}.click(), 1`);
  ok = await until(p, `document.querySelector('h1')?.innerText === ${JSON.stringify(heading)}`);
  check(`sign-in ${broker}: says what happened`, !!ok && text.test(await p.eval(`document.body.innerText`)), await p.eval(`document.body.innerText.slice(0, 120)`));
  check(`sign-in ${broker}: and offers the way back`, await p.eval(`!!document.querySelector('a[href="/login"]')`));
  await p.close();
}

// ── the email link form
const fill = (page, v) => page.eval(`(() => { const i = document.querySelector('#email'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); i.form.requestSubmit(); return 1; })()`);
p = await openSignedIn({ session: null });
await p.goto(BASE + '/login', { settle: 1200 });
await p.eval(`document.querySelector('#email').form.noValidate = true, 1`);
await fill(p, 'not-an-address'); await sleep(400);
check('email link: a bad address is refused before anything is sent', !p.attempts.some(a => /otp/.test(a)) && await p.eval(`document.querySelector('#email').getAttribute('aria-invalid') === 'true'`), JSON.stringify(p.attempts));
await fill(p, 'reader@example.test');
check('email link: a good one is sent and confirmed', !!(await until(p, `/reader@example\\.test/.test(document.body.innerText)`)) && p.attempts.filter(a => /otp/.test(a)).length === 1, JSON.stringify(p.attempts));
await p.close();
p = await openSignedIn({ session: null, otp: 'limited' });
await p.goto(BASE + '/login', { settle: 1200 });
await fill(p, 'reader@example.test');
check('email link: a refusal is shown and the form stays', !!(await until(p, `/Could not send link/.test(document.body.innerText) && !!document.querySelector('#email')`)));
await p.close();

// ── destinations that are not on this site. A signed-in reader who follows one
//    of these links must stay here: the first two once left.
p = await openSignedIn();
let left = null;
p.on('Page.frameRequestedNavigation', e => { if (!e.url.startsWith(BASE)) left = e.url; });
for (const next of ['/\t/evil.example/x', '/\\evil.example/x', '//evil.example/x', '/.//evil.example/x', 'https://evil.example/x', 'javascript:alert(1)', '/login', '/auth/callback']) {
  await p.goto(BASE + '/robots.txt', { settle: 50 });
  await p.eval(`sessionStorage.clear(), 1`);
  left = null;
  await p.goto(BASE + '/login?next=' + encodeURIComponent(next), { settle: 900 });
  await until(p, `location.pathname !== '/login'`, 3000);
  const href = await p.eval(`location.href`).catch(() => '(left the site)');
  check(`sign-in with next=${JSON.stringify(next)} stays on the site`, href === BASE + '/' && !left, `${href} ${left ?? ''}`);
}
await p.goto(BASE + '/robots.txt', { settle: 50 });
await p.eval(`sessionStorage.clear(), 1`);
await p.goto(BASE + '/login?next=' + encodeURIComponent('/books/r2dock?from=x#chapters'), { settle: 900 });
await until(p, `location.pathname !== '/login'`, 3000);
check('sign-in with a real destination goes there, query and all', (await p.eval(`location.pathname + location.search + location.hash`)) === '/books/r2dock?from=x#chapters', await p.eval(`location.href`));
await p.close();

// ── the other answers a session can get
p = await openSignedIn({ session: fakeSession({ expiresIn: -600 }) });
await p.goto(BASE + chapter, { settle: 1200 });
check('expired session: sent to sign in again, with the way back kept', !!(await until(p, `location.pathname === '/login' && location.search.includes(${JSON.stringify(encodeURIComponent(chapter))})`)), await at(p));
check('expired session: it is cleared', !!(await until(p, `!localStorage.getItem(${JSON.stringify(SESSION_KEY)})`)));
await p.close();

p = await openSignedIn({ status: 'blocked' });
await p.goto(BASE + chapter, { settle: 1200 });
check('blocked account: told so, and shown nothing else', !!(await until(p, `location.pathname === '/blocked' && /Access denied/.test(document.body.innerText)`)), await at(p));
await p.close();

p = await openSignedIn({ status: 'error' });
await p.goto(BASE + chapter, { settle: 1200 });
check('profile will not load: an error with a way to retry, not a blank page', !!(await until(p, `/Couldn't load your profile/.test(document.body.innerText)`)));
p.answers.status = 'approved';
await p.eval(`[...document.querySelectorAll('button')].find(b => b.innerText === 'Try again').click(), 1`);
check('profile will not load: trying again opens the chapter', !!(await until(p, `!!document.querySelector('.book-prose')`)));
await p.close();

p = await openSignedIn();
await p.goto(BASE + '/admin', { settle: 1200 });
check('admin: a reader who is not one is turned away', !!(await until(p, `location.pathname === '/'`)), await at(p));
await p.eval(`document.querySelector('nav button[aria-haspopup="menu"]').focus(), 1`);
await p.key('Enter', { text: '\r' });
await until(p, `!!document.querySelector('[role="menuitem"]')`, 3000);
await p.eval(`[...document.querySelectorAll('[role="menuitem"]')].find(b => /sign out/i.test(b.innerText)).click(), 1`);
check('signing out clears the session and the account menu', !!(await until(p, `!localStorage.getItem(${JSON.stringify(SESSION_KEY)}) && !document.querySelector('nav button[aria-haspopup="menu"]')`)));
check('signing out puts "Sign in" back in the bar', !!(await until(p, inBar + ' && true')));
await p.close();

p = await openSignedIn({ admin: true });
await p.goto(BASE + '/admin', { settle: 1500 });
check('admin: an administrator gets the dashboard', !!(await until(p, `/Admin Dashboard/.test(document.querySelector('h1')?.innerText ?? '')`)), await at(p));
check('admin: opening it writes nothing but the sign-in record', !p.attempts.some(a => /^(POST|PATCH|DELETE)/.test(a) && !/log-auth-event|PATCH \/rest\/v1\/profiles/.test(a)), JSON.stringify(p.attempts));
check('admin: no console errors', p.errors.length === 0, JSON.stringify(p.errors.slice(0, 3)));
await p.eval(`localStorage.clear(); 1`);
await p.close();

done();
