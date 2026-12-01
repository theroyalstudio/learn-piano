import type { AudioEngine } from "../audio/AudioEngine";
import { Metronome, type MetronomeRun } from "../audio/Metronome";
import type { NoteBus } from "../core/bus";
import { lengthInBeats } from "../curriculum/notation";
import type { Exercise, Mode, PassCriteria } from "../curriculum/types";
import { evaluate, windowsForStage } from "./evaluate";
import { feedbackFor, type Feedback } from "./feedback";
import type { Evaluation, PlayedNote } from "./types";
import { WaitRunner, type WaitSnapshot } from "./waitMode";

export type Phase = "ready" | "countin" | "playing" | "done";

export interface AttemptResult {
  exerciseId: string;
  mode: Mode;
  bpm: number;
  at: number;
  evaluation: Evaluation | null;
  wait: WaitSnapshot | null;
  feedback: Feedback;
  passed: boolean;
  played: PlayedNote[];
}

export interface PracticeSnapshot {
  phase: Phase;
  mode: Mode;
  bpm: number;
  run: MetronomeRun | null;
  /** Live evaluation in tempo mode; final once done. */
  evaluation: Evaluation | null;
  wait: WaitSnapshot | null;
  result: AttemptResult | null;
  /** Most recent wrong key in wait mode, shown with a cross. */
  wrongKey: number | null;
}

/** Runs one exercise in wait or tempo mode and scores it. */
export class PracticeSession {
  private listeners = new Set<() => void>();
  private metronome: Metronome;
  private unsubscribe: (() => void) | null = null;
  private played: PlayedNote[] = [];
  private open = new Map<number, PlayedNote>();
  private endTimer: number | null = null;
  private waitRunner: WaitRunner | null = null;
  private snap: PracticeSnapshot;

  constructor(
    private exercise: Exercise,
    private deps: { bus: NoteBus; audio: AudioEngine; latencyMs: () => number; stage: number; onResult?: (r: AttemptResult) => void },
  ) {
    this.metronome = new Metronome(deps.audio);
    this.snap = { phase: "ready", mode: exercise.modes[0], bpm: exercise.bpm, run: null, evaluation: null, wait: null, result: null, wrongKey: null };
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = () => this.snap;

  private set(patch: Partial<PracticeSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l();
  }

  setMode(mode: Mode) {
    if (this.snap.phase === "countin" || this.snap.phase === "playing") this.stop();
    this.set({ mode, phase: "ready", evaluation: null, wait: null, result: null, wrongKey: null });
  }

  setBpm(bpm: number) {
    this.set({ bpm: Math.max(30, Math.min(200, Math.round(bpm))) });
  }

  get windows() {
    return windowsForStage(this.deps.stage);
  }

  async start() {
    this.stop();
    this.played = [];
    this.open.clear();
    this.unsubscribe = this.deps.bus.subscribe((e) => this.onEvent(e.type, e.type === "sustain" ? 0 : e.midi, e.time, e.type === "noteon" ? e.velocity : 0));

    if (this.snap.mode === "wait") {
      await this.deps.audio.unlock();
      this.waitRunner = new WaitRunner(this.exercise.notes, performance.now());
      this.set({ phase: "playing", run: null, evaluation: null, wait: this.waitRunner.snapshot, result: null, wrongKey: null });
      return;
    }

    const beats = Math.ceil(lengthInBeats(this.exercise.notes));
    const run = await this.metronome.start({ bpm: this.snap.bpm, beatsPerBar: this.exercise.beatsPerBar, countIn: this.exercise.beatsPerBar, beats });
    this.set({ phase: "countin", run, evaluation: null, wait: null, result: null, wrongKey: null });
    const now = performance.now();
    window.setTimeout(() => this.snap.phase === "countin" && this.set({ phase: "playing" }), Math.max(0, run.startMs - now - this.windows.outerMs));
    const end = run.startMs + beats * run.msPerBeat + this.windows.outerMs;
    this.endTimer = window.setTimeout(() => this.finish(), Math.max(0, end - now));
  }

  stop() {
    this.metronome.stop();
    if (this.endTimer !== null) window.clearTimeout(this.endTimer);
    this.endTimer = null;
    this.unsubscribe?.();
    this.unsubscribe = null;
    if (this.snap.phase === "countin" || this.snap.phase === "playing") this.set({ phase: "ready" });
  }

  private onEvent(type: string, midi: number, time: number, velocity: number) {
    const t = time - this.deps.latencyMs();
    if (type === "noteon") {
      const note: PlayedNote = { midi, on: t, off: null, velocity };
      this.played.push(note);
      this.open.set(midi, note);
      if (this.snap.mode === "wait" && this.waitRunner) {
        const outcome = this.waitRunner.noteOn(midi, time);
        this.set({ wait: this.waitRunner.snapshot, wrongKey: outcome === "wrong" ? midi : null });
        if (this.waitRunner.snapshot.done) this.finish();
      } else if (this.snap.run) {
        this.set({ evaluation: this.score() });
      }
    } else if (type === "noteoff") {
      const note = this.open.get(midi);
      if (note) note.off = t;
      this.open.delete(midi);
      if (this.snap.mode === "wait" && this.waitRunner) {
        this.waitRunner.noteOff(midi);
        this.set({ wait: this.waitRunner.snapshot });
      }
    }
  }

  private score(): Evaluation {
    const run = this.snap.run!;
    return evaluate(this.exercise.notes, this.played, { startMs: run.startMs, msPerBeat: run.msPerBeat, ...this.windows });
  }

  private finish() {
    this.metronome.stop();
    if (this.endTimer !== null) window.clearTimeout(this.endTimer);
    this.endTimer = null;
    this.unsubscribe?.();
    this.unsubscribe = null;
    let result: AttemptResult;
    if (this.snap.mode === "tempo" && this.snap.run) {
      const evaluation = this.score();
      result = {
        exerciseId: this.exercise.id,
        mode: "tempo",
        bpm: this.snap.bpm,
        at: Date.now(),
        evaluation,
        wait: null,
        feedback: lengthFeedback(evaluation, this.exercise.pass, feedbackFor(evaluation, { innerMs: this.windows.innerMs })),
        passed: meetsCriteria(evaluation, this.snap.bpm, this.exercise.pass),
        played: this.played,
      };
    } else {
      const wait = this.waitRunner!.snapshot;
      const slips = wait.mistakes.length;
      result = {
        exerciseId: this.exercise.id,
        mode: "wait",
        bpm: this.snap.bpm,
        at: Date.now(),
        evaluation: null,
        wait,
        feedback: slips === 0
          ? { headline: "Every note found without a slip.", next: this.exercise.modes.includes("tempo") ? "Now try it with the metronome." : undefined }
          : { headline: `Done, with ${slips} ${slips === 1 ? "slip" : "slips"} along the way.`, next: "Play it again until there are none." },
        passed: slips === 0,
        played: this.played,
      };
    }
    this.set({ phase: "done", evaluation: result.evaluation, wait: result.wait, result, wrongKey: null });
    this.deps.onResult?.(result);
  }

  dispose() {
    this.stop();
    this.listeners.clear();
  }
}

export function meetsCriteria(ev: Evaluation, bpm: number, pass: PassCriteria): boolean {
  const s = ev.summary;
  if (s.accuracy < pass.accuracy) return false;
  if (pass.minBpm !== undefined && bpm < pass.minBpm) return false;
  if (pass.spreadMs !== undefined && (s.spreadMs === null || s.spreadMs > pass.spreadMs)) {
    if (!(s.spreadMs === null && s.notes <= 1)) return false;
  }
  if (pass.meanOffsetMs !== undefined && s.meanOffsetMs !== null && Math.abs(s.meanOffsetMs) > pass.meanOffsetMs) return false;
  if (pass.noExtra && s.extra > 0) return false;
  if (pass.minHold !== undefined && shortHolds(ev, pass.minHold) > 1) return false;
  return true;
}

/** Right notes let go before `minHold` of their written length. */
export function shortHolds(ev: Evaluation, minHold: number): number {
  return ev.results.filter((r) => r.durationRatio !== null && r.durationRatio < minHold).length;
}

/** When the notes and timing were fine but a length or rest rule failed, say that instead. */
function lengthFeedback(ev: Evaluation, pass: PassCriteria, general: Feedback): Feedback {
  const s = ev.summary;
  const notesFine = s.wrong === 0 && s.missed === 0;
  if (!notesFine) return general;
  if (pass.noExtra && s.extra > 0)
    return { headline: s.extra === 1 ? "One note was played during a rest." : `${s.extra} notes were played during rests.`, next: "A rest is part of the music: count it, and keep your hands still." };
  if (pass.minHold !== undefined && shortHolds(ev, pass.minHold) > 1)
    return { headline: "The notes were right, but some were let go too early.", next: "Hold each note until the next one is due: a half note lasts two clicks, a whole note four." };
  return general;
}
