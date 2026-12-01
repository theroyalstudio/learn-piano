export type InputSource = "midi" | "mouse" | "computer";

export interface NoteOnEvent {
  type: "noteon";
  midi: number;
  /** 1–127. */
  velocity: number;
  /** Milliseconds on the performance.now() clock. MIDI events carry their own timestamp. */
  time: number;
  source: InputSource;
}

export interface NoteOffEvent {
  type: "noteoff";
  midi: number;
  time: number;
  source: InputSource;
}

export interface SustainEvent {
  type: "sustain";
  down: boolean;
  time: number;
  source: InputSource;
}

export type PlayEvent = NoteOnEvent | NoteOffEvent | SustainEvent;

export interface KeyRange {
  low: number;
  high: number;
}
