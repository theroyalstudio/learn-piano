// Note names use scientific pitch notation: Middle C is C4, MIDI note 60.

export const MIDDLE_C = 60;
export const LOWEST_PIANO = 21; // A0
export const HIGHEST_PIANO = 108; // C8

const LETTERS = ["C", "C", "D", "D", "E", "F", "F", "G", "G", "A", "A", "B"] as const;
const BLACK = new Set([1, 3, 6, 8, 10]);

export type Letter = "C" | "D" | "E" | "F" | "G" | "A" | "B";

export interface NoteInfo {
  midi: number;
  /** Pitch class, 0 = C … 11 = B. */
  pc: number;
  letter: Letter;
  sharp: boolean;
  octave: number;
  /** For display, e.g. "C♯4". */
  name: string;
  /** ASCII form, e.g. "C#4". */
  id: string;
}

export function pitchClass(midi: number): number {
  return ((midi % 12) + 12) % 12;
}

export function isBlack(midi: number): boolean {
  return BLACK.has(pitchClass(midi));
}

export function octaveOf(midi: number): number {
  return Math.floor(midi / 12) - 1;
}

export function noteInfo(midi: number): NoteInfo {
  const pc = pitchClass(midi);
  const letter = LETTERS[pc];
  const sharp = BLACK.has(pc);
  const octave = octaveOf(midi);
  return {
    midi,
    pc,
    letter,
    sharp,
    octave,
    name: `${letter}${sharp ? "♯" : ""}${octave}`,
    id: `${letter}${sharp ? "#" : ""}${octave}`,
  };
}

export function noteName(midi: number): string {
  return noteInfo(midi).name;
}

const SOLFEGE = ["Do", "Do♯", "Re", "Re♯", "Mi", "Fa", "Fa♯", "Sol", "Sol♯", "La", "La♯", "Si"] as const;

/** Fixed-do name, as taught in Portugal, Brazil, France, Italy and Spain: C is Do, D is Re … B is Si. */
export function solfege(midi: number): string {
  return SOLFEGE[pitchClass(midi)];
}

/** Both names, for text: "E4 (Mi)". */
export function fullName(midi: number): string {
  return `${noteName(midi)} (${solfege(midi)})`;
}

/** Both names of a white-key letter: "D · Re". */
export function letterAndSolfege(letter: Letter): string {
  const pc: Record<Letter, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return `${letter} · ${SOLFEGE[pc[letter]]}`;
}

/** Parses "C4", "c#3", "Eb5", "F♯2". Returns null for anything else. */
export function parseNote(text: string): number | null {
  const m = /^([A-Ga-g])([#♯b♭]?)(-?\d)$/.exec(text.trim());
  if (!m) return null;
  const base: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  let pc = base[m[1].toUpperCase()];
  if (m[2] === "#" || m[2] === "♯") pc += 1;
  if (m[2] === "b" || m[2] === "♭") pc -= 1;
  return (Number(m[3]) + 1) * 12 + pc;
}

/** Name as a device would print it when it calls Middle C "C3" (Yamaha, Arturia and others). */
export function nameWithMiddleC(midi: number, middleC: "C3" | "C4"): string {
  const shift = middleC === "C3" ? 12 : 0;
  const info = noteInfo(midi - shift);
  return info.name;
}

export function countWhiteKeys(low: number, high: number): number {
  let n = 0;
  for (let m = low; m <= high; m++) if (!isBlack(m)) n++;
  return n;
}
