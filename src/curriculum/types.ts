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
}
