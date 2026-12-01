import { describe, expect, it } from "vitest";
import { WaitRunner } from "../src/engine/waitMode";
import type { ExpectedNote } from "../src/engine/types";

const seq: ExpectedNote[] = [60, 62, 64].map((midi, beat) => ({ midi, beat, beats: 1, hand: "R" }));

describe("wait mode", () => {
  it("advances only on the right note and explains mistakes", () => {
    const w = new WaitRunner(seq, 0);
    expect(w.noteOn(60, 500)).toBe("advance");
    expect(w.noteOn(64, 900)).toBe("wrong");
    expect(w.snapshot.lastMessage).toBe("That was E4 (Mi). D4 (Re) is one white key to the left.");
    expect(w.noteOn(62, 1500)).toBe("advance");
    expect(w.noteOn(64, 1800)).toBe("advance");
    expect(w.snapshot.done).toBe(true);
    expect(w.snapshot.stepTimes).toEqual([500, 1000, 300]);
    expect(w.snapshot.mistakes).toHaveLength(1);
  });

  it("needs every note of a chord held together", () => {
    const chord: ExpectedNote[] = [48, 52, 55].map((midi) => ({ midi, beat: 0, beats: 2, hand: "L" }));
    const w = new WaitRunner(chord, 0);
    expect(w.noteOn(48, 10)).toBe("hit");
    expect(w.noteOn(52, 20)).toBe("hit");
    w.noteOff(48);
    expect(w.snapshot.remaining).toEqual([48, 55]);
    w.noteOn(48, 30);
    expect(w.noteOn(55, 40)).toBe("advance");
    expect(w.snapshot.done).toBe(true);
  });
});
