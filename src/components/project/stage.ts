/*
  A small picture in 3D: solid things that stand on the page itself, with the light
  on them and the shadows they throw. Plain WebGL 2, a few kilobytes: three.js
  belongs to the room on the home page and is not fetched for this. A part is a mesh
  that is drawn once in many places, so a frame is a draw for every kind of part and
  the same again for the shadows.
*/

export type Vec = [number, number, number];
export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec): Vec => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };

export interface Mesh { points: Float32Array; index: Uint16Array }

export interface Part extends Mesh {
  /**
   * GLSL. It sets `vAt`, `vNormal`, `vColour` (multiplied by its own alpha where it is
   * drawn), `vEdge` and `gl_Position`, and may read `uView`, `uSize` and `uSolid`.
   */
  vertex: string;
  /** How many numbers each attribute of a corner has, in order. */
  corner: number[];
  /** The same for each place the part is drawn at, after the corner's, and how many places there can be. */
  place?: number[];
  most?: number;
  /** It has words on it: `vPrint` is where in the picture given to `print` (and 1, or 0 for none), `vInk` their colour. Less than nothing in `vColour.a`, and there is nothing under the words. */
  printed?: boolean;
  /** It has the picture given to `picture` on it, light and all: `vPrint` is where in it, and how much of a shadow from the other parts it shows. It throws none itself. */
  painted?: boolean;
  /** GLSL for its pixels, for something that is neither lit nor painted: from `vAt`, `vPrint` and `vColour` to `colour`, multiplied by its own alpha. It throws no shadow. */
  fill?: string;
}

/** `pale` is how far it steps back while something else is pointed at, for a picture with `paper`; less than nothing, and it does so in the lit places too. */
export interface Drawn { part: string; places?: Float32Array; count?: number; size?: number; solid?: number; pale?: number }

export interface Look {
  /** Where the camera stands, in degrees, and how far: a long lens, so that near and far are nearly one size. */
  turn: number; down: number; away: number;
  /** What has to be in the picture, from one corner to the other. */
  from: Vec; to: Vec;
  /** Its outermost places, where they are not simply the corners of that box. */
  edge?: Vec[];
  /** How far from the middle a shadow can fall. */
  reach: number;
  /** For a picture that is much wider than the others: how fine the shadows are, how soft next to theirs, and how much there is in front of the middle and behind it. */
  shade?: number; soft?: number; deep?: number;
  /** Where the light comes from, if not from high up at the left; how far off a surface a shadow is looked for; and no floor that shadows fall on. */
  sun?: Vec; lift?: number; floorless?: boolean;
  /** The colour of the page, where things step back into it, and what does not: half the width of its front, half the width behind that, and where the front is. See `lit`. */
  paper?: Vec; across?: Vec;
  /** How many places can be kept from stepping back, if not 13. */
  lit?: number;
  /** How much of the picture's height, at its bottom, what has to be in it stays above. */
  under?: number;
}

const SUN = unit([-0.5, 1.15, 0.62]), SHADOW = 1024, DEEP = 8;

const LIGHT = `
uniform highp sampler2DShadow uShade;
uniform mat4 uSunView; uniform float uSoft, uLift;
/** How much of the Sun gets here, softened over a few pixels of the shadow. */
float sunAt(vec3 p, vec3 n, float wide) {
  vec4 q = uSunView * vec4(p + n * uLift, 1.0); vec3 s = q.xyz * 0.5 + 0.5; float sum = 0.0;
  // A turn of its own for every pixel, or the soft edge comes out in steps.
  float turn = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + 0.5) / 16.0) * wide * uSoft;
    sum += texture(uShade, vec3(s.xy + vec2(cos(a), sin(a)) * r, s.z - 0.0012));
  }
  return sum / 16.0;
}`;
/** Towards the colour of the page, except in the places that are lit. */
const PALE = ({ paper, across = [0, 0, 0], lit: LIT = 13 }: Look) => paper ? { read: `
uniform float uPale; uniform vec4 uLit[${LIT}];
vec4 pale(vec4 c, vec3 p) {
  if (uPale == 0.0) return c;
  float kept = 0.0, wide = p.z > ${across[2].toFixed(4)} ? ${across[0].toFixed(4)} : ${across[1].toFixed(4)};
  for (int i = 0; i < ${LIT} && uPale > 0.0; i++) { vec2 d = abs(p.xy - uLit[i].xy) - vec2(wide, uLit[i].z); kept = max(kept, uLit[i].w * (1.0 - smoothstep(-0.001, 0.003, max(d.x, d.y)))); }
  return mix(c, vec4(${paper.map(v => v.toFixed(4)).join()}, 1.0) * c.a, abs(uPale) * (1.0 - kept));
}`, last: ' colour = pale(colour, vAt);' } : { read: '', last: '' };
type Pale = ReturnType<typeof PALE>;
const FILL = (printed: boolean, pale: Pale) => `#version 300 es
precision highp float;
in vec3 vAt, vNormal; in vec4 vColour; in float vEdge; out vec4 colour;${printed ? ' in vec3 vPrint, vInk; uniform sampler2D uPrint;' : ''}
uniform vec3 uEye, uSun;
${LIGHT}${pale.read}
void main() {
  vec3 n = normalize(vNormal), eye = normalize(uEye - vAt);
  float sun = max(0.0, dot(n, uSun)) * sunAt(vAt, n, 0.006);
  float sky = 0.5 + 0.5 * n.y, ground = mix(0.78, 1.0, smoothstep(0.0, 0.5, vAt.y));
  // Between two parts there is less light, and none of it straight from the sky.
  float between = 1.0 - 0.42 * smoothstep(0.55, 1.0, abs(vEdge)) * (1.0 - abs(n.y));
  vec3 own = ${printed ? 'mix(vColour.rgb, vInk, texture(uPrint, vPrint.xy).a * vPrint.z)' : 'vColour.rgb'};
  vec3 c = own * (mix(0.56, 0.7, sky) * ground * between + 0.4 * sun);
  c += pow(max(0.0, dot(n, normalize(uSun + eye))), 48.0) * sun * 0.12 + pow(1.0 - max(0.0, dot(n, eye)), 4.0) * 0.05;
  colour = vec4(c, 1.0) * ${printed ? '(vColour.a < 0.0 ? texture(uPrint, vPrint.xy).a * vPrint.z : vColour.a)' : 'vColour.a'};${pale.last}
}`;
const PAINTED = (pale: Pale) => `#version 300 es
precision highp float;
in vec3 vAt, vPrint; out vec4 colour; uniform sampler2D uPaint;
${LIGHT}${pale.read}
void main() { colour = vec4(texture(uPaint, vPrint.xy).rgb * (1.0 - (1.0 - sunAt(vAt, vec3(0.0, 0.0, 1.0), 0.006)) * vPrint.z), 1.0);${pale.last} }`;
const OWN = (main: string, pale: Pale) => `#version 300 es
precision highp float; in vec3 vAt, vPrint; in vec4 vColour; out vec4 colour;${pale.read} void main() { ${main}${pale.last} }`;
const GROUND = `
layout(location = 0) in vec2 aAt;
uniform mat4 uView; out vec3 vAt;
void main() { vAt = vec3(aAt.x, 0.0, aAt.y); gl_Position = uView * vec4(vAt, 1.0); }`;
const GROUND_FILL = `#version 300 es
precision highp float;
in vec3 vAt; out vec4 colour;
${LIGHT}
void main() { colour = vec4(0.0, 0.0, 0.0, (1.0 - sunAt(vAt, vec3(0.0, 1.0, 0.0), 0.022)) * 0.26); }`;
const NOTHING = `#version 300 es
precision highp float; in vec4 vColour; void main() { if (vColour.a < 0.5) discard; }`;

interface Made { array: WebGLVertexArrayObject; count: number; places?: WebGLBuffer }
interface Program { run: WebGLProgram; at: Record<string, WebGLUniformLocation | null> }

export class Stage {
  /** Told when the browser takes the graphics away. */
  onLost: () => void = () => {};
  frames = 0;
  width = 0;
  height = 0;
  private gl: WebGL2RenderingContext;
  private programs: Record<string, Program> = {};
  private made: Record<string, Made> = {};
  private shade: WebGLFramebuffer;
  private fine: number;
  private sunView: Float32Array;
  private view = new Float32Array(16);
  private eye: Vec = [0, 0, 1];
  private basis: [Vec, Vec, Vec] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  private gone = false;
  private written: WebGLTexture | null = null;
  private sun: Vec;
  private quiet = new Set<string>();
  /** The places that do not step back: the middle, half the height, and how much each is kept. */
  readonly lit: Float32Array;

  /** Throws where there is no WebGL 2. */
  constructor(private canvas: HTMLCanvasElement, private look: Look, parts: Record<string, Part>) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('no WebGL 2');
    this.gl = gl;
    this.sun = unit(look.sun ?? SUN);
    this.lit = new Float32Array((look.lit ?? 13) * 4);
    const same = new Map<string, Program>(), pale = PALE(look);
    const program = (name: string, vertex: string, fragment: string) => {
      const had = same.get(vertex + fragment);
      if (had) { this.programs[name] = had; return; }
      const run = gl.createProgram()!;
      for (const [type, source] of [[gl.VERTEX_SHADER, `#version 300 es\nprecision highp float;${vertex}`], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(run, s); gl.deleteShader(s);
      }
      gl.linkProgram(run);
      if (!gl.getProgramParameter(run, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(run)}`);
      this.programs[name] = { run, at: Object.fromEntries(['uView', 'uEye', 'uSun', 'uSunView', 'uShade', 'uSoft', 'uLift', 'uPrint', 'uPaint', 'uSize', 'uSolid', 'uPale', 'uLit'].map(u => [u, gl.getUniformLocation(run, u)])) };
      same.set(vertex + fragment, this.programs[name]);
    };
    const attributes = (sizes: number[], first: number, each: number) => {
      const stride = sizes.reduce((a, b) => a + b, 0) * 4;
      sizes.reduce((offset, n, i) => { gl.enableVertexAttribArray(first + i); gl.vertexAttribPointer(first + i, n, gl.FLOAT, false, stride, offset); gl.vertexAttribDivisor(first + i, each); return offset + n * 4; }, 0);
      return stride;
    };
    const mesh = ({ points, index }: Mesh, corner: number[], place?: number[], most = 1): Made => {
      const array = gl.createVertexArray()!;
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, index, gl.STATIC_DRAW);
      attributes(corner, 0, 0);
      if (!place) return { array, count: index.length };
      const places = gl.createBuffer()!;
      gl.bindBuffer(gl.ARRAY_BUFFER, places);
      gl.bufferData(gl.ARRAY_BUFFER, attributes(place, corner.length, 1) * most, gl.DYNAMIC_DRAW);
      return { array, count: index.length, places };
    };
    for (const [name, p] of Object.entries(parts)) {
      program(name, p.vertex, p.fill ? OWN(p.fill, pale) : p.painted ? PAINTED(pale) : FILL(!!p.printed, pale));
      if (p.fill || p.painted) this.quiet.add(name); else program(`${name} shade`, p.vertex, NOTHING);
      this.made[name] = mesh(p, p.corner, p.place, p.most);
    }
    const far = look.reach * 2;
    program('ground', GROUND, GROUND_FILL);
    this.made.ground = mesh({ points: new Float32Array([-far, -far, far, -far, -far, far, far, far]), index: new Uint16Array([0, 2, 1, 1, 2, 3]) }, [2]);
    gl.bindVertexArray(null);

    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    this.fine = look.shade ?? SHADOW;
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, this.fine, this.fine);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shade = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // Straight along the light: everything within reach of the middle.
    const { sun } = this, right = unit(cross([0, 1, 0], sun)), up = cross(sun, right), deep = look.reach / 0.6, middle: Vec = [(look.from[0] + look.to[0]) / 2, Math.min(1.1, look.to[1] / 2), (look.from[2] + look.to[2]) / 2];
    this.sunView = new Float32Array([0, 1, 2].flatMap(k => [right[k] / look.reach, up[k] / look.reach, -sun[k] / deep, 0]).concat([-dot(middle, right) / look.reach, -dot(middle, up) / look.reach, dot(middle, sun) / deep, 1]));
    this.stand(look.down);
    canvas.addEventListener('webglcontextlost', () => { if (this.gone) return; this.gone = true; this.onLost(); });
  }

  /** How far down the camera looks, in degrees. Takes effect with the next `resize`. */
  stand(down: number) {
    const { turn, away, from, to } = this.look, a = (turn * Math.PI) / 180, b = (down * Math.PI) / 180, back: Vec = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)];
    this.eye = [0, 1, 2].map(k => back[k] * away + (from[k] + to[k]) / 2) as Vec;
    const side = unit(cross([0, 1, 0], back));
    this.basis = [side, cross(back, side), back];
  }

  /** True when the size is a new one, so what was drawn has to be drawn again. */
  resize(width: number, height: number, ratio: number): boolean {
    const w = Math.round(width * ratio), h = Math.round(height * ratio);
    if (this.gone || !w || !h || (w === this.canvas.width && h === this.canvas.height)) return false;
    this.canvas.width = w; this.canvas.height = h; this.width = width; this.height = height;
    this.fit();
    return true;
  }

  /** Looks at something else, from somewhere else. The light and its shadows stay as they are. */
  aim(look: Partial<Look>) {
    this.look = { ...this.look, ...look };
    this.stand(this.look.down);
    if (this.width) this.fit();
  }

  /** Words for the parts that are printed: white on nothing, of which only the shape is used. */
  print(words: HTMLCanvasElement) {
    const { gl } = this;
    if (this.gone) return;
    this.written ??= gl.createTexture()!;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.written);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, words);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    // Without this, words that lie flat are a smear.
    const sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 8);
    gl.activeTexture(gl.TEXTURE0);
  }

  /**
   * The picture for the parts that are painted. A large one is sent a strip to a frame:
   * all at once, it would stop the page for as long as it takes. False when it was cut short.
   */
  async picture(image: ImageBitmap): Promise<boolean> {
    const { gl } = this, { width, height } = image, STRIP = 256;
    if (this.gone) return false;
    const texture = gl.createTexture()!, sharp = gl.getExtension('EXT_texture_filter_anisotropic');
    const on = () => { gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texture); };
    on();
    gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.RGBA8, width, height);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    if (sharp) gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, 4);
    for (let y = 0; y < height; y += STRIP) {
      on();
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, width, Math.min(STRIP, height - y), gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
      gl.activeTexture(gl.TEXTURE0);
      // A page in the background gets no frames, and has to be ready all the same.
      await new Promise<void>(next => { const t = setTimeout(next, 60); requestAnimationFrame(() => { clearTimeout(t); next(); }); });
      if (this.gone) return false;
    }
    on();
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.activeTexture(gl.TEXTURE0);
    return true;
  }

  /** How many CSS pixels something of size 1 in the middle of the picture takes. */
  get scale() { const { from, to } = this.look, m = [0, 1, 2].map(k => (from[k] + to[k]) / 2) as Vec, [s] = this.basis, a = this.at(m), b = this.at([0, 1, 2].map(k => m[k] + s[k] * 0.1) as Vec); return Math.hypot(b.x - a.x, b.y - a.y) * 10; }

  private fit() {
    const { width, height } = this, under = this.look.under ?? 0;
    // As large as the box allows, and in the middle.
    const { from, to, away: far } = this.look, box = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? to[0] : from[0], i & 2 ? to[1] : from[1], i & 4 ? to[2] : from[2]] as Vec);
    const flat = (this.look.edge ?? box).map(p => this.flat(p));
    const xs = flat.map(p => p[0]), ys = flat.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), b = Math.min(...ys), t = Math.max(...ys);
    const s = Math.min(width / (r - l), (height - under) / (t - b)), fx = (2 * s) / width, fy = (2 * s) / height, mx = (l + r) / 2, my = (b + t) / 2;
    const [side, up, back] = this.basis, NEAR = far - (this.look.deep ?? DEEP), FAR = far + (this.look.deep ?? DEEP), A = (FAR + NEAR) / (FAR - NEAR), B = (-2 * FAR * NEAR) / (FAR - NEAR);
    const row = (v: Vec) => [v[0], v[1], v[2], -dot(v, this.eye)];
    const away = row([-back[0], -back[1], -back[2]]), x = row(side).map((v, k) => (v - mx * away[k]) * fx), y = row(up).map((v, k) => (v - my * away[k]) * fy + (away[k] * under) / height), z = away.map((v, k) => v * A + (k === 3 ? B : 0));
    this.view = new Float32Array([0, 1, 2, 3].flatMap(k => [x[k], y[k], z[k], away[k]]));
  }

  /** Where a place in the picture is, in CSS pixels from its top left. */
  at([x, y, z]: Vec): { x: number; y: number } {
    const p = [x, y, z, 1], v = this.view, row = (r: number) => p.reduce((n, c, k) => n + c * v[k * 4 + r], 0), w = row(3);
    return { x: (row(0) / w * 0.5 + 0.5) * this.width, y: (0.5 - row(1) / w * 0.5) * this.height };
  }

  get ready() { return !this.gone && this.width > 0; }

  paint(drawn: Drawn[]) {
    const { gl } = this;
    if (!this.ready) return;
    for (const { part, places } of drawn) if (places) { gl.bindBuffer(gl.ARRAY_BUFFER, this.made[part].places!); gl.bufferSubData(gl.ARRAY_BUFFER, 0, places); }
    const begin = (name: string, view: Float32Array, { size = 1, solid = 1, pale = 0 } = {}) => {
      const { run, at } = this.programs[name];
      gl.useProgram(run);
      gl.uniformMatrix4fv(at.uView, false, view); gl.uniformMatrix4fv(at.uSunView, false, this.sunView); gl.uniform3fv(at.uEye, this.eye); gl.uniform3fv(at.uSun, this.sun); gl.uniform1i(at.uShade, 0); gl.uniform1i(at.uPrint, 1); gl.uniform1i(at.uPaint, 2); gl.uniform1f(at.uSoft, this.look.soft ?? 1); gl.uniform1f(at.uLift, this.look.lift ?? 0.02);
      gl.uniform1f(at.uSize, size); gl.uniform1f(at.uSolid, solid);
      if (at.uPale) { gl.uniform1f(at.uPale, pale); if (pale) gl.uniform4fv(at.uLit, this.lit); }
    };
    const all = (kind: '' | ' shade', view: Float32Array) => {
      for (const d of drawn) {
        if (kind && this.quiet.has(d.part)) continue;
        const { array, count } = this.made[d.part];
        begin(d.part + kind, view, d);
        gl.bindVertexArray(array);
        if (d.places) gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, d.count ?? 0);
        else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0);
      }
    };
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade);
    gl.viewport(0, 0, this.fine, this.fine);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    all(' shade', this.sunView);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (!this.look.floorless) {
      gl.depthMask(false);
      begin('ground', this.view);
      gl.bindVertexArray(this.made.ground.array);
      gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
      gl.depthMask(true);
    }
    all('', this.view);
    gl.bindVertexArray(null);
    this.frames++;
  }

  destroy() { this.gone = true; this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }

  private flat(p: Vec): [number, number] {
    const to: Vec = [p[0] - this.eye[0], p[1] - this.eye[1], p[2] - this.eye[2]], d = -dot(to, this.basis[2]);
    return [dot(to, this.basis[0]) / d, dot(to, this.basis[1]) / d];
  }
}
