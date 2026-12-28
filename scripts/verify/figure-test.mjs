/*
 * The figure, held together through everything he does.
 *
 * Folded arms can look right while a raised arm pulls the shirt out into a
 * wing, which is what a visitor saw in December 2026. This plays every clip on
 * the model that ships and measures how far any edge of it is stretched.
 */
import { readFileSync } from 'node:fs';
import { AnimationMixer, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const FILE = process.argv[2] ?? new URL('../../public/lab/me.glb', import.meta.url).pathname;
const CLIPS = ['idle', 'walk', 'wave', 'reach', 'shrug'];
/** The longest an edge may be drawn out, in centimetres, past its length at rest. */
const LIMIT = 6;

let pass = 0, fail = 0;
const check = (ok, what) => { if (ok) pass++; else { fail++; console.log('  FAIL', what); } };

const file = readFileSync(FILE);
const gltf = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength), '');
const skins = [];
gltf.scene.traverse(o => { if (o.isSkinnedMesh) skins.push(o); });
check(skins.length > 0, 'the model has a skinned mesh');
for (const n of CLIPS) check(gltf.animations.some(a => a.name === n), `the model has the clip "${n}"`);

/** Every vertex where the skeleton puts it, in metres. */
function posed(mesh) {
  const n = mesh.geometry.attributes.position.count, out = new Float32Array(n * 3), v = new Vector3();
  for (let i = 0; i < n; i++) { mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld).toArray(out, i * 3); }
  return out;
}
const length = (p, a, b) => Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]);
const settle = () => { gltf.scene.updateMatrixWorld(true); for (const s of skins) s.skeleton.update(); };

settle();
const rest = skins.map(posed);
const mixer = new AnimationMixer(gltf.scene);
for (const clip of gltf.animations) {
  mixer.stopAllAction();
  mixer.clipAction(clip).play();
  let worst = 0, at = 0, low = Infinity;
  for (let k = 0; k <= 12; k++) {
    mixer.setTime(clip.duration * k / 12.001);
    settle();
    skins.forEach((s, m) => {
      const p = posed(s), ix = s.geometry.index.array;
      for (let i = 1; i < p.length; i += 3) if (p[i] < low) low = p[i];
      for (let i = 0; i < ix.length; i += 3) for (let e = 0; e < 3; e++) {
        const a = ix[i + e], b = ix[i + (e + 1) % 3], d = (length(p, a, b) - length(rest[m], a, b)) * 100;
        if (d > worst) { worst = d; at = clip.duration * k / 12.001; }
      }
    });
  }
  if (process.env.SHOW) console.log(clip.name, worst.toFixed(2), 'cm at', at.toFixed(2), 's, lowest', low.toFixed(3));
  check(worst < LIMIT, `${clip.name}: an edge is stretched ${worst.toFixed(1)} cm at ${at.toFixed(2)} s`);
  check(low > -0.05, `${clip.name}: he goes ${(-low * 100).toFixed(1)} cm into the floor`);
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
