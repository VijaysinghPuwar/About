/**
 * The room, drawn. Loaded on its own after the page has painted, and only by
 * the home page.
 *
 * The room is a plain shell of about five thousand triangles. What it looks
 * like, down to the pins in a socket, was modelled apart and baked onto it
 * with its light, so it costs one texture lookup per pixel and one draw; only
 * the figure and the cables are lit. The camera takes
 * no fixed position: each view is a box of the room (metres) and the page says
 * which rectangle of the screen that box should fill, so CSS decides the
 * layout and the drawing follows it at every width.
 */
import {
  AnimationMixer, Box2, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, DynamicDrawUsage, Euler, Frustum, Group,
  HemisphereLight, InstancedMesh, LoopOnce, LoopRepeat, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, NoToneMapping, Object3D,
  PerspectiveCamera, PlaneGeometry, Quaternion, Ray, Raycaster, Scene, ShaderMaterial, SRGBColorSpace, TextureLoader, Vector2, Vector3,
  Box3, Texture, WebGLRenderer, type AnimationAction, type Material,
} from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import layout from './layout.json';
import { CABLES, DEVICES, STREAMS, route, type PartId } from './network';
import { BOXES, type Rect, type ShotName, type View } from './views';

const F = layout.front;
const ORANGE = 0xff5a1f;
const CABLE_COLOUR: Record<string, number> = { core1: 0x2458d6, core2: 0xe2a817, peer: 0x1f8a78, fw: 0x4c7a5e, host: 0xe4e5e1, wan: 0x5a5f63 };

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);
/** Move towards a target at a rate that does not depend on the frame rate. */
const damp = (a: number, b: number, k: number, dt: number) => mix(a, b, 1 - Math.exp(-k * dt));

export interface Shot { from: ShotName; to: ShotName; t: number }
export type Picked = PartId | 'me' | null;

export interface LabOptions {
  canvas: HTMLCanvasElement;
  /** Tags that name what is broken are placed in here, over the drawing. */
  tags: HTMLElement;
  /** Nothing moves by itself: one frame per change. */
  still: boolean;
  screens: string[];
  onLost(): void;
}

/** Where the providers' feeds start to fade, and where they are gone. */
const FEED = [2.4, 2.74];
const feed = (y: number) => 1 - ease(clamp((y - FEED[0]) / (FEED[1] - FEED[0])));

/* ── Cables ── */

const SIDES = 8;
/** One mesh for all of them: where they are, which way they face, whose they are. */
class Loom {
  readonly geometry = new BufferGeometry();
  readonly pos: BufferAttribute;
  readonly nor: BufferAttribute;
  constructor(cables: Cable[]) {
    const n = cables.reduce((t, c) => t + c.rings * SIDES, 0), idx: number[] = [], who = new Float32Array(n), shade = new Float32Array(n).fill(1);
    this.pos = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
    this.nor = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
    let at = 0;
    cables.forEach((c, k) => {
      for (let i = 0; i < c.rings - 1; i++) for (let j = 0; j < SIDES; j++) {
        const a = at + i * SIDES + j, b = at + i * SIDES + ((j + 1) % SIDES), d = a + SIDES, e = b + SIDES;
        idx.push(a, b, d, b, e, d);
      }
      who.fill(k, at, at + c.rings * SIDES);
      c.join(this, at);
      // The two feeds leave through the ceiling. They fade there, so they never
      // run up behind the words at the top of the page.
      if (c.feeds) for (let i = 0; i < c.rings * SIDES; i++) shade[at + i] = feed(this.pos.getY(at + i));
      at += c.rings * SIDES;
    });
    this.geometry.setAttribute('position', this.pos);
    this.geometry.setAttribute('normal', this.nor);
    this.geometry.setAttribute('who', new BufferAttribute(who, 1));
    this.geometry.setAttribute('shade', new BufferAttribute(shade, 1));
    this.geometry.setIndex(idx);
  }
  /** Only what moved is sent to the card again. */
  sent(from: number, count: number) {
    for (const a of [this.pos, this.nor]) { a.addUpdateRange(from * 3, count * 3); a.needsUpdate = true; }
  }
}

class Cable {
  readonly n: number;
  /** Drawn twice as finely as it is reckoned, so a bend is a curve. */
  readonly rings: number;
  readonly feeds: boolean;
  private loom!: Loom;
  private first = 0;
  readonly rest: Float32Array;
  readonly cur: Float32Array;
  private prev: Float32Array;
  private start: Float32Array;
  private seg: number;
  readonly colour: Color;
  /** The end that stays in when the other is pulled: the higher one, so it hangs. */
  private hold: 0 | 1;
  mode: 'in' | 'loose' | 'returning' = 'in';
  private clock = 0;

  constructor(readonly id: string, ctrl: number[][], kind: string, readonly r: number) {
    let len = 0;
    for (let i = 1; i < ctrl.length; i++) len += Math.hypot(...(ctrl[i].map((v, k) => v - ctrl[i - 1][k]) as [number, number, number]));
    this.n = Math.round(clamp(len * 26, 26, 84));
    this.rest = spline(ctrl, this.n);
    this.cur = this.rest.slice();
    this.prev = this.rest.slice();
    this.start = this.rest.slice();
    this.hold = ctrl[0][1] >= ctrl[ctrl.length - 1][1] ? 0 : 1;
    let l = 0;
    for (let i = 1; i < this.n; i++) l += Math.hypot(this.rest[i * 3] - this.rest[i * 3 - 3], this.rest[i * 3 + 1] - this.rest[i * 3 - 2], this.rest[i * 3 + 2] - this.rest[i * 3 - 1]);
    this.seg = l / (this.n - 1);
    this.colour = new Color(CABLE_COLOUR[kind]);
    this.rings = this.n * 2 - 1;
    this.feeds = Math.max(ctrl[0][1], ctrl[ctrl.length - 1][1]) > FEED[1];
  }

  join(loom: Loom, first: number) {
    this.loom = loom;
    this.first = first;
    this.write();
  }

  /** The direction of the cable at one end, pointing out of the plug. */
  end(which: 0 | 1, at: Vector3, dir: Vector3) {
    const step = which ? -1 : 1, i = which ? this.n - 1 : 0, c = this.cur;
    at.set(c[i * 3], c[i * 3 + 1], c[i * 3 + 2]);
    // Taken over the length of a boot: the first step alone is too short to say.
    for (let j = i + step; j >= 0 && j < this.n; j += step) {
      dir.set(c[j * 3] - at.x, c[j * 3 + 1] - at.y, c[j * 3 + 2] - at.z);
      if (dir.lengthSq() > 0.0009) break;
    }
    dir.normalize();
  }

  pull() {
    if (this.mode === 'loose') return;
    this.mode = 'loose';
    this.clock = 0;
    this.prev.set(this.cur);
    // A tug: the freed end comes out of its port towards the viewer.
    const e = this.hold ? 0 : this.n - 1;
    this.prev[e * 3 + 2] -= 0.022;
  }

  plug() {
    if (this.mode === 'in') return;
    this.mode = 'returning';
    this.clock = 0;
    this.start.set(this.cur);
  }

  /** Returns true while the cable is moving. */
  step(dt: number): boolean {
    if (this.mode === 'in') return false;
    this.clock += dt;
    const { cur, prev, rest, n } = this;
    if (this.mode === 'returning') {
      const t = clamp(this.clock / 0.55), k = ease(t);
      for (let i = 0; i < n * 3; i++) cur[i] = mix(this.start[i], rest[i], k);
      if (t === 1) this.mode = 'in';
      this.write();
      return true;
    }
    if (this.clock > 5) return false;
    const fixed = this.hold ? n - 1 : 0, sub = 2, h = Math.min(dt, 1 / 40) / sub, drag = this.clock > 3 ? 0.96 : 0.992;
    for (let s = 0; s < sub; s++) {
      for (let i = 0; i < n; i++) {
        if (i === fixed) continue;
        for (let k = 0; k < 3; k++) {
          const a = i * 3 + k, v = (cur[a] - prev[a]) * drag;
          prev[a] = cur[a];
          cur[a] += v + (k === 1 ? -9.8 * h * h : 0);
        }
      }
      for (let it = 0; it < 24; it++) {
        for (let q = 0; q < n - 1; q++) {
          const i = this.hold ? n - 2 - q : q, a = i * 3, b = a + 3;
          const dx = cur[b] - cur[a], dy = cur[b + 1] - cur[a + 1], dz = cur[b + 2] - cur[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6;
          const wa = i === fixed ? 0 : i + 1 === fixed ? 1 : 0.5, f = (d - this.seg) / d;
          cur[a] += dx * f * wa; cur[a + 1] += dy * f * wa; cur[a + 2] += dz * f * wa;
          cur[b] -= dx * f * (1 - wa); cur[b + 1] -= dy * f * (1 - wa); cur[b + 2] -= dz * f * (1 - wa);
        }
        cur.set(rest.subarray(fixed * 3, fixed * 3 + 3), fixed * 3);
      }
      // Nothing hangs through the floor or the equipment.
      for (let i = 0; i < n; i++) {
        if (i === fixed) continue;
        cur[i * 3 + 1] = Math.max(cur[i * 3 + 1], this.r);
        if (rest[fixed * 3 + 2] > F && Math.abs(cur[i * 3]) < 1.4) cur[i * 3 + 2] = Math.max(cur[i * 3 + 2], F + 0.022);
      }
    }
    this.write();
    return true;
  }

  /** Straight to where it would end up, for a reader who has asked for no motion. */
  settle() {
    for (let i = 0; i < 400 && this.step(1 / 40); i++);
  }

  private write() {
    const { cur, n, r, rings, first, loom } = this, p = loom.pos.array as Float32Array, q = loom.nor.array as Float32Array, m = LINE;
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
      const c = i * 3 + k, a = cur[Math.max(i - 1, 0) * 3 + k], b = cur[c], d = cur[Math.min(i + 1, n - 1) * 3 + k], e = cur[Math.min(i + 2, n - 1) * 3 + k];
      m[i * 6 + k] = b;
      m[i * 6 + 3 + k] = (9 * (b + d) - a - e) / 16;
    }
    let ux = 0.3, uy = 0.1, uz = 0.95;
    for (let i = 0; i < rings; i++) {
      const a = Math.max(i - 1, 0) * 3, b = Math.min(i + 1, rings - 1) * 3;
      let tx = m[b] - m[a], ty = m[b + 1] - m[a + 1], tz = m[b + 2] - m[a + 2];
      const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
      // Carry the last ring's frame along, so the tube never twists.
      let d = ux * tx + uy * ty + uz * tz;
      if (Math.abs(d) > 0.98) { ux = ty; uy = tz; uz = tx; d = ux * tx + uy * ty + uz * tz; }
      ux -= d * tx; uy -= d * ty; uz -= d * tz;
      const ul = Math.hypot(ux, uy, uz) || 1; ux /= ul; uy /= ul; uz /= ul;
      const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux;
      for (let j = 0; j < SIDES; j++) {
        const c = RIM[j * 2], s = RIM[j * 2 + 1], o = (first + i * SIDES + j) * 3;
        const nx = ux * c + vx * s, ny = uy * c + vy * s, nz = uz * c + vz * s;
        q[o] = nx; q[o + 1] = ny; q[o + 2] = nz;
        p[o] = m[i * 3] + nx * r; p[o + 1] = m[i * 3 + 1] + ny * r; p[o + 2] = m[i * 3 + 2] + nz * r;
      }
    }
    loom.sent(first, rings * SIDES);
  }
}
/** A cable's line at the fineness it is drawn, and the points round its rim. */
const LINE = new Float32Array(84 * 6), RIM = Array.from({ length: SIDES * 2 }, (_, i) => (i % 2 ? Math.sin : Math.cos)(((i >> 1) / SIDES) * Math.PI * 2));

/** A clamped cubic B-spline through a control polygon: the curve the room was lit with. */
function spline(ctrl: number[][], n: number): Float32Array {
  const c = [ctrl[0], ctrl[0], ...ctrl, ctrl[ctrl.length - 1], ctrl[ctrl.length - 1]], out = new Float32Array(n * 3), segs = c.length - 3;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1)) * segs, k = Math.min(Math.floor(u), segs - 1), t = u - k;
    const w = [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    for (let a = 0; a < 3; a++) out[i * 3 + a] = w[0] * c[k][a] + w[1] * c[k + 1][a] + w[2] * c[k + 2][a] + w[3] * c[k + 3][a];
  }
  return out;
}

/* ── Traffic ── */

const SPEED = 1.15, GAP = 0.62, PACKETS = 120;
class Flow {
  key = '';
  private pts: Float32Array = new Float32Array(0);
  private at: Float32Array = new Float32Array(0);
  private thick: number[] = [];
  length = 0;
  head = 0;
  wait = 0;

  /** Each point is a place and how thick the cable is there. */
  set(points: number[][] | null) {
    this.length = 0;
    this.head = 0;
    if (!points) return;
    this.pts = new Float32Array(points.flatMap(p => p.slice(0, 3)));
    this.thick = points.map(p => p[3]);
    this.at = new Float32Array(points.length);
    for (let i = 1; i < points.length; i++) {
      this.length += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1], points[i][2] - points[i - 1][2]);
      this.at[i] = this.length;
    }
  }

  /** Puts the place and direction in `p` and `dir`; returns the cable's thickness. */
  sample(s: number, p: Vector3, dir: Vector3): number {
    let a = 0, b = this.at.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (this.at[m] <= s) a = m; else b = m; }
    const t = (s - this.at[a]) / (this.at[b] - this.at[a] || 1), q = this.pts;
    dir.set(q[b * 3] - q[a * 3], q[b * 3 + 1] - q[a * 3 + 1], q[b * 3 + 2] - q[a * 3 + 2]);
    p.set(q[a * 3], q[a * 3 + 1], q[a * 3 + 2]).addScaledVector(dir, t);
    dir.normalize();
    return this.thick[b];
  }
}

/* ── The figure ── */

const HOME = { x: -1.6, z: 0.5, yaw: 0.34 };
const DESK = { x: -1.62, z: 0.52, yaw: -0.12 };

/** Where to stand to work on a part without hiding the traffic that moved. */
function standAt(part: PartId): { x: number; z: number; at: Vector3 } {
  const d = DEVICES[part];
  if (d) {
    const x = d.rack === 'N' || d.rack === 'T' ? -0.95 : d.rack === 'A' ? -1.58 : d.rack === 'B' ? 1.05 : -1.75;
    return { x, z: d.rack === 'D' ? 0.55 : 0.92, at: new Vector3(d.x, d.y, d.z) };
  }
  const c = CABLES.find(c => c.id === part)!, m = c.pts[Math.floor(c.pts.length / 2)];
  const x = m[0] < -1.3 ? -1.72 : m[0] < 0.2 ? -1.02 : 1.05;
  return { x, z: 0.92, at: new Vector3(m[0], Math.min(m[1], 1.9), m[2]) };
}

type Clip = 'idle' | 'walk' | 'wave' | 'reach' | 'shrug';

class Figure {
  readonly root = new Group();
  private mixer: AnimationMixer;
  private act: Record<Clip, AnimationAction>;
  private now: Clip = 'idle';
  private head?: Object3D;
  private goal: { x: number; z: number; yaw: number | null; then?: () => void } | null = null;
  private yaw = HOME.yaw;
  private look = new Vector2();
  /** The head as the clip left it, and as it was last turned from there. */
  private rest = new Quaternion();
  private set = new Quaternion(NaN);
  /** What the head turns to: a point in the room, or null for the visitor's pointer. */
  watch: Vector3 | null = null;
  pointer = new Vector2();

  constructor(model: Object3D, clips: { name: string }[]) {
    this.root.add(model);
    this.mixer = new AnimationMixer(model);
    this.act = {} as Record<Clip, AnimationAction>;
    for (const c of clips as Parameters<AnimationMixer['clipAction']>[0][]) {
      const a = this.mixer.clipAction(c as never);
      const loop = (c as { name: string }).name === 'idle' || (c as { name: string }).name === 'walk';
      a.setLoop(loop ? LoopRepeat : LoopOnce, loop ? Infinity : 1);
      a.clampWhenFinished = !loop;
      this.act[(c as { name: string }).name as Clip] = a;
    }
    this.act.idle.play();
    model.traverse(o => { if (o.name === 'head') this.head = o; });
    this.mixer.addEventListener('finished', () => { const then = this.done; this.play('idle', 0.35); then?.(); });
    this.put(HOME);
  }
  private done?: () => void;

  play(clip: Clip, fade = 0.22, done?: () => void) {
    this.done = done;
    if (clip === this.now) return;
    const from = this.act[this.now], to = this.act[clip];
    to.reset().setEffectiveWeight(1).play();
    from.crossFadeTo(to, fade, false);
    this.now = clip;
  }

  put(p: { x: number; z: number; yaw: number }) {
    this.goal = null;
    this.root.position.set(p.x, 0, p.z);
    this.yaw = this.root.rotation.y = p.yaw;
    this.play('idle', 0.01);
  }

  go(x: number, z: number, yaw: number | null, then?: () => void) {
    this.goal = { x, z, yaw, then };
  }

  get busy() { return !!this.goal || (this.now !== 'idle'); }

  update(dt: number, camera: Vector3) {
    const p = this.root.position;
    let face = this.yaw;
    if (this.goal) {
      const dx = this.goal.x - p.x, dz = this.goal.z - p.z, d = Math.hypot(dx, dz);
      if (d > 0.02) {
        face = Math.atan2(dx, dz);
        const turned = Math.cos(face - this.root.rotation.y);
        this.play('walk', 0.18);
        // He turns before he sets off, and slows as he arrives.
        const v = 1.18 * clamp(turned * 1.4) * clamp(d / 0.22, 0.35, 1), s = Math.min(d, v * dt);
        p.x += (dx / d) * s;
        p.z += (dz / d) * s;
        this.act.walk.setEffectiveTimeScale(clamp(v / 1.02, 0.45, 1.3));
      } else {
        const g = this.goal;
        this.goal = null;
        if (g.yaw !== null) this.yaw = face = g.yaw;
        this.play('idle', 0.25);
        g.then?.();
      }
    }
    if (this.goal) this.yaw = face;
    let turn = face - this.root.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    this.root.rotation.y += turn * (1 - Math.exp(-9 * dt));
    this.mixer.update(dt);
    this.turnHead(dt, camera);
  }

  face(yaw: number) { this.yaw = yaw; }

  private turnHead(dt: number, camera: Vector3) {
    if (!this.head) return;
    const p = this.root.position, to = this.watch, ry = this.root.rotation.y;
    let tx: number, ty: number;
    if (to) {
      tx = Math.atan2(to.x - p.x, to.z - p.z) - ry;
      ty = Math.atan2(to.y - 1.66, Math.hypot(to.x - p.x, to.z - p.z));
    } else {
      tx = Math.atan2(camera.x - p.x, camera.z - p.z) - ry + this.pointer.x * 0.75;
      ty = this.pointer.y * 0.32;
    }
    tx = Math.atan2(Math.sin(tx), Math.cos(tx));
    const calm = this.now === 'walk' ? 0.35 : 1;
    this.look.x = damp(this.look.x, clamp(tx, -1.05, 1.05) * calm, 6, dt);
    this.look.y = damp(this.look.y, clamp(ty, -0.4, 0.4) * calm, 6, dt);
    // The mixer writes a bone only when its value changes, so a clip that holds
    // the head still leaves last frame's turn on it. Without this it adds up,
    // and the head goes round.
    if (this.head.quaternion.equals(this.set)) this.head.quaternion.copy(this.rest);
    else this.rest.copy(this.head.quaternion);
    // Turned in the room's axes, then taken back into the bone's own.
    const parent = this.head.parent!.getWorldQuaternion(new Quaternion()), side = this.root.rotation.y;
    const world = new Quaternion().setFromEuler(new Euler(0, this.look.x, 0));
    const nod = new Quaternion().setFromAxisAngle(new Vector3(Math.cos(side + this.look.x), 0, -Math.sin(side + this.look.x)), -this.look.y);
    const add = nod.multiply(world);
    this.head.quaternion.premultiply(parent.clone().invert().multiply(add).multiply(parent));
    this.set.copy(this.head.quaternion);
  }
}

/* ── The room ── */

export async function createLab(opts: LabOptions) {
  const { canvas, still } = opts;
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NoToneMapping;
  renderer.setClearColor(0, 0);
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const textures = new TextureLoader();
  /* Decoded off the main thread: left to the upload, the room's one large
     texture held the page still for a fifth of a second on a fast machine. */
  const load = async (src: string, flip = true): Promise<Texture> => {
    let t: Texture;
    try {
      const file = await fetch(src);
      if (!file.ok) throw new Error(src);
      t = new Texture(await createImageBitmap(await file.blob(), { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
      t.needsUpdate = true;
    } catch {
      t = await textures.loadAsync(src);
    }
    t.flipY = flip && !(t.image instanceof ImageBitmap);
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  // A phone's screen cannot show what the large texture holds.
  const big = !small && renderer.capabilities.maxTextureSize >= 4096;
  const [room, atlas, near, floorMap, me, meMap] = await Promise.all([
    gltf.loadAsync('/lab/racks.glb'), load(big ? '/lab/racks-4096.webp' : '/lab/racks-2048.webp', false),
    // The rack of drawers is seen from three times as near, so it has a sheet of its own.
    load(big ? '/lab/drawers-3072.webp' : '/lab/drawers-1536.webp', false), load('/lab/floor.webp'), gltf.loadAsync('/lab/me.glb'),
    load(big ? '/lab/me.webp' : '/lab/me-1024.webp', false),
  ]).catch(e => { renderer.dispose(); throw e; });

  /* Sent whole, the large picture stops the page for a seventh of a second. In
     strips, one to a frame, nobody sees it go. */
  const breathe = () => new Promise<void>(r => { const t = setTimeout(r, 60); requestAnimationFrame(() => { clearTimeout(t); r(); }); });
  const strip = new Box2(), corner = new Vector2();
  for (const t of [atlas, near, meMap]) {
    const { width, height } = t.image as ImageBitmap, rows = 256;
    if (!(t.image instanceof ImageBitmap)) continue;
    t.source.dataReady = false;
    t.generateMipmaps = true;
    renderer.initTexture(t);
    for (let y = 0; y < height; y += rows) {
      await breathe();
      t.generateMipmaps = y + rows >= height;
      strip.min.set(0, y);
      strip.max.set(width, Math.min(height, y + rows));
      renderer.copyTextureToTexture(t, t, strip, corner.set(0, y));
    }
    t.source.dataReady = true;
  }
  await breathe();

  const scene = new Scene(), camera = new PerspectiveCamera(30, 1, 0.1, 40);
  scene.add(new HemisphereLight(0xfffaf3, 0xd6cdc2, 2.5));
  const sun = new DirectionalLight(0xfff0dd, 1.7);
  sun.position.set(-2.6, 4.2, 4.2);
  scene.add(sun);

  const floor = new Mesh(new PlaneGeometry(12, 5), new MeshBasicMaterial({ map: floorMap, transparent: true, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(1.2, 0.001, 0.4);
  scene.add(floor);

  /* The racks, everything in them and the desk are one mesh. Each point knows
     which device it is part of, so one can still go dark on its own. */
  const names = Object.keys(DEVICES), levels = new Float32Array(names.length + 1).fill(1);
  const shared = new MeshBasicMaterial({ map: near }), parts = new Map<string, Object3D>();
  room.scene.updateMatrixWorld(true);
  const pieces: { name: string; mesh: Mesh }[] = [];
  for (const node of [...room.scene.children]) node.traverse(o => { if (o instanceof Mesh) pieces.push({ name: node.name, mesh: o }); parts.set(node.name, node); });
  const LOOSE = ['tray', 'slide', 'lid', 'lidback'], own = (n: string) => LOOSE.includes(n) || n === 'rack-W';
  const racksMesh = new Mesh(weld(pieces.filter(p => !own(p.name)), n => names.indexOf(n) + 1), levelled(atlas, levels));
  racksMesh.frustumCulled = false;
  scene.add(racksMesh);
  for (const p of pieces) if (own(p.name)) p.mesh.material = shared;
  scene.add(parts.get('rack-W')!);

  /* The four projects: a shelf that slides out and a laptop that opens. */
  const drawers = layout.work.map((w, i) => {
    const tray = new Group(), hinge = new Group(), slide = parts.get('slide')!.clone(), back = parts.get('lidback')!.clone();
    tray.add(parts.get('tray')!.clone());
    const face = new Mesh(new PlaneGeometry(SCREEN.w, SCREEN.h), new MeshBasicMaterial({ color: 0x0e1113 }));
    face.position.set(0, SCREEN.y, 0.0012);
    hinge.add(parts.get('lid')!.clone(), face, back);
    tray.add(hinge);
    tray.position.set(w.x, w.y, F);
    const runner = new Group();
    runner.add(slide);
    runner.position.set(w.x, w.y, F);
    scene.add(tray, runner);
    return { tray, runner, hinge, face, back, open: 0, want: 0, src: opts.screens[i], asked: false };
  });
  function showScreen(i: number) {
    const d = drawers[i];
    if (!d || d.asked) return;
    d.asked = true;
    load(d.src).then(t => {
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      d.face.material.map = t;
      d.face.material.color.set(0xffffff);
      d.face.material.needsUpdate = true;
      dirty = true;
    }).catch(() => { d.asked = false; });
  }

  /* Cables, their plugs, and the boot that covers where the two meet. */
  const cables = new Map(CABLES.map(c => [c.id, new Cable(c.id, c.pts, c.kind, c.kind === 'host' ? 0.005 : 0.0064)])), order = [...cables.values()];
  const loom = new Loom(order), tint = order.map(c => c.colour.clone()), glow = order.map(() => new Color(0));
  const cords = new Mesh(loom.geometry, corded(tint, glow));
  cords.frustumCulled = false;
  const plugs = new InstancedMesh(new BoxGeometry(0.0162, 0.0112, 0.024), new MeshLambertMaterial(), cables.size * 2);
  const boots = new InstancedMesh(new CylinderGeometry(0.0056, 0.0082, 0.030, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.0265), new MeshLambertMaterial(), cables.size * 2);
  plugs.frustumCulled = boots.frustumCulled = false;
  scene.add(plugs, boots, cords);
  const at = new Vector3(), dir = new Vector3(), quat = new Quaternion(), m4 = new Matrix4(), one = new Vector3(1, 1, 1), none = new Vector3(), zAxis = new Vector3(0, 0, 1);
  // Clear plastic in a socket; the core switches take metal modules.
  const CLEAR = new Color(0xe9ecea), METAL = new Color(0x9da2a6);
  CABLES.forEach((c, k) => [c.a, c.b].forEach((d, e) => { plugs.setColorAt(k * 2 + e, d.startsWith('CORE') ? METAL : CLEAR); boots.setColorAt(k * 2 + e, order[k].colour); }));
  function writePlugs() {
    let i = 0;
    for (const c of order) for (const e of [0, 1] as const) {
      c.end(e, at, dir);
      m4.compose(at, quat.setFromUnitVectors(zAxis, dir), at.y > FEED[1] ? none : one);
      boots.setMatrixAt(i, m4);
      plugs.setMatrixAt(i++, m4);
    }
    plugs.instanceMatrix.needsUpdate = boots.instanceMatrix.needsUpdate = true;
  }
  writePlugs();

  /* Traffic. */
  const flows = STREAMS.map(() => new Flow());
  const packets = new InstancedMesh(new CapsuleGeometry(1, 2.6, 2, 8).rotateX(Math.PI / 2), new MeshBasicMaterial({ color: ORANGE }), PACKETS);
  packets.frustumCulled = false;
  scene.add(packets);
  function path(i: number, broken: ReadonlySet<PartId>): number[][] | null {
    const hops = route(STREAMS[i], broken);
    if (!hops) return null;
    const out: number[][] = [];
    for (const h of hops) {
      const c = cables.get(h.cable)!, list: number[][] = [];
      for (let k = 0; k < c.n; k++) list.push([c.rest[k * 3], c.rest[k * 3 + 1], c.rest[k * 3 + 2], c.r]);
      if (CABLES.find(x => x.id === h.cable)!.a !== h.from) list.reverse();
      // Between two ports the packet is inside the device, out of sight.
      const last = out[out.length - 1];
      if (last) out.push([last[0], last[1], last[2] - 0.13, last[3]], [list[0][0], list[0][1], list[0][2] - 0.13, list[0][3]]);
      out.push(...list);
    }
    return out;
  }
  const size = new Vector3();
  function writePackets(dt: number) {
    let i = 0;
    // A sleeve on the cable, a little thicker than it, and never too fine to see.
    const least = 1.5 / Math.exp(pose.s);
    for (const f of flows) {
      if (f.wait > 0) { f.wait -= dt; if (f.wait > 0) continue; }
      if (!f.length) continue;
      f.head += SPEED * dt;
      const reach = still ? f.length : Math.min(f.head, f.length);
      for (let s = f.head % GAP; s < reach && i < PACKETS; s += GAP) {
        const r = Math.max(f.sample(s, at, dir) * 1.55, least), k = clamp(Math.min(s, f.length - s) / 0.08) * feed(at.y);
        if (k < 0.05) continue;
        packets.setMatrixAt(i++, m4.compose(at, quat.setFromUnitVectors(zAxis, dir), size.setScalar(k * r)));
      }
    }
    packets.count = i;
    packets.instanceMatrix.needsUpdate = true;
  }

  /* The monitor on the desk says how the network is. */
  const paper = document.createElement('canvas');
  paper.width = 768; paper.height = 441;
  const screenMap = new CanvasTexture(paper);
  screenMap.colorSpace = SRGBColorSpace;
  const monitor = new Mesh(new PlaneGeometry(0.63, 0.362), new MeshBasicMaterial({ map: screenMap }));
  monitor.position.set(-2.32, 1.037, -0.1192);
  scene.add(monitor);
  function drawMonitor(up: number) {
    const g = paper.getContext('2d')!, all = STREAMS.length, bad = broken.size > 0;
    g.fillStyle = '#121517'; g.fillRect(0, 0, 768, 441);
    g.fillStyle = '#f3f4f2'; g.font = '700 190px "Archivo Variable", sans-serif'; g.textBaseline = 'alphabetic';
    g.fillText(`${up}/${all}`, 44, 236);
    g.font = '500 46px "Archivo Variable", sans-serif'; g.fillStyle = '#a9afb1';
    g.fillText('streams running', 50, 306);
    for (let i = 0; i < all; i++) { g.fillStyle = i < up ? '#ff5a1f' : '#3a4043'; g.fillRect(50 + i * 134, 352, 118, 34); }
    if (bad) { g.fillStyle = '#ff5a1f'; g.beginPath(); g.arc(690, 78, 26, 0, 7); g.fill(); }
    screenMap.needsUpdate = true;
  }

  /* The lights on the equipment. A socket's go on when its cable is in and both
     ends are up, and flicker while traffic uses it, as they do on the real thing. */
  const link = new Float32Array(CABLES.length + 1), alive = new Float32Array(names.length + 1).fill(1);
  const lamps = new Mesh(lampsGeometry(names), new ShaderMaterial({
    uniforms: { time: { value: 0 }, link: { value: link }, alive: { value: alive } },
    vertexShader: `attribute vec4 lamp; uniform float time, link[${link.length}], alive[${alive.length}]; varying vec3 c;
      float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
      void main() {
        float state = link[int(lamp.y + 0.5)], on = alive[int(lamp.x + 0.5)] * step(0.5, state), beat = floor(time * 9.0 + lamp.w * 7.0);
        if (lamp.z > 0.5 && lamp.z < 1.5) on *= step(1.5, state) * step(0.42, hash(beat + lamp.w * 31.0));
        if (lamp.z > 1.5 && lamp.z < 2.5) on *= step(0.72, hash(floor(beat * 0.5) + lamp.w * 57.0));
        c = lamp.z > 2.5 ? vec3(0.16, 0.42, 1.0) : lamp.z > 0.5 && lamp.z < 1.5 ? vec3(1.0, 0.66, 0.16) : vec3(0.22, 0.92, 0.42);
        gl_Position = on > 0.5 ? projectionMatrix * modelViewMatrix * vec4(position, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: 'varying vec3 c; void main() { gl_FragColor = vec4(c, 1.0); }',
  }));
  lamps.frustumCulled = false;
  scene.add(lamps);

  /* The tower's lights. They go round the colours while the PC is up and go out with it. */
  const lights = new Mesh(lightsGeometry(), new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { time: { value: 0 }, on: { value: 1 } },
    vertexShader: 'attribute vec3 lamp; varying vec3 l; void main() { l = lamp; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float time, on; varying vec3 l;
      void main() {
        vec3 c = clamp(abs(mod((l.x + time) * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
        c = mix(c * c * (3.0 - 2.0 * c), vec3(1.0), 0.16 + 0.45 * smoothstep(0.75, 1.0, l.y));
        gl_FragColor = vec4(c, l.y * l.z * on);
      }`,
  }));
  lights.frustumCulled = false;
  scene.add(lights);

  /* The figure. */
  me.scene.traverse(o => {
    if (!(o instanceof Mesh)) return;
    o.frustumCulled = false;
    o.material = new MeshLambertMaterial({ map: meMap, emissiveMap: meMap, emissive: 0xd8d8d8, color: 0x868686, side: DoubleSide });
  });
  const figure = new Figure(me.scene, me.animations);
  scene.add(figure.root);
  const blob = new Mesh(new PlaneGeometry(1.15, 0.95), new MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.5 }));
  blob.rotation.x = -Math.PI / 2;
  scene.add(blob);

  /* ── State ── */
  let broken: ReadonlySet<PartId> = new Set();
  let hover: Picked = null;
  let dirty = true, running = false, dead = false, last = 0, raf = 0;
  /* How finely to draw. Each step down draws fewer pixels, and the last one
     also fewer frames: an even thirty is easier to watch than a ragged forty. */
  const fine = Math.min(window.devicePixelRatio || 1, 2), coarse = Math.max(0.8, Math.min(1, fine * 0.6));
  const LEVELS = [fine, (fine + coarse) / 2, coarse, coarse];
  let level = 0, ratio = LEVELS[0];
  let shot: Shot = { from: 'hero', to: 'hero', t: 0 };
  let rects: Record<View, Rect> = { hero: { x: 0, y: 0, w: 1, h: 1 }, work: { x: 0, y: 0, w: 1, h: 1 }, contact: { x: 0, y: 0, w: 1, h: 1 } };
  let snap = true;
  const tags = new Map<PartId, HTMLElement>();
  const drag = { yaw: 0, held: false };
  const pointer = new Vector2(), aim = new Vector2();

  function setBroken(next: ReadonlySet<PartId>) {
    const before = broken;
    broken = next;
    cables.forEach((c, id) => {
      if (next.has(id)) { c.pull(); if (still) c.settle(); } else if (before.has(id)) { c.plug(); if (still) c.settle(); }
    });
    flows.forEach((f, i) => {
      const hops = route(STREAMS[i], next), key = hops ? hops.map(h => h.cable).join() : '';
      if (key === f.key) return;
      const first = f.key === '';
      f.key = key;
      f.set(path(i, next));
      // The traffic was there before the visitor was.
      if (first && !before.size && !next.size) f.head = f.length;
      // The pause while the network notices and picks another way.
      f.wait = first && !before.size ? 0 : still ? 0 : 0.75;
    });
    const used = new Set(STREAMS.flatMap(x => route(x, next)?.map(h => h.cable) ?? []));
    link[0] = 1;
    CABLES.forEach((c, i) => { link[i + 1] = [c.id, c.a, c.b].some(x => next.has(x)) ? 0 : used.has(c.id) ? 2 : 1; });
    names.forEach((n, i) => { alive[i + 1] = next.has(n) ? 0 : 1; });
    const up = flows.filter(f => f.length).length;
    drawMonitor(up);
    for (const [id, el] of tags) if (!next.has(id)) { el.remove(); tags.delete(id); }
    for (const id of next) if (!tags.has(id)) {
      const el = document.createElement('span');
      el.className = 'lab-tag';
      el.textContent = /^L\d/.test(id) ? 'unplugged' : `${id} off`;
      opts.tags.append(el);
      tags.set(id, el);
    }
    react([...next].filter(p => !before.has(p)).pop() ?? null, up);
    dirty = true;
  }

  function react(part: PartId | null, up: number) {
    if (part) {
      const s = standAt(part);
      figure.watch = s.at;
      const away = Math.atan2(s.at.x - s.x, s.at.z - s.z);
      if (still) { figure.put({ x: s.x, z: s.z, yaw: 0.5 * Math.sign(s.at.x - s.x || 1) }); return; }
      figure.go(s.x, s.z, away, () => figure.play('reach', 0.25, () => {
        figure.face(0.55 * Math.sign(s.at.x - s.x || 1));
        if (up < STREAMS.length && broken.size) figure.play('shrug', 0.3);
      }));
    } else if (!broken.size) {
      figure.watch = null;
      if (still) figure.put(HOME); else if (figure.root.position.x !== HOME.x) figure.go(HOME.x, HOME.z, HOME.yaw);
    }
  }

  function setShot(next: Shot, jump: boolean) {
    const was = shot.to === 'contact';
    shot = next;
    if (jump) snap = true;
    const now = next.to === 'contact';
    if (now !== was) {
      // While the page covers the room: to the desk to say goodbye, or back to
      // the racks and whatever is still broken there.
      const fault = [...broken].pop(), s = !now && fault ? standAt(fault) : null;
      figure.put(now ? DESK : s ? { x: s.x, z: s.z, yaw: 0.55 * Math.sign(s.at.x - s.x || 1) } : HOME);
      figure.watch = s ? s.at : null;
      if (now && !still) figure.play('wave', 0.3);
    }
    const work = (n: ShotName) => (n.startsWith('work') ? +n.slice(5) : -1);
    const near = next.t > 0.5 ? next.to : next.from;
    drawers.forEach((d, i) => {
      d.want = work(near) === i ? 1 : 0;
      if (Math.abs(i - Math.max(0, work(near))) <= 1 && (work(next.to) >= 0 || work(next.from) >= 0)) showScreen(i);
    });
    dirty = true;
  }

  /* ── Camera ── */
  const pose = { x: 0, y: 1, z: F, yaw: 0, pitch: 0, d: 6, s: 5, cx: 0, cy: 0 };
  type Pose = typeof pose;
  function poseFor(name: ShotName): Pose {
    const v = BOXES[name], r = rects[name.startsWith('work') ? 'work' : (name as View)];
    const s = Math.min(r.w / v.w, r.h / v.h);
    return { x: v.x, y: v.y, z: v.z, yaw: v.yaw, pitch: v.pitch, d: v.d, s: Math.log(Math.max(s, 1)), cx: r.x + r.w / 2, cy: name.startsWith('work') ? r.y + r.h / 2 : r.y + r.h - (s * v.h) / 2 };
  }
  function moveCamera(dt: number) {
    const a = poseFor(shot.from), b = poseFor(shot.to), t = ease(clamp(shot.t)), k = snap || still ? 1 : 1 - Math.exp(-9 * dt);
    let moved = 0;
    for (const key of Object.keys(pose) as (keyof Pose)[]) {
      const want = mix(a[key], b[key], t), d = (want - pose[key]) * k;
      pose[key] += d;
      moved += Math.abs(d);
    }
    snap = false;
    aim.x = damp(aim.x, still ? 0 : pointer.x, 4, dt);
    aim.y = damp(aim.y, still ? 0 : pointer.y, 4, dt);
    if (!drag.held) drag.yaw = damp(drag.yaw, 0, 2.2, dt);
    const far = clamp((pose.d - 1.5) / 4);
    const yaw = pose.yaw + aim.x * mix(0.05, 0.1, far) + drag.yaw, pitch = clamp(pose.pitch + aim.y * mix(0.02, 0.035, far), 0.02, 0.6);
    const W = canvas.clientWidth, H = canvas.clientHeight;
    camera.position.set(pose.x + Math.sin(yaw) * Math.cos(pitch) * pose.d, pose.y + Math.sin(pitch) * pose.d, pose.z + Math.cos(yaw) * Math.cos(pitch) * pose.d);
    camera.lookAt(pose.x, pose.y, pose.z);
    camera.aspect = W / H;
    camera.fov = (Math.atan(H / (2 * Math.exp(pose.s) * pose.d)) * 360) / Math.PI;
    // The lens is shifted, not the camera, so the box lands where the page wants it.
    camera.setViewOffset(W, H, W / 2 - pose.cx, H / 2 - pose.cy, W, H);
    // Stacked, the words begin where the laptop's picture ends, and a shadow cut
    // off there would draw a line across the page.
    const cut = rects.work.y + rects.work.h < H - 40 ? clamp((4.9 - pose.d) / 1.4) : 0;
    floor.material.opacity = 1 - cut;
    floor.visible = cut < 1;
    return moved > 0.002;
  }

  /* ── Frame ── */
  const tagAt = new Vector3();
  function placeTags() {
    const W = canvas.clientWidth, H = canvas.clientHeight, show = shot.from === 'hero' && shot.t < 0.4;
    for (const [id, el] of tags) {
      const d = DEVICES[id];
      if (d) tagAt.set(d.x, d.y, d.z + 0.03);
      else { const c = cables.get(id)!, e = c.rest[1] >= c.rest[c.n * 3 - 2] ? c.n - 1 : 0; tagAt.set(c.cur[e * 3], c.cur[e * 3 + 1] - 0.05, c.cur[e * 3 + 2]); }
      tagAt.project(camera);
      const half = el.offsetWidth / 2 + 6;
      el.style.opacity = show ? '1' : '0';
      el.style.transform = `translate(${clamp(((tagAt.x + 1) / 2) * W, half, W - half).toFixed(1)}px, ${(((1 - tagAt.y) / 2) * H).toFixed(1)}px) translate(-50%, -50%)`;
    }
  }

  /* The racks and all that moves among them. From the drawers none of it can be
     seen, so none of it is drawn. */
  const crowd = [racksMesh, figure.root, blob, plugs, boots, packets, lights, lamps, monitor, cords];
  const lens = new Frustum(), racks = new Box3(new Vector3(-3.1, -0.05, -1.4), new Vector3(1.55, 2.9, 1.9));

  /** Draws one frame, and says whether anything but the traffic is moving. */
  function draw(dt: number, everything = false): boolean {
    let loose = false;
    order.forEach((c, i) => {
      loose = c.step(dt) || loose;
      tint[i].copy(c.colour).multiplyScalar(broken.has(c.id) ? 0.55 : 1);
      glow[i].setHex(hover === c.id ? ORANGE : 0).multiplyScalar(0.55);
    });
    if (loose) writePlugs();
    names.forEach((id, i) => {
      const want = broken.has(id) ? 0.36 : hover === id ? 1.4 : 1;
      levels[i + 1] = still ? want : damp(levels[i + 1], want, 10, dt);
    });
    for (const d of drawers) {
      d.open = still ? d.want : clamp(d.open + (d.want ? 1 : -1) * dt * 1.5);
      const out = ease(clamp(d.open / 0.55)), lift = ease(clamp((d.open - 0.4) / 0.6));
      d.tray.position.z = F + SHELF * out;
      // The runner between the shelf and the rack goes half as far.
      d.runner.position.z = F + (SHELF / 2) * out;
      // Shut, the lid lies on the keyboard, its front edge level with the laptop's.
      d.hinge.rotation.x = mix(Math.PI / 2, -0.2, lift);
      d.hinge.position.set(0, mix(0.001, -0.003, lift), mix(-0.45752, -0.45155, lift));
      d.face.visible = d.open > 0.02;
      d.back.visible = lift < 0.95;
    }
    const lamp = lights.material.uniforms;
    if (!still) { lamp.time.value = (lamp.time.value + dt * 0.09) % 1; lamps.material.uniforms.time.value = (lamps.material.uniforms.time.value + dt) % 600; }
    lamp.on.value = clamp((levels[names.indexOf('NOC-PC') + 1] - 0.45) / 0.5);
    writePackets(still ? 0 : dt);
    figure.pointer.set(aim.x, aim.y * -1);
    figure.update(still ? 0.0001 : dt, camera.position);
    blob.position.set(figure.root.position.x, 0.004, figure.root.position.z);
    const moved = moveCamera(dt);
    camera.updateMatrixWorld();
    placeTags();
    lens.setFromProjectionMatrix(m4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const near = everything || lens.intersectsBox(racks);
    for (const o of crowd) o.visible = near;
    renderer.render(scene, camera);
    return moved || loose || drag.held || drawers.some(d => d.open !== d.want) || Math.abs(aim.x - pointer.x) + Math.abs(aim.y - pointer.y) > 0.01;
  }

  let slow = 0, seen = 0, quick = Infinity, late = 25, clean = 0, raised = 0, drawn = 0, busy = true;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const gap = now - last;
    last = now;
    if (gap > 400) return;
    if (still && !dirty) return;
    pace(gap);
    // On a fast screen sixty a second is enough while only the traffic moves.
    const since = now - drawn;
    if (since < (level === 3 ? 30 : busy || dirty ? 0 : 15)) return;
    drawn = now;
    dirty = false;
    busy = draw(Math.min(since / 1000, 0.05));
  }
  /* If this machine cannot keep up, or something else is using it, draw less
     rather than late. It tries the finer picture again when things are calm,
     but not for ever: a picture that keeps changing is worse than a plain one. */
  function pace(gap: number) {
    seen++;
    quick = Math.min(quick, gap);
    if (gap > late) slow++;
    if (seen < 45) return;
    // An iPhone saving its battery allows thirty frames a second, however little
    // is drawn. If drawing less changed nothing, that is the pace, not a struggle.
    if (level === 2 && slow > 40 && quick > 27 && late < 40) { late = 45; level = 0; slow = 0; }
    if (slow > 6) { clean = 0; level = Math.min(level + 1, LEVELS.length - 1); }
    else if (slow > 0) clean = 0;
    else if (level && ++clean > 6 && raised < 3) { clean = 0; raised++; level--; }
    if (LEVELS[level] !== ratio) { ratio = LEVELS[level]; resize(); }
    seen = slow = 0;
    quick = Infinity;
  }

  function resize() {
    renderer.setPixelRatio(ratio);
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    dirty = true;
  }

  /* ── What is under the pointer ── */
  const caster = new Raycaster(), ndc = new Vector2(), hit = new Vector3(), box = new Box3(), pt = new Vector3();
  function pick(x: number, y: number, slack = 0.024): Picked {
    ndc.set((x / canvas.clientWidth) * 2 - 1, 1 - (y / canvas.clientHeight) * 2);
    caster.setFromCamera(ndc, camera);
    const ray: Ray = caster.ray;
    let best: Picked = null, near = Infinity;
    const p = figure.root.position;
    // He stands in front of what he is fixing. A press there is meant for it.
    const inTheWay = figure.watch && broken.size;
    if (!inTheWay && ray.intersectBox(box.set(pt.set(p.x - 0.24, 0, p.z - 0.18).clone(), at.set(p.x + 0.24, 1.82, p.z + 0.18)), hit)) { best = 'me'; near = hit.distanceTo(ray.origin); }
    for (const [id, d] of Object.entries(DEVICES)) {
      const w = d.kind === 'isp' ? 0.135 : d.kind === 'pc' ? 0.22 : 0.353, h = d.h / 2 + 0.008;
      box.min.set(d.x - w, d.y - h, d.z - (d.kind === 'pc' ? 0.23 : 0.4));
      box.max.set(d.x + w, d.y + h, d.z + (d.kind === 'isp' ? 0.11 : 0.01));
      const l = ray.intersectBox(box, hit) ? hit.distanceTo(ray.origin) : Infinity;
      if (l < near) { near = l; best = id; }
    }
    // The monitor belongs to the PC below it.
    if (ray.intersectBox(box.set(at.set(-2.65, 0.84, -0.15), pt.set(-1.99, 1.24, -0.11)), hit)) {
      const l = hit.distanceTo(ray.origin);
      if (l < near) { near = l; best = 'NOC-PC'; }
    }
    // A cable is thin, so it wins over whatever is just behind it.
    let close = slack;
    cables.forEach((c, id) => {
      for (let i = 2; i < c.n - 2; i++) {
        pt.set(c.cur[i * 3], c.cur[i * 3 + 1], c.cur[i * 3 + 2]);
        const d = Math.sqrt(ray.distanceSqToPoint(pt));
        if (d < close && pt.distanceTo(ray.origin) < near + 0.05) { close = d; best = id; }
      }
    });
    return best;
  }

  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); if (!dead) opts.onLost(); });
  function start() { if (running || dead) return; running = true; last = performance.now(); dirty = true; raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  await document.fonts?.load('700 40px "Archivo Variable"').catch(() => undefined);
  resize();
  setBroken(new Set());

  return {
    setBroken, setShot, pick, start, stop, resize,
    setRects(r: Record<View, Rect>) { rects = r; dirty = true; },
    setHover(p: Picked) { if (p !== hover) { hover = p; dirty = true; } },
    setPointer(x: number, y: number) { pointer.set(x, y); },
    setDrag(yaw: number, held: boolean) { drag.held = held; if (held) { drag.yaw = clamp(yaw, -0.75, 0.75); dirty = true; } },
    releaseDrag() { drag.held = false; },
    wave() { if (!figure.busy && !still) figure.play('wave', 0.3); },
    /** Compile and upload everything before the first visible frame. */
    /** One frame with everything in it, so nothing is sent to the card mid-scroll. */
    warm() {
      const culled: Object3D[] = [];
      scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
      moveCamera(1);
      draw(0.0001, true);
      for (const o of culled) o.frustumCulled = true;
    },
    /** For the tests: where a part is on screen, and what the scene is doing. */
    where(part: PartId) {
      const d = DEVICES[part], v = d ? new Vector3(d.x, d.y, d.z) : (() => { const c = cables.get(part)!, i = Math.floor(c.n / 2) * 3; return new Vector3(c.cur[i], c.cur[i + 1], c.cur[i + 2]); })();
      v.project(camera);
      return { x: ((v.x + 1) / 2) * canvas.clientWidth, y: ((1 - v.y) / 2) * canvas.clientHeight };
    },
    probe() {
      const f = figure.root.position;
      return { running, ratio, level, still, packets: packets.count, flowing: flows.filter(x => x.length && x.wait <= 0).length, loose: order.filter(c => c.mode === 'loose').length, lit: CABLES.filter((_, i) => link[i + 1] > 0).map(c => c.id), busy: CABLES.filter((_, i) => link[i + 1] > 1).map(c => c.id), figure: { x: f.x, z: f.z }, drawers: drawers.map(d => +d.open.toFixed(2)), screens: drawers.map(d => !!d.face.material.map), covered: drawers.map(d => d.hinge.visible && d.back.visible), calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, yaw: +(pose.yaw + drag.yaw).toFixed(3) };
    },
    dispose() {
      dead = true;
      stop();
      tags.forEach(t => t.remove());
      scene.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { (m as { map?: Texture | null }).map?.dispose(); m.dispose(); } } });
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
export type Lab = Awaited<ReturnType<typeof createLab>>;

/** How far a shelf slides out, and the picture on a laptop's screen: its size and the height of its middle. */
const SHELF = 0.56, SCREEN = { w: 0.57325, h: 0.33997, y: 0.20266 };

/** Many pieces as one, each point marked with the number of the device it belongs to. */
function weld(pieces: { name: string; mesh: Mesh }[], number: (name: string) => number): BufferGeometry {
  const pos: number[] = [], uv: number[] = [], part: number[] = [], idx: number[] = [], v = new Vector3();
  for (const { name, mesh } of pieces) {
    const g = mesh.geometry, p = g.attributes.position, t = g.attributes.uv, first = part.length;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
      pos.push(v.x, v.y, v.z);
      uv.push(t.getX(i), t.getY(i));
      part.push(number(name));
    }
    for (let i = 0; i < g.index!.count; i++) idx.push(g.index!.getX(i) + first);
    g.dispose();
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('part', new BufferAttribute(new Float32Array(part), 1));
  g.setIndex(idx);
  return g;
}

/** The baked picture, brighter or darker by device. */
function levelled(map: Texture, levels: Float32Array): Material {
  const m = new MeshBasicMaterial({ map });
  m.onBeforeCompile = s => {
    s.uniforms.level = { value: levels };
    s.vertexShader = `attribute float part; uniform float level[${levels.length}]; varying float lv;\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlv = level[int(part + 0.5)];');
    s.fragmentShader = 'varying float lv;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= lv;');
  };
  return m;
}

/** Lit cable, each in its own colour, with the feeds fading out at the ceiling. */
function corded(tint: Color[], glow: Color[]): Material {
  const m = new MeshLambertMaterial({ transparent: true });
  m.onBeforeCompile = s => {
    s.uniforms.tint = { value: tint };
    s.uniforms.glow = { value: glow };
    s.vertexShader = `attribute float who, shade; uniform vec3 tint[${tint.length}], glow[${tint.length}]; varying vec4 own; varying vec3 lit;\n` + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nown = vec4(tint[int(who + 0.5)], shade); lit = glow[int(who + 0.5)];');
    s.fragmentShader = 'varying vec4 own; varying vec3 lit;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor *= own;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lit;');
  };
  return m;
}

/** A small flat light for each one the equipment has: whose, on which cable, what sort, and its own beat. */
function lampsGeometry(names: string[]) {
  const pos: number[] = [], lamp: number[] = [], idx: number[] = [], sort: Record<string, number> = { on: 0, link: 0, act: 1, disk: 2, blue: 3 };
  (layout.leds as [number, number, number, number, number, string, string, string][]).forEach(([x, y, z, w, h, device, cable, kind], i) => {
    if (!(kind in sort)) return;
    const first = pos.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(x + (a * w) / 2, y + (b * h) / 2, z);
      lamp.push(names.indexOf(device) + 1, cable ? CABLES.findIndex(c => c.id === cable) + 1 : 0, sort[kind], (i * 0.618) % 1);
    }
    idx.push(first, first + 1, first + 2, first, first + 2, first + 3);
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('lamp', new BufferAttribute(new Float32Array(lamp), 4));
  g.setIndex(idx);
  return g;
}

/** Rings for the fans and strips for the rest: colour, strength across the band, opacity. */
function lightsGeometry() {
  const pos: number[] = [], lamp: number[] = [], idx: number[] = [], N = 40;
  layout.rgb.rings.forEach(([x, y, z, r], k) => {
    const bands = [[0.62, 0, 0.55], [0.84, 0.35, 0.55], [0.88, 1, 1], [0.97, 1, 1], [1.01, 0.35, 0.55], [1.2, 0, 0.55]], base = pos.length / 3;
    for (let i = 0; i <= N; i++) for (const [q, s, a] of bands) {
      const w = (i / N) * Math.PI * 2;
      pos.push(x + Math.cos(w) * r * q, y + Math.sin(w) * r * q, z + 0.007);
      lamp.push(i / N + k * 0.18, s, a);
    }
    const n = bands.length;
    for (let i = 0; i < N; i++) for (let j = 0; j < n - 1; j++) { const a = base + i * n + j, b = a + 1, c = a + n, d = c + 1; idx.push(a, b, c, b, d, c); }
  });
  layout.rgb.bars.forEach(([x, y, z, w, h], k) => {
    const wide = w > h, base = pos.length / 3;
    for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) {
      const t = i / 8 - 0.5;
      pos.push(x + (wide ? t * w : (s * w) / 2), y + (wide ? (s * h) / 2 : t * h), z + 0.002);
      lamp.push(t * 0.5 + k * 0.07, 1, 1);
    }
    for (let i = 0; i < 8; i++) { const a = base + i * 2; if (wide) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('lamp', new BufferAttribute(new Float32Array(lamp), 3));
  g.setIndex(idx);
  return g;
}

function blobTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  r.addColorStop(0, 'rgba(20,24,30,.95)'); r.addColorStop(0.35, 'rgba(20,24,30,.5)'); r.addColorStop(1, 'rgba(20,24,30,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(c);
}
