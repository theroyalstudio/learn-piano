import type { DrillSpec } from "../engine/drill";
import type { ExpectedNote } from "../engine/types";
import { fullName } from "../music/notes";
import { melody } from "./notation";
import type { Exercise, Stage } from "./types";

const RH_FINGERS = [1, 2, 3, 4, 5, 4, 3, 2, 1];
const LH_FINGERS = [5, 4, 3, 2, 1, 2, 3, 4, 5];

function ex(e: Omit<Exercise, "beatsPerBar" | "modes"> & Partial<Pick<Exercise, "beatsPerBar" | "modes">>): Exercise {
  return { beatsPerBar: 4, modes: ["wait", "tempo"], ...e };
}

/** Two phrases, the second starting where the first ends: call (right hand) and answer (left hand). */
function callAndAnswer(right: string, left: string, bars = 4): ExpectedNote[] {
  return [...melody("R", right), ...melody("L", left, bars * 4)];
}

const landmarks: DrillSpec = {
  id: "drill.landmarks",
  title: "Landmark notes",
  instruction: "A note appears on the staff. Play it, in the right octave.",
  rounds: 20,
  timeLimitMs: 2000,
  passRate: 0.95,
  skills: ["reading.landmarks"],
  prompt: (_i, rand) => {
    const midi = [60, 67, 53, 60][Math.floor(rand() * 4)];
    return { text: "", detail: "Play this note", staff: midi, accept: (m) => m === midi, show: [midi] };
  },
};

const C_POSITION = [60, 62, 64, 65, 67];

const copyPhrase: DrillSpec = {
  id: "drill.copy-phrase",
  title: "Copy what you hear",
  instruction: "Right hand in C position. Listen to four notes, then play them back. The first note is always shown.",
  rounds: 4,
  timeLimitMs: 30000,
  passRate: 0.75,
  skills: ["ear.copy"],
  prompt: (_i, rand) => {
    let d = Math.floor(rand() * 3);
    const seq = [C_POSITION[d]];
    while (seq.length < 4) {
      const dir = d === 0 ? 1 : d === 4 ? -1 : rand() < 0.5 ? -1 : 1;
      d += dir * (rand() < 0.75 ? 1 : 2);
      d = Math.max(0, Math.min(4, d));
      seq.push(C_POSITION[d]);
    }
    return { text: `Starts on ${fullName(seq[0])}`, sequence: seq, play: seq.map((m) => [m]), show: [] };
  },
};

export const STAGE_2: Stage = {
  number: 2,
  title: "First positions and first reading",
  summary: "Both hands in C position, note lengths, and reading simple lines from the staff.",
  lessons: [
    {
      id: "2.1",
      stage: 2,
      title: "C position, both hands",
      objective: "Play C to G and back with each hand, one finger per key.",
      why: "A fixed hand position means you never have to look for a note: each finger owns a key. Most first pieces live here.",
      prerequisites: ["1.5"],
      explanation: [
        "**Right hand:** thumb on Middle C (C4, Do), then fingers 2, 3, 4 and 5 on D, E, F and G (Re, Mi, Fa, Sol).",
        "**Left hand:** little finger on C3, then fingers 4, 3, 2 and 1 on D, E, F and G. The left thumb ends up on G3.",
        "From here on the music is also shown on the **staff**, the five lines printed music is written on. Just watch it for now; reading starts in lesson 2.4.",
      ],
      practical: "Rest both hands in C position with your eyes closed. Move one finger at a time without the others lifting.",
      steps: [
        {
          kind: "exercise",
          exercise: ex({
            id: "2.1.rh",
            title: "C to G and back, right hand",
            instruction: "Thumb on Middle C, one finger per key.",
            notes: melody("R", "C4 D4 E4 F4 G4 F4 E4 D4 C4:w", 0, RH_FINGERS),
            bpm: 60,
            skills: ["rh.five-finger"],
            pass: { accuracy: 0.95 },
            display: "staff",
          }),
        },
        {
          kind: "exercise",
          exercise: ex({
            id: "2.1.lh",
            title: "C to G and back, left hand",
            instruction: "Little finger on C3, one finger per key.",
            notes: melody("L", "C3 D3 E3 F3 G3 F3 E3 D3 C3:w", 0, LH_FINGERS),
            bpm: 60,
            skills: ["lh.five-finger"],
            pass: { accuracy: 0.95 },
            display: "staff",
          }),
        },
      ],
      gate: "twoDays",
    },
    {
      id: "2.2",
      stage: 2,
      title: "Quarter, half and whole notes",
      objective: "Hold each note for its full length: one, two or four beats.",
      why: "Rhythm is half of music. The same notes held for different lengths make a different tune.",
      prerequisites: ["1.6"],
      explanation: [
        "A **quarter note** (a filled head with a stem) lasts one beat. A **half note** (an open head with a stem) lasts two. A **whole note** (an open head, no stem) lasts four.",
        "Count out loud, \"1, 2, 3, 4\", and keep the key down until the next note is due. Letting go early is the most common slip, so the app checks how long you hold.",
      ],
      practical: "Clap and count: four quarters, two halves, one whole. For a half note, clap on 1 and keep your hands together through 2.",
      steps: [
        {
          kind: "exercise",
          exercise: ex({
            id: "2.2.values",
            title: "One key, three lengths",
            instruction: "Middle C with any finger. Hold each note until the next one.",
            notes: melody("R", "C4 C4 C4 C4 C4:h C4:h C4:w C4 C4 C4:h"),
            bpm: 60,
            modes: ["tempo"],
            skills: ["rhythm.values"],
            pass: { accuracy: 1, spreadMs: 90, meanOffsetMs: 90, minHold: 0.75 },
            display: "staff",
          }),
        },
        {
          kind: "exercise",
          exercise: ex({
            id: "2.2.values-lh",
            title: "Lengths in the left hand",
            instruction: "Left hand finger 1 on G3. Hold each note until the next one.",
            notes: melody("L", "G3:h G3 G3 G3:w G3 G3 G3:h G3:w"),
            bpm: 60,
            modes: ["tempo"],
            skills: ["rhythm.values", "lh.pulse"],
            pass: { accuracy: 1, spreadMs: 90, meanOffsetMs: 90, minHold: 0.75 },
            display: "staff",
          }),
        },
      ],
      gate: "twoDays",
    },
    {
      id: "2.3",
      stage: 2,
      title: "Steady quarters in both hands",
      objective: "Play the five-finger pattern evenly at 60 bpm, each hand.",
      why: "Even fingers are what make playing sound calm. The ring and little fingers are weaker, and they tend to rush or drag.",
      prerequisites: ["2.1"],
      explanation: [
        "Play exactly with the click, every note the same loudness. Listen for the fourth and fifth fingers: they are the ones that slip.",
        "If the timing spread is large, slow the tempo by a few clicks, get it even, then come back up.",
      ],
      steps: [
        {
          kind: "exercise",
          exercise: ex({
            id: "2.3.rh",
            title: "Even five, right hand",
            instruction: "C position. Up and down twice, one note per click.",
            notes: melody("R", "C4 D4 E4 F4 G4 F4 E4 D4 C4 D4 E4 F4 G4 F4 E4 D4 C4:w"),
            bpm: 60,
            modes: ["tempo"],
            skills: ["rh.five-finger", "rhythm.pulse"],
            pass: { accuracy: 0.95, spreadMs: 50, meanOffsetMs: 60, minBpm: 60 },
            display: "staff",
          }),
        },
        {
          kind: "exercise",
          exercise: ex({
            id: "2.3.lh",
            title: "Even five, left hand",
            instruction: "C position. Up and down twice, one note per click.",
            notes: melody("L", "C3 D3 E3 F3 G3 F3 E3 D3 C3 D3 E3 F3 G3 F3 E3 D3 C3:w"),
            bpm: 60,
            modes: ["tempo"],
            skills: ["lh.five-finger", "rhythm.pulse", "lh.pulse"],
            pass: { accuracy: 0.95, spreadMs: 50, meanOffsetMs: 60, minBpm: 60 },
            display: "staff",
          }),
        },
      ],
      gate: "twoDays",
    },
    {
      id: "2.4",
      stage: 2,
      title: "The staff: three landmark notes",
      objective: "See Middle C (Do), treble G (Sol) or bass F (Fa) on the staff, and play it within two seconds.",
      why: "Reading note by note from the bottom line is slow. Readers jump to a landmark they know, then count a step or two from it.",
      prerequisites: ["1.4"],
      explanation: [
        "Piano music uses two staffs joined by a brace: the **treble staff** on top for the right hand, the **bass staff** below for the left.",
        "**Middle C (Do)** sits on its own short line (a ledger line) between the two staffs.",
        "The treble clef curls around the second line from the bottom: that line is **G above Middle C** (G4, Sol). The bass clef's two dots surround the fourth line: that line is **F below Middle C** (F3, Fa).",
      ],
      practical: "Draw the grand staff on paper and put the three landmarks on it. Say each name as you draw it.",
      steps: [{ kind: "drill", drill: landmarks }],
      gate: "twoDays",
    },
    {
      id: "2.5",
      stage: 2,
      title: "Steps on the staff",
      objective: "Read and play a four-bar line that moves by steps.",
      why: "Most melodies move to the next note up or down. Seeing a step and moving one finger is the core of reading.",
      prerequisites: ["2.4", "2.1"],
      explanation: [
        "Notes sit either **on a line** or **in a space**. A **step** goes from a line to the next space, or a space to the next line: one key, one finger.",
        "Don't name every note. Find the first one, then read the shape: up a step, up a step, down a step.",
        "The names are hidden now. If you pause, the key is marked after a few seconds.",
      ],
      steps: [
        {
          kind: "exercise",
          exercise: ex({
            id: "2.5.rh",
            title: "Stepping, right hand",
            instruction: "C position. Read from the staff.",
            notes: melody("R", "C4 D4 E4 F4 G4 F4 E4 D4 E4 F4 G4 F4 E4 D4 C4:h"),
            bpm: 60,
            skills: ["reading.steps", "rh.five-finger"],
            pass: { accuracy: 0.95 },
            display: "read",
          }),
        },
        {
          kind: "exercise",
          exercise: ex({
            id: "2.5.lh",
            title: "Stepping, left hand",
            instruction: "C position. Read from the bass staff.",
            notes: melody("L", "C3 D3 E3 D3 C3 D3 E3 F3 G3 F3 E3 D3 C3:w"),
            bpm: 60,
            skills: ["reading.steps", "lh.five-finger"],
            pass: { accuracy: 0.95 },
            display: "read",
          }),
        },
      ],
      gate: "twoDays",
    },
    {
      id: "2.6",
      stage: 2,
      title: "Skips on the staff",
      objective: "Read lines that move by steps and by skips.",
      why: "Skips (thirds) are the other common move. They also outline chords, which you will play in Stage 4.",
      prerequisites: ["2.5"],
      explanation: [
        "A **skip** goes from a line to the next line, or a space to the next space. On the keyboard it skips one white key, so it skips one finger: 1 to 3, or 3 to 5.",
        "Line, line: skip. Line, space: step. Your eye learns this faster than names.",
      ],
      steps: [
        {
          kind: "exercise",
          exercise: ex({
            id: "2.6.rh",
            title: "Steps and skips, right hand",
            instruction: "C position. Read from the staff.",
            notes: melody("R", "C4 E4 G4 E4 C4 D4 E4 C4 E4 G4 F4 D4 C4:w"),
            bpm: 60,
            skills: ["reading.skips", "rh.five-finger"],
            pass: { accuracy: 0.95 },
            display: "read",
          }),
        },
        {
          kind: "exercise",
          exercise: ex({
            id: "2.6.lh",
            title: "Steps and skips, left hand",
            instruction: "C position. Read from the bass staff.",
            notes: melody("L", "C3 E3 G3 E3 D3 F3 E3 C3 G3 E3 F3 D3 C3:w"),
            bpm: 60,
            skills: ["reading.skips", "lh.five-finger"],
            pass: { accuracy: 0.95 },
            display: "read",
          }),
        },
      ],
      gate: "twoDays",
    },
    {
      id: "2.7",
      stage: 2,
      title: "Rests",
      objective: "Keep counting through silence, and play nothing during a rest.",
      why: "Silence is written as carefully as sound. Rests give music its breathing and its groove.",
      prerequisites: ["2.2"],
      explanation: [
        "A **rest** is a beat of silence with its own length. The **quarter rest** looks like a zigzag. The **half rest** is a small block sitting on the middle line; the **whole rest** hangs below the fourth line.",
        "Keep counting through rests, and lift your finger off the key so the sound stops.",
      ],
      steps: [
        {
          kind: "exercise",
          exercise: ex({
            id: "2.7.rests",
            title: "Sound and silence",
            instruction: "Right hand in C position. Play only where there is a note.",
            notes: melody("R", "C4 r C4 r E4 E4 r:h G4 r G4 r C4:h r:h"),
            bpm: 60,
            modes: ["tempo"],
            skills: ["rhythm.rests", "reading.steps"],
            pass: { accuracy: 0.95, spreadMs: 80, meanOffsetMs: 80, noExtra: true },
            display: "read",
          }),
        },
      ],
      gate: "twoDays",
    },
    {
      id: "2.8",
      stage: 2,
      title: "Melodies shared between hands",
      objective: "Play two short tunes where the right hand asks and the left hand answers, at 70 bpm.",
      why: "Passing a melody between hands is the first step to playing with both, and real tunes are the reward for the work so far.",
      prerequisites: ["2.5", "2.3"],
      explanation: [
        "Both hands stay in C position. The right hand plays the first phrase; the left hand answers with the same tune an octave lower.",
        "In the last bar of Beethoven's **Ode to Joy** there is a **dotted quarter** (one and a half beats) followed by an **eighth** (half a beat): long, short, then the half note.",
        "**Au clair de la lune** is a French folk song from the 1700s. Keep the half notes full.",
      ],
      steps: [
        {
          kind: "exercise",
          exercise: ex({
            id: "2.8.ode",
            title: "Ode to Joy",
            instruction: "Beethoven. Right hand, then the left hand answers.",
            notes: callAndAnswer(
              "E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:q. D4:e D4:h",
              "E3 E3 F3 G3 G3 F3 E3 D3 C3 C3 D3 E3 D3:q. C3:e C3:h",
            ),
            bpm: 70,
            skills: ["hands.alternate", "reading.steps"],
            pass: { accuracy: 0.95, spreadMs: 80, minBpm: 70 },
            display: "staff",
          }),
        },
        {
          kind: "exercise",
          exercise: ex({
            id: "2.8.lune",
            title: "Au clair de la lune",
            instruction: "French folk song. Right hand, then the left hand answers.",
            notes: callAndAnswer("C4 C4 C4 D4 E4:h D4:h C4 E4 D4 D4 C4:w", "C3 C3 C3 D3 E3:h D3:h C3 E3 D3 D3 C3:w"),
            bpm: 70,
            skills: ["hands.alternate", "reading.skips"],
            pass: { accuracy: 0.95, spreadMs: 80, minBpm: 70 },
            display: "staff",
          }),
        },
      ],
      gate: "twoDays",
    },
    {
      id: "2.9",
      stage: 2,
      title: "Play a tune you heard",
      objective: "Copy a four-note phrase by ear.",
      why: "Playing what you hear connects your ear to your hands: it's how you'll pick out Beatles songs later without sheet music.",
      prerequisites: ["1.7", "2.1"],
      explanation: [
        "Listen to the whole phrase before you play. Sing it back quietly, then find it: each note is either a step or a skip from the one before, up or down.",
        "A wrong note starts the phrase again, so take your time.",
      ],
      steps: [{ kind: "drill", drill: copyPhrase }],
      gate: "twoDays",
    },
    {
      id: "2.10",
      stage: 2,
      title: "Stage review",
      objective: "Read a new line at sight, and play a tune with steady time.",
      why: "Reading something you've never seen is the real test of reading. When this feels easy, Stage 3 adds new hand positions.",
      prerequisites: ["2.6", "2.7", "2.8"],
      explanation: [
        "Before you start, look over the whole line for ten seconds: the first note, where it goes up and down, any skips or long notes.",
        "Then keep going. A slip in time is better than stopping.",
      ],
      steps: [
        {
          kind: "exercise",
          exercise: ex({
            id: "2.10.sight",
            title: "A new line, both hands",
            instruction: "Right hand first, then the left. Read from the staff.",
            notes: callAndAnswer("E4 D4 C4 E4 G4:h F4 E4 D4 E4 F4 D4 C4:w", "G3 E3 C3 E3 D3:h F3 E3 G3 F3 E3 D3 C3:w"),
            bpm: 60,
            skills: ["reading.steps", "reading.skips", "hands.alternate"],
            pass: { accuracy: 0.95, spreadMs: 80 },
            display: "read",
          }),
        },
        { kind: "drill", drill: { ...landmarks, id: "drill.landmarks-review", rounds: 12 } },
      ],
      gate: "twoDays",
    },
  ],
};
