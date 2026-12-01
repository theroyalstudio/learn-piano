import type { KeyRange } from "./types";

/**
 * The physical keyboard's range is measured, not assumed: the person presses their lowest and
 * highest key. Afterwards, a note outside that range means an octave button was pressed, so the
 * range moves by whole octaves to include it.
 */

export type CalibrationStep = "idle" | "lowest" | "highest";

export interface CalibrationState {
  step: CalibrationStep;
  low: number | null;
}

export function startCalibration(): CalibrationState {
  return { step: "lowest", low: null };
}

export type CalibrationResult =
  | { state: CalibrationState; range?: undefined; error?: string }
  | { state: CalibrationState; range: KeyRange; error?: undefined };

export function calibrationInput(state: CalibrationState, midi: number): CalibrationResult {
  if (state.step === "lowest") return { state: { step: "highest", low: midi } };
  if (state.step === "highest" && state.low !== null) {
    if (midi <= state.low) {
      return { state, error: "That key is not higher than the first one. Press your highest key." };
    }
    return { state: { step: "idle", low: null }, range: { low: state.low, high: midi } };
  }
  return { state };
}

export interface ShiftResult {
  range: KeyRange;
  /** Octaves moved, e.g. -1 when the person pressed Octave − once. 0 when nothing changed. */
  octaves: number;
}

/** Moves the range by whole octaves so it includes `midi`. */
export function followOctaveShift(range: KeyRange, midi: number): ShiftResult {
  let octaves = 0;
  if (midi < range.low) octaves = -Math.ceil((range.low - midi) / 12);
  else if (midi > range.high) octaves = Math.ceil((midi - range.high) / 12);
  if (octaves === 0) return { range, octaves };
  return { range: { low: range.low + 12 * octaves, high: range.high + 12 * octaves }, octaves };
}

export function rangeSize(range: KeyRange): number {
  return range.high - range.low + 1;
}
