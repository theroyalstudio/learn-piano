import { describe, expect, it } from "vitest";
import { evaluate } from "../src/engine/evaluate";
import { describeMistake, feedbackFor } from "../src/engine/feedback";
import type { ExpectedNote, PlayedNote } from "../src/engine/types";

const T = { startMs: 0, msPerBeat: 1000, innerMs: 100, outerMs: 400 };
const notes = (hand: "L" | "R", midi: number): ExpectedNote[] => [0, 1, 2, 3, 4, 5].map((beat) => ({ midi, beat, beats: 1, hand }));
const at = (midi: number, offsets: number[]): PlayedNote[] => offsets.map((o, i) => ({ midi, on: i * 1000 + o, off: i * 1000 + o + 800, velocity: 80 }));
const fb = (e: ExpectedNote[], p: PlayedNote[]) => feedbackFor(evaluate(e, p, T), { innerMs: 100 });

describe("feedback", () => {
  it("praises a clean run", () => {
    expect(fb(notes("R", 60), at(60, [0, 5, -5, 0, 5, 0])).headline).toBe("Every note right and steady.");
  });

  it("names the first wrong note", () => {
    const played = at(60, [0, 0, 0, 0, 0, 0]);
    played[2] = { ...played[2], midi: 62 };
    expect(fb(notes("R", 60), played).headline).toBe("You played D4 (Re) where C4 (Do) was written.");
  });

  it("says when the player is rushing", () => {
    expect(fb(notes("R", 60), at(60, [-70, -60, -80, -60, -70, -70])).headline).toMatch(/ahead of the click by about 70 ms/);
  });

  it("says when the player is dragging", () => {
    expect(fb(notes("R", 60), at(60, [60, 70, 60, 80, 70, 60])).headline).toMatch(/behind the click/);
  });

  it("says when timing is uneven", () => {
    expect(fb(notes("R", 60), at(60, [-90, 90, -80, 80, -90, 90])).headline).toMatch(/uneven/);
  });

  it("compares the hands", () => {
    const both = [...notes("R", 72), ...notes("L", 48)];
    const played = [...at(72, [0, 5, 0, -5, 0, 5]), ...at(48, [-90, 90, -70, 80, -90, 85])];
    expect(fb(both, played).headline).toBe("Your right hand is steady; your left hand is less even.");
  });

  it("suggests slowing down when most notes are wrong", () => {
    expect(fb(notes("R", 60), at(61, [0, 0, 0, 0, 0, 0])).headline).toBe("0 of 6 notes were right.");
  });
});

describe("describeMistake", () => {
  it("counts white keys and gives the direction", () => {
    expect(describeMistake(64, 62)).toBe("That was E4 (Mi). D4 (Re) is one white key to the left.");
    expect(describeMistake(60, 67)).toBe("That was C4 (Do). G4 (Sol) is 4 white keys to the right.");
  });
  it("spots the right note in the wrong octave", () => {
    expect(describeMistake(48, 60)).toBe("Right note, wrong octave. Play C4 (Do), one octave higher.");
  });
  it("handles black keys", () => {
    expect(describeMistake(61, 60)).toMatch(/the very next key to the left/);
  });
});
