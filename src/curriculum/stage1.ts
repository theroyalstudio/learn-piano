import type { DrillSpec } from "../engine/drill";
import { fullName, letterAndSolfege, pitchClass, type Letter } from "../music/notes";
import { melody } from "./notation";
import type { Stage } from "./types";

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pick = <T,>(xs: readonly T[], rand: () => number) => xs[Math.floor(rand() * xs.length)];

/** Shows every key of a pitch class between C3 and C5, so a wrong answer can point at the right ones. */
const allOf = (pc: number) => [48, 60, 72].map((c) => c + pc).filter((m) => m <= 72);

function letterDrill(id: string, title: string, letters: string[], rounds: number, timeLimitMs: number): DrillSpec {
  let previous = "";
  return {
    id,
    title,
    instruction: "Play any key with the letter shown, in any octave. Answer as quickly as you can.",
    rounds,
    timeLimitMs,
    passRate: 0.9,
    skills: ["geography.letters"],
    prompt: (_i, rand) => {
      let letter = pick(letters, rand);
      if (letter === previous && letters.length > 1) letter = pick(letters.filter((l) => l !== previous), rand);
      previous = letter;
      const pc = LETTER_PC[letter];
      return { text: letterAndSolfege(letter as Letter), accept: (m) => pitchClass(m) === pc, show: allOf(pc) };
    },
  };
}

const groupsDrill: DrillSpec = {
  id: "drill.black-groups",
  title: "Two or three",
  instruction: "Play any black key in a group of the size shown.",
  rounds: 10,
  timeLimitMs: 3000,
  passRate: 0.9,
  skills: ["geography.black"],
  prompt: (_i, rand) => {
    const two = rand() < 0.5;
    const pcs = two ? [1, 3] : [6, 8, 10];
    return {
      text: two ? "Two" : "Three",
      detail: two ? "A black key from a group of two" : "A black key from a group of three",
      accept: (m) => pcs.includes(pitchClass(m)),
      show: pcs.flatMap((pc) => [60 + pc]),
    };
  },
};

const octaveDrill: DrillSpec = {
  id: "drill.octaves",
  title: "Which C, which G",
  instruction: "Play exactly the note shown, in the right octave. C4 is Middle C.",
  rounds: 12,
  timeLimitMs: 4000,
  passRate: 0.9,
  skills: ["geography.octaves"],
  prompt: (_i, rand) => {
    const midi = pick([48, 55, 60, 67, 72], rand);
    return { text: fullName(midi), accept: (m) => m === midi, show: [midi] };
  },
};

const RH = [60, 62, 64, 65, 67];
const LH = [55, 53, 52, 50, 48]; // finger 1 on G3 … finger 5 on C3

const fingerDrill: DrillSpec = {
  id: "drill.fingers",
  title: "Finger numbers",
  instruction: "Hands in C position: right thumb on Middle C, left little finger on the C below. Play with the finger named.",
  rounds: 16,
  timeLimitMs: 3000,
  passRate: 0.9,
  skills: ["technique.fingers"],
  prompt: (_i, rand) => {
    const right = rand() < 0.5;
    const finger = 1 + Math.floor(rand() * 5);
    const midi = (right ? RH : LH)[finger - 1];
    return { text: `${right ? "Right" : "Left"} ${finger}`, detail: `${right ? "Right" : "Left"} hand, finger ${finger}`, accept: (m) => m === midi, show: [midi] };
  },
};

const directionDrill: DrillSpec = {
  id: "drill.up-down",
  title: "Up or down",
  instruction: "Listen to two notes. Did the second go up or down?",
  rounds: 10,
  timeLimitMs: 8000,
  passRate: 0.9,
  skills: ["ear.direction"],
  prompt: (_i, rand) => {
    const a = 55 + Math.floor(rand() * 12);
    const step = 2 + Math.floor(rand() * 6);
    const up = rand() < 0.5;
    const b = up ? a + step : a - step;
    return { text: "Up or down?", choices: ["Up", "Down"], answer: up ? "Up" : "Down", show: [], play: [[a], [b]] };
  },
};

export const STAGE_1: Stage = {
  number: 1,
  title: "Keyboard geography and pulse",
  summary: "Find any note without searching, know your fingers, and feel a steady beat.",
  lessons: [
    {
      id: "1.1",
      stage: 1,
      title: "Groups of two and three",
      objective: "Find the groups of two and three black keys anywhere on the keyboard.",
      why: "The black keys are the map. Every white key is named by where it sits next to them.",
      prerequisites: [],
      explanation: [
        "Look at the black keys: they come in a **group of two**, then a **group of three**, over and over. One group of two plus one group of three, with the white keys around them, is an **octave**: twelve keys that repeat up and down the keyboard.",
        "Your MiniFreak has three of these patterns, plus one extra C at the top.",
      ],
      practical: "Without looking at the screen, touch every group of two from low to high, then every group of three, using fingers 2 and 3, then 2, 3 and 4.",
      steps: [
        {
          kind: "exercise",
          exercise: {
            id: "1.1.walk",
            title: "Walk the groups",
            instruction: "Play each group of two black keys, low to high, then each group of three.",
            notes: melody("R", "C#3 D#3 C#4 D#4 F#3 G#3 A#3 F#4 G#4 A#4"),
            bpm: 60,
            beatsPerBar: 4,
            modes: ["wait"],
            skills: ["geography.black"],
            pass: { accuracy: 1 },
          },
        },
        { kind: "drill", drill: groupsDrill },
      ],
      gate: "once",
    },
    {
      id: "1.2",
      stage: 1,
      title: "C, D and E (Do, Re, Mi)",
      objective: "Find every C, D and E in under three seconds.",
      why: "C is the home key of the keyboard and of your first pieces. D and E complete the group around it.",
      prerequisites: ["1.1"],
      explanation: [
        "The white keys are named with the first seven letters: **A B C D E F G**, then they start again.",
        "The same notes also have syllable names, used in Portugal, Brazil and much of Europe: **C = Do, D = Re, E = Mi, F = Fa, G = Sol, A = La, B = Si**. The app shows both.",
        "**C (Do)** is the white key just left of each group of two black keys. **D (Re)** sits between the two black keys. **E (Mi)** is just right of them.",
        "Say the names out loud as you play: it ties the sound, the place and the name together.",
      ],
      practical: "Play every C on the keyboard, saying \"C\" each time. Then every D, then every E.",
      steps: [{ kind: "drill", drill: letterDrill("drill.cde", "Find C, D, E", ["C", "D", "E"], 20, 3000) }],
      gate: "twoDays",
    },
    {
      id: "1.3",
      stage: 1,
      title: "F, G, A and B (Fa, Sol, La, Si)",
      objective: "Find any of the seven white notes in under two and a half seconds.",
      why: "With all seven letters you can find every white key, and every note you will ever read lands on one of them or a black key beside it.",
      prerequisites: ["1.2"],
      explanation: [
        "**F (Fa)** is the white key just left of each group of three black keys. **G (Sol)** and **A (La)** sit inside the group of three. **B (Si)** is just right of it, next to the following C (Do).",
        "Two landmarks are enough: C on the left of the two, F on the left of the three. Count up from them.",
      ],
      practical: "Play C D E F G A B C slowly from Middle C, saying each name. Then again, singing Do Re Mi Fa Sol La Si Do.",
      steps: [{ kind: "drill", drill: letterDrill("drill.all-letters", "Find any white key", ["C", "D", "E", "F", "G", "A", "B"], 20, 2500) }],
      gate: "twoDays",
    },
    {
      id: "1.4",
      stage: 1,
      title: "Octaves and Middle C",
      objective: "Play a named note in the right octave, such as C3, G4 or C5.",
      why: "Reading music means knowing not only which letter, but which one of them. Middle C is the anchor between your two hands.",
      prerequisites: ["1.3"],
      explanation: [
        "Each C starts a new **octave**, and the number counts them from the bottom of a full piano. **Middle C is C4** (Do), near the middle of a piano, and the C in the middle of your MiniFreak.",
        "The C below it is C3, the one above is C5. Every note from one C up to the next B shares the C's number: D4, E4 and G4 are all just above Middle C.",
        "Your MiniFreak's screen may call Middle C \"C3\". That's another naming habit for the same key; this app always uses C4.",
      ],
      steps: [
        {
          kind: "exercise",
          exercise: {
            id: "1.4.cs",
            title: "Every C, low to high",
            instruction: "Play C3, then Middle C (C4), then C5.",
            notes: melody("R", "C3 C4 C5"),
            bpm: 60,
            beatsPerBar: 4,
            modes: ["wait"],
            skills: ["geography.octaves"],
            pass: { accuracy: 1 },
          },
        },
        { kind: "drill", drill: octaveDrill },
      ],
      gate: "twoDays",
    },
    {
      id: "1.5",
      stage: 1,
      title: "Finger numbers",
      objective: "Play with any finger the app names, in either hand, without hesitating.",
      why: "Music and teachers name fingers by number. Knowing them instantly lets you follow fingering, which is how pieces stay easy to play.",
      prerequisites: ["0.3"],
      explanation: [
        "Fingers are numbered the same way on both hands: **thumb 1, index 2, middle 3, ring 4, little finger 5**.",
        "In **C position**, the right thumb rests on Middle C and each finger takes the next white key up to G. The left little finger rests on the C below (C3) and the fingers go up to the left thumb on G3.",
        "So the two thumbs sit close together around Middle C, and the left hand's numbers run backwards along the keys. That is the part to practise.",
      ],
      practical: "Put both hands flat on a table. Tap the finger numbers as you say them: 1 2 3 4 5, then 5 4 3 2 1, one hand then the other.",
      steps: [{ kind: "drill", drill: fingerDrill }],
      gate: "twoDays",
    },
    {
      id: "1.6",
      stage: 1,
      title: "A steady beat",
      objective: "Play exactly with a click at 60 beats per minute.",
      why: "Steady time matters more than speed or even the right notes: listeners forgive a wrong note in time, but not a stumble.",
      prerequisites: ["1.4"],
      explanation: [
        "The **beat** is the steady pulse under music, the one you tap your foot to. A metronome clicks it for you. **60 bpm** means sixty beats per minute: one per second.",
        "Listen to one bar of clicks first (the count-in), then play on each click. Aim to land exactly on it, not just after.",
      ],
      practical: "Count \"1, 2, 3, 4\" out loud with the clicks while tapping your knee, before you play.",
      steps: [
        {
          kind: "exercise",
          exercise: {
            id: "1.6.rh",
            title: "Middle C on the beat, right hand",
            instruction: "Right hand finger 1 or 3 on Middle C. Play once on each click, eight times.",
            notes: melody("R", "C4 C4 C4 C4 C4 C4 C4 C4"),
            bpm: 60,
            beatsPerBar: 4,
            modes: ["tempo"],
            skills: ["rhythm.pulse"],
            pass: { accuracy: 1, spreadMs: 70, meanOffsetMs: 80 },
          },
        },
        {
          kind: "exercise",
          exercise: {
            id: "1.6.lh",
            title: "C3 on the beat, left hand",
            instruction: "Left hand finger 3 on C3. Play once on each click, eight times.",
            notes: melody("L", "C3 C3 C3 C3 C3 C3 C3 C3"),
            bpm: 60,
            beatsPerBar: 4,
            modes: ["tempo"],
            skills: ["rhythm.pulse", "lh.pulse"],
            pass: { accuracy: 1, spreadMs: 70, meanOffsetMs: 80 },
          },
        },
      ],
      gate: "twoDays",
    },
    {
      id: "1.7",
      stage: 1,
      title: "Up and down by ear",
      objective: "Hear whether a melody moves up or down.",
      why: "Your ear is your best teacher. Hearing direction is the first step to playing what you hear and catching your own mistakes.",
      prerequisites: [],
      explanation: [
        "On the keyboard, **right is up** (higher) and **left is down** (lower).",
        "Listen to the two notes. Sing them softly if you can: your voice will feel which way it moved before you have to think about it.",
      ],
      steps: [{ kind: "drill", drill: directionDrill }],
      gate: "twoDays",
    },
  ],
};
