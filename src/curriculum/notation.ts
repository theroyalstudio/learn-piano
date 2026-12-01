import { parseNote } from "../music/notes";
import type { ExpectedNote, Hand } from "../engine/types";

const LENGTHS: Record<string, number> = { w: 4, h: 2, "h.": 3, q: 1, "q.": 1.5, e: 0.5 };

/**
 * A compact way to write exercises: "C4 D4 E4:h r:q G4:w".
 * Each token is a note (or "r" for a rest) with an optional length after a colon:
 * w whole, h half, h. dotted half, q quarter (default), q. dotted quarter, e eighth.
 * Notes joined by "+" sound together: "C3+E3+G3:h".
 */
export function melody(hand: Hand, text: string, startBeat = 0, fingers?: number[]): ExpectedNote[] {
  const out: ExpectedNote[] = [];
  let beat = startBeat;
  let fingerIndex = 0;
  for (const token of text.trim().split(/\s+/)) {
    const [pitchPart, lengthPart = "q"] = token.split(":");
    const beats = LENGTHS[lengthPart];
    if (beats === undefined) throw new Error(`Unknown length "${lengthPart}" in "${token}"`);
    if (pitchPart !== "r") {
      for (const name of pitchPart.split("+")) {
        const midi = parseNote(name);
        if (midi === null) throw new Error(`Unknown note "${name}" in "${token}"`);
        const finger = fingers?.[fingerIndex++] as ExpectedNote["finger"];
        out.push({ midi, beat, beats, hand, ...(finger ? { finger } : {}) });
      }
    }
    beat += beats;
  }
  return out;
}

/** Length of a passage in beats: the end of its last note. */
export function lengthInBeats(notes: ExpectedNote[]): number {
  return notes.reduce((end, n) => Math.max(end, n.beat + n.beats), 0);
}
