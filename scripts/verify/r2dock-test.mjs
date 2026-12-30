// The R2Dock page: the upload keeps what the app itself keeps when it is killed,
// the picture shows what the words say, the film plays, a download is always the
// newest version, and the page still works without WebGL or with less motion.
//
//   node scripts/verify/r2dock-test.mjs            against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite, until } from './fixtures.mjs';
import { ASK, CUT, DONE, FLOATS, PARTS, QUIT, RECORDED, RESUME, SEND, SLABS, STEPS, kept, lasts, pose, rounds, saved } from '../../src/components/r2dock/parts.ts';

const { check, done } = suite();

// ── R2Dock 0.5.3 itself, killed this many seconds into a 300 MiB upload: how many
//    parts it did not send again, and how long the rest took. The server let 33 MiB a second through.
const KILLED = [[0.61, 0, 9.12], [1.71, 0, 9.12], [2.06, 0, 9.14], [2.31, 4, 7.19], [3.41, 4, 7.17], [4.16, 8, 5.24], [5.21, 8, 5.23], [6.31, 12, 3.29], [6.81, 12, 3.39], [7.06, 12, 3.3], [8.61, 16, 1.34]];
for (const [at, had, rest] of KILLED) check(`the app, killed after ${at} s: the page keeps the same parts`, saved(0, at) === had && Math.abs(rounds(had).at(-1).to - rest) < 0.15, `${saved(0, at)} parts, ${rounds(had).at(-1).to.toFixed(2)} s`);
check('the recorded quit left 12 of 19', kept({ step: QUIT, ...RECORDED }) === 12);
{
  // A step begins where the one before it ended, or the picture would jump.
  const m = step => ({ step, ...RECORDED }), seen = ({ slabs }) => Array.from({ length: SLABS }, (_, i) => slabs.slice(i * FLOATS, (i + 1) * FLOATS)).map(s => (s[9] < 0.01 ? null : [...s]));
  for (const step of [CUT, SEND, QUIT, ASK, RESUME]) {
    const a = seen(pose(m(step), lasts(m(step)))), b = seen(pose(m(step + 1), 0));
    const off = a.reduce((n, s, i) => Math.max(n, !s !== !b[i] ? 9 : s ? Math.max(...s.map((v, k) => Math.abs(v - b[i][k]))) : 0), 0);
    check(`${STEPS[step]} ends where ${STEPS[step + 1]} begins`, off < 0.02, off.toFixed(3));
  }
}

const label = t => `[...document.querySelectorAll('main button, main a')].find(b => (b.getAttribute('aria-label') ?? b.innerText).trim() === ${JSON.stringify(t)})`;
const press = async (page, js) => {
  await page.eval(`(${js}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(120);
  await page.click(...await page.eval(`(() => { const r = (${js}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`));
};
/** Where each of the three names is, and what stands under it. */
const NAMES = `[...document.querySelectorAll('.rd-feet p')].map(p => [p.querySelector('b'), p.lastChild].map(e => { let q = e; if (e.nodeName !== 'BUTTON') { q = document.createRange(); q.selectNodeContents(e); } const r = q.getBoundingClientRect(); return [r.left, r.right]; }))`;
const show = (page, sel) => page.eval(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`);
const now = page => page.eval(`(() => {
  const s = document.querySelector('.rd-stage'), feet = [...document.querySelectorAll('.rd-feet p')], b = document.querySelector('.rd-feet button');
  return { step: +s.dataset.step, there: +s.dataset.there, said: document.querySelector('.rd-box > p').innerText, feet: feet.map(p => p.innerText.replace(/\\s+/g, ' ').trim()), quit: b.getAttribute('aria-disabled') === 'false', button: b.innerText, current: document.querySelectorAll('.steps [aria-current]').length };
})()`);
const bars = page => page.eval(`[...document.querySelectorAll('.step-bar i')].map(i => { const m = getComputedStyle(i).transform; return m === 'none' ? 1 : +m.slice(7).split(',')[0]; })`);
const full = (b, n) => b.length === 6 && b.every((x, i) => i === n || x === (i < n ? 1 : 0));
/** How much of the left, the middle and the right of the picture is orange, dark or pale, in hundredths. */
const colours = page => page.eval(`(() => {
  const g = document.querySelector('.rd-stage canvas'), w = 300, h = Math.round(w * g.height / g.width), c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(g, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, feet = [...document.querySelectorAll('.rd-feet p')].map(p => parseFloat(p.style.left) / g.clientWidth);
  const cut = [(feet[0] + feet[1]) / 2, (feet[1] + feet[2]) / 2], out = [0, 1, 2].map(() => ({ orange: 0, dark: 0, pale: 0, solid: 0 }));
  let edge = 0;
  for (let i = 0; i < w * h; i++) { const [r, q, b, a] = d.subarray(i * 4, i * 4 + 4), k = i % w / w, z = out[k < cut[0] ? 0 : k < cut[1] ? 1 : 2]; if (a < 250) continue; z.solid++; if (r > 150 && r > q * 1.7 && b < 90) z.orange++; else if (r < 75) z.dark++; else if (r > 165) z.pale++; if (i % w < 2 || i % w > w - 3 || i < w || i >= w * (h - 1)) edge++; }
  for (const z of out) for (const k in z) z[k] = +(z[k] / (w * h) * 100).toFixed(1);
  return { left: out[0], middle: out[1], right: out[2], edge };
})()`);
const KEEP = `const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return real.call(this, k, k === 'webgl2' ? { ...o, preserveDrawingBuffer: true } : o); };`;
const open = async (vp, before = '') => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Network.enable');
  page.files = []; page.asked = [];
  page.on('Network.requestWillBeSent', e => { const f = e.request.url.split('/projects/r2dock/')[1]; if (f) page.files.push(f); if (/github/.test(e.request.url)) page.asked.push(e.request.url); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch { /* about:blank has none. */ } ${KEEP} ${before}` });
  await arrive(page, BASE + '/work/r2dock', '.rd-stage', 0);
  return page;
};
const atStep = (n, more = 'true') => `(() => { const s = document.querySelector('.rd-stage').dataset; return +s.step === ${n} && (${more}); })()`;

for (const vp of [{ width: 1440, height: 900, dpr: 1 }, { width: 393, height: 659, dpr: 2, mobile: true }, { width: 320, height: 460, dpr: 2, mobile: true }]) {
  const at = `@${vp.width}`, page = await open(vp);

  // ── there before anybody scrolls to it, by itself, and not while nobody is looking
  check(`${at} the picture is drawn before it is reached`, await until(page, `document.querySelector('.rd-stage canvas').width > 300`) && (await colours(page)).left.pale > 3);
  await show(page, '.rd-stage'); await sleep(400);
  const b1 = await bars(page); await sleep(700); const b2 = await bars(page);
  check(`${at} bar: it fills smoothly, and only the step that is showing`, b1[0] > 0.03 && b2[0] - b1[0] > 0.18 && b2[0] - b1[0] < 0.42 && full(b1, 0) && full(b2, 0), JSON.stringify([b1, b2]));
  check(`${at} bar: a full bar moves it on`, await until(page, atStep(SEND), 4000) && full(await bars(page), 1));
  await page.eval(`window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }), 1`); await sleep(300);
  const left = [(await now(page)).step, (await bars(page)).join()]; await sleep(2500);
  check(`${at} steps: they wait while the picture is off the screen`, [(await now(page)).step, (await bars(page)).join()].join('|') === left.join('|'));
  await show(page, '.rd-stage');
  check(`${at} Send: parts arrive four at a time`, await until(page, atStep(SEND, 's.there === "4"'), 5000));
  const sending = await colours(page);
  check(`${at} Send: orange leaves the pile, and what arrived is dark`, sending.left.orange > 0.5 && sending.right.dark > 1 && sending.left.pale > 3, JSON.stringify(sending));

  // ── the visitor quits the app at a moment of their own: four parts are in
  let s = await now(page);
  check(`${at} Force quit: there is a button while parts are on their way`, s.quit && s.button === 'Force quit' && await page.eval(`document.querySelector('.rd-feet button').getBoundingClientRect().height >= 44`), JSON.stringify(s));
  await press(page, label('Force quit')); await sleep(120); s = await now(page);
  const has = s.there;
  check(`${at} Force quit: the parts that arrived are kept, the four on their way are not`, s.step === QUIT && (has === 4 || has === 8) && s.said === `Force quit. ${has} parts have arrived. The 4 on their way are lost.` && s.button === 'Not running' && !s.quit, JSON.stringify(s));
  await sleep(1100); const gone = await colours(page);
  check(`${at} Force quit: the window is gone, and so is all that was orange`, gone.middle.dark < 0.3 && gone.left.orange + gone.middle.orange + gone.right.orange < 0.05 && gone.right.dark > 1, JSON.stringify(gone));
  check(`${at} Ask: opened again, it asks`, await until(page, atStep(ASK), 4000) && (await now(page)).said.includes('which parts it already has'));
  check(`${at} Resume: only the others`, await until(page, atStep(RESUME), 6000) && (await now(page)).said === `Only the other ${PARTS - has} are sent.` && (await now(page)).there === has, JSON.stringify(await now(page)));
  if (!vp.mobile) {
    check(`${at} Resume: it goes on to the end, and then it starts again`, await until(page, atStep(DONE, 's.there === "19"'), 12000) && await until(page, atStep(CUT), 6000) && await until(page, atStep(QUIT, 's.there === "12"'), 12000));
  }

  // ── pause and play
  await press(page, label('Pause the steps')); await sleep(80);
  const h1 = await bars(page), h0 = (await now(page)).step; await sleep(1200);
  check(`${at} pause: it holds`, (await bars(page)).join() === h1.join() && await page.eval(`!!${label('Play the steps')}`));
  await press(page, label('Play the steps')); await sleep(500);
  const h2 = await bars(page), h3 = (await now(page)).step;
  check(`${at} play: and it carries on from there, not from the start`, h3 === h0 ? h2[h0] > h1[h0] && h2[h0] < h1[h0] + 0.5 : h3 === (h0 + 1) % 6 && h1[h0] > 0.5, JSON.stringify([h0, h1[h0], h3, h2[h0]]));
  // Paused part of the way through a step somebody chose, too.
  await press(page, label('Send')); await sleep(1500); await press(page, label('Pause the steps')); await sleep(80);
  const c1 = (await bars(page))[SEND]; await press(page, label('Play the steps')); await sleep(400); const c2 = (await bars(page))[SEND];
  check(`${at} play: a chosen step carries on too`, c1 > 0.15 && c2 > c1 && c2 < c1 + 0.3 && (await now(page)).step === SEND, JSON.stringify([c1, c2]));
  check(`${at} play: and then goes on to the next`, await until(page, atStep(QUIT), 8000));

  // ── every step by name: it plays, says its own thing and then waits
  const said = new Set(), places = new Set();
  for (const [i, name] of STEPS.entries()) {
    await press(page, label(name)); await sleep(150);
    const a = await now(page); said.add(a.said);
    check(`${at} ${name}: pressed, it plays`, a.step === i && a.current === 1 && !!await page.eval(`!!${label('Pause the steps')}`), JSON.stringify(a));
    places.add(await page.eval(`document.querySelector('.rd-stage').offsetTop`));
    await sleep(900);
    const part = await page.eval(`(() => { const r = document.querySelector('.rd-stage').getBoundingClientRect(), b = document.querySelectorAll('.steps button')[${i}].getBoundingClientRect(); return [(Math.min(innerHeight, r.bottom) - r.top) / r.height, b.top]; })()`);
    check(`${at} ${name}: pressed, its picture is on the screen, and so is the button`, part[0] > 0.98 && part[1] > 56, JSON.stringify(part));
    if (i === SEND || i === RESUME) continue;
    check(`${at} ${name}: and then it waits, with its bar full`, await until(page, `!!${label('Play the steps')}`, 5000) && full(await bars(page), i) && (await bars(page))[i] === 1 && (await now(page)).step === i, JSON.stringify(await bars(page)));
    const c = await colours(page), all = c.left.orange + c.middle.orange + c.right.orange, piles = [c.left.solid > 2, c.middle.dark > 0.5, c.right.dark > 1].map(Number).join('');
    check(`${at} ${name}: the picture shows it, all inside the frame`, all < 0.15 && piles === { [CUT]: '110', [QUIT]: '101', [ASK]: '111', [DONE]: '111' }[i] && c.edge === 0, JSON.stringify({ piles, ...c }));
  }
  check(`${at} steps: six different sentences, and none of them moves the picture`, said.size === 6 && places.size === 1, [...places].join());

  // ── the names stand under what they name, and apart
  await press(page, label('Send')); await sleep(400);
  const names = await page.eval(`(() => { const g = document.querySelector('.rd-box').getBoundingClientRect(); return { l: g.left, r: g.right, all: ${NAMES}, bars: [...document.querySelectorAll('.steps button')].map(b => { const r = document.createRange(); r.selectNodeContents(b); const c = r.getBoundingClientRect(), q = b.getBoundingClientRect(); return [q.height, q.right - c.right]; }) }; })()`);
  check(`${at} names: under their piles, inside the page and apart`, names.all.length === 3 && names.all.every((p, k) => p.every(([a, b], row) => a >= names.l - 1 && b <= names.r + 1 && (!k || a > names.all[k - 1][row][1] + 4))), JSON.stringify(names));
  check(`${at} steps: easy to press, and no name runs into the next`, names.bars.length === 7 && names.bars.every(([h, spare]) => h >= 44 && spare >= -1), JSON.stringify(names.bars));
  await press(page, label('Done')); await sleep(100); if (await page.eval(`!!${label('Pause the steps')}`)) await press(page, label('Pause the steps'));

  // ── the film
  await show(page, 'video');
  check(`${at} film: it starts by itself, without sound`, await until(page, `(() => { const v = document.querySelector('video'); return !v.paused && v.currentTime > 1 && v.muted; })()`, 12000));
  const f = await page.eval(`(() => { const v = document.querySelector('video'); return { long: v.duration, w: v.videoWidth, poster: v.poster.split('/').pop(), sound: v.webkitAudioDecodedByteCount, asks: !!${label('Play with sound')}, tiles: [...document.querySelectorAll('figure ol button')].map(b => { const r = document.createRange(); r.selectNodeContents(b.querySelector('span')); return [b.getBoundingClientRect().width, b.getBoundingClientRect().right - r.getBoundingClientRect().right]; }) }; })()`);
  check(`${at} film: the one for this screen, silent, and as long as its strip`, page.files.filter(n => /mp4/.test(n)).join() === (vp.mobile ? 'film-small.mp4' : 'film.mp4') && f.poster === (vp.mobile ? 'film-phone.webp' : 'film.webp') && Math.abs(f.long - 31.5) < 0.08 && !f.sound && !f.asks, JSON.stringify({ ...f, files: page.files }));
  check(`${at} film: every scene can be pressed, and its name has room`, f.tiles.length === 6 && f.tiles.every(([w, spare]) => w >= 44 && spare >= 0), JSON.stringify(f.tiles));
  await press(page, `document.querySelectorAll('figure ol button')[4]`); await sleep(500);
  const jump = await page.eval(`({ t: document.querySelector('video').currentTime, on: document.querySelectorAll('figure ol button')[4].getAttribute('aria-current') })`);
  check(`${at} film: Reopen goes to the app opened again`, jump.t > 19.1 && jump.t < 20.6 && jump.on === 'true', JSON.stringify(jump));

  // ── the rest
  const rows = await page.eval(`[...document.querySelectorAll('[role=table] [role=row]')].slice(1).map(r => [...r.querySelectorAll('[role=cell]')].map(c => c.innerText))`);
  check(`${at} file names: R2Dock’s own answers`, rows.length === 4 && rows[0][2].startsWith('Refused.') && rows[1][2].endsWith('as etc/passwd.') && rows[2][2].includes('invoicefdp.exe') && rows[3][2].includes('_CON.txt'), JSON.stringify(rows));
  check(`${at}: GitHub is not asked for anything until somebody downloads`, page.asked.length === 0, page.asked.join());
  const out = await page.eval(`(() => { const edge = innerWidth - parseFloat(getComputedStyle(document.querySelector('article')).paddingRight) + 1; return [...document.querySelectorAll('article > header, article > header > *, article > section, article > section > *')].filter(e => e.getBoundingClientRect().right > edge).map(e => e.tagName); })()`);
  check(`${at}: nothing reaches past the margin`, out.length === 0, JSON.stringify(out));
  check(`${at}: no errors`, page.errors.length === 0, JSON.stringify(page.errors.slice(0, 2)));
  await page.close();
}

// ── low screens: the picture and its button are on one screen
for (const vp of [{ width: 1366, height: 657, dpr: 1 }, { width: 1024, height: 640, dpr: 1 }, { width: 1097, height: 500, dpr: 1, tall: true }, { width: 734, height: 331, dpr: 2, mobile: true }, { width: 640, height: 304, dpr: 2, mobile: true, tall: true }]) {
  const page = await open(vp);
  const r = await page.eval(`(() => { const b = document.querySelector('.rd-box').getBoundingClientRect(); return [b.bottom - innerHeight, b.height - innerHeight, ${NAMES}]; })()`);
  check(`@${vp.width}x${vp.height}: the three names are apart`, [0, 1].every(row => r[2][1][row][0] > r[2][0][row][1] + 4 && r[2][2][row][0] > r[2][1][row][1] + 4), JSON.stringify(r));
  if (!vp.tall) check(`@${vp.width}x${vp.height}: all of the upload is on one screen`, r[vp.mobile ? 1 : 0] <= 1, JSON.stringify(r));
  await page.close();
}

// ── the newest version, whichever that is: GitHub's answer is made up here
{
  const ENDS = [['macOS, Apple silicon', 'macOS-Apple-Silicon.dmg'], ['macOS, Intel', 'macOS-Intel.dmg'], ['Windows', 'Windows-Setup.exe'], ['Linux, AppImage', 'Linux.AppImage'], ['Linux, .deb', 'Linux.deb']];
  const page = await open({ width: 1440, height: 900, dpr: 1 });
  let answer = 200, went = [];
  await page.send('Fetch.enable', { patterns: [{ urlPattern: '*github.com/*' }] });
  page.on('Fetch.requestPaused', e => {
    const { url } = e.request;
    if (!url.startsWith('https://api.')) { went.push(url); return page.send('Fetch.failRequest', { requestId: e.requestId, errorReason: 'Aborted' }); }
    const files = ENDS.map(([, end]) => ({ name: `R2Dock-9.8.7-${end}`, browser_download_url: `https://github.com/VijaysinghPuwar/R2Dock/releases/download/v9.8.7/R2Dock-9.8.7-${end}` }));
    return page.send('Fetch.fulfillRequest', { requestId: e.requestId, responseCode: answer, responseHeaders: [{ name: 'access-control-allow-origin', value: '*' }], body: Buffer.from(JSON.stringify({ tag_name: 'v9.8.7', assets: files })).toString('base64') });
  });
  const status = () => page.eval(`document.querySelector('#download [role=status]').innerText`);
  for (const [name, end] of ENDS) {
    went = []; await press(page, label(`Download R2Dock for ${name}`)); await sleep(400);
    check(`download, ${name}: the newest file for it`, went.join() === `https://github.com/VijaysinghPuwar/R2Dock/releases/download/v9.8.7/R2Dock-9.8.7-${end}` && await status() === `R2Dock-9.8.7-${end} is downloading.`, JSON.stringify([went, await status()]));
  }
  answer = 403; went = []; await press(page, label('Download R2Dock for Windows')); await sleep(400);
  check('download: when GitHub does not say, its releases page opens', went.join() === 'https://github.com/VijaysinghPuwar/R2Dock/releases/latest' && (await status()).includes('releases page'), JSON.stringify([went, await status()]));
  await page.close();
}

// ── less motion: nothing starts, and a step is there at once
let page = await open({ width: 1440, height: 900, dpr: 1 }, `localStorage.setItem('motion', 'reduce');`);
await show(page, '.rd-stage'); await sleep(3500);
check('less motion: the steps do not start', (await now(page)).step === CUT && full(await bars(page), 0));
await press(page, label('Resume')); await sleep(150);
const quiet = [await now(page), await bars(page), await colours(page)]; await sleep(500);
check('less motion: a step is there at once, already settled', quiet[0].step === RESUME && quiet[0].there === PARTS && quiet[1][4] === 1 && quiet[2].right.dark > 3 && (await bars(page)).join() === quiet[1].join(), JSON.stringify(quiet));
await show(page, 'video'); await sleep(900);
check('less motion: the film is not fetched', !page.files.some(f => /mp4/.test(f)));
// Turned off while it runs, it stops there.
await page.close();
page = await open({ width: 1440, height: 900, dpr: 1 }); await sleep(3600);
await page.eval(`[...document.querySelectorAll('footer button')].find(b => /animation off/i.test(b.innerText)).click(), 1`); await sleep(200);
const off = await bars(page); await sleep(900);
check('less motion: turned off while it runs, it stops where it is', off[1] > 0 && off[1] < 1 && (await bars(page)).join() === off.join(), JSON.stringify(off));
await page.close();

// ── no WebGL, and WebGL taken away: a still picture, and the steps still tell it
page = await open({ width: 393, height: 659, dpr: 2, mobile: true }, `const had = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : had.call(this, k, o); };`);
await show(page, '.rd-stage');
check('no WebGL: a still picture stands there, and the steps go on', await until(page, `document.querySelector('.rd-stage img')?.naturalWidth > 0`) && await until(page, atStep(SEND), 5000) && page.errors.length === 0, JSON.stringify(page.errors));
await page.close();
page = await open({ width: 1440, height: 900, dpr: 1 }); await sleep(500);
await page.eval(`document.querySelector('.rd-stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(), 1`);
check('graphics taken away: the still picture takes over', await until(page, `document.querySelector('.rd-stage img')?.naturalWidth > 0`) && await until(page, atStep(SEND), 5000));
await page.close();

done();
