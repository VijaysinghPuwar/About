/*
  The home network as a small bench in 3D: Router A on the left with its Domain A client,
  Router B on the right with its Domain B client, and NAS-01 in the middle cabled to both.
  Five checks run over it. With the fix off you see the fault — two routers claiming one
  gateway IP, the NAS homed twice in one /24; with it on you see the remediated network —
  Router B moved to its own prefix, the NAS split, one gateway per segment.

  `packetsAt`, `stateAt` and `readoutAt` are pure and take the clock straight, so the moving
  picture and the words are worked out from the same t and cannot disagree. Every address,
  MAC and count is the assessment's own (checks.json), read from the repository's README,
  findings and validation notes.
*/

import type { Vec } from '@/components/project/stage';
import data from './checks.json' with { type: 'json' };

export const CHECKS = data.checks;
export type Check = (typeof data.checks)[number];

/** The step-bar tags, in plain words. */
export const NAMES = CHECKS.map(c => c.step);

/* ---- where everything stands, in bench units (x runs Router A -> Router B) ---- */
export const WIRE = 0.2; // the height packets travel at
export const RA_X = -2.45, RB_X = 2.45; // the two routers
export const NAS_X = 0; // the NAS, between them
const DEVZ = -0.25; // routers and NAS sit back; clients sit forward
const CLIENTZ = 0.64;
const NAS_PORT = 0.28; // x of the NAS network ports, left and right of centre
export const CA_X = RA_X, CB_X = RB_X; // clients are in front of their routers

/* ---- colours (the shader lights the solid ones) ---- */
const INK: Vec = [0.1, 0.11, 0.13], DARK: Vec = [0.14, 0.15, 0.18], SCREEN: Vec = [0.07, 0.12, 0.2];
const METAL: Vec = [0.8, 0.8, 0.83], PANEL: Vec = [0.9, 0.9, 0.92], GREY: Vec = [0.55, 0.57, 0.62];
const BLUE: Vec = [0.16, 0.41, 0.78]; // Domain A, the MAC that stays (cable-work blue)
const YELLOW: Vec = [0.86, 0.66, 0.16]; // Domain B (study core 2)
const ORANGE: Vec = [1.0, 0.355, 0.12]; // the signal: the conflict, the second MAC
const white = (c: Vec, a = 1): [number, number, number, number] => [c[0], c[1], c[2], a];

/** One static box: centre, half-size, colour+alpha. `kind` lets a few change colour with the fix. */
export interface Box { at: Vec; half: Vec; colour: [number, number, number, number]; kind?: string }

/** The fixed furniture of the bench: two routers, the NAS, two clients, the cables, the desk. */
export function furniture(): Box[] {
  const box = (at: Vec, half: Vec, colour: Vec, a = 1, kind?: string): Box => ({ at, half, colour: white(colour, a), kind });
  const f: Box[] = [];

  // ── the desk everything stands on
  f.push(box([0, 0.02, 0.12], [3.25, 0.022, 0.95], [0.83, 0.82, 0.82]));

  // ── a router: a flat wide body, two antennas, a row of port lights, a claim light
  const router = (x: number, claim: string, flip: number) => {
    f.push(box([x, 0.16, DEVZ], [0.52, 0.075, 0.32], DARK)); // body
    f.push(box([x, 0.095, DEVZ + 0.3], [0.46, 0.006, 0.02], INK)); // front lip
    for (let k = -1; k <= 1; k++) f.push(box([x + k * 0.16, 0.12, DEVZ + 0.31], [0.015, 0.018, 0.006], [0.25, 0.55, 0.35])); // port lights (link up)
    f.push(box([x - 0.34, 0.33, DEVZ - 0.22], [0.012, 0.16, 0.012], INK)); // antenna
    f.push(box([x + 0.34, 0.33, DEVZ - 0.22], [0.012, 0.16, 0.012], INK));
    f.push(box([x + flip * 0.4, 0.17, DEVZ + 0.2], [0.03, 0.03, 0.03], ORANGE, 1, claim)); // the gateway-claim light
  };
  router(RA_X, 'claimA', 1);
  router(RB_X, 'claimB', -1);

  // ── NAS-01: an upright two-bay box with a front light and two network ports
  const nx = NAS_X;
  f.push(box([nx, 0.42, DEVZ], [0.24, 0.34, 0.3], DARK)); // chassis
  f.push(box([nx - 0.24, 0.42, DEVZ], [0.016, 0.3, 0.26], [0.1, 0.11, 0.13])); // front face
  for (let k = 0; k < 2; k++) f.push(box([nx - 0.255, 0.54 - k * 0.22, DEVZ], [0.012, 0.09, 0.2], [0.22, 0.23, 0.27])); // drive bays
  f.push(box([nx - 0.265, 0.7, DEVZ - 0.18], [0.01, 0.025, 0.025], [0.25, 0.55, 0.35])); // power light
  f.push(box([nx - 0.18, 0.12, DEVZ + NAS_PORT], [0.04, 0.03, 0.03], BLUE, 1, 'nasA')); // eth0 -> Domain A
  f.push(box([nx + 0.18, 0.12, DEVZ + NAS_PORT], [0.04, 0.03, 0.03], ORANGE, 1, 'nasB')); // eth1 -> Domain B

  // ── a client on each side: a small monitor on a stand, its lit screen facing the viewer
  const client = (x: number, glow: Vec) => {
    f.push(box([x, 0.46, CLIENTZ], [0.3, 0.2, 0.035], DARK)); // monitor shell
    f.push(box([x, 0.46, CLIENTZ + 0.037], [0.25, 0.155, 0.006], SCREEN)); // the display, on the front face
    f.push(box([x, 0.46, CLIENTZ + 0.044], [0.2, 0.12, 0.004], glow)); // the lit screen, in the domain's colour
    f.push(box([x, 0.26, CLIENTZ], [0.028, 0.1, 0.045], INK)); // neck
    f.push(box([x, 0.14, CLIENTZ], [0.15, 0.03, 0.13], INK)); // foot
  };
  client(CA_X, [0.28, 0.5, 0.85]); // Domain A, blue
  client(CB_X, [0.9, 0.72, 0.3]); // Domain B, yellow

  // ── the cables (axis-aligned): client -> router, and router -> NAS
  const cableZ = (x: number, z0: number, z1: number, c: Vec) => f.push(box([x, 0.085, (z0 + z1) / 2], [0.015, 0.006, Math.abs(z1 - z0) / 2], c));
  const cableX = (x0: number, x1: number, z: number, c: Vec, kind?: string) => f.push(box([(x0 + x1) / 2, 0.085, z], [Math.abs(x1 - x0) / 2, 0.006, 0.015], c, 1, kind));
  cableZ(CA_X, CLIENTZ - 0.16, DEVZ + 0.32, BLUE); // client A -> router A
  cableZ(CB_X, CLIENTZ - 0.16, DEVZ + 0.32, YELLOW); // client B -> router B
  cableX(RA_X + 0.5, NAS_X - 0.24, DEVZ, BLUE); // router A -> NAS eth0
  cableX(RB_X - 0.5, NAS_X + 0.24, DEVZ, ORANGE, 'cableB'); // router B -> NAS eth1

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
  faces.forEach((n, fi) => {
    const [nn, u, v] = n;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const)
      points.push(nn[0] + u[0] * a + v[0] * b, nn[1] + u[1] * a + v[1] * b, nn[2] + u[2] * a + v[2] * b, ...nn);
    const o = fi * 4;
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

/* ---- the packets moving on the wires ---- */
export const SLOTS = 22; // most packet cubes on screen at once
const FLOATS = 8; // x,y,z, r,g,b,a, size

const wob = (i: number) => Math.sin(i * 12.9898) * 43758.5453;
const frac = (x: number) => x - Math.floor(x);
const smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const lerp = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// the endpoints packets travel between
const CA: Vec = [CA_X, WIRE, CLIENTZ - 0.16], RA: Vec = [RA_X, WIRE, DEVZ + 0.3];
const CB: Vec = [CB_X, WIRE, CLIENTZ - 0.16], RB: Vec = [RB_X, WIRE, DEVZ + 0.3];
const NA: Vec = [NAS_X - 0.24, WIRE, DEVZ], NB: Vec = [NAS_X + 0.24, WIRE, DEVZ];
const RAN: Vec = [RA_X + 0.5, WIRE, DEVZ], RBN: Vec = [RB_X - 0.5, WIRE, DEVZ];

/**
 * Every packet cube at time t (0..1 across one check). A steady trickle of ordinary traffic
 * runs on the wires throughout. On top of it, the check for this step animates: the gateway
 * probe returns one MAC or two, the NAS answers on one port or both, and the negative test
 * toward Domain B fades to nothing. `fixed` is the remediated network; off is the fault.
 */
export function packetsAt(step: number, fixed: boolean, t: number): { packets: Float32Array; count: number } {
  const out = new Float32Array(SLOTS * FLOATS);
  let n = 0;
  const put = (p: Vec, c: Vec, a: number, size = 0.05) => { if (a > 0.03 && n < SLOTS) out.set([p[0], p[1], p[2], c[0], c[1], c[2], a, size], n++ * FLOATS); };

  // ordinary traffic on the four cables, always running
  const legs: [Vec, Vec, Vec][] = [[CA, RA, BLUE], [RA, NA, BLUE], [RB, NB, YELLOW], [CB, RB, YELLOW]];
  legs.forEach(([a, b, c], li) => {
    for (let i = 0; i < 2; i++) {
      const pr = frac(t * 0.8 + i * 0.5 + frac(wob(li * 3 + i)) * 0.4);
      put(lerp(a, b, pr), GREY, 0.45, 0.038);
    }
  });

  // the telling exchange for this check
  const macB: Vec = fixed ? BLUE : ORANGE; // the second router's reply: the conflict, resolved once moved
  const go = smooth(t, 0.08, 0.46), back = smooth(t, 0.5, 0.9); // request out, reply home

  if (step === 0) {
    // two scans sweep out from each client; they bring back different-sized lists
    for (let i = 0; i < 3; i++) { put(lerp(CA, RA, frac(go + i * 0.16)), BLUE, 0.9, 0.055); }
    for (let i = 0; i < (fixed ? 3 : 4); i++) { put(lerp(CB, RB, frac(go + i * 0.16)), fixed ? YELLOW : ORANGE, 0.9, 0.055); }
  } else if (step === 1) {
    // "who has 192.168.0.1?" from both sides: one MAC comes back on A, another on B
    put(lerp(CA, RA, go), BLUE, 0.6, 0.05); put(lerp(RA, CA, back), BLUE, 1, 0.07);
    put(lerp(CB, RB, go), macB, 0.6, 0.05); put(lerp(RB, CB, back), macB, 1, 0.07);
  } else if (step === 2) {
    // the NAS answers out of both ports; eth1 is the wrong-door reply until it is moved
    put(lerp([NAS_X, WIRE, DEVZ], NA, go), BLUE, 1, 0.065); put(lerp(NA, RAN, back), BLUE, 0.9, 0.06);
    put(lerp([NAS_X, WIRE, DEVZ], NB, go), macB, 1, 0.065); put(lerp(NB, RBN, back), macB, 0.9, 0.06);
  } else if (step === 3) {
    // the renumber: a reconfigure pulse settles Router B's side onto its new prefix
    const j = frac(t * 0.9);
    put(lerp(RB, NB, j), macB, 1, 0.07); put(lerp(NB, RB, frac(j + 0.5)), macB, 0.8, 0.06);
  } else {
    // re-check: Domain A validates clean; a probe toward Domain B gets no answer and fades
    for (let i = 0; i < 3; i++) put(lerp(CA, RA, frac(go + i * 0.2)), BLUE, 0.9, 0.055);
    const j = smooth(t, 0.2, 0.6);
    const probe = lerp(RB, NB, j); // reaches toward the far side
    put(probe, GREY, Math.max(0, 0.9 - smooth(t, 0.55, 0.85)), 0.06); // then fades: unreachable
  }
  return { packets: out, count: n };
}

/** How the fix recolours the changing parts, and how bright the active exchange glows, at time t. */
export function stateAt(step: number, fixed: boolean, t: number): { fixed: boolean; pulse: number; step: number } {
  return { fixed, pulse: smooth(t, 0.1, 0.5) * (1 - smooth(t, 0.6, 0.95)), step };
}

export interface Readout { metric: string; value: string; detail: string; good: boolean }

/** One short figure, a plain label and a plain sentence — read from the same clock. */
export function readoutAt(step: number, fixed: boolean, _t: number): Readout {
  const c = CHECKS[step];
  const side = fixed ? c.after : c.before;
  return { value: side.value, metric: side.metric, detail: side.detail, good: fixed };
}
