import { describe, expect, it } from "vitest";
import { LESSONS, stepKey } from "../src/curriculum";
import { allProgress, reviewsDue, skillScores, todayPlan } from "../src/progress/learner";
import { dayKey } from "../src/progress/derive";
import type { Attempt } from "../src/progress/types";

const L = (id: string) => LESSONS.find((l) => l.id === id)!;
const day = (d: number) => new Date(2026, 11, d, 10).getTime();
const pass = (id: string, i: number, at: number, passed = true, detail?: Attempt["detail"]): Attempt => ({
  lessonId: id,
  step: stepKey(L(id), i),
  at,
  passed,
  kind: L(id).steps[i].kind as Attempt["kind"],
  detail,
});

describe("learner model", () => {
  it("starts a new learner at lesson 0.1 with time to play", () => {
    const plan = todayPlan([], day(1));
    expect(plan[0]).toMatchObject({ kind: "lesson", lessonId: "0.1" });
    expect(plan.at(-1)!.kind).toBe("play");
    expect(plan.reduce((a, i) => a + i.minutes, 0)).toBe(20);
  });

  it("scores skills from recent attempts, with near misses counting for part", () => {
    const s = skillScores([pass("1.2", 0, day(1), false, { rate: 0.5 }), pass("1.2", 0, day(1) + 1000)]);
    const letters = s.find((x) => x.skill === "geography.letters")!;
    expect(letters.score).toBeCloseTo(0.4 * 0.6 + 0.4, 5);
  });

  it("schedules reviews further apart the more days a step was passed", () => {
    const a = [pass("1.2", 0, day(1)), pass("1.2", 0, day(2))];
    const p = allProgress(a);
    expect(reviewsDue(p, dayKey(day(3)))).toHaveLength(0);
    expect(reviewsDue(p, dayKey(day(4)))).toHaveLength(1);
  });

  it("asks to finish a two-day lesson first, and suggests a drill for a weak skill", () => {
    const a = [pass("1.1", 0, day(1)), pass("1.1", 1, day(1)), pass("1.2", 0, day(1)), pass("1.5", 0, day(1), false, { rate: 0.3 })];
    const plan = todayPlan(a, day(2));
    expect(plan.find((i) => i.kind === "lesson")!.lessonId).toBe("1.2");
    expect(plan.find((i) => i.kind === "drill")).toMatchObject({ lessonId: "1.5" });
  });
});
