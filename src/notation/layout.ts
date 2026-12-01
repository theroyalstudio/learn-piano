import type { ExpectedNote, Hand } from "../engine/types";
import { pitchClass } from "../music/notes";

/** One thing on a staff: a note, a chord or a rest, with where it sits in time. */
export interface Token {
  beat: number;
  beats: number;
  rest: boolean;
  keys: number[];
  /** Indexes into the exercise's notes, so results can be matched to symbols. */
  indices: number[];
}

const REST_SIZES = [4, 3, 2, 1, 0.5];

/**
 * Splits one hand's notes into bars and fills the gaps with rests.
 * Notes are assumed not to cross a barline, which holds for every exercise the app ships.
 */
export function barsFor(notes: readonly ExpectedNote[], hand: Hand, beatsPerBar: number, bars: number): Token[][] {
  const chords = new Map<number, Token>();
  notes.forEach((n, i) => {
    if (n.hand !== hand) return;
    const t = chords.get(n.beat) ?? { beat: n.beat, beats: 0, rest: false, keys: [], indices: [] };
    t.beats = Math.max(t.beats, n.beats);
    t.keys.push(n.midi);
    t.indices.push(i);
    chords.set(n.beat, t);
  });
  const starts = [...chords.keys()].sort((a, b) => a - b);
  const out: Token[][] = [];
  for (let b = 0; b < bars; b++) {
    const barStart = b * beatsPerBar;
    const barEnd = barStart + beatsPerBar;
    const tokens: Token[] = [];
    let cursor = barStart;
    while (cursor < barEnd - 1e-6) {
      const chord = chords.get(cursor);
      if (chord) {
        chord.keys.sort((x, y) => x - y);
        tokens.push(chord);
        cursor += Math.min(chord.beats, barEnd - cursor);
        continue;
      }
      const nextStart = starts.find((s) => s > cursor + 1e-6) ?? Infinity;
      const gapEnd = Math.min(nextStart, barEnd);
      // A whole empty bar gets one whole-bar rest, as in printed music.
      if (cursor === barStart && gapEnd === barEnd) {
        tokens.push({ beat: cursor, beats: beatsPerBar, rest: true, keys: [], indices: [] });
        cursor = barEnd;
        continue;
      }
      const size = REST_SIZES.find((s) => s <= gapEnd - cursor + 1e-6 && (cursor - barStart) % Math.min(s, 2) < 1e-6) ?? 0.5;
      tokens.push({ beat: cursor, beats: size, rest: true, keys: [], indices: [] });
      cursor += size;
    }
    out.push(tokens);
  }
  return out;
}

const DURATIONS: Record<number, { d: string; dot: boolean }> = {
  4: { d: "w", dot: false },
  3: { d: "h", dot: true },
  2: { d: "h", dot: false },
  1.5: { d: "q", dot: true },
  1: { d: "q", dot: false },
  0.5: { d: "8", dot: false },
};

/** VexFlow's duration code for a length in beats (quarter = 1). A whole-bar rest in 3/4 is still a whole rest. */
export function durationFor(beats: number, rest: boolean, beatsPerBar: number): { d: string; dot: boolean } {
  if (rest && beats === beatsPerBar) return { d: "w", dot: false };
  const found = DURATIONS[beats];
  if (!found) throw new Error(`No symbol for a length of ${beats} beats`);
  return found;
}

const SPELL = ["c", "c#", "d", "d#", "e", "f", "f#", "g", "g#", "a", "a#", "b"];

/** "c/4", "f#/3": VexFlow's key names, spelled with sharps. */
export function vexKey(midi: number): string {
  return `${SPELL[pitchClass(midi)]}/${Math.floor(midi / 12) - 1}`;
}
