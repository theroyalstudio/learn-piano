import { describe, expect, it } from "vitest";
import { lengthInBeats, melody } from "../src/curriculum/notation";

describe("melody", () => {
  it("reads notes, lengths and rests", () => {
    const m = melody("R", "C4 D4:h r:q E4:w");
    expect(m.map((n) => [n.midi, n.beat, n.beats])).toEqual([[60, 0, 1], [62, 1, 2], [64, 4, 4]]);
    expect(lengthInBeats(m)).toBe(8);
  });
  it("reads chords and fingers", () => {
    const m = melody("L", "C3+E3+G3:h", 0, [5, 3, 1]);
    expect(m.map((n) => [n.midi, n.beat, n.finger])).toEqual([[48, 0, 5], [52, 0, 3], [55, 0, 1]]);
  });
  it("rejects unknown tokens", () => {
    expect(() => melody("R", "C4:x")).toThrow();
    expect(() => melody("R", "Q4")).toThrow();
  });
});
