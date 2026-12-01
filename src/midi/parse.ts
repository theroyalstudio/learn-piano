import type { PlayEvent } from "../core/types";

/**
 * Turns one Web MIDI message into a play event, or null for anything the app ignores
 * (clock, active sensing, pitch bend, mod wheel, aftertouch, program changes).
 * When `channel` is set (0–15), messages on other channels are ignored.
 */
export function parseMidi(data: ArrayLike<number>, time: number, channel: number | null = null): PlayEvent | null {
  if (data.length < 1) return null;
  const status = data[0];
  if (status >= 0xf0) return null; // system messages: clock 0xF8, active sensing 0xFE, sysex …
  const kind = status & 0xf0;
  if (channel !== null && (status & 0x0f) !== channel) return null;
  const d1 = data[1] ?? 0;
  const d2 = data[2] ?? 0;

  if (kind === 0x90 && d2 > 0) return { type: "noteon", midi: d1, velocity: d2, time, source: "midi" };
  if (kind === 0x80 || (kind === 0x90 && d2 === 0)) return { type: "noteoff", midi: d1, time, source: "midi" };
  if (kind === 0xb0 && d1 === 64) return { type: "sustain", down: d2 >= 64, time, source: "midi" };
  if (kind === 0xb0 && (d1 === 123 || d1 === 120)) return { type: "sustain", down: false, time, source: "midi" };
  return null;
}
