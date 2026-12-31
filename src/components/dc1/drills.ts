import { RUNS, times, trip, type Broken, type Design, type Device, type Pings, type Trip } from './network.ts';

/*
  The eight runs in the order they were made, and what is said about each. The numbers
  come from the recording; the words are held to it by dc1-test.mjs.
*/

export interface Row extends Pings { /** When each ping was sent, and when the last was over, in the simulator's seconds. */ at: number[]; before: Trip; after: Trip }
export interface Drill {
  id: string; design: Design; broken: Broken;
  /** On its button, over its picture, and what came of it. */
  short: string; title: string; text: string;
  /** Pings lost and sent, or what is said instead where a count would not be true. */
  lost: number; sent: number; instead?: string;
  /** When the fault was made, and how long the run is, in the simulator's seconds. */
  fault: number; long: number; rows: Row[];
}

const WORDS: Pick<Drill, 'id' | 'design' | 'broken' | 'short' | 'title' | 'text' | 'instead'>[] = [
  { id: 'F01', design: 1, broken: 'L9', short: 'Core cable', title: 'One of the two core cables goes down', text: 'The other one carries on. The only ping that was lost had been sent before the cable went down.' },
  { id: 'F02', design: 1, broken: 'L11', short: 'Rack A uplink', title: 'Rack A loses its first uplink', text: 'Its switch goes over to the cable to the other core. Nothing is lost.' },
  { id: 'F03', design: 1, broken: 'CORE-2', short: 'Core 2 off', title: 'Core 2 loses power', text: 'Core 1 takes over in five or six pings, but not for the database. The firewall’s only cable to it was plugged into Core 2.', instead: 'Database lost' },
  { id: 'F04', design: 1, broken: 'L5', short: 'Provider 2 down', title: 'The link to provider 2 goes down', text: 'The edge router moves to provider 1. Each ping stream to the internet loses ten, and the one inside loses none.' },
  { id: 'F03_v2', design: 2, broken: 'CORE-2', short: 'Core 2 off', title: 'Core 2 loses power again', text: 'Now the database comes back like the rest, after five lost pings. The stream to the internet loses none.' },
  { id: 'F05_v2', design: 2, broken: 'CORE-1', short: 'Core 1 off', title: 'Core 1 loses power', text: 'The firewall keeps sending to the switch that is off. The database and the internet stay lost, and some pings are answered twice, so this run is not counted.', instead: 'Not counted' },
  { id: 'F05_v3', design: 3, broken: 'CORE-1', short: 'Core 1 off', title: 'Core 1 loses power again', text: 'Core 2 takes over every gateway, and the firewall follows. Every stream loses seven pings and comes back.' },
  { id: 'F03_v3', design: 3, broken: 'CORE-2', short: 'Core 2 off', title: 'Core 2 loses power, one last time', text: 'Every stream inside loses six to eight pings and comes back. The one to the internet loses none.' },
];

export const DRILLS: Drill[] = WORDS.map(w => {
  const run = RUNS.find(r => r.id === w.id)!;
  const rows = run.streams.map(s => ({ ...s, at: times(s.pings), before: trip(w.design, [], s.from, s.to), after: trip(w.design, [w.broken], s.from, s.to) }));
  const whole = rows.filter(r => r.whole);
  return { ...w, rows, fault: run.after, long: Math.max(...rows.map(r => r.at.at(-1)!)), lost: whole.reduce((n, r) => n + r.sent! - r.got!, 0), sent: whole.reduce((n, r) => n + r.sent!, 0) };
});

/** The three designs, and what was changed to get to each. */
export const DESIGNS: { design: Design; name: string; text: string }[] = [
  { design: 1, name: 'First design', text: 'The firewall is plugged into the core switches.' },
  { design: 2, name: 'Firewall moved', text: 'Its cables go to the rack switches instead.' },
  { design: 3, name: 'Final design', text: 'It learns its way from OSPF.' },
];

/** Which ping of a row is on its way at a time, or the last one once it is over. */
export const now = (row: Row, t: number) => { let i = 0; while (i < row.pings.length - 1 && row.at[i + 1] <= t) i++; return i; };
/** Whether the ping on its way then is answered; nothing once the row is over. */
export const answered = (row: Row, t: number): boolean | null => (t >= row.at.at(-1)! ? null : row.pings[now(row, t)] === '#');
/** What stands at the end of a row at a time: how many of its pings have been lost so far. One that was answered twice cannot be counted. */
export const tried = (row: Row, t: number) => (row.twice && t >= row.at.at(-1)! ? 'twice' : String([...row.pings].filter((c, i) => c === '.' && row.at[i + 1] <= t + 1e-6).length));
/** The way a row's pings take at a time. */
export const way = (row: Row, drill: Drill, t: number): Trip => (t < drill.fault ? row.before : row.after);
/** Everything a row's pings go through at a time. */
export const through = (row: Row, drill: Drill, t: number): { devices: Device[]; cables: string[] } => {
  const legs = [way(row, drill, t), row.before].find(w => w.back)!.out;
  return { devices: [row.from, row.to], cables: legs.map(l => l.cable) };
};
