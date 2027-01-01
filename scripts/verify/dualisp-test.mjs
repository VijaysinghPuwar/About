// The Dual-ISP page: the packets and the words are read from one clock and agree, the
// addresses, MACs and counts are the assessment's own, the fault shows with the fix off and
// the remediated network with it on, the camera goes to what is pointed at, and the page
// still works without WebGL or with less motion.
//
//   node scripts/verify/dualisp-test.mjs            against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite } from './fixtures.mjs';
import { CHECKS, NAMES, SLOTS, furniture, packetsAt, readoutAt, stateAt } from '../../src/components/dualisp/parts.ts';

const { check, done } = suite();
const DUR_MS = 8200; // one pass of a check, mirrored from Survey.tsx

// ── the recorded checks, as the assessment defines them
check('five checks, five tags, in order', CHECKS.length === 5 && NAMES.length === 5 && CHECKS.map(c => c.id).join() === 'V-scans,V-gateway,V-nas,V-renumber,V-recheck');
check('every check has a before and an after, each with a figure, a label and a sentence', CHECKS.every(c =>
  c.before && c.after && [c.before, c.after].every(s => typeof s.value === 'string' && s.value && typeof s.metric === 'string' && typeof s.detail === 'string' && s.detail.length > 20)));

// The facts on the page are the repository's: the two MACs, the new prefix, the live counts.
const allText = CHECKS.flatMap(c => [c.before.value, c.before.metric, c.before.detail, c.after.value, c.after.metric, c.after.detail]).join(' ');
check('the gateway MACs are the assessment’s (3C:6A:D2 and 24:2F:D0)', allText.includes('3C:6A:D2') && allText.includes('24:2F:D0'));
check('the fix and its live counts are the assessment’s (192.168.20, 90 ARP frames, 0 of 2)', allText.includes('192.168.20') && /90 ARP frames/.test(allText) && /0 of 2|zero of two/i.test(allText));

// The bench is real equipment, not a couple of labelled cubes: two routers, a NAS, two
// clients, the cables and the desk are many parts.
check('the bench is built from real hardware, not a few boxes', furniture().length >= 30, `${furniture().length} parts`);
// The parts that the fix recolours exist and are named.
const kinds = new Set(furniture().map(b => b.kind).filter(Boolean));
check('the changing parts carry kinds (claimA, claimB, nasB, cableB)', ['claimA', 'claimB', 'nasB', 'cableB'].every(k => kinds.has(k)));

// The packets and the state must never disagree, because both come from t, and every packet
// stays on the bench.
for (let s = 0; s < CHECKS.length; s++) {
  for (const fixed of [false, true]) {
    let maxCount = 0, nan = false, outside = false;
    for (let t = 0; t <= 1.0001; t += 0.02) {
      const { packets, count } = packetsAt(s, fixed, t);
      maxCount = Math.max(maxCount, count);
      for (let i = 0; i < count; i++) {
        const x = packets[i * 8], y = packets[i * 8 + 1], z = packets[i * 8 + 2], a = packets[i * 8 + 6];
        if ([x, y, z, a].some(Number.isNaN)) nan = true;
        if (x < -3.1 || x > 3.1 || y < -0.1 || y > 0.8 || Math.abs(z) > 1.0 || a < 0 || a > 1.01) outside = true;
      }
    }
    check(`check ${s + 1} (${fixed ? 'after' : 'before'}): at most ${SLOTS} packets, none NaN, all on the bench`, maxCount <= SLOTS && !nan && !outside, `count ${maxCount}`);
  }
}

// The state's pulse is bounded and the fix flag follows the toggle.
check('the state pulse stays in range and the fix flag follows the toggle', CHECKS.every((_, s) =>
  stateAt(s, true, 0.5).fixed === true && stateAt(s, false, 0.5).fixed === false &&
  [0, 0.3, 0.6, 1].every(t => { const p = stateAt(s, true, t).pulse; return p >= 0 && p <= 1; })));

// The words: after is the remediated finding (good), before is the fault (not good).
check('after reads as remediated, before reads as the fault', CHECKS.every((_, s) => readoutAt(s, true, 1).good === true && readoutAt(s, false, 1).good === false));
check('after: the gateway check shows one MAC; the re-check shows the live counts', readoutAt(1, true, 1).value === 'One MAC' && readoutAt(4, true, 1).value === '0 of 2 up' && readoutAt(4, true, 1).metric.includes('0 duplicates'));
check('before: the gateway check shows two MACs', readoutAt(1, false, 1).value === 'Two MACs');

// ── the page itself
const text = sel => `(document.querySelector(${JSON.stringify(sel)})?.innerText ?? '').trim()`;
const marks = `[...document.querySelectorAll('.disp-mark')].map(m => m.innerText.replace(/\\s+/g,' ').trim())`;
const press = async (page, sel, n = 0) => {
  const box = await page.eval(`(() => { const e = document.querySelectorAll(${JSON.stringify(sel)})[${n}]; e.scrollIntoView({block:'center',behavior:'instant'}); const r = e.getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })()`);
  await sleep(80); await page.click(...box); await sleep(500);
};
const open = async (vp, before = '') => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch {} ${before}` });
  await arrive(page, BASE + '/work/dual-isp-subnet-remediation', '.disp-stage', 300);
  return page;
};

const page = await open({ width: 1440, height: 900 });
check('the bench is drawn in WebGL', await page.eval(`!!document.querySelector('.disp-stage canvas')`) && !await page.eval(`!!document.querySelector('.disp-stage img')`));
check('five steps and a before/after switch', await page.eval(`document.querySelectorAll('.disp-box .steps li button').length`) >= 6 && await page.eval(`document.querySelectorAll('.disp-switch button').length`) === 2);
check('it opens on the remediated network (After pressed)', await page.eval(`document.querySelectorAll('.disp-switch button')[1].getAttribute('aria-pressed')`) === 'true');
check('it opens on the first check, named in plain words', await page.eval(`document.querySelectorAll('.disp-box .steps button')[0].getAttribute('aria-current')`) === 'step' && (await page.eval(`document.querySelectorAll('.disp-box .steps button')[0].innerText`)).toLowerCase().includes('scan'));
const labelText = (await page.eval(marks)).join(' ');
check('the device labels are plain (Router A, Router B, NAS-01)', ['Router A', 'Router B', 'NAS-01'].every(w => labelText.includes(w)), labelText);

// The bench fills its stage: Router A sits in the left of the frame and Router B in the
// right, so it can never shrink to a small diagram floating in empty space.
const span = await page.eval(`(() => {
  const st = document.querySelector('.disp-stage').getBoundingClientRect();
  const at = [...document.querySelectorAll('.disp-mark')].map(e => { const r = e.getBoundingClientRect(); return (r.left + r.width / 2 - st.left) / st.width; });
  return { a: at[0], b: at[1] };
})()`);
check('the bench spans the stage, left to right', span.a < 0.42 && span.b > 0.58 && span.b - span.a > 0.4, `router A ${span.a?.toFixed(2)}, router B ${span.b?.toFixed(2)}`);

// After (the default): Router B wears its own prefix. Flip to Before: it shares the gateway IP.
check('after: Router B carries its own prefix 192.168.20.1', labelText.includes('192.168.20.1'));
await press(page, '.disp-switch button', 0); // Before
await sleep(500);
const beforeLabels = (await page.eval(marks)).join(' ');
check('before: both routers claim 192.168.0.1', (beforeLabels.match(/192\.168\.0\.1/g) || []).length >= 2, beforeLabels);
await press(page, '.disp-box .steps li button', 1); // the one-IP-two-MACs check
await sleep(DUR_MS * 0.6);
check('before, gateway check: the figure reads Two MACs and the story names Layer 2', (await page.eval(text('.disp-figure strong'))) === 'Two MACs' && (await page.eval(text('.disp-say'))).includes('Layer 2'), await page.eval(text('.disp-figure strong')));

// Back to After: the same check now reads one MAC.
await press(page, '.disp-switch button', 1); // After
await sleep(DUR_MS * 0.6);
check('after, gateway check: the figure reads One MAC', (await page.eval(text('.disp-figure strong'))) === 'One MAC', await page.eval(text('.disp-figure strong')));

// Point the camera at a device: it pins, and pins off again.
await press(page, '.disp-mark', 2);
check('clicking a device pins the camera to it', await page.eval(`document.querySelectorAll('.disp-mark[data-at]').length`) === 1);
await press(page, '.disp-mark[data-at]', 0);
check('clicking it again steps back', await page.eval(`document.querySelectorAll('.disp-mark[data-at]').length`) === 0);
check('no raw command or terminal on the page', !await page.eval(`!!document.querySelector('.disp-cmd')`));
check('no console errors', page.errors.length === 0, page.errors.join(' | '));
await page.close();

// Left alone, it plays through the checks by itself — no click needed.
const demo = await open({ width: 1440, height: 900 });
const current = () => demo.eval(`[...document.querySelectorAll('.disp-box .steps button')].findIndex(b => b.getAttribute('aria-current') === 'step')`);
await sleep(500); const firstStep = await current();
await sleep(DUR_MS + 1500); const nextStep = await current();
check('it plays through the checks on its own, no click', firstStep === 0 && nextStep !== 0, `from ${firstStep} to ${nextStep}`);
check('auto-play: no console errors', demo.errors.length === 0, demo.errors.join(' | '));
await demo.close();

// Less motion: the page shows a settled finding and does not run on its own.
const still = await open({ width: 1440, height: 900 }, `localStorage.setItem('motion','reduce');`);
await sleep(400);
check('less motion: the first check shows its settled figure', (await still.eval(text('.disp-figure strong'))).length > 0, await still.eval(text('.disp-figure strong')));
check('less motion: no console errors', still.errors.length === 0, still.errors.join(' | '));
await still.close();

// No WebGL: the flat still stands in, without errors.
const flat = await open({ width: 1024, height: 900 }, `HTMLCanvasElement.prototype.getContext = function () { return null; };`);
check('without WebGL the still is shown', await flat.eval(`!!document.querySelector('.disp-stage img')`) && !await flat.eval(`!!document.querySelector('.disp-stage canvas')`));
check('without WebGL there are no errors', flat.errors.length === 0, flat.errors.join(' | '));
await flat.close();

done('dualisp');
