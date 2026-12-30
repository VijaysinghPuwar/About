// Every chapter of every book in the reader, on a phone and on a wide screen,
// as a signed-in reader who does not exist (see fixtures.mjs).
import { readFileSync } from 'node:fs';
import { sleep } from './cdp.mjs';
import { BASE, openSignedIn, suite, until } from './fixtures.mjs';

const { check, done } = suite();
const books = JSON.parse(readFileSync(new URL('../../src/data/books.json', import.meta.url), 'utf8'));
const PHONE = { width: 375, height: 812, dpr: 1, mobile: true };
const LAPTOP = { width: 1440, height: 900, dpr: 1 };
const label = `document.querySelector('.reader footer [aria-live]')?.innerText`;

// Goes to a chapter inside the app, the way a link does, without a reload.
const visit = (p, path) => p.eval(`(history.pushState(null, '', ${JSON.stringify(path)}), dispatchEvent(new PopStateEvent('popstate')), 1)`);

// What a printed page would not do: run past its edge, scroll, or lose a figure.
const PAGE = title => `(() => {
  const track = document.querySelector('.book-pages'), art = track?.querySelector('.book-prose');
  if (!art || document.querySelector('.reader header p')?.innerText !== ${JSON.stringify(title)}) return null;
  const imgs = [...art.querySelectorAll('img')];
  if (imgs.some(i => !i.complete)) return null;
  const col = parseFloat(track.style.columnWidth), out = [];
  for (const el of art.querySelectorAll('p, li, pre, table, h1, h2, h3, h4, img, blockquote, figure')) {
    for (const r of el.getClientRects()) if (r.width > col + 1.5) { out.push(el.tagName + ' ' + Math.round(r.width) + ' of ' + Math.round(col)); break; }
    const s = getComputedStyle(el);
    if (/(auto|scroll)/.test(s.overflowX + s.overflowY)) out.push(el.tagName + ' scrolls');
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth && s.display === 'block' && el.tagName !== 'IMG' && el.getClientRects().length === 1) out.push(el.tagName + ' spills ' + el.scrollWidth + '/' + el.clientWidth);
  }
  return { words: art.innerText.trim().split(/\\s+/).length, broken: imgs.filter(i => !i.naturalWidth).length, out: out.slice(0, 4), label: ${label}, still: scrollY === 0 && scrollX === 0 };
})()`;

let count = 0;
for (const vp of [PHONE, LAPTOP]) {
  const p = await openSignedIn({ viewport: vp });
  await p.goto(BASE + `/books/${books[0].slug}`, { settle: 900 });
  for (const b of books) {
    const bad = [];
    for (const c of b.chapters) {
      await visit(p, `/books/${b.slug}/read/${c.id}`);
      const s = await until(p, PAGE(c.title), 6000);
      if (!s || s.words < Math.min(20, c.words) || s.broken || s.out.length || !/^Pages? \d+(–\d+)? of \d+$/.test(s.label ?? '') || !s.still) bad.push(`${c.id} ${JSON.stringify(s ?? await p.eval(`document.body.innerText.replace(/\\s+/g, ' ').slice(0, 160)`))}`);
      count++;
    }
    check(`${b.slug} @${vp.width}: all ${b.chapters.length} chapters open, fit their pages and show their figures`, bad.length === 0, bad.slice(0, 4).join(' | '));
  }
  check(`reader @${vp.width}: no console errors`, p.errors.length === 0, JSON.stringify(p.errors.slice(0, 3)));
  await p.close();
}
console.log(`   ${count} chapter views`);

// ── using it: keys, the place kept over a reload, and the page themes
const p = await openSignedIn({ viewport: LAPTOP });
const book = books.find(b => b.slug === 'r2dock');
const long = book.chapters.reduce((a, c) => (c.words > a.words ? c : a));
await p.goto(BASE + `/books/${book.slug}/read/${long.id}`, { settle: 1200 });
await until(p, `!!document.querySelector('.book-prose')`);
const first = await p.eval(label);
await p.key('ArrowRight'); await sleep(500); await p.key(' ', { text: ' ' }); await sleep(500);
const third = await p.eval(label);
check('keys: the right arrow and Space turn the page', /^Pages 5/.test(third), `${first} → ${third}`);
await p.key('ArrowLeft'); await sleep(900);
const second = await p.eval(label);
check('keys: the left arrow turns back', /^Pages 3/.test(second), second);
await p.goto(BASE + `/books/${book.slug}/read/${long.id}`, { settle: 1500 });
await until(p, `!!document.querySelector('.book-prose')`); await sleep(500);
check('a reload opens at the same place', (await p.eval(label)) === second, `${second} → ${await p.eval(label)}`);
await p.goto(BASE + `/books/${book.slug}/read`, { settle: 1500 });
check('opening the book again returns to the chapter being read', !!(await until(p, `location.pathname.endsWith(${JSON.stringify('/' + long.id)})`)), await p.eval(`location.pathname`));
check('the place is saved to the reader\'s account', p.attempts.some(a => /^(POST|PATCH) \/rest\/v1\/reading_progress/.test(a)) || !!(await until(p, `false`, 6000)) || p.attempts.some(a => /^(POST|PATCH) \/rest\/v1\/reading_progress/.test(a)), JSON.stringify([...new Set(p.attempts)]));

// Body text, and the small grey labels: chapter count, page number, table heads.
const contrast = (text, on) => `(() => {
  const lum = c => { const [r, g, b] = c.match(/[\\d.]+/g).map(Number).map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const paint = v => { const e = document.body.appendChild(document.createElement('i')); e.style.color = v.startsWith('--') ? 'hsl(' + getComputedStyle(document.querySelector('.reader')).getPropertyValue(v) + ')' : v; const c = getComputedStyle(e).color; e.remove(); return c; };
  const a = lum(paint(${text})), b = lum(paint(${on}));
  return +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(1);
})()`;
for (const theme of ['site', 'plain', 'paper', 'night']) {
  await p.eval(`document.querySelector('.reader').dataset.page = ${JSON.stringify(theme)}, 1`); await sleep(200);
  const page = `getComputedStyle(document.querySelector('.reader')).backgroundColor`;
  const body = await p.eval(contrast(`getComputedStyle(document.querySelector('.book-prose p')).color`, page));
  check(`page theme ${theme}: body text is readable (7:1 or better)`, body >= 7, String(body));
  const small = [await p.eval(contrast(`'--r-dim'`, page)), await p.eval(contrast(`'--r-dim'`, `'--r-surface'`))];
  check(`page theme ${theme}: small labels are too, on the page and on a table head (4.5:1)`, small.every(r => r >= 4.5), JSON.stringify(small));
}
await p.eval(`localStorage.clear(); 1`);
await p.close();
done();
