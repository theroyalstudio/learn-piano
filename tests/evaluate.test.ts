import { describe, expect, it } from "vitest";
import { evaluate } from "../src/engine/evaluate";
import type { ExpectedNote, PlayedNote } from "../src/engine/types";

const T = { startMs: 1000, msPerBeat: 1000, innerMs: 100, outerMs: 400 }; // 60 bpm
const scale: ExpectedNote[] = [60, 62, 64, 65, 67].map((midi, i) => ({ midi, beat: i, beats: 1, hand: "R" }));
const play = (midi: number, on: number, len = 900, velocity = 80): PlayedNote => ({ midi, on, off: on + len, velocity });

describe("evaluate", () => {
  it("scores a clean performance as all correct", () => {
    const played = scale.map((e) => play(e.midi, 1000 + e.beat * 1000 + 10));
    const { summary, results } = evaluate(scale, played, T);
    expect(results.every((r) => r.verdict === "correct")).toBe(true);
    expect(summary.accuracy).toBe(1);
    expect(summary.onTime).toBe(1);
    expect(summary.meanOffsetMs).toBeCloseTo(10);
    expect(summary.spreadMs).toBeCloseTo(0);
    expect(summary.meanDurationRatio).toBeCloseTo(0.9);
  });

  it("marks right notes outside the inner window as early or late", () => {
    const played = [play(60, 1000), play(62, 1800), play(64, 3250), play(65, 4000), play(67, 5000)];
    const r = evaluate(scale, played, T).results.map((x) => x.verdict);
    expect(r).toEqual(["correct", "early", "late", "correct", "correct"]);
  });

  it("finds a wrong note in place of the expected one", () => {
    const played = [play(60, 1000), play(62, 2000), play(65, 3000), play(65, 4000), play(67, 5000)];
    const { results, summary } = evaluate(scale, played, T);
    expect(results[2].verdict).toBe("wrong");
    expect(results[2].played?.midi).toBe(65);
    expect(results[3].verdict).toBe("correct");
    expect(summary.wrong).toBe(1);
    expect(summary.extra).toBe(0);
  });

  it("does not let a wrong note steal the next right note", () => {
    // An F is played in place of E, then F again on time: the on-time F stays matched to F.
    const played = [play(60, 1000), play(62, 2000), play(65, 3350), play(65, 4000), play(67, 5000)];
    const { results, summary } = evaluate(scale, played, T);
    expect(results[3].verdict).toBe("correct");
    expect(results[3].played?.on).toBe(4000);
    expect(results[2].verdict).toBe("wrong");
    expect(summary.extra).toBe(0);
  });

  it("reports missed notes and extra notes", () => {
    const played = [play(60, 1000), play(62, 2000), play(67, 5000), play(70, 8000)];
    const { results, summary } = evaluate(scale, played, T);
    expect(results.map((r) => r.verdict)).toEqual(["correct", "correct", "missed", "missed", "correct"]);
    expect(summary.missed).toBe(2);
    expect(summary.extra).toBe(1);
  });

  it("matches chords regardless of the order the keys went down", () => {
    const chord: ExpectedNote[] = [60, 64, 67].map((midi) => ({ midi, beat: 0, beats: 2, hand: "L" }));
    const played = [play(67, 1005), play(60, 1012), play(64, 1020)];
    const { summary } = evaluate(chord, played, T);
    expect(summary.correct).toBe(3);
  });

  it("matches repeated notes to the nearest attempt each", () => {
    const repeated: ExpectedNote[] = [0, 1, 2, 3].map((beat) => ({ midi: 60, beat, beats: 1, hand: "R" }));
    const played = [play(60, 1020), play(60, 2050), play(60, 2980), play(60, 4010)];
    const { results } = evaluate(repeated, played, T);
    expect(results.map((r) => Math.round(r.offsetMs!))).toEqual([20, 50, -20, 10]);
  });

  it("measures steadiness and rushing per hand", () => {
    const both: ExpectedNote[] = [
      ...[0, 1, 2, 3].map((beat) => ({ midi: 72, beat, beats: 1, hand: "R" as const })),
      ...[0, 1, 2, 3].map((beat) => ({ midi: 48, beat, beats: 1, hand: "L" as const })),
    ];
    const played = [
      ...[0, 1, 2, 3].map((b) => play(72, 1000 + b * 1000)),
      ...[0, 1, 2, 3].map((b, i) => play(48, 1000 + b * 1000 + [60, -60, 80, -40][i])),
    ];
    const { summary } = evaluate(both, played, T);
    expect(summary.byHand.R?.spreadMs).toBeCloseTo(0);
    expect(summary.byHand.L!.spreadMs!).toBeGreaterThan(50);
    expect(summary.byHand.L?.meanOffsetMs).toBeCloseTo(10);
  });

  it("handles an empty performance", () => {
    const { summary } = evaluate(scale, [], T);
    expect(summary.missed).toBe(5);
    expect(summary.accuracy).toBe(0);
    expect(summary.meanOffsetMs).toBeNull();
  });
});
