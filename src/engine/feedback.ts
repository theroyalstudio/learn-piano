import { fullName, isBlack, pitchClass } from "../music/notes";
import type { Evaluation } from "./types";

export interface Feedback {
  /** One sentence: the single most useful thing to hear now. */
  headline: string;
  /** Optional second sentence with what to do next. */
  next?: string;
}

const ms = (v: number) => `${Math.round(Math.abs(v) / 10) * 10} ms`;

/**
 * Turns an evaluation into plain words. It picks one observation, in this order:
 * many errors, wrong notes, missed notes, a hand that is less steady, rushing or dragging,
 * uneven timing, then praise.
 */
export function feedbackFor(ev: Evaluation, opts: { innerMs: number }): Feedback {
  const s = ev.summary;
  const n = s.notes;
  const rightPitch = s.correct + s.early + s.late;

  if (n > 0 && rightPitch / n < 0.6) {
    return {
      headline: `${rightPitch} of ${n} notes were right.`,
      next: "Try it in wait mode first, or lower the tempo until every note is comfortable.",
    };
  }

  const wrong = ev.results.filter((r) => r.verdict === "wrong");
  if (wrong.length > 0) {
    const first = wrong[0];
    const more = wrong.length > 1 ? ` and ${wrong.length - 1} more` : "";
    return {
      headline: `You played ${fullName(first.played!.midi)} where ${fullName(first.expected.midi)} was written${more}.`,
      next: wrong.length === 1 ? "Everything else was right. Play it once more and watch that spot." : "Slow down a little and look one note ahead.",
    };
  }

  if (s.missed > 0) {
    return {
      headline: s.missed === 1 ? "One note was missed." : `${s.missed} notes were missed.`,
      next: "Keep going through a slip instead of stopping: the beat waits for no one.",
    };
  }

  const L = s.byHand.L;
  const R = s.byHand.R;
  if (L?.spreadMs != null && R?.spreadMs != null) {
    const [steady, shaky, shakyName] = L.spreadMs > R.spreadMs ? [R, L, "left"] : [L, R, "right"];
    if (shaky.spreadMs! > 1.5 * steady.spreadMs! && shaky.spreadMs! > opts.innerMs * 0.5) {
      const other = shakyName === "left" ? "right" : "left";
      return {
        headline: `Your ${other} hand is steady; your ${shakyName} hand is less even.`,
        next: `Play the ${shakyName} hand alone a few times, then put them together slowly.`,
      };
    }
  }

  const threshold = Math.max(35, opts.innerMs * 0.4);
  if (s.meanOffsetMs !== null && Math.abs(s.meanOffsetMs) > threshold) {
    return s.meanOffsetMs < 0
      ? { headline: `Right notes. You're ahead of the click by about ${ms(s.meanOffsetMs)}.`, next: "Wait for the click, then play with it." }
      : { headline: `Right notes. You're behind the click by about ${ms(s.meanOffsetMs)}.`, next: "Look one note ahead so your finger is ready before the click." };
  }

  if (s.spreadMs !== null && s.spreadMs > opts.innerMs * 0.6) {
    return {
      headline: "Every note right, but the timing is uneven.",
      next: "Count the beats out loud with the click. Steady matters more than fast.",
    };
  }

  if (s.early + s.late > 0) {
    return { headline: "Every note right, and nearly all of them on time.", next: "Once more, aiming for the very centre of each click." };
  }

  return { headline: "Every note right and steady.", next: n > 0 ? "Try it a little faster, or move on." : undefined };
}

/** Explains a wrong key in wait mode: which way to move and how far. */
export function describeMistake(played: number, expected: number): string {
  if (pitchClass(played) === pitchClass(expected)) {
    const octaves = Math.round((expected - played) / 12);
    const dir = octaves > 0 ? "higher" : "lower";
    return `Right note, wrong octave. Play ${fullName(expected)}, ${Math.abs(octaves) === 1 ? "one octave" : `${Math.abs(octaves)} octaves`} ${dir}.`;
  }
  const dir = expected > played ? "right" : "left";
  if (!isBlack(played) && !isBlack(expected)) {
    let steps = 0;
    const [lo, hi] = played < expected ? [played, expected] : [expected, played];
    for (let m = lo + 1; m <= hi; m++) if (!isBlack(m)) steps++;
    const count = steps === 1 ? "one white key" : `${steps} white keys`;
    return `That was ${fullName(played)}. ${fullName(expected)} is ${count} to the ${dir}.`;
  }
  const semis = Math.abs(expected - played);
  return `That was ${fullName(played)}. ${fullName(expected)} is ${semis === 1 ? "the very next key" : `${semis} keys`} to the ${dir}, counting black keys.`;
}
