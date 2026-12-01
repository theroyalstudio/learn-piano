import type { Evaluation, ExpectedNote, Hand, HandStats, NoteResult, PlayedNote, Summary } from "./types";

export interface TimingOptions {
  /** Time of beat 0, ms on the performance.now() clock. */
  startMs: number;
  msPerBeat: number;
  /** Right pitch within ± this many ms counts as on time. */
  innerMs: number;
  /** A played note further than this from an expected note is never matched to it. */
  outerMs: number;
}

/** Timing windows per stage: wide and forgiving at first, narrower as you progress. */
export function windowsForStage(stage: number): { innerMs: number; outerMs: number } {
  if (stage <= 1) return { innerMs: 150, outerMs: 400 };
  if (stage <= 3) return { innerMs: 110, outerMs: 350 };
  if (stage <= 5) return { innerMs: 80, outerMs: 300 };
  return { innerMs: 60, outerMs: 250 };
}

/**
 * Compares what was played with what was expected.
 *
 * Expected notes are taken in time order. Each one takes the nearest unused played note of the same
 * pitch inside its outer window; inside the inner window it is correct, otherwise early or late.
 * An expected note with no right pitch takes the nearest unused wrong pitch inside its window as
 * "wrong", or else is "missed". Played notes left over are extras.
 */
export function evaluate(expected: ExpectedNote[], played: PlayedNote[], t: TimingOptions): Evaluation {
  const order = expected.map((e, i) => ({ e, i, at: t.startMs + e.beat * t.msPerBeat })).sort((a, b) => a.at - b.at || a.e.midi - b.e.midi);
  const used = new Set<PlayedNote>();
  const results: NoteResult[] = new Array(expected.length);

  // First pass: right pitches, so a wrong note never steals a right one.
  const pending: typeof order = [];
  for (const item of order) {
    const hit = nearest(played, used, item.at, t.outerMs, (p) => p.midi === item.e.midi);
    if (!hit) {
      pending.push(item);
      continue;
    }
    used.add(hit);
    const offset = hit.on - item.at;
    results[item.i] = {
      expected: item.e,
      verdict: Math.abs(offset) <= t.innerMs ? "correct" : offset < 0 ? "early" : "late",
      played: hit,
      offsetMs: offset,
      durationRatio: hit.off === null ? null : (hit.off - hit.on) / (item.e.beats * t.msPerBeat),
    };
  }

  // Second pass: wrong pitches in place of the notes still unmatched.
  for (const item of pending) {
    const hit = nearest(played, used, item.at, t.outerMs, () => true);
    if (hit) used.add(hit);
    results[item.i] = {
      expected: item.e,
      verdict: hit ? "wrong" : "missed",
      played: hit,
      offsetMs: hit ? hit.on - item.at : null,
      durationRatio: null,
    };
  }

  const extras = played.filter((p) => !used.has(p));
  return { results, extras, summary: summarize(results, extras.length) };
}

function nearest(played: PlayedNote[], used: Set<PlayedNote>, at: number, outer: number, ok: (p: PlayedNote) => boolean) {
  let best: PlayedNote | null = null;
  for (const p of played) {
    if (used.has(p) || !ok(p)) continue;
    const d = Math.abs(p.on - at);
    if (d <= outer && (!best || d < Math.abs(best.on - at))) best = p;
  }
  return best;
}

function stats(values: number[]): { mean: number | null; spread: number | null } {
  if (values.length === 0) return { mean: null, spread: null };
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  if (values.length < 2) return { mean, spread: null };
  const variance = values.reduce((a, v) => a + (v - mean) ** 2, 0) / (values.length - 1);
  return { mean, spread: Math.sqrt(variance) };
}

export function summarize(results: NoteResult[], extra: number): Summary {
  const count = (v: string) => results.filter((r) => r.verdict === v).length;
  const right = results.filter((r) => r.verdict === "correct" || r.verdict === "early" || r.verdict === "late");
  const timing = stats(right.map((r) => r.offsetMs!));
  const durations = right.map((r) => r.durationRatio).filter((d): d is number => d !== null);
  const byHand: Partial<Record<Hand, HandStats>> = {};
  for (const hand of ["L", "R"] as const) {
    const mine = results.filter((r) => r.expected.hand === hand);
    if (mine.length === 0) continue;
    const mineRight = mine.filter((r) => r.verdict === "correct" || r.verdict === "early" || r.verdict === "late");
    const s = stats(mineRight.map((r) => r.offsetMs!));
    byHand[hand] = {
      notes: mine.length,
      rightPitch: mineRight.length,
      onTime: mine.filter((r) => r.verdict === "correct").length,
      meanOffsetMs: s.mean,
      spreadMs: s.spread,
    };
  }
  const n = results.length;
  return {
    notes: n,
    accuracy: n ? right.length / n : 0,
    onTime: n ? count("correct") / n : 0,
    correct: count("correct"),
    early: count("early"),
    late: count("late"),
    wrong: count("wrong"),
    missed: count("missed"),
    extra,
    meanOffsetMs: timing.mean,
    spreadMs: timing.spread,
    meanDurationRatio: durations.length ? durations.reduce((a, b) => a + b, 0) / durations.length : null,
    byHand,
  };
}
