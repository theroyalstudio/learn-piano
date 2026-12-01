import { AudioEngine } from "./audio/AudioEngine";
import { NoteBus } from "./core/bus";
import { Session } from "./core/session";
import { MidiManager } from "./midi/MidiManager";
import type { KeyMark } from "./ui/Keyboard";
import { ProgressStore } from "./progress/ProgressStore";
import { loadSettings, saveSettings, type Settings } from "./settings";

/** A tiny observable value, for state shared between screens (e.g. marks on the keyboard). */
export class ValueStore<T> {
  private listeners = new Set<() => void>();
  constructor(private value: T) {}
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = () => this.value;
  set(value: T, same: (a: T, b: T) => boolean = Object.is) {
    if (same(value, this.value)) return;
    this.value = value;
    for (const l of this.listeners) l();
  }
}

export interface Services {
  marks: ValueStore<ReadonlyMap<number, KeyMark>>;
  bus: NoteBus;
  session: Session;
  midi: MidiManager;
  audio: AudioEngine;
  settings: SettingsStore;
  progress: ProgressStore;
}

export class SettingsStore {
  private listeners = new Set<() => void>();
  private value: Settings = loadSettings();
  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };
  getSnapshot = () => this.value;
  update(patch: Partial<Settings>) {
    this.value = { ...this.value, ...patch };
    saveSettings(this.value);
    for (const l of this.listeners) l();
  }
}

/** Wires the parts together: every input goes onto one bus, and the session and audio both listen. */
export function createServices(): Services {
  const bus = new NoteBus();
  const settings = new SettingsStore();
  const audio = new AudioEngine();
  audio.enabled = settings.getSnapshot().sound;
  const session = new Session(settings.getSnapshot().range, (range) => settings.update({ range }));
  const midi = new MidiManager(bus, {
    preferredName: settings.getSnapshot().deviceName,
    onDisconnect: () => {
      session.releaseAll("midi", performance.now());
      audio.panic();
    },
  });
  bus.subscribe((e) => session.handle(e));
  bus.subscribe((e) => audio.handle(e));
  midi.subscribe(() => {
    const name = midi.getSnapshot().selectedName;
    if (name && name !== settings.getSnapshot().deviceName) settings.update({ deviceName: name });
  });
  const marks = new ValueStore<ReadonlyMap<number, KeyMark>>(new Map());
  const progress = new ProgressStore();
  return { bus, session, midi, audio, settings, marks, progress };
}

export function sameMarks(a: ReadonlyMap<number, unknown>, b: ReadonlyMap<number, unknown>): boolean {
  if (a.size !== b.size) return false;
  for (const [k, v] of a) if (b.get(k) !== v) return false;
  return true;
}
