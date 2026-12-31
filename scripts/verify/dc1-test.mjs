// DC1's page: its pings take the paths whose length the lab recorded, its words agree with the
// recording, no cable touches another, the picture and the rows are one moment of one run, and
// the page still works without WebGL or with less motion.
//
//   node scripts/verify/dc1-test.mjs             against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite, until } from './fixtures.mjs';
import { FLOWS, LINKS, MOVED, RUNS, routers, there } from '../../src/components/dc1/network.ts';
import { DEVICES, FRONT, LINES, PANEL, PLACED, PLATES, WIRE, ends } from '../../src/components/dc1/racks.ts';
import { DRILLS, answered, tried } from '../../src/components/dc1/drills.ts';

const { check, done } = suite();
const LAB = 'https://github.com/VijaysinghPuwar/enterprise-datacenter-network-lab';
const drill = id => DRILLS.find(d => d.id === id);

// ── the pings, against what was left of each answer's time to live
check('the eight runs, in the order they were made', DRILLS.map(d => d.id).join() === 'F01,F02,F03,F04,F03_v2,F05_v2,F05_v3,F03_v3' && RUNS.length === 8);
for (const d of DRILLS) for (const r of d.rows) {
  check(`${d.id} ${r.id}: before the fault its answer passes as many routers as recorded`, !!r.before.back && 128 - routers(r.before.back, r.to, r.from) === r.ttl, `${r.before.back && routers(r.before.back, r.to, r.from)} ${r.ttl}`);
  const came = r.pings.at(-1) === '#';
  check(`${d.id} ${r.id}: after it, there is a way exactly if its pings came back`, !!r.after.back === came && (!came || 128 - routers(r.after.back, r.to, r.from) === r.ttl));
}
// ── the words, against the recording
const LOST = { F01: [1, 240], F02: [0, 200], F04: [20, 150], F03_v2: [23, 250], F05_v3: [35, 250], F03_v3: [28, 250] };
for (const [id, [lost, sent]] of Object.entries(LOST)) check(`${id}: ${lost} of ${sent} lost`, drill(id).lost === lost && drill(id).sent === sent && !drill(id).instead, `${drill(id).lost} of ${drill(id).sent}`);
const lost = (id, from) => { const r = drill(id).rows.find(q => q.from === from); return [...r.pings].filter(c => c === '.').length; };
const all = id => drill(id).rows.map(r => lost(id, r.from));
check('F01: the lost one was sent before the cable went down', drill('F01').rows.every(r => [...r.pings].every((c, i) => c === '#' || r.at[i] < drill('F01').fault)));
check('F03: the database never comes back, and the rest does after five or six', !drill('F03').rows.find(r => r.to === 'DB-02').after.back && !!drill('F03').instead && drill('F03').rows.filter(r => r.to !== 'DB-02').every(r => [5, 6].includes(lost('F03', r.from))));
check('F04: ten on each stream to the internet, none inside', drill('F04').rows.every(r => lost('F04', r.from) === (r.to === 'INET-SRV' ? 10 : 0)));
check('F03_v2: five for the database, none for the internet', lost('F03_v2', 'APP-01') === 5 && lost('F03_v2', 'SVC-MON') === 0);
check('F05_v2: some answered twice, the database and the internet stay lost', drill('F05_v2').rows.some(r => r.twice) && drill('F05_v2').rows.every(r => !!r.after.back === !['DB-02', 'INET-SRV'].includes(r.to)) && !!drill('F05_v2').instead);
check('F05_v3: seven on every stream', all('F05_v3').every(n => n === 7), all('F05_v3').join());
check('F03_v3: six to eight inside, none for the internet', drill('F03_v3').rows.every(r => { const n = lost('F03_v3', r.from); return r.to === 'INET-SRV' ? n === 0 : n >= 6 && n <= 8; }), all('F03_v3').join());
check('flows: eight that must work and do, four that must not and do not', FLOWS.length === 12 && FLOWS.filter(f => f.expect === 'permit' && f.got > 0).length === 8 && FLOWS.filter(f => f.expect === 'deny' && f.got === 0).length === 4);

// ── the racks: 22 devices, 26 cables, each between two ports of its own, and clear of everything
const [first, now] = [1, 2].map(design => LINES.filter(l => there(l.id, design)));
check('22 devices, and 26 cables in either cabling', DEVICES.length === 22 && first.length === 26 && now.length === 26, `${DEVICES.length} ${first.length} ${now.length}`);
check('only the firewall’s two cables were moved', first.filter(l => !now.includes(l)).length === 2 && now.filter(l => !first.includes(l)).length === 2 && [...MOVED.first, ...MOVED.now].every(id => { const l = LINKS.find(q => q.id === id); return l.a === 'FW-1' || l.b === 'FW-1'; }));
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
for (const ls of [first, now]) check('no port has two cables', new Set(ls.flatMap(l => ends(l.id).map(e => e.at.map(v => v.toFixed(3)).join()))).size === 52);
for (const l of LINES) check(`cable ${l.id}: from its port to its other port`, ends(l.id).every((e, i) => apart(l.points.at(i ? -1 : 0), e.at) < 0.03), ends(l.id).map((e, i) => apart(l.points.at(i ? -1 : 0), e.at).toFixed(3)).join());
const between = (a, b, c, d) => {
  const s = (p, q) => p.map((v, i) => v - q[i]), dot = (p, q) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], hold = v => Math.max(0, Math.min(1, v));
  const u = s(b, a), v = s(d, c), w = s(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), q = A * C - B * B;
  let m = q < 1e-12 ? 0 : hold((B * E - C * D) / q); const n = C ? hold((B * m + E) / C) : 0; m = A ? hold((B * n - D) / A) : 0;
  return Math.hypot(...w.map((_, i) => a[i] + u[i] * m - c[i] - v[i] * n));
};
const free = (l, i) => l.far[i] >= 0.03 && l.far[i - 1] <= l.long - 0.03;
for (const [name, ls] of [['first', first], ['final', now]]) {
  const touching = [];
  ls.forEach((a, i) => ls.slice(i + 1).forEach(b => {
    let least = 9;
    for (let p = 1; p < a.points.length; p++) if (free(a, p)) for (let q = 1; q < b.points.length; q++) if (free(b, q)) least = Math.min(least, between(a.points[p - 1], a.points[p], b.points[q - 1], b.points[q]));
    if (least < WIRE * 2 - 0.0002) touching.push(`${a.id} ${b.id} ${least.toFixed(4)}`);
  }));
  check(`${name} cabling: no two cables touch`, touching.length === 0, touching.join('; '));
}
const inside = LINES.flatMap(l => l.points.flatMap(([x, y, z], i) => (l.far[i] < 0.02 || l.far[i] > l.long - 0.02 || z >= FRONT + WIRE ? [] : DEVICES.filter(d => Math.abs(x - PLACED[d].x) < PANEL && Math.abs(y - PLACED[d].y) < PLACED[d].h / 2).map(d => `${l.id} ${d}`))));
check('no cable goes through a panel', inside.length === 0, [...new Set(inside)].join('; '));
check('every device has its plate', DEVICES.every(d => PLATES.some(p => p.d === d)));

const open = async (vp, before = '') => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Network.enable');
  page.away = [];
  page.on('Network.requestWillBeSent', e => { if (/^http/.test(e.request.url) && new URL(e.request.url).origin !== new URL(BASE).origin) page.away.push(e.request.url); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch { /* about:blank has none. */ } ${before}` });
  await arrive(page, BASE + '/work/enterprise-datacenter-network-lab', '.dc-stage', 500);
  page.ready = await until(page, `document.querySelector('.dc-stage').dataset.ready === 'true' || !!document.querySelector('.dc-stage img')?.naturalWidth && !document.querySelector('.dc-stage canvas')`, 15000);
  return page;
};
const told = page => page.eval(`(({ look, kept, ...t }) => ({ ...t, kept }))(document.querySelector('.dc-stage canvas').scene.told)`);
const scene = (page, what) => page.eval(`(() => { const s = document.querySelector('.dc-stage canvas').scene; return ${what}; })()`);
const choose = (page, id) => page.eval(`document.querySelectorAll('.dc-runs button')[${DRILLS.findIndex(d => d.id === id)}].click(), 1`);
/** To a moment of the run, by the slider. */
const at = async (page, t) => { await page.eval(`(() => { const i = document.querySelector('.dc-foot input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${t}); i.dispatchEvent(new Event('input', { bubbles: true })); return 1; })()`); await sleep(120); };
const counts = page => page.eval(`[...document.querySelectorAll('.dc-plot output')].map(o => o.textContent)`);
const see = page => page.eval(`(() => { const s = document.querySelector('.dc-stage').getBoundingClientRect(); scrollBy({ top: s.top - 64, behavior: 'instant' }); return 1; })()`);

for (const vp of [{ width: 1440, height: 900, dpr: 1 }, { width: 1024, height: 768, dpr: 1 }, { width: 393, height: 659, dpr: 2, mobile: true }, { width: 734, height: 331, dpr: 2, mobile: true }, { width: 320, height: 460, dpr: 2, mobile: true }]) {
  const on = `@${vp.width}`, page = await open(vp);
  check(`${on} the racks have come, and the picture of them has gone`, page.ready && await page.eval(`!document.querySelector('.dc-stage img')`));
  check(`${on} there is no line round the picture`, await page.eval(`(() => { const s = getComputedStyle(document.querySelector('.dc-stage')); return s.borderTopWidth === '0px' && s.outlineStyle === 'none' && s.boxShadow === 'none'; })()`));
  const go = await page.eval(`[...document.querySelectorAll('article header a')].map(a => a.getAttribute('href'))`);
  check(`${on} the video and the lab can be opened from the top`, go.some(h => h.startsWith('/videos/data-center-network')) && go.includes(LAB), go.join());
  await see(page);
  check(`${on} it begins with the run that changed the design, and plays by itself`, (await told(page)).drill === 'F03' && await until(page, `document.querySelector('.dc-stage canvas').scene.told.t > 1`, 4000));

  // ── every run: the picture and the rows say the same at any moment
  const box = await page.eval(`(() => { const r = document.querySelector('.dc-stage').getBoundingClientRect(), p = document.querySelector('.dc-plot').getBoundingClientRect(); return [r.width, r.height, p.top - r.top].map(Math.round).join(); })()`), sizes = new Set();
  for (const d of DRILLS) {
    await choose(page, d.id); await sleep(60);
    check(`${on} ${d.id}: it is the one chosen, and its button is in sight`, await page.eval(`(() => { const b = document.querySelectorAll('.dc-runs button[aria-pressed="true"]'); return b.length === 1 && document.querySelector('.dc').dataset.drill === '${d.id}'; })()`));
    for (const t of [d.fault - 1.2, d.fault + 4, d.long * 0.8, d.long]) {
      await at(page, t);
      const s = await told(page), n = await counts(page), was = Number(await page.eval(`document.querySelector('.dc-foot input').value`));
      const quiet = d.rows.filter(r => answered(r, was) === false).map(r => r.from), way = d.rows.filter(r => answered(r, was));
      check(`${on} ${d.id} at ${Math.round(t)}: the picture is at that moment, and the fault is shown once it is made`, Math.abs(s.t - was) < 0.01 && s.off === (was >= d.fault ? d.broken : null), JSON.stringify([s.t, was, s.off]));
      check(`${on} ${d.id} at ${Math.round(t)}: no answer stands at exactly those that get none`, s.silent.sort().join() === quiet.sort().join(), `${s.silent} | ${quiet}`);
      check(`${on} ${d.id} at ${Math.round(t)}: pings are on their way exactly if some are answered, and on no dead cable`, (s.beads > 0) === way.length > 0 && !s.busy.some(c => s.dead.includes(c)), `${s.beads} ${way.length} ${s.busy.filter(c => s.dead.includes(c))}`);
      check(`${on} ${d.id} at ${Math.round(t)}: the lost ones are counted`, n.every((text, i) => text === tried(d.rows[i], was)), `${n} | ${d.rows.map(r => tried(r, was))}`);
    }
    const s = await told(page);
    check(`${on} ${d.id}: its cabling is the one of its design`, s.cables.join() === LINES.filter(l => there(l.id, d.design)).map(l => l.id).join());
    sizes.add(await page.eval(`(() => { const r = document.querySelector('.dc-stage').getBoundingClientRect(); return [r.width, r.height].map(Math.round).join(); })()`));
  }
  check(`${on} the picture keeps its size`, sizes.size === 1 && box.startsWith([...sizes][0]), [...sizes].join(' | '));

  // ── a row: its way stays, the rest steps back
  await choose(page, 'F03_v3'); await at(page, drill('F03_v3').long * 0.7);
  await page.eval(`document.querySelectorAll('.dc-plot [data-row] button')[2].click(), 1`);
  check(`${on} a row chosen: its way stays and the rest steps back`, await until(page, `(() => { const t = document.querySelector('.dc-stage canvas').scene.told; return t.found?.row === 'S3' && t.pale === 1 && ['APP-01', 'ACC-1', 'CORE-1', 'FW-1', 'DB-02'].every(d => t.kept.includes(d)) && !t.kept.includes('INET-SRV') && !t.kept.includes('CORE-2'); })()`, 4000), JSON.stringify(await told(page)).slice(0, 300));
  await sleep(1500);
  const cut = await scene(page, `['APP-01', 'FW-1', 'DB-02'].filter(d => { const q = s.place(d); return q.left < -4 || q.right > s.size[0] + 4; })`);
  check(`${on} a row chosen: both its ends are in the picture`, cut.length === 0, cut.join());

  // ── by hand
  await page.eval(`document.activeElement?.blur(), 1`); await choose(page, 'F05_v3'); await at(page, 5); await see(page); await sleep(1200);
  const spot = d => page.eval(`(() => { const s = document.querySelector('.dc-stage canvas').scene, q = s.place('${d}'), r = document.querySelector('.dc-stage').getBoundingClientRect(); return [r.x + (q.left + q.right) / 2 + (q.right - q.left) * 0.2, r.y + (q.top + q.bottom) / 2]; })()`);
  if (!vp.mobile) {
    const [x, y] = await spot('DB-01');
    const mouse = (type, b) => page.send('Input.dispatchMouseEvent', { type, x, y, button: b ? 'left' : 'none', clickCount: b ? 1 : 0 });
    await mouse('mouseMoved'); await sleep(500);
    check(`${on} pointed at, a device says what it is`, await page.eval(`(() => { const t = document.querySelector('.dc-tip'); return getComputedStyle(t).visibility === 'visible' && t.innerText.startsWith('DB-01'); })()`), JSON.stringify((await told(page)).found));
    await mouse('mousePressed', 1); await mouse('mouseReleased', 1); await sleep(1500);
    check(`${on} pressed, the camera goes up to it, and Escape goes back`, (await told(page)).visited === 'DB-01' && await scene(page, `(q => q.right - q.left > s.size[0] * 0.6)(s.place('DB-01'))`));
    await page.eval(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })), 1`); await sleep(100);
    check(`${on} Escape goes back`, (await told(page)).visited === null);
  } else {
    check(`${on} by hand: up and down still moves the page`, await page.eval(`getComputedStyle(document.querySelector('.dc-stage')).touchAction === 'pan-y'`));
    const before = await scene(page, `s.place('ISP1-R').left`);
    await scene(page, `(s.drag(-120), 1)`); await sleep(1500);
    check(`${on} by hand: the picture goes along the racks`, await scene(page, `s.place('ISP1-R').left`) > before + 60);
  }

  // ── the rest
  const small = await page.eval(`[...document.querySelectorAll('.dc-runs button, .dc-said button')].filter(b => b.getBoundingClientRect().height < 44).map(b => b.innerText)`);
  check(`${on} everything to press is large enough`, small.length === 0, small.join());
  const cutoff = await page.eval(`[...document.querySelectorAll('.dc-runs button b, .dc-runs button span, .dc-said h3, .dc-said p, .dc-head i')].filter(e => e.scrollWidth > e.parentElement.clientWidth + 1 && !e.matches('i')).map(e => e.innerText)`);
  check(`${on} the words of the runs fit`, cutoff.length === 0, cutoff.join('; '));
  await page.eval(`scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }), 1`); await sleep(600);
  const drawn = await scene(page, 's.frames'); await sleep(700);
  check(`${on} out of sight, nothing is drawn`, (await scene(page, 's.frames')) === drawn);
  check(`${on} it does not scroll sideways`, await page.eval(`document.documentElement.scrollWidth <= innerWidth`));
  check(`${on} nothing is asked of anybody else`, page.away.length === 0, page.away.slice(0, 3).join());
  check(`${on} no errors`, page.errors.length === 0, JSON.stringify(page.errors.slice(0, 2)));
  await page.close();
}

// ── played to its end
let page = await open({ width: 1440, height: 900, dpr: 1 });
await see(page); await choose(page, 'F01');
check('played: a run ends by itself with its result', await until(page, `document.querySelector('.dc').dataset.over === 'true'`, 15000) && (await counts(page)).join() === drill('F01').rows.map(r => String([...r.pings].filter(c => c === '.').length)).join());
const f = await scene(page, 's.frames'); await sleep(700);
check('played: and then nothing more is drawn', (await scene(page, 's.frames')) === f);
await page.eval(`document.querySelector('.dc-play').click(), 1`);
check('played: it can be played again', await until(page, `document.querySelector('.dc-stage canvas').scene.told.t > 0.5 && document.querySelector('.dc-stage canvas').scene.told.t < 20`, 3000));
await page.eval(`document.querySelector('.dc-play').click(), 1`); await sleep(100);
const stop = (await told(page)).t; await sleep(500);
check('played: and stopped', (await told(page)).t === stop);
await page.close();

// ── less motion: a run is there as it ended, and nothing moves by itself
page = await open({ width: 1440, height: 900, dpr: 1 }, `localStorage.setItem('motion', 'reduce');`);
await see(page); await sleep(400);
const q = [await told(page), await scene(page, 's.frames')]; await sleep(1000);
check('less motion: it is there as it ended, and holds still', Math.abs(q[0].t - drill('F03').long) < 0.01 && q[0].off === 'CORE-2' && (await scene(page, 's.frames')) === q[1], JSON.stringify([q[0].t, q[1]]));
await page.close();

// ── no WebGL, and WebGL taken away
page = await open({ width: 393, height: 659, dpr: 2, mobile: true }, `const had = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : had.call(this, k, o); };`);
await see(page);
check('no WebGL: a described picture stands there, and the rows still play', await until(page, `document.querySelector('.dc-stage img')?.naturalWidth > 0 && document.querySelector('.dc-stage img').alt.includes('four open racks')`) && await until(page, `[...document.querySelectorAll('.dc-plot output')].some(o => +o.textContent > 2)`, 9000) && page.errors.length === 0, JSON.stringify(page.errors));
await page.close();
page = await open({ width: 1440, height: 900, dpr: 1 });
await page.eval(`document.querySelector('.dc-stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(), 1`);
check('graphics taken away: the still picture takes over', await until(page, `document.querySelector('.dc-stage img')?.naturalWidth > 0`) && page.errors.length === 0, JSON.stringify(page.errors));
await page.close();

done();
