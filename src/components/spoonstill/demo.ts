/*
  Measured, not written: Spoonstill 0.1.41 made the film on this page from the
  six pictures and texts in its repository (assets/demo/scenes), and these are
  the numbers in that render's own log. How to make them again is in
  portfolio-reference/spoonstill-page.
*/

/** Each picture, how many seconds it stayed, and what was said over it. */
export const SCENES: [seconds: number, line: string, picture: string][] = [
  [3, 'Eventually he built a raft. It took weeks.', '/projects/spoonstill/1.webp'],
  [5.233, 'He cut down a tree with his bare hands, hollowed it out, and made a sail from his old tunic.', '/projects/spoonstill/2.webp'],
  [3.633, 'When the tiger sat on the shore howling, he promised he would come back.', '/projects/spoonstill/3.webp'],
  [4.133, 'Then he pushed off and let the wind carry him toward the faint idea of home.', '/projects/spoonstill/4.webp'],
  [4.967, 'A storm hit on the second night. The sail tore, and the sea tossed his raft like a toy.', '/projects/spoonstill/5.webp'],
  [7.767, 'He clung to a floating plank until sunrise, and when he finally dragged himself onto a beach, he lay there for a long time just breathing.', '/projects/spoonstill/6.webp'],
];

export const LENGTH = SCENES.reduce((sum, [s]) => sum + s, 0);
/** When each scene begins. */
export const STARTS = SCENES.map((_, i) => SCENES.slice(0, i).reduce((sum, [s]) => sum + s, 0));

/* The third scene, taken apart. */

/** The camera: at `t` it shows a part of the picture `size` wide, centred on `x`, `y`. */
export const CAMERA = [
  { t: 0, size: 1, x: 0.5, y: 0.5 },
  { t: 1.851, size: 0.7479, x: 0.6242, y: 0.3739 },
  { t: 2.72, size: 0.7397, x: 0.6242, y: 0.3739 },
  { t: 3.633, size: 0.7316, x: 0.6242, y: 0.3739 },
];

/** Each word: when it is heard, and its box in the drawn subtitle, in percent. */
export const WORDS: [from: number, to: number, left: number, top: number, width: number, height: number][] = [
  [0, 0.08, 2.61, 21.05, 13.39, 21.58], [0.08, 0.16, 17.52, 21.05, 7.37, 21.58], [0.16, 0.42, 26.24, 20, 10.78, 28.42], [0.42, 0.82, 38.45, 22.63, 7.01, 20],
  [0.82, 1.02, 46.9, 26.32, 5.48, 16.32], [1.02, 1.14, 53.82, 21.05, 7.37, 21.58], [1.14, 1.32, 62.8, 21.05, 13.03, 21.58], [1.32, 2.16, 77.45, 20, 19.5, 28.42],
  [2.16, 2.24, 10.06, 56.32, 5.39, 21.58], [2.24, 2.56, 17.16, 55.26, 21.56, 28.42], [2.56, 2.8, 40.52, 56.32, 5.39, 21.58], [2.8, 2.92, 47.35, 56.32, 14.02, 21.58],
  [2.92, 3.1, 62.98, 61.58, 12.67, 16.32], [3.1, 3.633, 77.27, 56.32, 12.31, 21.58],
];

/** How loud the voice is, 96 times across the scene. */
export const VOICE = [37, 76, 90, 91, 56, 14, 65, 32, 47, 83, 91, 100, 64, 29, 71, 67, 48, 68, 61, 47, 78, 70, 65, 59, 33, 48, 52, 55, 55, 56, 48, 60, 47, 38, 61, 76, 79, 67, 47, 35, 42, 59, 63, 64, 58, 43, 37, 32, 25, 21, 17, 3, 3, 3, 3, 2, 2, 4, 49, 61, 16, 22, 45, 95, 83, 85, 74, 71, 64, 50, 51, 9, 25, 32, 51, 40, 55, 27, 8, 25, 23, 59, 57, 59, 57, 42, 60, 67, 59, 39, 21, 14, 5, 1, 7, 5];
