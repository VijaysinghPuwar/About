// The Spoonstill page: the film plays and can be jumped about in, the scene
// comes apart, and neither runs when nobody is looking or motion is off.
//
//   node scripts/verify/spoonstill-test.mjs             against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite, until } from './fixtures.mjs';
import { LENGTH, SCENES, STARTS } from '../../src/components/spoonstill/demo.ts';

const { check, done } = suite();
const URL_ = BASE + '/work/spoonstill';
const film = page => page.eval(`(() => { const v = document.querySelector('video'); return { t: v.currentTime, long: v.duration, paused: v.paused, muted: v.muted, w: v.videoWidth, src: v.src.slice(0, 5) }; })()`);
const label = t => `[...document.querySelectorAll('main button')].find(b => (b.getAttribute('aria-label') ?? b.innerText).trim() === ${JSON.stringify(t)})`;
const press = async (page, js) => {
  await page.eval(`(${js}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(150);
  const c = await page.eval(`(() => { const r = (${js}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await page.click(...c);
};
const show = (page, sel) => page.eval(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`);
const open = async (vp, before) => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Network.enable');
  page.films = [];
  page.on('Network.requestWillBeSent', e => { if (/\.mp4/.test(e.request.url)) page.films.push(e.request.url.split('/').pop()); });
  // The suites share one browser, and one before this may have left less motion switched on.
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch { /* about:blank has none. */ } ${before ?? ''}` });
  await arrive(page, URL_, '#download');
  return page;
};

for (const vp of [{ width: 1440, height: 900, dpr: 1 }, { width: 393, height: 659, dpr: 2, mobile: true }]) {
  const at = `@${vp.width}`, page = await open(vp);
  await show(page, 'video');
  check(`${at} film: it starts by itself, without sound`, await until(page, `(() => { const v = document.querySelector('video'); return !v.paused && v.currentTime > 1.4 && v.muted; })()`, 9000), JSON.stringify(await film(page)));
  const f = await film(page);
  check(`${at} film: one file, the one for this screen, played from memory`, page.films.join() === (vp.mobile ? 'film-small.mp4' : 'film.mp4') && f.src === 'blob:' && f.w === (vp.mobile ? 854 : 1280), JSON.stringify({ films: page.films, ...f }));
  check(`${at} film: the pictures under it are measured from this film`, Math.abs(f.long - LENGTH) < 0.1, `${f.long} against ${LENGTH}`);
  const wide = await page.eval(`[...document.querySelectorAll('figure ol button')].map(b => b.getBoundingClientRect().width)`);
  // One that would be too narrow to press is 44 wide; the others share what is left by their length.
  const free = wide.map((w, i) => [w, SCENES[i][0]]).filter(([w]) => w > 44.5), rate = free.reduce((n, [w]) => n + w, 0) / free.reduce((n, [, s]) => n + s, 0);
  check(`${at} film: each picture is as wide as it is long, and easy to press`, wide.length === 6 && wide.every(w => w >= 43.9) && free.length >= 4 && free.every(([w, s]) => Math.abs(w / (s * rate) - 1) < 0.02) && wide.every((w, i) => w > 44.5 || SCENES[i][0] * rate <= 44.5), JSON.stringify(wide));
  for (const i of [4, 2]) {
    await press(page, `document.querySelectorAll('figure ol button')[${i}]`); await sleep(500);
    const s = await film(page), on = await page.eval(`[...document.querySelectorAll('figure ol button')].findIndex(b => b.getAttribute('aria-current'))`);
    check(`${at} film: picture ${i + 1} goes to its place and is marked`, s.t >= STARTS[i] && s.t < STARTS[i] + 2 && !s.paused && s.muted && on === i, JSON.stringify({ ...s, on }));
  }
  const mark = await page.eval(`(() => { const v = document.querySelector('video'), starts = ${JSON.stringify(STARTS)}, i = starts.filter(s => s <= v.currentTime + 0.02).length - 1, r = document.querySelectorAll('figure ol button')[i].getBoundingClientRect(), m = document.querySelector('figure .border-signal').getBoundingClientRect(); return (m.left - r.left) / r.width - (v.currentTime - starts[i]) / ((starts[i + 1] ?? v.duration) - starts[i]); })()`);
  check(`${at} film: the mark is where the film is`, Math.abs(mark) < 0.05, String(mark));
  await press(page, label('Pause the film')); await sleep(200);
  await page.eval(`window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }), 1`); await sleep(300);
  await show(page, 'video'); await sleep(700);
  check(`${at} film: paused by hand, it stays paused`, (await film(page)).paused);
  await press(page, label('Play with sound')); await sleep(700);
  let s = await film(page);
  check(`${at} film: with sound, from the beginning`, !s.muted && !s.paused && s.t < 2, JSON.stringify(s));
  await press(page, label('Sound off')); await sleep(200);
  s = await film(page);
  check(`${at} film: the sound goes off and the film goes on`, s.muted && !s.paused, JSON.stringify(s));
  await page.eval(`window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }), 1`); await sleep(500);
  check(`${at} film: it stops when it is off the screen`, (await film(page)).paused);

  await show(page, '.sp-stage');
  check(`${at} layers: the scene comes apart when it is seen`, await until(page, `document.querySelector('.sp-rig').dataset.apart !== undefined`, 3000)); await sleep(1100);
  const loops = `document.querySelector('.sp-stage').getAnimations({ subtree: true }).filter(a => a.effect.getTiming().iterations === Infinity).map(a => a.playState)`;
  check(`${at} layers: the camera, the voice and the words run`, await page.eval(`${loops}.length === 16 && ${loops}.every(s => s === 'running')`), JSON.stringify(await page.eval(loops)));
  const cut = await page.eval(`(() => {
    const b = document.querySelector('.sp-stage').getBoundingClientRect(), r = document.querySelector('.sp-rig'), out = [];
    r.style.transition = 'none';
    for (const x of [-16, -11, 4]) for (const y of [-48, 0, 33, 48]) {
      r.style.setProperty('--turn-x', x + 'deg'); r.style.setProperty('--turn-y', y + 'deg');
      for (const e of document.querySelectorAll('.sp-sheet')) { const k = e.getBoundingClientRect(); const over = Math.max(b.left - k.left, k.right - b.right, b.top - k.top, k.bottom - b.bottom); if (over > 0.5) out.push([e.className, x, y, Math.round(over)]); }
    }
    for (const p of ['transition', '--turn-x', '--turn-y']) r.style.removeProperty(p);
    return out;
  })()`);
  check(`${at} layers: nothing is cut off, however it is turned`, cut.length === 0, JSON.stringify(cut.slice(0, 4)));
  if (!vp.mobile) {
    const [x, y] = await page.eval(`(() => { const r = document.querySelector('.sp-stage').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
    const mouse = (type, a) => page.send('Input.dispatchMouseEvent', { type, x: a, y, button: 'left', buttons: 1, clickCount: 1 });
    await mouse('mousePressed', x); await mouse('mouseMoved', x - 100); await mouse('mouseMoved', x - 900); await mouse('mouseReleased', x - 900);
    check(`${at} layers: dragging turns it, and only so far`, await page.eval(`document.querySelector('.sp-rig').style.getPropertyValue('--turn-y')`) === '-48deg');
  }
  const third = `document.querySelectorAll('.sp-box + ol button')[2]`;
  await press(page, third); await sleep(500);
  const dim = `[...document.querySelectorAll('.sp-sheet:not(.sp-frame)')].map(e => [e.className.split(' ')[1], +getComputedStyle(e).opacity])`;
  check(`${at} layers: choosing the camera leaves the camera`, await page.eval(`${dim}.every(([n, o]) => (n === 'sp-camera' ? o === 1 : o < 0.2)) && ${third}.getAttribute('aria-pressed') === 'true'`), JSON.stringify(await page.eval(dim)));
  await press(page, label('Put it together')); await sleep(1300);
  check(`${at} layers: together, they are the finished frame`, await page.eval(`+getComputedStyle(document.querySelector('.sp-frame')).opacity === 1 && document.querySelector('.sp-rig').dataset.apart === undefined && ${dim}.every(d => d[1] === 1)`));
  await page.eval(`window.scrollTo({ top: 0, behavior: 'instant' }), 1`); await sleep(400);
  check(`${at} layers: nothing runs off the screen`, await page.eval(`${loops}.every(s => s === 'paused')`), JSON.stringify(await page.eval(loops)));

  await press(page, `[...document.querySelectorAll('main a')].find(a => a.getAttribute('href') === '#download')`); await sleep(1500);
  const h = `document.querySelector('#download h2').getBoundingClientRect().top`;
  check(`${at} download: the button goes to it, clear of the bar`, await page.eval(`${h} >= 60 && ${h} < 200 && location.hash === '#download'`), String(await page.eval(h)));
  await page.goto('about:blank', { settle: 100 }); await arrive(page, URL_ + '#download', '#download', 1200);
  check(`${at} download: a link straight to it opens there`, await page.eval(`${h} >= 60 && ${h} < 200`), String(await page.eval(h)));
  const files = await page.eval(`[...document.querySelectorAll('#download a')].map(a => a.href)`);
  check(`${at} download: one installer for each system, always the newest`, files.filter(f => /\/releases\/latest\/download\/spoonstill-(macOS\.dmg|Windows-Installer\.exe)$/.test(f)).length === 2, files.join(' '));
  check(`${at}: no errors`, page.errors.length === 0, JSON.stringify(page.errors.slice(0, 2)));
  await page.close();
}

// ── less motion: nothing is fetched or moved until somebody asks
let page = await open({ width: 1440, height: 900, dpr: 1 }, `localStorage.setItem('motion', 'reduce')`);
await sleep(1500);
check('less motion: the film waits, and is not fetched', (await film(page)).paused && page.films.length === 0, page.films.join());
await show(page, '.sp-stage'); await sleep(400);
check('less motion: the scene is already apart, and still', await page.eval(`document.querySelector('.sp-rig').dataset.apart !== undefined && document.querySelector('.sp-stage').getAnimations({ subtree: true }).filter(a => a.playState === 'running').length === 0`));
await press(page, label('Play the film'));
check('less motion: it plays when asked', await until(page, `(() => { const v = document.querySelector('video'); return !v.paused && v.currentTime > 1.3; })()`, 9000));
await page.close();

// ── the film cannot be fetched: the page says so, and tries again
page = await open({ width: 1440, height: 900, dpr: 1 }, `localStorage.setItem('motion', 'reduce')`);
await page.send('Network.setBlockedURLs', { urls: ['*.mp4'] });
await press(page, label('Play with sound'));
check('no film: the page says so', await until(page, `/did not load/.test(document.querySelector('figure [role="status"]').innerText)`, 4000));
await page.send('Network.setBlockedURLs', { urls: [] });
await press(page, label('Play the film'));
check('no film: pressing again gets it', await until(page, `(() => { const v = document.querySelector('video'); return !v.paused && v.currentTime > 0.3 && !/did not load/.test(document.querySelector('figure [role="status"]').innerText); })()`, 9000), JSON.stringify(await film(page)));
await page.close();

done();
