/**
 * Prompt drills: the app asks ("Play any D"), you answer on the keyboard or with a button.
 * Used for keyboard geography, finger numbers and ear training.
 */

export interface DrillPrompt {
  /** What the app says, e.g. "D" or "Finger 3, left hand". */
  text: string;
  /** Smaller line under the prompt. */
  detail?: string;
  /** Keyboard answers: which played notes count as right. */
  accept?: (midi: number) => boolean;
  /** Button answers: the labels to offer and the right one. */
  choices?: string[];
  answer?: string;
  /** Keys to mark on the keyboard after a wrong answer, to show where it was. */
  show: number[];
  /** Notes to play to the learner when the prompt appears (ear training). */
  play?: number[][];
  /** Show this note on a staff instead of (or with) the text: reading drills. */
  staff?: number;
  /** Answer by playing these notes in order (copying a phrase by ear). A wrong note starts the phrase again. */
  sequence?: number[];
}

export interface DrillSpec {
  id: string;
  title: string;
  instruction: string;
  rounds: number;
  /** An answer slower than this counts as not yet fluent (ms). */
  timeLimitMs: number;
  /** Share of prompts answered right within the time limit needed to pass, 0–1. */
  passRate: number;
  /** Makes prompt number `i`; `rand` is a seeded 0–1 generator so drills can be tested. */
  prompt: (i: number, rand: () => number) => DrillPrompt;
  skills: string[];
}

export interface DrillAnswer {
  prompt: string;
  right: boolean;
  ms: number;
}

export interface DrillSnapshot {
  index: number;
  rounds: number;
  prompt: DrillPrompt | null;
  answers: DrillAnswer[];
  /** Feedback for the last answer, shown briefly. */
  last: { right: boolean; text: string } | null;
  done: boolean;
  /** For sequence prompts: how many notes are right so far. */
  progress: number;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class DrillRunner {
  private snap: DrillSnapshot;
  private shownAt: number;
  private rand: () => number;
  /** A wrong answer is recorded once; the prompt stays until it is answered right. */
  private missed = false;
  /** Notes of a sequence played right so far. */
  private seqPos = 0;

  constructor(private spec: DrillSpec, now: number, seed = Date.now()) {
    this.rand = mulberry32(seed);
    this.shownAt = now;
    this.snap = { index: 0, rounds: spec.rounds, prompt: spec.prompt(0, this.rand), answers: [], last: null, done: false, progress: 0 };
  }

  get snapshot() {
    return this.snap;
  }

  /** A key was played. Returns whether it was right, or null if this prompt wants a button. */
  key(midi: number, now: number): boolean | null {
    const p = this.snap.prompt;
    if (!p || this.snap.done) return null;
    if (p.sequence) {
      if (midi === p.sequence[this.seqPos]) {
        this.seqPos++;
        this.snap = { ...this.snap, progress: this.seqPos, last: null };
        if (this.seqPos < p.sequence.length) return null;
        this.seqPos = 0;
        return this.answer(true, now);
      }
      this.seqPos = 0;
      this.snap = { ...this.snap, progress: 0 };
      return this.answer(false, now);
    }
    if (!p.accept) return null;
    return this.answer(p.accept(midi), now);
  }

  choose(label: string, now: number): boolean | null {
    const p = this.snap.prompt;
    if (!p || this.snap.done || !p.choices) return null;
    return this.answer(label === p.answer, now);
  }

  private answer(right: boolean, now: number): boolean {
    const p = this.snap.prompt!;
    if (!right) {
      if (!this.missed) {
        this.missed = true;
        this.snap = { ...this.snap, answers: [...this.snap.answers, { prompt: p.text, right: false, ms: now - this.shownAt }], last: { right: false, text: "Not that one. Try again." } };
      } else {
        this.snap = { ...this.snap, last: { right: false, text: "Not that one. Try again." } };
      }
      return false;
    }
    const answers = this.missed ? this.snap.answers : [...this.snap.answers, { prompt: p.text, right: true, ms: now - this.shownAt }];
    this.missed = false;
    const index = this.snap.index + 1;
    const done = index >= this.spec.rounds;
    this.shownAt = now;
    this.snap = {
      index,
      rounds: this.spec.rounds,
      answers,
      done,
      prompt: done ? null : this.spec.prompt(index, this.rand),
      last: { right: true, text: "Yes." },
      progress: 0,
    };
    return true;
  }
}

export interface DrillScore {
  rounds: number;
  right: number;
  fluent: number;
  rate: number;
  medianMs: number | null;
  passed: boolean;
}

export function scoreDrill(spec: DrillSpec, answers: DrillAnswer[]): DrillScore {
  const right = answers.filter((a) => a.right).length;
  const fluent = answers.filter((a) => a.right && a.ms <= spec.timeLimitMs).length;
  const times = answers.filter((a) => a.right).map((a) => a.ms).sort((a, b) => a - b);
  const medianMs = times.length ? times[Math.floor(times.length / 2)] : null;
  const rate = spec.rounds ? fluent / spec.rounds : 0;
  return { rounds: spec.rounds, right, fluent, rate, medianMs, passed: rate >= spec.passRate };
}
