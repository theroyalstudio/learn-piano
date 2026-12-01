import { LESSONS, lessonById, stepKey } from "../curriculum";
import type { Lesson } from "../curriculum/types";
import { dayKey, lessonProgress, type LessonProgress } from "./derive";
import type { Attempt } from "./types";

/** Plain names for the skills the course trains. */
export const SKILL_NAMES: Record<string, string> = {
  "geography.black": "Black key groups",
  "geography.letters": "Finding white keys",
  "geography.octaves": "Octaves",
  "technique.fingers": "Finger numbers",
  "rhythm.pulse": "Steady beat",
  "lh.pulse": "Left hand beat",
  "ear.direction": "Hearing up and down",
  "rh.five-finger": "Right hand, C position",
  "lh.five-finger": "Left hand, C position",
  "rhythm.values": "Note lengths",
  "rhythm.rests": "Rests",
  "reading.landmarks": "Landmark notes",
  "reading.steps": "Reading steps",
  "reading.skips": "Reading skips",
  "hands.alternate": "Hands taking turns",
  "ear.copy": "Playing by ear",
};

interface StepRef {
  lesson: Lesson;
  index: number;
  key: string;
  skills: string[];
  graded: boolean;
}

const STEPS: StepRef[] = LESSONS.flatMap((lesson) =>
  lesson.steps.map((s, index) => ({
    lesson,
    index,
    key: stepKey(lesson, index),
    skills: s.kind === "exercise" ? s.exercise.skills : s.kind === "drill" ? s.drill.skills : [],
    graded: s.kind === "exercise" || s.kind === "drill",
  })),
);
const STEP_BY_KEY = new Map(STEPS.map((s) => [s.key, s]));

export function allProgress(attempts: readonly Attempt[]): Map<string, LessonProgress> {
  const map = new Map<string, LessonProgress>();
  for (const l of LESSONS) map.set(l.id, lessonProgress(l, l.steps.map((_, i) => stepKey(l, i)), attempts));
  return map;
}

/** How well an attempt went, 0–1: a pass is 1, a near miss counts for part. */
function quality(a: Attempt): number {
  if (a.passed) return 1;
  const d = a.detail ?? {};
  const share = typeof d.accuracy === "number" ? d.accuracy : typeof d.rate === "number" ? d.rate : 0;
  return 0.8 * share;
}

export interface SkillScore {
  skill: string;
  name: string;
  /** 0–1, recent attempts weigh most. */
  score: number;
  attempts: number;
  lastAt: number;
}

export function skillScores(attempts: readonly Attempt[]): SkillScore[] {
  const acc = new Map<string, SkillScore>();
  for (const a of [...attempts].sort((x, y) => x.at - y.at)) {
    const step = STEP_BY_KEY.get(a.step);
    if (!step?.graded) continue;
    for (const skill of step.skills) {
      const prev = acc.get(skill);
      const q = quality(a);
      acc.set(skill, {
        skill,
        name: SKILL_NAMES[skill] ?? skill,
        score: prev ? prev.score * 0.6 + q * 0.4 : q,
        attempts: (prev?.attempts ?? 0) + 1,
        lastAt: a.at,
      });
    }
  }
  return [...acc.values()].sort((a, b) => a.score - b.score);
}

/** Days to wait before reviewing a step, by how many different days it has been passed on. */
const INTERVALS = [1, 2, 4, 7, 14, 30];

function addDays(day: string, n: number): string {
  const [y, m, d] = day.split("-").map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12).getTime());
}

export interface ReviewItem {
  lesson: Lesson;
  index: number;
  dueDay: string;
}

/** Graded steps of finished lessons whose review date has come, most overdue first. */
export function reviewsDue(progress: Map<string, LessonProgress>, today: string): ReviewItem[] {
  const out: ReviewItem[] = [];
  for (const s of STEPS) {
    if (!s.graded || progress.get(s.lesson.id)?.state !== "done") continue;
    const p = progress.get(s.lesson.id)!.steps[s.index].progress;
    if (!p.passDays.length) continue;
    const last = p.passDays[p.passDays.length - 1];
    const due = addDays(last, INTERVALS[Math.min(p.passDays.length - 1, INTERVALS.length - 1)]);
    if (due <= today) out.push({ lesson: s.lesson, index: s.index, dueDay: due });
  }
  return out.sort((a, b) => a.dueDay.localeCompare(b.dueDay));
}

/** The lesson to work on now: one ready to finish on its second day first, else the first open lesson whose prerequisites are passed. */
export function suggestLesson(progress: Map<string, LessonProgress>, today: string): Lesson | undefined {
  const state = (id: string) => progress.get(id)?.state;
  const ready = (l: Lesson) => l.prerequisites.every((p) => state(p) === "done" || state(p) === "again");
  const due = LESSONS.find((l) => state(l.id) === "again" && (progress.get(l.id)!.firstPassDay ?? today) < today);
  return due ?? LESSONS.find((l) => state(l.id) !== "done" && state(l.id) !== "again" && ready(l));
}

export interface PlanItem {
  kind: "review" | "lesson" | "drill" | "play";
  minutes: number;
  title: string;
  detail: string;
  lessonId?: string;
  step?: number;
  /** Something counting toward this item was already done today. */
  doneToday: boolean;
}

/** Twenty minutes: a review, the next lesson, a drill for the weakest skill, then something to enjoy. */
export function todayPlan(attempts: readonly Attempt[], now = Date.now()): PlanItem[] {
  const today = dayKey(now);
  const progress = allProgress(attempts);
  const todays = attempts.filter((a) => dayKey(a.at) === today);
  const passedToday = (key: string) => todays.some((a) => a.step === key && a.passed);
  const items: PlanItem[] = [];

  const lesson = suggestLesson(progress, today);
  const review = reviewsDue(progress, today).find((r) => r.lesson !== lesson);
  if (review) {
    const key = stepKey(review.lesson, review.index);
    items.push({
      kind: "review",
      minutes: 3,
      title: stepTitleOf(review.lesson, review.index),
      detail: `From lesson ${review.lesson.id}, ${review.lesson.title}. Keeping it fresh.`,
      lessonId: review.lesson.id,
      step: review.index,
      doneToday: passedToday(key),
    });
  }

  if (lesson) {
    const p = progress.get(lesson.id)!;
    items.push({
      kind: "lesson",
      minutes: review ? 9 : 12,
      title: `${lesson.id} ${lesson.title}`,
      detail: p.state === "again" ? "Passed yesterday or before. Pass it again today to finish it." : lesson.objective,
      lessonId: lesson.id,
      step: p.next,
      doneToday: todays.some((a) => a.lessonId === lesson.id),
    });
  }

  // Weakest skill with something to practise in a lesson already begun.
  const begun = (id: string) => progress.get(id)?.state !== "new";
  for (const s of skillScores(attempts)) {
    if (s.score >= 0.85) break;
    const candidates = STEPS.filter((st) => st.graded && st.skills.includes(s.skill) && begun(st.lesson.id) && st.lesson !== lesson);
    const pick = candidates.find((c) => c.lesson.steps[c.index].kind === "drill") ?? candidates[0];
    if (!pick) continue;
    items.push({
      kind: "drill",
      minutes: 4,
      title: stepTitleOf(pick.lesson, pick.index),
      detail: `${s.name} is your weakest skill right now (${Math.round(s.score * 100)}%).`,
      lessonId: pick.lesson.id,
      step: pick.index,
      doneToday: passedToday(pick.key),
    });
    break;
  }

  items.push({
    kind: "play",
    minutes: Math.max(3, 20 - items.reduce((a, i) => a + i.minutes, 0)),
    title: "Play a song",
    detail: progress.get("2.1")?.state !== "new" ? "Pick one from Songs: learn it slowly, or play one you already know." : "Pick a Level 1 tune from Songs. Listen first, then play at your own pace.",
    doneToday: false,
  });
  return items;
}

function stepTitleOf(lesson: Lesson, index: number): string {
  const s = lesson.steps[index];
  return s.kind === "exercise" ? s.exercise.title : s.kind === "drill" ? s.drill.title : lesson.title;
}

export { lessonById };
