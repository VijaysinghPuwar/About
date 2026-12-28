/**
 * The camera's views, as boxes of the room in metres. `x, y, z` is the middle
 * of the box, `w, h` how much of the room has to be in sight, `d` how far away
 * the camera stands. The page supplies the rectangle each one fills.
 */
export type View = 'hero' | 'work' | 'contact';
export type ShotName = 'hero' | 'contact' | 'work-0' | 'work-1' | 'work-2' | 'work-3';
export interface Rect { x: number; y: number; w: number; h: number }
interface Box { x: number; y: number; z: number; w: number; h: number; d: number; yaw: number; pitch: number }

const drawer = (y: number): Box => ({ x: 4.36, y: y + 0.165, z: 0.42, w: 0.92, h: 0.6, d: 2.7, yaw: -0.16, pitch: 0.1 });
export const BOXES: Record<ShotName, Box> = {
  hero: { x: -0.24, y: 1.16, z: 0.32, w: 3.5, h: 2.42, d: 6.4, yaw: 0.2, pitch: 0.1 },
  'work-0': drawer(1.64),
  'work-1': drawer(1.24),
  'work-2': drawer(0.84),
  'work-3': drawer(0.44),
  contact: { x: -2.05, y: 0.88, z: 0.3, w: 1.95, h: 1.86, d: 5, yaw: 0.12, pitch: 0.09 },
};
/** How far past their boxes the still pictures reach: sideways, and up and down. */
export const POSTER_BLEED = { x: 0.32, y: 0.14 };
