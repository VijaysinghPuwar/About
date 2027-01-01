// The iptables page: the packet streams and the numbers are read from one clock and
// agree, the recorded totals are the report's, each attack lands with the firewall off
// and is stopped with it on, the camera goes to what is pointed at, and the page still
// works without WebGL or with less motion.
//
//   node scripts/verify/iptables-test.mjs            against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite, until } from './fixtures.mjs';
import { EXPERIMENTS, NAMES, SLOTS, WIRE, furniture, gateAt, packetsAt, readoutAt } from '../../src/components/iptables/parts.ts';

const { check, done } = suite();
const ID = EXPERIMENTS.map(e => e.id);
const DUR_MS = 8200; // one pass of an experiment, mirrored from Firewall.tsx

// ── the recorded run, as the report wrote it down
check('four experiments, four tags', EXPERIMENTS.length === 4 && NAMES.length === 4 && ID.join() === 'ssh,icmp,syn,nat');

// The bench is real equipment, not a couple of labelled cubes: a workstation, a rack
// server with a bezel and drive bays, an inline appliance and a cable are many parts.
check('the bench is built from real hardware, not a few boxes', furniture().length >= 30, `${furniture().length} parts`);

// The packets and the numbers must never disagree, because both come from t.
for (const id of ID) {
  let maxCount = 0, fell = false, nan = false, outside = false;
  for (let t = 0; t <= 1.0001; t += 0.02) {
    const { packets, count } = packetsAt(id, true, t);
    maxCount = Math.max(maxCount, count);
    for (let i = 0; i < count; i++) {
      const x = packets[i * 8], y = packets[i * 8 + 1], z = packets[i * 8 + 2], a = packets[i * 8 + 6];
      if ([x, y, z, a].some(Number.isNaN)) nan = true;
      if (x < -2.7 || x > 2.6 || y > 0.6 || y < -0.8 || Math.abs(z) > 0.6 || a < 0 || a > 1.01) outside = true;
      if (y < WIRE - 0.1) fell = true; // a dropped packet has fallen below the wire
    }
  }
  check(`${id}: at most ${SLOTS} packets, none NaN, all on the bench`, maxCount <= SLOTS && !nan && !outside, `count ${maxCount}`);
  if (id !== 'nat') check(`${id}: with the firewall on, packets fall at the gate`, fell);
}

// Off, nothing falls: the attack lands.
for (const id of ['icmp', 'syn']) {
  let fell = false;
  for (let t = 0; t <= 1; t += 0.02) { const { packets, count } = packetsAt(id, false, t); for (let i = 0; i < count; i++) if (packets[i * 8 + 1] < WIRE - 0.2) fell = true; }
  check(`${id}: with the firewall off, nothing is dropped`, !fell);
}

// The winning numbers climb to the real counters, and only then; the rest are plain words.
const fig = (id, on, t) => readoutAt(id, on, t).value;
check('password attack: 61 attacks blocked at the end', fig('ssh', true, 1) === '61' && fig('ssh', true, 0.02) !== '61', fig('ssh', true, 1));
check('ping flood: 94,671 pings blocked at the end', fig('icmp', true, 1) === '94,671' && fig('icmp', true, 0.02) !== '94,671', fig('icmp', true, 1));
check('connection flood: held at 3', fig('syn', true, 1) === '3', fig('syn', true, 1));
check('port redirect: the page loads, and is refused without the rule', fig('nat', true, 1) === 'Loads' && fig('nat', false, 1) === 'Refused');
check('password attack off: the password is cracked', fig('ssh', false, 1) === 'Cracked');

// The gate glows only when it is dropping.
check('the gate is cold with the firewall off', ID.every(id => gateAt(id, false, 0.5).pane === 0));
let hot = false; for (let t = 0; t <= 1; t += 0.02) if (gateAt('icmp', true, t).pane > 0) hot = true;
check('the gate glows when it drops a flood', hot);

// The totals on the page are exactly the recorded ones.
check('recorded totals are the report’s', EXPERIMENTS[1].on.dropped === 94671 && EXPERIMENTS[1].on.accepted === 19 && EXPERIMENTS[0].on.dropped === 61 && EXPERIMENTS[2].on.capped === 3);

// ── the page itself
const text = sel => `(document.querySelector(${JSON.stringify(sel)})?.innerText ?? '').trim()`;
const marks = `[...document.querySelectorAll('.ipt-mark')].map(m => m.innerText.replace(/\\s+/g,' ').trim())`;
const press = async (page, sel, n = 0) => {
  const box = await page.eval(`(() => { const e = document.querySelectorAll(${JSON.stringify(sel)})[${n}]; e.scrollIntoView({block:'center',behavior:'instant'}); const r = e.getBoundingClientRect(); return [r.x + r.width/2, r.y + r.height/2]; })()`);
  await sleep(80); await page.click(...box); await sleep(500);
};
const open = async (vp, before = '') => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch {} ${before}` });
  await arrive(page, BASE + '/work/iptables-hardening', '.ipt-stage', 300);
  return page;
};

const page = await open({ width: 1440, height: 900 });
check('the bench is drawn in WebGL', await page.eval(`!!document.querySelector('.ipt-stage canvas')`) && !await page.eval(`!!document.querySelector('.ipt-stage img')`));
check('four steps and a firewall switch', await page.eval(`document.querySelectorAll('.ipt-box .steps li button').length`) >= 5 && await page.eval(`document.querySelectorAll('.ipt-switch button').length`) === 2);
check('the firewall is on to begin with', await page.eval(`document.querySelectorAll('.ipt-switch button')[1].getAttribute('aria-pressed')`) === 'true');
check('it opens on the password attack, named in plain words', await page.eval(`document.querySelectorAll('.ipt-box .steps button')[0].getAttribute('aria-current')`) === 'step' && (await page.eval(`document.querySelectorAll('.ipt-box .steps button')[0].innerText`)).toLowerCase().includes('password'));
const labelText = (await page.eval(marks)).join(' ');
check('the machine labels are plain (Attacker, Firewall, Server)', ['Attacker', 'Firewall', 'Server'].every(w => labelText.includes(w)), labelText);

// The bench fills its stage: the attacker sits in the left of the frame and the server in
// the right, so it can never shrink back to a small diagram floating in empty space.
const span = await page.eval(`(() => {
  const st = document.querySelector('.ipt-stage').getBoundingClientRect();
  const at = [...document.querySelectorAll('.ipt-mark')].map(e => { const r = e.getBoundingClientRect(); return (r.left + r.width / 2 - st.left) / st.width; });
  return { attacker: at[0], defender: at[2] };
})()`);
check('the bench spans the stage, left to right', span.attacker < 0.42 && span.defender > 0.6 && span.defender - span.attacker > 0.4, `attacker ${span.attacker?.toFixed(2)}, defender ${span.defender?.toFixed(2)}`);

// Pick the ping flood: the figure counts blocked pings and the story is plain English.
await press(page, '.ipt-box .steps li button', 1);
await sleep(2600);
check('ping flood: the figure counts blocked pings', (await page.eval(text('.ipt-figure span'))).includes('blocked'));
const climbed = +(await page.eval(text('.ipt-figure strong'))).replace(/[,\s]/g, '');
check('ping flood: the count has climbed above zero', climbed > 0, climbed);
check('ping flood: plain explanation, and no raw command on the page', (await page.eval(text('.ipt-say'))).toLowerCase().includes('ping') && !(await page.eval(`!!document.querySelector('.ipt-cmd')`)));

// Turn the firewall off: the server suffers, said in plain words.
await press(page, '.ipt-switch button', 0);
await sleep(600);
check('off: the server is swamped', (await page.eval(text('.ipt-say'))).toLowerCase().includes('swamped'));

// Point the camera at a machine: it pins, and pins off again.
await press(page, '.ipt-mark', 2);
check('clicking a machine pins the camera to it', await page.eval(`document.querySelectorAll('.ipt-mark[data-at]').length`) === 1);
await press(page, '.ipt-mark[data-at]', 0);
check('clicking it again steps back', await page.eval(`document.querySelectorAll('.ipt-mark[data-at]').length`) === 0);
check('no console errors', page.errors.length === 0, page.errors.join(' | '));
await page.close();

// Left alone, it plays through the attacks by itself — the owner's ask: no click needed.
const demo = await open({ width: 1440, height: 900 });
const current = () => demo.eval(`[...document.querySelectorAll('.ipt-box .steps button')].findIndex(b => b.getAttribute('aria-current') === 'step')`);
await sleep(500); const firstStep = await current();
await sleep(DUR_MS + 1500); const nextStep = await current();
check('it plays through the attacks on its own, no click', firstStep === 0 && nextStep !== 0, `from ${firstStep} to ${nextStep}`);
check('auto-play: no console errors', demo.errors.length === 0, demo.errors.join(' | '));
await demo.close();

// Less motion: the page shows a settled figure and does not run on its own.
const still = await open({ width: 1440, height: 900 }, `localStorage.setItem('motion','reduce');`);
await sleep(400);
check('less motion: SSH shows its settled total', (await still.eval(text('.ipt-figure strong'))) === '61', await still.eval(text('.ipt-figure strong')));
check('less motion: no console errors', still.errors.length === 0, still.errors.join(' | '));
await still.close();

// No WebGL: the flat still stands in, without errors.
const flat = await open({ width: 1024, height: 900 }, `HTMLCanvasElement.prototype.getContext = function () { return null; };`);
check('without WebGL the still is shown', await flat.eval(`!!document.querySelector('.ipt-stage img')`) && !await flat.eval(`!!document.querySelector('.ipt-stage canvas')`));
check('without WebGL there are no errors', flat.errors.length === 0, flat.errors.join(' | '));
await flat.close();

done('iptables');
