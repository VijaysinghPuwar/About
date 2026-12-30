// The home page's room: that it draws, that every failure does what the page
// says it does, that it can be pressed, dragged and turned off, that the camera
// follows the page, and that the page is whole in a browser that cannot draw.
//
//   node scripts/verify/lab-test.mjs 1440x900        against http://localhost:4173
//
// The drawing answers questions about itself on localhost only (`__lab`), so
// against another address this checks what a visitor can see and skips the rest.
import { readFileSync } from 'node:fs';
import { Page, sleep } from './cdp.mjs';
import { BASE, suite, until } from './fixtures.mjs';
import { CABLES, DRILLS, RECORDED, STREAMS, route, status } from '../../src/lab/network.ts';

const [, w, h, m] = /^(\d+)x(\d+)(m?)$/.exec(process.argv[2] ?? '1440x900');
const VP = { width: +w, height: +h, dpr: m ? 2 : 1, mobile: !!m };
const { check, done } = suite();
const local = /localhost/.test(BASE);
const probe = p => p.eval(`window.__lab?.probe()`);
const ready = p => until(p, `document.querySelector('.lab-canvas')?.dataset.ready === 'true'`, 15000);
const button = t => `[...document.querySelectorAll('#home button')].find(b => b.innerText.trim() === ${JSON.stringify(t)})`;
const press = async (p, js) => {
  // On the smallest phones the row of tests is just under the first screen.
  await p.eval(`(() => { const e = ${js}, r = e.getBoundingClientRect(); if (r.top < 64 || r.bottom > innerHeight) e.scrollIntoView({ block: 'end', behavior: 'instant' }); return 1; })()`);
  const c = await p.eval(`(() => { const r = (${js}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await p.click(c.x, c.y);
};
// The lights beside the sockets, as they should be: lit where a cable is in and
// both its ends are up, and flickering where a stream uses it.
const lights = (s, off) => {
  const same = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  const up = CABLES.filter(c => ![c.id, c.a, c.b].some(x => off.has(x))).map(c => c.id), used = new Set(STREAMS.flatMap(x => route(x, off)?.map(h => h.cable) ?? []));
  return same(s.lit, up) && same(s.busy, up.filter(id => used.has(id)));
};
const said = p => p.eval(`document.querySelector('#home [role="status"]').innerText.replace(/\\s+/g, ' ').trim()`);
const jump = (p, y) => p.eval(`window.scrollTo({ top: ${y}, behavior: 'instant' }), 1`);

let p = await Page.open();
await p.viewport(VP);
await p.goto(BASE + '/', { settle: 200 });
check('the room is drawn', !!(await ready(p)));
await sleep(600);

// ── the first screen: everything a visitor needs is on it, and nothing covers it
const first = await p.eval(`(() => {
  const seen = e => { const r = e.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth && e.contains(document.elementFromPoint(x, y)); };
  const b = [...document.querySelectorAll('#home button, #home a')].map(e => [e.innerText.trim(), seen(e)]);
  const n = document.querySelector('#name').getBoundingClientRect();
  // On screen is not enough: the bar once lay over the top half of the letters on a sideways phone.
  return { name: n.top >= document.querySelector('nav[aria-label="Main"]').getBoundingClientRect().bottom && n.bottom < innerHeight && n.right <= innerWidth, main: b.filter(x => /Break something|See my work/.test(x[0])), drills: b.filter(x => ${JSON.stringify(DRILLS.map(d => RECORDED[d].button))}.includes(x[0])), h: document.querySelector('#home').getBoundingClientRect().height };
})()`);
check('the name and both buttons are in the first screen', first.main.length === 2 && first.main.every(x => x[1]) && first.name, JSON.stringify(first));
check('all five tested failures have a button', first.drills.length === 5, JSON.stringify(first.drills));

if (local) {
  const s = await probe(p);
  check('every stream is running', s.flowing === STREAMS.length && s.packets > 20, JSON.stringify(s));
  check('every socket in use has its light on', s.lit.length === CABLES.length && s.busy.length > 10 && lights(s, new Set()), JSON.stringify({ lit: s.lit.length, busy: s.busy.length }));
  // Budgets: a laptop with integrated graphics has to draw this at 60.
  check('the scene is inside its budget (24 draws, 100k triangles)', s.calls <= 24 && s.triangles <= 100000, JSON.stringify({ calls: s.calls, triangles: s.triangles }));
}

// ── each recorded failure, from its button. None of them may move the page.
const below = () => p.eval(`document.querySelector('#projects').getBoundingClientRect().top + scrollY`);
const rest = await below();
for (const id of DRILLS) {
  await press(p, button(RECORDED[id].button));
  await sleep(1900);
  const now = await said(p), want = status(new Set([id]));
  check(`${id}: the page says what the lab recorded`, now.includes(want.title) && now.includes(`${RECORDED[id].got} of ${RECORDED[id].of} packets`) && now.includes('In my lab test'), now);
  check(`${id}: what it says does not move the page`, Math.abs(await below() - rest) < 1, `${await below() - rest}px`);
  check(`${id}: its button is down and the main one offers the repair`, await p.eval(`${button(RECORDED[id].button)}.getAttribute('aria-pressed') === 'true' && !!${button('Fix it')}`));
  if (local) {
    const s = await probe(p), through = STREAMS.filter(x => route(x, new Set([id]))).length;
    check(`${id}: the drawing runs the streams the network can carry`, s.flowing === through, `${s.flowing} of ${through}`);
    check(`${id}: the lights go out where the link is down, and only there`, lights(s, new Set([id])), JSON.stringify(s.lit));
    check(`${id}: a cut cable hangs loose, a device does not drop one`, s.loose === (/^L\d/.test(id) ? 1 : 0), String(s.loose));
  }
  check(`${id}: a label is on the part, inside the window`, await p.eval(`(() => { const t = [...document.querySelectorAll('.lab-tag')]; if (t.length !== 1) return false; const r = t[0].getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && getComputedStyle(t[0]).opacity === '1'; })()`));
}
await press(p, button('Fix it')); await sleep(1700);
check('"Fix it" puts everything back', /Everything is up/.test(await said(p)) && await p.eval(`!document.querySelector('.lab-tag') && !!${button('Break something')}`));
if (local) check('and every stream runs again', (await probe(p)).flowing === STREAMS.length);
await press(p, button('Break something')); await sleep(300);
const one = await said(p);
await press(p, button('Fix it')); await sleep(300);
await press(p, button('Break something')); await sleep(300);
check('"Break something" breaks something else the second time', one !== await said(p), one);
await press(p, button('Fix it')); await sleep(1800);

// ── by hand
if (local) {
  await jump(p, 0); await sleep(900);
  for (const id of ['CORE-1', 'FW-1', 'NOC-PC']) {
    let c = await p.eval(`window.__lab.where(${JSON.stringify(id)})`);
    // Upright, the racks fill the width and the PC's tower is past the edge: its monitor is what there is to press.
    if (c.x < 0) c = await p.eval(`(() => { for (let y = innerHeight * 0.3; y < innerHeight; y += 6) for (let x = 6; x < innerWidth / 2; x += 6) if (window.__lab.pick(x, y, 0.05) === ${JSON.stringify(id)} && document.elementFromPoint(x, y)?.closest('.lab-stage')) return { x, y }; return null; })()`);
    if (!c) { check(`${id}: some of it is in the picture and can be pressed`, false, 'it is out of sight'); continue; }
    const hit = await p.eval(`window.__lab.pick(${c.x}, ${c.y}, 0.001)`);
    if (hit !== id) { check(`${id}: can be picked where it is drawn`, /^L\d/.test(hit ?? '') || hit === 'me', `${hit} at ${Math.round(c.x)},${Math.round(c.y)}`); continue; }
    // Beside whatever cable hangs in front of the middle of it.
    const spot = await p.eval(`(() => { for (const dy of [0, -2, 2, -4, 4]) for (const dx of [0, -8, 8, -14, 14, -20, 20, -26, 26, -32, 32, -40, 40, -50, 50]) if (window.__lab.pick(${c.x} + dx, ${c.y} + dy, ${m ? 0.05 : 0.024}) === ${JSON.stringify(id)}) return { x: ${c.x} + dx, y: ${c.y} + dy }; return null; })()`);
    if (!spot) { check(`${id}: can be pressed`, false, 'a cable is in front of all of it'); continue; }
    await p.click(spot.x, spot.y); await sleep(500);
    check(`${id}: pressing it in the drawing turns it off`, (await said(p)).startsWith(status(new Set([id])).title), await said(p));
    if (id === 'FW-1') check('FW-1: the page says there is no backup', /no backup/.test(await said(p)), await said(p));
    if (id === 'NOC-PC') check('NOC-PC: nothing unrecorded is called a result', !/In my lab test/.test(await said(p)), await said(p));
    await p.click(spot.x, spot.y); await sleep(500);
    check(`${id}: pressing it again turns it on`, /Everything is up/.test(await said(p)), await said(p));
    await jump(p, 0); await sleep(200);
  }
  // a cable: any point of it that nothing else covers
  const cable = await p.eval(`(() => { for (const id of ['L11', 'L12', 'L13', 'L14', 'L7', 'L8']) { try { const c = window.__lab.where(id); for (const [dx, dy] of [[0,0],[4,0],[-4,0],[0,6],[0,-6]]) { const x = c.x + dx, y = c.y + dy, hit = window.__lab.pick(x, y, ${m ? 0.05 : 0.024}); if (/^L\\d/.test(hit) && document.elementFromPoint(x, y)?.closest('[data-stage]')) return { x, y, hit }; } } catch {} } return null; })()`);
  check('a cable can be found under the pointer', !!cable);
  if (cable) {
    if (!m) {
      await p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: cable.x, y: cable.y }); await sleep(250);
      check('pointing at a cable names it and says what a click does', await p.eval(`/ to .*Click to unplug/s.test(document.querySelector('.lab-tip')?.innerText ?? '')`), await p.eval(`document.querySelector('.lab-tip')?.innerText`));
    }
    await p.click(cable.x, cable.y); await sleep(700);
    check('pressing a cable unplugs it', (await probe(p)).loose === 1 && !/Everything is up/.test(await said(p)), await said(p));
    await press(p, button('Fix it')); await sleep(900);
    check('and it goes back in', (await probe(p)).loose === 0);
  }
  if (!m) {
    // Dragging turns the room and breaks nothing.
    const s = await p.eval(`(() => { const r = document.querySelector('[data-stage]').getBoundingClientRect(); return { x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 }; })()`);
    const yaw = (await probe(p)).yaw;
    const mouse = (type, x) => p.send('Input.dispatchMouseEvent', { type, x, y: s.y, button: 'left', buttons: 1, clickCount: 1 });
    await mouse('mousePressed', s.x); for (let i = 1; i <= 8; i++) { await mouse('mouseMoved', s.x + i * 15); await sleep(16); } 
    const turned = (await probe(p)).yaw;
    await mouse('mouseReleased', s.x + 120); await sleep(200);
    check('dragging turns the room', Math.abs(turned - yaw) > 0.2, `${yaw} to ${turned}`);
    check('and breaks nothing', /Everything is up/.test(await said(p)));
    await sleep(2600);
    check('letting go brings it back', Math.abs((await probe(p)).yaw - yaw) < 0.03, String((await probe(p)).yaw));
  }
}

// ── the opening's words and buttons keep off each other
await jump(p, 0); await sleep(300);
const crowd = await p.eval(`(() => {
  const parts = [...document.querySelectorAll('#home h1, #home p, #home button, #home a.btn-outline')].filter(e => e.getClientRects().length).map(e => ({ t: e.innerText.trim().slice(0, 24), r: e.getBoundingClientRect() })), hit = [];
  parts.forEach((a, i) => parts.slice(i + 1).forEach(b => { if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 1 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 1) hit.push(a.t + ' / ' + b.t); }));
  return hit;
})()`);
check('nothing in the opening lies on anything else', crowd.length === 0, JSON.stringify(crowd));

// ── the work section: one project at a time, each with its drawer
const track = await p.eval(`(() => { const t = document.querySelector('#projects'), r = t.getBoundingClientRect(); return { top: r.top + scrollY, walk: r.height - t.querySelector('[data-pin]').getBoundingClientRect().height }; })()`);
for (let i = 0; i < 4; i++) {
  await jump(p, track.top + (track.walk * i) / 3); await sleep(1500);
  const s = await p.eval(`(() => {
    const a = [...document.querySelectorAll('#projects article')], on = a.filter(x => getComputedStyle(x).visibility === 'visible');
    const r = on[0]?.getBoundingClientRect(), nav = document.querySelector('#projects [aria-current="step"]')?.getBoundingClientRect(), foot = document.querySelector('#projects a[href="/work"]').getBoundingClientRect();
    return { on: on.map(x => a.indexOf(x)), name: on[0]?.querySelector('h3').innerText, clear: r && nav && r.bottom <= nav.top + 1, seen: foot.bottom <= innerHeight + 1 && r.top >= 0, pin: Math.round(document.querySelector('[data-pin]').getBoundingClientRect().top) };
  })()`);
  check(`work ${i + 1}: one project shows, clear of the row under it, all on screen`, s.on.length === 1 && s.on[0] === i && s.clear && s.seen && s.pin === 0, JSON.stringify(s));
  if (local) { const d = await probe(p); check(`work ${i + 1}: its drawer is open with its picture on it, the others shut`, d.drawers.every((o, k) => (k === i ? o > 0.98 : o < 0.02)) && d.screens[i], JSON.stringify(d.drawers)); check(`work ${i + 1}: every other laptop is closed, not left as a bare keyboard`, d.covered.every((c, k) => c === (k !== i)), JSON.stringify(d.covered)); check(`work ${i + 1}: the racks nobody can see are not drawn`, d.calls <= 28 && d.triangles < 10000, JSON.stringify({ calls: d.calls, triangles: d.triangles })); }
}
await p.eval(`document.querySelector('#projects button').click(), 1`); await sleep(1600);
check('the names under the work go to their project', await p.eval(`[...document.querySelectorAll('#projects article')].findIndex(x => getComputedStyle(x).visibility === 'visible')`) === 0);

// ── it stops when it cannot be seen, and starts again
if (local) {
  const e = await p.eval(`(() => { const r = document.querySelector('#experience').getBoundingClientRect(); return { top: r.top + scrollY, h: r.height }; })()`);
  await jump(p, e.top + 1); await sleep(500);
  if (e.h > VP.height + 2) check('experience covers the room, so nothing is drawn', (await probe(p)).running === false);
  await jump(p, 1e6); await sleep(1400);
  const c = await probe(p);
  check('at the contact section it draws again, with the figure at the desk', c.running && c.figure.x < -1.2, JSON.stringify(c.figure));
}
// The footer comes up under the last view, and where the screen has the height
// for both, his head stays clear of the bar.
const foot = await p.eval(`(async () => {
  const s = document.querySelector('#contact'), c = document.querySelector('.lab-canvas'), box = s.lastElementChild, y = e => e.getBoundingClientRect(), wait = () => new Promise(f => setTimeout(f, 300));
  scrollTo({ top: scrollY + Math.max(y(s).top, y(s).bottom - innerHeight), behavior: 'instant' }); await wait();
  const top = y(box).top - y(c).top, floor = y(box).bottom - y(c).top;
  scrollTo({ top: 1e6, behavior: 'instant' }); await wait();
  return { top: Math.round(top + y(c).top), floor: Math.round(floor + y(c).top), footer: Math.round(y(s).bottom) };
})()`);
check('the footer does not cover the last view', foot.floor <= foot.footer + 2, JSON.stringify(foot));
if (VP.height >= 700) check('at the end of the page his head is clear of the bar', foot.top >= 60, JSON.stringify(foot));
check('no console errors', p.errors.length === 0 && !p.console.some(c => c.type === 'error'), JSON.stringify([...p.errors, ...p.console].slice(0, 3)));

// ── leaving gives the graphics card back
await p.eval(`document.querySelector('#projects a[href="/work"]').click(), 1`);
// Over a real network the next page's code can take longer than any fixed wait.
check('leaving the page removes the drawing', await until(p, `!document.querySelector('.lab-canvas')`, 10000)); await sleep(900);
// Coming back prepares the whole room again. It is sent to the card in pieces,
// so the page is never held still while it happens.
await p.eval(`(() => { window.__held = []; new PerformanceObserver(l => l.getEntries().forEach(e => window.__held.push(Math.round(e.duration)))).observe({ type: 'longtask' }); history.back(); return 1; })()`);
check('and coming back draws it again', !!(await ready(p)));
await sleep(400);
const held = await p.eval(`window.__held`);
check('preparing the room does not hold the page still', Math.max(0, ...held) < 150, JSON.stringify(held));
await p.close();

// ── less motion: the same page, holding still
p = await Page.open();
await p.viewport(VP);
await p.goto(BASE + '/robots.txt', { settle: 50 });
await p.eval(`localStorage.setItem('motion', 'reduce'), 1`);
await p.goto(BASE + '/', { settle: 200 });
await ready(p); await sleep(500);
check('less motion: nothing in the page is animating', await p.eval(`document.getAnimations().filter(a => a.playState === 'running' && a.effect.getComputedTiming().duration > 20).length`) === 0);
if (local) {
  const a = await p.eval(`document.querySelector('.lab-canvas').toDataURL().length`);
  await press(p, button('Rack A uplink')); await sleep(300);
  const s = await probe(p);
  check('less motion: a failure is shown at once, already settled', s.still && s.loose === 1 && s.flowing === 5, JSON.stringify(s));
  check('less motion: the page still says what happened', /200 of 200/.test(await said(p)), String(a));
}
await p.eval(`localStorage.clear(), 1`);
await p.close();

// ── a browser that cannot draw it
p = await Page.open();
await p.viewport(VP);
await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/.test(t) ? null : g.call(this, t, ...a); };` });
const files = [];
await p.send('Network.enable');
p.on('Network.requestWillBeSent', e => files.push(e.request.url));
await p.goto(BASE + '/', { settle: 1800 });
check('no WebGL: a still picture stands where the room would', await p.eval(`(() => { const i = document.querySelector('#home img'); return i.complete && i.naturalWidth > 0 && getComputedStyle(i).opacity === '1'; })()`));
check('no WebGL: the 3D files are never fetched', !files.some(f => /\.glb|scene-/.test(f)), files.filter(f => /\.glb|scene-/.test(f)).join(' '));
await press(p, button('Core 1')); await sleep(300);
check('no WebGL: the failures still work, in words', /215 of 250/.test(await said(p)), await said(p));
await jump(p, track.top); await sleep(700);
check('no WebGL: the work section shows its pictures instead', await p.eval(`[...document.querySelectorAll('#projects img')].some(i => i.complete && i.naturalWidth > 0 && getComputedStyle(i).visibility === 'visible')`));
check('no WebGL: no console errors', p.errors.length === 0, JSON.stringify(p.errors.slice(0, 3)));
await p.close();

// ── the graphics card taken away while the page is open
if (local && !m) {
  p = await Page.open();
  await p.viewport(VP);
  await p.goto(BASE + '/', { settle: 200 });
  await ready(p);
  await p.eval(`document.querySelector('.lab-canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(), 1`); await sleep(900);
  check('losing the graphics card brings the still picture back', await p.eval(`!document.querySelector('.lab-canvas').dataset.ready && getComputedStyle(document.querySelector('#home img')).opacity === '1'`));
  await p.close();
}
done(process.argv[2] ?? '1440x900');
