const RAD = Math.PI / 180;

/** The short way round from one longitude to another, in degrees. */
export const around = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/** Where the Sun is overhead: the Astronomical Almanac's short formula, good to 0.01 degrees. */
export function sunAt(time: number): { lng: number; lat: number } {
  const n = time / 86_400_000 + 2_440_587.5 - 2_451_545, g = (357.528 + 0.9856003 * n) * RAD;
  const l = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, e = (23.439 - 0.0000004 * n) * RAD;
  const ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)) / RAD;
  return { lng: around(0, ra - (280.46061837 + 360.98564736629 * n)), lat: Math.asin(Math.sin(e) * Math.sin(l)) / RAD };
}
