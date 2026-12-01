import { describe, expect, it } from "vitest";
import { parseMidi } from "../src/midi/parse";

describe("parseMidi", () => {
  it("reads note on with velocity and keeps the event's own timestamp", () => {
    expect(parseMidi([0x90, 60, 100], 1234.5)).toEqual({ type: "noteon", midi: 60, velocity: 100, time: 1234.5, source: "midi" });
  });

  it("treats note on with velocity 0 as note off, like most keyboards send it", () => {
    expect(parseMidi([0x90, 60, 0], 10)).toEqual({ type: "noteoff", midi: 60, time: 10, source: "midi" });
    expect(parseMidi([0x80, 62, 64], 11)).toEqual({ type: "noteoff", midi: 62, time: 11, source: "midi" });
  });

  it("reads notes on any channel unless a channel is chosen", () => {
    expect(parseMidi([0x93, 60, 90], 0)?.type).toBe("noteon");
    expect(parseMidi([0x93, 60, 90], 0, 0)).toBeNull();
    expect(parseMidi([0x93, 60, 90], 0, 3)?.type).toBe("noteon");
  });

  it("reads the sustain pedal (CC 64)", () => {
    expect(parseMidi([0xb0, 64, 127], 5)).toEqual({ type: "sustain", down: true, time: 5, source: "midi" });
    expect(parseMidi([0xb0, 64, 0], 6)).toEqual({ type: "sustain", down: false, time: 6, source: "midi" });
  });

  it("ignores clock, active sensing, pitch bend, mod wheel and aftertouch", () => {
    expect(parseMidi([0xf8], 0)).toBeNull();
    expect(parseMidi([0xfe], 0)).toBeNull();
    expect(parseMidi([0xe0, 0, 64], 0)).toBeNull();
    expect(parseMidi([0xb0, 1, 50], 0)).toBeNull();
    expect(parseMidi([0xd0, 80], 0)).toBeNull();
    expect(parseMidi([0xa0, 60, 80], 0)).toBeNull();
    expect(parseMidi([], 0)).toBeNull();
  });
});
