import type { ExpectedNote } from "../engine/types";
import { melody } from "./notation";
import type { Exercise } from "./types";

/**
 * Public domain tunes, arranged to fit a 37-key keyboard (C3 to C5).
 * Copyrighted songs (Beatles, Pink Floyd, Caetano) come later as chord charts or files you import yourself.
 */
export interface Song extends Exercise {
  composer: string;
  /** 1: right hand, mostly C position. 2: both hands or a wider range. 3: black keys or faster notes. */
  level: 1 | 2 | 3;
  hands: "Right hand" | "Both hands";
  about: string;
}

const bars = (...b: string[]) => b.join(" ");
const both = (right: string, left: string): ExpectedNote[] => [...melody("R", right), ...melody("L", left)];

function song(s: Omit<Song, "modes" | "skills" | "pass" | "display" | "beatsPerBar" | "instruction"> & Partial<Pick<Song, "beatsPerBar" | "instruction">>): Song {
  return {
    beatsPerBar: 4,
    instruction: s.hands === "Both hands" ? "Both hands. Try each hand alone first in Wait for me." : "Right hand. Listen first, then play.",
    modes: ["wait", "tempo"],
    skills: [],
    pass: { accuracy: 0.9, spreadMs: 90 },
    display: "staff",
    ...s,
  };
}

export const SONGS: Song[] = [
  song({
    id: "song.mary",
    title: "Mary Had a Little Lamb",
    composer: "Traditional",
    level: 1,
    hands: "Right hand",
    about: "Three fingers, then all five. A first tune that sounds like a tune.",
    bpm: 80,
    notes: melody("R", bars("E4 D4 C4 D4", "E4 E4 E4:h", "D4 D4 D4:h", "E4 G4 G4:h", "E4 D4 C4 D4", "E4 E4 E4 E4", "D4 D4 E4 D4", "C4:w")),
  }),
  song({
    id: "song.frere-jacques",
    title: "Frère Jacques",
    composer: "Traditional, France",
    level: 1,
    hands: "Right hand",
    about: "Each bar comes twice. The third line has quick eighth notes: two per click.",
    bpm: 72,
    notes: melody(
      "R",
      bars("C4 D4 E4 C4", "C4 D4 E4 C4", "E4 F4 G4:h", "E4 F4 G4:h", "G4:e A4:e G4:e F4:e E4 C4", "G4:e A4:e G4:e F4:e E4 C4", "C4 G3 C4:h", "C4 G3 C4:h"),
    ),
  }),
  song({
    id: "song.ode-to-joy",
    title: "Ode to Joy",
    composer: "Ludwig van Beethoven, 1824",
    level: 1,
    hands: "Right hand",
    about: "From the Ninth Symphony. The whole melody fits under one hand in C position.",
    bpm: 84,
    notes: melody(
      "R",
      bars("E4 E4 F4 G4", "G4 F4 E4 D4", "C4 C4 D4 E4", "E4:q. D4:e D4:h", "E4 E4 F4 G4", "G4 F4 E4 D4", "C4 C4 D4 E4", "D4:q. C4:e C4:h"),
    ),
  }),
  song({
    id: "song.au-clair",
    title: "Au clair de la lune",
    composer: "Traditional, France",
    level: 1,
    hands: "Right hand",
    about: "The full song. The middle part moves the hand down to A3 and G3, then back.",
    bpm: 84,
    notes: melody(
      "R",
      bars(
        "C4 C4 C4 D4", "E4:h D4:h", "C4 E4 D4 D4", "C4:w",
        "C4 C4 C4 D4", "E4:h D4:h", "C4 E4 D4 D4", "C4:w",
        "D4 D4 D4 D4", "A3:h A3:h", "D4 C4 B3 A3", "G3:w",
        "C4 C4 C4 D4", "E4:h D4:h", "C4 E4 D4 D4", "C4:w",
      ),
    ),
  }),
  song({
    id: "song.twinkle",
    title: "Twinkle, Twinkle, Little Star",
    composer: "Traditional (Mozart wrote variations on it)",
    level: 2,
    hands: "Both hands",
    about: "The left hand plays one long note while the right moves. Your first piece with both hands at once.",
    bpm: 72,
    notes: both(
      bars("C4 C4 G4 G4", "A4 A4 G4:h", "F4 F4 E4 E4", "D4 D4 C4:h", "G4 G4 F4 F4", "E4 E4 D4:h", "G4 G4 F4 F4", "E4 E4 D4:h", "C4 C4 G4 G4", "A4 A4 G4:h", "F4 F4 E4 E4", "D4 D4 C4:h"),
      bars("C3:w", "F3:h C3:h", "G3:h C3:h", "G3:h C3:h", "C3:h G3:h", "C3:h G3:h", "C3:h G3:h", "C3:h G3:h", "C3:w", "F3:h C3:h", "G3:h C3:h", "G3:h C3:h"),
    ),
  }),
  song({
    id: "song.jingle-bells",
    title: "Jingle Bells",
    composer: "James Lord Pierpont, 1857",
    level: 2,
    hands: "Both hands",
    about: "The chorus, with a whole note in the left hand each bar. Fun in December.",
    bpm: 96,
    notes: both(
      bars(
        "E4 E4 E4:h", "E4 E4 E4:h", "E4 G4 C4:q. D4:e", "E4:w",
        "F4 F4 F4:q. F4:e", "F4 E4 E4 E4:e E4:e", "E4 D4 D4 E4", "D4:h G4:h",
        "E4 E4 E4:h", "E4 E4 E4:h", "E4 G4 C4:q. D4:e", "E4:w",
        "F4 F4 F4:q. F4:e", "F4 E4 E4 E4:e E4:e", "G4 G4 F4 D4", "C4:w",
      ),
      bars("C3:w", "C3:w", "C3:w", "C3:w", "F3:w", "C3:w", "G3:w", "G3:w", "C3:w", "C3:w", "C3:w", "C3:w", "F3:w", "C3:w", "G3:w", "C3:w"),
    ),
  }),
  song({
    id: "song.saints",
    title: "When the Saints Go Marching In",
    composer: "Traditional spiritual",
    level: 2,
    hands: "Right hand",
    about: "Every phrase starts after a rest: count it, and come in on beat two.",
    bpm: 100,
    notes: melody(
      "R",
      bars(
        "r C4 E4 F4", "G4:w", "r C4 E4 F4", "G4:w",
        "r C4 E4 F4", "G4:h E4:h", "C4:h E4:h", "D4:w",
        "r E4 E4 D4", "C4:h. C4", "E4:h G4 G4", "G4 F4:h.",
        "r:h E4 F4", "G4:h E4:h", "C4:h D4:h", "C4:w",
      ),
    ),
  }),
  song({
    id: "song.amazing-grace",
    title: "Amazing Grace",
    composer: "John Newton, 1779; tune traditional",
    level: 2,
    hands: "Right hand",
    about: "Three beats in a bar, and the hand moves between G3 and G4. Let it sing.",
    beatsPerBar: 3,
    bpm: 76,
    notes: melody(
      "R",
      bars(
        "r:h G3", "C4:h E4:e C4:e", "E4:h D4", "C4:h A3", "G3:h G3", "C4:h E4:e C4:e", "E4:h D4", "G4:h.",
        "r:h E4", "G4:h E4:e C4:e", "E4:h D4", "C4:h A3", "G3:h G3", "C4:h E4:e C4:e", "E4:h D4", "C4:h.",
      ),
    ),
  }),
  song({
    id: "song.minuet",
    title: "Minuet in G (in C)",
    composer: "Christian Petzold, about 1725 (long thought to be Bach)",
    level: 3,
    hands: "Both hands",
    about: "From Anna Magdalena Bach's notebook, moved to C so it fits your keys. Light eighth notes, a calm left hand.",
    beatsPerBar: 3,
    bpm: 80,
    notes: both(
      bars("G4 C4:e D4:e E4:e F4:e", "G4 C4 C4", "A4 F4:e G4:e A4:e B4:e", "C5 C4 C4", "F4 G4:e F4:e E4:e D4:e", "E4 F4:e E4:e D4:e C4:e", "D4 E4:e D4:e C4:e B3:e", "C4:h."),
      bars("C3:h.", "E3:h.", "F3:h.", "E3:h.", "D3:h.", "C3:h.", "G3:h.", "C3:h."),
    ),
  }),
  song({
    id: "song.fur-elise",
    title: "Für Elise (opening)",
    composer: "Ludwig van Beethoven, 1810",
    level: 3,
    hands: "Both hands",
    about: "The famous opening, an octave lower to fit. The hands take turns: the left answers with a broken chord. Your first black keys: D sharp and G sharp.",
    beatsPerBar: 3,
    bpm: 50,
    notes: both(
      bars(
        "r:h E4:e D#4:e",
        "E4:e D#4:e E4:e B3:e D4:e C4:e",
        "A3 r:h",
        "B3 r:h",
        "C4 r E4:e D#4:e",
        "E4:e D#4:e E4:e B3:e D4:e C4:e",
        "A3 r:h",
        "B3 r C4:e B3:e",
        "A3:h.",
      ),
      bars("r:h.", "r:h.", "r r:e C3:e E3:e A3:e", "r r:e E3:e G#3:e B3:e", "r r:e E3:e r", "r:h.", "r r:e C3:e E3:e A3:e", "r r:e E3:e r", "r:h."),
    ),
  }),
];
