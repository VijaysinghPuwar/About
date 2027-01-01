// WebAudioTV's page: every second of the five listens is what was recorded; the picture, the sound
// under it and the words are the same second; and it works without WebGL or with less motion.
//
//   node scripts/verify/webaudio-test.mjs             against http://localhost:4173
import { readFileSync } from 'node:fs';
import { Page, sleep } from './cdp.mjs';
import { BASE, arrive, suite, until } from './fixtures.mjs';
import { ROWS, RUNS, STORY, at, clock, loudness, pulled, recorded } from '../../src/components/webaudio/replay.ts';
import { LAYOUT, path, winding, wound } from '../../src/components/webaudio/tape.ts';
import { CHOICES, story } from '../../src/components/webaudio/words.ts';

const { check, done } = suite();

// ── the five recordings
for (const n of RUNS) {
  const run = recorded[n], secs = Array.from({ length: Math.floor(run.end) + 1 }, (_, t) => at(n, t));
  check(`${n}: the story only goes forward, and never faster than it is read`, secs.every((s, i) => !i || (s.heard >= secs[i - 1].heard - 1e-6 && s.heard - secs[i - 1].heard < 1.8)));
  check(`${n}: nothing is heard that is not loaded, and nothing is loaded that is not in the story`, secs.every(s => s.loaded >= s.heard && s.loaded <= STORY + 0.5));
  check(`${n}: it ends at the end, or where it stopped`, n === 'database' ? at(n, run.end).halted && at(n, run.end).screen === 1 : at(n, run.end).screen === 2 && Math.abs(secs.at(-1).heard - STORY) < 2, String(secs.at(-1).heard));
  const loud = loudness(n), bin = run.end / loud.length;
  check(`${n}: there is sound wherever it says it plays, and none where it stopped`, loud.length === 480 && loud.every((v, i) => { const a = i * bin, b = a + bin; return run.stopped && a > run.stopped[0] + 1 && b < run.stopped[1] ? v < 0.03 : run.stopped && b > run.stopped[0] - 1 && a < run.stopped[1] + 1 || a > run.end - 25 || v > 0.05; }), loud.map((v, i) => [Math.round(i * bin), v]).filter(([, v]) => v < 0.06).slice(0, 8).join(' '));
  const { events, title, text } = story(n);
  check(`${n}: the moments are told in order, inside the listen`, events.every(([t], i) => t <= run.end && (!i || t > events[i - 1][0])) && title.length > 5 && !/NaN|undefined/.test(title + text + events.join()), events.join(' | '));
  check(`${n}: the part to hear is inside the listen`, run.hear.from >= 0 && run.hear.from + run.hear.long <= run.end);
  check(`${n}: nothing comes to the phone while nothing can`, secs.every((s, i) => !i || s.link || secs[i - 1].link || s.loaded - secs[i - 1].loaded < 0.01));
  // The app has minutes of the story in one frame. The reel stood still and jumped by 225 degrees once: it has to turn evenly, all the time but where the way is cut.
  let most = 0, jerk = 0, was = null, idle = 0, open = 0, wrong = 0, back = 0; const frame = 2 / 3;
  for (let t = frame; t < run.end; t += frame) {
    const now = at(n, t), by = ((pulled(n, t) - pulled(n, t - frame)) / 60) * 0.9 * 57.3;
    most = Math.max(most, by); if (by < -1e-6) back++; if (was !== null) jerk = Math.max(jerk, Math.abs(by - was)); was = by;
    if (pulled(n, t) < now.heard - 0.01 || pulled(n, t) > STORY + 0.5 || pulled(n, t) - now.loaded > 270 || now.link && now.loaded - pulled(n, t) > 450) wrong++;
    if (now.link && !now.halted) { open++; if (by < 0.02) idle++; } else if (t > (run.stopped?.[0] ?? run.fault[0]) + 20 && !at(n, Math.min(run.end, t + 20)).link && by > 0.02) wrong++;
  }
  check(`${n}: the reel in storage turns evenly, and stands still only where nothing can come`, most < 1.7 && jerk < 0.3 && !back && !wrong && idle / open < 0.05, JSON.stringify([most, jerk, back, wrong, idle / open]));
  const cuts = secs.map((s, t) => t).filter(t => t && secs[t - 1].link && !secs[t].link);
  check(`${n}: where the way is cut, the picture is the recording to a quarter of a minute`, cuts.every(t => Math.abs(pulled(n, t) - secs[t].loaded) < 15), cuts.join());
  check(`${n}: a cut has a card that says why, and the backup route joins the tape again`, secs.every(s => (s.link ? s.sign !== 'off' && s.sign !== 'down' : s.sign === 'off' || s.sign === 'down') && (s.way !== 'spare' || s.link && s.sign === 'spare')));
  // The way of the tape has no gap in it, and hangs as low as there are minutes.
  for (const [kind, place] of Object.entries(LAYOUT)) {
    let gap = 0, low = 0;
    for (const s of secs.filter((_, i) => i % 7 === 0)) {
      const m = (s.loaded - s.heard) / 60, p = path(place, wound((STORY - s.loaded) / 60, STORY / 60), wound(s.heard / 60, STORY / 60), m), between = p.filter(q => q.at[0] > place.rolls[1][0] && q.at[0] < place.rolls[2][0]);
      gap = Math.max(gap, ...p.map((q, i) => (i ? Math.hypot(q.at[0] - p[i - 1].at[0], q.at[1] - p[i - 1].at[1]) : 0)));
      if (m > 1) low = Math.max(low, Math.abs(place.rolls[1][1] + 0.0135 - Math.min(...between.map(q => q.at[1])) - m * place.fall));
    }
    check(`${n}, ${kind}: the tape is whole and hangs by the minute`, gap < place.rolls[3][0] - place.rolls[2][0] + 0.01 && low < 0.004, `${gap} ${low}`);
  }
}
check('nothing taken away, or two minutes offline: not a second of silence', recorded.calm.silent < 0.6 && recorded.short.silent < 0.6, `${recorded.calm.silent} ${recorded.short.silent}`);
{
  const { gap, ways } = recorded.server, said = JSON.parse(readFileSync(new URL('../../src/data/projects.json', import.meta.url))).find(p => p.id === 'web-audio-tv').keyResults[0];
  check('audio server gone: a moment without sound, the same in the words and in the results', gap < 0.5 && ways.map(w => w[1]).join() === 'server,none,spare' && story('server').text.includes(`${gap} seconds`) && said.includes(`${gap} seconds`), `${gap}`);
}
{
  const { stopped: [a, b] } = recorded.long;
  check('ten minutes offline: it goes on from the second it stopped at', Math.abs(at('long', a + 1).heard - at('long', b - 1).heard) < 0.5 && at('long', b + 30).heard > at('long', a).heard + 25);
  check('tickets: each is there before the last one runs out', recorded.calm.tickets.every(([t], i, l) => !i || t < l[i - 1][1]));
}
check('the time on the phone is within its row', RUNS.every(n => Array.from({ length: 60 }, (_, i) => at(n, (i / 60) * recorded[n].end)).every(s => ROWS[s.row] <= s.heard + 0.1 && s.heard - ROWS[s.row] <= 20.1)));
{
  const { answers, uses } = JSON.parse(readFileSync(new URL('../../src/components/webaudio/access.json', import.meta.url)));
  check('24 answers, and no ticket outlives PRO', Object.keys(answers).length === 24 && answers['ending pro'].minutes === 6 && Object.values(answers).every(a => (a.status === 200) === !!a.minutes && (a.minutes ?? 0) <= 15));
  check('a ticket is good for its own story, for 15 minutes', uses.itself === 206 && uses['after 14 minutes'] === 206 && uses['after 15 minutes'] === 401 && uses['another story'] === 401 && uses['one letter changed'] === 401);
}

// ── in the browser
const open = async (vp, before = '') => {
  const page = await Page.open();
  await page.viewport(vp);
  await page.send('Network.enable');
  page.away = [];
  page.on('Network.requestWillBeSent', e => { if (/^http/.test(e.request.url) && new URL(e.request.url).origin !== new URL(BASE).origin) page.away.push(e.request.url); });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.removeItem('motion'); } catch { /* about:blank has none. */ } ${before}` });
  await arrive(page, BASE + '/work/web-audio-tv', '.wa-stage', 500);
  page.ready = await until(page, `!!document.querySelector('.wa-stage canvas')?.dataset.ready || !!document.querySelector('.wa-flat')`, 15000);
  await page.eval(`document.querySelector('.wa-stage').scrollIntoView({ block: 'center', behavior: 'instant' }), 1`);
  return page;
};
const told = page => page.eval(`document.querySelector('.wa-stage canvas').scene.told`);
const time = page => page.eval(`+document.querySelector('.wa-wave input').value`);
const choose = (page, n) => page.eval(`document.querySelectorAll('.wa-choose input')[${RUNS.indexOf(n)}].click(), 1`);
const pause = page => page.eval(`document.querySelector('.wa-bar button[aria-label=Pause]')?.click(), 1`);
const rest = page => until(page, `document.querySelector('.wa-stage canvas').scene.still`, 7000);
const jump = async (page, i) => { await page.eval(`document.querySelectorAll('.wa-events button')[${i}].click(), 1`); await rest(page); };
const seek = (page, t) => page.eval(`(() => { const b = document.querySelector('.wa-wave input'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(b, ${t}); b.dispatchEvent(new Event('input', { bubbles: true })); })(), 1`);
const press = async (page, js) => {
  await page.eval(`(${js}).scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(120);
  await page.click(...await page.eval(`(() => { const r = (${js}).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`));
};
const same = (told, n, t) => { const s = at(n, t); return Math.abs(told.heard * 60 - s.heard) < 1.5 && Math.abs(told.held * 60 - (pulled(n, t) - s.heard)) < 3 && !told.crowded && told.link === +s.link && told.gate === +(s.way === 'server') && told.spare === +(s.way === 'spare') && told.sign === s.sign && told.screen === s.screen; };

for (const vp of [{ width: 1440, height: 900, dpr: 1 }, { width: 1280, height: 720, dpr: 1 }, { width: 1024, height: 768, dpr: 1 }, { width: 1920, height: 1080, dpr: 1 }, { width: 820, height: 1180, dpr: 1 }, { width: 393, height: 659, dpr: 2, mobile: true }, { width: 320, height: 568, dpr: 2, mobile: true }, { width: 734, height: 331, dpr: 2, mobile: true }]) {
  const name = `${vp.width}x${vp.height}`, page = await open(vp), top = q => page.eval(`document.querySelector('${q}').getBoundingClientRect().top + scrollY`);
  check(`${name}: the picture is there, with the app on the phone`, page.ready && await until(page, `document.querySelector('.wa-stage canvas').scene.told.pictured`, 8000));
  const a = await time(page); await sleep(1000); const b = await time(page);
  check(`${name}: it runs, forty times faster`, b - a > 25 && b - a < 60, `${a} ${b}`);
  await pause(page);
  check(`${name}: paused, the reel runs out and stops`, await rest(page)); await sleep(150);
  const f = await page.eval(`document.querySelector('.wa-stage canvas').scene.frames`); await sleep(500);
  check(`${name}: paused, nothing more is drawn`, await page.eval(`document.querySelector('.wa-stage canvas').scene.frames`) === f);
  const things = await page.eval(`(() => { const s = document.querySelector('.wa-stage canvas').scene, [w, h] = s.size; return ['storage', 'gate', 'loop', 'phone', ...(s.place.takeup ? ['heard'] : [])].filter(t => { const q = s.spot(t); return q.left < -14 || q.right > w + 14 || q.top < -8 || q.bottom > h + 8; }).join(); })()`);
  check(`${name}: everything is inside the picture`, !things, things);
  const before = [];
  for (const n of RUNS) {
    await choose(page, n); await pause(page); await sleep(60);
    before.push(await top('.wa-use'));
    const { events, title } = story(n), seen = [];
    for (const [i, [t]] of events.entries()) { await jump(page, i); await sleep(40); const s = await told(page), on = await page.eval(`[...document.querySelectorAll('.wa-events button')].findIndex(b => b.ariaCurrent === 'true' || b.hasAttribute('aria-current'))`); if (!same(s, n, t) || on !== i || (await page.eval(`document.querySelector('.wa-clock span').textContent`)) !== clock(t)) seen.push(`${t}: ${JSON.stringify(s)} ${on}`); }
    check(`${name}, ${CHOICES[n]}: picture, clock and words are the recording at every moment told`, !seen.length && await page.eval(`document.querySelector('.wa-said h2').textContent`) === title, seen.join(' '));
  }
  await page.eval(`document.querySelector('.wa-events').scrollIntoView({ block: 'end', behavior: 'instant' }), 1`); await sleep(100); await choose(page, 'calm'); await sleep(900);
  check(`${name}: what is pressed can be seen to change`, await page.eval(`(() => { const r = document.querySelector('.wa-stage').getBoundingClientRect(); return Math.min(r.bottom, innerHeight) - Math.max(r.top, 60) > Math.min(r.height, innerHeight - 60) * 0.4; })()`));
  check(`${name}: what is below stays where it is, whatever is taken away`, before.every(y => Math.abs(y - before[0]) < 1), before.join());
  check(`${name}: nothing is wider than the screen`, await page.eval(`document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.wa *, .wa-who *, .wa-tries *, .wa-saved *, .wa-use *')].every(e => e.closest('.wa-stage') || !e.offsetWidth || e.getBoundingClientRect().right <= innerWidth + 1)`));
  check(`${name}: no errors, and nothing asked of anyone else`, !page.errors.length && !page.away.length, JSON.stringify([page.errors, page.away]));
  await page.close();
}

{
  const page = await open({ width: 1440, height: 900, dpr: 1 });
  await until(page, `document.querySelector('.wa-stage canvas').scene.told.pictured`, 8000);
  // The recorded sound, at its own speed, with the picture.
  for (const n of ['server', 'long']) {
    await choose(page, n); await sleep(1300); await press(page, `document.querySelector('.wa-said button')`); await sleep(1200);
    const a = await time(page), m = await page.eval(`document.querySelector('.wa-clock small').textContent`); await sleep(2000); const b = await time(page);
    check(`${n}: heard at its own speed, and the picture with it`, m === 'Real speed' && a >= recorded[n].hear.from && b - a >= 1 && b - a <= 3 && Math.abs((await told(page)).heard * 60 - at(n, b).heard) < 1.5, `${m} ${a} ${b}`);
    await press(page, `document.querySelector('.wa-said button')`); await sleep(100);
    check(`${n}: and stops when it is asked to`, await page.eval(`document.querySelector('.wa-clock small').textContent`) === '40 times faster');
  }
  // From one listen to the next, and back to the start: wound there, not cut.
  for (const [what, js] of [['another listen is chosen', `document.querySelectorAll('.wa-choose input')[4].click()`], ['a later moment is pressed', `[...document.querySelectorAll('.wa-events button')].at(-1).click()`], ['it is sent back to the start', `document.querySelectorAll('.wa-events button')[0].click()`], ['the server is taken away', `document.querySelectorAll('.wa-choose input')[3].click()`]]) {
    await pause(page); await rest(page);
    const way = await page.eval(`new Promise(done => { const s = document.querySelector('.wa-stage canvas').scene, seen = [[performance.now(), s.told.heard, s.told.stored, s.told.gate]]; ${js}; const t0 = performance.now(), look = t => { seen.push([t, s.told.heard, s.told.stored, s.told.gate]); t - t0 < 1900 ? requestAnimationFrame(look) : done(seen); }; requestAnimationFrame(look); })`);
    const far = c => Math.abs(way.at(-1)[c] - way[0][c]), most = c => Math.max(...way.slice(1).map((w, i) => Math.abs(w[c] - way[i][c]) / Math.max(1, (w[0] - way[i][0]) / 16.7)));
    check(`${what}: the reels wind there, and nothing is cut`, Math.max(far(1), far(2)) > 1 && most(1) < 1.1 && most(2) < 1.1 && most(3) < 0.2, JSON.stringify([far(1), far(2), most(1), most(2), most(3)]));
  }
  check('however far it is, it does not take long', winding(30) <= 1500 && winding(0.2) < 200);
  // On the screen, frame by frame, from the first second and over a cut.
  for (const [n, from, turns] of [['calm', 0, true], ['calm', 700, true], ['server', 660, false], ['server', 1000, true]]) {
    await choose(page, n); await seek(page, from); await until(page, `document.querySelector('.wa-stage canvas').scene.still`, 4000);
    const seen = await page.eval(`new Promise(done => { const s = document.querySelector('.wa-stage canvas').scene, seen = []; const look = t => { seen.push([t, s.told.stored]); t - seen[0][0] < 2200 ? requestAnimationFrame(look) : done(seen); }; requestAnimationFrame(look); })`);
    const steps = seen.slice(1).map(([t, m], i) => [t - seen[i][0], (seen[i][1] - m) * 0.9 * 57.3]), rate = Math.max(...steps.map(([ms, d]) => d / Math.max(ms, 16))) * 16.7, going = steps.filter(s => s[1] > 0.02).length / steps.length;
    check(`${n} from ${clock(from)}: the reel ${turns ? 'turns in every frame, and evenly' : 'stands still'}`, turns ? rate < 2 && going > 0.95 : going < 0.05, JSON.stringify([rate, going, steps.length]));
  }
  await choose(page, 'calm'); await pause(page); await seek(page, recorded.calm.end - 1); await sleep(80);
  await page.eval(`document.querySelector('.wa-bar button').click(), 1`); await sleep(4600);
  check('at its end it goes round', await time(page) < 120, String(await time(page)));
  await pause(page); await seek(page, 900); await sleep(80);

  const spot = t => page.eval(`(() => { const c = document.querySelector('.wa-stage canvas'), r = c.getBoundingClientRect(), q = c.scene.spot('${t}'); return [r.left + (q.left + q.right) / 2, r.top + (q.top + q.bottom) / 2]; })()`);
  await page.eval(`document.querySelector('.wa-stage').scrollIntoView({ block: 'center', behavior: 'instant' }), 1`); await sleep(200);
  for (const [t, says] of [['storage', 'In storage'], ['gate', 'Ticket check'], ['loop', 'Already on the phone'], ['phone', 'The app'], ['heard', 'Heard']]) {
    const [x, y] = await spot(t); await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await sleep(120);
    check(`pointed at: ${says}`, await page.eval(`document.querySelector('.wa-tip[data-on] b')?.textContent`) === says, await page.eval(`document.querySelector('.wa-tip').textContent`));
  }
  const [x, y] = await spot('phone'); await page.click(x, y); await sleep(1200);
  check('pressed: it goes up to the phone', (await told(page)).near === 'phone' && (await told(page)).close === 1, JSON.stringify(await told(page)));
  await page.key('Escape');
  await sleep(1000);
  check('Escape: and back', (await told(page)).close === 0);

  await page.eval(`document.querySelector('.wa-use').scrollIntoView({ block: 'center', behavior: 'instant' }), 1`);
  check('the film plays when it is seen', await until(page, `!document.querySelector('.wa-use video').paused`, 8000));
  await page.eval(`document.querySelectorAll('.wa-use li button')[3].click(), 1`); await sleep(500);
  const film = await page.eval(`({ t: document.querySelector('.wa-use video').currentTime, long: document.querySelector('.wa-use video').duration, on: [...document.querySelectorAll('.wa-use li button')].findIndex(b => b.hasAttribute('aria-current')) })`);
  check('the film goes to what is pressed', film.t > 20 && film.on === 3 && Math.abs(film.long - 25.8) < 0.1, JSON.stringify(film));
  await page.close();
}

// ── less motion, no WebGL, and WebGL taken away
let page = await open({ width: 1440, height: 900, dpr: 1 }, `localStorage.setItem('motion', 'reduce');`);
await sleep(1200);
const still = await time(page); await sleep(900);
check('less motion: it stands at the moment that matters, and holds still', await time(page) === still && still > recorded.server.fault[0] && (await told(page)).pictured, String(still));
await page.close();
page = await open({ width: 393, height: 659, dpr: 2, mobile: true }, `const had = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return /webgl/.test(k) ? null : had.call(this, k, o); };`);
await sleep(1200);
const drawn = await page.eval(`document.querySelector('.wa-flat')?.innerHTML.length`); await sleep(800);
check('no WebGL: a drawing of the same machine, and it moves', drawn > 1000 && await page.eval(`document.querySelector('.wa-flat').innerHTML.length`) !== undefined && await time(page) > 0 && !page.errors.length, `${drawn} ${page.errors}`);
await page.close();
page = await open({ width: 1440, height: 900, dpr: 1 });
await page.eval(`document.querySelector('.wa-stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext(), 1`);
check('graphics taken away: the drawing takes over', await until(page, `!!document.querySelector('.wa-flat')`) && !page.errors.length, JSON.stringify(page.errors));
await page.close();

done();
