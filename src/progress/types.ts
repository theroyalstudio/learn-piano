/** One recorded try at a lesson step. Stored in IndexedDB; everything else is derived from these. */
export interface Attempt {
  id?: number;
  /** Lesson id, e.g. "1.2", or "practice" for free practice. */
  lessonId: string;
  /** Which step, from stepKey(). */
  step: string;
  /** ms since 1970 (Date.now()). */
  at: number;
  passed: boolean;
  kind: "exercise" | "drill" | "connect" | "calibrate" | "selfcheck" | "routine";
  /** Small numbers worth keeping for the learner model and the Progress screen. */
  detail?: Record<string, number | string | null>;
}
