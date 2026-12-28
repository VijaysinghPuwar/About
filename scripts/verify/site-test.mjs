// The menu, search, scrolling between pages and sections, the keyboard, less
// motion and the work list. Most of it broke at least once.
//
//   node scripts/verify/site-test.mjs                   against http://localhost:4173
import { readFileSync } from 'node:fs';
import { Page, sleep } from './cdp.mjs';
import { BASE, suite, until } from './fixtures.mjs';

const { check, done } = suite();
const projects = JSON.parse(readFileSync(new URL('../../src/data/projects.json', import.meta.url), 'utf8'));
const centre = (page, js) => page.eval(`(() => { const el = ${js}; if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
const press = async (page, js) => { const c = await centre(page, js); if (!c) throw new Error('nothing to press: ' + js); await page.click(c.x, c.y); };
const wheel = (page, x, y, dy) => page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: dy });
const at = page => page.eval(`({ p: location.pathname + location.hash, y: Math.round(scrollY) })`);
const top = (page, id) => page.eval(`Math.round(document.getElementById(${JSON.stringify(id)})?.getBoundingClientRect().top ?? -9999)`);
const type = (page, sel, v) => page.eval(`(() => { const i = document.querySelector(${JSON.stringify(sel)}); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`);
const nav = t => `[...document.querySelectorAll('nav a, nav button')].find(a => a.innerText.trim() === ${JSON.stringify(t)} && a.getBoundingClientRect().width > 0)`;
/** Where a section comes to rest: its first line is under the bar, not behind it. */
const headed = (page, id) => page.eval(`(() => { const h = document.querySelector('#${id} h2:not(.sr-only), #${id} h3'), r = [...document.querySelectorAll('#${id} h2, #${id} h3')].find(x => getComputedStyle(x).visibility === 'visible' && x.getBoundingClientRect().height > 2)?.getBoundingClientRect(); return !!r && r.top >= 60 && r.top < innerHeight * 0.75; })()`);

// ── desktop: the bar leads where it says, on the home page and off it
let page = await Page.open();
await page.viewport({ width: 1440, height: 900, dpr: 1 });
await page.goto(BASE + '/', { settle: 1500 });
for (const [t, id] of [['Work', 'projects'], ['About', 'experience']]) {
  await page.eval(`window.scrollTo({ top: 0, behavior: 'instant' }), 1`); await sleep(200);
  await press(page, nav(t));
  await until(page, `Math.abs(document.getElementById('${id}').getBoundingClientRect().top) < 90`, 4000); await sleep(400);
  check(`bar, home: ${t} goes to its section, with the heading clear of the bar`, await headed(page, id) && (await at(page)).p.startsWith('/'), `${await top(page, id)}`);
}
await press(page, nav('Vijaysingh Puwar')); await sleep(1400);
check('bar, home: the name goes back to the top', (await at(page)).y === 0);
check('bar, home: at the top the name is not said twice', await page.eval(`getComputedStyle([...document.querySelectorAll('nav a')][0]).visibility === 'hidden'`));
for (const [t, path] of [['Books', '/books'], ['Videos', '/videos'], ['Résumé', '/resume'], ['Work', '/work']]) {
  await page.eval(`window.scrollTo({ top: 1600, behavior: 'instant' }), 1`);
  if (t === 'Work') { await page.goto(BASE + '/resume', { settle: 600 }); await page.eval(`window.scrollTo({ top: 900, behavior: 'instant' }), 1`); }
  await press(page, nav(t)); await sleep(1000);
  const s = await at(page);
  check(`bar: ${t} opens ${path} at the top and is marked`, s.p === path && s.y === 0 && await page.eval(`document.querySelector('nav [aria-current="page"]')?.innerText.trim() === ${JSON.stringify(t)}`), JSON.stringify(s));
}
await press(page, nav('About')); await sleep(2600);
check('bar: About from another page lands on the section', (await at(page)).p === '/#experience' && Math.abs(await top(page, 'experience')) < 90 && await headed(page, 'experience'), String(await top(page, 'experience')));
await page.goto(BASE + '/robots.txt', { settle: 50 });
await page.goto(BASE + '/#skills', { settle: 2000 });
check('an old link to #skills lands on the work', Math.abs(await top(page, 'projects')) < 90, String(await top(page, 'projects')));
await page.goto(BASE + '/robots.txt', { settle: 50 });
await page.goto(BASE + '/#contact', { settle: 2000 });
check('a link to #contact lands on it', await headed(page, 'contact'), String(await top(page, 'contact')));

// back returns to the place
await page.goto(BASE + '/videos', { settle: 900 });
await page.eval(`window.scrollTo({ top: 700, behavior: 'instant' }), 1`); await sleep(200);
await page.eval(`document.querySelector('a[href="/videos/ospf-course"]').click(), 1`); await sleep(1000);
let s = await at(page);
check('a video opens at the top', s.p === '/videos/ospf-course' && s.y === 0, JSON.stringify(s));
await page.eval(`history.back(), 1`); await sleep(1100);
s = await at(page);
check('back returns to where the reader was', s.p === '/videos' && s.y > 400, JSON.stringify(s));
await page.goto(BASE + '/books', { settle: 600 });
await page.eval(`document.querySelector('main h1').parentElement.querySelector('a[href="/videos"]').click(), 1`); await sleep(700);
check('library: Books and Videos lead to each other', (await at(page)).p === '/videos' && await page.eval(`!!document.querySelector('main a[href="/books"]')`));

// ── the work list
await page.goto(BASE + '/work', { settle: 700 });
await type(page, 'main input[type="search"]', 'packet'); await sleep(300);
let list = await page.eval(`[...document.querySelectorAll('main ul a[href^="/work/"]')].map(a => a.getAttribute('href').slice(6))`);
check('work: searching narrows the list', list.length > 0 && list.length < projects.length && (await page.eval(`location.search`)).includes('q=packet'), JSON.stringify(list));
await type(page, 'main input[type="search"]', ''); await sleep(200);
const chip = await page.eval(`(() => { const b = [...document.querySelectorAll('main [role="group"] button')][0]; b.click(); return b.innerText.trim(); })()`); await sleep(300);
list = await page.eval(`document.querySelectorAll('main ul a[href^="/work/"]').length`);
check('work: a skill shows as many projects as it says', String(list) === chip.split(/\s+/).pop(), `${chip}, ${list} shown`);
await page.eval(`document.querySelector('main ul a[href^="/work/"]').click(), 1`); await sleep(800);
await page.eval(`history.back(), 1`); await sleep(800);
check('work: Back keeps the filter', await page.eval(`document.querySelector('main [aria-pressed="true"]')?.innerText.trim()`) === chip);
await page.goto(BASE + '/work?q=zzzz', { settle: 500 });
check('work: nothing found is said, with a way back', await page.eval(`/No project matches/.test(document.querySelector('main [role="status"]').innerText) && !!document.querySelector('main [role="status"] button')`));

// ── the whole page can be walked with Tab alone, and every stop shows a ring
await page.goto(BASE + '/', { settle: 1500 });
const stops = [];
for (let i = 0; i < 90; i++) {
  await page.key('Tab'); await sleep(15);
  const s = await page.eval(`(() => {
    const e = document.activeElement; if (!e || e === document.body) return null;
    window.__stops ??= new Map(); const n = (window.__stops.get(e) ?? 0) + 1; window.__stops.set(e, n);
    const c = getComputedStyle(e);
    return { n, name: (e.getAttribute('aria-label') ?? e.textContent).trim().slice(0, 40), ring: c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) > 0, footer: !!e.closest('footer'), hidden: c.visibility === 'hidden' };
  })()`);
  if (!s || s.n > 1) break;
  stops.push(s);
}
check('keyboard: Tab goes from the top of the page to the footer', stops.some(s => s.footer) && stops.some(s => s.name === 'Break something') && stops.some(s => /LinkedIn/.test(s.name)), JSON.stringify(stops.slice(-3)));
check('keyboard: every stop shows a focus ring', stops.length > 15 && stops.every(s => s.ring && !s.hidden), JSON.stringify(stops.filter(s => !s.ring || s.hidden).slice(0, 4)));
await page.goto(BASE + '/', { settle: 1200 });
await page.eval(`[...document.querySelectorAll('#home button')].find(b => b.innerText === 'Core 1').focus(), 1`);
await page.key('Enter', { text: '\r' }); await sleep(300);
check('keyboard: a failure can be run without a mouse', await page.eval(`/215 of 250/.test(document.querySelector('#home [role="status"]').innerText)`));

// ── search
await page.goto(BASE + '/', { settle: 900 });
const PALETTE = `document.querySelector('[role="dialog"][aria-label="Search the site"]')`;
await page.key('k', { modifiers: 2 });
check('search opens on Ctrl+K', !!(await until(page, `!!${PALETTE} && document.activeElement.getAttribute('role') === 'combobox'`, 3000)));
for (const [q, want] of [['journey', 'Experience'], ['work', 'Work'], ['résumé', 'Résumé'], ['environment', 'How an alert is handled'], ['email', 'Contact'], ['login', null], ['sign in', 'Sign in'], ['ospf', null], ['r2dock', 'R2Dock'], ['python', null], ['animation', 'Turn animation off']]) {
  await type(page, '[role="combobox"]', q); await sleep(120);
  const found = await page.eval(`[...document.querySelectorAll('[role="option"] span:first-child')].map(e => e.innerText)`);
  check(`search finds "${q}"`, found.length > 0 && (!want || found.includes(want)), JSON.stringify(found.slice(0, 5)));
}
await type(page, '[role="combobox"]', 'zzzz'); await sleep(120);
check('search says when nothing matches', await page.eval(`/Nothing matches/.test(${PALETTE}.innerText)`));
let y0 = (await at(page)).y;
await wheel(page, 700, 800, 500); await sleep(300);
check('search: the page does not scroll behind it', Math.abs((await at(page)).y - y0) < 2);
await type(page, '[role="combobox"]', 'r2dock'); await sleep(120);
await page.key('ArrowDown'); await page.key('ArrowUp'); await page.key('Enter', { text: '\r' }); await sleep(900);
check('search: Enter opens the first match', (await at(page)).p === '/work/r2dock', (await at(page)).p);
await page.key('k', { modifiers: 2 }); await sleep(400); await page.key('Escape'); await sleep(300);
check('search closes on Escape and lets the page go', await page.eval(`!${PALETTE} && getComputedStyle(document.documentElement).overflowY !== 'hidden'`));
check('desktop: no console errors', page.errors.length === 0, JSON.stringify(page.errors.slice(0, 3)));
await page.close();

// ── the phone's menu
for (const [name, viewport] of [['phone', { width: 375, height: 812, dpr: 2, mobile: true }], ['small phone', { width: 320, height: 568, dpr: 2, mobile: true }], ['tablet', { width: 768, height: 1024, dpr: 1, mobile: true }]]) {
  page = await Page.open();
  await page.viewport(viewport);
  await page.goto(BASE + '/', { settle: 900 });
  const MENU = `document.getElementById('mobile-menu')`, toggle = `document.querySelector('[aria-controls="mobile-menu"]')`;
  await press(page, toggle); await sleep(350);
  check(`${name}: the menu opens over the whole page and holds it still`, await page.eval(`(() => { const r = ${MENU}?.getBoundingClientRect(); return !!r && r.bottom >= innerHeight - 1 && r.width >= innerWidth - 1 && getComputedStyle(document.documentElement).overflowY === 'hidden'; })()`));
  const rows = await page.eval(`[...${MENU}.querySelectorAll('a, button')].map(e => ({ t: e.innerText.trim(), h: e.getBoundingClientRect().height }))`);
  check(`${name}: every place is in it, each easy to press`, ['Work', 'About', 'Books', 'Videos', 'Résumé', 'Contact', 'Search'].every(t => rows.some(r => r.t === t && r.h >= 44)), JSON.stringify(rows));
  await page.key('Tab'); 
  check(`${name}: the page behind cannot be reached with Tab`, await (async () => { for (let i = 0; i < 14; i++) { if (!(await page.eval(`!document.activeElement || document.activeElement === document.body || !!document.activeElement.closest('nav')`))) return false; await page.key('Tab'); } return true; })(), await page.eval(`document.activeElement?.outerHTML.slice(0, 120)`));
  await page.key('Escape'); await sleep(300);
  check(`${name}: Escape closes it and lets the page go`, await page.eval(`!${MENU} && getComputedStyle(document.documentElement).overflowY !== 'hidden'`));
  await press(page, toggle); await sleep(300);
  await page.eval(`${nav('Contact')}.scrollIntoView({ block: 'nearest' }), 1`); await press(page, nav('Contact')); await until(page, `Math.abs(document.getElementById('contact').getBoundingClientRect().top) < 90`, 5000); await sleep(500);
  check(`${name}: Contact goes to the section with the menu closed`, await page.eval(`!${MENU}`) && await headed(page, 'contact'), String(await top(page, 'contact')));
  await press(page, toggle); await sleep(300);
  await page.eval(`[...${MENU}.querySelectorAll('button')].find(b => b.innerText.trim() === 'Search').click(), 1`);
  check(`${name}: Search opens from it`, !!(await until(page, `!!${PALETTE}`, 3000)));
  await page.key('Escape'); await sleep(300);
  await press(page, toggle); await sleep(300);
  await press(page, nav('Books')); await sleep(1000);
  s = await at(page);
  check(`${name}: Books opens at the top with the menu closed`, s.p === '/books' && s.y === 0 && await page.eval(`!${MENU}`), JSON.stringify(s));
  check(`${name}: no console errors`, page.errors.length === 0, JSON.stringify(page.errors.slice(0, 3)));
  await page.close();
}

// ── the bar fits: nothing past the page margin, nothing on top of anything else
for (const [w, mobile, h = 800] of [[320, true], [375, true], [640, true], [640, true, 360], [667, true, 375], [812, true, 375], [979, false], [980, false], [1024, false], [1440, false], [2560, false]]) {
  page = await Page.open();
  await page.viewport({ width: w, height: h, dpr: 1, mobile });
  for (const route of ['/', '/videos']) {
    await page.goto(BASE + route, { settle: 700 });
    const row = await page.eval(`(() => {
      const row = document.querySelector('nav > div'), cs = getComputedStyle(row), box = row.getBoundingClientRect();
      const parts = [...row.querySelectorAll('a, button')].filter(e => e.getBoundingClientRect().width > 0).map(e => { const r = e.getBoundingClientRect(); return { t: e.innerText.trim(), l: r.left, r: r.right, end: r.right - parseFloat(getComputedStyle(e).paddingRight), h: r.height, lines: e.getClientRects().length }; });
      return { left: box.left + parseFloat(cs.paddingLeft), right: box.right - parseFloat(cs.paddingRight), parts };
    })()`);
    const over = row.parts.filter(b => b.end > row.right + 1).map(b => b.t), clash = row.parts.slice(1).filter((b, i) => b.l < row.parts[i].r - 0.5).map(b => b.t), small = row.parts.filter(b => b.h < 44).map(b => b.t);
    check(`bar @${w} ${route}: fits, and every part can be pressed`, row.parts.length > 2 && !over.length && !clash.length && !small.length, JSON.stringify({ over, clash, small }));
  }
  await page.close();
}

// ── the ring beside the certification in progress turns while it can be seen,
//    and only then
for (const [name, viewport] of [['desktop', { width: 1440, height: 900, dpr: 1 }], ['phone', { width: 375, height: 812, dpr: 2, mobile: true }]]) {
  page = await Page.open();
  await page.viewport(viewport);
  await page.goto(BASE + '/', { settle: 900 });
  const RING = `document.querySelector('#experience li svg')`;
  const angle = () => page.eval(`getComputedStyle(${RING}).transform`);
  let a = await angle(); await sleep(300);
  check(`ring, ${name}: still while it is off screen`, a === await angle(), a);
  await page.eval(`${RING}.scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(600);
  a = await angle(); await sleep(300);
  check(`ring, ${name}: turning when it is on screen`, a !== await angle(), a);
  await page.eval(`localStorage.setItem('motion', 'reduce'), 1`);
  await page.goto(BASE + '/', { settle: 500 });
  await page.eval(`${RING}.scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(500);
  a = await angle(); await sleep(300);
  check(`ring, ${name}: still for someone who asked for less motion`, a === await angle(), a);
  await page.eval(`localStorage.removeItem('motion'), 1`);
  await page.close();
}

// ── the animation switch in the footer, and that it is remembered
page = await Page.open();
await page.viewport({ width: 1440, height: 900, dpr: 1 });
await page.goto(BASE + '/resume', { settle: 600 });
const motion = () => page.eval(`document.documentElement.dataset.motion ?? 'full'`);
const before = await motion();
await page.eval(`[...document.querySelectorAll('footer button')].find(b => /animation/i.test(b.innerText)).click(), 1`); await sleep(200);
const after = await motion();
await page.goto(BASE + '/videos', { settle: 500 });
check('the animation switch works and is remembered', before !== after && await motion() === after, `${before}, ${after}, ${await motion()}`);
await page.eval(`localStorage.clear(), 1`);
await page.close();

// ── a tab left open while a new version is published: its files are gone
page = await Page.open();
await page.viewport({ width: 1440, height: 900, dpr: 1 });
await page.send('Network.enable');
// The live server lets a browser keep these files, and a kept one is never asked for.
await page.send('Network.setCacheDisabled', { cacheDisabled: true });
let gone = true, asked = 0;
await page.send('Fetch.enable', { patterns: [{ urlPattern: '*/assets/Resume-*' }] });
page.on('Fetch.requestPaused', e => { asked++; void (gone ? page.send('Fetch.fulfillRequest', { requestId: e.requestId, responseCode: 404 }) : page.send('Fetch.continueRequest', { requestId: e.requestId })); });
page.on('Page.frameNavigated', e => { if (gone === 'once' && !e.frame.parentId) gone = false; });
const heading = () => page.eval(`document.querySelector('main h1')?.innerText ?? ''`);
await page.goto(BASE + '/videos', { settle: 800 });
gone = 'once';
await press(page, nav('Résumé')); await until(page, `document.querySelector('main h1')?.innerText.startsWith('Vijaysingh')`, 6000);
check('a page whose file was replaced loads itself again', (await at(page)).p === '/resume' && /^Vijaysingh/.test(await heading()) && asked >= 2, `${await heading()} asked ${asked}`);
gone = true;
await page.goto(BASE + '/videos', { settle: 800 });
await press(page, nav('Résumé')); await until(page, `!!document.querySelector('[role="alert"] button')`, 6000);
check('a page that cannot load says so, once, and keeps the menu', await heading() === 'This page did not load' && await page.eval(`!!${nav('Books')}`), await heading());
await press(page, nav('Videos')); await sleep(600);
check('and the other pages still open from there', (await at(page)).p === '/videos' && await heading() !== 'This page did not load', await heading());
await page.close();

// ── leaving while a page is still arriving: Safari and Firefox drop its file, which is not a missing one
page = await Page.open();
await page.viewport({ width: 1440, height: 900, dpr: 1 });
await page.send('Network.enable');
await page.send('Network.setCacheDisabled', { cacheDisabled: true });
await page.send('Fetch.enable', { patterns: [{ urlPattern: '*/assets/Resume-*' }, { urlPattern: '*/books' }] });
let held = null, slowed = 0;
page.on('Fetch.requestPaused', async e => {
  if (e.request.url.includes('/assets/Resume-')) { held = e.requestId; return; }
  if (!slowed++) await sleep(1500);
  void page.send('Fetch.continueRequest', { requestId: e.requestId }).catch(() => {});
});
await page.goto(BASE + '/videos', { settle: 800 });
await press(page, nav('Résumé')); await sleep(300);
await page.eval(`setTimeout(() => { location.href = '/books'; }), 1`); await sleep(400);
if (held) await page.send('Fetch.failRequest', { requestId: held, errorReason: 'Aborted' }).catch(() => {});
await sleep(4000);
check('leaving a page that is still arriving goes where it was told', !!held && slowed > 0 && (await at(page)).p === '/books', `${(await at(page)).p} held ${!!held} asked ${slowed}`);
await page.close();

done();
