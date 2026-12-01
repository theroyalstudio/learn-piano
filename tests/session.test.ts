import { describe, expect, it } from "vitest";
import { Session } from "../src/core/session";
import type { KeyRange } from "../src/core/types";

function make(range: KeyRange | null = null) {
  const saved: KeyRange[] = [];
  const s = new Session(range, (r) => saved.push(r));
  return { s, saved };
}

describe("session", () => {
  it("records press time, release time, duration and velocity", () => {
    const { s } = make();
    s.handle({ type: "noteon", midi: 60, velocity: 90, time: 1000, source: "midi" });
    expect(s.getSnapshot().held.get(60)).toEqual({ velocity: 90, source: "midi" });
    s.handle({ type: "noteoff", midi: 60, time: 1420, source: "midi" });
    const [n] = s.getSnapshot().log;
    expect(n).toMatchObject({ midi: 60, velocity: 90, on: 1000, off: 1420 });
    expect(n.off! - n.on).toBe(420);
    expect(s.getSnapshot().held.size).toBe(0);
  });

  it("closes the right entry when the same note is played twice", () => {
    const { s } = make();
    s.handle({ type: "noteon", midi: 62, velocity: 70, time: 0, source: "mouse" });
    s.handle({ type: "noteoff", midi: 62, time: 100, source: "mouse" });
    s.handle({ type: "noteon", midi: 62, velocity: 80, time: 200, source: "mouse" });
    s.handle({ type: "noteoff", midi: 62, time: 450, source: "mouse" });
    const log = s.getSnapshot().log;
    expect(log.map((n) => [n.on, n.off])).toEqual([[200, 450], [0, 100]]);
  });

  it("measures the range from the first two MIDI notes during calibration", () => {
    const { s, saved } = make();
    s.startCalibration();
    s.handle({ type: "noteon", midi: 48, velocity: 60, time: 0, source: "midi" });
    s.handle({ type: "noteon", midi: 84, velocity: 60, time: 10, source: "midi" });
    expect(s.getSnapshot().range).toEqual({ low: 48, high: 84 });
    expect(saved).toEqual([{ low: 48, high: 84 }]);
    expect(s.getSnapshot().calibration.step).toBe("idle");
  });

  it("follows an octave button press, but only for MIDI notes", () => {
    const { s, saved } = make({ low: 48, high: 84 });
    s.handle({ type: "noteon", midi: 30, velocity: 60, time: 0, source: "mouse" });
    expect(s.getSnapshot().range).toEqual({ low: 48, high: 84 });
    s.handle({ type: "noteon", midi: 40, velocity: 60, time: 5, source: "midi" });
    expect(s.getSnapshot().range).toEqual({ low: 36, high: 72 });
    expect(s.getSnapshot().shiftNotice).toEqual({ octaves: -1, at: 5 });
    expect(saved).toHaveLength(1);
  });

  it("releases everything from a device that was unplugged", () => {
    const { s } = make();
    s.handle({ type: "noteon", midi: 60, velocity: 60, time: 0, source: "midi" });
    s.handle({ type: "noteon", midi: 64, velocity: 60, time: 0, source: "midi" });
    s.handle({ type: "noteon", midi: 67, velocity: 60, time: 0, source: "mouse" });
    s.handle({ type: "sustain", down: true, time: 0, source: "midi" });
    s.releaseAll("midi", 50);
    expect([...s.getSnapshot().held.keys()]).toEqual([67]);
    expect(s.getSnapshot().pedal).toBe(false);
  });
});
