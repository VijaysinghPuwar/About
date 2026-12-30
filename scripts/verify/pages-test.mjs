// Every page, project, video and book there is, taken from the catalogues
// rather than a list kept here, so a new entry is covered the day it is added.
//
//   node scripts/verify/pages-test.mjs                  against http://localhost:4173
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { Page, sleep } from './cdp.mjs';
import { NAME, ROLE, SITE_URL } from '../../src/lib/profile.ts';
import { VIDEOS } from '../../src/data/videos.ts';
import { BASE, EMAIL, suite, until } from './fixtures.mjs';

const { check, done } = suite();
const data = f => JSON.parse(readFileSync(new URL(`../../src/data/${f}`, import.meta.url), 'utf8'));
const projects = data('projects.json');
const books = data('books.json');
const PHONE = { width: 375, height: 812, dpr: 1, mobile: true };
const LAPTOP = { width: 1440, height: 900, dpr: 1 };

// ── what each address says about itself to a search engine or a link preview
let page = await Page.open();
await page.viewport(LAPTOP);
const HEAD = `(() => {
  const all = s => [...document.querySelectorAll(s)];
  const one = (s, a = 'content') => all(s).map(e => e.getAttribute(a));
  return {
    title: document.title, h1: all('h1').map(h => h.innerText.trim()), lang: document.documentElement.lang,
    canonical: one('link[rel="canonical"]', 'href'), description: one('meta[name="description"]'), robots: one('meta[name="robots"]'),
    ogTitle: one('meta[property="og:title"]'), ogUrl: one('meta[property="og:url"]'), ogDesc: one('meta[property="og:description"]'), ogImage: one('meta[property="og:image"]'),
    twTitle: one('meta[name="twitter:title"]'), icon: one('link[rel="icon"]', 'href'), main: all('main').length,
    noAlt: all('img:not([alt])').length, html: document.documentElement.outerHTML,
  };
})()`;
const titles = new Map();
const open = ['/', '/work', ...projects.map(p => `/work/${p.id}`), '/resume', '/environment', '/books', ...books.map(b => `/books/${b.slug}`), '/videos', ...VIDEOS.map(v => `/videos/${v.slug}`)];
for (const route of open) {
  page.errors = [];
  // A page's code is fetched after the document has loaded, so over a real network no fixed wait is right.
  await page.goto(BASE + route, { settle: 300 }); await until(page, `!!document.querySelector('main h1')`); await sleep(400);
  const h = await page.eval(HEAD);
  const url = SITE_URL + route;
  const same = (list, v) => list.length === 1 && list[0] === v;
  check(`${route}: one title, one address, one description, agreeing with the share card`,
    h.title.includes(NAME) && !titles.has(h.title) && same(h.canonical, url) && same(h.ogUrl, url) && h.description.length === 1 && h.description[0].length > 40
    && same(h.ogDesc, h.description[0]) && h.ogTitle.length === 1 && same(h.twTitle, h.ogTitle[0]) && h.robots.length === 0,
    JSON.stringify({ ...h, html: undefined }));
  check(`${route}: one heading, one main, every image described, no address, no error`,
    h.h1.length === 1 && h.main === 1 && h.noAlt === 0 && !EMAIL.test(h.html) && page.errors.length === 0, JSON.stringify({ h1: h.h1, main: h.main, noAlt: h.noAlt, errors: page.errors.slice(0, 2) }));
  const image = h.ogImage[0]?.replace(SITE_URL, BASE);
  const type = image && await fetch(image).then(r => r.headers.get('content-type')).catch(() => '');
  check(`${route}: its share image exists`, h.ogImage.length === 1 && /^image\//.test(type ?? ''), `${h.ogImage} ${type}`);
  titles.set(h.title, route);
}
check('home: the title is the name and the role', titles.get(`${NAME} | ${ROLE}`) === '/', [...titles.keys()][0]);
for (const route of ['/login', '/blocked', '/auth/callback?error=access_denied', '/no-such-page', '/videos/nope', '/books/nope', '/work/nope']) {
  await page.goto(BASE + route, { settle: 300 }); await until(page, `!!document.querySelector('meta[name="robots"]')`); await sleep(400);
  const h = await page.eval(HEAD);
  check(`${route}: kept out of search results`, h.robots.length === 1 && /noindex/.test(h.robots[0]) && h.canonical.length === 0, JSON.stringify({ robots: h.robots, canonical: h.canonical, title: h.title }));
}
await page.close();

// ── every image the site serves can be drawn, and the two icons are one mark.
//    The SVG icon was malformed for months: nothing on a page uses it, so no
//    page looked wrong, and the tab showed whatever favicon.ico happened to be.
page = await Page.open();
await page.viewport(LAPTOP);
await page.goto(BASE + '/robots.txt', { settle: 100 });
const PUBLIC = fileURLToPath(new URL('../../public', import.meta.url));
const images = readdirSync(PUBLIC, { recursive: true }).map(String).filter(f => /\.(svg|png|webp|jpe?g|ico)$/i.test(f)).map(f => '/' + f);
const undrawn = await page.eval(`Promise.all(${JSON.stringify(images)}.map(async src => {
  const i = new Image(); i.src = src;
  return i.decode().then(() => i.naturalWidth > 0 ? null : src, () => src);
})).then(r => r.filter(Boolean))`);
check(`all ${images.length} images can be drawn`, images.length > 50 && undrawn.length === 0, undrawn.join(' '));
const apart = await page.eval(`(async () => {
  const draw = async src => {
    const i = new Image(); i.src = src; await i.decode();
    const c = new OffscreenCanvas(48, 48).getContext('2d'); c.drawImage(i, 0, 0, 48, 48);
    return c.getImageData(0, 0, 48, 48).data;
  };
  const [a, b] = [await draw('/favicon.svg'), await draw('/favicon.ico')];
  let d = 0; for (let k = 0; k < a.length; k++) d += Math.abs(a[k] - b[k]);
  return +(d / a.length).toFixed(1);
})()`).catch(e => String(e));
check('favicon.ico is the same mark as favicon.svg', apart < 10, `average difference ${apart} of 255`);
await page.close();

// ── every project has its page, with everything the catalogue says about it
for (const vp of [PHONE, LAPTOP]) {
  page = await Page.open();
  await page.viewport(vp);
  await page.goto(BASE + '/work', { settle: 600 });
  const listed = await page.eval(`[...new Set([...document.querySelectorAll('main a[href^="/work/"]')].map(a => a.getAttribute('href').slice(6)))]`);
  check(`@${vp.width}: the work page links to all ${projects.length} projects`, listed.length === projects.length && projects.every(p => listed.includes(p.id)), projects.filter(p => !listed.includes(p.id)).map(p => p.id).join(' '));
  for (const p of projects) {
    await page.goto(BASE + `/work/${p.id}`, { settle: 350 });
    await page.eval(`document.querySelector('main details')?.setAttribute('open', ''), 1`);
    const d = await page.eval(`(async () => {
      const m = document.querySelector('main'), out = [...m.querySelectorAll('a[target="_blank"]:not([data-credit]), a[href^="/videos/"]')], all = [...m.querySelectorAll('article img')];
      // The first that is described. A small picture inside a button or a link is not: the words beside it are.
      const img = all.find(i => i.alt) ?? all.find(i => !i.closest('button, a'));
      if (img) { img.loading = 'eager'; await img.decode().catch(() => {}); }
      return { text: m.textContent, // A section of the README or a folder is still the repository, and a moment of the course is still the course.
        links: [...new Set(out.map(a => a.getAttribute('href').replace(/[#?].*/, '')).map(h => ${JSON.stringify([p.links.github].filter(Boolean))}.find(g => h.startsWith(g + '/tree/') || h.startsWith(g + '/blob/')) ?? h))].sort(), newTab: out.filter(a => a.target).every(a => a.relList.contains('noopener')),
        picture: !img || (img.complete && img.naturalWidth > 0 && !!img.alt), wide: document.documentElement.scrollWidth - innerWidth };
    })()`);
    const links = [p.links.demo, p.links.github, p.links.video].filter(Boolean).sort();
    const missing = [p.description, ...p.keyResults, ...Object.values(p.notes ?? {}), ...p.tech].filter(t => !d.text.includes(t));
    check(`@${vp.width} ${p.id}: its text, its links and its picture`, !missing.length && JSON.stringify(d.links) === JSON.stringify(links) && d.newTab && d.picture && d.wide <= 0,
      JSON.stringify({ missing: missing.map(m => m.slice(0, 40)), links: d.links, expected: links, picture: d.picture, wide: d.wide }));
  }
  check(`@${vp.width}: no console errors`, page.errors.length === 0, JSON.stringify(page.errors.slice(0, 3)));
  await page.close();
}

// ── every video. Nothing is asked of YouTube until somebody presses play.
page = await Page.open();
await page.viewport(LAPTOP);
await page.send('Network.enable');
await page.send('Network.setBlockedURLs', { urls: ['*youtube.com*', '*youtube-nocookie.com*', '*ytimg.com*', '*googlevideo.com*'] });
let youtube = [];
page.on('Network.requestWillBeSent', e => { if (/youtube|ytimg|googlevideo/.test(new URL(e.request.url).host)) youtube.push(e.request.url); });
for (const v of VIDEOS) {
  youtube = [];
  await page.goto(BASE + `/videos/${v.slug}`, { settle: 600 });
  const seen = await page.eval(`({ h1: document.querySelector('h1').innerText, text: document.querySelector('main').innerText, thumb: [...document.querySelectorAll('main img')].some(i => i.complete && i.naturalWidth > 0 && i.src.includes(${JSON.stringify(v.slug)})) })`);
  check(`${v.slug}: title, chapters and picture, and nothing asked of YouTube yet`,
    seen.h1 === v.title && v.chapters.every(c => seen.text.includes(c.title)) && seen.thumb && youtube.length === 0, JSON.stringify({ h1: seen.h1, thumb: seen.thumb, youtube }));
  await page.eval(`document.querySelector('button[aria-label^="Play"]').click(), 1`);
  const src = await until(page, `document.querySelector('iframe')?.src`, 3000);
  check(`${v.slug}: play loads that video from the no-cookie player`, !!src && src.startsWith('https://www.youtube-nocookie.com/embed/') && src.includes(v.youtubeId), String(src));
}
await page.close();

// ── every book page lists every chapter, and offers the way in
page = await Page.open();
await page.viewport(PHONE);
for (const b of books) {
  await page.goto(BASE + `/books/${b.slug}`, { settle: 700 });
  const seen = await page.eval(`({ h1: document.querySelector('h1').innerText, text: document.body.textContent, links: [...document.querySelectorAll('main a')].map(a => a.getAttribute('href')), cover: [...document.querySelectorAll('main img')].some(i => i.complete && i.naturalWidth > 0) })`);
  const missing = b.chapters.filter(c => !seen.text.includes(c.title)).map(c => c.id);
  check(`${b.slug}: title, cover and all ${b.chapters.length} chapters are on its page`, seen.h1 === b.title && seen.cover && missing.length === 0, JSON.stringify({ h1: seen.h1, cover: seen.cover, missing }));
  check(`${b.slug}: a link opens the reader`, seen.links.some(l => l?.includes(`/books/${b.slug}/read`) || l?.includes(encodeURIComponent(`/books/${b.slug}/read`))), JSON.stringify(seen.links.slice(0, 6)));
}
await page.close();

done();
