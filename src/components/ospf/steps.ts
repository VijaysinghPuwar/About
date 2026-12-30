import { COST, LEADER, ONE, REACH, SMALLER, TOUR, VIEWS, type Pose, type View } from './racks.ts';
import { way, type Cable, type Device, type Leg } from './network.ts';

/*
  What is said beside the network. Every number, quoted line and command is in the
  lab's evidence folder, in the step that `proof` names; `watch` is the second of the
  course that explains it.
*/

export interface Change {
  id: string;
  title: string;
  text: string;
  /** The states it goes through, what each is called, and what the routers then said. */
  states: { name: string; big: string; words: string; pose: Pose }[];
  /** What was typed, and the state it leads to. */
  typed: { on: string; line: string; at: number }[];
  note?: string;
  /** Without one, it is how the lab is wired. */
  proof?: string;
  watch: number;
}

export const CHANGES: Change[] = [
  {
    id: 'areas', title: 'Two racks, five areas',
    text: 'The routers are grouped into areas. Each one keeps a full map of its own area, and only a list of what is in the others.',
    states: [
      { name: 'Area 0', big: 'Blue', words: 'is the backbone: four routers on one switch', pose: TOUR[0] },
      { name: 'Areas 1 to 4', big: 'Black', words: 'leads to the other four areas', pose: TOUR[1] },
      { name: 'Outside', big: 'Gray', words: 'leaves the lab, to an ISP and a partner', pose: TOUR[2] },
    ],
    typed: [], watch: 1326,
  },
  {
    id: 'leader', title: 'One router speaks for the rest',
    text: 'Four routers share the backbone switch, so they elect one to pass on the news. When R4 fails, R3 takes over. When R4 returns, R3 keeps the job.',
    states: [
      { name: 'R4 leads', big: 'R4', words: 'was elected, and R3 is its backup', pose: LEADER[0] },
      { name: 'R4 fails', big: 'R3', words: 'takes over, and R2 is the new backup', pose: LEADER[1] },
      { name: 'R4 returns', big: 'R3', words: 'stays, and R4 is one of the others', pose: LEADER[2] },
    ],
    typed: [{ on: 'R4', line: 'shutdown', at: 1 }, { on: 'R4', line: 'no shutdown', at: 2 }],
    proof: '02_dr_fail', watch: 767,
  },
  {
    id: 'cost', title: 'The faster cable wins',
    text: 'R1 reaches R2 through the switch at 100 Mb/s, or over the yellow cable at 1 Gb/s. By default both cost 1 and share the traffic. A new reference tells them apart.',
    states: [
      { name: 'Default', big: '1 and 1', words: 'through the switch, and over the yellow cable', pose: COST[0] },
      { name: 'New reference', big: '100 and 10', words: 'so the yellow cable carries all of it', pose: COST[1] },
    ],
    typed: [{ on: 'All eight', line: 'auto-cost reference-bandwidth 10000', at: 1 }],
    proof: '07_cost_refbw', watch: 1150,
  },
  {
    id: 'smaller', title: 'A dead end needs no map',
    text: 'R6 has one way out, through R3, but it kept an entry for every network it heard of. Now it keeps three: itself, R3, and “everything else is that way”.',
    states: [
      { name: 'Normal', big: '23', words: 'entries in R6’s database', pose: SMALLER[0] },
      { name: 'Stub', big: '18', words: 'without the outside networks', pose: SMALLER[1] },
      { name: 'Totally stubby', big: '3', words: 'and it still reaches all of them', pose: SMALLER[2] },
    ],
    typed: [{ on: 'R3', line: 'area 2 stub', at: 1 }, { on: 'R3', line: 'area 2 stub no-summary', at: 2 }],
    proof: '12_area2_totally_stubby', watch: 1712,
  },
  {
    id: 'one', title: 'Five routes become one',
    text: 'Five networks in area 1 begin with 10.1. R2 stops listing them one by one and announces them as a single route.',
    states: [
      { name: 'Before', big: '5', words: 'routes to them on R1', pose: ONE[0] },
      { name: 'After', big: '1', words: 'route on R1 for all of them', pose: ONE[1] },
    ],
    typed: [{ on: 'R2', line: 'area 1 range 10.1.0.0 255.255.0.0', at: 1 }],
    proof: '15_summary_r2', watch: 1935,
  },
  {
    id: 'reach', title: 'Every area has to touch area 0',
    text: 'Area 4 only touches area 1, so R8 learned nothing about the rest. A virtual link carries area 0 over area 1, as far as R5.',
    states: [
      { name: 'Cut off', big: '0', words: 'routes that R8 learned', pose: REACH[0] },
      { name: 'Virtual link', big: '16', words: 'routes that R8 learned', pose: REACH[1] },
    ],
    typed: [{ on: 'R2', line: 'area 1 virtual-link 5.5.5.5', at: 1 }, { on: 'R5', line: 'area 1 virtual-link 2.2.2.2', at: 1 }],
    note: 'Packet Tracer then sent traffic for the outside in circles, which is a fault of the simulator. The finished lab puts R8 in area 1 instead.',
    proof: '16_virtual_link', watch: 2016,
  },
];

export interface Fault {
  /** What was noticed, and the two lines that give it away. */
  seen: string;
  said: { on: Device; line: string }[];
  choices: string[];
  right: number;
  why: string;
  typed: { on: Device; line: string };
  cable: Cable;
  view: View;
  legs: Leg[];
  proof: string;
}

const A = '30_drills_a', B = '32_drills_b';
export const FAULTS: Fault[] = [
  {
    seen: 'R6 has lost R3, its only neighbor.',
    said: [{ on: 'R3', line: 'Hello 10, Dead 40, Wait 40' }, { on: 'R6', line: 'Hello 5, Dead 40, Wait 40' }],
    choices: ['The subnet mask', 'The hello timer', 'The router ID'], right: 1,
    why: 'Both ends have to say hello equally often.',
    typed: { on: 'R6', line: 'no ip ospf hello-interval' }, cable: 'R3-R6', view: VIEWS.r3r6, legs: way('R3', 'R6'), proof: A,
  },
  {
    seen: 'R7 has lost R4, its only neighbor.',
    said: [{ on: 'R4', line: 'No Hellos (Passive interface)' }, { on: 'R7', line: 'Gateway of last resort is not set' }],
    choices: ['The area number', 'The network type', 'A passive interface'], right: 2,
    why: 'A passive interface never says hello, so nobody answers.',
    typed: { on: 'R4', line: 'no passive-interface GigabitEthernet0/1' }, cable: 'R4-R7', view: VIEWS.r4r7, legs: way('R4', 'R7'), proof: B,
  },
  {
    seen: 'R4 has lost all its neighbors on the switch.',
    said: [{ on: 'R1', line: 'Internet address is 10.0.0.1/24, Area 0' }, { on: 'R4', line: 'Internet address is 10.0.0.4/25, Area 0' }],
    choices: ['The subnet mask', 'The area number', 'The hello timer'], right: 0,
    why: 'Everybody on a shared network needs the same mask.',
    typed: { on: 'R4', line: 'ip address 10.0.0.4 255.255.255.0' }, cable: 'R4-SW', view: VIEWS.r4, legs: way('SW', 'R4'), proof: A,
  },
  {
    seen: 'R3 and R6 start to pair up, then get stuck.',
    said: [{ on: 'R3', line: 'Neighbor ID 3.3.3.3, State EXSTART' }, { on: 'R6', line: 'Routing Process "ospf 1" with ID 3.3.3.3' }],
    choices: ['The network type', 'The router ID', 'A passive interface'], right: 1,
    why: 'R6 had been given R3’s ID, so each met a neighbor with its own name.',
    typed: { on: 'R6', line: 'router-id 6.6.6.6' }, cable: 'R3-R6', view: VIEWS.r3r6, legs: way('R3', 'R6'), proof: B,
  },
  {
    seen: 'R8 has lost R5, its only neighbor.',
    said: [{ on: 'R5', line: 'Internet address is 10.4.58.1/30, Area 4' }, { on: 'R8', line: 'Internet address is 10.4.58.2/30, Area 40' }],
    choices: ['The area number', 'The router ID', 'The subnet mask'], right: 0,
    why: 'Both ends of a cable have to be in the same area.',
    typed: { on: 'R8', line: 'network 10.4.0.0 0.0.255.255 area 4' }, cable: 'R5-R8', view: VIEWS.r5r8, legs: way('R5', 'R8'), proof: A,
  },
  {
    seen: 'R1 and R2 start to pair up, then get stuck.',
    said: [{ on: 'R1', line: 'Network Type BROADCAST, Cost: 10' }, { on: 'R2', line: 'Network Type POINT-TO-POINT, Cost: 10' }],
    choices: ['The hello timer', 'A passive interface', 'The network type'], right: 2,
    why: 'R1 waited for an election that R2 does not hold.',
    typed: { on: 'R1', line: 'ip ospf network point-to-point' }, cable: 'R1-R2', view: VIEWS.twoWays, legs: way('R1', 'R2'), proof: B,
  },
];

export const faultPose = ({ view, cable, legs }: Fault, fixed: boolean): Pose => ({ view, bad: fixed ? undefined : cable, dead: [], cards: null, carried: false, joined: false, streams: fixed ? [{ legs, gap: 0.9 }] : [] });
