import { melody } from "./notation";
import type { Exercise } from "./types";

/** Free-standing exercises for the Practice tab, also handy for testing timing and scoring. */
export const PRACTICE: Exercise[] = [
  {
    id: "practice.c-five-rh",
    title: "C to G and back, right hand",
    instruction: "Thumb on Middle C, one finger per key. Play up to G and back down.",
    notes: melody("R", "C4 D4 E4 F4 G4 F4 E4 D4 C4:h", 0, [1, 2, 3, 4, 5, 4, 3, 2, 1]),
    bpm: 60,
    beatsPerBar: 4,
    modes: ["wait", "tempo"],
    skills: ["rh.five-finger", "rhythm.quarter"],
    pass: { accuracy: 0.95, spreadMs: 60, meanOffsetMs: 70 },
  },
  {
    id: "practice.c-five-lh",
    title: "C to G and back, left hand",
    instruction: "Little finger on the C below Middle C. Play up to G and back down.",
    notes: melody("L", "C3 D3 E3 F3 G3 F3 E3 D3 C3:h", 0, [5, 4, 3, 2, 1, 2, 3, 4, 5]),
    bpm: 60,
    beatsPerBar: 4,
    modes: ["wait", "tempo"],
    skills: ["lh.five-finger", "rhythm.quarter"],
    pass: { accuracy: 0.95, spreadMs: 60, meanOffsetMs: 70 },
  },
  {
    id: "practice.steady-c",
    title: "Eight steady Cs",
    instruction: "Play Middle C exactly with each click, eight times.",
    notes: melody("R", "C4 C4 C4 C4 C4 C4 C4 C4"),
    bpm: 72,
    beatsPerBar: 4,
    modes: ["tempo"],
    skills: ["rhythm.pulse"],
    pass: { accuracy: 1, spreadMs: 50, meanOffsetMs: 60 },
  },
  {
    id: "practice.hands-alternate",
    title: "Hands take turns",
    instruction: "Right hand plays C D E, left hand answers with G F E, twice.",
    notes: [
      ...melody("R", "C4 D4 E4 r:q", 0),
      ...melody("L", "G3 F3 E3:h", 4),
      ...melody("R", "C4 D4 E4 r:q", 8),
      ...melody("L", "G3 F3 E3:h", 12),
    ],
    bpm: 66,
    beatsPerBar: 4,
    modes: ["wait", "tempo"],
    skills: ["hands.alternate", "rhythm.quarter"],
    pass: { accuracy: 0.9, spreadMs: 70, meanOffsetMs: 80 },
  },
];
