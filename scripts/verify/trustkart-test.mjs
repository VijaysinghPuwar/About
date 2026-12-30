// The TrustKart page: the races are the ones that were recorded, the picture and the
// numbers say what the words say, the film plays, the answers are the store's own,
// nothing asks the store for anything, and the page still works without WebGL or
// with less motion.
//
//   node scripts/verify/trustkart-test.mjs            against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite, until } from './fixtures.mjs';
import { BUY, CART, COUNT, FAR, NEAR, ORDER, RACES, SHOPPERS, SOLD_OUT, STEPS, STOCK, YOU, lasts, pose, says, seat, shoppers, starts, told } from '../../src/components/trustkart/model.ts';

const { check, done } = suite();

// ── the races, as the database wrote them down
check('races: twelve of them, twelve shoppers in each', RACES.length === 12 && RACES.every(r => r.length === SHOPPERS));
/** Who the store itself said yes to in each of them, in the order they paid. */
const WON = ['6 8 7', '4 9 6', '2 10 6', '1 3 4', '2 6 8', '1 9 2', '2 1 10', '7 4 6', '8 7 0', '5 1 9', '11 10 7', '3 10 11'];
for (const [race, won] of WON.entries()) {
  const all = shoppers(race), sold = all.filter(s => s.sold), t = `race ${race + 1}`;
  check(`${t}: the three who paid are the three the store sold to`, sold.map(s => s.i).join(' ') === won, sold.map(s => s.i).join(' '));
  check(`${t}: nobody has the shelf before the one in front has paid`, sold.every((s, k) => !k || s.got >= sold[k - 1].over - 0.11) && all.slice(STOCK).every(s => s.over >= sold[2].over), JSON.stringify(sold));
  const end = [ORDER, BUY, SOLD_OUT, COUNT].map(s => { const n = told(race, s, lasts(race, s)); return `${n.left}${n.sold}${n.refused}`; });
  check(`${t}: 3 on the shelf, then none, then nine refused`, end.join() === '300,030,039,039', end.join());
  // A step begins where the one before it ended, or the picture would jump.
  const off = [ORDER, BUY, SOLD_OUT].map(s => { const a = pose(race, s, lasts(race, s)), b = pose(race, s + 1, 0); return Math.max(...['carts', 'boxes'].flatMap(k => [...a[k]].map((v, i) => Math.abs(v - b[k][i])))); });
  check(`${t}: every step begins where the last one ended`, Math.max(...off) < 0.001, off.join());
  const last = pose(race, COUNT, lasts(race, COUNT)), r = i => Math.hypot(last.carts[i * CART], last.carts[i * CART + 1]);
  const box = new Set(sold.map(s => { const a = seat(s.i), at = [Math.sin(a) * NEAR, Math.cos(a) * NEAR]; return [0, 1, 2].findIndex(b => Math.hypot(last.boxes[b * 4] - at[0], last.boxes[b * 4 + 2] - at[1]) < 0.05); }));
  check(`${t}: at the end each buyer has a box of their own, and the others have turned round`, box.size === 3 && !box.has(-1) && all.every(s => (s.sold ? Math.abs(r(s.i) - NEAR) < 0.01 && last.carts[s.i * CART + 3] === 0 : Math.abs(r(s.i) - FAR) < 0.01 && last.carts[s.i * CART + 3] === 1)));
  // Every 50 ms: whoever the line points at is somebody who had the shelf, and never somebody who came too late.
  const late = all.filter(s => !s.shelf).map(s => seat(s.i)), at = [];
  for (const s of [ORDER, BUY, SOLD_OUT]) for (let k = 0; k < lasts(race, s); k += 0.05) { const { line } = pose(race, s, k); if (line.solid > 0.01) at.push(line.to); }
  check(`${t}: the line goes to every order that had the shelf, and to no other`, late.length === RACES[race].filter(r => r[2] === null).length && !at.some(a => late.includes(a)) && sold.every(s => at.includes(seat(s.i))), JSON.stringify([late, new Set(at).size]));
  check(`${t}: it says where you were`, says(race, COUNT).includes(all.findIndex(s => s.i === YOU) < 3 ? 'one of them is yours' : 'yours was refused'));
}

const label = t => `[...document.querySelectorAll('main button, main a')].find(b => (b.getAttribute('aria-label') ?? b.innerText).trim() === ${JSON.stringify(t)})`;
const press = async (page, js) => {
  await page.eval(`(${js}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(120);
  await page.click(...await page.eval(`(() => { const r = (${js}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`));
};
const show = (page, sel) => page.eval(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`);
const now = page => page.eval(`(() => {
  const s = document.querySelector('.tk-stage'), y = document.querySelector('.tk-you'), r = s.getBoundingClientRect(), q = y?.getBoundingClientRect();
  return { race: +s.dataset.race, step: +s.dataset.step, said: document.querySelector('.tk-box > p').innerText, score: [...document.querySelectorAll('.tk-foot dd')].map(d => d.innerText).join(''), current: document.querySelectorAll('.steps [aria-current]').length, you: q && [(q.x + q.width / 2 - r.x) / r.width, (q.y + q.height / 2 - r.y) / r.height, r.bottom - q.bottom] };
})()`);
const bars = page => page.eval(`[...document.querySelectorAll('.step-bar i')].map(i => { const m = getComputedStyle(i).transform; return m === 'none' ? 1 : +m.slice(7).split(',')[0]; })`);
const full = (b, n) => b.length === 4 && b.every((x, i) => i === n || x === (i < n ? 1 : 0));
/** How much of the picture is a box, and of that how much is over the shelf, in hundredths of all of it; how many boxes stand there; and what touches the edge. */
const colours = page => page.eval(`(() => {
  const g = document.querySelector('.tk-stage canvas'), w = 400, h = Math.round(w * g.height / g.width), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(g, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data;
  // The shelf is the widest thing that is all dark.
  let dark = [], orange = [], solid = 0, edge = 0;
  for (let i = 0; i < w * h; i++) { const [r, q, b, a] = d.subarray(i * 4, i * 4 + 4); if (a < 230) continue; solid++; if (r > 150 && r > q * 1.7 && b < 90) orange.push(i); else if (r < 45) dark.push(i); if (i % w < 1 || i % w > w - 2 || i < w || i >= w * (h - 1)) edge++; }
  const row = dark.filter(i => i % w > w * 0.3 && i % w < w * 0.7 && i / w < h * 0.6).map(i => i % w).sort((a, b) => a - b), l = row[Math.floor(row.length * 0.03)], r = row[Math.floor(row.length * 0.97)], all = w * h / 100;
  const cols = new Set(orange.filter(i => i / w < h * 0.3).map(i => i % w)), boxes = [...cols].filter(c => c >= l - 2 && c <= r + 2 && !cols.has(c - 1)).length;
  return { boxes, orange: +(orange.length / all).toFixed(2), shelf: +(orange.filter(i => i % w >= l - 2 && i % w <= r + 2).length / all).toFixed(2), solid: +(solid / all).toFixed(1), edge };
})()`);
const KEEP = `const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return real.call(this, k, k === 'webgl2' ? { ...o, preserveDrawingBuffer: true } : o); };`;
const open = async (vp, before = '') => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Network.enable');
  page.files = []; page.away = [];
  page.on('Network.requestWillBeSent', e => { const f = e.request.url.split('/projects/trustkart/')[1]; if (f) page.files.push(f); if (/^http/.test(e.request.url) && new URL(e.request.url).origin !== new URL(BASE).origin) page.away.push(e.request.url); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch { /* about:blank has none. */ } ${KEEP} ${before}` });
  await arrive(page, BASE + '/work/trustkart', '.tk-stage', 0);
  return page;
};
const atStep = (n, more = 'true') => `(() => { const s = document.querySelector('.tk-stage').dataset; return +s.step === ${n} && (${more}); })()`;

for (const vp of [{ width: 1440, height: 900, dpr: 1 }, { width: 393, height: 659, dpr: 2, mobile: true }, { width: 320, height: 460, dpr: 2, mobile: true }]) {
  const at = `@${vp.width}`, page = await open(vp);

  // ── there before anybody scrolls to it, by itself, and not while nobody is looking
  check(`${at} the picture is drawn before it is reached`, await until(page, `document.querySelector('.tk-stage canvas').width > 250`) && (await colours(page)).orange > 0.5, JSON.stringify(await colours(page)));
  await show(page, '.tk-stage'); await sleep(400);
  const b1 = await bars(page); await sleep(700); const b2 = await bars(page), grow = 0.7 / lasts(0, ORDER);
  check(`${at} bar: it fills smoothly, and only the step that is showing`, b1[0] > 0.03 && b2[0] - b1[0] > grow * 0.8 && b2[0] - b1[0] < grow * 1.7 && full(b1, 0) && full(b2, 0), JSON.stringify([b1, b2]));
  const line = (await now(page)).you;
  check(`${at} bar: a full bar moves it on`, await until(page, atStep(BUY), 5000) && full(await bars(page), 1));
  check(`${at} You: the name goes with the cart, inside the picture`, line[2] >= 0 && (await now(page)).you[1] < line[1] - 0.04 && line[0] > 0.5 && line[0] < 0.7, JSON.stringify([line, (await now(page)).you]));
  await page.eval(`window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }), 1`); await sleep(300);
  const left = [(await now(page)).step, (await bars(page)).join()]; await sleep(2500);
  check(`${at} steps: they wait while the picture is off the screen`, [(await now(page)).step, (await bars(page)).join()].join('|') === left.join('|'));
  await show(page, '.tk-stage');

  // ── the numbers go with the boxes
  const seen = [];
  const t0 = Date.now();
  while (Date.now() - t0 < 14000) { const s = await now(page); if (!seen.includes(s.score)) seen.push(s.score); if (s.step === COUNT) break; await sleep(60); }
  check(`${at} numbers: one leaves the shelf when one is sold, and nobody is refused before it is empty`, seen.join().startsWith('300,210,120,030,031') && seen.at(-1) === '039' && seen.every(s => +s[0] + +s[1] === 3 && (s[2] === '0' || s[0] === '0')), seen.join());
  check(`${at} Count: it says how it went`, (await now(page)).said === says(0, COUNT) && says(0, COUNT) === '3 sold, 9 refused. You were 8th in line, so yours was refused.', (await now(page)).said);
  check(`${at}: and then another race begins, with a full shelf`, await until(page, atStep(ORDER, 's.race === "1" && s.left === "3"'), 7000) && full(await bars(page), 0));

  // ── pause and play
  await press(page, label('Pause the steps')); await sleep(80);
  const h1 = await bars(page), h0 = (await now(page)).step; await sleep(1200);
  check(`${at} pause: it holds`, (await bars(page)).join() === h1.join() && await page.eval(`!!${label('Play the steps')}`));
  await press(page, label('Play the steps')); await sleep(500);
  const h2 = await bars(page), h3 = (await now(page)).step;
  check(`${at} play: and it carries on from there, not from the start`, h3 === h0 ? h2[h0] > h1[h0] && h2[h0] < h1[h0] + 0.5 : h3 === (h0 + 1) % 4 && h1[h0] > 0.5, JSON.stringify([h0, h1[h0], h3, h2[h0]]));
  // Paused part of the way through a step somebody chose, too.
  await press(page, label('Buy')); await sleep(1500); await press(page, label('Pause the steps')); await sleep(80);
  const c1 = (await bars(page))[BUY]; await press(page, label('Play the steps')); await sleep(400); const c2 = (await bars(page))[BUY];
  check(`${at} play: a chosen step carries on too`, c1 > 0.15 && c2 > c1 && c2 < c1 + 0.3 && (await now(page)).step === BUY, JSON.stringify([c1, c2]));
  check(`${at} play: and then goes on to the next`, await until(page, atStep(SOLD_OUT), 8000));

  // ── every step by name: it plays, says its own thing and then waits
  const said = new Set(), places = new Set(), orange = [];
  for (const [i, name] of STEPS.entries()) {
    await press(page, label(name)); await sleep(150);
    const a = await now(page); said.add(a.said);
    check(`${at} ${name}: pressed, it plays`, a.step === i && a.race === 1 && a.current === 1 && !!await page.eval(`!!${label('Pause the steps')}`), JSON.stringify(a));
    places.add(await page.eval(`document.querySelector('.tk-stage').offsetTop`));
    await sleep(900);
    const part = await page.eval(`(() => { const r = document.querySelector('.tk-stage').getBoundingClientRect(), b = document.querySelectorAll('.steps button')[${i}].getBoundingClientRect(); return [(Math.min(innerHeight, r.bottom) - r.top) / r.height, b.top]; })()`);
    check(`${at} ${name}: pressed, its picture is on the screen, and so is the button`, part[0] > 0.98 && part[1] > 56, JSON.stringify(part));
    check(`${at} ${name}: and then it waits, with its bar full`, await until(page, `!!${label('Play the steps')}`, 9000) && full(await bars(page), i) && (await bars(page))[i] === 1 && (await now(page)).step === i, JSON.stringify(await bars(page)));
    const c = await colours(page), s = await now(page); orange.push(c.orange);
    check(`${at} ${name}: the picture shows it, all inside the frame`, s.score === ['300', '030', '039', '039'][i] && (i === ORDER ? c.boxes === STOCK && c.shelf > c.orange * 0.95 : c.shelf < 0.03) && c.edge === 0, JSON.stringify([s.score, c]));
  }
  check(`${at} Count: all three boxes are in carts`, Math.min(...orange.slice(1)) > orange[0] * 0.62, orange.join());
  check(`${at} steps: four different sentences, and none of them moves the picture`, said.size === 4 && places.size === 1, [...places].join());

  // ── another race, whenever somebody wants one: in the third, one of the boxes is yours
  await press(page, label('Race again')); await sleep(300);
  const again = await now(page);
  check(`${at} Race again: the next race, from the start`, again.race === 2 && again.step === ORDER && again.score === '300' && await page.eval(`!!${label('Pause the steps')}`), JSON.stringify(again));
  if (!vp.mobile) check(`${at} Race again: it runs to the end, and this time you got one`, await until(page, atStep(COUNT), 17000) && (await now(page)).said === '3 sold, 9 refused. You were 1st in line, so one of them is yours.', (await now(page)).said);
  if (await page.eval(`!!${label('Pause the steps')}`)) await press(page, label('Pause the steps'));
  const names = await page.eval(`(() => { const g = document.querySelector('.tk-box').getBoundingClientRect(), q = [...document.querySelectorAll('.tk-foot div, .tk-foot button')].map(e => e.getBoundingClientRect()); return { inside: q.every(r => r.left >= g.left - 1 && r.right <= g.right + 1), apart: q.every((r, i) => q.every((o, k) => k <= i || r.right + 6 < o.left || o.top >= r.bottom)), press: q.at(-1).height, bars: [...document.querySelectorAll('.steps button')].map(b => { const r = document.createRange(); r.selectNodeContents(b); const c = r.getBoundingClientRect(), q = b.getBoundingClientRect(); return [q.height, q.right - c.right, q.top]; }) }; })()`);
  check(`${at} numbers: apart, and inside the page`, names.inside && names.apart && names.press >= 44, JSON.stringify(names));
  check(`${at} steps: in one row, easy to press, and no name runs into the next`, names.bars.length === 5 && names.bars.every(([h, spare, top]) => h >= 44 && spare >= -1 && Math.abs(top - names.bars[0][2]) < 1), JSON.stringify(names.bars));

  // ── the film
  await show(page, 'video');
  check(`${at} film: it starts by itself, without sound`, await until(page, `(() => { const v = document.querySelector('video'); return !v.paused && v.currentTime > 1 && v.muted; })()`, 12000));
  const f = await page.eval(`(() => { const v = document.querySelector('video'); return { long: v.duration, w: v.videoWidth, poster: v.poster.split('/').pop(), sound: v.webkitAudioDecodedByteCount, asks: !!${label('Play with sound')}, tiles: [...document.querySelectorAll('figure ol button')].map(b => { const r = document.createRange(); r.selectNodeContents(b.querySelector('span')); return [b.getBoundingClientRect().width, b.getBoundingClientRect().right - r.getBoundingClientRect().right]; }) }; })()`);
  check(`${at} film: the one for this screen, silent, and as long as its strip`, page.files.filter(n => /mp4/.test(n)).join() === (vp.mobile ? 'film-small.mp4' : 'film.mp4') && f.poster === (vp.mobile ? 'film-phone.webp' : 'film.webp') && Math.abs(f.long - 31) < 0.08 && !f.sound && !f.asks, JSON.stringify({ ...f, files: page.files }));
  check(`${at} film: every scene can be pressed, and its name has room`, f.tiles.length === 5 && f.tiles.every(([w, spare]) => w >= 44 && spare >= 0), JSON.stringify(f.tiles));
  await press(page, `document.querySelectorAll('figure ol button')[4]`); await sleep(500);
  const jump = await page.eval(`({ t: document.querySelector('video').currentTime, on: document.querySelectorAll('figure ol button')[4].getAttribute('aria-current') })`);
  check(`${at} film: Delivery goes to the order delivered`, jump.t > 26.9 && jump.t < 28.4 && jump.on === 'true', JSON.stringify(jump));

  // ── the rest
  const rows = await page.eval(`[...document.querySelectorAll('[role=table] [role=row]')].slice(1).map(r => [...r.querySelectorAll('[role=cell]')].map(c => c.innerText))`);
  check(`${at} cheats: the store’s own answers`, rows.length === 5 && ['One order.', '“Prices or availability changed. Please review your order again.”', '“You need $27,996.00 more virtual funds for this purchase.”', 'Refunded once.', '“Purchase not found.”'].every((t, i) => rows[i][1].includes(t)), JSON.stringify(rows));
  const links = await page.eval(`[...document.querySelectorAll('article > header a')].map(a => a.href)`);
  check(`${at} links: the store and its code`, links.includes('https://trustkart-xi.vercel.app/') && links.includes('https://github.com/VijaysinghPuwar/TrustKart'), links.join());
  check(`${at}: nothing is asked of the store, or of anybody else`, page.away.length === 0, page.away.slice(0, 3).join());
  const out = await page.eval(`(() => { const edge = innerWidth - parseFloat(getComputedStyle(document.querySelector('article')).paddingRight) + 1; return [...document.querySelectorAll('article > header, article > header > *, article > section, article > section > *')].filter(e => e.getBoundingClientRect().right > edge).map(e => e.tagName); })()`);
  check(`${at}: nothing reaches past the margin`, out.length === 0, JSON.stringify(out));
  check(`${at}: no errors`, page.errors.length === 0, JSON.stringify(page.errors.slice(0, 2)));
  await page.close();
}

// ── low screens: the race and its numbers are on one screen
for (const vp of [{ width: 1366, height: 657, dpr: 1 }, { width: 1024, height: 640, dpr: 1 }, { width: 734, height: 331, dpr: 2, mobile: true }]) {
  const page = await open(vp);
  const r = await page.eval(`(() => { const b = document.querySelector('.tk-box').getBoundingClientRect(), f = document.querySelector('.tk-foot').getBoundingClientRect(); return [f.bottom - innerHeight, f.bottom - b.top - innerHeight]; })()`);
  check(`@${vp.width}x${vp.height}: all of the race is on one screen`, r[vp.mobile ? 1 : 0] <= 1, JSON.stringify(r));
  await page.close();
}

// ── less motion: nothing starts, and a step is there at once
let page = await open({ width: 1440, height: 900, dpr: 1 }, `localStorage.setItem('motion', 'reduce');`);
await show(page, '.tk-stage'); await sleep(4200);
check('less motion: the steps do not start', (await now(page)).step === ORDER && full(await bars(page), 0));
await press(page, label('Sold out')); await sleep(150);
const quiet = [await now(page), await bars(page), await colours(page)]; await sleep(500);
check('less motion: a step is there at once, already settled', quiet[0].step === SOLD_OUT && quiet[0].score === '039' && quiet[1][2] === 1 && quiet[2].shelf < 0.03 && (await bars(page)).join() === quiet[1].join(), JSON.stringify(quiet));
await press(page, label('Race again')); await sleep(200);
const next = await now(page); await sleep(500);
check('less motion: another race is shown as it ended', next.race === 1 && next.step === COUNT && next.score === '039' && (await now(page)).step === COUNT && (await bars(page))[3] === 1, JSON.stringify(next));
await show(page, 'video'); await sleep(900);
check('less motion: the film is not fetched', !page.files.some(f => /mp4/.test(f)));
// Turned off while it runs, it stops there.
await page.close();
page = await open({ width: 1440, height: 900, dpr: 1 }); await sleep(1600 + starts(0)[1] * 1000);
await page.eval(`[...document.querySelectorAll('footer button')].find(b => /animation off/i.test(b.innerText)).click(), 1`); await sleep(200);
const off = await bars(page); await sleep(900);
check('less motion: turned off while it runs, it stops where it is', off[1] > 0 && off[1] < 1 && (await bars(page)).join() === off.join(), JSON.stringify(off));
await page.close();

// ── no WebGL, and WebGL taken away: a still picture, and the steps still tell it
page = await open({ width: 393, height: 659, dpr: 2, mobile: true }, `const had = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : had.call(this, k, o); };`);
await show(page, '.tk-stage');
check('no WebGL: a still picture stands there, and the steps go on', await until(page, `document.querySelector('.tk-stage img')?.naturalWidth > 0`) && await until(page, atStep(BUY), 5000) && page.errors.length === 0, JSON.stringify(page.errors));
await page.close();
page = await open({ width: 1440, height: 900, dpr: 1 }); await sleep(500);
await page.eval(`document.querySelector('.tk-stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(), 1`);
check('graphics taken away: the still picture takes over', await until(page, `document.querySelector('.tk-stage img')?.naturalWidth > 0`) && await until(page, atStep(BUY), 5000));
await page.close();

done();
