import { describe, expect, it } from "vitest";
import { countWhiteKeys, isBlack, nameWithMiddleC, noteInfo, noteName, parseNote } from "../src/music/notes";

describe("note names", () => {
  it("uses scientific pitch: Middle C is C4 = 60", () => {
    expect(noteName(60)).toBe("C4");
    expect(noteName(69)).toBe("A4");
    expect(noteName(21)).toBe("A0");
    expect(noteName(108)).toBe("C8");
    expect(noteName(48)).toBe("C3");
  });

  it("names black keys with sharps", () => {
    expect(noteInfo(61)).toMatchObject({ letter: "C", sharp: true, octave: 4, id: "C#4", name: "C♯4" });
    expect([61, 63, 66, 68, 70].every(isBlack)).toBe(true);
    expect([60, 62, 64, 65, 67, 69, 71].some(isBlack)).toBe(false);
  });

  it("parses names back to MIDI numbers", () => {
    expect(parseNote("C4")).toBe(60);
    expect(parseNote("c#3")).toBe(49);
    expect(parseNote("Eb5")).toBe(75);
    expect(parseNote("F♯2")).toBe(42);
    expect(parseNote("H2")).toBeNull();
    for (let m = 21; m <= 108; m++) expect(parseNote(noteInfo(m).id)).toBe(m);
  });

  it("can print names the way a synth that calls Middle C 'C3' does", () => {
    expect(nameWithMiddleC(60, "C3")).toBe("C3");
    expect(nameWithMiddleC(60, "C4")).toBe("C4");
    expect(nameWithMiddleC(48, "C3")).toBe("C2");
  });

  it("counts white keys: a 37-key C-to-C keyboard has 22", () => {
    expect(countWhiteKeys(48, 84)).toBe(22);
    expect(countWhiteKeys(21, 108)).toBe(52);
  });
});
