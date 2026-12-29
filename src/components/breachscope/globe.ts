/*
  BreachScope's own Earth, at the size of a picture. The shading is the
  product's (web/src/earth/shaders.ts there): NASA's pictures by day and by
  night, lit from where the Sun is now. Here it stands on the page with nothing
  round it, and the places reported stand on it as pins. Plain WebGL 2: three.js
  belongs to the room on the home page and is not fetched for this.
*/

import { around, sunAt } from './sun';

export interface Place { lat: number; lng: number; count: number; kind: 'scan' | 'bot' }
export interface Spot { x: number; y: number; front: boolean }
type Vec = [number, number, number];

const RAD = Math.PI / 180;
/** The camera, in Earth radii from the centre, and how much of the picture the Earth fills. */
const AWAY = 5.2, FILL = 0.86;
const HALF = Math.tan(Math.asin(1 / AWAY)) / FILL;
const TILT = 62;
/** Degrees a second: once round in two minutes. */
const SPEED = 3;
/** Rows of a large picture sent at a time, so that it never holds up a frame. */
const STRIP = 256;

/** North is y, longitude 0 is z, and 90 east is x. */
const toUnit = (lng: number, lat: number): Vec => [Math.sin(lng * RAD) * Math.cos(lat * RAD), Math.sin(lat * RAD), Math.cos(lng * RAD) * Math.cos(lat * RAD)];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

const CAMERA = `
uniform vec3 uEye, uRight, uUp;
uniform float uHalf;
vec4 clipOf(vec3 p) { vec3 to = p - uEye; float d = -dot(to, normalize(uEye)); return vec4(vec2(dot(to, uRight), dot(to, uUp)) / uHalf, 0.0, d); }`;

const COVER = `#version 300 es
out vec2 vClip;
void main() { vClip = vec2(gl_VertexID == 1 ? 3.0 : -1.0, gl_VertexID == 2 ? 3.0 : -1.0); gl_Position = vec4(vClip, 0.0, 1.0); }`;

const EARTH = `#version 300 es
precision highp float;
in vec2 vClip;
out vec4 colour;
${CAMERA}
uniform vec3 uSun;
uniform sampler2D uDay, uNight;
uniform float uPixel;
const float PI = 3.14159265359;
vec3 ground(vec3 n, vec3 nx, vec3 ny, vec3 eye) {
  vec2 at = vec2(atan(n.x, n.z) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(n.y, -1.0, 1.0)) / PI);
  // Worked out from n, because "at" jumps at 180 degrees and at the poles.
  float ring = max(1e-5, n.x * n.x + n.z * n.z);
  vec2 dx = vec2((nx.x * n.z - n.x * nx.z) / ring / (2.0 * PI), -nx.y / sqrt(ring) / PI);
  vec2 dy = vec2((ny.x * n.z - n.x * ny.z) / ring / (2.0 * PI), -ny.y / sqrt(ring) / PI);
  vec3 day = textureGrad(uDay, at, dx, dy).rgb;
  float water = smoothstep(0.02, 0.16, day.b - day.r), grey = dot(day, vec3(0.299, 0.587, 0.114));
  day = mix(vec3(grey), day, mix(0.86, 0.78, water));
  day = mix(pow(day, vec3(1.08)) * vec3(0.96, 0.97, 0.98), day * vec3(0.55, 0.76, 0.92), water);
  float height = dot(n, uSun), lit = smoothstep(-0.06, 0.34, height);
  float dusk = smoothstep(-0.16, 0.02, height) * (1.0 - smoothstep(0.02, 0.3, height));
  vec3 seen = day * (vec3(lit) + dusk * vec3(0.20, 0.10, 0.07)) * (0.72 + 0.3 * max(height, 0.0));
  float shine = pow(max(dot(n, normalize(uSun + eye)), 0.0), 110.0) * water * lit;
  seen += shine * vec3(0.13, 0.13, 0.115);
  float dark = 1.0 - smoothstep(-0.13, 0.07, height), city = textureGrad(uNight, at, dx, dy).r;
  vec3 moon = grey * vec3(0.20, 0.26, 0.40) + mix(vec3(0.040, 0.048, 0.064), vec3(0.020, 0.030, 0.054), water);
  vec3 lamps = city * mix(vec3(1.0, 0.62, 0.26), vec3(1.0, 0.88, 0.68), smoothstep(0.25, 0.95, city));
  return seen + (1.0 - lit) * moon + dark * lamps * 0.98;
}
void main() {
  vec3 ray = normalize(-normalize(uEye) + vClip.x * uHalf * uRight + vClip.y * uHalf * uUp);
  float near = length(cross(uEye, ray)), along = -dot(uEye, ray);
  float cover = clamp((1.0 - near) / (uPixel * along) + 0.5, 0.0, 1.0);
  vec3 n = normalize(uEye + ray * (along - sqrt(max(0.0, 1.0 - near * near))));
  vec3 nx = dFdx(n), ny = dFdy(n);
  if (cover <= 0.0) { colour = vec4(0.0); return; }
  float height = dot(n, uSun), sunlit = smoothstep(-0.22, 0.42, height), facing = max(0.0, dot(n, -ray));
  // Air: thicker towards the edge, blue by day, warm where the Sun is setting.
  vec3 air = mix(vec3(0.62, 0.36, 0.26), vec3(0.30, 0.56, 0.98), smoothstep(-0.12, 0.26, height));
  float haze = pow(1.0 - facing, 3.2);
  vec3 c = mix(ground(n, nx, ny, -ray), air, haze * 0.62 * sunlit) + air * haze * 0.05;
  colour = vec4(c * cover, cover);
}`;

const HIDDEN = `
/** 0 where the Earth stands between the camera and a point, else 1. */
float seen(vec3 p) {
  vec3 to = p - uEye; float far = length(to); to /= far;
  vec3 c = cross(uEye, to); float near = dot(c, c);
  return near >= 1.0 ? 1.0 : step(far - 0.004, -dot(uEye, to) - sqrt(1.0 - near));
}`;

const PIN = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aPlace; // where, and how tall
layout(location = 1) in vec4 aLook; // colour, and how strongly
out vec3 vPoint; out vec4 vLook;
${CAMERA}
uniform float uThin;
void main() {
  float up = float(gl_VertexID / 2), side = float(gl_VertexID % 2) * 2.0 - 1.0;
  vec4 foot = clipOf(aPlace.xyz), tip = clipOf(aPlace.xyz * (1.0 + aPlace.w)), at = up > 0.5 ? tip : foot;
  vec2 lean = tip.xy / tip.w - foot.xy / foot.w; float reach = length(lean);
  vec2 along = reach > 1e-4 ? lean / reach : vec2(0.0, 1.0);
  at.xy += vec2(-along.y, along.x) * side * uThin * at.w;
  vPoint = aPlace.xyz * (1.0 + aPlace.w * up); vLook = aLook; gl_Position = at;
}`;
const PIN_FILL = `#version 300 es
precision highp float;
in vec3 vPoint; in vec4 vLook; out vec4 colour;
uniform vec3 uEye;
${HIDDEN}
void main() { float a = vLook.a * seen(vPoint); colour = vec4(vLook.rgb * a, a); }`;

const HEAD = `#version 300 es
precision highp float;
layout(location = 0) in vec4 aPlace; layout(location = 1) in vec4 aLook; layout(location = 2) in float aSize;
out vec4 vLook; out float vSize;
${CAMERA}
${HIDDEN}
void main() {
  vec3 p = aPlace.xyz * (1.0 + aPlace.w);
  vLook = aLook; vSize = aSize; gl_PointSize = aSize * 2.0 + 2.0;
  gl_Position = seen(p) > 0.5 ? clipOf(p) : vec4(2.0, 2.0, 0.0, 1.0);
}`;
const HEAD_FILL = `#version 300 es
precision highp float;
in vec4 vLook; in float vSize; out vec4 colour;
uniform float uRim;
void main() {
  float r = length(gl_PointCoord - 0.5) * (vSize * 2.0 + 2.0);
  float all = clamp(vSize - r + 0.5, 0.0, 1.0), fill = clamp(vSize - uRim - r + 0.5, 0.0, 1.0);
  colour = vec4(mix(vec3(0.05, 0.065, 0.075), vLook.rgb, fill), 1.0) * all * vLook.a;
}`;

/** The site's signal orange, and the yellow of its study cable. */
const COLOUR: Record<Place['kind'], Vec> = { scan: [1, 0.355, 0.12], bot: [1, 0.8, 0.25] };
const tall = (count: number) => 0.05 + 0.11 * Math.log10(count);
const wide = (count: number, size: number) => (4.6 + 1.9 * Math.log10(count)) * Math.max(0.68, Math.min(1, size / 560));

export class Globe {
  /** Told after every frame, so that a label can follow its place. */
  onDraw: () => void = () => {};
  /** Told when the browser takes the graphics away, as a phone does to a page left in the background. */
  onLost: () => void = () => {};
  turning = false;
  frames = 0;
  private readonly gl: WebGL2RenderingContext;
  private readonly at: Record<string, Record<string, WebGLUniformLocation | null>> = {};
  private readonly programs: Record<'earth' | 'pin' | 'head', WebGLProgram>;
  private readonly look: WebGLBuffer;
  private readonly empty: WebGLVertexArrayObject;
  private readonly pins: WebGLVertexArrayObject;
  private readonly heads: WebGLVertexArrayObject;
  private readonly tips: Vec[];
  private readonly most: number;
  private textures: WebGLTexture[] = [];
  private lng: number;
  private lat: number;
  private size = 0;
  private ratio = 1;
  private frame = 0;
  private last = 0;
  private shown = false;
  private gone = false;
  private glide = 0;
  private flight: { from: [number, number]; by: [number, number]; start: number; ms: number } | null = null;

  /** Throws where there is no WebGL 2. */
  constructor(private readonly canvas: HTMLCanvasElement, private readonly places: readonly Place[], from: { lng: number; lat: number }) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('no WebGL 2');
    this.gl = gl;
    this.lng = from.lng;
    this.lat = from.lat;
    const program = (name: string, vertex: string, fragment: string, uniforms: string) => {
      const p = gl.createProgram()!;
      for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(p, s); gl.deleteShader(s);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(p)}`);
      this.at[name] = Object.fromEntries(uniforms.split(' ').map(u => [u, gl.getUniformLocation(p, u)]));
      return p;
    };
    this.programs = {
      earth: program('earth', COVER, EARTH, 'uEye uRight uUp uHalf uSun uDay uNight uPixel'),
      pin: program('pin', PIN, PIN_FILL, 'uEye uRight uUp uHalf uThin'),
      head: program('head', HEAD, HEAD_FILL, 'uEye uRight uUp uHalf uRim'),
    };
    this.tips = places.map(p => toUnit(p.lng, p.lat).map(v => v * (1 + tall(p.count))) as Vec);

    const buffer = (data: Float32Array | null) => {
      const b = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return b;
    };
    const where = buffer(new Float32Array(places.flatMap(p => [...toUnit(p.lng, p.lat), tall(p.count)])));
    this.look = buffer(null);
    const array = (divisor: number) => {
      const a = gl.createVertexArray()!;
      gl.bindVertexArray(a);
      const feed = (b: WebGLBuffer, i: number, size: number, stride: number, offset: number) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, offset); gl.vertexAttribDivisor(i, divisor);
      };
      feed(where, 0, 4, 16, 0); feed(this.look, 1, 4, 20, 0); if (!divisor) feed(this.look, 2, 1, 20, 16);
      gl.bindVertexArray(null);
      return a;
    };
    this.empty = gl.createVertexArray()!;
    this.pins = array(1);
    this.heads = array(0);
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    this.most = sharp ? Math.min(8, gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0;
    this.pick(null);
    canvas.addEventListener('webglcontextlost', () => { if (this.gone) return; this.gone = true; this.onLost(); });
  }

  /** The two pictures, by day and by night. The first pair is drawn at once; a finer one replaces it. */
  async dress(day: string, night: string, signal: AbortSignal) {
    const load = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };
    const pictures = await Promise.all([load(day), load(night)]);
    if (signal.aborted || this.gone) return;
    const { gl } = this, made: WebGLTexture[] = [];
    for (const [n, picture] of pictures.entries()) {
      const [format, type] = n ? [gl.R8, gl.RED] : [gl.RGBA8, gl.RGBA];
      const w = picture.naturalWidth, h = picture.naturalHeight, t = gl.createTexture()!;
      made.push(t);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(w)) + 1, format, w, h);
      for (let y = 0; y < h; y += STRIP) {
        const rows = Math.min(STRIP, h - y);
        const strip = await createImageBitmap(picture, 0, y, w, rows);
        if (signal.aborted || this.gone) return strip.close();
        gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, w, rows, type, gl.UNSIGNED_BYTE, strip);
        strip.close();
        if (this.textures.length) await new Promise(requestAnimationFrame);
        if (signal.aborted || this.gone) return;
      }
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      if (this.most) gl.texParameterf(gl.TEXTURE_2D, 0x84fe, this.most);
    }
    this.textures.forEach(t => gl.deleteTexture(t));
    this.textures = made;
    this.draw();
  }

  /** Leaves these places at full strength and fades the rest. */
  pick(places: readonly number[] | null) {
    const { gl } = this;
    const r = this.ratio;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.look);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(this.places.flatMap((p, i) => [...COLOUR[p.kind], !places || places.includes(i) ? 1 : 0.28, wide(p.count, this.size) * r])), gl.DYNAMIC_DRAW);
    this.chosen = places;
    this.ask();
  }
  private chosen: readonly number[] | null = null;

  resize(size: number, ratio: number) {
    const pixels = Math.round(size * ratio);
    if (pixels === this.canvas.width && size === this.size) return;
    this.size = size;
    this.ratio = ratio;
    this.canvas.width = this.canvas.height = pixels;
    this.pick(this.chosen);
    // A resized canvas is blank until it is drawn.
    this.draw();
  }

  /** Only what can be seen is drawn. */
  show(on: boolean) { this.shown = on; this.last = 0; if (on) this.ask(); else { cancelAnimationFrame(this.frame); this.frame = 0; } }
  turn(on: boolean) { this.turning = on; this.last = 0; this.ask(); }

  drag(dx: number, dy: number) {
    const by = 1 / (this.size * 0.5 * FILL * RAD);
    this.flight = null;
    this.glide = -dx * by;
    this.lng += this.glide;
    this.lat = Math.max(-TILT, Math.min(TILT, this.lat + dy * by));
    this.ask();
  }
  hold() { this.flight = null; this.glide = 0; }
  release(still: boolean) { if (still) this.glide = 0; this.ask(); }

  flyTo(lng: number, lat: number, ms: number) {
    this.hold();
    const by: [number, number] = [around(this.lng, lng), Math.max(-TILT, Math.min(TILT, lat)) - this.lat];
    this.flight = { from: [this.lng, this.lat], by, start: performance.now(), ms };
    this.ask();
  }

  get view() { return { lng: around(0, this.lng), lat: this.lat, turning: this.turning, frames: this.frames, dressed: this.textures.length > 0 }; }

  /** Where the head of a pin is, in CSS pixels, and whether it can be seen. */
  spot(i: number): Spot {
    const { eye, right, up } = this.camera(), tip = this.tips[i], to = tip.map((v, k) => v - eye[k]) as Vec;
    const far = Math.hypot(...to), way = to.map(v => v / far) as Vec, along = -dot(eye, way);
    const near = Math.max(0, dot(eye, eye) - along * along), depth = -dot(to, eye) / AWAY;
    const px = (v: Vec) => dot(to, v) / depth / HALF;
    return { x: (px(right) * 0.5 + 0.5) * this.size, y: (0.5 - px(up) * 0.5) * this.size, front: near >= 1 || far < along - Math.sqrt(1 - near) + 0.004 };
  }

  destroy() {
    this.gone = true;
    cancelAnimationFrame(this.frame);
    this.gl.getExtension('WEBGL_lose_context')?.loseContext();
  }

  private camera() {
    const out = toUnit(this.lng, this.lat), right: Vec = [Math.cos(this.lng * RAD), 0, -Math.sin(this.lng * RAD)];
    const up: Vec = [out[1] * right[2] - out[2] * right[1], out[2] * right[0] - out[0] * right[2], out[0] * right[1] - out[1] * right[0]];
    return { eye: out.map(v => v * AWAY) as Vec, right, up };
  }

  private ask() { if (!this.frame && this.shown && !this.gone) this.frame = requestAnimationFrame(this.step); }

  private step = (now: number) => {
    this.frame = 0;
    const passed = this.last ? Math.min(100, now - this.last) : 16;
    this.last = now;
    let more = false;
    if (this.flight) {
      const t = this.flight.ms ? Math.min(1, (now - this.flight.start) / this.flight.ms) : 1, e = t * t * (3 - 2 * t);
      this.lng = this.flight.from[0] + this.flight.by[0] * e;
      this.lat = this.flight.from[1] + this.flight.by[1] * e;
      if (t >= 1) this.flight = null;
      more = t < 1;
    } else if (this.turning) {
      this.lng -= (SPEED * passed) / 1000;
      more = true;
    } else if (this.held === false && Math.abs(this.glide) > 0.02) {
      this.glide *= Math.exp(-passed / 220);
      this.lng += this.glide * (passed / 16);
      more = true;
    }
    this.draw();
    if (more) this.ask(); else this.last = 0;
  };
  held = false;

  private draw() {
    const { gl, canvas } = this;
    if (this.gone || !this.textures.length || !this.size) return;
    const { eye, right, up } = this.camera(), sun = sunAt(Date.now());
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const begin = (name: 'earth' | 'pin' | 'head') => {
      const at = this.at[name];
      gl.useProgram(this.programs[name]);
      gl.uniform3fv(at.uEye, eye); gl.uniform3fv(at.uRight, right); gl.uniform3fv(at.uUp, up); gl.uniform1f(at.uHalf, HALF);
      return at;
    };
    const earth = begin('earth');
    this.textures.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(earth.uDay, 0); gl.uniform1i(earth.uNight, 1);
    gl.uniform3fv(earth.uSun, toUnit(sun.lng, sun.lat));
    gl.uniform1f(earth.uPixel, (2 * HALF) / canvas.width);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.uniform1f(begin('pin').uThin, (1.1 * this.ratio * 2) / canvas.width);
    gl.bindVertexArray(this.pins);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.places.length);
    gl.uniform1f(begin('head').uRim, 1.2 * this.ratio);
    gl.bindVertexArray(this.heads);
    gl.drawArrays(gl.POINTS, 0, this.places.length);
    gl.bindVertexArray(null);
    this.frames++;
    this.onDraw();
  }
}
