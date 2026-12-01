import type { Stage } from "./types";

export const STAGE_0: Stage = {
  number: 0,
  title: "Set up",
  summary: "Connect the MiniFreak, measure it, and sit well at it.",
  lessons: [
    {
      id: "0.1",
      stage: 0,
      title: "Connect your keyboard",
      objective: "The app hears every key you press on the MiniFreak.",
      why: "Everything that follows listens to your playing. Without a connection the app can only use the on-screen keyboard.",
      prerequisites: [],
      explanation: [
        "Connect the MiniFreak to this computer with a USB cable and switch it on. Then press **Connect MIDI** at the top right and allow access when the browser asks.",
        "Turn the MiniFreak's own volume down: the app plays a piano sound for every key. Switch off its arpeggiator and sequencer, which would send notes of their own.",
        "No keyboard to hand? You can follow every lesson on the on-screen keyboard or with your computer keys, and connect later.",
      ],
      steps: [{ kind: "connect" }],
      gate: "once",
    },
    {
      id: "0.2",
      stage: 0,
      title: "Measure your keyboard",
      objective: "The app knows which notes are under your fingers.",
      why: "The MiniFreak has 37 keys, three octaves. A piano has 88. Lessons are written to fit your keys, and the app needs to know where they sit.",
      prerequisites: ["0.1"],
      explanation: [
        "Press your lowest key, then your highest. If you press an octave button later, the app notices and follows.",
      ],
      steps: [{ kind: "calibrate" }],
      gate: "once",
    },
    {
      id: "0.3",
      stage: 0,
      title: "Sit and shape the hand",
      objective: "Sit at a comfortable height, with relaxed, curved fingers.",
      why: "Tension is the most common obstacle for adult beginners. Good posture now saves months of unlearning later.",
      prerequisites: [],
      explanation: [
        "Sit facing the middle of the keyboard, far enough back that your elbows are slightly in front of your body. Forearms roughly level with the keys.",
        "Let your hand hang loosely by your side, then lift it onto the keys without changing its shape. That gentle curve, as if holding a small ball, is the shape to keep.",
        "Play with the fleshy tips of the fingers. The thumb plays on its side corner. Keep the wrist level, neither dropped nor raised.",
      ],
      practical: "Rest both hands on the keys for one minute. Close your eyes and notice any tension in shoulders, wrists or thumbs. Let it go.",
      steps: [
        {
          kind: "selfcheck",
          id: "posture",
          title: "Check each one",
          items: [
            "Elbows slightly in front of my body, forearms level with the keys",
            "Shoulders relaxed, not raised",
            "Fingers curved, playing on the tips",
            "Wrist level, not dropping below the keys",
            "Thumb resting lightly on its side",
          ],
        },
      ],
      gate: "once",
    },
    {
      id: "0.4",
      stage: 0,
      title: "Plan your practice",
      objective: "A short, regular practice time you can keep.",
      why: "Twenty focused minutes every day teach far more than two hours once a week. Your memory consolidates while you sleep between sessions.",
      prerequisites: [],
      explanation: [
        "Each day the app plans your session: a short review, the current lesson, a drill for your weakest skill, and later a piece to read and a piece to learn.",
        "Practise slowly. A tempo where every note is right teaches your hands; a fast one with mistakes teaches the mistakes.",
      ],
      steps: [{ kind: "routine" }],
      gate: "once",
    },
  ],
};
