// The WinSecKit page: the event stream and the words are read from one clock and agree,
// the detections and their MITRE ATT&CK techniques are the module's own, each step of the
// intrusion is caught with monitoring on and slips past with it off, the report fills to
// six findings, the camera goes to what is pointed at, and the page still works without
// WebGL or with less motion.
//
//   node scripts/verify/winseckit-test.mjs            against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite } from './fixtures.mjs';
import { DETECTIONS, NAMES, ROWS, SLOTS, boardAt, eventsAt, furniture, readoutAt } from '../../src/components/winseckit/parts.ts';

const { check, done } = suite();
const DUR_MS = 8200; // one pass of a detection, mirrored from Detect.tsx

// ── the recorded detections, as the module defines them
check('six detections, six tags, in order', DETECTIONS.length === 6 && NAMES.length === 6 && DETECTIONS.map(d => d.id).join() === 'WSK0001,WSK0002,WSK0003,WSK0004,WSK0005,WSK0006');
check('every detection carries an event, a technique and a severity', DETECTIONS.every(d => Number.isInteger(d.event) && /^T\d/.test(d.technique) && ['Low', 'Medium', 'High', 'Critical'].includes(d.severity)));
check('the severities are the module’s (WSK0001 High, WSK0006 Critical)', DETECTIONS[0].severity === 'High' && DETECTIONS[5].severity === 'Critical' && DETECTIONS[1].severity === 'Medium');

// The bench is real equipment, not a couple of labelled cubes: a host, a tower, a reader
// and a six-row report board are many parts.
check('the bench is built from real hardware, not a few boxes', furniture().length >= 30, `${furniture().length} parts`);

// The events and the report must never disagree, because both come from t.
for (let s = 0; s < DETECTIONS.length; s++) {
  let maxCount = 0, nan = false, outside = false;
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const { events, count } = eventsAt(s, true, t);
    maxCount = Math.max(maxCount, count);
    for (let i = 0; i < count; i++) {
      const x = events[i * 8], y = events[i * 8 + 1], z = events[i * 8 + 2], a = events[i * 8 + 6];
      if ([x, y, z, a].some(Number.isNaN)) nan = true;
      if (x < -1.9 || x > 2.7 || y < -0.1 || y > 1.0 || Math.abs(z) > 0.7 || a < 0 || a > 1.01) outside = true;
    }
  }
  check(`step ${s + 1}: at most ${SLOTS} events, none NaN, all on the bench`, maxCount <= SLOTS && !nan && !outside, `count ${maxCount}`);
}

// With monitoring on, each step's finding lights its own report row by the end.
for (let s = 0; s < DETECTIONS.length; s++) check(`step ${s + 1}: its report row lights up when caught`, boardAt(s, true, 1).rows[s] > 0.99);
// The report fills: by the last step all six rows are lit.
check('by the last step the report shows all six findings', boardAt(5, true, 1).rows.every(r => r > 0.99) && boardAt(5, true, 1).rows.length === ROWS);
// With monitoring off, nothing is ever flagged.
let litOff = false;
for (let s = 0; s < DETECTIONS.length; s++) for (let t = 0; t <= 1; t += 0.05) if (boardAt(s, false, t).rows.some(r => r > 0)) litOff = true;
check('with monitoring off, no row ever lights', !litOff);

// The reader's lens glows only while monitoring is on.
check('the reader is dark with monitoring off', DETECTIONS.every((_, s) => boardAt(s, false, 0.5).scan === 0));
let glow = false; for (let t = 0; t <= 1; t += 0.02) if (boardAt(0, true, t).scan > 0) glow = true;
check('the reader glows as it reads', glow);

// The words: on shows the real severity and technique; off is simply unseen.
check('on: the password step flags High and its T1110 technique', readoutAt(0, true, 1).value === 'High' && readoutAt(0, true, 1).metric.includes('T1110'));
check('on: the wiped-log step flags Critical', readoutAt(5, true, 1).value === 'Critical');
check('off: every step is unseen', DETECTIONS.every((_, s) => readoutAt(s, false, 0.5).value === 'Unseen'));

// ── the page itself
const text = sel => `(document.querySelector(${JSON.stringify(sel)})?.innerText ?? '').trim()`;
const marks = `[...document.querySelectorAll('.wsk-mark')].map(m => m.innerText.replace(/\\s+/g,' ').trim())`;
const press = async (page, sel, n = 0) => {
  const box = await page.eval(`(() => { const e = document.querySelectorAll(${JSON.stringify(sel)})[${n}]; e.scrollIntoView({block:'center',behavior:'instant'}); const r = e.getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })()`);
  await sleep(80); await page.click(...box); await sleep(500);
};
const open = async (vp, before = '') => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch {} ${before}` });
  await arrive(page, BASE + '/work/automating-infosec', '.wsk-stage', 300);
  return page;
};

const page = await open({ width: 1440, height: 900 });
check('the bench is drawn in WebGL', await page.eval(`!!document.querySelector('.wsk-stage canvas')`) && !await page.eval(`!!document.querySelector('.wsk-stage img')`));
check('six steps and a monitoring switch', await page.eval(`document.querySelectorAll('.wsk-box .steps li button').length`) >= 7 && await page.eval(`document.querySelectorAll('.wsk-switch button').length`) === 2);
check('monitoring is on to begin with', await page.eval(`document.querySelectorAll('.wsk-switch button')[1].getAttribute('aria-pressed')`) === 'true');
check('it opens on the first step, named in plain words', await page.eval(`document.querySelectorAll('.wsk-box .steps button')[0].getAttribute('aria-current')`) === 'step' && (await page.eval(`document.querySelectorAll('.wsk-box .steps button')[0].innerText`)).toLowerCase().includes('password'));
const labelText = (await page.eval(marks)).join(' ');
check('the machine labels are plain (Host, WinSecKit, Report)', ['Host', 'WinSecKit', 'Report'].every(w => labelText.includes(w)), labelText);

// The bench fills its stage: the host sits in the left of the frame and the report in the
// right, so it can never shrink back to a small diagram floating in empty space.
const span = await page.eval(`(() => {
  const st = document.querySelector('.wsk-stage').getBoundingClientRect();
  const at = [...document.querySelectorAll('.wsk-mark')].map(e => { const r = e.getBoundingClientRect(); return (r.left + r.width / 2 - st.left) / st.width; });
  return { host: at[0], board: at[2] };
})()`);
check('the bench spans the stage, left to right', span.host < 0.42 && span.board > 0.6 && span.board - span.host > 0.4, `host ${span.host?.toFixed(2)}, report ${span.board?.toFixed(2)}`);

// Jump to the wiped-log step: the figure shows a severity word and the story is plain.
await press(page, '.wsk-box .steps li button', 5);
await sleep(DUR_MS * 0.72);
check('wiped-log step: the figure shows a severity', ['High', 'Medium', 'Critical'].includes(await page.eval(text('.wsk-figure strong'))), await page.eval(text('.wsk-figure strong')));
check('wiped-log step: plain explanation, and no raw command on the page', (await page.eval(text('.wsk-say'))).toLowerCase().includes('log') && !(await page.eval(`!!document.querySelector('.wsk-cmd')`)));

// Turn monitoring off: the breach is unseen, said plainly.
await press(page, '.wsk-switch button', 0);
await sleep(500);
check('off: the figure reads Unseen', (await page.eval(text('.wsk-figure strong'))) === 'Unseen', await page.eval(text('.wsk-figure strong')));

// Point the camera at a machine: it pins, and pins off again.
await press(page, '.wsk-mark', 2);
check('clicking a machine pins the camera to it', await page.eval(`document.querySelectorAll('.wsk-mark[data-at]').length`) === 1);
await press(page, '.wsk-mark[data-at]', 0);
check('clicking it again steps back', await page.eval(`document.querySelectorAll('.wsk-mark[data-at]').length`) === 0);
check('no console errors', page.errors.length === 0, page.errors.join(' | '));
await page.close();

// Left alone, it plays through the intrusion by itself — the owner's ask: no click needed.
const demo = await open({ width: 1440, height: 900 });
const current = () => demo.eval(`[...document.querySelectorAll('.wsk-box .steps button')].findIndex(b => b.getAttribute('aria-current') === 'step')`);
await sleep(500); const firstStep = await current();
await sleep(DUR_MS + 1500); const nextStep = await current();
check('it plays through the intrusion on its own, no click', firstStep === 0 && nextStep !== 0, `from ${firstStep} to ${nextStep}`);
check('auto-play: no console errors', demo.errors.length === 0, demo.errors.join(' | '));
await demo.close();

// Less motion: the page shows a settled finding and does not run on its own.
const still = await open({ width: 1440, height: 900 }, `localStorage.setItem('motion','reduce');`);
await sleep(400);
check('less motion: the first step shows its settled severity', (await still.eval(text('.wsk-figure strong'))) === 'High', await still.eval(text('.wsk-figure strong')));
check('less motion: no console errors', still.errors.length === 0, still.errors.join(' | '));
await still.close();

// No WebGL: the flat still stands in, without errors.
const flat = await open({ width: 1024, height: 900 }, `HTMLCanvasElement.prototype.getContext = function () { return null; };`);
check('without WebGL the still is shown', await flat.eval(`!!document.querySelector('.wsk-stage img')`) && !await flat.eval(`!!document.querySelector('.wsk-stage canvas')`));
check('without WebGL there are no errors', flat.errors.length === 0, flat.errors.join(' | '));
await flat.close();

done('winseckit');
