import recorded from './recorded.json' with { type: 'json' };

/*
  The lab as its own evidence describes it: who owns which address, the table every
  router had, and the cables. `trip` passes a packet on the way a router does, by the
  longest match in the table that was recorded, so nothing here knows the answer.
*/

export type Device = 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7' | 'R8' | 'ISP' | 'PARTNER' | 'PC-A' | 'PC-B' | 'SW';
export type Build = 'first' | 'finished';
export const ROUTERS: Device[] = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8'];

/** As they were joined in the lab, port for port: 0, 1 and 2 are GigabitEthernet0/0 to 0/2, and on the switch FastEthernet0/1 to 0/4. */
export const CABLES = [
  { id: 'R1-SW', a: ['R1', 0], b: ['SW', 1] }, { id: 'R2-SW', a: ['R2', 0], b: ['SW', 2] }, { id: 'R3-SW', a: ['R3', 0], b: ['SW', 3] }, { id: 'R4-SW', a: ['R4', 0], b: ['SW', 4] },
  { id: 'R1-R2', a: ['R1', 2], b: ['R2', 2] }, { id: 'R1-ISP', a: ['R1', 1], b: ['ISP', 0] }, { id: 'R2-R5', a: ['R2', 1], b: ['R5', 0] }, { id: 'R5-R8', a: ['R5', 1], b: ['R8', 0] },
  { id: 'R5-PC-A', a: ['R5', 2], b: ['PC-A', 0] }, { id: 'R3-R6', a: ['R3', 1], b: ['R6', 0] }, { id: 'R6-PC-B', a: ['R6', 1], b: ['PC-B', 0] }, { id: 'R4-R7', a: ['R4', 1], b: ['R7', 0] },
  { id: 'R7-PARTNER', a: ['R7', 1], b: ['PARTNER', 0] },
] as const satisfies readonly { id: string; a: readonly [Device, number]; b: readonly [Device, number] }[];
export type Cable = (typeof CABLES)[number]['id'];
/** One cable, and whether the packet goes from its second end to its first. */
export interface Leg { cable: Cable; back: boolean }

const leg = (from: Device, to: Device): Leg => {
  const c = CABLES.find(({ a, b }) => (a[0] === from && b[0] === to) || (a[0] === to && b[0] === from))!;
  return { cable: c.id, back: c.a[0] !== from };
};
/** From one device to the next, and the next: `way('R6', 'R3', 'SW', 'R2')`. */
export const way = (...stops: Device[]): Leg[] => stops.slice(1).map((to, i) => leg(stops[i], to));

type Route = [to: string, kind: string, cost: number, via: string[]];
const number = (ip: string) => ip.split('.').reduce((n, b) => n * 256 + Number(b), 0);
const within = (ip: string, net: string) => { const [at, len] = net.split('/'), size = 2 ** (32 - Number(len)); return Math.floor(number(ip) / size) === Math.floor(number(at) / size); };
const long = (net: string) => Number(net.split('/')[1]);

export interface Hop { at: Device; /** The line of its table that matched, or none. */ route: string | null; kind: string; cost: number; to: Device | null; /** It had two that were as good. */ either: boolean }
export interface Trip { hops: Hop[]; legs: Leg[]; /** Which hop each leg belongs to. */ of: number[]; end: Device; result: 'arrived' | 'no route' | 'circle' }

export function trip(build: Build, from: Device, ip: string): Trip {
  const { own, routes } = recorded.builds[build] as unknown as { own: Record<string, string[]>; routes: Record<string, Route[]> };
  const owner = (address: string) => (Object.keys(own) as Device[]).find(d => own[d].some(a => a.split('/')[0] === address)) ?? null;
  const hops: Hop[] = [], legs: Leg[] = [], of: number[] = [];
  const go = (i: number, via: string) => { const l = step(hops[i].at, hops[i].to!, via); legs.push(...l); of.push(...l.map(() => i)); };
  let at = from;
  for (;;) {
    if (owner(ip) === at) return { hops, legs, of, end: at, result: 'arrived' };
    const again = hops.findIndex(h => h.at === at);
    if (again >= 0) {
      // The same router again: it goes round until its time to live is over.
      for (let n = 0; n < 2; n++) for (let i = again; i < hops.length; i++) go(i, '');
      return { hops, legs, of, end: at, result: 'circle' };
    }
    const near = own[at].filter(a => within(ip, a)).map(a => [a, 'C', 0, [ip]] as Route);
    const best = [...near, ...routes[at].filter(r => within(ip, r[0]))].sort((a, b) => long(b[0]) - long(a[0]))[0];
    const next = best ? owner(best[3][0]) : null;
    hops.push({ at, route: best?.[0] ?? null, kind: best?.[1] ?? '', cost: best?.[2] ?? 0, to: next, either: (best?.[3].length ?? 0) > 1 });
    if (!best || !next) return { hops, legs, of, end: at, result: 'no route' };
    go(hops.length - 1, best[3][0]);
    at = next;
  }
}
/** Four routers share the switch; R1 and R2 also have a cable of their own. */
const LAN: Device[] = ['R1', 'R2', 'R3', 'R4'];
const step = (from: Device, to: Device, via: string) => (LAN.includes(from) && LAN.includes(to) && !via.startsWith('10.0.12.') ? way(from, 'SW', to) : way(from, to));

/** What it keeps of the whole lab: `[name, kind]`, in each of the three states of area 2. */
export const MEMORY = recorded.memory as [string, string][][];
export const AREA1 = recorded.area1;
export const R8 = recorded.r8;

export const ENDS = [
  { id: 'PC-A', name: 'PC-A', ip: '10.1.10.10' },
  { id: 'PC-B', name: 'PC-B', ip: '10.2.10.10' },
  { id: 'R7', name: 'R7’s network', ip: '10.3.1.1' },
  { id: 'R8', name: 'R8’s network', ip: '10.4.1.1' },
  { id: 'ISP', name: 'The internet side', ip: '203.0.113.1' },
  { id: 'PARTNER', name: 'The partner', ip: '172.16.0.1' },
] as const satisfies readonly { id: Device; name: string; ip: string }[];

/** What each one is there for, from the lab's own list of devices. */
export const ROLE: Record<Device, string> = {
  R1: 'In area 0. The way out to the internet.', R2: 'Between area 0 and area 1.', R3: 'Between area 0 and area 2.', R4: 'Between area 0 and area 3.',
  R5: 'In area 1. R8 can only be reached through it.', R6: 'In area 2, with PC-B behind it.', R7: 'In area 3. The way to the partner.', R8: 'In area 4 at first, and in area 1 in the finished lab.',
  SW: 'Joins the four routers of area 0, at 100 Mb/s.', ISP: 'Stands in for the internet. It does not run OSPF.', PARTNER: 'A partner’s network. It does not run OSPF.', 'PC-A': 'A computer in area 1.', 'PC-B': 'A computer in area 2.',
};
export const NAMES = (d: Device) => (d === 'SW' ? 'Switch' : d === 'PARTNER' ? 'Partner' : d);
const PORT = (d: Device, n: number) => (d === 'SW' ? `Fa0/${n}` : d.startsWith('PC') ? 'Fa0' : `Gi0/${n}`);
/** An address of one end, and the network it is in, with the other end in it too. */
const ends = recorded.builds.finished.own as Record<string, string[]>;
const shares = (o: Device, a: string) => ends[o].some(b => within(b.split('/')[0], a));
/** R1 and R2 meet twice: on the switch with the others, and by themselves. */
const mine = (d: Device, other: Device) => ends[d]?.find(a => (LAN.every(o => shares(o, a)) ? other === 'SW' : other !== 'SW' && shares(other, a)));
const network = (a: string) => { const [ip, len] = a.split('/'), size = 2 ** (32 - Number(len)), n = Math.floor(number(ip) / size) * size; return `${[24, 16, 8, 0].map(s => Math.floor(n / 2 ** s) % 256).join('.')}/${len}`; };
/** Every cable of one device: its port, its address there, and what is at the other end. */
export const joins = (d: Device) => CABLES.filter(c => c.a[0] === d || c.b[0] === d).map(c => { const [here, there] = c.a[0] === d ? [c.a, c.b] : [c.b, c.a]; return { cable: c.id as Cable, port: PORT(d, here[1]), ip: mine(d, there[0])?.split('/')[0] ?? '', to: there[0] as Device }; }).sort((a, b) => a.port.localeCompare(b.port));
const IN: Record<Cable, string> = { 'R1-SW': 'area 0', 'R2-SW': 'area 0', 'R3-SW': 'area 0', 'R4-SW': 'area 0', 'R1-R2': 'area 0', 'R2-R5': 'area 1', 'R5-PC-A': 'area 1', 'R5-R8': 'area 4 at first, then area 1', 'R3-R6': 'area 2', 'R6-PC-B': 'area 2', 'R4-R7': 'area 3', 'R1-ISP': 'outside OSPF', 'R7-PARTNER': 'outside OSPF' };
/** What a cable joins, the network on it, and the area that is in. */
export const wire = (id: Cable) => { const { a, b } = CABLES.find(c => c.id === id)!; return { name: `${NAMES(a[0])} to ${b[0] === 'SW' ? 'the switch' : b[0] === 'PARTNER' ? 'the partner' : b[0] === 'ISP' ? 'the ISP' : b[0]}`, says: `${network(mine(a[0], b[0])!)}, ${IN[id]}` }; };
/** How many routes a router had learned from the others when the lab was finished. */
export const learned = (d: Device) => (recorded.builds.finished.routes as unknown as Record<string, Route[]>)[d].filter(r => r[1] !== 'S').length;
