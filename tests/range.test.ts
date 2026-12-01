import { describe, expect, it } from "vitest";
import { calibrationInput, followOctaveShift, rangeSize, startCalibration } from "../src/core/range";

describe("range calibration", () => {
  it("measures lowest then highest key", () => {
    let r = calibrationInput(startCalibration(), 48);
    expect(r.state.step).toBe("highest");
    r = calibrationInput(r.state, 84);
    expect(r.range).toEqual({ low: 48, high: 84 });
    expect(rangeSize(r.range!)).toBe(37);
    expect(r.state.step).toBe("idle");
  });

  it("asks again when the second key is not higher", () => {
    const first = calibrationInput(startCalibration(), 60);
    const second = calibrationInput(first.state, 55);
    expect(second.range).toBeUndefined();
    expect(second.error).toMatch(/highest/);
    expect(second.state.step).toBe("highest");
  });
});

describe("octave buttons", () => {
  const range = { low: 48, high: 84 };

  it("leaves the range alone for notes inside it", () => {
    expect(followOctaveShift(range, 60)).toEqual({ range, octaves: 0 });
    expect(followOctaveShift(range, 48).octaves).toBe(0);
    expect(followOctaveShift(range, 84).octaves).toBe(0);
  });

  it("moves down one octave when a note arrives just below", () => {
    expect(followOctaveShift(range, 36)).toEqual({ range: { low: 36, high: 72 }, octaves: -1 });
    expect(followOctaveShift(range, 47).octaves).toBe(-1);
  });

  it("moves by as many octaves as needed", () => {
    expect(followOctaveShift(range, 100)).toEqual({ range: { low: 72, high: 108 }, octaves: 2 });
    expect(followOctaveShift(range, 12).octaves).toBe(-3);
  });
});
