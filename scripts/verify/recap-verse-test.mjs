// The Recap Verse page: the sample chapter goes through its seven steps, each
// step shows what it says and stays on its stage, the speaker answers are the
// recorded ones, and the video plays with its voice.
//
//   node scripts/verify/recap-verse-test.mjs            against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite, until } from './fixtures.mjs';
import { CAST, PANELS, STRIP } from '../../src/components/recapverse/chapter.ts';

const { check, done } = suite();
const STEPS = ['Import', 'Cut', 'Sequence', 'Cast', 'Narrate', 'Voice', 'Render'];
const label = t => `[...document.querySelectorAll('main button')].find(b => (b.getAttribute('aria-label') ?? b.innerText).trim() === ${JSON.stringify(t)})`;
const press = async (page, js) => {
  await page.eval(`(${js}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(150);
  const c = await page.eval(`(() => { const r = (${js}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`);
  await page.click(...c);
};
const show = (page, sel) => page.eval(`document.querySelector(${JSON.stringify(sel)}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`);
const step = page => page.eval(`+document.querySelector('.rv-stage').dataset.step`);
const open = async (vp, before) => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Network.enable');
  page.files = [];
  page.on('Network.requestWillBeSent', e => { const f = e.request.url.split('/projects/recap-verse/')[1]; if (f) page.files.push(f); });
  // The suites share one browser, and one before this may have left less motion switched on.
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch { /* about:blank has none. */ } ${before ?? ''}` });
  await arrive(page, BASE + '/work/recap-verse', '.rv-stage', 0);
  return page;
};
/** What can be seen on the stage, and where, in hundredths of its size. */
const seen = page => page.eval(`(() => {
  const g = document.querySelector('.rv-stage').getBoundingClientRect(), all = s => [...document.querySelectorAll('.rv-stage ' + s)];
  const lit = e => { for (let n = e; n && !n.classList.contains('rv-stage'); n = n.parentElement) if (+getComputedStyle(n).opacity < 0.99) return false; return true; };
  const at = e => { const r = e.getBoundingClientRect(); return { l: (r.left - g.left) / g.width, r: (r.right - g.left) / g.width, t: (r.top - g.top) / g.height, b: (r.bottom - g.top) / g.height, w: r.width, h: r.height, text: e.innerText ?? '' }; };
  const list = s => all(s).filter(lit).map(at);
  return { panels: list('.rv-panel'), sheet: list('.rv-sheet'), cuts: list('.rv-sheet i'), numbers: list('.rv-number'), names: list('.rv-who b'), line: list('.rv-line'), track: list('.rv-track'), seconds: list('.rv-track span'), shapes: list('.rv-shape img'), sizes: list('.rv-shape figcaption'), loaded: all('img').every(i => i.naturalWidth > 0), said: document.querySelector('.rv-box > p').innerText, current: document.querySelectorAll('.rv-steps [aria-current]').length };
})()`);
const BELONGS = { sheet: [0, 1], cuts: [1], numbers: [1, 2], names: [3], line: [4], track: [5], shapes: [6] };

for (const vp of [{ width: 1440, height: 900, dpr: 1 }, { width: 393, height: 659, dpr: 2, mobile: true }, { width: 320, height: 460, dpr: 2, mobile: true }]) {
  const at = `@${vp.width}`, page = await open(vp);

  // ── by itself, once, and not while nobody is looking
  await show(page, '.rv-stage');
  check(`${at} steps: they start by themselves`, await until(page, `+document.querySelector('.rv-stage').dataset.step >= 1`, 6000));
  await page.eval(`window.scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }), 1`); await sleep(300);
  const left = await step(page); await sleep(3300);
  check(`${at} steps: they wait while the stage is off the screen`, await step(page) === left);
  await show(page, '.rv-stage');
  check(`${at} steps: they carry on when it is back`, await until(page, `+document.querySelector('.rv-stage').dataset.step === ${left + 1}`, 5000));
  await press(page, label('Pause the steps')); await sleep(100);
  const held = await step(page); await sleep(3300);
  check(`${at} steps: the pause button holds them`, await step(page) === held && await page.eval(`!!${label('Play the steps')}`));

  // ── each step shows its own things, all of them on the stage
  const texts = new Set();
  for (const [i, name] of STEPS.entries()) {
    await press(page, label(name)); await sleep(1500);
    const s = await seen(page), n = await step(page); texts.add(s.said);
    const wrong = Object.entries(BELONGS).filter(([k, on]) => (s[k].length > 0) !== on.includes(i)).map(([k]) => k);
    const off = [...s.panels, ...s.sheet, ...s.names, ...s.line, ...s.track, ...s.seconds, ...s.shapes, ...s.sizes].filter(r => r.l < -0.002 || r.r > 1.002 || r.t < -0.002 || r.b > 1.002);
    check(`${at} ${name}: only what belongs to it, and none of it cut off`, n === i && s.current === 1 && s.loaded && wrong.length === 0 && off.length === 0 && s.panels.length === (i === 6 ? 0 : 4), JSON.stringify({ n, wrong, off, panels: s.panels.length }));
    // Hidden parts count too: the sweep of every page reads them as something cut off.
    const past = await page.eval(`(() => { const s = document.querySelector('.rv-stage'); return s.scrollWidth - s.clientWidth; })()`);
    check(`${at} ${name}: nothing, seen or not, is wider than the stage`, past <= 1, String(past));
    if (i === 1) check(`${at} Cut: a box for every panel`, s.cuts.length === STRIP.cuts.length && s.cuts.every((c, k) => !k || c.t > s.cuts[k - 1].t));
    if (i === 3) check(`${at} Cast: the names can be read`, s.names.map(x => x.text).join() === CAST.map(c => c.name).join() && s.names.every(x => x.h >= 15), JSON.stringify(s.names));
    if (i === 4) check(`${at} Narrate: the first line, under its panel`, s.line[0]?.text === PANELS[0].line && s.line[0].t > s.panels[0].b, JSON.stringify([s.line, s.panels[0]]));
    if (i === 5) check(`${at} Voice: every panel is as wide as its line is long`, s.panels.every((p, k) => Math.abs(p.w / s.panels[0].w - PANELS[k].seconds / PANELS[0].seconds) < 0.03) && s.seconds.map(x => x.text).join() === PANELS.map(p => p.seconds.toFixed(1) + ' s').join(), JSON.stringify(s.panels.map(p => p.w)));
    if (i === 6) check(`${at} Render: wide, tall and square, and apart`, s.sizes.map(x => x.text).join() === '16:9,9:16,1:1' && [16 / 9, 9 / 16, 1].every((r, k) => Math.abs(s.shapes[k].w / s.shapes[k].h / r - 1) < 0.08) && s.shapes[0].r < s.shapes[1].l && s.shapes[1].r < s.shapes[2].l, JSON.stringify(s.shapes));
  }
  check(`${at} steps: seven different sentences`, texts.size === 7);
  const targets = await page.eval(`[...document.querySelectorAll('.rv-steps button')].map(b => { const r = document.createRange(); r.selectNodeContents(b); const c = r.getBoundingClientRect(), q = b.getBoundingClientRect(); return [q.height, q.right - c.right]; })`);
  check(`${at} steps: easy to press, and no name runs into the next`, targets.length === 8 && targets.every(([h, spare]) => h >= 44 && spare >= -1), JSON.stringify(targets));
  await press(page, label('Play the steps')); await sleep(200);
  check(`${at} steps: play starts again from the first`, await step(page) === 0 && await until(page, `+document.querySelector('.rv-stage').dataset.step === 1`, 4000));
  if (!vp.mobile) check(`${at} steps: and they stop at the last`, await until(page, `+document.querySelector('.rv-stage').dataset.step === 6 && !!${label('Play the steps')}`, 20000));
  else await press(page, label('Pause the steps'));

  // ── who said it: the recorded answers
  const bubble = `document.querySelector('img[src$="panel-2.webp"][alt]:not([alt=""])')`;
  for (const [name, box, tip] of [['The tail points at the guard', [44, 176, 90, 178], 'L106 198'], ['The tail points at the Warden', [300, 52, 338, 346], 'L428 104'], ['There is no tail', [300, 52, 338, 346], null]]) {
    await press(page, `[...document.querySelectorAll('main ol button')].find(b => b.innerText.includes(${JSON.stringify(name)}))`); await sleep(400);
    const r = await page.eval(`(() => { const svg = ${bubble}.nextElementSibling, on = e => +getComputedStyle(e).opacity === 1; const g = [...svg.querySelectorAll('g')].filter(on); return { boxes: g.map(x => ['x', 'y', 'width', 'height'].map(k => +x.querySelector('rect').getAttribute(k))), tails: g.map(x => x.querySelector('path')?.getAttribute('d') ?? null), pressed: [...document.querySelectorAll('main ol button[aria-pressed="true"]')].map(b => b.innerText).join() }; })()`);
    check(`${at} speaker: ${name.toLowerCase()}`, r.boxes.length === 1 && r.boxes[0].join() === box.join() && (tip ? r.tails[0].includes(tip) : r.tails[0] === null) && r.pressed.includes(name), JSON.stringify(r));
  }

  // ── the video
  await show(page, 'video');
  check(`${at} film: it starts by itself, without sound`, await until(page, `(() => { const v = document.querySelector('video'); return !v.paused && v.currentTime > 1 && v.muted; })()`, 12000));
  const f = await page.eval(`(() => { const v = document.querySelector('video'); return { long: v.duration, w: v.videoWidth, tiles: [...document.querySelectorAll('figure ol button')].map(b => b.getBoundingClientRect().width) }; })()`);
  check(`${at} film: the one for this screen, as long as its strip says`, page.files.filter(n => /mp4/.test(n)).join() === (vp.mobile ? 'film-small.mp4' : 'film.mp4') && Math.abs(f.long - 10.75) < 0.08 && f.tiles.length === 4 && f.tiles.every(w => w >= 44), JSON.stringify({ ...f, files: page.files }));
  await press(page, label('Play with sound'));
  check(`${at} film: with sound it starts again, and has a voice in it`, await until(page, `(() => { const v = document.querySelector('video'); return !v.muted && !v.paused && v.currentTime > 0.8 && v.currentTime < 4 && (v.webkitAudioDecodedByteCount ?? 1) > 0; })()`, 6000));
  await press(page, `document.querySelectorAll('figure ol button')[2]`); await sleep(500);
  const jump = await page.eval(`(() => { const t = document.querySelectorAll('figure ol button')[2], m = document.querySelector('figure .border-signal').getBoundingClientRect().left, r = t.getBoundingClientRect(); return { t: document.querySelector('video').currentTime, on: t.getAttribute('aria-current'), mark: (m - r.left) / r.width }; })()`);
  check(`${at} film: Sae goes to Sae, and the mark is on her picture`, jump.t > 6 && jump.t < 7.6 && jump.on === 'true' && jump.mark > 0 && jump.mark < 0.7, JSON.stringify(jump));

  // ── the rest
  await show(page, 'picture img');
  check(`${at} workspace: the picture for this screen`, await until(page, `(() => { const i = document.querySelector('picture img'); return i.currentSrc.endsWith(${JSON.stringify(vp.width < 640 ? 'app-phone.webp' : 'app.webp')}) && i.naturalWidth > 0; })()`));
  check(`${at}: the product is linked, and its private repository is not`, await page.eval(`document.querySelectorAll('main a[href="https://recapverse.com"]').length === 1 && !document.querySelector('main a[href*="github.com"]')`));
  const out = await page.eval(`(() => { const edge = innerWidth - parseFloat(getComputedStyle(document.querySelector('article')).paddingRight) + 1; return [...document.querySelectorAll('article > header, article > header > *, article > section, article > section > *')].filter(e => e.getBoundingClientRect().right > edge).map(e => e.tagName); })()`);
  check(`${at}: nothing reaches past the margin`, out.length === 0, JSON.stringify(out));
  check(`${at}: no errors`, page.errors.length === 0, JSON.stringify(page.errors.slice(0, 2)));
  await page.close();
}

// ── a low laptop: the whole stage is on the first screen
let page = await open({ width: 1366, height: 657, dpr: 1 }); await sleep(400);
const low = await page.eval(`document.querySelector('.rv-stage').getBoundingClientRect().bottom - innerHeight`);
check('@1366x657: the whole stage is on the first screen', low <= 1, String(low));
await page.close();

// ── less motion: nothing starts, and a step is there at once
page = await open({ width: 1440, height: 900, dpr: 1 }, `localStorage.setItem('motion', 'reduce');`);
await show(page, '.rv-stage'); await sleep(3500);
check('less motion: the steps do not start', await step(page) === 0);
await press(page, label('Voice')); await sleep(120);
const quiet = await seen(page);
check('less motion: a step is there at once', quiet.track.length === 1 && Math.abs(quiet.panels[3].w / quiet.panels[0].w - PANELS[3].seconds / PANELS[0].seconds) < 0.03, JSON.stringify(quiet.panels));
await show(page, 'video'); await sleep(900);
check('less motion: the video is not fetched', !page.files.some(f => /mp4/.test(f)));
await page.close();

done();
