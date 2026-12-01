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

/** `whiteW` stretches the keys sideways (in drawing units) so the keyboard can fill any width at a fixed height. */
export function layoutKeys(low: number, high: number, whiteW = WHITE_W): { keys: KeyRect[]; width: number } {
  const keys: KeyRect[] = [];
  const k = whiteW / WHITE_W;
  let whiteIndex = 0;
  for (let m = low; m <= high; m++) {
    if (!isBlack(m)) {
      keys.push({ midi: m, black: false, x: whiteIndex * whiteW, width: whiteW, height: WHITE_H });
      whiteIndex++;
    } else {
      const boundary = whiteIndex * whiteW;
      keys.push({
        midi: m,
        black: true,
        x: boundary - (BLACK_W * k) / 2 + BLACK_OFFSET[pitchClass(m)] * k,
        width: BLACK_W * k,
        height: BLACK_H,
      });
    }
  }
  return { keys, width: whiteIndex * whiteW };
}

/**
 * The keys to draw: your keyboard's own range once it is measured (the MiniFreak's 37 keys), otherwise C3–C6,
 * the same 37 keys. Anything held outside it (octave buttons, the computer keys) widens it to whole octaves.
 */
export function displayRange(physical: { low: number; high: number } | null, held: Iterable<number>): { low: number; high: number } {
  let low = physical ? physical.low : 48;
  let high = physical ? physical.high : 84;
  for (const n of held) {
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
