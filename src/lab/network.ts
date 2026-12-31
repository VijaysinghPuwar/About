/**
 * The DC1 lab as a network, and what happens to its traffic when part of it
 * fails. No drawing here: this file is imported by the page and by
 * scripts/verify/network-test.mjs, which holds it to the recorded drills.
 *
 * Devices, cables, gateways and the firewall's position follow
 * topology-handoff.md in the enterprise-datacenter-network-lab repository. The
 * numbers in RECORDED are from its evidence/RESULTS.md (drills F01, F02
 * and F04, run on the first firewall cabling, and F05 v3 and F03 v3, run on the
 * final design). Nothing else on the page may be called a result: any other failure is routed by the rules below and says so.
 */
import layout from './layout.json' with { type: 'json' };

export type DeviceId = string;
export type CableId = string;
export type PartId = string;

export interface Cable { id: CableId; a: DeviceId; b: DeviceId; kind: string; pts: number[][] }
export const CABLES = layout.cables as Cable[];
export const DEVICES = layout.devices as Record<DeviceId, { x: number; y: number; z: number; h: number; kind: string; rack: string }>;

/** What each device is, in the words a visitor needs. */
export const ROLE: Record<DeviceId, string> = {
  'ISP-1': 'Internet provider 1',
  'ISP-2': 'Internet provider 2, the preferred path',
  'EDGE-R1': 'Edge router, BGP to both providers',
  'FW-1': 'Firewall, four zones',
  'CORE-1': 'Core switch 1',
  'CORE-2': 'Core switch 2',
  'ACC-1': 'Rack A switch',
  'ACC-2': 'Rack B switch',
  'DMZ-SW': 'Switch for the public servers',
  'DMZ-WEB': 'Public web server',
  'DMZ-DNS': 'Public DNS server',
  'WEB-01': 'Web server, rack A',
  'APP-01': 'Application server, rack A',
  'DB-01': 'Database server, rack A',
  'WEB-02': 'Web server, rack B',
  'APP-02': 'Application server, rack B',
  'DB-02': 'Database server, rack B',
  'SVC-DNS': 'Internal DNS and DHCP',
  'SVC-MON': 'Logs and time',
  'NOC-PC': 'My management PC',
};

/*
  Five streams that the firewall policy permits. Each is a list of places the
  traffic has to visit. `core` stands for whichever core switch is the gateway
  for the stream's VLAN: the preferred one while it is up, the other after.
*/
type Stop = DeviceId | { core: 'CORE-1' | 'CORE-2' } | 'provider';
export interface Stream { id: string; name: string; stops: Stop[] }
export const STREAMS: Stream[] = [
  { id: 'public', name: 'Internet to the public website', stops: ['INET', 'provider', 'EDGE-R1', 'FW-1', 'DMZ-SW', 'DMZ-WEB'] },
  { id: 'web-app', name: 'Web server to application server', stops: ['WEB-01', 'ACC-1', { core: 'CORE-2' }, 'ACC-2', 'APP-02'] },
  { id: 'app-db', name: 'Application server to database', stops: ['APP-01', 'ACC-1', { core: 'CORE-1' }, 'ACC-1', 'FW-1', 'ACC-2', 'DB-02'] },
  { id: 'manage', name: 'Management PC to web server', stops: ['NOC-PC', 'ACC-1', { core: 'CORE-1' }, 'ACC-2', 'WEB-02'] },
  { id: 'out', name: 'Application server to the internet', stops: ['APP-02', 'ACC-2', { core: 'CORE-1' }, 'ACC-1', 'FW-1', 'EDGE-R1', 'provider', 'INET'] },
];

export interface Hop { cable: CableId; from: DeviceId; to: DeviceId }

/** Switches and cores pass each other's traffic; nothing else is a way through. */
const FABRIC = new Set(['CORE-1', 'CORE-2', 'ACC-1', 'ACC-2']);

function links(broken: ReadonlySet<PartId>) {
  const next = new Map<DeviceId, Hop[]>();
  for (const c of CABLES) {
    if (broken.has(c.id) || broken.has(c.a) || broken.has(c.b)) continue;
    for (const [from, to] of [[c.a, c.b], [c.b, c.a]]) {
      if (!next.has(from)) next.set(from, []);
      next.get(from)!.push({ cable: c.id, from, to });
    }
  }
  return next;
}

/** The shortest way between two devices without passing through a host, or null. */
function between(next: Map<DeviceId, Hop[]>, from: DeviceId, to: DeviceId): Hop[] | null {
  const seen = new Set([from]);
  let edge: { at: DeviceId; path: Hop[] }[] = [{ at: from, path: [] }];
  while (edge.length) {
    const out: typeof edge = [];
    for (const { at, path } of edge) {
      for (const hop of next.get(at) ?? []) {
        if (seen.has(hop.to)) continue;
        const p = [...path, hop];
        if (hop.to === to) return p;
        // The firewall is never a shortcut between switches: it is a stop.
        if (!FABRIC.has(hop.to)) continue;
        seen.add(hop.to);
        out.push({ at: hop.to, path: p });
      }
    }
    edge = out;
  }
  return null;
}

/** Every hop of a stream with these parts broken, or null if it cannot get through. */
export function route(stream: Stream, broken: ReadonlySet<PartId>): Hop[] | null {
  const next = links(broken);
  // Outside the building the two providers are the choice; ISP 2 is preferred.
  const way = ['ISP-2', 'ISP-1'].find(isp => between(next, 'INET', isp)?.length === 1 && between(next, isp, 'EDGE-R1')?.length === 1);
  const stops: DeviceId[] = [];
  for (const s of stream.stops) {
    if (s === 'provider') {
      if (!way) return null;
      stops.push(way);
    } else if (typeof s === 'object') {
      const up = [s.core, s.core === 'CORE-1' ? 'CORE-2' : 'CORE-1'].find(c => !broken.has(c));
      if (!up) return null;
      stops.push(up);
    } else stops.push(s);
  }
  const hops: Hop[] = [];
  for (let i = 1; i < stops.length; i++) {
    const leg = between(next, stops[i - 1], stops[i]);
    if (!leg) return null;
    hops.push(...leg);
  }
  return hops;
}

/** The failures that were tested in the lab, by the one part that was broken. */
export const RECORDED: Record<PartId, { button: string; what: string; result: string; got: number; of: number }> = {
  'CORE-1': { button: 'Core 1', what: 'Core switch 1 is off.', result: 'Core 2 took over every gateway.', got: 215, of: 250 },
  'CORE-2': { button: 'Core 2', what: 'Core switch 2 is off.', result: 'Core 1 took over. Internet traffic lost nothing.', got: 222, of: 250 },
  L5: { button: 'Provider 2', what: 'The link to provider 2 is cut.', result: 'BGP moved the traffic to provider 1.', got: 130, of: 150 },
  L11: { button: 'Rack A uplink', what: 'Rack A lost its main uplink.', result: 'Spanning tree switched to the other core.', got: 200, of: 200 },
  L9: { button: 'Core cable', what: 'One of the two core cables is out.', result: 'The other cable carried on.', got: 239, of: 240 },
};
export const DRILLS: PartId[] = ['CORE-1', 'CORE-2', 'L5', 'L11', 'L9'];

/** Named in the lab's own notes as having no backup. */
const NO_BACKUP = new Set(['FW-1', 'EDGE-R1', 'ACC-1', 'ACC-2', 'DMZ-SW']);

const isCable = (id: PartId) => /^L\d+$/.test(id);
export function partName(id: PartId): string {
  if (!isCable(id)) return id;
  const c = CABLES.find(c => c.id === id)!;
  return `${c.a === 'INET' ? 'Internet' : c.a} to ${c.b}`;
}

export interface Status { title: string; detail: string; recorded: boolean; up: number; total: number }

/** What to tell the visitor about the state they have made. */
export function status(broken: ReadonlySet<PartId>): Status {
  const total = STREAMS.length;
  const up = STREAMS.filter(s => route(s, broken)).length;
  const base = { up, total, recorded: false };
  if (!broken.size) return { ...base, title: 'Everything is up.', detail: 'Five streams of traffic, each on its normal path.' };
  const only = broken.size === 1 ? [...broken][0] : null;
  // The two core cables are a pair: pulling either is the test that was run.
  const drill = only && RECORDED[only === 'L10' ? 'L9' : only];
  if (drill) return { ...base, recorded: true, title: drill.what, detail: `${drill.result} In my lab test ${drill.got} of ${drill.of} packets arrived during the failure.` };
  const what = only
    ? isCable(only) ? `The ${partName(only)} cable is out.` : `${only} is off.`
    : `${broken.size} parts are down.`;
  if (up === total) return { ...base, title: what, detail: 'All five streams still get through. I did not record this one in the lab; this page worked out the route.' };
  const lost = total - up;
  const stopped = up === 0 ? 'Nothing gets through.' : `${lost} of ${total} streams ${lost === 1 ? 'has' : 'have'} no way through.`;
  const why = only && NO_BACKUP.has(only) ? ' It has no backup in this design, and the lab notes say so.' : '';
  return { ...base, title: what, detail: stopped + why };
}
