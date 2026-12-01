# Learn Piano

A personal piano teacher in the browser. It listens to a MIDI keyboard (built around an Arturia MiniFreak), shows every note on a virtual keyboard, and will grow into a full beginner curriculum with real-time feedback.

The product plan lives in the project's plan document. This repository follows its roadmap: M1 MIDI and keyboard, M2 timing and evaluation, M3 lessons, M4 MVP.

## Open the app

Once GitHub Pages is on (Settings → Pages → Source: **GitHub Actions**), every merge to `main` publishes the app to:

**https://theroyalstudio.github.io/learn-piano/**

Open it in Chrome, Dia or Edge. To keep it in your Dock like any other app, use the browser's install option (in Chrome: the install icon at the right of the address bar, or ⋮ → Cast, save and share → Install page as app). After the first visit it also opens without an internet connection.

## Run it locally (for development)

Needs Node 20 or later.

```sh
npm install
npm run dev
```

Open http://localhost:5173 in Chrome, Edge, Dia or another Chromium browser (Firefox 108+ also works). Safari has no Web MIDI; the on-screen keyboard still works there.

Web MIDI needs a secure context, and `localhost` counts as one.

## Using the MiniFreak

1. Connect it by USB and switch it on.
2. Click **Connect MIDI** and allow access when the browser asks.
3. The app picks the MiniFreak automatically. On the Play tab, choose **Measure now** and press your lowest key, then your highest.
4. Turn the MiniFreak's volume down: the app plays a piano sound for every note.
5. Turn off its arpeggiator and sequencer; they send notes too.

Pressing an octave button is detected from the next note outside the measured range, and the range moves with it.

Note names follow scientific pitch: Middle C is C4 (MIDI 60). Many synths, Arturia's included, call it C3; Setup has a switch for how your synth names notes.

Computer keys play notes too: A W S E D F T G Y H U J K is C to C, Z and X change octave.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on localhost:5173 |
| `npm test` | Unit tests (Vitest) |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Production build into `dist/` |

## Layout

| Path | Module |
| --- | --- |
| `src/midi/` | Web MIDI access, device choice, hot-plug, message parsing |
| `src/engine/` | Evaluator (right, early, late, wrong, missed), feedback in words, wait mode, practice sessions |
| `src/curriculum/` | Exercises, written in a compact note format (`melody("R", "C4 D4 E4:h")`) |
| `src/core/` | Shared note bus, session state, range calibration |
| `src/audio/` | Piano sampler (cached for offline) with a built-in fallback tone, sustain pedal, metronome, latency measurement |
| `src/input/` | Computer-keyboard input |
| `src/music/` | Note names and MIDI numbers |
| `src/ui/` | Screens and the SVG keyboard |
| `src/styles.css` | Design tokens and styles, shared with the materia-prima apps |

The piano samples are the Splendid Grand Piano, loaded through [smplr](https://github.com/danigb/smplr) on first use and cached by the browser.
