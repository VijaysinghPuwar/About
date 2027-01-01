/*
  The bench in plain WebGL 2: the two machines, the wire and the gate as boxes, the
  packets as one small cube in many places. The shared stage holds the light and the
  shadows. The camera can go to whatever is pointed at and step back to the whole bench.
*/

import { Stage, type Look, type Vec } from '@/components/project/stage';
import { ATTACKER, BOX_VERT, DEFENDER, GATE_X, PACKET_VERT, SLOTS, WIRE, cube, furniture } from './parts';

const FURNITURE = furniture();
const BFLOATS = 10; // at(3) half(3) colour(4)

const LOOK: Look = { turn: -18, down: 20, away: 15, from: [-3.4, 0, -1.02], to: [3.68, 1.12, 1.02], reach: 3.9, under: 0.05 };

/** Where the camera goes for each thing that can be pointed at. */
const VIEWS: Record<string, Partial<Look>> = {
  all: { turn: -18, down: 20, away: 15, from: [-3.4, 0, -1.02], to: [3.68, 1.12, 1.02] },
  attacker: { turn: -28, down: 17, away: 11, from: [ATTACKER[0] - 0.8, 0, -1.0], to: [ATTACKER[0] + 1.5, 1.4, 1.0] },
  defender: { turn: 20, down: 17, away: 11, from: [1.15, 0, -1.05], to: [DEFENDER[0] + 0.85, 1.35, 1.05] },
  gate: { turn: 0, down: 15, away: 9, from: [GATE_X - 1.3, 0, -0.85], to: [GATE_X + 1.35, 1.35, 0.85] },
};

export type Where = keyof typeof VIEWS;

export interface Frame { packets: Float32Array; count: number; pane: number; service: number }

export class Scene {
  private stage: Stage;
  private last: Frame | null = null;

  /** Throws where there is no WebGL 2. */
  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas, LOOK, {
      box: { ...cube(), vertex: BOX_VERT, corner: [3, 3], place: [3, 3, 4], most: FURNITURE.length },
      packet: { ...cube(), vertex: PACKET_VERT, corner: [3, 3], place: [3, 4, 1], most: SLOTS },
    });
  }

  set onLost(told: () => void) { this.stage.onLost = told; }
  get frames() { return this.stage.frames; }

  resize(width: number, height: number, ratio: number) {
    if (this.stage.resize(width, height, ratio) && this.last) this.paint(this.last);
  }

  /** Go to a thing, or step back. The light and its shadows do not move. */
  look(where: Where) { this.stage.aim(VIEWS[where]); if (this.last) this.paint(this.last); }

  /** Screen positions (CSS px) of the attacker, the gate and the defender, for the labels. */
  marks(): { attacker: { x: number; y: number }; gate: { x: number; y: number }; defender: { x: number; y: number } } {
    return {
      attacker: this.stage.at([ATTACKER[0] + 0.1, 1.06, 0]),
      gate: this.stage.at([GATE_X + 0.13, 1.04, 0]),
      defender: this.stage.at([DEFENDER[0] + 0.48, 0.96, 0]),
    };
  }

  draw(frame: Frame) { if (!this.stage.ready) return; this.last = frame; this.paint(frame); }

  destroy() { this.stage.destroy(); }

  private paint(frame: Frame) {
    const boxes = new Float32Array(FURNITURE.length * BFLOATS);
    FURNITURE.forEach((b, i) => {
      let colour = b.colour as number[];
      if (b.kind === 'pane') colour = [1.0, 0.355, 0.12, 0.04 + 0.6 * frame.pane];
      else if (b.kind === 'fwled') { const h = Math.min(1, frame.pane * 2.4); colour = [0.32 + 0.68 * h, 0.13 + 0.27 * h, 0.06 + 0.08 * h, 1]; }
      else if (b.kind === 'service') colour = [0.14, 0.32, 0.84, 0.28 + 0.6 * frame.service];
      boxes.set([...(b.at as Vec), ...(b.half as Vec), ...colour], i * BFLOATS);
    });
    this.stage.paint([
      { part: 'box', places: boxes, count: FURNITURE.length },
      ...(frame.count ? [{ part: 'packet', places: frame.packets, count: frame.count }] : []),
    ]);
  }
}
