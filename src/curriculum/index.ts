import { STAGE_0 } from "./stage0";
import { STAGE_1 } from "./stage1";
import { STAGE_2 } from "./stage2";
import type { Lesson, Stage } from "./types";

export const STAGES: Stage[] = [STAGE_0, STAGE_1, STAGE_2];

export const LESSONS: Lesson[] = STAGES.flatMap((s) => s.lessons);

export function lessonById(id: string): Lesson | undefined {
  return LESSONS.find((l) => l.id === id);
}

/** A stable id for each interactive step, used to record passes. */
export function stepKey(lesson: Lesson, index: number): string {
  const step = lesson.steps[index];
  switch (step.kind) {
    case "exercise":
      return step.exercise.id;
    case "drill":
      return `${lesson.id}:${step.drill.id}`;
    case "selfcheck":
      return `${lesson.id}:${step.id}`;
    default:
      return `${lesson.id}:${step.kind}`;
  }
}
