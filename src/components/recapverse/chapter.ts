/*
  A sample chapter, drawn and written for the purpose, as Recap Verse left it.
  The lengths and the shape of the voice are of the four recordings it made; the
  cuts are the boxes its cutter found in the strip, which was 1000 by 3086.
*/
export const PANELS = [
  { src: '/projects/recap-verse/panel-1.webp', line: 'Ren steps into the courtyard as the gate seals behind him.', seconds: 3.384, voice: [0, 0, 0, 77, 86, 55, 11, 78, 74, 21, 54, 63, 61, 44, 18, 89, 55, 50, 49, 56, 16, 12, 45, 20, 39, 40, 68, 29, 10, 53, 79, 58, 14, 51, 37, 63, 59, 33, 27, 8, 0, 0, 0, 0] },
  { src: '/projects/recap-verse/panel-2.webp', line: 'The Warden does not turn around. The guards do.', seconds: 3.312, voice: [0, 0, 0, 73, 71, 70, 85, 56, 95, 64, 78, 37, 86, 85, 49, 6, 25, 81, 75, 53, 40, 31, 19, 12, 6, 0, 0, 0, 0, 0, 1, 64, 37, 96, 90, 63, 8, 29, 33, 17, 1, 0, 0, 0] },
  { src: '/projects/recap-verse/panel-3.webp', line: 'Sae counts the torches along the wall.', seconds: 2.664, voice: [0, 0, 0, 0, 75, 83, 14, 82, 71, 71, 78, 41, 16, 49, 93, 82, 42, 5, 38, 43, 19, 49, 90, 80, 28, 58, 31, 52, 62, 71, 51, 25, 33, 20, 41, 35, 22, 18, 12, 0, 0, 0, 0, 0] },
  { src: '/projects/recap-verse/panel-4.webp', line: 'Eleven. Last night there were nine.', seconds: 2.448, voice: [0, 0, 0, 0, 68, 85, 100, 84, 32, 26, 12, 2, 0, 0, 0, 0, 0, 0, 0, 46, 92, 75, 56, 17, 4, 57, 60, 39, 28, 71, 54, 60, 46, 56, 64, 45, 25, 10, 3, 0, 0, 0, 0, 0] },
];

export const STRIP = { w: 1000, h: 3086, cuts: [81, 823, 1565, 2307], cutHeight: 697, padding: 36 };

/** Who is where, in parts of the picture, and the name each was given. */
export const CAST = [
  { panel: 0, name: 'Ren', x: 0.41, y: 0.52, w: 0.18, h: 0.24 },
  { panel: 1, name: 'The Warden', x: 0.47, y: 0.13, w: 0.53, h: 0.87 },
  { panel: 2, name: 'Sae', x: 0.28, y: 0.2, w: 0.72, h: 0.8 },
  { panel: 3, name: 'Sae', x: 0.03, y: 0.37, w: 0.42, h: 0.63 },
];
