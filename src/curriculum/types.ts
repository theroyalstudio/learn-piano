import type { DrillSpec } from "../engine/drill";
import type { ExpectedNote } from "../engine/types";

export type Mode = "wait" | "tempo";

/** What a tempo attempt must reach to count as a pass. */
export interface PassCriteria {
  /** Share of notes at the right pitch, 0–1. */
  accuracy: number;
  /** Maximum timing spread (standard deviation), ms. Omit for untimed exercises. */
  spreadMs?: number;
  /** Maximum average early or late, ms. */
  meanOffsetMs?: number;
  /** Lowest tempo that counts. */
  minBpm?: number;
  /** Each right note must be held for at least this share of its written length (0.8 = 80%), allowing one slip. */
  minHold?: number;
  /** No notes may be played where the music has rests or silence. */
  noExtra?: boolean;
}

export interface Exercise {
  id: string;
  title: string;
  /** One line telling the player what to do. */
  instruction: string;
  notes: ExpectedNote[];
  bpm: number;
  beatsPerBar: number;
  modes: Mode[];
  /** Skills this exercise trains, used by the learner model. */
  skills: string[];
  pass: PassCriteria;
  /**
   * How the music is shown. "names": letter names in a strip (Stage 1). "staff": notes on a grand staff with names
   * under them. "read": staff only, no names, and keys on the keyboard are marked only if you hesitate or slip.
   */
  display?: "names" | "staff" | "read";
}

/** One interactive part of a lesson. */
export type LessonStep =
  | { kind: "exercise"; exercise: Exercise }
  | { kind: "drill"; drill: DrillSpec }
  | { kind: "connect" }
  | { kind: "calibrate" }
  | { kind: "selfcheck"; id: string; title: string; items: string[] }
  | { kind: "routine" };

export interface Lesson {
  /** "1.2": stage, then lesson. */
  id: string;
  stage: number;
  title: string;
  /** What you will be able to do. */
  objective: string;
  /** Why it matters. */
  why: string;
  /** Lesson ids to finish first. */
  prerequisites: string[];
  /** Short theory, one paragraph per entry. **bold** is allowed. */
  explanation: string[];
  /** Something to do away from the screen: tapping, singing, posture. */
  practical?: string;
  steps: LessonStep[];
  /**
   * "once": done when every step is passed.
   * "twoDays": every step passed, on two different days, so the skill is known to stick.
   */
  gate: "once" | "twoDays";
}

export interface Stage {
  number: number;
  title: string;
  summary: string;
  lessons: Lesson[];
}
