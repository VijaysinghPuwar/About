/*
  The bench in plain WebGL 2: the Windows host, the reader and the report board as boxes,
  the events as one small cube in many places. The shared stage holds the light and the
  shadows. The camera can go to whatever is pointed at and step back to the whole bench.
*/

import { Stage, type Look, type Vec } from '@/components/project/stage';
import { BOARD_X, BOX_VERT, DETECTIONS, EVENT_VERT, HOST, HOT, ROWS, SCAN_X, cube, furniture, rowY } from './parts';

const FURNITURE = furniture();
const BFLOATS = 10; // at(3) half(3) colour(4)

const LOOK: Look = { turn: -18, down: 21, away: 15, from: [-3.6, 0, -1.05], to: [3.72, 1.18, 1.05], reach: 4.0, under: 0.05 };

/** Where the camera goes for each thing that can be pointed at. */
const VIEWS: Record<string, Partial<Look>> = {
  all: { turn: -18, down: 21, away: 15, from: [-3.6, 0, -1.05], to: [3.72, 1.18, 1.05] },
  host: { turn: -26, down: 18, away: 11, from: [HOST[0] - 0.95, 0, -1.0], to: [HOST[0] + 1.5, 1.5, 1.0] },
  scanner: { turn: 0, down: 16, away: 9, from: [SCAN_X - 1.35, 0, -0.85], to: [SCAN_X + 1.35, 1.35, 0.85] },
  board: { turn: 16, down: 17, away: 11, from: [0.9, 0, -1.05], to: [BOARD_X + 0.7, 1.4, 1.05] },
};

export type Where = keyof typeof VIEWS;

export interface Frame { events: Float32Array; count: number; scan: number; rows: number[] }

export class Scene {
  private stage: Stage;
  private last: Frame | null = null;

  /** Throws where there is no WebGL 2. */
  constructor(canvas: HTMLCanvasElement) {
    this.stage = new Stage(canvas, LOOK, {
      box: { ...cube(), vertex: BOX_VERT, corner: [3, 3], place: [3, 3, 4], most: FURNITURE.length },
      event: { ...cube(), vertex: EVENT_VERT, corner: [3, 3], place: [3, 4, 1], most: 24 },
    });
  }

  set onLost(told: () => void) { this.stage.onLost = told; }
  get frames() { return this.stage.frames; }

  resize(width: number, height: number, ratio: number) {
    if (this.stage.resize(width, height, ratio) && this.last) this.paint(this.last);
  }

  /** Go to a thing, or step back. The light and its shadows do not move. */
  look(where: Where) { this.stage.aim(VIEWS[where]); if (this.last) this.paint(this.last); }

  /** Screen positions (CSS px) of the host, the reader and the report, for the labels. */
  marks(): { host: { x: number; y: number }; scanner: { x: number; y: number }; board: { x: number; y: number } } {
    return {
      host: this.stage.at([HOST[0] + 0.1, 1.22, 0]),
      scanner: this.stage.at([SCAN_X + 0.12, 0.84, 0]),
      board: this.stage.at([BOARD_X - 0.06, 1.16, 0]),
    };
  }

  draw(frame: Frame) { if (!this.stage.ready) return; this.last = frame; this.paint(frame); }

  destroy() { this.stage.destroy(); }

  private paint(frame: Frame) {
    const boxes = new Float32Array(FURNITURE.length * BFLOATS);
    FURNITURE.forEach((b, i) => {
      let colour = b.colour as number[];
      if (b.kind === 'scan') { const h = frame.scan; colour = [1.0, 0.355, 0.12, 0.12 + 0.75 * h]; }
      else if (b.kind === 'scanled') colour = [1.0, 0.355, 0.12, 0.3 + 0.6 * frame.scan];
      else if (b.kind?.startsWith('row')) {
        const r = Number(b.kind.slice(3)), lit = frame.rows[r] ?? 0;
        const hot = HOT[DETECTIONS[r].severity];
        const on: Vec = hot ? [1.0, 0.355, 0.12] : [0.16, 0.41, 0.78];
        const off: Vec = [0.55, 0.57, 0.62];
        colour = [off[0] + (on[0] - off[0]) * lit, off[1] + (on[1] - off[1]) * lit, off[2] + (on[2] - off[2]) * lit, 1];
      }
      boxes.set([...(b.at as Vec), ...(b.half as Vec), ...colour], i * BFLOATS);
    });
    this.stage.paint([
      { part: 'box', places: boxes, count: FURNITURE.length },
      ...(frame.count ? [{ part: 'event', places: frame.events, count: frame.count }] : []),
    ]);
  }
}

export { ROWS, rowY };
