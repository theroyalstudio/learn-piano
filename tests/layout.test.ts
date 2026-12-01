import { describe, expect, it } from "vitest";
import { melody } from "../src/curriculum/notation";
import { barsFor, durationFor, vexKey } from "../src/notation/layout";

describe("staff layout", () => {
  it("puts a right-hand line into bars and leaves the bass with whole-bar rests", () => {
    const notes = melody("R", "C4 D4 E4 F4 G4:w");
    const treble = barsFor(notes, "R", 4, 2);
    expect(treble[0].map((t) => t.keys[0])).toEqual([60, 62, 64, 65]);
    expect(treble[1][0]).toMatchObject({ beats: 4, keys: [67] });
    const bass = barsFor(notes, "L", 4, 2);
    expect(bass.map((b) => b.map((t) => [t.rest, t.beats]))).toEqual([[[true, 4]], [[true, 4]]]);
  });

  it("fills gaps with rests that fit the beat", () => {
    const notes = melody("R", "C4 r:q E4:h r:h G4:h");
    const [a, b] = barsFor(notes, "R", 4, 2);
    expect(a.map((t) => (t.rest ? `r${t.beats}` : t.beats))).toEqual([1, "r1", 2]);
    expect(b.map((t) => (t.rest ? `r${t.beats}` : t.beats))).toEqual(["r2", 2]);
  });

  it("groups chords and keeps note indexes", () => {
    const notes = melody("L", "C3+E3+G3:w");
    const [bar] = barsFor(notes, "L", 4, 1);
    expect(bar[0]).toMatchObject({ keys: [48, 52, 55], indices: [0, 1, 2] });
  });

  it("names keys and lengths for VexFlow", () => {
    expect(vexKey(60)).toBe("c/4");
    expect(vexKey(54)).toBe("f#/3");
    expect(durationFor(3, false, 4)).toEqual({ d: "h", dot: true });
    expect(durationFor(3, true, 3)).toEqual({ d: "w", dot: false });
  });
});
