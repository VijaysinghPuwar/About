/*
  The network bench in plain WebGL 2: two routers, the NAS and two clients as boxes, the
  traffic as one small cube in many places. The shared stage holds the light and the shadows.
  The fix recolours the few parts that change — the gateway-claim lights, the NAS's second
  port and the cable to it — so the fault and the remediated network read at a glance. The
  camera can go to whatever is pointed at and step back to the whole bench.
*/

import { Stage, type Look, type Vec } from '@/components/project/stage';
import { BOX_VERT, NAS_X, PACKET_VERT, RA_X, RB_X, cube, furniture } from './parts';

const FURNITURE = furniture();
const BFLOATS = 10; // at(3) half(3) colour(4)
const DEVZ = -0.25;

const LOOK: Look = { turn: -12, down: 23, away: 16, from: [-3.25, 0, -0.85], to: [3.25, 1.15, 1.0], reach: 4.2, under: 0.04 };

/** Where the camera goes for each thing that can be pointed at. */
const VIEWS: Record<string, Partial<Look>> = {
  all: { turn: -12, down: 23, away: 16, from: [-3.25, 0, -0.85], to: [3.25, 1.15, 1.0] },
  routerA: { turn: -22, down: 18, away: 10, from: [RA_X - 1.25, 0, -0.95], to: [RA_X + 1.2, 1.2, 0.95] },
  routerB: { turn: 22, down: 18, away: 10, from: [RB_X - 1.2, 0, -0.95], to: [RB_X + 1.25, 1.2, 0.95] },
  nas: { turn: 0, down: 17, away: 10, from: [NAS_X - 1.3, 0, -1.0], to: [NAS_X + 1.3, 1.25, 1.0] },
};

export type Where = keyof typeof VIEWS;

export interface Frame { packets: Float32Array; count: number; fixed: boolean; pulse: number; step: number }

const ORANGE: Vec = [1.0, 0.355, 0.12], BLUE: Vec = [0.16, 0.41, 0.78];
const mix = (a: Vec, b: Vec, t: number): Vec => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export class Scene {
  private stage: Stage;
  private last: Frame | null = null;

  /** Throws where there is no WebGL 2. */
  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas, LOOK, {
      box: { ...cube(), vertex: BOX_VERT, corner: [3, 3], place: [3, 3, 4], most: FURNITURE.length },
      packet: { ...cube(), vertex: PACKET_VERT, corner: [3, 3], place: [3, 4, 1], most: 22 },
    });
  }

  set onLost(told: () => void) { this.stage.onLost = told; }
  get frames() { return this.stage.frames; }

  resize(width: number, height: number, ratio: number) {
    if (this.stage.resize(width, height, ratio) && this.last) this.paint(this.last);
  }

  /** Go to a thing, or step back. The light and its shadows do not move. */
  look(where: Where) { this.stage.aim(VIEWS[where]); if (this.last) this.paint(this.last); }

  /** Screen positions (CSS px) of the two routers and the NAS, for the labels. */
  marks(): { routerA: { x: number; y: number }; routerB: { x: number; y: number }; nas: { x: number; y: number } } {
    return {
      routerA: this.stage.at([RA_X, 0.6, DEVZ]),
      routerB: this.stage.at([RB_X, 0.6, DEVZ]),
      nas: this.stage.at([NAS_X, 0.92, DEVZ]),
    };
  }

  draw(frame: Frame) { if (!this.stage.ready) return; this.last = frame; this.paint(frame); }

  destroy() { this.stage.destroy(); }

  private paint(frame: Frame) {
    const { fixed, pulse } = frame;
    const boxes = new Float32Array(FURNITURE.length * BFLOATS);
    FURNITURE.forEach((b, i) => {
      let colour = b.colour as number[];
      if (b.kind === 'claimA' || b.kind === 'claimB') {
        // both routers claim one gateway IP (orange) until the fix gives each its own (blue)
        const on = fixed ? BLUE : ORANGE;
        const glow = 0.7 + 0.3 * (frame.step === 1 ? pulse : 0);
        colour = [on[0], on[1], on[2], glow];
      } else if (b.kind === 'nasB' || b.kind === 'cableB') {
        // the NAS's second home and its cable: the wrong-prefix orange, blue once moved
        const c = mix(ORANGE, BLUE, fixed ? 1 : 0);
        colour = [c[0], c[1], c[2], b.kind === 'cableB' ? 1 : 0.7 + 0.3 * (frame.step === 2 ? pulse : 0)];
      }
      boxes.set([...(b.at as Vec), ...(b.half as Vec), ...colour], i * BFLOATS);
    });
    this.stage.paint([
      { part: 'box', places: boxes, count: FURNITURE.length },
      ...(frame.count ? [{ part: 'packet', places: frame.packets, count: frame.count }] : []),
    ]);
  }
}
