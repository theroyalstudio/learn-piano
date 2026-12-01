import { describe, expect, it } from "vitest";
import { LESSONS } from "../src/curriculum";
import { lengthInBeats } from "../src/curriculum/notation";
import { barsFor } from "../src/notation/layout";

const exercises = LESSONS.flatMap((l) => l.steps.flatMap((s) => (s.kind === "exercise" ? [s.exercise] : [])));

describe("course content", () => {
  it("every exercise shown on the staff fills whole bars and lays out", () => {
    for (const e of exercises.filter((x) => (x.display ?? "names") !== "names")) {
      const bars = Math.ceil(lengthInBeats(e.notes) / e.beatsPerBar);
      for (const hand of ["R", "L"] as const) {
        const layout = barsFor(e.notes, hand, e.beatsPerBar, bars);
        for (const bar of layout) expect(bar.reduce((a, t) => a + t.beats, 0), e.id).toBe(e.beatsPerBar);
      }
    }
  });

  it("stays between C3 and C5, so it fits a 37-key keyboard", () => {
    for (const e of exercises) for (const n of e.notes) expect(n.midi >= 48 && n.midi <= 72, `${e.id} ${n.midi}`).toBe(true);
  });

  it("only lists prerequisites that exist and come earlier", () => {
    LESSONS.forEach((l, i) => {
      for (const p of l.prerequisites) {
        const j = LESSONS.findIndex((x) => x.id === p);
        expect(j, `${l.id} needs ${p}`).toBeGreaterThanOrEqual(0);
        expect(j, `${l.id} needs ${p}`).toBeLessThan(i);
      }
    });
  });

  it("has 21 lessons in the first three stages", () => {
    expect(LESSONS.length).toBe(21);
  });
});
