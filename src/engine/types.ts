export type Hand = "L" | "R";

/** One note an exercise expects, positioned in beats from the start (beat 0). */
export interface ExpectedNote {
  midi: number;
  beat: number;
  /** Written length in beats: 1 = quarter note in 4/4. */
  beats: number;
  hand: Hand;
  finger?: 1 | 2 | 3 | 4 | 5;
}

/** A note as played, times in ms on the performance.now() clock. */
export interface PlayedNote {
  midi: number;
  on: number;
  off: number | null;
  velocity: number;
}

export type Verdict = "correct" | "early" | "late" | "wrong" | "missed";

export interface NoteResult {
  expected: ExpectedNote;
  verdict: Verdict;
  /** The note that was played for it: the right one, or a wrong pitch in its place. */
  played: PlayedNote | null;
  /** Played time minus expected time, ms; null when nothing was matched. */
  offsetMs: number | null;
  /** Held length divided by written length; null when unknown. */
  durationRatio: number | null;
}

export interface HandStats {
  notes: number;
  rightPitch: number;
  onTime: number;
  meanOffsetMs: number | null;
  spreadMs: number | null;
}

export interface Summary {
  notes: number;
  /** Share of expected notes played at the right pitch, 0–1, whatever the timing. */
  accuracy: number;
  /** Share of expected notes played at the right pitch inside the inner window. */
  onTime: number;
  correct: number;
  early: number;
  late: number;
  wrong: number;
  missed: number;
  extra: number;
  /** Average signed timing error over right-pitch notes: negative = rushing. */
  meanOffsetMs: number | null;
  /** Standard deviation of the timing error: how steady the playing was. */
  spreadMs: number | null;
  meanDurationRatio: number | null;
  byHand: Partial<Record<Hand, HandStats>>;
}

export interface Evaluation {
  results: NoteResult[];
  extras: PlayedNote[];
  summary: Summary;
}
