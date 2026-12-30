// The OSPF lab's page: its packets take the paths the lab recorded, the picture shows
// what the words beside it say, everything in the racks says what it is and can be gone
// up to, every fault can be found, and the page still works without WebGL or with less motion.
//
//   node scripts/verify/ospf-test.mjs            against http://localhost:4173
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite, until } from './fixtures.mjs';
import { AREA1, CABLES, ENDS, MEMORY, R8, ROLE, ROUTERS, NAMES, joins, learned, trip, wire } from '../../src/components/ospf/network.ts';
import { AREAS, FRONT, HOOK, HOOKS, LINES, PANEL, PLACED, PLATES, PLUG, RING, RINGS, VIEWS, WIRE, port, slot } from '../../src/components/ospf/racks.ts';
import { CHANGES, FAULTS } from '../../src/components/ospf/steps.ts';

const { check, done } = suite();
const LAB = 'https://github.com/VijaysinghPuwar/ospf-multi-area-lab';

// ── the packets, against what the lab's computers saw: a traceroute, and what was left of each answer's time to live
const ip = id => ENDS.find(e => e.id === id).ip, path = (build, a, b) => { const t = trip(build, a, ip(b)); return [...t.hops.map(h => h.at), t.end].join(' '); };
check('finished: PC-A to PC-B goes the way the traceroute went', path('finished', 'PC-A', 'PC-B') === 'PC-A R5 R2 R3 R6 PC-B', path('finished', 'PC-A', 'PC-B'));
/** From, to, and the time to live its answer arrived with. A computer starts at 128 and a router at 255, and every router takes one. */
for (const [a, b, left] of [['PC-A', 'PC-B', 124], ['PC-B', 'PC-A', 124], ['PC-A', 'PARTNER', 251], ['PC-B', 'ISP', 252], ['PC-B', 'R8', 251]]) {
  const back = trip('finished', b, ip(a)), routers = back.hops.filter(h => h.at !== b).length;
  check(`finished: the answer from ${b} to ${a} passes as many routers as the ping recorded`, back.result === 'arrived' && (b.startsWith('PC') ? 128 : 255) - routers === left, `${routers} routers, ${left} left`);
}
const pairs = ENDS.flatMap(a => ENDS.filter(b => b !== a).map(b => [a.id, b.id]));
check('finished: everybody reaches everybody, and hears back', pairs.every(([a, b]) => trip('finished', a, ip(b)).result === 'arrived'));
check('first: R8 is cut off, and only R8', pairs.every(([a, b]) => (trip('first', a, ip(b)).result === 'arrived') === (a !== 'R8' && (b !== 'R8' || a === 'PC-A'))) && trip('first', 'R8', ip('PC-A')).result === 'no route' && trip('first', 'PC-B', ip('R8')).result === 'circle');
check('records: 23, 18 and 3 entries, 5 routes and 1, none and 16', [...MEMORY, ...AREA1, ...R8].map(l => l.length).join() === '23,18,3,5,1,0,16');

// ── what a card says: the ports, addresses and networks of docs/LAB-DESIGN.md, and the routes in evidence/50_final
const WIRED = { R1: 'Gi0/0 10.0.0.1 SW, Gi0/1 198.51.100.1 ISP, Gi0/2 10.0.12.1 R2', R2: 'Gi0/0 10.0.0.2 SW, Gi0/1 10.1.25.1 R5, Gi0/2 10.0.12.2 R1', R3: 'Gi0/0 10.0.0.3 SW, Gi0/1 10.2.36.1 R6', R4: 'Gi0/0 10.0.0.4 SW, Gi0/1 10.3.47.1 R7', R5: 'Gi0/0 10.1.25.2 R2, Gi0/1 10.4.58.1 R8, Gi0/2 10.1.10.1 PC-A', R6: 'Gi0/0 10.2.36.2 R3, Gi0/1 10.2.10.1 PC-B', R7: 'Gi0/0 10.3.47.2 R4, Gi0/1 192.168.100.1 PARTNER', R8: 'Gi0/0 10.4.58.2 R5', ISP: 'Gi0/0 198.51.100.2 R1', PARTNER: 'Gi0/0 192.168.100.2 R7', SW: 'Fa0/1  R1, Fa0/2  R2, Fa0/3  R3, Fa0/4  R4', 'PC-A': 'Fa0 10.1.10.10 R5', 'PC-B': 'Fa0 10.2.10.10 R6' };
for (const [d, said] of Object.entries(WIRED)) check(`${d}: its ports, its addresses and what is at the other ends`, joins(d).map(j => `${j.port} ${j.ip} ${j.to}`).join(', ') === said, joins(d).map(j => `${j.port} ${j.ip} ${j.to}`).join(', '));
const NETS = { 'R1-SW': '10.0.0.0/24, area 0', 'R4-SW': '10.0.0.0/24, area 0', 'R1-R2': '10.0.12.0/30, area 0', 'R2-R5': '10.1.25.0/30, area 1', 'R5-PC-A': '10.1.10.0/24, area 1', 'R5-R8': '10.4.58.0/30, area 4 at first, then area 1', 'R3-R6': '10.2.36.0/30, area 2', 'R6-PC-B': '10.2.10.0/24, area 2', 'R4-R7': '10.3.47.0/30, area 3', 'R1-ISP': '198.51.100.0/30, outside OSPF', 'R7-PARTNER': '192.168.100.0/30, outside OSPF' };
for (const [id, said] of Object.entries(NETS)) check(`cable ${id}: its network and its area`, wire(id).says === said, wire(id).says);
check('routes learned, as each router listed them', ROUTERS.map(learned).join() === '16,21,18,18,18,1,16,22', ROUTERS.map(learned).join());

// ── the racks: every cable from port to port in front of the panels, through the rings, and clear of the others
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const fine = LINES.map(({ id, points }) => ({ id, at: points.flatMap((p, i) => { const q = points[i + 1]; if (!q) return [p]; const n = Math.ceil(apart(p, q) / 0.004); return Array.from({ length: n }, (_, k) => p.map((v, a) => v + (q[a] - v) * k / n)); }) }));
for (const { id, at } of fine) {
  const c = CABLES.find(q => q.id === id), ends = [port(...c.a).at, port(...c.b).at], free = at.filter(p => ends.every(e => apart(p, e) > PLUG));
  check(`cable ${id}: from its port to its other port`, apart(at[0], ends[0]) < 1e-6 && apart(at.at(-1), ends[1]) < 1e-6);
  check(`cable ${id}: it goes through no panel`, free.every(p => p[2] - WIRE > FRONT), `${Math.min(...free.map(p => p[2])).toFixed(3)}`);
  const over = RINGS.filter(([x, y]) => at.some(p => Math.abs(p[0] - x) < 0.004 && Math.abs(p[1] - y) < 0.0318)), missed = over.filter(([x, y]) => at.some(p => Math.abs(p[0] - x) < 0.004 && Math.abs(p[1] - y) < 0.0318 && (Math.abs(p[1] - y) + WIRE > RING[0] - 0.002 || p[2] + WIRE > FRONT + RING[1] - 0.002)));
  check(`cable ${id}: where there are rings, it goes through them`, missed.length === 0, JSON.stringify(missed));
  const by = HOOKS.filter(([x, y]) => at.some(p => Math.abs(p[1] - y) < 0.004 && p[0] > x && p[0] < x + 0.14)), loose = by.filter(([x, y]) => at.some(p => Math.abs(p[1] - y) < 0.004 && p[0] > x && p[0] < x + 0.14 && Math.abs((p[0] - x) / HOOK[0] - 0.5) > 0.42 || Math.abs(p[1] - y) < 0.004 && p[0] > x && p[0] < x + 0.14 && (p[2] - WIRE < FRONT + HOOK[1] + 0.002 || p[2] + WIRE > FRONT + HOOK[2] - 0.002)));
  check(`cable ${id}: beside a post, it goes through the hooks`, loose.length === 0, JSON.stringify(loose));
}
const touching = [];
for (const [i, a] of fine.entries()) for (const b of fine.slice(i + 1)) { const near = Math.min(...a.at.map(p => Math.min(...b.at.map(q => apart(p, q))))); if (near < WIRE * 2) touching.push(`${a.id} ${b.id} ${near.toFixed(4)}`); }
check('cables: no two of them touch', touching.length === 0, touching.join('; '));
const stands = { R1: 'Area 0', R2: 'Areas 0, 1', R3: 'Areas 0, 2', R4: 'Areas 0, 3', R5: 'Areas 1, 4', R6: 'Area 2', R7: 'Area 3', R8: 'Area 4' };
for (const r of ROUTERS) check(`${r}: its plate names the areas it belongs to`, AREAS[r][0] === stands[r], AREAS[r][0]);
check('finished: R5 and R8 are in area 1', AREAS.R5[1] === 'Area 1' && AREAS.R8[1] === 'Area 1');
check('plates: on their own router, and on no port of it', PLATES.every(({ d, at: [x, y], half: [w, h] }) => { const q = PLACED[d]; return Math.abs(x - q.x) + w < PANEL && Math.abs(y - q.y) + h < q.h / 2 + 0.03 && Object.values(q.ports).every(({ at: [px, py] }) => Math.abs(px - x) > w + 0.007 || Math.abs(py - y) > h + 0.006); }));
check('cables: thirteen, each between two ports of its own', new Set(CABLES.flatMap(c => [c.a.join(), c.b.join()])).size === 26);

const KEEP = `const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return real.call(this, k, k === 'webgl2' ? { ...o, preserveDrawingBuffer: true } : o); };`;
const open = async (vp, before = '') => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Network.enable');
  page.away = [];
  page.on('Network.requestWillBeSent', e => { if (/^http/.test(e.request.url) && new URL(e.request.url).origin !== new URL(BASE).origin) page.away.push(e.request.url); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch { /* about:blank has none. */ } ${KEEP} ${before}` });
  await arrive(page, BASE + '/work/ospf-multi-area-lab', '.ol-stage', 500);
  page.ready = await until(page, `document.querySelector('.ol-stage').dataset.ready === 'true' || !!document.querySelector('.ol-stage img')?.naturalWidth && !document.querySelector('.ol-stage canvas')`, 15000);
  return page;
};
/** Puts a part of the page in the middle of the space there is for it. */
const read = async (page, id) => {
  await page.eval(`(() => { const e = document.querySelector('[data-read="${id}"] .ol-switch, [data-read="${id}"] .ol-choices'), r = e.getBoundingClientRect(), s = document.querySelector('.ol-stage'), q = s.getBoundingClientRect(), top = q.left > 60 ? parseFloat(getComputedStyle(s).top) : parseFloat(getComputedStyle(s).top) + q.height; scrollBy({ top: r.top - top - (innerHeight - top) * 0.4, behavior: 'instant' }); return 1; })()`);
  return until(page, `document.querySelector('.ol-stage').dataset.reading === '${id}'`, 2000);
};
const press = async (page, js) => {
  const at = await page.eval(`(() => { const e = ${js}, r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; return e.contains(document.elementFromPoint(x, y)) ? [x, y] : null; })()`);
  if (!at) return page.eval(`(${js}).click(), 1`);
  await page.click(...at);
};
const part = id => `document.querySelector('[data-read="${id}"]')`;
const state = (id, i) => `${part(id)}.querySelectorAll('.ol-switch button')[${i}]`;
const scene = (page, what) => page.eval(`(() => { const s = document.querySelector('.ol-stage canvas').scene; return ${what}; })()`);
const settled = page => until(page, `!document.querySelector('.ol-stage canvas').scene.moving`, 6000);
const bars = (page, id) => page.eval(`[...${part(id)}.querySelectorAll('.ol-switch i')].map(i => { const m = getComputedStyle(i).transform; return m === 'none' ? 1 : +m.slice(7).split(',')[0]; })`);
const pause = `document.querySelector('.ol-run')`;

/** What has to be in the picture, as x, y, z: whole devices, or the plate and the plugged ports of one. */
const whole = ids => ids.flatMap(d => { const { x, y, h } = PLACED[d]; return [-1, 1].flatMap(a => [-1, 1].map(b => [x + a * PANEL, y + b * h / 2, FRONT])); });
const named = ids => ids.flatMap(d => { const { at: [x, y, z], half: [w, h] } = PLATES.find(p => p.d === d); return [-1, 1].flatMap(a => [-1, 1].map(b => [x + a * w, y + b * h, z])); });
const labels = cards => cards ? cards.list.flatMap((_, n) => { const { at: [x, y, z], half: [w, h] } = slot(cards.by, n); return [-1, 1].flatMap(a => [-1, 1].map(b => [x + a * w, y + b * h, z])); }) : [];
const ALL = Object.keys(PLACED), LEFT = ['R1', 'SW', 'R2', 'R3', 'R4'];
/** On a phone, the picture may be too small for all of it, and then the camera goes with the packet. */
const SHOWN = { areas: (i, small) => i === 0 ? whole(LEFT) : small ? [] : whole(ALL), leader: () => whole(LEFT), cost: () => whole(['R1', 'SW', 'R2']), smaller: () => whole(['R6']), one: (i, small) => whole(small ? ['R1'] : ['R1', 'SW', 'R2']), reach: (i, small) => [...whole(['R8']), ...(small ? [] : named(['R5', 'R2']))] };
const outside = (page, points) => scene(page, `${JSON.stringify(points)}.map(p => s.at(p)).filter(p => p.x < -1 || p.y < -1 || p.x > s.size[0] + 1 || p.y > s.size[1] + 1).length`);

for (const vp of [{ width: 1440, height: 900, dpr: 1 }, { width: 393, height: 659, dpr: 2, mobile: true }, { width: 734, height: 331, dpr: 2, mobile: true }, { width: 320, height: 460, dpr: 2, mobile: true }]) {
  const at = `@${vp.width}`, page = await open(vp);
  check(`${at} the picture is drawn before anybody scrolls`, await until(page, `(() => { const c = document.querySelector('.ol-stage canvas'); return c.width > 250 && c.scene.frames > 0; })()`));
  const top = await page.eval(`({ h1: document.querySelector('h1').innerText, go: [...document.querySelectorAll('.ol-top a')].map(a => a.getAttribute('href')), stage: document.querySelector('.ol-stage').getBoundingClientRect().toJSON() })`);
  check(`${at} the racks have come, and the picture of them has gone`, page.ready && await page.eval(`!document.querySelector('.ol-stage img')`));
  check(`${at} there is no line round the picture`, await page.eval(`(() => { const s = getComputedStyle(document.querySelector('.ol-stage')); return ['Top', 'Right', 'Bottom', 'Left'].every(k => s['border' + k + 'Width'] === '0px') && s.outlineStyle === 'none' && s.boxShadow === 'none'; })()`));
  check(`${at} the course and the lab can be opened from the top`, top.go.includes('/videos/ospf-course') && top.go.includes(LAB), top.go.join());

  // ── what is read is what is shown, all the way down, and the picture does not move meanwhile
  const places = new Set();
  for (const { id } of CHANGES) {
    check(`${at} ${id}: reading it brings its picture`, await read(page, id));
    places.add(await page.eval(`(() => { const r = document.querySelector('.ol-stage').getBoundingClientRect(); return [r.top, r.left, r.width, r.height].map(Math.round).join(); })()`));
  }
  for (const id of ['send', 'fault']) { check(`${at} ${id}: reading it brings its picture`, await read(page, id)); if (id === 'send') places.add(await page.eval(`(() => { const r = document.querySelector('.ol-stage').getBoundingClientRect(); return [r.top, r.left, r.width, r.height].map(Math.round).join(); })()`)); }
  check(`${at} the picture stays where it is while the page goes by`, places.size === 1, [...places].join(' | '));

  // ── by itself, with a bar that says how long
  await read(page, 'leader'); await sleep(200);
  const pressed = () => page.eval(`[...${part('leader')}.querySelectorAll('.ol-switch button')].findIndex(b => b.getAttribute('aria-pressed') === 'true')`);
  const b0 = await pressed(), b1 = await bars(page, 'leader'); await sleep(600); const b2 = await bars(page, 'leader');
  check(`${at} bar: it fills, and only for the state that is showing`, b2[b0] > b1[b0] && b2[b0] - b1[b0] < 0.35 && b2.every((x, i) => i === b0 || x === 0), JSON.stringify([b1, b2]));
  check(`${at} bar: when it is full, the next state comes, and after the last the first`, await until(page, `${state('leader', (b0 + 1) % 3)}.getAttribute('aria-pressed') === 'true'`, 5000) && await until(page, `${state('leader', (b0 + 2) % 3)}.getAttribute('aria-pressed') === 'true'`, 5500) && await until(page, `${state('leader', b0)}.getAttribute('aria-pressed') === 'true'`, 5500));

  // ── pause and play
  await press(page, pause); await sleep(150);
  const h1 = [await bars(page, 'leader'), await scene(page, 's.far')]; await sleep(900); const h2 = [await bars(page, 'leader'), await scene(page, 's.far')];
  check(`${at} pause: the packets and the bar hold`, JSON.stringify(h1) === JSON.stringify(h2) && await page.eval(`${pause}.getAttribute('aria-label') === 'Run the network'`), JSON.stringify([h1, h2]));
  await press(page, pause); await sleep(500);
  const h3 = [await bars(page, 'leader'), await scene(page, 's.far')];
  check(`${at} play: and they go on from there`, h3[1] > h2[1] && h3[0].some((x, i) => x > h2[0][i]), JSON.stringify([h2, h3]));

  // ── every state of every change: the words, the picture, and nothing under it moves
  for (const c of CHANGES) {
    await read(page, c.id);
    const heights = new Set(), pictures = new Set();
    for (const [i, s] of c.states.entries()) {
      await press(page, state(c.id, i)); await sleep(120); await settled(page);
      const said = await page.eval(`(() => { const p = ${part(c.id)}; return { big: p.querySelector('.ol-result [data-on] b').innerText, words: p.querySelector('.ol-result [data-on] span').innerText, typed: [...p.querySelectorAll('.ol-typed[data-done] code')].map(e => e.innerText), high: p.offsetHeight, on: [...p.querySelectorAll('.ol-switch button')].map(b => b.getAttribute('aria-pressed')).join() }; })()`);
      heights.add(said.high);
      check(`${at} ${c.id}, ${s.name}: pressed, it says so`, said.big === s.big && said.words === s.words && said.typed.join('|') === c.typed.filter(t => t.at <= i).map(t => t.line).join('|') && said.on === c.states.map((_, k) => k === i).join(), JSON.stringify(said));
      const told = await scene(page, 's.told'), want = s.pose;
      check(`${at} ${c.id}, ${s.name}: and the picture shows it`, told.cards.length === (want.cards?.list.length ?? 0) && told.leads.join() === (want.leads ?? '') && told.dead.join() === want.dead.join() && told.carried === want.carried, JSON.stringify({ ...told, cards: told.cards.length }));
      if (want.kept) check(`${at} ${c.id}, ${s.name}: what it is about stands out, and only that`, told.kept.sort().join() === [...new Set(want.kept)].sort().join() && told.pale > 0.7, told.kept.join());
      if (want.cards) check(`${at} ${c.id}, ${s.name}: as many cards as the number says`, told.cards.length === +said.big, `${told.cards.length} ${said.big}`);
      const small = (await scene(page, 's.size[0]')) < 560, spots = await outside(page, [...SHOWN[c.id](i, small), ...labels(want.cards)]);
      check(`${at} ${c.id}, ${s.name}: all of it is in the frame`, spots === 0, `${spots} corners are not`);
      if (small && want.follow) {
        // All of one trip, and back to where the next one begins.
        const seen = []; for (let k = 0; k < 60; k++) { seen.push(await scene(page, `(() => { const b = s.packet; if (!b) return null; const p = s.at(b); return p.x > 0 && p.y > 0 && p.x < s.size[0] && p.y < s.size[1]; })()`)); await sleep(150); }
        const there = seen.filter(v => v !== null);
        check(`${at} ${c.id}, ${s.name}: the camera goes with the packet`, there.length > 20 && there.filter(Boolean).length > there.length * 0.93, `${there.filter(Boolean).length} of ${there.length}`);
      }
      pictures.add(await page.eval(`(() => { const g = document.querySelector('.ol-stage canvas'), c = document.createElement('canvas'); c.width = 90; c.height = 60; const x = c.getContext('2d'); x.drawImage(g, 0, 0, 90, 60); return [...x.getImageData(0, 0, 90, 60).data].reduce((h, v, i) => (h * 31 + (v >> 5) + i % 7) | 0, 7); })()`));
    }
    check(`${at} ${c.id}: changing it moves nothing`, heights.size === 1, [...heights].join());
    check(`${at} ${c.id}: every state looks different`, pictures.size === c.states.length);
    await sleep(300);
    check(`${at} ${c.id}: the one that was chosen stays`, (await bars(page, c.id)).at(-1) > 0.99);
    const more = await page.eval(`[...${part(c.id)}.querySelectorAll('.ol-more a')].map(a => a.getAttribute('href'))`);
    check(`${at} ${c.id}: its evidence and its part of the course`, more.join() === `${LAB}/${c.proof ? `tree/main/evidence/${c.proof}` : 'blob/main/docs/LAB-DESIGN.md'},/videos/ospf-course?t=${c.watch}`, more.join());
  }

  // ── a packet: every pair, in both networks, says what the tables say
  await read(page, 'send');
  const bad = [], wide = []; const tall = new Set();
  for (const build of ['first', 'finished']) {
    await page.eval(`${state('send', build === 'first' ? 0 : 1)}.click(), 1`);
    for (const [a, b] of pairs) {
      const r = await page.eval(`(async () => {
        const p = ${part('send')}, set = (i, v) => { const s = p.querySelectorAll('select')[i]; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, v); s.dispatchEvent(new Event('change', { bubbles: true })); return new Promise(r => setTimeout(r, 15)); };
        await set(0, '${a}'); await set(1, '${b}'); if (p.querySelectorAll('select')[0].value !== '${a}') { await set(0, '${a}'); await set(1, '${b}'); }
        const box = p.getBoundingClientRect();
        return { ends: [...p.querySelectorAll('select')].map(s => s.value).join(), at: [...p.querySelectorAll('.ol-hops b')].map(e => e.innerText.toUpperCase()).join(' '), verdict: p.querySelector('.ol-verdict').innerText, high: p.offsetHeight,
          over: [...p.querySelectorAll('.ol-hops li')].some(l => { const q = [...l.querySelectorAll('b, span')].map(e => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); }); return q.some((r, i) => r.right > box.right + 1 || (i && r.width && r.left < q[i - 1].right + 4)); }) };
      })()`);
      const t = trip(build, a, ip(b)), back = t.result === 'arrived' && trip(build, t.end, ip(a)).result, want = t.result === 'circle' ? 'back and forth' : t.result === 'no route' ? 'never leaves' : back === 'arrived' ? 'the answer comes back' : 'nobody hears';
      if (r.ends !== `${a},${b}` || r.at !== t.hops.map(h => h.at).filter(d => !d.startsWith('PC')).join(' ') || !r.verdict.includes(want)) bad.push(`${build} ${a} ${b}: ${JSON.stringify(r)}`);
      if (r.over) wide.push(`${build} ${a} ${b}`);
      tall.add(r.high);
    }
  }
  check(`${at} send: all ${pairs.length * 2} trips say what the tables say`, bad.length === 0, bad.slice(0, 2).join('; '));
  check(`${at} send: every line of it fits`, wide.length === 0, wide.join('; '));
  check(`${at} send: another trip moves nothing`, tall.size === 1, [...tall].join());
  await page.eval(`(async () => { const s = [...${part('send')}.querySelectorAll('select')], set = (e, v) => { Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(e, v); e.dispatchEvent(new Event('change', { bubbles: true })); return new Promise(r => setTimeout(r, 40)); }; await set(s[0], 'PC-A'); await set(s[1], 'PC-B'); await set(s[0], 'PC-B'); return 1; })()`);
  check(`${at} send: choosing the same end twice turns it round`, await page.eval(`[...${part('send')}.querySelectorAll('select')].map(s => s.value).join()`) === 'PC-B,PC-A');
  await read(page, 'send');
  const marks = []; for (let i = 0; i < 150 && new Set(marks).size < 4; i++) { marks.push(await page.eval(`[...${part('send')}.querySelectorAll('.ol-hops li')].findIndex(l => l.dataset.now)`)); await sleep(80); }
  check(`${at} send: the line of the router that has the packet is marked, one after the other`, [...new Set(marks.filter(m => m >= 0))].length >= 3 && marks.every((m, i) => !i || m < 0 || marks[i - 1] < 0 || m === marks[i - 1] || m === marks[i - 1] + 1), marks.join());

  // ── the faults
  await read(page, 'fault');
  for (const [i, f] of FAULTS.entries()) {
    const p = part('fault'), wrong = (f.right + 1) % 3, choice = k => `${p}.querySelectorAll('.ol-choices button')[${k}]`;
    const shown = await page.eval(`${p}.innerText`);
    check(`${at} fault ${i + 1}: what was seen, what was said, and three answers`, shown.includes(f.seen) && f.said.every(s => shown.includes(s.line)) && f.choices.every(c => shown.includes(c)) && !shown.includes(f.why) && (await scene(page, 's.pose.bad')) === f.cable);
    await press(page, choice(wrong)); await sleep(60);
    check(`${at} fault ${i + 1}: a wrong answer is not the end`, (await page.eval(`${p}.querySelector('.ol-answer').innerText.trim()`)) === 'Not that one. Compare the two lines.' && await page.eval(`${p}.dataset.state === 'broken'`));
    const before = await page.eval(`${p}.offsetHeight`);
    await press(page, choice(f.right)); await sleep(60);
    const after = await page.eval(`(() => { const p = ${p}; return { said: p.querySelector('.ol-answer').innerText, high: p.offsetHeight, state: p.dataset.state }; })()`);
    check(`${at} fault ${i + 1}: the right one says why, and what fixed it`, after.said.includes(f.why) && after.said.includes(f.typed.line) && after.state === 'fixed', JSON.stringify(after));
    check(`${at} fault ${i + 1}: the answer moves nothing`, after.high === before, `${before} ${after.high}`);
    await settled(page);
    const line = CABLES.find(c => c.id === f.cable), spots = await outside(page, [...named([line.a[0], line.b[0]].filter(d => d !== 'SW')), port(...line.a).at, port(...line.b).at]);
    check(`${at} fault ${i + 1}: then the cable is itself again, and packets go over it`, await scene(page, `!s.pose.bad && s.pose.streams.length === 1`) && spots === 0, `${spots}`);
    await press(page, `[...${p}.querySelectorAll('.ol-more button')][0]`); await sleep(80);
  }
  check(`${at} faults: after the last, the first again`, (await page.eval(`${part('fault')}.innerText`)).includes(FAULTS[0].seen));

  // ── everything in the racks says what it is, and can be gone up to
  await page.eval(`scrollTo({ top: 0, behavior: 'instant' }), 1`); await until(page, `document.querySelector('.ol-stage').dataset.reading === 'top'`);
  await page.eval(`(() => { const r = document.querySelector('.ol-stage').getBoundingClientRect(); if (r.bottom > innerHeight) scrollBy({ top: r.bottom - innerHeight, behavior: 'instant' }); return 1; })()`); await sleep(150); await settled(page);
  const mouse = (type, x, y) => page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 }), corner = () => page.eval(`(() => { const r = document.querySelector('.ol-stage').getBoundingClientRect(); return [r.x, r.y]; })()`);
  /** Until the picture shows that this, or nothing, is pointed at. */
  const shown = what => until(page, `(() => { const s = document.querySelector('.ol-stage canvas').scene, f = s.told.found; return (f?.device ?? f?.cable ?? null) === ${JSON.stringify(what)} && !s.moving && !s.changed && s.told.pale === ${what ? 1 : 0}; })()`, 2500);
  const touch = async (x, y) => { await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  /** A place on a device that no cable is near, and one on a cable. */
  const spotOf = d => scene(page, `(() => { const q = s.place('${d}'); for (const k of [0.25, 0.35, 0.15, 0.45, 0.55, 0.05]) for (const v of [0.7, 0.5, 0.3]) { const x = q.left + (q.right - q.left) * k, y = q.top + (q.bottom - q.top) * v, f = s.pick(x, y, ${!!vp.mobile}); if (f?.device === '${d}') return [x, y]; } return null; })()`);
  const spotOn = id => scene(page, `(() => { const l = ${JSON.stringify(LINES.find(l => l.id === id).points)}; for (const p of l) { const { x, y } = s.at(p), f = s.pick(x, y, ${!!vp.mobile}); if (f?.cable === '${id}') return [x, y]; } return null; })()`);
  const tip = () => page.eval(`(() => { const t = document.querySelector('.ol-tip'), r = t.getBoundingClientRect(), s = document.querySelector('.ol-stage').getBoundingClientRect(); return { on: getComputedStyle(t).visibility === 'visible', says: t.innerText.replace(/\\s+/g, ' ').trim(), inside: r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1, cursor: getComputedStyle(document.querySelector('.ol-stage')).cursor }; })()`);
  const card = () => page.eval(`(() => { const c = document.querySelector('.ol-card'); if (!c) return null; const r = c.getBoundingClientRect(), s = document.querySelector('.ol-stage').getBoundingClientRect(); return { name: c.querySelector('h3').innerText, role: c.querySelector('h3 + p').innerText, rows: [...c.querySelectorAll('li')].map(l => [...l.querySelectorAll('span, b')].map(e => e.innerText).join(' ')).join(', '), link: c.querySelector('ul + p a')?.getAttribute('href') ?? '', top: r.top - s.top, inside: r.left >= s.left - 1 && r.right <= s.right + 1 && r.top >= s.top - 1 && r.bottom <= s.bottom + 1, low: Math.min(...[...c.querySelectorAll('button')].map(b => b.getBoundingClientRect().height)), over: [...c.querySelectorAll('*')].filter(e => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').length }; })()`);
  check(`${at} it says what can be done with it`, /^(Point at anything|Tap a router)/.test(await page.eval(`document.querySelector('.ol-hint').innerText.trim()`)) && await page.eval(`getComputedStyle(document.querySelector('.ol-hint')).visibility === 'visible'`));
  const [ox, oy] = await corner(), unseen = [];
  if (!vp.mobile) {
    for (const d of ALL) {
      const p = await spotOf(d);
      if (!p) { unseen.push(d); continue; }
      await mouse('mouseMoved', ox + p[0], oy + p[1]); await shown(d);
      const t = await tip(), told = await scene(page, 's.told'), mine = [d, ...joins(d).map(j => j.cable)];
      check(`${at} ${d}: pointed at, it says what it is, and its cables stand out`, t.on && t.says === `${NAMES(d)} ${ROLE[d]}` && t.inside && t.cursor === 'pointer' && told.pale > 0.99 && told.kept.sort().join() === mine.sort().join(), JSON.stringify([t, told.kept]));
    }
    for (const { id } of CABLES) {
      const p = await spotOn(id);
      if (!p) { unseen.push(id); continue; }
      await mouse('mouseMoved', ox + p[0], oy + p[1]); await shown(id);
      const t = await tip();
      check(`${at} cable ${id}: pointed at, it says what it joins`, t.on && t.says === `${wire(id).name} ${wire(id).says}` && t.inside, JSON.stringify(t));
    }
    await mouse('mouseMoved', 100, 400); await shown(null);
    check(`${at} let go of, all of it is there again`, !(await tip()).on && await scene(page, 's.told.pale') === 0);
  } else {
    const p = await spotOn('R2-R5');
    if (p) { await touch(ox + p[0], oy + p[1]); await shown('R2-R5'); const t = await tip(); check(`${at} cable R2-R5: tapped, it says what it joins`, t.on && t.says === `${wire('R2-R5').name} ${wire('R2-R5').says}` && t.inside, JSON.stringify(t)); await touch(ox + 4, oy + 4); await shown(null); check(`${at} and tapped beside, no more`, !(await tip()).on); }
    else unseen.push('R2-R5');
  }
  const go = async d => { const p = await spotOf(d); if (!p) { unseen.push(d); return; } if (vp.mobile) await touch(ox + p[0], oy + p[1]); else { await mouse('mouseMoved', ox + p[0], oy + p[1]); await mouse('mousePressed', ox + p[0], oy + p[1]); await mouse('mouseReleased', ox + p[0], oy + p[1]); } await until(page, `!!document.querySelector('.ol-card')`, 1500); await shown(d); await sleep(240); };
  // All of them where there is most and least room, and some between.
  for (const d of vp.width === 1440 || vp.width === 393 ? ALL : ['R1', 'SW', 'PC-A', 'PARTNER']) {
    await go(d);
    const c = await card(), q = await scene(page, `s.place('${d}')`), rows = joins(d).map(j => [j.port, j.ip, NAMES(j.to)].filter(Boolean).join(' ')).join(', ');
    check(`${at} ${d}: gone up to, its card says what it is and what it is joined to`, c?.name === NAMES(d) && c.role === ROLE[d] && c.rows === rows && (/^R/.test(d) ? c.link.endsWith(`/evidence/50_final/${d}__show_ip_route_ospf.txt`) : c.link === '') && c.inside && c.low >= 44 && c.over === 0, JSON.stringify(c));
    check(`${at} ${d}: and all its cables stand out`, (await scene(page, 's.told.kept')).sort().join() === [d, ...joins(d).map(j => j.cable)].sort().join());
    if (vp.height > 330) check(`${at} ${d}: and it is seen above its card`, q.top > -8 && q.bottom < c.top + 10 && q.left > -2 && q.right < (await scene(page, 's.size[0]')) + 2, JSON.stringify([q, c.top]));
    await press(page, `document.querySelector('.ol-close')`);
    if (!vp.mobile) await mouse('mouseMoved', 100, 400);
    await shown(null);
  }
  check(`${at} everything in the racks can be pointed at`, unseen.length === 0, unseen.join());
  await go('R2');
  if (!vp.mobile) {
    // The card comes under the mouse. The line there is pointed at once the mouse moves, not before.
    const all = ['R2', ...joins('R2').map(j => j.cable)].sort().join(), kept = async () => (await scene(page, 's.told.kept')).sort().join(), line = n => page.eval(`(() => { const r = document.querySelectorAll('.ol-card li button')[${n}].getBoundingClientRect(); return [r.x + 60, r.y + r.height / 2]; })()`);
    const rows = await Promise.all([0, 1, 2].map(line)), size = await page.eval(`document.querySelector('.ol-card li button').offsetHeight`);
    await press(page, `document.querySelector('.ol-close')`); await mouse('mouseMoved', 100, 400); await shown(null);
    // A part of R2, in the picture of both racks, that a line of its card is going to cover.
    const r2 = await scene(page, `s.place('R2')`), x0 = Math.max(ox + r2.left + 12, rows[0][0]), y0 = [oy + r2.bottom - 5, oy + (r2.top + r2.bottom) / 2, oy + r2.top + 8].find(v => rows.some(r => Math.abs(r[1] - v) < size / 2 - 3)) ?? oy + (r2.top + r2.bottom) / 2;
    check(`${at} R2: a line of its card comes under the mouse`, rows.some(r => Math.abs(r[1] - y0) < size / 2), JSON.stringify([rows, r2, oy]));
    for (const kind of ['mouseMoved', 'mousePressed', 'mouseReleased']) await mouse(kind, x0, y0);
    await shown('R2'); await sleep(200); await mouse('mouseMoved', x0 + 2, y0 + 1); await sleep(700);
    check(`${at} R2: clicked, all its cables stay lit under a mouse that rests`, await kept() === all, await kept());
    const [x, y] = await line(1); await mouse('mouseMoved', x, y - 3); await mouse('mouseMoved', x, y); await sleep(120);
    check(`${at} R2: and a line of its card that is pointed at shows its cable`, (await kept()).includes(joins('R2')[1].cable) && await kept() !== all, await kept());
    await mouse('mouseMoved', ox + 8, oy + 300); await sleep(700);
    check(`${at} R2: and all of them again when it is not`, await kept() === all, await kept());
  }
  await page.eval(`[...document.querySelectorAll('.ol-card li button')].find(b => b.innerText.includes('R5')).click(), 1`); await shown('R5');
  check(`${at} from one card to the next, along the cable`, (await card())?.name === 'R5' && await scene(page, `s.told.visited`) === 'R5');
  await page.key('Escape'); await shown(null);
  check(`${at} Escape goes back to both racks`, !(await card()) && await scene(page, `s.told.visited`) === null && await scene(page, 's.told.pale') === 0);
  await page.eval(`document.querySelector('.ol-stage [data-d="R6"]').focus({ preventScroll: true }), 1`); await shown('R6');
  const k1 = await scene(page, 's.told.found?.device'), k2 = await tip(); await page.key('Enter', { text: '\r' }); await until(page, `!!document.querySelector('.ol-card')`, 1500); await sleep(120);
  const k3 = await page.eval(`document.activeElement === document.querySelector('.ol-card') && document.querySelector('.ol-card h3').innerText`); await page.key('Escape'); await sleep(120);
  check(`${at} by keyboard: each can be reached, gone up to, and left where one was`, k1 === 'R6' && k2.on && k3 === 'R6' && await page.eval(`document.activeElement.dataset.d === 'R6'`), JSON.stringify([k1, k2, k3]));
  await page.eval(`document.activeElement.blur(), 1`);
  await go('R3'); await read(page, 'leader'); await shown(null);
  check(`${at} reading on takes the picture back`, !(await card()) && await scene(page, `s.told.visited === null && !s.told.found`));

  // ── while somebody looks, the page waits for them
  if (!vp.mobile) {
    const p = await spotOf('R2'); await mouse('mouseMoved', ox + p[0], oy + p[1]); await sleep(150);
    const w1 = await bars(page, 'leader'); await sleep(500); const w2 = await bars(page, 'leader'); await mouse('mouseMoved', 100, 400);
    check(`${at} while something is pointed at, the bar waits`, JSON.stringify(w1) === JSON.stringify(w2), JSON.stringify([w1, w2]));
  }

  // ── taken by hand, the racks turn, and only then
  await page.eval(`scrollTo({ top: 0, behavior: 'instant' }), 1`); await until(page, `document.querySelector('.ol-stage').dataset.reading === 'top'`); await settled(page);
  if (!vp.mobile) {
    const box = await page.eval(`(() => { const r = document.querySelector('.ol-stage').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`), drag = (type, x) => page.send('Input.dispatchMouseEvent', { type, x, y: box[1], button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const t0 = await scene(page, 's.told.turned');
    await drag('mousePressed', box[0]); for (let k = 1; k <= 10; k++) { await drag('mouseMoved', box[0] + k * 12); await sleep(16); } await drag('mouseReleased', box[0] + 120); await settled(page);
    const t1 = await scene(page, 's.told.turned'); await mouse('mouseMoved', box[0] - 100, box[1]); await sleep(400);
    check(`${at} by hand: they turn, stay so, and let go`, Math.abs(t1 - t0) > 10 && await scene(page, 's.told.turned') === t1 && !(await card()), `${t0} ${t1}`);
    await mouse('mouseMoved', 100, 400);
    await read(page, 'cost'); await settled(page);
    check(`${at} by hand: the next picture is straight again`, Math.abs(await scene(page, 's.told.turned') - VIEWS.twoWays.turn) < 0.01);
  } else check(`${at} by hand: up and down still moves the page`, await page.eval(`getComputedStyle(document.querySelector('.ol-stage')).touchAction === 'pan-y'`));

  // ── the rest
  const small = await page.eval(`[...document.querySelectorAll('.ol button, .ol select')].filter(b => !b.closest('.sr-only') && b.getBoundingClientRect().height < 44).map(b => b.innerText)`);
  check(`${at} everything to press is large enough`, small.length === 0, small.join());
  const edge = await page.eval(`(() => { const s = document.querySelector('.ol-steps').getBoundingClientRect(); return [...document.querySelectorAll('.ol-steps section *')].filter(e => e.tagName !== 'BR' && e.getBoundingClientRect().width && (e.getBoundingClientRect().right > s.right + 1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline')).map(e => e.tagName + ' ' + e.innerText?.slice(0, 30)); })()`);
  check(`${at} no words reach past their column`, edge.length === 0, edge.slice(0, 4).join('; '));
  await page.eval(`scrollTo({ top: document.body.scrollHeight, behavior: 'instant' }), 1`); await sleep(500);
  const f1 = await scene(page, 's.frames'); await sleep(700);
  check(`${at} out of sight, nothing is drawn`, (await scene(page, 's.frames')) === f1);
  check(`${at} it does not scroll sideways`, await page.eval(`document.documentElement.scrollWidth <= innerWidth`));
  check(`${at} nothing is asked of anybody else`, page.away.length === 0, page.away.slice(0, 3).join());
  check(`${at} no errors`, page.errors.length === 0, JSON.stringify(page.errors.slice(0, 2)));
  await page.close();
}

// ── a tablet held upright shows the first part under the picture at once, and still begins with both racks
let page = await open({ width: 1024, height: 1366, dpr: 1, mobile: true });
check('@1024 upright: it begins with both racks, and says what can be done with them', await page.eval(`document.querySelector('.ol-stage').dataset.reading === 'top' && getComputedStyle(document.querySelector('.ol-hint')).visibility === 'visible'`));
await page.eval(`scrollBy({ top: 420, behavior: 'instant' }), 1`);
check('@1024 upright: and the first part is read when the page has moved', await until(page, `document.querySelector('.ol-stage').dataset.reading === 'areas'`, 2000));
await page.close();

// ── less motion: each change is shown as it ended, and nothing moves by itself
page = await open({ width: 1440, height: 900, dpr: 1 }, `localStorage.setItem('motion', 'reduce');`);
await read(page, 'smaller'); await sleep(400);
const q1 = [await page.eval(`${part('smaller')}.querySelector('.ol-result [data-on] b').innerText`), await scene(page, 's.told.cards.length'), await scene(page, 's.frames')]; await sleep(1200);
check('less motion: it is there at once, as it ended, and holds still', q1[0] === '3' && q1[1] === 3 && (await scene(page, 's.frames')) === q1[2], JSON.stringify(q1));
await press(page, state('smaller', 0)); await sleep(200);
check('less motion: another state is there at once', await scene(page, 's.told.cards.length') === 23);
await page.close();
page = await open({ width: 1440, height: 900, dpr: 1 }); await read(page, 'leader'); await sleep(800);
await page.eval(`[...document.querySelectorAll('footer button')].find(b => /animation off/i.test(b.innerText)).click(), 1`); await sleep(300);
const still = await scene(page, 's.frames'); await sleep(700);
check('less motion: turned off while it runs, it stops', (await scene(page, 's.frames')) === still);
await page.close();

// ── no WebGL, and WebGL taken away: a still picture, and the page still says it all
page = await open({ width: 393, height: 659, dpr: 2, mobile: true }, `const had = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : had.call(this, k, o); };`);
await read(page, 'smaller');
check('no WebGL: a still picture stands there, and the changes go on', await until(page, `document.querySelector('.ol-stage img')?.naturalWidth > 0`) && await until(page, `${part('smaller')}.querySelector('.ol-result [data-on] b').innerText === '18'`, 7000) && page.errors.length === 0, JSON.stringify(page.errors));
check('no WebGL: and the picture is described, for there is no list of devices then', await page.eval(`document.querySelector('.ol-stage img').alt.includes('two cabled racks') && !document.querySelector('.ol-stage [data-d]')`));
await page.close();
page = await open({ width: 1440, height: 900, dpr: 1 });
await page.eval(`document.querySelector('.ol-stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(), 1`);
check('graphics taken away: the still picture takes over', await until(page, `document.querySelector('.ol-stage img')?.naturalWidth > 0`) && page.errors.length === 0, JSON.stringify(page.errors));
await page.close();

done();
