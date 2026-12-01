import type { Lesson } from "../curriculum/types";
import type { Attempt } from "./types";

/** Local calendar day, "2026-12-01". Two passes count as two days only if they fall on different local dates. */
export function dayKey(at: number): string {
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Steps that are skill checks; these need a second day under the two-day gate. */
const GRADED = new Set<Attempt["kind"]>(["exercise", "drill"]);

export interface StepProgress {
  tries: number;
  passes: number;
  /** Distinct days with a pass. */
  passDays: string[];
}

export function stepProgress(attempts: readonly Attempt[], step: string): StepProgress {
  let tries = 0;
  let passes = 0;
  const days = new Set<string>();
  for (const a of attempts) {
    if (a.step !== step) continue;
    tries++;
    if (a.passed) {
      passes++;
      days.add(dayKey(a.at));
    }
  }
  return { tries, passes, passDays: [...days].sort() };
}

export type LessonState =
  /** Nothing tried yet. */
  | "new"
  /** Some steps tried or passed. */
  | "started"
  /** Every step passed, but a two-day lesson still needs a pass on another day. */
  | "again"
  | "done";

export interface LessonProgress {
  state: LessonState;
  /** Per step, in order: passed at least once, and passed enough (days) to count. */
  steps: { key: string; kind: Attempt["kind"]; progress: StepProgress; passed: boolean; complete: boolean }[];
  /** Index of the first step not yet passed, or of the first not complete, or 0. */
  next: number;
  /** For "again": the day it was first fully passed, so the screen can say "come back tomorrow". */
  firstPassDay: string | null;
}

export function lessonProgress(lesson: Lesson, keys: string[], attempts: readonly Attempt[]): LessonProgress {
  const steps = lesson.steps.map((s, i) => {
    const progress = stepProgress(attempts, keys[i]);
    const passed = progress.passes > 0;
    const needDays = lesson.gate === "twoDays" && GRADED.has(s.kind as Attempt["kind"]) ? 2 : 1;
    return { key: keys[i], kind: s.kind as Attempt["kind"], progress, passed, complete: progress.passDays.length >= needDays };
  });
  const allPassed = steps.every((s) => s.passed);
  const allComplete = steps.every((s) => s.complete);
  const anyTried = steps.some((s) => s.progress.tries > 0);
  const state: LessonState = allComplete ? "done" : allPassed ? "again" : anyTried ? "started" : "new";
  let next = steps.findIndex((s) => !s.passed);
  if (next < 0) next = steps.findIndex((s) => !s.complete);
  if (next < 0) next = 0;
  const firstPassDay = allPassed ? steps.map((s) => s.progress.passDays[0]).sort().at(-1) ?? null : null;
  return { state, steps, next, firstPassDay };
}

/** True when a two-day lesson can be finished today (its first full pass was on an earlier day). */
export function canFinishToday(p: LessonProgress, today: string): boolean {
  return p.state === "again" && p.firstPassDay !== null && p.firstPassDay < today;
}
