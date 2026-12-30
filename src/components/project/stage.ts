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
}

export interface Drawn { part: string; places?: Float32Array; count?: number; size?: number; solid?: number }

export interface Look {
  /** Where the camera stands, in degrees, and how far: a long lens, so that near and far are nearly one size. */
  turn: number; down: number; away: number;
  /** What has to be in the picture, from one corner to the other. */
  from: Vec; to: Vec;
  /** Its outermost places, where they are not simply the corners of that box. */
  edge?: Vec[];
  /** How far from the middle a shadow can fall. */
  reach: number;
}

const SUN = unit([-0.5, 1.15, 0.62]), SHADOW = 1024;

const LIGHT = `
uniform highp sampler2DShadow uShade;
uniform mat4 uSunView;
/** How much of the Sun gets here, softened over a few pixels of the shadow. */
float sunAt(vec3 p, vec3 n, float wide) {
  vec4 q = uSunView * vec4(p + n * 0.02, 1.0); vec3 s = q.xyz * 0.5 + 0.5; float sum = 0.0;
  // A turn of its own for every pixel, or the soft edge comes out in steps.
  float turn = 6.2832 * fract(52.9829 * fract(dot(gl_FragCoord.xy, vec2(0.06711, 0.00584))));
  for (int i = 0; i < 16; i++) {
    float a = float(i) * 2.39996 + turn, r = sqrt((float(i) + 0.5) / 16.0) * wide;
    sum += texture(uShade, vec3(s.xy + vec2(cos(a), sin(a)) * r, s.z - 0.0012));
  }
  return sum / 16.0;
}`;
const FILL = `#version 300 es
precision highp float;
in vec3 vAt, vNormal; in vec4 vColour; in float vEdge; out vec4 colour;
uniform vec3 uEye, uSun;
${LIGHT}
void main() {
  vec3 n = normalize(vNormal), eye = normalize(uEye - vAt);
  float sun = max(0.0, dot(n, uSun)) * sunAt(vAt, n, 0.006);
  float sky = 0.5 + 0.5 * n.y, ground = mix(0.78, 1.0, smoothstep(0.0, 0.5, vAt.y));
  // Between two parts there is less light, and none of it straight from the sky.
  float between = 1.0 - 0.42 * smoothstep(0.55, 1.0, abs(vEdge)) * (1.0 - abs(n.y));
  vec3 c = vColour.rgb * (mix(0.56, 0.7, sky) * ground * between + 0.4 * sun);
  c += pow(max(0.0, dot(n, normalize(uSun + eye))), 48.0) * sun * 0.12 + pow(1.0 - max(0.0, dot(n, eye)), 4.0) * 0.05;
  colour = vec4(c, 1.0) * vColour.a;
}`;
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

export class Stage {
  /** Told when the browser takes the graphics away. */
  onLost: () => void = () => {};
  frames = 0;
  width = 0;
  height = 0;
  private gl: WebGL2RenderingContext;
  private programs: Record<string, { run: WebGLProgram; at: Record<string, WebGLUniformLocation | null> }> = {};
  private made: Record<string, Made> = {};
  private shade: WebGLFramebuffer;
  private sunView: Float32Array;
  private view = new Float32Array(16);
  private eye: Vec = [0, 0, 1];
  private basis: [Vec, Vec, Vec] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  private gone = false;

  /** Throws where there is no WebGL 2. */
  constructor(private canvas: HTMLCanvasElement, private look: Look, parts: Record<string, Part>) {
    const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('no WebGL 2');
    this.gl = gl;
    const program = (name: string, vertex: string, fragment: string) => {
      const run = gl.createProgram()!;
      for (const [type, source] of [[gl.VERTEX_SHADER, `#version 300 es\nprecision highp float;${vertex}`], [gl.FRAGMENT_SHADER, fragment]] as const) {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(run, s); gl.deleteShader(s);
      }
      gl.linkProgram(run);
      if (!gl.getProgramParameter(run, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(run)}`);
      this.programs[name] = { run, at: Object.fromEntries(['uView', 'uEye', 'uSun', 'uSunView', 'uShade', 'uSize', 'uSolid'].map(u => [u, gl.getUniformLocation(run, u)])) };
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
      program(name, p.vertex, FILL); program(`${name} shade`, p.vertex, NOTHING);
      this.made[name] = mesh(p, p.corner, p.place, p.most);
    }
    const far = look.reach * 2;
    program('ground', GROUND, GROUND_FILL);
    this.made.ground = mesh({ points: new Float32Array([-far, -far, far, -far, -far, far, far, far]), index: new Uint16Array([0, 2, 1, 1, 2, 3]) }, [2]);
    gl.bindVertexArray(null);

    const texture = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, SHADOW, SHADOW);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.shade = gl.createFramebuffer()!;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shade);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, texture, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    // Straight along the light: everything within reach of the middle.
    const right = unit(cross([0, 1, 0], SUN)), up = cross(SUN, right), deep = look.reach / 0.6, middle: Vec = [(look.from[0] + look.to[0]) / 2, Math.min(1.1, look.to[1] / 2), (look.from[2] + look.to[2]) / 2];
    this.sunView = new Float32Array([0, 1, 2].flatMap(k => [right[k] / look.reach, up[k] / look.reach, -SUN[k] / deep, 0]).concat([-dot(middle, right) / look.reach, -dot(middle, up) / look.reach, dot(middle, SUN) / deep, 1]));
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
    // As large as the box allows, and in the middle.
    const { from, to, away: far } = this.look, box = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1 ? to[0] : from[0], i & 2 ? to[1] : from[1], i & 4 ? to[2] : from[2]] as Vec);
    const flat = (this.look.edge ?? box).map(p => this.flat(p));
    const xs = flat.map(p => p[0]), ys = flat.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), b = Math.min(...ys), t = Math.max(...ys);
    const s = Math.min(width / (r - l), height / (t - b)), fx = (2 * s) / width, fy = (2 * s) / height, mx = (l + r) / 2, my = (b + t) / 2;
    const [side, up, back] = this.basis, NEAR = far - 8, FAR = far + 8, A = (FAR + NEAR) / (FAR - NEAR), B = (-2 * FAR * NEAR) / (FAR - NEAR);
    const row = (v: Vec) => [v[0], v[1], v[2], -dot(v, this.eye)];
    const away = row([-back[0], -back[1], -back[2]]), x = row(side).map((v, k) => (v - mx * away[k]) * fx), y = row(up).map((v, k) => (v - my * away[k]) * fy), z = away.map((v, k) => v * A + (k === 3 ? B : 0));
    this.view = new Float32Array([0, 1, 2, 3].flatMap(k => [x[k], y[k], z[k], away[k]]));
    return true;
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
    const begin = (name: string, view: Float32Array, { size = 1, solid = 1 } = {}) => {
      const { run, at } = this.programs[name];
      gl.useProgram(run);
      gl.uniformMatrix4fv(at.uView, false, view); gl.uniformMatrix4fv(at.uSunView, false, this.sunView); gl.uniform3fv(at.uEye, this.eye); gl.uniform3fv(at.uSun, SUN); gl.uniform1i(at.uShade, 0);
      gl.uniform1f(at.uSize, size); gl.uniform1f(at.uSolid, solid);
    };
    const all = (kind: '' | ' shade', view: Float32Array) => {
      for (const d of drawn) {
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
    gl.viewport(0, 0, SHADOW, SHADOW);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    all(' shade', this.sunView);

    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    begin('ground', this.view);
    gl.bindVertexArray(this.made.ground.array);
    gl.drawElements(gl.TRIANGLES, 6, gl.UNSIGNED_SHORT, 0);
    gl.depthMask(true);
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
