import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Services } from "../services";
import { isTypingTarget, OCTAVE_DOWN, OCTAVE_UP, semitoneForCode } from "../input/computerKeys";
import { noteName } from "../music/notes";
import { Keyboard } from "./Keyboard";
import { PlayView } from "./PlayView";
import { SetupView } from "./SetupView";
import { PracticeView } from "./practice/PracticeView";
import { CourseView } from "./lesson/CourseView";
import { TodayView } from "./today/TodayView";
import { SongsView } from "./songs/SongsView";
import { ProgressView } from "./today/ProgressView";
import { rangeLabel } from "./format";
import { handleSpace } from "./spaceKey";

type Tab = "today" | "course" | "songs" | "play" | "practice" | "progress" | "setup";

export function App({ services }: { services: Services }) {
  const { bus, session, midi, audio, settings } = services;
  const s = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const m = useSyncExternalStore(midi.subscribe, midi.getSnapshot);
  const a = useSyncExternalStore(audio.subscribe, audio.getSnapshot);
  const prefs = useSyncExternalStore(settings.subscribe, settings.getSnapshot);
  const marks = useSyncExternalStore(services.marks.subscribe, services.marks.getSnapshot);
  const [tab, setTab] = useState<Tab>("today");
  const [lessonId, setLessonId] = useState<string | null>(null);
  const [songId, setSongId] = useState<string | null>(null);

  // Reconnect without a prompt when the browser already granted MIDI on an earlier visit.
  useEffect(() => {
    if (m.access !== "idle") return;
    midi.alreadyGranted().then((yes) => {
      if (yes) void midi.connect();
    });
  }, []);

  // Browsers only start audio after a gesture on the page.
  useEffect(() => {
    const unlock = () => void audio.unlock();
    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);
    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
  }, [audio]);

  const press = useCallback(
    (midiNote: number, velocity: number) => bus.emit({ type: "noteon", midi: midiNote, velocity, time: performance.now(), source: "mouse" }),
    [bus],
  );
  const release = useCallback(
    (midiNote: number) => bus.emit({ type: "noteoff", midi: midiNote, time: performance.now(), source: "mouse" }),
    [bus],
  );

  // Computer keyboard: A–; play a piano row, Z and X change octave.
  const typed = useRef(new Map<string, number>());
  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      // Space starts or moves on, Shift+Space repeats. It never presses a focused button or scrolls the page.
      if (e.code === "Space" && !e.metaKey && !e.ctrlKey && !e.altKey && !isTypingTarget(e.target)) {
        e.preventDefault();
        if (!e.repeat) handleSpace(e.shiftKey);
        return;
      }
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      const octave = settings.getSnapshot().computerOctave;
      if (e.code === OCTAVE_DOWN || e.code === OCTAVE_UP) {
        const next = Math.min(7, Math.max(1, octave + (e.code === OCTAVE_UP ? 1 : -1)));
        settings.update({ computerOctave: next });
        return;
      }
      const semi = semitoneForCode(e.code);
      if (semi === null || typed.current.has(e.code)) return;
      const note = (octave + 1) * 12 + semi;
      typed.current.set(e.code, note);
      bus.emit({ type: "noteon", midi: note, velocity: 80, time: e.timeStamp, source: "computer" });
    };
    const onUp = (e: KeyboardEvent) => {
      if (e.code === "Space" && !isTypingTarget(e.target)) e.preventDefault();
      const note = typed.current.get(e.code);
      if (note === undefined) return;
      typed.current.delete(e.code);
      bus.emit({ type: "noteoff", midi: note, time: e.timeStamp, source: "computer" });
    };
    const onBlur = () => {
      for (const note of typed.current.values()) bus.emit({ type: "noteoff", midi: note, time: performance.now(), source: "computer" });
      typed.current.clear();
    };
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [bus, settings]);

  const deviceLabel = m.selectedName ? shortName(m.selectedName) : "MIDI";
  const physicalLabel = s.range && m.connected ? `${deviceLabel} · ${rangeLabel(s.range)}` : null;

  return (
    <div className="app">
      <header className="masthead">
        <div className="masthead-row">
          <h1 className="wordmark">Learn Piano</h1>
          <MidiStatus m={m} onConnect={() => midi.connect()} />
        </div>
        <div className="status-row">
          <p className="status">
            {!a.running ? "Click or press a key to turn on sound" : a.piano === "loading" ? `Loading piano ${Math.round(a.progress * 100)}%` : a.piano === "fallback" ? "Simple tone (piano samples unavailable offline)" : prefs.sound ? "Sound on" : "Sound off"}
          </p>
          <p className="status right">
            {s.pedal && <span className="pedal">Pedal</span>}
            {s.range && m.connected && <span>{rangeLabel(s.range)}</span>}
          </p>
        </div>
        <nav className="tabs" aria-label="Sections">
          <button className="tab" aria-pressed={tab === "today"} onClick={() => setTab("today")}>Today</button>
          <button className="tab" aria-pressed={tab === "course"} onClick={() => { setTab("course"); setLessonId(null); }}>Course</button>
          <button className="tab" aria-pressed={tab === "songs"} onClick={() => { setTab("songs"); setSongId(null); }}>Songs</button>
          <button className="tab" aria-pressed={tab === "play"} onClick={() => setTab("play")}>Play</button>
          <button className="tab" aria-pressed={tab === "practice"} onClick={() => setTab("practice")}>Practice</button>
          <button className="tab" aria-pressed={tab === "progress"} onClick={() => setTab("progress")}>Progress</button>
          <button className="tab" aria-pressed={tab === "setup"} onClick={() => setTab("setup")}>Setup</button>
        </nav>
      </header>

      <main className="content">
        {tab === "today" && (
          <TodayView
            services={services}
            onOpenLesson={(id, step) => { setLessonId(step !== undefined ? `${id}@${step}` : id); setTab("course"); window.scrollTo(0, 0); }}
            onPlay={() => { setTab("songs"); setSongId(null); window.scrollTo(0, 0); }}
          />
        )}
        {tab === "songs" && <SongsView services={services} openId={songId} onOpen={(id) => { setSongId(id); window.scrollTo(0, 0); }} />}
        {tab === "progress" && <ProgressView services={services} />}
        {tab === "course" && <CourseView services={services} openId={lessonId} onOpen={(id) => { setLessonId(id); window.scrollTo(0, 0); }} />}
        {tab === "play" && (
          <PlayView session={s} midi={m} onCalibrate={() => session.startCalibration()} onCancelCalibration={() => session.cancelCalibration()} />
        )}
        {tab === "practice" && <PracticeView services={services} />}
        {tab === "setup" && <SetupView services={services} session={s} midi={m} audio={a} prefs={prefs} />}
      </main>

      <section className="keys-band" aria-label="Keyboard">
        <Keyboard
          marks={marks}
          held={s.held}
          physical={m.connected ? s.range : null}
          physicalLabel={physicalLabel}
          letterNames={prefs.letterNames}
          onPress={press}
          onRelease={release}
        />
      </section>
      <p className="sr-only" aria-live="polite">
        {[...s.held.keys()].map(noteName).join(" ")}
      </p>
    </div>
  );
}

function shortName(name: string) {
  return /minifreak/i.test(name) ? "MiniFreak" : name;
}

function MidiStatus({ m, onConnect }: { m: Services["midi"]["snapshot"]; onConnect: () => void }) {
  if (m.access === "unsupported") return <span className="update">No MIDI in this browser</span>;
  if (m.access === "idle") return <button className="update" onClick={onConnect}>Connect MIDI</button>;
  if (m.access === "requesting") return <span className="update" aria-busy="true">Waiting for permission</span>;
  if (m.access === "denied") return <button className="update" onClick={onConnect}>MIDI blocked · retry</button>;
  if (!m.selectedName) return <span className="update">No MIDI device</span>;
  return (
    <span className="update">
      <span className={`dot${m.connected ? " on" : ""}`} aria-hidden="true" />
      {shortName(m.selectedName)} · {m.connected ? "connected" : "disconnected"}
    </span>
  );
}
