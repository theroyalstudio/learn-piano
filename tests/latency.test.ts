import { describe, expect, it } from "vitest";
import { measureLatency } from "../src/audio/Metronome";

const clicks = Array.from({ length: 12 }, (_, i) => 1000 + i * 750);

describe("latency", () => {
  it("returns the median delay, ignoring the first taps", () => {
    const taps = clicks.map((c, i) => c + (i < 3 ? 300 : 40 + (i % 3) * 5));
    expect(measureLatency(clicks, taps)).toBe(45);
  });
  it("ignores a stray tap far from any click", () => {
    const taps = [...clicks.slice(3).map((c) => c + 30), clicks[5] + 370];
    expect(measureLatency(clicks, taps)).toBe(30);
  });
  it("needs enough taps", () => {
    expect(measureLatency(clicks, [clicks[4] + 20])).toBeNull();
  });
});
