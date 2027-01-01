// Runs every check against the production build. `npm run verify`.
//
// Builds, serves the build with `vite preview`, starts a headless Chrome with a
// new, empty profile, runs the suites in turn and exits non-zero if any of them
// failed. Nothing is installed: the browser is driven over the DevTools
// protocol with Node's own WebSocket (see cdp.mjs), so it needs Chrome and
// Node 22.18 or newer (the content suite imports two TypeScript files).
//
//   npm run verify                      build, serve, test
//   BASE=https://vijaysinghpuwar.com npm run verify      test a deployed site instead
//
// Run it before every push. The repository's main branch is what the live
// site serves.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, PORT, sleep } from './cdp.mjs';

const here = p => fileURLToPath(new URL(p, import.meta.url));
const children = [];
const profile = mkdtempSync(join(tmpdir(), 'about-verify-'));
const stop = () => {
  for (const c of children) { try { c.kill(); } catch { /* already gone */ } }
  try { rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* the browser is still closing */ }
};
process.on('exit', stop);
process.on('SIGINT', () => process.exit(130));

const answers = async url => { try { return (await fetch(url)).ok; } catch { return false; } };
const refuse = why => { console.error(why); process.exit(1); };

// A browser or a server left over from something else would be tested in place
// of this build, and would pass.
if (await answers(`http://127.0.0.1:${PORT}/json/version`)) refuse(`A browser is already listening on port ${PORT}. Close it, or set CDP_PORT.`);

let base = process.env.BASE;
if (!base) {
  base = 'http://localhost:4173';
  if (await answers(base)) refuse('Something is already serving port 4173. Stop it first: it may be an older build.');
  const build = spawnSync('npm', ['run', 'build'], { stdio: 'inherit' });
  if (build.status !== 0) process.exit(build.status ?? 1);
  // Vite's own file rather than `npx`: killing npx leaves the server running.
  const preview = spawn(process.execPath, [here('../../node_modules/vite/bin/vite.js'), 'preview', '--port', '4173', '--strictPort'], { stdio: 'ignore' });
  children.push(preview);
  for (let i = 0; i < 60 && !(await answers(base)); i++) await sleep(250);
  const served = await fetch(base).then(r => r.text()).catch(() => '');
  if (served !== readFileSync(here('../../dist/index.html'), 'utf8')) refuse('The page being served is not the build that was just made.');
}

const { proc } = await launch({ profile });
children.push(proc);

const suites = [
  ['content, résumé copies, catalogues, personal data', 'content-test.mjs'],
  ['editor session storage', 'session-storage-test.mjs'],
  ['the lab network, against its recorded results', 'network-test.mjs'],
  ['the figure, through everything he does', 'figure-test.mjs'],
  ['the room, desktop', 'lab-test.mjs', '1440x900'],
  ['the room, short laptop', 'lab-test.mjs', '1024x640'],
  ['the room, tablet', 'lab-test.mjs', '768x1024m'],
  ['the room, phone', 'lab-test.mjs', '375x812m'],
  ['the room, small phone', 'lab-test.mjs', '320x568m'],
  ['the room, phone on its side', 'lab-test.mjs', '812x375m'],
  ['the room, small phone on its side', 'lab-test.mjs', '667x375m'],
  ['the room, smallest phone on its side', 'lab-test.mjs', '640x360m'],
  // What is left of the screen between a phone browser's own bars.
  ['the room, phone with its bars', 'lab-test.mjs', '393x659m'],
  ['the room, small phone with its bars', 'lab-test.mjs', '360x620m'],
  ['the room, phone on its side with its bars', 'lab-test.mjs', '734x331m'],
  ['the room, large tablet upright', 'lab-test.mjs', '1032x1290m'],
  ['navigation, search, menu, scrolling, keyboard', 'site-test.mjs'],
  ['every page, project, video and book', 'pages-test.mjs'],
  ['the Spoonstill page: its film and its layers', 'spoonstill-test.mjs'],
  ['the BreachScope page: its globe, its record and its film', 'breachscope-test.mjs'],
  ['the Recap Verse page: its steps, its speaker and its video', 'recap-verse-test.mjs'],
  ['the R2Dock page: its upload, its film and its downloads', 'r2dock-test.mjs'],
  ['the TrustKart page: its races, its film and its answers', 'trustkart-test.mjs'],
  ['the OSPF lab’s page: its packets, its changes and its faults', 'ospf-test.mjs'],
  ['the iptables page: its bench, its counters and its attacks', 'iptables-test.mjs'],
  ['the WinSecKit page: its intrusion, its findings and its report', 'winseckit-test.mjs'],
  ['the Dual-ISP page: its two routers, the NAS on both, and the fix', 'dualisp-test.mjs'],
  ['DC1’s page: its eight failures, ping by ping', 'dc1-test.mjs'],
  ['TOC Extractor’s page: a book with a gap, and the same book whole', 'toc-test.mjs'],
  ['WebAudioTV’s page: one story, played five times', 'webaudio-test.mjs'],
  ['backend requests and sign-in', 'auth-test.mjs'],
  ['the reader, every chapter', 'reader-test.mjs'],
  ['layout sweep, every route at every width', 'layout-sweep.mjs'],
];

const failed = [];
for (const [title, file, ...args] of suites) {
  console.log(`\n━━ ${title}`);
  const run = spawnSync(process.execPath, [here(`./${file}`), ...args], {
    stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, BASE: base }, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
  });
  // Only the failures and the totals: a passing run is a few lines long.
  const lines = run.stdout.split('\n');
  const keep = lines.filter(l => /^(FAIL|BROKEN|\s+(overflow|spill|clipped|errors):)|passed,|clean\./.test(l));
  console.log(keep.join('\n'));
  if (run.status !== 0) failed.push(title);
}

console.log(failed.length ? `\nFAILED: ${failed.join('; ')}` : '\nAll suites passed.');
process.exit(failed.length ? 1 : 0);
