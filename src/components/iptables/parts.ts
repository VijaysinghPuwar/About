/*
  The lab as a small bench in 3D: a Kali attacker on the left, an Ubuntu defender on
  the right, a wire between them, and the iptables gate in front of the defender.
  Packets run along the wire; with the firewall on, the ones past the limit fall at
  the gate. The machines and the gate are a handful of boxes drawn once each; the
  packets are one small cube drawn in many places.

  `packetsAt` and `readoutAt` are pure and take the clock straight, so the picture and
  the numbers are worked out from the same t and cannot disagree. The streams are the
  recorded run slowed down; the totals they climb to are the real counters.
*/

import type { Vec } from '@/components/project/stage';
import data from './recorded.json' with { type: 'json' };

export const RECORDED = data;
export type Experiment = (typeof data.experiments)[number];
export const EXPERIMENTS = data.experiments;

/**
 * Plain English for each attack, so anyone — not only a network engineer — can follow
 * what is happening and what the firewall does about it. The technical terms (SSH, ICMP,
 * the real rule) stay in the report and the source, linked from the page.
 */
export const PLAIN: Record<string, { title: string; off: string; on: string }> = {
  ssh: {
    title: 'Password guessing',
    off: 'The attacker tries one password after another and is in within seconds.',
    on: 'After two wrong tries from one address, new logins are blocked for two minutes, so the password is never guessed.',
  },
  icmp: {
    title: 'Ping flood',
    off: 'Pings arrive as fast as the wire allows and the server is swamped.',
    on: 'One ping a second is let through; the rest are dropped before they reach the server, so it stays idle.',
  },
  syn: {
    title: 'Connection flood',
    off: 'Half-finished connections pile up until the server’s table is full and it stops answering.',
    on: 'New connections are capped at a few a second, so the table never fills and the server keeps answering.',
  },
  nat: {
    title: 'Port redirect',
    off: 'Nothing is listening on the usual web port, so a visitor is turned away.',
    on: 'One rule quietly forwards web traffic to where the site really runs, so the visitor just gets the page.',
  },
};

/** The step-bar tags, in plain words (SSH brute force → “Password guessing”, and so on). */
export const NAMES = ['ssh', 'icmp', 'syn', 'nat'].map(id => PLAIN[id].title);

/* ---- where everything stands, in bench units (x runs attacker -> defender) ---- */
export const WIRE = 0.3;
export const ATTACKER: Vec = [-3.0, 0.7, 0]; // the attacker's screen
export const DEFENDER: Vec = [3.0, 0.42, 0]; // the server chassis
export const GATE_X = 1.12; // the face of the firewall appliance, where a blocked packet hits
const PATH_A = -2.55, PATH_B = 2.4; // a packet's journey, from the workstation port to the server NIC
const GATE_P = (GATE_X - PATH_A) / (PATH_B - PATH_A);

/* ---- colours (the shader lights them) ---- */
const INK: Vec = [0.1, 0.11, 0.13], DARK: Vec = [0.13, 0.14, 0.17], SCREEN: Vec = [0.06, 0.07, 0.1];
const METAL: Vec = [0.81, 0.81, 0.84], BEZEL: Vec = [0.72, 0.72, 0.75], BAY: Vec = [0.5, 0.5, 0.54];
const BLUE: Vec = [0.14, 0.32, 0.84], ORANGE: Vec = [1.0, 0.355, 0.12];
const white = (c: Vec, a = 1): [number, number, number, number] => [c[0], c[1], c[2], a];

/** One static box: centre, half-size, colour+alpha. `kind` lets a few of them change colour. */
export interface Box { at: Vec; half: Vec; colour: [number, number, number, number]; kind?: string }

/** The fixed furniture of the bench: the attacker workstation, the firewall appliance, the server, the cable. */
export function furniture(): Box[] {
  const box = (at: Vec, half: Vec, colour: Vec, a = 1, kind?: string): Box => ({ at, half, colour: white(colour, a), kind });
  const f: Box[] = [];
  const ax = ATTACKER[0], dx = DEFENDER[0];

  // ── attacker workstation: a monitor on a stand, a keyboard, a terminal on the screen
  f.push(box([ax, 0.7, 0], [0.05, 0.4, 0.56], DARK)); // monitor shell
  f.push(box([ax + 0.055, 0.72, 0], [0.012, 0.33, 0.48], SCREEN)); // the display
  f.push(box([ax + 0.07, 0.86, -0.24], [0.008, 0.015, 0.2], [0.3, 0.33, 0.4])); // a line of text
  f.push(box([ax + 0.07, 0.8, -0.3], [0.008, 0.015, 0.12], [0.3, 0.33, 0.4]));
  f.push(box([ax + 0.07, 0.6, -0.34], [0.01, 0.02, 0.03], ORANGE)); // the prompt, lit
  f.push(box([ax, 0.38, 0], [0.04, 0.14, 0.06], INK)); // stand neck
  f.push(box([ax, 0.06, 0], [0.17, 0.04, 0.2], INK)); // stand foot
  f.push(box([ax + 0.42, 0.055, 0], [0.26, 0.028, 0.4], DARK)); // keyboard deck
  f.push(box([ax + 0.42, 0.085, 0], [0.22, 0.004, 0.34], [0.2, 0.21, 0.25])); // keys
  f.push(box([ax + 0.66, 0.3, 0], [0.04, 0.03, 0.05], INK)); // the port the cable leaves from

  // ── firewall appliance inline on the cable
  const gx = 1.25;
  f.push(box([gx, 0.42, 0], [0.14, 0.2, 0.62], DARK)); // chassis
  f.push(box([gx - 0.14, 0.42, 0], [0.016, 0.18, 0.54], [0.09, 0.1, 0.12], 1, 'grille')); // its face, the cable enters here
  f.push(box([gx, 0.64, 0], [0.12, 0.022, 0.5], INK)); // a vent strip on top
  f.push(box([gx + 0.02, 0.64, 0.42], [0.04, 0.03, 0.04], ORANGE, 1, 'fwled')); // status light
  f.push(box([gx, 0.1, 0.42], [0.03, 0.1, 0.03], INK)); // feet
  f.push(box([gx, 0.1, -0.42], [0.03, 0.1, 0.03], INK));
  // the filter itself, just in front of the appliance: clear when off, orange when dropping
  f.push(box([GATE_X, 0.4, 0], [0.012, 0.22, 0.56], INK, 0.04, 'pane'));

  // ── the cable: workstation port -> appliance -> server NIC, with a connector at each end
  f.push(box([(ax + 0.66 + gx - 0.14) / 2, WIRE, 0], [(gx - 0.14 - ax - 0.66) / 2, 0.028, 0.028], INK)); // left run
  f.push(box([(gx + 0.14 + dx - 0.6) / 2, WIRE, 0], [(dx - 0.6 - gx - 0.14) / 2, 0.028, 0.028], INK)); // right run
  f.push(box([ax + 0.69, WIRE, 0], [0.03, 0.04, 0.04], [0.18, 0.19, 0.22])); // connector
  f.push(box([dx - 0.63, WIRE, 0], [0.03, 0.04, 0.04], [0.18, 0.19, 0.22]));

  // ── server: a rack chassis with a bezel, drive bays, a NIC and status lights
  f.push(box([dx, 0.42, 0], [0.6, 0.3, 0.95], METAL)); // chassis
  f.push(box([dx, 0.76, 0], [0.58, 0.03, 0.93], [0.74, 0.74, 0.77])); // a seam, so it reads as rack units
  f.push(box([dx - 0.6, 0.42, 0], [0.03, 0.28, 0.9], BEZEL)); // front bezel
  for (let k = 0; k < 6; k++) f.push(box([dx - 0.615, 0.58, -0.66 + k * 0.265], [0.016, 0.14, 0.086], BAY)); // drive bays
  f.push(box([dx - 0.62, 0.2, -0.74], [0.014, 0.03, 0.04], ORANGE)); // power light
  f.push(box([dx - 0.62, 0.2, -0.62], [0.014, 0.03, 0.04], BLUE, 0.35, 'service')); // activity light, lit when a packet lands
  f.push(box([dx - 0.6, 0.3, 0], [0.02, 0.05, 0.06], INK)); // the NIC the cable plugs into
  f.push(box([dx, 0.06, 0.66], [0.56, 0.06, 0.05], [0.7, 0.7, 0.73])); // feet rail, front
  f.push(box([dx, 0.06, -0.66], [0.56, 0.06, 0.05], [0.7, 0.7, 0.73]));

  return f;
}

/* ---- the unit cube every box and packet is built from ---- */
export function cube(): { points: Float32Array; index: Uint16Array } {
  const faces: [Vec, Vec, Vec][] = [
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
    [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  ];
  const points: number[] = [], index: number[] = [];
  faces.forEach((n, f) => {
    const [nn, u, v] = n;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)
      points.push(nn[0] + u[0] * a + v[0] * b, nn[1] + u[1] * a + v[1] * b, nn[2] + u[2] * a + v[2] * b, ...nn);
    const o = f * 4;
    index.push(o, o + 1, o + 2, o, o + 2, o + 3);
  });
  return { points: new Float32Array(points), index: new Uint16Array(index) };
}

export const BOX_VERT = `
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 iAt; layout(location = 3) in vec3 iHalf; layout(location = 4) in vec4 iColour;
uniform mat4 uView; out vec3 vAt, vNormal; out vec4 vColour; out float vEdge;
void main() { vAt = iAt + aPos * iHalf; vNormal = aNormal; vColour = iColour; vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;

export const PACKET_VERT = `
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 iAt; layout(location = 3) in vec4 iColour; layout(location = 4) in float iSize;
uniform mat4 uView; out vec3 vAt, vNormal; out vec4 vColour; out float vEdge;
void main() { vAt = iAt + aPos * iSize; vNormal = aNormal; vColour = iColour; vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;

/* ---- the packet stream ---- */
export const SLOTS = 40; // most packets on the wire at once
const FLOATS = 8; // x,y,z, r,g,b,a, size

export interface Profile { speed: number; active: number; pass: number; flood: boolean }
function profile(id: string): Profile {
  switch (id) {
    case 'ssh': return { speed: 1.15, active: 7, pass: 0.2, flood: false };
    case 'icmp': return { speed: 3.4, active: 40, pass: 0.05, flood: true };
    case 'syn': return { speed: 3.0, active: 36, pass: 0.08, flood: true };
    default: return { speed: 1.1, active: 0, pass: 1, flood: false }; // nat: handled on its own
  }
}

/** A steady wobble, so a dense stream does not look like a ruler. */
const wob = (i: number) => Math.sin(i * 12.9898) * 43758.5453;
const frac = (x: number) => x - Math.floor(x);

/**
 * Every packet on the wire at time t (0..1 across the experiment). Firewall on drops
 * the ones past the limit at the gate; off lets them all reach the service.
 */
export function packetsAt(id: string, on: boolean, t: number): { packets: Float32Array; count: number } {
  const p = profile(id), out = new Float32Array(SLOTS * FLOATS);
  let n = 0;
  if (id === 'nat') {
    // one request in, one answer back; the gate relabels it but never drops it
    const travel = 0.42, march = [[0.04, 1, BLUE], [0.5, -1, BLUE]] as const;
    for (const [start, dir, col] of march) {
      const k = (t - start) / travel;
      if (k < 0 || k > 1) continue;
      const pr = dir > 0 ? k : 1 - k, x = PATH_A + (PATH_B - PATH_A) * pr;
      out.set([x, WIRE + (frac(start) > 0.4 ? 0.055 : -0.055), 0, col[0], col[1], col[2], 1, 0.085], n++ * FLOATS);
    }
    return { packets: out, count: n };
  }
  // Packets evenly phased along the path make one continuous stream; each runs 0..1
  // and wraps. The blocked ones fall at the gate; the rest carry on into the service.
  const active = Math.min(p.active, SLOTS);
  for (let i = 0; i < active; i++) {
    const pr = frac(t * p.speed + i / active + frac(wob(i)) * 0.04);
    const blocked = on && frac(wob(i)) > p.pass;
    const z = (frac(wob(i + 7)) - 0.5) * (p.flood ? 0.22 : 0.12);
    const bob = Math.sin((pr + i) * 9) * 0.012;
    const size = p.flood ? 0.055 : 0.075;
    let x: number, y: number, a = 1, col = BLUE;
    if (blocked && pr > GATE_P) {
      const d = (pr - GATE_P) / (1 - GATE_P); // 0..1 past the gate
      x = GATE_X + 0.04 - d * 0.14;
      y = WIRE - 0.02 - d * d * 0.85; // falls
      a = Math.max(0, 1 - d * 1.1);
      col = ORANGE;
    } else {
      x = PATH_A + (PATH_B - PATH_A) * pr;
      y = WIRE + bob;
      if (pr > 0.86) a = Math.max(0, 1 - (pr - 0.86) / 0.14); // fades into the service
    }
    if (a <= 0.03) continue;
    out.set([x, y, z, col[0], col[1], col[2], a, size * (0.7 + 0.3 * a)], n * FLOATS);
    n++;
  }
  return { packets: out, count: n };
}

/** How hot the gate pane glows (0..1) and how bright the service slot is, at time t. */
export function gateAt(id: string, on: boolean, t: number): { pane: number; service: number } {
  if (id === 'nat') return { pane: 0, service: on ? Math.min(1, Math.max(0, (t - 0.28) * 6)) : 0 };
  const warm = on ? 0.35 + 0.25 * Math.sin(t * 40) * (profile(id).flood ? 1 : 0.4) : 0;
  const reach = on ? profile(id).pass : 1;
  return { pane: Math.max(0, warm), service: reach * (profile(id).flood ? 0.5 : 0.8) };
}

export interface Readout { metric: string; value: string; detail: string; good: boolean }

/**
 * One big number or word, a plain label under it, and a plain sentence — read from the
 * same clock as the packets. The winning numbers (61, 94,671, 3) are the report's and
 * climb to their real total; the rest are said in words anyone can read.
 */
export function readoutAt(id: string, on: boolean, t: number): Readout {
  const exp = EXPERIMENTS.find(e => e.id === id)!;
  const e = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); // ease to the final figure
  const count = (to: number) => Math.round(to * e).toLocaleString('en-US');
  let metric = '', value = '';
  if (on) {
    if (id === 'ssh') { metric = 'attacks blocked'; value = count(exp.on.dropped as number); }
    else if (id === 'icmp') { metric = 'pings blocked'; value = count(exp.on.dropped as number); }
    else if (id === 'syn') { metric = 'connections held'; value = String(Math.min(exp.on.capped as number, Math.round((exp.on.capped as number) * (0.4 + e)))); }
    else { metric = 'the web page'; value = e > 0.5 ? 'Loads' : 'Loading'; }
  } else {
    if (id === 'ssh') { metric = 'the password'; value = e > 0.75 ? 'Cracked' : `try ${Math.min(9, 1 + Math.floor(t * 9))}`; }
    else if (id === 'icmp') { metric = 'the server'; value = e > 0.3 ? 'Swamped' : 'Idle'; }
    else if (id === 'syn') { metric = 'the connection table'; value = e > 0.3 ? 'Filling' : 'Idle'; }
    else { metric = 'the web page'; value = 'Refused'; }
  }
  return { metric, value, detail: PLAIN[id][on ? 'on' : 'off'], good: on };
}
