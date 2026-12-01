import { AudioEngine } from "./audio/AudioEngine";
import { NoteBus } from "./core/bus";
import { Session } from "./core/session";
import { MidiManager } from "./midi/MidiManager";
import { loadSettings, saveSettings, type Settings } from "./settings";

export interface Services {
  bus: NoteBus;
  session: Session;
  midi: MidiManager;
  audio: AudioEngine;
  settings: SettingsStore;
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
  return { bus, session, midi, audio, settings };
}
