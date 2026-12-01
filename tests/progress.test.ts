import { describe, expect, it } from "vitest";
import { LESSONS, stepKey } from "../src/curriculum";
import { canFinishToday, dayKey, lessonProgress } from "../src/progress/derive";
import type { Attempt } from "../src/progress/types";

const lesson = (id: string) => LESSONS.find((l) => l.id === id)!;
const keys = (id: string) => lesson(id).steps.map((_, i) => stepKey(lesson(id), i));
const day1 = new Date(2026, 11, 1, 10).getTime();
const day2 = new Date(2026, 11, 2, 9).getTime();

function attempt(id: string, i: number, passed: boolean, at: number): Attempt {
  const l = lesson(id);
  return { lessonId: id, step: stepKey(l, i), passed, at, kind: l.steps[i].kind as Attempt["kind"] };
}

describe("lesson progress", () => {
  it("is new with no attempts, and points at the first step", () => {
    const p = lessonProgress(lesson("1.1"), keys("1.1"), []);
    expect(p.state).toBe("new");
    expect(p.next).toBe(0);
  });

  it("a once-gated lesson is done when every step passes", () => {
    const a = [attempt("1.1", 0, true, day1), attempt("1.1", 1, false, day1)];
    let p = lessonProgress(lesson("1.1"), keys("1.1"), a);
    expect(p.state).toBe("started");
    expect(p.next).toBe(1);
    p = lessonProgress(lesson("1.1"), keys("1.1"), [...a, attempt("1.1", 1, true, day1)]);
    expect(p.state).toBe("done");
  });

  it("a two-day lesson needs passes on two different days", () => {
    const first = [attempt("1.2", 0, true, day1), attempt("1.2", 0, true, day1 + 3600_000)];
    const p = lessonProgress(lesson("1.2"), keys("1.2"), first);
    expect(p.state).toBe("again");
    expect(canFinishToday(p, dayKey(day1))).toBe(false);
    expect(canFinishToday(p, dayKey(day2))).toBe(true);
    expect(lessonProgress(lesson("1.2"), keys("1.2"), [...first, attempt("1.2", 0, true, day2)]).state).toBe("done");
  });

  it("failed attempts never count as passes", () => {
    const p = lessonProgress(lesson("1.2"), keys("1.2"), [attempt("1.2", 0, false, day1), attempt("1.2", 0, false, day2)]);
    expect(p.state).toBe("started");
  });

  it("gives every step in the course a distinct key", () => {
    const all = LESSONS.flatMap((l) => l.steps.map((_, i) => stepKey(l, i)));
    expect(new Set(all).size).toBe(all.length);
  });
});
