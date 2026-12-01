import { describe, expect, it } from "vitest";
import { DrillRunner, scoreDrill, type DrillSpec } from "../src/engine/drill";

const spec: DrillSpec = {
  id: "t",
  title: "t",
  instruction: "",
  rounds: 3,
  timeLimitMs: 3000,
  passRate: 0.66,
  skills: [],
  prompt: (i) => ({ text: ["C", "D", "E"][i], accept: (m) => m % 12 === [0, 2, 4][i], show: [] }),
};

describe("drills", () => {
  it("records one answer per prompt, a first wrong try counting against it", () => {
    const d = new DrillRunner(spec, 0, 1);
    expect(d.key(60, 1000)).toBe(true); // C in 1 s
    expect(d.key(65, 1500)).toBe(false); // wrong
    expect(d.key(64, 1800)).toBe(false); // wrong again: not counted twice
    expect(d.key(50, 2000)).toBe(true); // D
    expect(d.key(76, 7000)).toBe(true); // E, but slow (5 s)
    const s = d.snapshot;
    expect(s.done).toBe(true);
    expect(s.answers.map((a) => a.right)).toEqual([true, false, true]);
    const score = scoreDrill(spec, s.answers);
    expect(score.right).toBe(2);
    expect(score.fluent).toBe(1);
    expect(score.passed).toBe(false);
  });

  it("passes when enough answers are right and quick", () => {
    const d = new DrillRunner(spec, 0, 1);
    d.key(60, 500);
    d.key(62, 1000);
    d.key(64, 1500);
    expect(scoreDrill(spec, d.snapshot.answers)).toMatchObject({ right: 3, fluent: 3, passed: true });
  });

  it("supports button answers", () => {
    const ear: DrillSpec = { ...spec, rounds: 1, prompt: () => ({ text: "Which way?", choices: ["Up", "Down"], answer: "Up", show: [] }) };
    const d = new DrillRunner(ear, 0);
    expect(d.key(60, 10)).toBeNull();
    expect(d.choose("Up", 900)).toBe(true);
    expect(d.snapshot.done).toBe(true);
  });
});
