import projectsData from '@/data/projects.json';

export type PortfolioProject = (typeof projectsData)[number];

/** Every project the site shows. `src/data/projects.json` is the only source. */
export const PROJECTS: PortfolioProject[] = projectsData;

export const getProject = (id: string | undefined) => PROJECTS.find(p => p.id === id);

/** "Recap Verse" and "Manga Panels to Narrated Video", from the one title. */
export function splitTitle(title: string): { name: string; about: string } {
  const at = title.indexOf(': ');
  return at < 0 ? { name: title, about: '' } : { name: title.slice(0, at), about: title.slice(at + 2) };
}

/**
 * The four projects the résumé names, in its order, and what the home page
 * says about each. Every figure is in the project's own `keyResults`.
 */
export const FEATURED_ORDER = ['recap-verse', 'r2dock', 'breachscope', 'trustkart'];

export const FEATURED: { id: string; line: string; fact: string }[] = [
  { id: 'recap-verse', line: 'Turns manga chapters into narrated videos. I built it and run it alone.', fact: 'More than 2,700 tests run on every pull request.' },
  { id: 'r2dock', line: 'A desktop app for Cloudflare R2. Uploads resume after a crash.', fact: 'About 630 tests run on Windows, macOS and Linux.' },
  { id: 'breachscope', line: 'A live globe of threat reports from public security feeds.', fact: 'Served 20,000 requests in a local load test, with no errors.' },
  { id: 'trustkart', line: 'A full store with a virtual wallet.', fact: 'In a local test, 12 shoppers raced for the last 3 units. 3 sold, 9 were refused.' },
];

export interface Visual { src: string; w: number; h: number; alt: string }

/**
 * A real picture of the project, where there is one worth looking at. A
 * project without an entry here has no picture on its page: nothing generic
 * stands in for it.
 */
export const VISUALS: Record<string, Visual> = {
  'recap-verse': { src: '/projects/recap-verse.webp', w: 1440, h: 854, alt: 'The Recap Verse home page: “Turn a manga chapter into a narrated recap video”, beside a sample video.' },
  r2dock: { src: '/projects/r2dock.webp', w: 1440, h: 854, alt: 'R2Dock showing a bucket of files, the details of one of them, and an upload in progress.' },
  breachscope: { src: '/projects/breachscope.webp', w: 1440, h: 854, alt: 'The BreachScope globe with reported addresses marked across North America.' },
  trustkart: { src: '/projects/trustkart.webp', w: 1440, h: 854, alt: 'The TrustKart store front with a wallet balance, search and product categories.' },
  spoonstill: { src: '/projects/spoonstill/share.webp', w: 1280, h: 720, alt: 'A frame of a film made with Spoonstill: a boy holds the mast of a raft in a storm, with the subtitle “The sail tore, and the sea tossed his raft like a toy.”' },
  'ospf-multi-area-lab': { src: '/projects/ospf-multi-area-lab.webp', w: 1440, h: 854, alt: 'The lab as two cabled racks: eight routers and a switch, an ISP and a partner router, and two computers.' },
  'enterprise-datacenter-network-lab': { src: '/projects/enterprise-datacenter-network-lab.webp', w: 1440, h: 854, alt: 'The lab as four open racks with a tray of cables over them. Core switch 1 is off, and traffic goes through core switch 2.' },
  'iptables-hardening': { src: '/projects/iptables-hardening.webp', w: 1440, h: 749, alt: 'The lab as a bench: a Kali attacker on the left, an Ubuntu defender on the right, packets on the wire between them, and the iptables gate dropping a flood.' },
  'http-hardening-nmap-nse': { src: '/projects/http-hardening-nmap-nse.webp', w: 1100, h: 820, alt: 'An HTML report from the tool, with findings by severity for one target.' },
  'automating-infosec': { src: '/projects/automating-infosec.webp', w: 1440, h: 749, alt: 'The module as a bench: a Windows host on the left under a six-step intrusion, WinSecKit reading the event log in the middle, and a report on the right flagging each step with its MITRE ATT&CK technique.' },
  'dual-isp-subnet-remediation': { src: '/projects/dual-isp-subnet-remediation.webp', w: 1440, h: 749, alt: 'The home network as a bench: Router A and its Domain A client on the left, Router B and its Domain B client on the right, and NAS-01 in the middle cabled to both, with the gateway-claim lights flagging the shared address.' },
  'toc-extractor': { src: '/projects/toc-extractor.webp', w: 1440, h: 854, alt: 'A book of chapters 1 to 16, an orange card where chapter 17 is missing, and chapters 18 to 24 standing behind it.' },
  'web-audio-tv': { src: '/projects/web-audio-tv.webp', w: 1440, h: 854, alt: 'A story as tape: a reel of what is in storage, a ticket with 11 minutes left, a loop that is already on the phone, and the app playing it.' },
  'rapid-pvst-campus-lab': { src: '/projects/rapid-pvst-campus-lab.webp', w: 767, h: 609, alt: 'The campus topology in Packet Tracer, with a rogue switch on a blocked port.' },
  'cs601c-computational-statistics': { src: '/projects/cs601c-computational-statistics.webp', w: 1440, h: 900, alt: 'The published report, open at its executive summary.' },
};
