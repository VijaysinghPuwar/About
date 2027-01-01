// TOC Extractor's page: what it does with a chapter that fails is what the app did, for every
// save that was recorded; its text is the recorded text; the picture, the numbers and the folder
// are one moment of one save; the films play with their parts; and it works without WebGL or with less motion.
//
//   node scripts/verify/toc-test.mjs             against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite, until } from './fixtures.mjs';
import { BOOKS, CHAPTERS, CLOCK, EMPTY, LAST, fileName, ranges, save } from '../../src/components/toc/save.ts';
import { GAP, LEAF, PAGE, covers, inBook, middle, pose, slot, state, times } from '../../src/components/toc/row.ts';

const { check, done } = suite();
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const list = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);

// ── the rule, against every save made with the app
check('recorded: 24 saves of 11 books', BOOKS.length === 11 && BOOKS.flat().length === 24, `${BOOKS.length} ${BOOKS.flat().length}`);
for (const [i, book] of BOOKS.entries()) {
  let folder = EMPTY;
  for (const s of book) {
    const got = save(folder, s.from, s.to, s.failing), name = `book ${i + 1}, ${s.from}-${s.to} without ${ranges(s.failing) || 'a gap'}`;
    folder = got;
    check(`${name}: fetches what the app fetched`, same(got.asked.filter(n => !got.missing.includes(n)), s.fetched) && same(got.missing, s.missing));
    check(`${name}: leaves the files the app left`, same(got.files.map(fileName), s.files), `${got.files.map(fileName)} | ${s.files}`);
    check(`${name}: says what the app wrote`, same(got.log, s.log), `${got.log} | ${s.log}`);
  }
}
// ── and for any other: a name never says more than the book has
let wrong = 0;
for (let k = 0; k < 2000; k++) {
  let seed = k * 7919 + 13; const chance = () => (seed = (seed * 16807) % 2147483647) / 2147483647, failing = list(1, LAST).filter(() => chance() < (k % 9) / 9), r = save(EMPTY, 1, LAST, failing);
  if (r.book ? !list(...r.book).every(n => r.saved.includes(n)) || r.saved.includes(r.book[1] + 1) || r.book[0] !== r.saved[0] : r.saved.length) wrong++;
  const next = save(r, 1, LAST, []);
  if (next.asked.join() !== failing.join() || next.files.map(fileName).join() !== 'The Lighthouse 1-24.txt') wrong++;
}
check('2,000 other sets of failures: the book is unbroken, and the next save fills it', wrong === 0, String(wrong));

// ── the chapters, against the text that was saved
check('24 chapters, in order', CHAPTERS.length === 24 && CHAPTERS.every((c, i) => c.n === i + 1));
for (const c of CHAPTERS) check(`chapter ${c.n}: as many words as the app counted`, c.lines.filter(l => !l.by).reduce((n, l) => n + l.text.split(/\s+/).length, 0) === c.saved);
check('chapter 9 is the only one that lost a line of its story, 49 words with the rest', CHAPTERS.filter(c => c.missed).map(c => `${c.n} ${c.left}`).join() === '9 49' && CHAPTERS[8].lines.some(l => l.by === 'notice' && l.text === CHAPTERS[8].missed));
check('the clock: six tries at 17, and a page every 15 seconds after them', CLOCK.loads.filter(l => !l.ok).map(l => l.n).join() === '17,17,17,17,17,17' && CLOCK.loads.filter(l => l.n > 17).every((l, i, a) => !i || Math.abs(l.at - a[i - 1].at - 15) < 0.1) && CLOCK.waits.map(w => w.wait).join() === '6,20,40,60,60');

// ── the picture as numbers
const start = failing => ({ before: EMPTY, book: null, after: save(EMPTY, 1, LAST, failing) }), again = p => ({ before: p.after, book: p.after.book, after: save(p.after, 1, LAST, []) });
for (const per of [8, 12, 24]) {
  const hidden = list(1, 23).filter(b => Math.abs(middle([1, b], per)[0] - slot(b + 1, per).at[0]) < 0.115);
  check(`${per} to a row: the book never stands before its gap`, hidden.length === 0, hidden.join());
  const p = start([17]), q = again(p), end = times(p).end, near = (a, b) => Math.hypot(...a.at.map((v, i) => v - b.at[i])) < 1e-6 && a.yaw === b.yaw;
  check(`${per} to a row: pages end in the book or in their place`, list(1, 24).every(n => { const at = pose(p, n, end, per); return n === 17 ? !at : near(at, n < 17 ? inBook(n, [1, 16], per) : slot(n, per)); }));
  check(`${per} to a row: the next save starts where the last one ended`, list(1, 24).every(n => { const a = pose(p, n, end, per), b = pose(q, n, 0, per); return n === 17 ? !b : near(a, b); }));
  const c = covers(q, times(q).end, per);
  check(`${per} to a row: the covers close on all 24`, c.up === 0 && c.book.join() === '1,24' && c.cover.deep > 24 * LEAF && c.cover.deep < 24 * LEAF + 0.01);
}
check('two pages in a row do not touch', GAP * Math.cos((90 - 52) * Math.PI / 180) > PAGE[2] * 2);
check('a chapter that fails is never shown as saved', list(0, 60).every(t => state(start([5, 9]), 5, t / 10) !== 'saved'));

const open = async (vp, before = '') => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Network.enable');
  page.away = [];
  page.on('Network.requestWillBeSent', e => { if (/^http/.test(e.request.url) && new URL(e.request.url).origin !== new URL(BASE).origin) page.away.push(e.request.url); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch { /* about:blank has none. */ } ${before}` });
  await arrive(page, BASE + '/work/toc-extractor', '.toc-stage', 500);
  page.ready = await until(page, `!!document.querySelector('.toc-stage canvas')?.dataset.ready || !!document.querySelector('.toc-flat')`, 15000);
  await page.eval(`document.querySelector('.toc-stage').scrollIntoView({ block: 'center', behavior: 'instant' }), 1`);
  return page;
};
const press = async (page, js) => {
  await page.eval(`(${js}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(120);
  await page.click(...await page.eval(`(() => { const r = (${js}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`));
};
const over = page => until(page, `document.querySelector('.toc').dataset.over === 'true'`, 12000);
const told = page => page.eval(`document.querySelector('.toc-stage canvas').scene.told`);
const files = page => page.eval(`[...document.querySelectorAll('.toc-folder li b')].map(b => b.textContent).join()`);
const log = page => page.eval(`[...document.querySelectorAll('.toc-log p')].map(b => b.textContent)`);
const pick = (page, n) => page.eval(`document.querySelectorAll('.toc-pick button')[${n - 1}].click(), 1`);
const go = page => page.eval(`document.querySelector('.toc-said button').click(), 1`);
const move = (page, x, y) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
/** A place on a page of the row that no other page covers, and the same for the book. */
const spot = (page, n) => page.eval(`(() => { const c = document.querySelector('.toc-stage canvas'), r = c.getBoundingClientRect(), q = c.scene.place(${n}); return [r.left + q.right - 8, r.top + (q.top + q.bottom) / 2]; })()`);

for (const vp of [{ width: 1440, height: 900, dpr: 1 }, { width: 1280, height: 720, dpr: 1 }, { width: 1024, height: 768, dpr: 1 }, { width: 1920, height: 1080, dpr: 1 }, { width: 820, height: 1180, dpr: 1 }, { width: 393, height: 659, dpr: 2, mobile: true }, { width: 320, height: 568, dpr: 2, mobile: true }, { width: 734, height: 331, dpr: 2, mobile: true }]) {
  const at = `${vp.width}x${vp.height}`, page = await open(vp), top = q => page.eval(`document.querySelector('${q}').getBoundingClientRect().top + scrollY`);
  check(`${at}: the picture is there`, page.ready && !await page.eval(`!!document.querySelector('.toc-flat')`));
  const before = [await top('.toc-pick'), await top('.toc-read')];
  await until(page, `document.querySelector('.toc-stage canvas').scene.told.t > 1`, 5000);
  const mid = await page.eval(`({ p: +document.querySelector('.toc-said p').textContent.split(' ')[0], b: document.querySelectorAll('.toc-pick [data-is=saved]').length, s: document.querySelector('.toc-folder li:last-child span').textContent })`);
  check(`${at}: on the way, the words, the numbers and the folder agree`, mid.p === mid.b && mid.s.startsWith(`${mid.p} file`), JSON.stringify(mid));
  check(`${at}: the first save ends`, await over(page));
  let t = await told(page);
  check(`${at}: 23 pages, a book of 1 to 16, and 17 missing`, t.shown === 23 && t.book.join() === '1,16' && t.missing.join() === '17', JSON.stringify(t));
  check(`${at}: the folder and the log are the recorded ones`, await files(page) === 'The Lighthouse 1-16.txt' && same(await log(page), BOOKS[0][0].log));
  const fits = n => page.eval(`(() => { const s = document.querySelector('.toc-stage canvas').scene, q = s.place(${n}), [w, h] = s.size; return q.left > -1 && q.right < w + 1 && q.top > -1 && q.bottom < h + 1; })()`);
  check(`${at}: everything is inside the picture`, (await Promise.all([1, 16, 18, 24].map(fits))).every(Boolean));
  const f = await page.eval(`document.querySelector('.toc-stage canvas').scene.frames`); await sleep(600);
  check(`${at}: and then nothing more is drawn`, await page.eval(`document.querySelector('.toc-stage canvas').scene.frames`) === f);
  await go(page); await sleep(100);
  check(`${at}: the button waits while it saves`, await page.eval(`document.querySelector('.toc-said button').disabled`));
  await over(page); t = await told(page);
  check(`${at}: saved again, the book is whole`, t.book.join() === '1,24' && !t.missing.length && await files(page) === 'The Lighthouse 1-24.txt' && same(await log(page), BOOKS[0][1].log), JSON.stringify([t, await log(page)]));
  check(`${at}: the book is inside the picture`, (await Promise.all([1, 24].map(fits))).every(Boolean));
  check(`${at}: nothing below moved`, Math.abs(await top('.toc-pick') - before[0]) < 1 && Math.abs(await top('.toc-read') - before[1]) < 1, JSON.stringify([before, await top('.toc-pick'), await top('.toc-read')]));
  for (const n of [2, 4, 6, 17]) await pick(page, n);
  await over(page);
  check(`${at}: nor with more gaps to tell of`, Math.abs(await top('.toc-pick') - before[0]) < 1 && Math.abs(await top('.toc-read') - before[1]) < 1, JSON.stringify([before, await top('.toc-pick'), await top('.toc-read')]));
  check(`${at}: nothing is wider than the screen`, await page.eval(`document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.toc *, .toc-read *, .toc-busy *, .toc-film *')].every(e => e.closest('.toc-stage') || !e.offsetWidth || e.getBoundingClientRect().right <= innerWidth + 1)`));
  check(`${at}: no errors, and nothing asked of anyone else`, !page.errors.length && !page.away.length, JSON.stringify([page.errors, page.away]));
  await page.close();
}

// ── the visitor's own gaps, the pages, and the chapter below
{
  const page = await open({ width: 1440, height: 900, dpr: 1 });
  await over(page);
  await pick(page, 5); await over(page);
  check('5 and 17 fail: the book is 1 to 4', (await told(page)).book.join() === '1,4' && await files(page) === 'The Lighthouse 1-4.txt' && (await told(page)).missing.join() === '5,17');
  await pick(page, 17); await pick(page, 5); await pick(page, 1); await over(page);
  check('1 fails: the book starts at 2', await files(page) === 'The Lighthouse 2-24.txt' && await page.eval(`document.querySelector('.toc-said h2').textContent`) === 'The book starts at 2');
  await pick(page, 1); await over(page);
  check('none fail: all 24 at once, and it can start again', await files(page) === 'The Lighthouse 1-24.txt' && await page.eval(`document.querySelector('.toc-said button').textContent.trim()`) === 'Start again');
  for (let n = 1; n <= 24; n++) await pick(page, n);
  await over(page);
  check('all fail: there is no book, and the page says so', await files(page) === 'No book yet' && (await told(page)).shown === 0 && (await page.eval(`document.querySelector('.toc-said h2').textContent`)).startsWith('No chapter came'));
  await go(page); await over(page);
  check('and the next save has all of it', await files(page) === 'The Lighthouse 1-24.txt');
  for (let n = 1; n <= 24; n++) if (n !== 17) await pick(page, n);
  await over(page);

  await move(page, ...await spot(page, 20)); await sleep(500);
  check('pointed at: page 20 stands up and says its name', (await told(page)).found === 20 && (await page.eval(`document.querySelector('.toc-tip').textContent`)).startsWith('20. Homecoming'), JSON.stringify(await told(page)));
  await move(page, 5, 5); await sleep(400);
  check('and lets go', (await told(page)).found === null);
  const [x, y] = await spot(page, 20);
  for (const type of ['mousePressed', 'mouseReleased']) await page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
  await sleep(1400);
  const sheet = () => page.eval(`(() => { const d = document.querySelector('.toc-sheet [data-on]'); return { title: d.querySelector('h3').textContent, text: [...d.querySelectorAll('p')].map(p => p.textContent).join('\\n'), status: document.querySelector('.toc-status').textContent, top: document.querySelector('.toc-read').getBoundingClientRect().top }; })()`);
  let s = await sheet();
  check('pressed: chapter 20 opens below as it is in the file', s.title === 'Homecoming' && s.text === CHAPTERS[19].lines.filter(l => !l.by).map(l => l.text).join('\n') && s.status === `Saved, ${CHAPTERS[19].saved} words` && s.top > 0 && s.top < 200, JSON.stringify(s));
  const tap = label => page.eval(`[...document.querySelectorAll('.toc-read button')].find(b => (b.getAttribute('aria-label') ?? b.textContent) === ${JSON.stringify(label)}).click(), 1`);
  await tap('Go to chapter 9'); await tap('On the site'); await sleep(100); s = await sheet();
  check('chapter 9: the paragraph in a box is marked, and the app’s own words stand under it', s.text.includes('Keepers are reminded') && s.status === 'Saved, but 49 words on the page were left out: check it' && await page.eval(`document.querySelectorAll('.toc-sheet [data-on] [data-story]').length`) === 1, JSON.stringify(s));
  await tap('In the file'); await sleep(100);
  check('and in the file it is not there', !(await sheet()).text.includes('Keepers are reminded'));
  for (let n = 9; n < 25; n++) await tap('Next chapter');
  await sleep(100);
  check('after 24 comes 1', (await sheet()).title === CHAPTERS[0].title);

  await page.eval(`document.querySelector('.toc-clock').scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(300);
  const [cx, cy, cw] = await page.eval(`(() => { const r = document.querySelector('.toc-clock').getBoundingClientRect(); return [r.left, r.top + 40, r.width]; })()`);
  await move(page, cx + cw * CLOCK.loads.filter(l => !l.ok).at(-1).at / CLOCK.long, cy); await sleep(150);
  check('the clock: the last try says when and which', await page.eval(`document.querySelector('.toc-busy figcaption').textContent`) === '3:23, chapter 17: the site was busy, try 6 of 6', await page.eval(`document.querySelector('.toc-busy figcaption').textContent`));
  await page.close();
}

// ── the two films: the app at work and the extension, with their parts
for (const vp of [{ width: 1440, height: 900, dpr: 1 }, { width: 393, height: 659, dpr: 2, mobile: true }, { width: 734, height: 331, dpr: 2, mobile: true }, { width: 820, height: 1180, dpr: 1, mobile: true }]) {
  const at = `${vp.width}x${vp.height}`, page = await open(vp), phone = Math.min(vp.width, vp.height) < 500;
  const got = []; page.on('Network.requestWillBeSent', e => { if (e.request.url.endsWith('.mp4')) got.push(e.request.url.split('/').at(-1)); });
  for (const [name, box, long, parts] of [['app', '.toc-app', 45.44, 5], ['chrome', '.toc-chrome', 16.7, 3]]) {
    const q = `document.querySelector('${box} video')`, bar = `document.querySelectorAll('${box} li button')`;
    check(`${at}, ${name}: its film is not asked for before it is seen`, !got.some(f => f.startsWith(name)), got.join());
    const under = () => page.eval(`document.querySelector('#download').getBoundingClientRect().top + scrollY`), before = await under();
    await page.eval(`${q}.scrollIntoView({ block: 'center', behavior: 'instant' }), 1`);
    check(`${at}, ${name}: it plays when it is seen`, await until(page, `!${q}.paused && ${q}.currentTime > 0.2`, 8000));
    const film = await page.eval(`({ long: ${q}.duration, w: ${q}.videoWidth / ${q}.videoHeight, box: ${q}.clientWidth / ${q}.clientHeight, n: ${bar}.length })`);
    check(`${at}, ${name}: the right film, as long as its parts, and not stretched`, got.filter(f => f.startsWith(name)).join() === `${name}${phone ? '-small' : ''}.mp4` && Math.abs(film.long - long) < 0.3 && film.n === parts && Math.abs(film.w - film.box) < 0.02, JSON.stringify([got, film]));
    await page.eval(`${bar}[${parts - 1}].click(), 1`); await sleep(500);
    const now = await page.eval(`({ t: ${q}.currentTime, on: [...${bar}].findIndex(b => b.hasAttribute('aria-current')), full: [...document.querySelectorAll('${box} li i')].filter(i => i.style.transform === 'scaleX(1)').length, says: document.querySelector('${box} .toc-now [data-on] b').textContent === ${bar}[${parts - 1}].textContent })`);
    check(`${at}, ${name}: a part that is pressed is the one that runs`, now.t > long * 0.7 && now.on === parts - 1 && now.full === parts - 1 && now.says, JSON.stringify(now));
    check(`${at}, ${name}: nothing below moved`, Math.abs(await under() - before) < 1);
    await page.eval(`document.querySelector('${box} [aria-label="Pause the film"]').click(), 1`); await sleep(200);
    check(`${at}, ${name}: it can be stopped`, await page.eval(`${q}.paused`));
  }
  check(`${at}: no errors from the films`, !page.errors.length, page.errors.join());
  await page.close();
}

// ── the newest version, whichever that is: GitHub's answer is made up here
{
  const ENDS = [['Google Chrome', 'chrome-companion.zip'], ['macOS, Apple silicon', 'macos-arm64.dmg'], ['macOS, Intel', 'macos-x64.dmg'], ['Windows', 'windows-x64-setup.exe']], REPO = 'https://github.com/VijaysinghPuwar/TOC_Extractor/releases';
  const page = await open({ width: 1440, height: 900, dpr: 1 }), label = l => `document.querySelector('[aria-label=${JSON.stringify(l)}]')`;
  let answer = 200, went = [];
  await page.send('Fetch.enable', { patterns: [{ urlPattern: '*github.com/*' }] });
  page.on('Fetch.requestPaused', e => {
    const { url } = e.request;
    if (!url.startsWith('https://api.')) { went.push(url); return page.send('Fetch.failRequest', { requestId: e.requestId, errorReason: 'Aborted' }); }
    const files = ENDS.map(([, end]) => ({ name: `TOC-Extractor-9.8.7-${end}`, browser_download_url: `${REPO}/download/v9.8.7/TOC-Extractor-9.8.7-${end}` }));
    return page.send('Fetch.fulfillRequest', { requestId: e.requestId, responseCode: answer, responseHeaders: [{ name: 'access-control-allow-origin', value: '*' }], body: Buffer.from(JSON.stringify({ tag_name: 'v9.8.7', assets: files })).toString('base64') });
  });
  for (const [name, end] of ENDS) {
    went = []; await press(page, label(`Download TOC Extractor for ${name}`)); await sleep(400);
    check(`download, ${name}: the newest file for it`, went.join() === `${REPO}/download/v9.8.7/TOC-Extractor-9.8.7-${end}`, went.join());
  }
  answer = 403; went = []; await press(page, label('Download TOC Extractor for Windows')); await sleep(400);
  check('download: when GitHub does not say, its releases page opens', went.join() === `${REPO}/latest`, went.join());
  await page.close();
}

// ── less motion, no WebGL, and WebGL taken away
let page = await open({ width: 1440, height: 900, dpr: 1 }, `localStorage.setItem('motion', 'reduce');`);
await sleep(400);
let t = await told(page); const f = await page.eval(`document.querySelector('.toc-stage canvas').scene.frames`); await sleep(800);
check('less motion: it is there as it ended, and holds still', t.t === t.end && t.book.join() === '1,16' && await page.eval(`document.querySelector('.toc-stage canvas').scene.frames`) === f, JSON.stringify(t));
await go(page); await sleep(200); t = await told(page);
check('less motion: saving again is one step', t.t === t.end && t.book.join() === '1,24' && await files(page) === 'The Lighthouse 1-24.txt');
await page.eval(`document.querySelector('.toc-app video').scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(900);
check('less motion: a film waits to be asked', await page.eval(`document.querySelector('.toc-app video').paused && !document.querySelector('.toc-app video').src`));
await page.eval(`document.querySelector('.toc-app [aria-label="Play the film"]').click(), 1`);
check('and then plays', await until(page, `!document.querySelector('.toc-app video').paused`, 8000));
await page.close();
page = await open({ width: 393, height: 659, dpr: 2, mobile: true }, `const had = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : had.call(this, k, o); };`);
await over(page);
const flat = () => page.eval(`[document.querySelectorAll('.toc-flat [data-kept]').length, document.querySelectorAll('.toc-flat [data-is=missing]').length, document.querySelectorAll('.toc-flat [data-is]').length].join()`);
check('no WebGL: a drawing of the same row, and it follows', await flat() === '16,1,24', await flat());
await go(page); await sleep(200); await over(page);
check('no WebGL: also when it is saved again', await flat() === '24,0,24' && !page.errors.length, `${await flat()} ${page.errors}`);
await page.close();
page = await open({ width: 1440, height: 900, dpr: 1 });
await page.eval(`document.querySelector('.toc-stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(), 1`);
check('graphics taken away: the drawing takes over', await until(page, `!!document.querySelector('.toc-flat')`) && !page.errors.length, JSON.stringify(page.errors));
await page.close();

done();
