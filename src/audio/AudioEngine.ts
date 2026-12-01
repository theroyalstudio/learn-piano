import { CacheStorage, SplendidGrandPiano } from "smplr";
import type { PlayEvent } from "../core/types";

export type PianoState = "off" | "loading" | "ready" | "fallback";

export interface AudioSnapshot {
  /** Browsers start audio only after a click or key press on the page. */
  running: boolean;
  piano: PianoState;
  /** 0–1 while samples load. */
  progress: number;
}

type Voice = { stop: (time?: number) => void };

/**
 * Plays what you press. A sampled grand piano loads in the background (and is cached for
 * offline use); until it is ready, or if it can't load, a soft built-in tone plays instead.
 * Handles the sustain pedal: keys released while it is down keep sounding until it lifts.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private piano: SplendidGrandPiano | null = null;
  private voices = new Map<number, Voice>();
  private sustained = new Set<number>();
  private pedal = false;
  private listeners = new Set<() => void>();
  private snap: AudioSnapshot = { running: false, piano: "off", progress: 0 };
  enabled = true;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = () => this.snap;

  private set(patch: Partial<AudioSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l();
  }

  /** Call from a click or key press: creates or resumes the audio context and starts loading the piano. */
  async unlock(): Promise<void> {
    if (!this.ctx) {
      this.ctx = new AudioContext({ latencyHint: "interactive" });
      this.ctx.onstatechange = () => this.set({ running: this.ctx?.state === "running" });
      this.loadPiano();
    }
    if (this.ctx.state !== "running") {
      try {
        await this.ctx.resume();
      } catch {
        /* stays suspended until the next gesture */
      }
    }
    this.set({ running: this.ctx.state === "running" });
  }

  private loadPiano() {
    if (!this.ctx) return;
    this.set({ piano: "loading", progress: 0 });
    try {
      const piano = SplendidGrandPiano(this.ctx, {
        storage: new CacheStorage("learn-piano-samples"),
        decayTime: 0.6,
        volume: 100,
        onLoadProgress: (p) => {
          if (p.total > 0) this.set({ progress: p.loaded / p.total });
        },
      });
      piano.load.then(
        () => {
          this.piano = piano;
          this.set({ piano: "ready", progress: 1 });
        },
        () => this.set({ piano: "fallback" }),
      );
    } catch {
      this.set({ piano: "fallback" });
    }
  }

  handle(event: PlayEvent): void {
    if (event.type === "noteon") this.noteOn(event.midi, event.velocity);
    else if (event.type === "noteoff") this.noteOff(event.midi);
    else this.setPedal(event.down);
  }

  private noteOn(midi: number, velocity: number) {
    if (!this.enabled || !this.ctx || this.ctx.state !== "running") return;
    this.voices.get(midi)?.stop();
    this.sustained.delete(midi);
    const voice = this.piano ? this.pianoVoice(midi, velocity) : this.toneVoice(midi, velocity);
    this.voices.set(midi, voice);
  }

  private noteOff(midi: number) {
    if (!this.voices.has(midi)) return;
    if (this.pedal) {
      this.sustained.add(midi);
      return;
    }
    this.voices.get(midi)!.stop();
    this.voices.delete(midi);
  }

  private setPedal(down: boolean) {
    this.pedal = down;
    if (down) return;
    for (const midi of this.sustained) {
      this.voices.get(midi)?.stop();
      this.voices.delete(midi);
    }
    this.sustained.clear();
  }

  /** Silences everything, e.g. when the MIDI device is unplugged mid-note. */
  panic(): void {
    for (const v of this.voices.values()) v.stop();
    this.voices.clear();
    this.sustained.clear();
    this.pedal = false;
  }

  private pianoVoice(midi: number, velocity: number): Voice {
    const handle = this.piano!.start({ note: midi, velocity });
    return { stop: (t) => handle.stop(t) };
  }

  /** A soft two-partial tone with a piano-like decay, used until the samples are ready. */
  private toneVoice(midi: number, velocity: number): Voice {
    const ctx = this.ctx!;
    const now = ctx.currentTime;
    const freq = 440 * 2 ** ((midi - 69) / 12);
    const peak = 0.05 + 0.25 * (velocity / 127) ** 1.5;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(peak * 0.25, now + 1.2);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 6);
    gain.connect(ctx.destination);
    const oscs = [1, 2].map((partial, i) => {
      const o = ctx.createOscillator();
      o.type = i === 0 ? "triangle" : "sine";
      o.frequency.value = freq * partial;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 1 : 0.25;
      o.connect(g).connect(gain);
      o.start(now);
      o.stop(now + 6.1);
      return o;
    });
    return {
      stop: () => {
        const t = ctx.currentTime;
        gain.gain.cancelScheduledValues(t);
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), t);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
        for (const o of oscs) o.stop(t + 0.3);
      },
    };
  }
}
