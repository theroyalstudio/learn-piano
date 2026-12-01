import { isBlack, pitchClass } from "../music/notes";

export const WHITE_W = 24;
export const WHITE_H = 150;
export const BLACK_W = 14;
export const BLACK_H = 94;

/** Black keys sit slightly off the gap between white keys, as on a real keyboard. */
const BLACK_OFFSET: Record<number, number> = { 1: -2, 3: 2, 6: -3, 8: 0, 10: 3 };

export interface KeyRect {
  midi: number;
  black: boolean;
  x: number;
  width: number;
  height: number;
}

export function layoutKeys(low: number, high: number): { keys: KeyRect[]; width: number } {
  const keys: KeyRect[] = [];
  let whiteIndex = 0;
  for (let m = low; m <= high; m++) {
    if (!isBlack(m)) {
      keys.push({ midi: m, black: false, x: whiteIndex * WHITE_W, width: WHITE_W, height: WHITE_H });
      whiteIndex++;
    } else {
      const boundary = whiteIndex * WHITE_W;
      keys.push({
        midi: m,
        black: true,
        x: boundary - BLACK_W / 2 + BLACK_OFFSET[pitchClass(m)],
        width: BLACK_W,
        height: BLACK_H,
      });
    }
  }
  return { keys, width: whiteIndex * WHITE_W };
}

/** The keys to draw: at least C2–C7, widened to C boundaries to include the physical range and anything held. */
export function displayRange(physical: { low: number; high: number } | null, held: Iterable<number>): { low: number; high: number } {
  let low = 36;
  let high = 96;
  const notes = [...held];
  if (physical) notes.push(physical.low, physical.high);
  for (const n of notes) {
    if (n < low) low = n - pitchClass(n);
    if (n > high) high = n + ((12 - pitchClass(n)) % 12);
  }
  return { low: Math.max(21, low), high: Math.min(108, high) };
}

/** Velocity from where the key was pressed: nearer the player is louder, like a real key. */
export function velocityFromY(fraction: number): number {
  const f = Math.min(1, Math.max(0, fraction));
  return Math.round(40 + 80 * f);
}
