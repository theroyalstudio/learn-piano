import type { KeyRange } from "./core/types";

export interface Settings {
  deviceName: string | null;
  range: KeyRange | null;
  /** What the synth's own display calls Middle C. Arturia often uses C3. */
  synthMiddleC: "C3" | "C4";
  letterNames: boolean;
  sound: boolean;
  computerOctave: number;
  /** Typical delay from hearing the click to the note arriving, measured by tapping along. */
  latencyMs: number;
}

export const DEFAULT_SETTINGS: Settings = {
  deviceName: null,
  range: null,
  synthMiddleC: "C3",
  letterNames: true,
  sound: true,
  computerOctave: 4,
  latencyMs: 0,
};

const KEY = "learn-piano.settings.v1";

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Private windows and blocked storage: settings simply don't persist.
  }
}
