import type { InputSource, KeyRange, PlayEvent } from "./types";
import { calibrationInput, followOctaveShift, startCalibration, type CalibrationState } from "./range";

export interface LoggedNote {
  key: number;
  midi: number;
  velocity: number;
  /** ms on the performance.now() clock. */
  on: number;
  off: number | null;
  source: InputSource;
}

export interface SessionSnapshot {
  /** Keys held right now, with how hard they were struck. */
  held: ReadonlyMap<number, { velocity: number; source: InputSource }>;
  pedal: boolean;
  /** Newest first. */
  log: readonly LoggedNote[];
  /** Time of the first note this session, so the log can show times from zero. */
  start: number | null;
  range: KeyRange | null;
  calibration: CalibrationState;
  calibrationError: string | null;
  /** Shown briefly after an octave button press is detected. */
  shiftNotice: { octaves: number; at: number } | null;
}

const LOG_SIZE = 40;

/** Everything the screen needs to know about what is being played right now. */
export class Session {
  private listeners = new Set<() => void>();
  private nextKey = 1;
  private snap: SessionSnapshot;

  constructor(range: KeyRange | null, private onRangeChange: (range: KeyRange) => void) {
    this.snap = {
      held: new Map(),
      pedal: false,
      log: [],
      start: null,
      range,
      calibration: { step: "idle", low: null },
      calibrationError: null,
      shiftNotice: null,
    };
  }

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = () => this.snap;

  private set(patch: Partial<SessionSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l();
  }

  startCalibration() {
    this.set({ calibration: startCalibration(), calibrationError: null });
  }

  cancelCalibration() {
    this.set({ calibration: { step: "idle", low: null }, calibrationError: null });
  }

  setRange(range: KeyRange | null) {
    this.set({ range });
  }

  /** Lets go of every held key from one source, e.g. when the MIDI device is unplugged. */
  releaseAll(source: InputSource, time: number) {
    for (const [midi, h] of this.snap.held) if (h.source === source) this.handle({ type: "noteoff", midi, time, source });
    if (source === "midi" && this.snap.pedal) this.set({ pedal: false });
  }

  handle(event: PlayEvent) {
    if (event.type === "sustain") {
      this.set({ pedal: event.down });
      return;
    }
    if (event.type === "noteon") {
      const held = new Map(this.snap.held);
      held.set(event.midi, { velocity: event.velocity, source: event.source });
      const entry: LoggedNote = {
        key: this.nextKey++,
        midi: event.midi,
        velocity: event.velocity,
        on: event.time,
        off: null,
        source: event.source,
      };
      this.set({
        held,
        log: [entry, ...this.snap.log].slice(0, LOG_SIZE),
        start: this.snap.start ?? event.time,
      });
      if (event.source === "midi") this.trackRange(event.midi, event.time);
      return;
    }
    if (!this.snap.held.has(event.midi)) return;
    const held = new Map(this.snap.held);
    held.delete(event.midi);
    const i = this.snap.log.findIndex((n) => n.midi === event.midi && n.off === null);
    const log = i < 0 ? this.snap.log : this.snap.log.map((n, j) => (j === i ? { ...n, off: event.time } : n));
    this.set({ held, log });
  }

  private trackRange(midi: number, time: number) {
    const { calibration, range } = this.snap;
    if (calibration.step !== "idle") {
      const result = calibrationInput(calibration, midi);
      if (result.range) {
        this.set({ calibration: result.state, calibrationError: null, range: result.range });
        this.onRangeChange(result.range);
      } else {
        this.set({ calibration: result.state, calibrationError: result.error ?? null });
      }
      return;
    }
    if (!range) return;
    const shift = followOctaveShift(range, midi);
    if (shift.octaves !== 0) {
      this.set({ range: shift.range, shiftNotice: { octaves: shift.octaves, at: time } });
      this.onRangeChange(shift.range);
    }
  }
}
