import type { PlayEvent } from "./types";

type Listener = (event: PlayEvent) => void;

/** One stream of notes for everyone: keyboard view, audio, log and, later, the evaluator. */
export class NoteBus {
  private listeners = new Set<Listener>();

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit(event: PlayEvent): void {
    for (const l of this.listeners) l(event);
  }
}
