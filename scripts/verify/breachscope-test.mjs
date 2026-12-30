// The BreachScope page: the globe turns, can be turned and goes where it is
// told, the record points at itself, and the film plays. None of it runs when
// nobody is looking or motion is off, and the page is whole without WebGL.
//
//   node scripts/verify/breachscope-test.mjs            against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite, until } from './fixtures.mjs';
import { BOTNETS, COUNTRIES, FEEDS, REPORTS, SCANNING } from '../../src/components/breachscope/day.ts';
import { sunAt } from '../../src/components/breachscope/sun.ts';

const { check, done } = suite();
const URL_ = BASE + '/work/breachscope';
const label = t => `[...document.querySelectorAll('main button')].find(b => (b.getAttribute('aria-label') ?? b.innerText).trim() === ${JSON.stringify(t)})`;
const country = n => `[...document.querySelectorAll('main button')].find(b => b.innerText.startsWith(${JSON.stringify(n)}))`;
const press = async (page, js) => {
  await page.eval(`(${js}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(150);
  const c = await page.eval(`(() => { const r = (${js}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await page.click(...c);
};
const show = (page, sel) => page.eval(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`);
const view = page => page.eval(`document.querySelector('header canvas')?.view`);
const globe = `document.querySelector('header [role="img"]')`;
const open = async (vp, before) => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Network.enable');
  page.files = [];
  page.on('Network.requestWillBeSent', e => { const f = e.request.url.split('/projects/breachscope/')[1]; if (f) page.files.push(f); });
  // The suites share one browser, and one before this may have left less motion switched on.
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch { /* about:blank has none. */ } ${before ?? ''}` });
  await arrive(page, URL_, 'header [role="img"]');
  return page;
};
const near = (a, b, by) => Math.abs(((a - b + 540) % 360) - 180) <= by;

// ── the Sun, against the almanac: a solstice, an equinox, and noon at Greenwich
const [dec, mar] = [sunAt(Date.parse('2026-12-21T20:50:00Z')), sunAt(Date.parse('2026-03-20T14:46:00Z'))], noon = sunAt(Date.parse('2026-04-15T12:00:00Z'));
check('the Sun: over the tropic in December, the equator in March, and Greenwich at noon', Math.abs(dec.lat + 23.44) < 0.02 && Math.abs(mar.lat) < 0.03 && Math.abs(noon.lng) < 0.3, JSON.stringify({ dec, mar, noon }));
check('the day: every report is in a country, and they add up', REPORTS.length === 18 && SCANNING + BOTNETS === 105 && COUNTRIES.reduce((n, c) => n + c.count, 0) === 105);

for (const vp of [{ width: 1440, height: 900, dpr: 1 }, { width: 393, height: 659, dpr: 2, mobile: true }]) {
  const at = `@${vp.width}`, page = await open(vp);
  await show(page, 'header [role="img"]');
  check(`${at} globe: it is drawn`, await until(page, `document.querySelector('header canvas')?.view.dressed`, 9000));
  const a = await view(page); await sleep(1000); const b = await view(page);
  check(`${at} globe: it turns by itself, slowly`, b.turning && !near(a.lng, b.lng, 1) && near(a.lng, b.lng, 5), JSON.stringify([a, b]));
  await sleep(700);
  check(`${at} globe: only the pictures this screen can show`, page.files.includes('day.webp') && !page.files.some(f => /-large/.test(f)), page.files.join(' '));
  check(`${at} globe: the still is gone once it is drawn`, await page.eval(`+getComputedStyle(${globe}.querySelector('img')).opacity === 0`));

  const box = await page.eval(`(() => { const r = ${globe}.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; })()`);
  if (!vp.mobile) {
    const mouse = (type, x, y) => page.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const from = await view(page);
    await mouse('mousePressed', box[0], box[1]); for (const d of [20, 60, 100, 100]) { await mouse('mouseMoved', box[0] - d, box[1] - d / 2); await sleep(60); } await sleep(120); await mouse('mouseReleased', box[0] - 100, box[1] - 50); await sleep(300);
    const to = await view(page), degrees = 100 / (box[2] * 0.43) * 180 / Math.PI;
    check(`${at} globe: the ground stays under the pointer, and it stops turning`, near(to.lng - from.lng, degrees, 4) && to.lat < from.lat - 5 && !to.turning, JSON.stringify({ from, to, degrees }));
    const still = (await view(page)).frames; await sleep(500);
    check(`${at} globe: nothing is drawn while nothing moves`, (await view(page)).frames === still);
  } else {
    const swipe = async (dx, dy) => { const p = (type, x, y) => page.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await p('touchStart', box[0], box[1]); for (let i = 1; i <= 8; i++) { await p('touchMove', box[0] + dx * i / 8, box[1] + dy * i / 8); await sleep(20); } await p('touchEnd'); await sleep(500); };
    const y = await page.eval('scrollY'); await swipe(0, -160);
    check(`${at} globe: a swipe up still scrolls the page`, await page.eval('scrollY') > y + 60, `${y} to ${await page.eval('scrollY')}`);
    await show(page, 'header [role="img"]'); await sleep(200); const from = await view(page); await swipe(-90, 0); const to = await view(page);
    check(`${at} globe: a swipe sideways turns it`, !to.turning && !near(from.lng, to.lng, 12), JSON.stringify([from, to]));
  }

  for (const [name, city, lng, lat] of [['Germany', 'Frankfurt am Main', 8.63, 50.1], ['Japan', 'Osaka', 135.49, 34.71]]) {
    await press(page, country(name)); await sleep(1300);
    const v = await view(page), s = await page.eval(`(() => { const t = ${globe}.querySelector('span'), r = t.getBoundingClientRect(), g = ${globe}.getBoundingClientRect(); return { text: t.innerText, shown: getComputedStyle(t.parentElement).opacity, x: (r.x + r.width / 2 - g.x) / g.width, y: (r.bottom - g.y) / g.height, inside: r.left >= g.left - 1 && r.right <= g.right + 1, said: document.querySelector('header [role="status"]').innerText, on: ${country(name)}.getAttribute('aria-pressed') }; })()`);
    check(`${at} globe: ${name} brings it round, and names the city`, near(v.lng, lng, 0.5) && Math.abs(v.lat - lat) < 0.5 && s.text.startsWith(city) && s.shown === '1' && s.inside && Math.abs(s.x - 0.5) < 0.06 && Math.abs(s.y - 0.48) < 0.08 && s.said.includes(city) && s.on === 'true', JSON.stringify({ v, ...s }));
  }
  await press(page, country('Japan')); await sleep(200);
  check(`${at} globe: pressing it again lets it go`, await page.eval(`${country('Japan')}.getAttribute('aria-pressed') === 'false' && ${globe}.querySelector('span').innerText.trim().length < 2`));
  await press(page, label('Turn the globe')); await sleep(500);
  check(`${at} globe: the button turns it again`, (await view(page)).turning);
  await page.eval(`window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }), 1`); await sleep(400);
  const off = (await view(page)).frames; await sleep(500);
  check(`${at} globe: it is not drawn off the screen`, (await view(page)).frames === off);

  // ── the record
  const list = `document.querySelectorAll('section ol')[0].querySelectorAll('button')`;
  await show(page, 'img[src$="record.webp"]'); await sleep(500);
  for (const i of [0, 4]) {
    await press(page, `${list}[${i}]`); await sleep(1100);
    const r = await page.eval(`(() => { const im = document.querySelector('img[src$="record.webp"]'), m = [...im.parentElement.querySelectorAll('span')], p = im.getBoundingClientRect(), k = m[${i}].getBoundingClientRect(); return { lit: m.map(e => +getComputedStyle(e).opacity), top: (k.top - p.top) / p.height, bottom: (k.bottom - p.top) / p.height, loaded: im.naturalWidth, seen: k.top > 60 && k.bottom < innerHeight }; })()`);
    const [top, bottom] = i ? [671 / 787, 777 / 787] : [276 / 787, 332 / 787];
    check(`${at} record: part ${i + 1} marks its own rows and no others, in view`, r.loaded > 0 && r.seen && r.lit.every((o, k) => o === (k === i ? 1 : 0)) && Math.abs(r.top - top) < 0.004 && Math.abs(r.bottom - bottom) < 0.004, JSON.stringify(r));
  }

  // ── the film, which has no sound
  await show(page, 'video');
  check(`${at} film: it starts by itself`, await until(page, `(() => { const v = document.querySelector('video'); return !v.paused && v.currentTime > 1 && v.muted; })()`, 12000));
  const f = await page.eval(`(() => { const v = document.querySelector('video'); return { long: v.duration, w: v.videoWidth, parts: [...document.querySelectorAll('figure ol button')].map(b => b.getBoundingClientRect().width) }; })()`);
  check(`${at} film: the one for this screen, as long as its strip says`, page.files.filter(n => /mp4/.test(n)).join() === (vp.mobile ? 'zoom-small.mp4' : 'zoom.mp4') && Math.abs(f.long - 18.33) < 0.05 && f.parts.length === 6, JSON.stringify({ ...f, files: page.files }));
  check(`${at} film: no sound button on a film without sound`, !await page.eval(`!!${label('Play with sound')}`));
  await press(page, `document.querySelectorAll('figure ol button')[3]`); await sleep(500);
  check(`${at} film: the Milky Way goes to the Milky Way`, await page.eval(`(() => { const t = document.querySelector('video').currentTime; return t > 9.4 && t < 11.5 && document.querySelectorAll('figure ol button')[3].getAttribute('aria-current') === 'true'; })()`));

  // ── the console and the feeds
  check(`${at} console: the picture for this screen`, await page.eval(`(() => { const i = document.querySelector('picture img'); return i.currentSrc.endsWith(${JSON.stringify(vp.mobile ? 'console-phone.webp' : 'console.webp')}) && i.naturalWidth > 0; })()`));
  const feeds = await page.eval(`[...document.querySelectorAll('section ul li')].map(l => l.innerText.replace(/\\s+/g, ' ')).filter(t => / (On|Off)( |$)/.test(t))`);
  check(`${at} feeds: all seven, with which are on`, feeds.length === FEEDS.length && FEEDS.every((f, i) => feeds[i].includes(f.name) && feeds[i].includes(f.licence) && new RegExp(f.on ? ' On( |$)' : ' Off( |$)').test(feeds[i])), JSON.stringify(feeds));
  check(`${at}: no address of a reported machine in the text`, !await page.eval(`/\\b\\d{1,3}(\\.\\d{1,3}){3}\\b/.test(document.querySelector('main').textContent)`));
  check(`${at}: no errors`, page.errors.length === 0, JSON.stringify(page.errors.slice(0, 2)));
  await page.close();
}

// ── what is drawn: the Earth, pins on it, and the page round it
let page = await open({ width: 1440, height: 900, dpr: 2 }, `localStorage.setItem('motion', 'reduce'); const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return real.call(this, k, k === 'webgl2' ? { ...o, preserveDrawingBuffer: true } : o); };`);
await until(page, `document.querySelector('header canvas')?.view.dressed`, 9000);
check('a fine screen: the finer pictures follow', await until(page, `performance.getEntriesByType('resource').some(e => e.name.endsWith('night-large.webp') && e.responseEnd)`, 12000), page.files.join(' '));
await sleep(800);
const drawn = await page.eval(`(() => {
  const g = document.querySelector('header canvas'), c = document.createElement('canvas'); c.width = c.height = 400; const x = c.getContext('2d'); x.drawImage(g, 0, 0, 400, 400);
  const d = x.getImageData(0, 0, 400, 400).data, at = (u, v) => d[(v * 400 + u) * 4 + 3]; let orange = 0, yellow = 0, solid = 0;
  for (let i = 0; i < d.length; i += 4) { if (d[i + 3] > 200) solid++; if (d[i] > 220 && d[i + 1] > 60 && d[i + 1] < 130 && d[i + 2] < 70) orange++; if (d[i] > 220 && d[i + 1] > 180 && d[i + 2] < 110) yellow++; }
  return { corner: at(6, 6), middle: at(200, 200), solid: solid / 160000, orange, yellow };
})()`);
check('the picture: an Earth with orange and yellow pins, and nothing behind it', drawn.corner === 0 && drawn.middle === 255 && drawn.solid > 0.55 && drawn.solid < 0.62 && drawn.orange > 60 && drawn.yellow > 8, JSON.stringify(drawn));

// ── less motion: it does not turn, and goes at once where it is sent
// The finer pictures are drawn once more when they arrive, which on a slow line is late.
let quiet = await view(page), then = quiet;
for (let i = 0; i < 12; i++) { await sleep(700); then = await view(page); if (then.frames === quiet.frames) break; quiet = then; }
check('less motion: the globe holds still', !then.turning && then.frames === quiet.frames && then.frames <= 4 && then.lng === quiet.lng, JSON.stringify([quiet, then]));
await press(page, country('Germany')); await sleep(250);
check('less motion: a country is there at once', near((await view(page)).lng, 8.63, 0.5));
check('less motion: the film is not fetched', !page.files.some(f => /mp4/.test(f)));
await page.close();

// ── the graphics taken away, as a phone does to a page left in the background
page = await open({ width: 393, height: 659, dpr: 2, mobile: true });
await until(page, `document.querySelector('header canvas')?.view.dressed`, 9000); await press(page, country('Germany')); await sleep(1200);
await page.eval(`(window.first = document.querySelector('header canvas')).getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(), 1`); await sleep(60);
check('graphics lost: the still is there at once', await page.eval(`+getComputedStyle(${globe}.querySelector('img')).opacity > 0 || document.querySelector('header canvas').view.dressed`));
check('graphics lost: the globe comes back', await until(page, `(() => { const all = document.querySelectorAll('header canvas'); return all.length === 1 && all[0] !== window.first && all[0].view.dressed; })()`, 9000));
await sleep(500);
const again = await view(page);
check('graphics lost: it is as it was left', near(again.lng, 8.63, 0.5) && !again.turning && await page.eval(`+getComputedStyle(${globe}.querySelector('img')).opacity === 0 && ${globe}.querySelector('span').innerText.startsWith('Frankfurt') && getComputedStyle(${globe}.querySelector('span').parentElement).opacity === '1'`), JSON.stringify(again));
await press(page, label('Turn the globe')); await sleep(500);
check('graphics lost: and it turns again', !near((await view(page)).lng, again.lng, 0.5));
await page.close();

// ── the smallest phone: the name is one long word, and must not push the page out
page = await open({ width: 320, height: 460, dpr: 2, mobile: true });
const out = await page.eval(`(() => { const edge = innerWidth - parseFloat(getComputedStyle(document.querySelector('article')).paddingRight) + 1; const name = document.querySelector('h1'), r = document.createRange(); r.selectNodeContents(name); return [...document.querySelectorAll('article > header, article > header > *, article > section, article > section > *')].filter(e => e.getBoundingClientRect().right > edge).map(e => e.tagName).concat(r.getBoundingClientRect().right > edge ? ['the name'] : []); })()`);
check('@320: nothing reaches past the margin', out.length === 0, JSON.stringify(out));
await page.close();

// ── no WebGL: the still stays, and the list still says where they are
page = await open({ width: 393, height: 659, dpr: 2, mobile: true }, `const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : real.call(this, k, o); };`);
await sleep(600); await press(page, country('United States')); await sleep(200);
check('no WebGL: the still stays and the list answers', await page.eval(`!document.querySelector('header canvas') && getComputedStyle(${globe}.querySelector('img')).opacity === '1' && ${globe}.querySelector('img').naturalWidth > 0 && /11 cities, most in Santa Clara/.test(document.querySelector('header [role="status"]').innerText)`));
check('no WebGL: no button for a globe that is not there', !await page.eval(`!!(${label('Turn the globe')} || ${label('Stop the globe')})`));
check('no WebGL: no errors', page.errors.length === 0, JSON.stringify(page.errors.slice(0, 2)));
await page.close();

done();
