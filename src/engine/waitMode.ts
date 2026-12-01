import { describeMistake } from "./feedback";
import type { ExpectedNote } from "./types";

export interface WaitMistake {
  step: number;
  played: number;
  expected: number[];
  message: string;
}

export interface WaitSnapshot {
  step: number;
  steps: number;
  /** Notes of the current step still to press (a chord needs all of them). */
  remaining: number[];
  done: boolean;
  mistakes: WaitMistake[];
  lastMessage: string | null;
  /** ms from the step being shown to it being completed, one per finished step. */
  stepTimes: number[];
}

/**
 * Guided practice: shows one step (a note, or a chord) at a time and waits for it.
 * No clock: it records what was tried and how long each step took.
 */
export class WaitRunner {
  private steps: ExpectedNote[][];
  private snap: WaitSnapshot;
  private shownAt: number;
  private pressed = new Set<number>();

  constructor(notes: ExpectedNote[], now: number) {
    const byBeat = new Map<number, ExpectedNote[]>();
    for (const n of notes) byBeat.set(n.beat, [...(byBeat.get(n.beat) ?? []), n]);
    this.steps = [...byBeat.entries()].sort((a, b) => a[0] - b[0]).map(([, ns]) => ns);
    this.shownAt = now;
    this.snap = {
      step: 0,
      steps: this.steps.length,
      remaining: this.steps[0]?.map((n) => n.midi) ?? [],
      done: this.steps.length === 0,
      mistakes: [],
      lastMessage: null,
      stepTimes: [],
    };
  }

  get snapshot(): WaitSnapshot {
    return this.snap;
  }

  current(): ExpectedNote[] {
    return this.steps[this.snap.step] ?? [];
  }

  noteOn(midi: number, time: number): "hit" | "advance" | "wrong" | "ignored" {
    if (this.snap.done) return "ignored";
    const want = this.current().map((n) => n.midi);
    if (want.includes(midi)) {
      this.pressed.add(midi);
      const remaining = want.filter((m) => !this.pressed.has(m));
      if (remaining.length > 0) {
        this.snap = { ...this.snap, remaining, lastMessage: null };
        return "hit";
      }
      const step = this.snap.step + 1;
      const stepTimes = [...this.snap.stepTimes, time - this.shownAt];
      this.shownAt = time;
      this.pressed.clear();
      const done = step >= this.steps.length;
      this.snap = {
        ...this.snap,
        step,
        stepTimes,
        done,
        remaining: done ? [] : this.steps[step].map((n) => n.midi),
        lastMessage: null,
      };
      return "advance";
    }
    const target = want.filter((m) => !this.pressed.has(m));
    const nearest = target.reduce((a, b) => (Math.abs(b - midi) < Math.abs(a - midi) ? b : a), target[0]);
    const message = describeMistake(midi, nearest);
    this.snap = {
      ...this.snap,
      mistakes: [...this.snap.mistakes, { step: this.snap.step, played: midi, expected: want, message }],
      lastMessage: message,
    };
    return "wrong";
  }

  noteOff(midi: number): void {
    // A chord counts only while its keys are held together.
    if (this.pressed.has(midi) && this.current().length > 1) {
      this.pressed.delete(midi);
      this.snap = { ...this.snap, remaining: this.current().map((n) => n.midi).filter((m) => !this.pressed.has(m)) };
    }
  }
}
