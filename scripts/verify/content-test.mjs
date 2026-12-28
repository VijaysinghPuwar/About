// The words and the files, checked without a browser: the three copies of the
// résumé say the same thing, the copies of the name and role agree, every link
// into this site leads somewhere, the sitemap is the site, and nothing personal
// is in what gets published.
//
//   node scripts/verify/content-test.mjs        needs a build in dist/
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CITY, GITHUB_URL, LINKEDIN_URL, META_DESCRIPTION, NAME, ROLE, SITE_URL } from '../../src/lib/profile.ts';
import { VIDEOS } from '../../src/data/videos.ts';
import { suite } from './fixtures.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = p => readFileSync(join(ROOT, p), 'utf8');
const exists = p => existsSync(join(ROOT, p));
const walk = dir => readdirSync(join(ROOT, dir)).flatMap(f => {
  const p = `${dir}/${f}`;
  return statSync(join(ROOT, p)).isDirectory() ? walk(p) : [p];
});
const decode = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&');
const plain = html => decode(html.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
const { check, done } = suite();
const none = (name, list) => check(name, list.length === 0, list.slice(0, 6).join(' | '));

const projects = JSON.parse(read('src/data/projects.json'));
const books = JSON.parse(read('src/data/books.json'));

// ── where a link inside the site may lead
const routes = new Set([
  '/', '/work', '/resume', '/environment', '/books', '/videos', ...projects.map(p => `/work/${p.id}`),
  ...books.map(b => `/books/${b.slug}`), ...VIDEOS.map(v => `/videos/${v.slug}`),
]);
const chapters = new Set(books.flatMap(b => b.chapters.map(c => `/books/${b.slug}/read/${c.id}`)));
const leadsSomewhere = href => {
  const path = href.split(/[?#]/)[0];
  return routes.has(path) || chapters.has(path) || (path !== '/' && exists('public' + path));
};

// ── projects
const ids = projects.map(p => p.id);
check('projects: ids are unique', new Set(ids).size === ids.length);
none('projects: every status is one the site knows', projects.filter(p => !['live', 'released', 'completed', 'in-progress', 'archived'].includes(p.status)).map(p => p.id));
none('projects: each has a title, description, year, stack and results', projects.filter(p => !(p.title && p.description && /^\d{4}$/.test(p.year) && p.tech?.length && p.keyResults?.length)).map(p => p.id));
none('projects: each has something to open', projects.filter(p => !(p.links.github || p.links.demo)).map(p => p.id));
none('projects: only the two private products have no repository link',
  projects.filter(p => !p.links.github && !(['recap-verse', 'web-audio-tv'].includes(p.id) && p.links.demo)).map(p => p.id));
none('projects: repository links are to this account', projects.filter(p => p.links.github && !p.links.github.startsWith(GITHUB_URL + '/')).map(p => p.id));
none('projects: links inside the site lead somewhere', projects.flatMap(p => Object.values(p.links).filter(l => l?.startsWith('/') && !leadsSomewhere(l)).map(l => `${p.id} ${l}`)));
none('projects: a detailed note has all four parts', projects.filter(p => p.notes && !['constraint', 'choice', 'tested', 'limits'].every(k => p.notes[k])).map(p => p.id));
const order = /FEATURED_ORDER = \[([^\]]+)\]/.exec(read('src/lib/projects.ts'))[1].match(/'([^']+)'/g).map(s => s.slice(1, -1));
none('projects: everything in the display order exists', order.filter(id => !ids.includes(id)));
const featured = order.slice(0, 4);
check('projects: the four on the home page each explain one decision', featured.every(id => projects.find(p => p.id === id)?.notes), featured.join(' '));

// ── videos
check('videos: slugs and YouTube ids are unique', new Set(VIDEOS.map(v => v.slug)).size === VIDEOS.length && new Set(VIDEOS.map(v => v.youtubeId)).size === VIDEOS.length);
none('videos: both thumbnails exist', VIDEOS.flatMap(v => [`public/videos/${v.slug}.webp`, `public/videos/${v.slug}-640.webp`]).filter(p => !exists(p)));
none('videos: chapters start at zero, in order, inside the video',
  VIDEOS.filter(v => v.chapters.length && !(v.chapters[0].t === 0 && v.chapters.every((c, i) => c.t < v.duration && (i === 0 || c.t > v.chapters[i - 1].t)))).map(v => v.slug));
none('videos: related links inside the site lead somewhere', VIDEOS.flatMap(v => v.related.filter(r => r.href.startsWith('/') && !leadsSomewhere(r.href)).map(r => `${v.slug} ${r.href}`)));

// ── books
const fragments = walk('public/books').filter(p => p.endsWith('.html'));
const expected = new Set(books.flatMap(b => b.chapters.map(c => `public/books/${b.slug}/chapters/${c.id}.html`)));
none('books: every chapter in the catalogue has its file', [...expected].filter(p => !exists(p)));
none('books: no chapter file is missing from the catalogue', fragments.filter(p => !expected.has(p)));
none('books: every cover exists', books.filter(b => b.cover && !exists('public' + b.cover.src)).map(b => b.slug));
none('books: every figure exists', fragments.flatMap(p => [...read(p).matchAll(/<img[^>]+src="([^"]+)"/g)].map(m => m[1]).filter(src => !exists('public' + src)).map(src => `${basename(p)} ${src}`)));
none('books: links between chapters lead somewhere', fragments.flatMap(p => [...read(p).matchAll(/<a\b[^>]*\shref="(\/[^"]*)"/g)].map(m => m[1]).filter(h => !leadsSomewhere(h)).map(h => `${p} ${h}`)));
none('books: no script, handler, style or script link in a fragment',
  fragments.filter(p => /<(script|style|iframe|object|embed|form)\b|<[^>]+\son[a-z]+\s*=|(?:href|src)\s*=\s*"\s*(?:javascript|data|vbscript):/i.test(read(p))));

// ── the sitemap is the public site, no more and no less
const listed = [...read('public/sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1].replace(SITE_URL, ''));
none('sitemap: every public page is listed', [...routes].filter(r => !listed.includes(r)));
none('sitemap: nothing else is', listed.filter(r => !routes.has(r)));
check('robots.txt points at it', read('public/robots.txt').includes(`${SITE_URL}/sitemap.xml`));

// ── one name, one role, one description
const index = decode(read('index.html'));
const title = `${NAME} | ${ROLE}`;
check('index.html: title and both share titles', index.split(title).length - 1 >= 3, String(index.split(title).length - 1));
check('index.html: description, both share descriptions, structured data', index.split(META_DESCRIPTION).length - 1 === 4, String(index.split(META_DESCRIPTION).length - 1));
const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(read('index.html'))[1]);
const person = ld.mainEntity ?? ld;
check('structured data: the same person', person.name === NAME && person.jobTitle === ROLE && person.sameAs?.includes(LINKEDIN_URL) && person.sameAs?.includes(GITHUB_URL), JSON.stringify({ name: person.name, job: person.jobTitle, same: person.sameAs }));
const card = plain(read('scripts/og/og.html').split('</head>')[1]);
check('share card source: the same name, role and city', [NAME, ROLE, CITY].every(s => card.includes(s)), card);

// ── the résumé: a page, a PDF, and the HTML the PDF is printed from
const html = read('scripts/resume/resume.html').split('<body>')[1];
const page = read('src/pages/Resume.tsx');
const pageText = page.replace(/\\'/g, "'").replace(/\s+/g, ' ');
const items = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => plain(m[1]));
const summary = plain(/<h2>Summary<\/h2>\s*<p>([\s\S]*?)<\/p>/.exec(html)[1]);
const skills = [...html.matchAll(/<p><b>([^<]+):<\/b>([\s\S]*?)<\/p>/g)].map(m => [plain(m[1]), plain(m[2])]);
const heads = [...html.matchAll(/<div class="row(?: sub)?">([\s\S]*?)<\/div>/g)].flatMap(m => [...m[1].matchAll(/<(b|span)[^>]*>([\s\S]*?)<\/\1>/g)].map(x => plain(x[2]))).flatMap(t => t.split(' | '));
const certs = plain(/<h2>Certifications<\/h2>\s*<p>([\s\S]*?)<\/p>/.exec(html)[1]).split(' | ');
check('résumé: the source was read', items.length > 15 && skills.length === 6 && heads.length > 20 && certs.length === 5, JSON.stringify([items.length, skills.length, heads.length, certs.length]));
none('résumé: every line of the PDF source is on the page', [summary, ...items, ...skills.flat(), ...heads, ...certs].filter(t => !pageText.includes(t)));
const pageBullets = [...page.matchAll(/bullets: \[([\s\S]*?)\n\s*\],/g)].flatMap(m => [...m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map(x => x[1].replace(/\\'/g, "'")));
none('résumé: every line of the page is in the PDF source', pageBullets.filter(b => !items.includes(b)));
check('résumé: the same number of lines in both', pageBullets.length === items.length, `${pageBullets.length} and ${items.length}`);
check('résumé: name, role and city', [NAME, ROLE, CITY].every(s => plain(html).includes(s)));
const pdf = spawnSync('pdftotext', [join(ROOT, 'public/resume.pdf'), '-'], { encoding: 'utf8' });
if (pdf.error) {
  // Said out loud: a check that did not run must not look like one that passed.
  console.log('SKIP  résumé: the PDF was not compared, because pdftotext (poppler) is not installed');
} else {
  // Without spaces or hyphens: where a line wraps at a hyphen, pdftotext drops it.
  const squash = s => s.replace(/[\s-]+/g, '');
  const text = squash(pdf.stdout);
  none('résumé: every line of the source is in the printed PDF', [summary, ...items, ...skills.flat(), ...heads, ...certs, NAME, ROLE].filter(t => !text.includes(squash(t))));
}

// ── nothing personal in what is published. A finding names the file and the
//    kind of thing, never the thing: this output ends up in logs.
const RESERVED = /@(?:[a-z0-9-]+\.)*(?:example\.(?:com|org|net|test)|[a-z0-9-]+\.(?:example|test|invalid)|evil\.com)$/i;
const kinds = [
  ['email address', t => (t.match(/[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi) ?? []).some(m => !RESERVED.test(m))],
  // The address was once stored backwards, which hid it from everything but a reader of the bundle.
  ['email address written backwards', t => /\b(?:moc|gro|ten|ude|oi|ved|em|ppa)\.[a-z0-9-]+@[a-z0-9._%+-]{2,}/i.test(t)],
  // With an address in it. The admin inbox builds one from the sender's own.
  ['mailto link', t => /mailto:[^\s"'`$<]*(?:@|%40)/i.test(t)],
  ['phone number', t => /(?<![\d.\-/])(?:\+?1[ .-]?)?\(?[2-9]\d{2}\)?[ .-]\d{3}[ .-]\d{4}(?![\d.-])|\+91[ -]?\d{5}[ -]?\d{5}|\btel:\+?\d/.test(t)],
];
if (!exists('dist/index.html')) check('privacy: there is a build to read', false, 'run npm run build first');
const published = walk('dist');
none('privacy: no source maps are published', published.filter(p => p.endsWith('.map') || (/\.(js|css)$/.test(p) && /sourceMappingURL=/.test(read(p)))));
const texts = published.filter(p => /\.(html|js|css|json|txt|xml|svg|webmanifest)$/.test(p)).map(p => [p, read(p)]);
if (!pdf.error) texts.push(['public/resume.pdf', pdf.stdout + spawnSync('pdfinfo', [join(ROOT, 'public/resume.pdf')], { encoding: 'utf8' }).stdout]);
check('privacy: the build was read', texts.length > 100, String(texts.length));
for (const [kind, found] of kinds) none(`privacy: no ${kind} in the build`, texts.filter(([, t]) => found(t)).map(([p]) => p));
none('privacy: images carry no camera, location or author data', published.filter(p => /\.(png|webp|jpe?g)$/.test(p) && /Exif\0|<x:xmpmeta|http:\/\/ns\.adobe\.com\/xap/.test(readFileSync(join(ROOT, p), 'latin1'))));

// ── no leftovers: every file the site serves is used by something
const used = [read('index.html'), read('public/robots.txt'), ...walk('src').filter(p => /\.(tsx?|json|css)$/.test(p)).map(read), ...fragments.map(read)].join('\n');
const known = new Set([...VIDEOS.flatMap(v => [`public/videos/${v.slug}.webp`, `public/videos/${v.slug}-640.webp`]), ...expected, 'public/lab/hero.webp', 'public/lab/contact.webp' /* named by view in Index.tsx */, 'public/robots.txt', 'public/sitemap.xml', 'public/favicon.ico' /* asked for by name; pages-test.mjs looks at it */]);
none('public/: every file is used', walk('public').filter(p => !known.has(p) && !used.includes(p.replace(/^public/, '')) && !/\/(\.DS_Store|Icon\r?)$/.test(p)));

done();
