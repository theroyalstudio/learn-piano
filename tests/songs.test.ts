import { describe, expect, it } from "vitest";
import { SONGS } from "../src/curriculum/songs";
import { lengthInBeats } from "../src/curriculum/notation";
import { barsFor } from "../src/notation/layout";

describe("songs", () => {
  it("are ten, with unique ids", () => {
    expect(SONGS).toHaveLength(10);
    expect(new Set(SONGS.map((s) => s.id)).size).toBe(10);
  });

  for (const s of SONGS) {
    it(`${s.title} fills whole bars, fits C3 to C5, and lays out`, () => {
      const beats = lengthInBeats(s.notes);
      const nBars = Math.ceil(beats / s.beatsPerBar);
      expect(beats).toBe(nBars * s.beatsPerBar);
      for (const n of s.notes) expect((n.beat % s.beatsPerBar) + n.beats, `note at beat ${n.beat} crosses a barline`).toBeLessThanOrEqual(s.beatsPerBar);
      for (const n of s.notes) expect(n.midi >= 48 && n.midi <= 72, `${n.midi}`).toBe(true);
      for (const hand of ["R", "L"] as const)
        for (const bar of barsFor(s.notes, hand, s.beatsPerBar, nBars)) expect(bar.reduce((a, t) => a + t.beats, 0)).toBe(s.beatsPerBar);
      if (s.hands === "Both hands") expect(s.notes.some((n) => n.hand === "L")).toBe(true);
      // Low notes belong on the bass staff, so they never need a stack of ledger lines.
      for (const n of s.notes) if (n.hand === "R") expect(n.midi, `${s.id} right hand note ${n.midi}`).toBeGreaterThanOrEqual(55);
    });
  }
});
