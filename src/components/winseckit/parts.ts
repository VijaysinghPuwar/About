/*
  WinSecKit as a small bench in 3D: a Windows host on the left writing to its event log,
  a reader in the middle, and a report board on the right. A six-step intrusion runs on
  the host; each step writes one telling event. With the reader on, that event is caught
  at the scanner and a row on the report lights up with its MITRE ATT&CK technique; with
  it off, the event drifts past unread and the breach goes unseen.

  `eventsAt`, `boardAt` and `readoutAt` are pure and take the clock straight, so the
  moving picture and the words are worked out from the same t and cannot disagree. The
  detections, their events and techniques are the module's own (detections.json), read
  verbatim from the repository.
*/

import type { Vec } from '@/components/project/stage';
import data from './detections.json' with { type: 'json' };

export const DETECTIONS = data.detections;
export type Detection = (typeof data.detections)[number];

/** The step-bar tags, in plain words (“Failed logon burst” → “Password guessing”, and so on). */
export const NAMES = DETECTIONS.map(d => d.step);

/* ---- where everything stands, in bench units (x runs host -> report) ---- */
export const WIRE = 0.3; // the height of the event channel
export const HOST: Vec = [-2.55, 0.72, 0]; // the host's screen
export const SCAN_X = 0.55; // the reader appliance
export const BOARD_X = 2.62; // the report board
const SCAN_FACE = SCAN_X - 0.2; // where an event meets the reader
const PATH_A = -1.72; // the host's output port, where an event joins the channel
const PATH_END = 1.74; // past the reader, where an unread event fades
/** The top of each report row, newest at the top. */
export const ROWS = 6;
export function rowY(i: number): number { return 0.9 - i * 0.12; }

/* ---- colours (the shader lights them) ---- */
const INK: Vec = [0.1, 0.11, 0.13], DARK: Vec = [0.13, 0.14, 0.17], SCREEN: Vec = [0.07, 0.12, 0.2];
const METAL: Vec = [0.81, 0.81, 0.84], BEZEL: Vec = [0.72, 0.72, 0.75], PANEL: Vec = [0.9, 0.9, 0.92];
const WINB: Vec = [0.16, 0.41, 0.78], GREY: Vec = [0.55, 0.57, 0.62];
const ORANGE: Vec = [1.0, 0.355, 0.12], AMBER: Vec = [1.0, 0.62, 0.2];
const white = (c: Vec, a = 1): [number, number, number, number] => [c[0], c[1], c[2], a];

/** Which severities read as the signal colour; a medium one stays quieter. */
export const HOT: Record<string, boolean> = { Critical: true, High: true, Medium: false };

/** One static box: centre, half-size, colour+alpha. `kind` lets a few of them change colour. */
export interface Box { at: Vec; half: Vec; colour: [number, number, number, number]; kind?: string }

/** The fixed furniture of the bench: the host and its tower, the reader, the report board, the desk, the channel. */
export function furniture(): Box[] {
  const box = (at: Vec, half: Vec, colour: Vec, a = 1, kind?: string): Box => ({ at, half, colour: white(colour, a), kind });
  const f: Box[] = [];
  const hx = HOST[0];

  // ── the desk the host sits on
  f.push(box([hx + 0.25, 0.02, 0], [1.25, 0.022, 0.7], [0.83, 0.82, 0.82])); // desktop surface

  // ── Windows host: a monitor on a stand, the four-pane mark on screen, a keyboard
  f.push(box([hx, 0.72, 0], [0.05, 0.42, 0.6], DARK)); // monitor shell
  f.push(box([hx + 0.055, 0.74, 0], [0.012, 0.35, 0.52], SCREEN)); // the display
  // the Windows four-pane mark, lit, top-left of the screen
  for (const [dy, dz] of [[0.18, -0.34], [0.18, -0.2], [0.02, -0.34], [0.02, -0.2]] as const)
    f.push(box([hx + 0.068, 0.9 + dy, dz], [0.006, 0.06, 0.055], WINB));
  // a few log lines down the screen
  for (let k = 0; k < 4; k++) f.push(box([hx + 0.068, 0.62 - k * 0.12, -0.05], [0.006, 0.014, 0.34 - k * 0.04], [0.32, 0.4, 0.52]));
  f.push(box([hx, 0.36, 0], [0.04, 0.16, 0.06], INK)); // stand neck
  f.push(box([hx, 0.07, 0], [0.18, 0.04, 0.22], INK)); // stand foot
  f.push(box([hx + 0.52, 0.07, 0], [0.26, 0.022, 0.42], [0.2, 0.21, 0.25])); // keyboard deck
  f.push(box([hx + 0.52, 0.1, 0], [0.22, 0.006, 0.36], [0.26, 0.27, 0.31])); // keys

  // ── the tower PC, beside the monitor, where the event channel leaves
  const tx = hx - 0.78;
  f.push(box([tx, 0.42, 0.34], [0.17, 0.4, 0.22], DARK)); // chassis
  f.push(box([tx - 0.17, 0.42, 0.34], [0.014, 0.37, 0.19], [0.1, 0.11, 0.13])); // front face
  f.push(box([tx - 0.185, 0.66, 0.34], [0.01, 0.03, 0.04], ORANGE)); // power light
  for (let k = 0; k < 3; k++) f.push(box([tx - 0.185, 0.5 - k * 0.1, 0.34], [0.008, 0.012, 0.12], [0.26, 0.27, 0.31])); // drive slots
  f.push(box([tx, 0.16, 0.34], [0.12, 0.012, 0.16], INK)); // vents

  // ── the event channel: tower -> reader, a thin rail with a connector each end
  f.push(box([(PATH_A + SCAN_FACE) / 2, WIRE, 0], [(SCAN_FACE - PATH_A) / 2, 0.02, 0.02], INK)); // rail
  f.push(box([PATH_A, WIRE, 0], [0.035, 0.035, 0.05], [0.18, 0.19, 0.22])); // port at the tower
  f.push(box([tx + 0.02, WIRE, 0.12], [0.16, 0.018, 0.02], INK)); // a short lead from the tower to the port

  // ── the reader (WinSecKit): a dark appliance with a lit lens and a status light
  f.push(box([SCAN_X, 0.44, 0], [0.16, 0.24, 0.5], DARK)); // chassis
  f.push(box([SCAN_X - 0.16, 0.44, 0], [0.016, 0.2, 0.42], [0.09, 0.1, 0.12])); // the face the channel meets
  f.push(box([SCAN_X - 0.175, 0.44, 0], [0.012, 0.1, 0.1], ORANGE, 0.12, 'scan')); // the lens, glows when reading
  f.push(box([SCAN_X, 0.7, 0], [0.13, 0.022, 0.4], INK)); // vent strip on top
  f.push(box([SCAN_X + 0.02, 0.7, 0.34], [0.04, 0.03, 0.04], ORANGE, 0.4, 'scanled')); // status light
  f.push(box([SCAN_X, 0.12, 0.34], [0.03, 0.1, 0.03], INK)); // feet
  f.push(box([SCAN_X, 0.12, -0.34], [0.03, 0.1, 0.03], INK));

  // ── the report board: a standing panel with six finding rows and a header
  const bx = BOARD_X;
  f.push(box([bx, 0.58, 0], [0.03, 0.52, 0.92], PANEL)); // back panel
  f.push(box([bx - 0.03, 0.58, 0], [0.012, 0.5, 0.9], [0.96, 0.96, 0.97])); // its face
  f.push(box([bx - 0.04, 1.02, 0], [0.01, 0.05, 0.9], INK)); // header bar
  f.push(box([bx, 0.2, 0.66], [0.04, 0.2, 0.03], [0.7, 0.7, 0.73])); // an easel leg
  f.push(box([bx, 0.2, -0.66], [0.04, 0.2, 0.03], [0.7, 0.7, 0.73]));
  for (let i = 0; i < ROWS; i++) {
    f.push(box([bx - 0.045, rowY(i), 0.06], [0.009, 0.045, 0.78], [0.88, 0.88, 0.9])); // the row plate
    f.push(box([bx - 0.06, rowY(i), -0.66], [0.012, 0.04, 0.07], GREY, 1, `row${i}`)); // the severity tab, lights when flagged
  }

  return f;
}

/* ---- the unit cube every box and event is built from ---- */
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

export const EVENT_VERT = `
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNormal;
layout(location = 2) in vec3 iAt; layout(location = 3) in vec4 iColour; layout(location = 4) in float iSize;
uniform mat4 uView; out vec3 vAt, vNormal; out vec4 vColour; out float vEdge;
void main() { vAt = iAt + aPos * iSize; vNormal = aNormal; vColour = iColour; vEdge = 0.0; gl_Position = uView * vec4(vAt, 1.0); }`;

/* ---- the events flowing through the channel ---- */
export const SLOTS = 24; // most event cubes on screen at once
const FLOATS = 8; // x,y,z, r,g,b,a, size

const wob = (i: number) => Math.sin(i * 12.9898) * 43758.5453;
const frac = (x: number) => x - Math.floor(x);
const smooth = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Every event cube at time t (0..1 across one detection). A steady trickle of ordinary
 * log noise runs host -> reader and fades. The one telling event for this step is amber:
 * with the reader on it is caught at the scanner and flies up to its report row; with it
 * off it drifts past, greyed, and is lost.
 */
export function eventsAt(step: number, on: boolean, t: number): { events: Float32Array; count: number } {
  const out = new Float32Array(SLOTS * FLOATS);
  let n = 0;
  // ordinary log noise: grey cubes, always running, nothing is done with them
  const NOISE = 9;
  for (let i = 0; i < NOISE; i++) {
    const pr = frac(t * 0.9 + i / NOISE + frac(wob(i)) * 0.05);
    const x = PATH_A + (PATH_END - PATH_A) * pr;
    const z = (frac(wob(i + 5)) - 0.5) * 0.12;
    const y = WIRE + Math.sin((pr + i) * 9) * 0.01;
    let a = 0.5;
    if (pr > 0.62) a = Math.max(0, 0.5 - (pr - 0.62) / 0.25); // fade past the reader
    if (a <= 0.03) continue;
    out.set([x, y, z, GREY[0], GREY[1], GREY[2], a, 0.05], n++ * FLOATS);
  }
  // the telling event for this step
  const toScan = 0.5; // reaches the reader halfway through the step
  const k = t / toScan;
  if (k <= 1) {
    const x = PATH_A + (SCAN_FACE - PATH_A) * k;
    out.set([x, WIRE, 0, AMBER[0], AMBER[1], AMBER[2], 1, 0.075], n++ * FLOATS);
  } else if (on) {
    // caught: fly up from the scanner to this step's report row
    const j = smooth(t, toScan, 0.82);
    const x = SCAN_FACE + (BOARD_X - 0.09 - SCAN_FACE) * j;
    const y = WIRE + (rowY(step) - WIRE) * j;
    const a = 1 - smooth(t, 0.82, 0.96); // fades as the row itself lights
    if (a > 0.03) out.set([x, y, -0.6, ORANGE[0], ORANGE[1], ORANGE[2], a, 0.07], n++ * FLOATS);
  } else {
    // missed: drifts past the reader, greyed, and is lost
    const j = (t - toScan) / (1 - toScan);
    const x = SCAN_FACE + (PATH_END - SCAN_FACE) * j;
    const a = Math.max(0, 1 - j * 1.1) * 0.7;
    if (a > 0.03) out.set([x, WIRE, 0, GREY[0], GREY[1], GREY[2], a, 0.07], n++ * FLOATS);
  }
  return { events: out, count: n };
}

/** How bright the reader's lens is, and how lit each of the six report rows is, at time t. */
export function boardAt(step: number, on: boolean, t: number): { scan: number; rows: number[] } {
  const rows = new Array(ROWS).fill(0).map((_, i) => {
    if (!on) return 0;
    if (i < step) return 1; // findings already made stay up
    if (i === step) return smooth(t, 0.55, 0.85); // this one lights as it lands
    return 0;
  });
  const scan = on ? 0.3 + 0.7 * smooth(t, 0.4, 0.5) * (1 - smooth(t, 0.55, 0.7)) : 0;
  return { scan, rows };
}

export interface Readout { metric: string; value: string; detail: string; good: boolean }

/**
 * One word or short figure, a plain label, and a plain sentence — read from the same
 * clock as the events. With the reader on, the step's severity and its real ATT&CK
 * technique; with it off, the breach is simply unseen.
 */
export function readoutAt(step: number, on: boolean, t: number): Readout {
  const d = DETECTIONS[step];
  if (on) {
    const caught = t > 0.55;
    return {
      value: caught ? d.severity : 'Watching',
      metric: caught ? `flagged · ${d.technique}` : `the ${d.log} log`,
      detail: d.on,
      good: true,
    };
  }
  return { value: 'Unseen', metric: 'written to the log, unread', detail: d.off, good: false };
}
