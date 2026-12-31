import rack from './rack.json' with { type: 'json' };
import recorded from './recorded.json' with { type: 'json' };

/*
  The DC1 lab as a network: which way a ping goes, with the firewall where it was at the
  time and with one thing broken. The rules are the lab's own (topology-handoff.md): which
  core leads a VLAN's spanning tree, which one is its gateway, where the firewall is plugged
  in. dc1-test.mjs holds the ways to the time to live that every recorded answer came back
  with, and to who came back at all. No drawing in here.
*/

export type Device = keyof typeof rack.devices;
export type Cable = string;
export interface Leg { cable: Cable; back: boolean }
/** First with the firewall on the cores; then on the rack switches, with fixed routes; then with routes learned from OSPF. */
export type Design = 1 | 2 | 3;
/** A device that is off, or a cable whose port is shut. */
export type Broken = Device | Cable;

export const LINKS = rack.links as { id: Cable; a: Device; b: Device }[];
/** The firewall's two cables, where they were at first and where they are now. */
export const MOVED = { first: ['L7 first', 'L26 first'], now: ['L7', 'L26'] } as const;
export const there = (cable: Cable, design: Design) => !(design === 1 ? MOVED.now : MOVED.first).some(c => c === cable);

type Switch = 'CORE-1' | 'CORE-2' | 'ACC-1' | 'ACC-2';
type Core = 'CORE-1' | 'CORE-2';
const HOME: Partial<Record<Device, [vlan: number, on: Switch]>> = {
  'NOC-PC': [10, 'ACC-1'], 'WEB-01': [20, 'ACC-1'], 'APP-01': [30, 'ACC-1'], 'DB-01': [40, 'ACC-1'],
  'WEB-02': [20, 'ACC-2'], 'APP-02': [30, 'ACC-2'], 'DB-02': [40, 'ACC-2'], 'SVC-DNS': [50, 'ACC-2'], 'SVC-MON': [50, 'ACC-2'],
};
const other = (c: Core): Core => (c === 'CORE-1' ? 'CORE-2' : 'CORE-1');
/** The core that leads a VLAN while it is up: the root of its spanning tree, and its gateway. */
const LEADS = (vlan: number): Core => (vlan === 20 || vlan === 40 ? 'CORE-2' : 'CORE-1');

/** What a ping does: the way there, the way its answer comes, and where it stops if it does. */
export interface Trip { out: Leg[]; back: Leg[] | null; stops?: Device }

export function trip(design: Design, broken: readonly Broken[], from: Device, to: Device): Trip {
  const up = (x: Broken) => !broken.includes(x);
  const leg = (a: Device, b: Device): Leg | null => {
    for (const l of LINKS) if (there(l.id, design) && up(l.id) && up(l.a) && up(l.b) && ((l.a === a && l.b === b) || (l.a === b && l.b === a))) return { cable: l.id, back: l.a !== a };
    return null;
  };
  const lead = (vlan: number): Core => (up(LEADS(vlan)) ? LEADS(vlan) : other(LEADS(vlan)));
  /** The way up a VLAN's spanning tree to the core that leads it. */
  const climb = (vlan: number, at: Switch): Switch[] => {
    const root = lead(vlan);
    if (at === root) return [at];
    if (at.startsWith('CORE') || leg(at, root)) return [at, root];
    return [at, other(root), root];
  };
  /** Along the tree from one switch to another. */
  const over = (vlan: number, a: Switch, b: Switch): Device[] => {
    const x = climb(vlan, a), y = climb(vlan, b), meet = x.find(s => y.includes(s))!;
    return [...x.slice(0, x.indexOf(meet)), ...y.slice(0, y.indexOf(meet) + 1).reverse()];
  };
  /** Where the firewall is plugged in, inside and to the databases. */
  const IN: Switch = design === 1 ? 'CORE-1' : 'ACC-1', DB: Switch = design === 1 ? 'CORE-2' : 'ACC-2';
  const provider: Device = up('L5') ? 'ISP2-R' : 'ISP1-R';
  const outside: Device[] = ['EDGE-R1', provider, 'INET-R', 'INET-SRV'];

  const way = (a: Device, b: Device): Device[] | null => {
    const x = HOME[a], y = HOME[b];
    if (a === 'INET-SRV') { const rest = way('FW-1', b); return rest && [...outside].reverse().concat(rest); }
    if (a === 'DMZ-DNS' || a === 'DMZ-WEB') { const rest = way('FW-1', b); return rest && [a, 'DMZ-SW', ...rest]; }
    if (a === 'FW-1') {
      if (b === 'INET-SRV') return ['FW-1', ...outside];
      if (b === 'DMZ-DNS' || b === 'DMZ-WEB') return ['FW-1', 'DMZ-SW', b];
      if (y![0] === 40) return up(DB) ? ['FW-1', ...over(40, DB, y![1]), b] : null;
      // With fixed routes it went on sending to Core 1 when that was off.
      if (design === 2 && !up('CORE-1')) return null;
      if (!up(IN)) return null;
      const core = lead(900);
      return ['FW-1', ...over(900, IN, core), ...over(y![0], core, y![1]).slice(1), b];
    }
    if (!x) return null;
    if (y && x[0] === y[0]) return [a, ...over(x[0], x[1], y[1]), b];
    if (x[0] === 40) { const rest = way('FW-1', b); return up(DB) && rest ? [a, ...over(40, x[1], DB), ...rest] : null; }
    const gate = lead(x[0]), first = [a, ...over(x[0], x[1], gate)];
    if (y && y[0] !== 40) return [...first, ...over(y[0], gate, y[1]).slice(1), b];
    const rest = way('FW-1', b);
    return up(IN) && rest ? [...first, ...over(900, gate, IN).slice(1), ...rest] : null;
  };
  const legs = (stops: Device[] | null) => {
    if (!stops) return null;
    const all = stops.slice(1).map((s, i) => leg(stops[i], s));
    return all.every(l => l) ? (all as Leg[]) : null;
  };
  const out = legs(way(from, to)), back = out && legs(way(to, from));
  return { out: out ?? [], back: back ?? null };
}
/** How many routers a way goes through: the cores where a packet changes VLAN, the firewall, and everything outside it. */
export function routers(way: Leg[], from: Device, to: Device): number {
  const x = HOME[from]?.[0], y = HOME[to]?.[0], stops = way.map(({ cable, back }) => { const l = LINKS.find(k => k.id === cable)!; return back ? l.a : l.b; }).slice(0, -1);
  // A core routes once: between two VLANs, or between a VLAN and the firewall's own.
  const core = x === y || (x === 40 && y === undefined) || (y === 40 && x === undefined) || (!x && !y) ? 0 : 1;
  return stops.filter(s => ['FW-1', 'EDGE-R1', 'ISP1-R', 'ISP2-R', 'INET-R'].includes(s)).length + (HOME[from] || HOME[to] ? core : 0);
}

export const NAME = (d: string) => ({ 'INET-SRV': 'the internet', '198.51.100.10': 'the public website', '10.10.10.2': 'Core 1’s management address' })[d] ?? d;
/** What each device is, in the words a visitor needs. */
export const ROLE: Record<Device, string> = {
  'INET-SRV': 'A server on the internet', 'INET-R': 'The internet, as one router', 'ISP1-R': 'Internet provider 1', 'ISP2-R': 'Internet provider 2, the one BGP prefers',
  'EDGE-R1': 'Edge router, BGP to both providers', 'FW-1': 'Firewall with four zones: inside, database, DMZ and outside',
  'CORE-1': 'Core switch 1, the gateway for everything but the web servers', 'CORE-2': 'Core switch 2, the gateway for the web servers',
  'DMZ-SW': 'Switch for the public servers', 'DMZ-WEB': 'Public web server', 'DMZ-DNS': 'Public DNS server',
  'ACC-1': 'Rack A’s switch, with a cable to each core', 'ACC-2': 'Rack B’s switch, with a cable to each core',
  'WEB-01': 'Web server', 'APP-01': 'Application server', 'DB-01': 'Database server', 'NOC-PC': 'The management computer, the only place SSH is accepted from',
  'WEB-02': 'Web server', 'APP-02': 'Application server', 'DB-02': 'Database server', 'SVC-DNS': 'Internal DNS and DHCP', 'SVC-MON': 'Logs and time',
};
export const cableName = (id: Cable) => { const { a, b } = LINKS.find(l => l.id === id)!; return `${a} to ${b}`; };
export const cablesOf = (d: Device, design: Design) => LINKS.filter(l => there(l.id, design) && (l.a === d || l.b === d));

// ── the runs, one letter to a ping

export interface Pings { id: string; from: Device; to: Device; pings: string; whole: boolean; twice: boolean; sent: number | null; got: number | null; ttl: number }
export const RUNS = recorded.runs as { id: string; after: number; streams: Pings[] }[];
export const FLOWS = recorded.flows as { id: string; from: Device; to: string; expect: 'permit' | 'deny'; got: number }[];
/** What a ping takes on the simulator's clock: about a second when it is answered, about six when it is not. */
export const TOOK = { '#': 1, '.': 6 } as const;
/** When each ping was sent, in seconds from the start, and at the end when the last one was over. */
export const times = (pings: string) => { const t = [0]; for (const c of pings) t.push(t.at(-1)! + TOOK[c as '#' | '.']); return t; };
