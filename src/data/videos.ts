/*
  The video catalogue.

  Hand-written from each video's own YouTube description: the summary is a
  trimmed version of it and the chapters are the timestamps posted there, so
  a chapter link lands where YouTube's own chapter marker does.

  To add a video, put a 1280×720 and a 640×360 WebP of its thumbnail in
  public/videos/, named after the slug, and add an entry here. Newest first.
  Make the thumbnail from the source artwork when there is one: the OSPF
  course's comes from its designed PNG, because YouTube is still showing an
  auto-picked frame for it.
*/

export interface VideoChapter {
  /** Seconds from the start. */
  t: number;
  title: string;
}

export interface Video {
  slug: string;
  youtubeId: string;
  title: string;
  /** Short line for the list. */
  kicker: string;
  summary: string;
  /** ISO date the video went public. */
  published: string;
  /** Length in seconds, from YouTube. */
  duration: number;
  topics: string[];
  chapters: VideoChapter[];
  related: { label: string; href: string }[];
}

/** "1:02:40" or "45:08" to seconds. */
const ts = (s: string) => s.split(':').reduce((acc, n) => acc * 60 + Number(n), 0);
const chapters = (rows: [string, string][]): VideoChapter[] =>
  rows.map(([t, title]) => ({ t: ts(t), title }));

export const CHANNEL_URL = 'https://www.youtube.com/@vijaysinghpuwar';

export const VIDEOS: Video[] = [
  {
    slug: 'resumable-uploads',
    youtubeId: 'oJ4qlC_x6K0',
    title: 'Resumable Uploads to Cloudflare R2 with Rust & Tauri | System Design',
    kicker: 'System design · Rust',
    summary:
      'An upload stops at 93% when the Wi-Fi drops. The video follows how R2Dock picks it up again after you close and reopen the app: how the file is split into parts, how uploads share slots, how saved progress is checked against what R2 received, and how recovery is tested on a local S3 server.',
    published: '2026-12-20',
    duration: 900,
    topics: ['System design', 'Multipart upload', 'Crash recovery', 'Concurrency', 'Rust', 'Tauri'],
    chapters: chapters([
      ['0:00', 'An upload stops at 93%'],
      ['0:45', 'How R2Dock displays folders in a bucket'],
      ['1:45', 'What React, Tauri and Rust each handle'],
      ['3:15', 'From a click to a Rust command'],
      ['4:25', 'How multipart uploads work'],
      ['6:30', 'Sharing eight upload slots across files'],
      ['7:45', 'Retrying requests and recovering after a crash'],
      ['9:20', 'Resuming downloads and moving files'],
      ['10:25', 'Where credentials are stored'],
      ['11:30', 'When to compress a file with FFmpeg'],
      ['12:35', 'Testing recovery on a local S3 server'],
      ['13:35', 'Trade-offs of a desktop app'],
      ['14:25', 'Finishing the upload'],
    ]),
    related: [
      { label: 'System design for beginners', href: '/videos/r2dock-system-design' },
      { label: 'Read the book', href: '/books/r2dock' },
      { label: 'Source on GitHub', href: 'https://github.com/VijaysinghPuwar/R2Dock' },
    ],
  },
  {
    slug: 'r2dock-security',
    youtubeId: 'xPSp9DzYhpQ',
    title: 'Cybersecurity for Beginners: Secure Design and Secure Coding, Explained Line by Line',
    kicker: 'Security · Beginner',
    summary:
      'Cybersecurity for beginners, by looking inside a real open-source desktop app, R2Dock, and seeing exactly how it protects you, one line of code at a time. It starts with the basics (what "secure" means, threat modeling and seven big ideas of secure design), then sixteen steps cover where a secret key lives and why it never comes back to the window, cross-site scripting and a content security policy, allowlists and input validation, path traversal and disguised file names, symbolic links and TOCTOU, logs that don\'t leak and CSV injection, HTTPS and SHA-256 fingerprints, running another program safely, limits, two-step deletes, supply chain security, testing like an attacker and honest limits. No coding experience needed, and every code panel shows a real file and line range from R2Dock 0.5.2.',
    published: '2026-11-01',
    duration: 4654,
    topics: ['Secure design', 'Threat modeling', 'XSS & CSP', 'Input validation', 'Secrets management', 'Supply chain'],
    chapters: chapters([
      ['0:00', 'Intro'],
      ['0:50', 'The basics: what secure means'],
      ['2:33', 'The basics: think like an attacker'],
      ['4:44', 'The basics: seven big ideas'],
      ['7:03', 'Step 1: The map'],
      ['10:41', 'Step 2: Where the key lives'],
      ['15:17', 'Step 3: A secret that never comes back'],
      ['18:48', 'Step 4: Keeping bad scripts out'],
      ['23:42', 'Step 5: Only the doors you need'],
      ['27:33', 'Step 6: Never trust input'],
      ['31:18', 'Step 7: File names that try to escape'],
      ['37:07', 'Step 8: Shortcuts and swap tricks'],
      ['41:58', "Step 9: Logs that don't leak"],
      ['48:27', 'Step 10: Safe roads and fingerprints'],
      ['54:15', 'Step 11: Running another program safely'],
      ['1:00:21', 'Step 12: Limits on everything'],
      ['1:03:21', 'Step 13: "Are you sure?", done properly'],
      ['1:07:01', 'Step 14: The ingredients (supply chain)'],
      ['1:11:02', 'Step 15: Testing like an attacker'],
      ['1:13:28', 'Step 16: Honest limits'],
      ['1:15:34', 'Recap: ten rules to take with you'],
    ]),
    related: [
      { label: 'Full code walkthrough', href: '/videos/inside-r2dock' },
      { label: 'System design video', href: '/videos/r2dock-system-design' },
      { label: 'Read the book', href: '/books/r2dock' },
      { label: 'Source on GitHub', href: 'https://github.com/VijaysinghPuwar/R2Dock' },
    ],
  },
  {
    slug: 'spoonstill-explained',
    youtubeId: 'JUPIuJaAxn0',
    title: 'How a Real Program Works, Line by Line: SpoonStill Explained',
    kicker: 'Deep dive · Rust + FFmpeg',
    summary:
      'A beginner-friendly tour of a real, working program: SpoonStill, a tool that turns photos and narration into a finished video with smooth camera moves, voices and subtitles. It goes through the important parts line by line, covering not just what the code does but why it was written that way: how a big program is split into parts, how video works (frames, timing, picture sizes and a Ken Burns camera move), talking to FFmpeg safely, fingerprints and caches, sound levels, computer voices and polite retries, drawing subtitles fast, hundreds of jobs at once, renames a power cut can never lose, and logs, tests and a notebook of every decision. Every code snippet on screen is shown exactly as it appears in the source.',
    published: '2026-11-01',
    duration: 12227,
    topics: ['Rust', 'FFmpeg', 'Video rendering', 'Hashing & caching', 'Concurrency', 'Testing'],
    chapters: chapters([
      ['0:00', 'A program, opened up'],
      ['4:52', 'Reading code'],
      ['18:45', 'The shape of the program'],
      ['28:14', 'Time and frames'],
      ['38:47', 'Fingerprints'],
      ['48:41', 'The size of a picture'],
      ['59:46', 'The camera move'],
      ['1:17:19', 'Describing a project'],
      ['1:27:17', 'Talking to FFmpeg'],
      ['1:38:35', 'Rendering one scene'],
      ['1:49:53', 'Sound'],
      ['1:59:31', 'Voices'],
      ['2:11:08', 'Subtitles'],
      ['2:30:30', 'Making the whole film'],
      ['2:48:59', 'Moving scenes safely'],
      ['2:58:33', 'Two front doors'],
      ['3:08:42', 'Keeping it honest'],
      ['3:18:14', 'Build your own'],
    ]),
    related: [
      { label: 'Read the book', href: '/books/spoonstill' },
      { label: 'Source on GitHub', href: 'https://github.com/VijaysinghPuwar/spoonstill' },
    ],
  },
  {
    slug: 'r2dock-system-design',
    youtubeId: '2JVQNh9Vd-o',
    title: 'R2Dock System Design, Explained Step by Step for Beginners',
    kicker: 'System design · Beginner',
    summary:
      'System design from first principles, by designing a real desktop app that moves files to Cloudflare R2 safely. Sixteen steps take it from requirements and the real limits (part sizes, the 10,000-part rule, time and memory estimates) through the trust boundary, multipart uploads and resumable downloads, a semaphore and a fair scheduler, retries with backoff and jitter, and crash-safe saves, to security, testing and trade-offs. Every tech word is explained the first time it comes up, and every code panel shows a real file and line range from R2Dock 0.5.1.',
    published: '2026-10-31',
    duration: 4815,
    topics: ['System design', 'Multipart upload', 'Concurrency', 'Retries & backoff', 'Crash recovery', 'Application security'],
    chapters: chapters([
      ['0:00', 'Intro'],
      ['0:54', 'What system design means'],
      ['2:56', 'The basics: buckets, keys and requests'],
      ['6:26', 'Step 1: What the app must do'],
      ['9:57', 'Step 2: Rules and math'],
      ['15:22', 'Step 3: The big picture'],
      ['19:59', 'Step 4: Inside the core'],
      ['22:34', 'Step 5: How the two halves talk'],
      ['27:59', 'Step 6: Where data lives'],
      ['32:54', 'Step 7: The upload'],
      ['39:18', 'Step 8: The download'],
      ['44:21', 'Step 9: Many things at once'],
      ['49:34', 'Step 10: When things go wrong'],
      ['55:26', 'Step 11: Surviving a crash'],
      ['59:56', 'Step 12: Keeping data correct'],
      ['1:04:31', 'Step 13: Security'],
      ['1:10:14', 'Step 14: An optional processing step'],
      ['1:12:41', 'Step 15: Keeping the screen fast'],
      ['1:14:32', 'Step 16: Proving it works'],
      ['1:16:57', 'Trade-offs and growing the design'],
      ['1:18:44', 'The whole design on one page'],
    ]),
    related: [
      { label: 'Full code walkthrough', href: '/videos/inside-r2dock' },
      { label: 'Read the book', href: '/books/r2dock' },
      { label: 'Source on GitHub', href: 'https://github.com/VijaysinghPuwar/R2Dock' },
    ],
  },
  {
    slug: 'ospf-course',
    youtubeId: 'Hul1ntaAMCo',
    title: 'OSPF Explained: Complete Course from Beginner to Expert',
    kicker: 'Course · Networking',
    summary:
      'OSPF from the first Hello packet to multi-area design and troubleshooting, built on one real lab in Cisco Packet Tracer 9: eight OSPF routers in five areas, plus an ISP and a partner network. Every command output on screen comes from that lab, and where Packet Tracer falls short (Type 7 LSAs, HMAC-SHA-256 key chains, BFD, route filtering) the video says so and shows real Cisco IOS syntax instead.',
    published: '2026-10-30',
    duration: 2791,
    topics: ['OSPFv2', 'OSPFv3', 'Multi-area design', 'Stub & NSSA', 'Troubleshooting', 'CCNA / CCNP'],
    chapters: chapters([
      ['0:00', 'Introduction'],
      ['1:01', 'Networking basics'],
      ['2:59', 'Dynamic routing and where OSPF fits'],
      ['5:58', 'OSPF in three steps'],
      ['7:49', 'The router ID'],
      ['9:02', 'OSPF packets'],
      ['10:14', 'Hellos and neighbor rules'],
      ['11:47', 'Neighbor states'],
      ['12:47', 'Network types and the DR'],
      ['17:07', 'The link state database'],
      ['19:10', 'Cost and best paths'],
      ['22:06', 'Areas'],
      ['23:40', 'Routes between areas'],
      ['24:50', 'External routes'],
      ['27:34', 'Two details: loopbacks and passive interfaces'],
      ['28:32', 'Stub areas'],
      ['29:55', 'Totally stubby areas'],
      ['30:39', 'NSSA'],
      ['32:15', 'Summarization'],
      ['33:36', 'Virtual links'],
      ['35:14', 'Authentication'],
      ['36:33', 'Filtering and fast convergence'],
      ['37:47', 'OSPF version 3 for IPv6'],
      ['39:18', 'Configuring OSPF step by step'],
      ['41:31', 'Troubleshooting'],
      ['45:08', 'Recap and best practices'],
    ]),
    related: [
      { label: 'Lab on GitHub', href: 'https://github.com/VijaysinghPuwar/ospf-multi-area-lab' },
    ],
  },
  {
    slug: 'inside-r2dock',
    youtubeId: 'ki4-QJ7QG8Q',
    title: 'Inside R2Dock: How It Really Works',
    kicker: 'Walkthrough · Rust',
    summary:
      'A complete technical walkthrough of R2Dock, an open-source desktop file manager for Cloudflare R2 built with Rust, Tauri 2 and React. Every code panel shows a real file and line range from R2Dock 0.5.1: the trust boundary between the web view and the Rust core, async Rust with Tokio, the multipart upload engine, crash-safe journals, FFmpeg compression and application security, ending with one file traced end to end through a real crash and resume.',
    published: '2026-10-25',
    duration: 5393,
    topics: ['Rust', 'Tokio', 'Tauri 2', 'Cloudflare R2', 'FFmpeg', 'Application security'],
    chapters: chapters([
      ['0:00', 'Intro'],
      ['0:33', 'Why R2Dock exists'],
      ['3:40', 'Architecture and technology decisions'],
      ['8:20', 'How the source code is organized'],
      ['12:38', 'Rust internals'],
      ['20:16', 'Async programming and Tokio'],
      ['24:56', 'Talking to R2'],
      ['31:43', 'The upload engine'],
      ['38:18', 'Downloads and integrity'],
      ['43:16', 'The job scheduler'],
      ['47:32', 'Persistence and crash recovery'],
      ['51:53', 'Audio compression'],
      ['58:32', 'Video compression'],
      ['1:02:40', 'Backpressure and performance'],
      ['1:05:55', 'Application security'],
      ['1:12:18', 'The frontend'],
      ['1:17:08', 'Testing and quality engineering'],
      ['1:22:05', 'One file, end to end'],
      ['1:27:06', 'Limitations and engineering lessons'],
    ]),
    related: [
      { label: 'Read the book', href: '/books/r2dock' },
      { label: 'Source on GitHub', href: 'https://github.com/VijaysinghPuwar/R2Dock' },
    ],
  },
  {
    slug: 'data-center-network',
    youtubeId: 'VVfJT8srvqo',
    title: 'Data Center Network Explained: HSRP, OSPF, BGP and an ASA Firewall',
    kicker: 'Project · Networking',
    summary:
      'How an enterprise data center network works, built, tested and broken on purpose in Cisco Packet Tracer 9. VLANs and trunks, Rapid Spanning Tree, LACP, HSRP, OSPF, dual-ISP eBGP and a four-zone ASA firewall with NAT and a DMZ, then the security policy proven with real traffic (12/12 acceptance tests) and failure drills run while traffic is flowing.',
    published: '2026-10-24',
    duration: 984,
    topics: ['HSRP', 'OSPF', 'eBGP', 'Cisco ASA', 'NAT / DMZ', 'Failure testing'],
    chapters: chapters([
      ['0:00', 'Welcome'],
      ['0:25', 'The big picture'],
      ['1:21', 'A tour from top to bottom'],
      ['2:39', 'VLANs and trunks'],
      ['3:49', 'Spanning tree and EtherChannel'],
      ['5:01', 'HSRP: a gateway that never dies'],
      ['5:56', 'OSPF: routing inside the data center'],
      ['6:55', 'BGP: two internet providers'],
      ['7:47', 'The firewall: zones and rules'],
      ['9:16', 'NAT, the DMZ and public DNS'],
      ['10:20', 'Everyday services and secure management'],
      ['11:48', 'Proving the policy with real traffic'],
      ['12:26', 'Breaking things on purpose'],
      ['14:01', 'Three lessons'],
      ['15:06', 'Limits'],
      ['15:39', 'Wrap-up'],
    ]),
    related: [
      { label: 'Lab on GitHub', href: 'https://github.com/VijaysinghPuwar/enterprise-datacenter-network-lab' },
    ],
  },
];

export const getVideo = (slug?: string) => VIDEOS.find(v => v.slug === slug);

/** 2791 → "46:31", 5393 → "1:29:53". */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
}

/** 2791 → "47 min", 5393 → "1 h 30 min". For prose, not timestamps. */
export function formatLength(seconds: number): string {
  const total = Math.round(seconds / 60);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h}\u00a0h\u00a0${m}\u00a0min` : `${m}\u00a0min`;
}

/**
 * `short` is for the three-up fact panel, where the column is about a hundred
 * pixels on a phone: "1 November 2026" broke across two lines there and three
 * on the narrowest screens, and "1 Nov 2026" does not.
 */
export function formatPublished(iso: string, month: 'long' | 'short' = 'long'): string {
  const [y, mo, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, mo - 1, d, 12)).toLocaleDateString('en-GB', {
    day: 'numeric', month, year: 'numeric', timeZone: 'UTC',
  });
}

export const thumb = (v: Video, size: 'sm' | 'lg' = 'lg') =>
  `/videos/${v.slug}${size === 'sm' ? '-640' : ''}.webp`;
