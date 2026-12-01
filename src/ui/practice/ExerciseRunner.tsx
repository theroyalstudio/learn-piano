import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Staff } from "../staff/Staff";
import type { Exercise, Mode } from "../../curriculum/types";
import { PracticeSession, type AttemptResult } from "../../engine/PracticeSession";
import type { NoteResult, Verdict } from "../../engine/types";
import { noteName, solfege } from "../../music/notes";
import { sameMarks, type Services } from "../../services";
import type { KeyMark } from "../Keyboard";
import { useNow } from "../useNow";
import { useSpace } from "../spaceKey";

interface Props {
  exercise: Exercise;
  services: Services;
  stage: number;
  onResult?: (r: AttemptResult) => void;
  /** What Space does once this exercise is done: go to the next step, lesson or song. */
  onNext?: () => void;
}

/** Plays one exercise: mode and tempo controls, count-in, live marks on the keyboard, the result in words. */
export function ExerciseRunner({ exercise, services, stage, onResult, onNext }: Props) {
  const session = useMemo(
    () =>
      new PracticeSession(exercise, {
        bus: services.bus,
        audio: services.audio,
        latencyMs: () => services.settings.getSnapshot().latencyMs,
        stage,
        onResult,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [exercise.id, stage],
  );
  useEffect(() => () => session.dispose(), [session]);
  const p = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const running = p.phase === "countin" || p.phase === "playing";
  const display = exercise.display ?? "names";
  const reading = display === "read";
  // In reading exercises the keyboard only gives the answer away after a pause or a slip.
  const stepStart = useRef<{ step: number; at: number }>({ step: -1, at: 0 });
  const waitStep = p.wait?.step ?? -1;
  if (stepStart.current.step !== waitStep) stepStart.current = { step: waitStep, at: performance.now() };
  const now = useNow((running && p.mode === "tempo") || (reading && running && p.mode === "wait"), reading && p.mode === "wait" ? 250 : 40);
  const hintNow = !reading || p.wrongKey !== null || now - stepStart.current.at > READ_HINT_MS;

  useSpace((shift) => {
    const phase = session.getSnapshot().phase;
    const busy = phase === "countin" || phase === "playing";
    if (shift) {
      if (busy) session.stop();
      void session.start();
    } else if (phase === "ready") void session.start();
    else if (phase === "done") (onNext ? onNext() : void session.start());
  });

  const groups = useMemo(() => groupByBeat(exercise.notes.map((e, i) => ({ e, i }))), [exercise]);
  const results = p.evaluation?.results ?? null;

  // Beat position, for the count-in number and the cursor.
  const beatPos = p.run ? (now - p.run.startMs) / p.run.msPerBeat : null;
  const countBeat = running && beatPos !== null && beatPos < 0 ? exercise.beatsPerBar + Math.floor(beatPos) + 1 : null;
  const countIn = countBeat !== null && countBeat >= 1 ? countBeat : null;

  // Marks on the keyboard.
  useEffect(() => {
    const marks = new Map<number, KeyMark>();
    if (p.phase === "playing" && p.mode === "wait" && p.wait) {
      if (hintNow) for (const m of p.wait.remaining) marks.set(m, "target");
      if (p.wrongKey !== null) marks.set(p.wrongKey, "wrong");
    } else if (running && p.mode === "tempo" && p.run && beatPos !== null) {
      const recent = (r: NoteResult) => r.played && now - r.played.on < 450;
      exercise.notes.forEach((e, i) => {
        const r = results?.[i];
        if (r && r.played && recent(r)) {
          marks.set(r.verdict === "wrong" ? r.played.midi : e.midi, r.verdict as KeyMark);
        } else if (!reading && (!r || r.verdict === "missed") && e.beat - beatPos <= 1 && e.beat - beatPos > -0.25 && !marks.has(e.midi)) {
          marks.set(e.midi, "target");
        }
      });
    } else if (p.phase === "ready" && p.mode === "wait" && !reading) {
      for (const e of groups[0]?.notes ?? []) marks.set(e.e.midi, "target");
    }
    services.marks.set(marks, sameMarks);
  }, [p, now, beatPos, running, results, exercise, groups, services.marks, hintNow, reading]);
  useEffect(() => () => services.marks.set(new Map()), [services.marks]);

  const currentGroup =
    p.mode === "wait" ? (p.wait && !p.wait.done ? p.wait.step : running ? 0 : -1) : beatPos !== null && running ? groups.findIndex((g) => g.beat + g.beats > beatPos) : -1;

  return (
    <section className="exercise">
      <p className="kicker">{exercise.modes.length > 1 ? "Exercise" : "Timing exercise"}</p>
      <h2 className="headline">{exercise.title}</h2>
      <p className="instruction">{exercise.instruction}</p>

      <div className="controls">
        {exercise.modes.length > 1 && (
          <div className="control">
            <span className="label">Mode</span>
            {exercise.modes.map((m: Mode) => (
              <button key={m} className="switch" aria-pressed={p.mode === m} onClick={() => session.setMode(m)}>
                {m === "wait" ? "Wait for me" : "With metronome"}
              </button>
            ))}
          </div>
        )}
        {p.mode === "tempo" && (
          <div className="control">
            <span className="label">Tempo</span>
            <button className="step" aria-label="Slower" disabled={running} onClick={() => session.setBpm(p.bpm - 4)}>‹</button>
            <span className="bpm tnum">{p.bpm}</span>
            <button className="step" aria-label="Faster" disabled={running} onClick={() => session.setBpm(p.bpm + 4)}>›</button>
            <span className="label">bpm</span>
          </div>
        )}
        <div className="control">
          {running ? (
            <button className="text-button" onClick={() => session.stop()}>Stop</button>
          ) : (
            <button className="text-button strong" onClick={() => void session.start()}>{p.phase === "done" ? "Again" : "Start"}</button>
          )}
        </div>
        <KeyHint done={p.phase === "done"} next={!!onNext} />
      </div>

      {p.mode === "tempo" && <p className="countin tnum" aria-live="assertive">{countIn !== null ? countIn : " "}</p>}

      {display !== "names" && (
        <Staff
          notes={exercise.notes}
          beatsPerBar={exercise.beatsPerBar}
          current={currentGroup >= 0 && running ? groups[currentGroup]?.beat ?? null : null}
          marks={groups.map((g, gi) => ({
            beat: g.beat,
            verdicts: g.notes.map((n) => verdictFor(n.i, p.mode, results, p.wait, gi)),
            // Reading exercises hide the names; otherwise they sit under the notes, letter and solfège.
            names: reading ? undefined : [g.notes.map((n) => noteName(n.e.midi)).join(" "), g.notes.map((n) => solfege(n.e.midi)).join(" ")],
          }))}
        />
      )}

      {display === "names" && <ol className="strip" aria-label="Notes in this exercise">
        {groups.map((g, gi) => (
          <li key={gi} className={gi === currentGroup ? "current" : undefined}>
            <span className="names">{g.notes.map((n) => noteName(n.e.midi)).join(" ")}</span>
            <span className="solfege">{g.notes.map((n) => solfege(n.e.midi)).join(" ")}</span>
            <span className="fingers">{g.notes.map((n) => n.e.finger ?? "").join(" ")}</span>
            <Verdicts verdicts={g.notes.map((n) => verdictFor(n.i, p.mode, results, p.wait, gi))} />
          </li>
        ))}
      </ol>}

      {p.mode === "wait" && p.wait?.lastMessage && p.phase === "playing" && <p className="hint" role="status">{p.wait.lastMessage}</p>}
      {p.phase === "ready" && p.mode === "wait" && (
        <p className="hint">{reading ? "Press Start, then read and play each note at your own pace. If you pause, the key is marked for you." : "Press Start, then play each marked key at your own pace."}</p>
      )}
      {p.phase === "ready" && p.mode === "tempo" && <p className="hint">Press Start. After {exercise.beatsPerBar} clicks, play one note per click.</p>}

      {p.phase === "done" && p.result && <ResultPanel result={p.result} />}
    </section>
  );
}

const READ_HINT_MS = 4000;

/** Reminds what Space and Shift+Space do; hidden on touch screens, where there is no space bar. */
export function KeyHint({ done, next }: { done: boolean; next: boolean }) {
  return (
    <div className="control key-hint" aria-hidden="true">
      <kbd>Space</kbd> {done ? (next ? "next" : "again") : "start"} · <kbd>Shift</kbd>+<kbd>Space</kbd> repeat
    </div>
  );
}

function verdictFor(i: number, mode: Mode, results: NoteResult[] | null, wait: { step: number } | null, group: number): Verdict | null {
  if (mode === "tempo") return results?.[i]?.verdict ?? null;
  if (!wait) return null;
  return group < wait.step ? "correct" : null;
}

function groupByBeat<T extends { e: { beat: number; beats: number } }>(items: T[]) {
  const map = new Map<number, T[]>();
  for (const it of items) map.set(it.e.beat, [...(map.get(it.e.beat) ?? []), it]);
  return [...map.entries()].sort((a, b) => a[0] - b[0]).map(([beat, notes]) => ({ beat, beats: Math.max(...notes.map((n) => n.e.beats)), notes }));
}

function Verdicts({ verdicts }: { verdicts: (Verdict | null)[] }) {
  return (
    <span className="verdicts" aria-label={verdicts.map((v) => v ?? "not yet").join(", ")}>
      {verdicts.map((v, i) => (
        <svg key={i} width="22" height="12" viewBox="0 0 22 12" aria-hidden="true">
          {v === null && <circle cx="11" cy="6" r="1.5" fill="var(--rule)" />}
          {v === "missed" && <circle cx="11" cy="6" r="4" fill="none" stroke="var(--ink)" strokeWidth="1.2" />}
          {(v === "correct" || v === "early" || v === "late") && <circle cx="11" cy="6" r="4" fill="var(--ink)" />}
          {v === "early" && <path d="M3 1V11" stroke="var(--ink)" strokeWidth="1.2" />}
          {v === "late" && <path d="M19 1V11" stroke="var(--ink)" strokeWidth="1.2" />}
          {v === "wrong" && <path d="M7 2L15 10M15 2L7 10" stroke="var(--ink)" strokeWidth="1.2" />}
        </svg>
      ))}
    </span>
  );
}

function ResultPanel({ result }: { result: AttemptResult }) {
  const s = result.evaluation?.summary;
  const [open, setOpen] = useState(false);
  return (
    <div className="result" aria-live="polite">
      <p className="kicker">{result.passed ? "Passed" : "Result"}</p>
      <p className="result-headline">{result.feedback.headline}</p>
      {result.feedback.next && <p className="result-next">{result.feedback.next}</p>}
      {s && (
        <>
          <button className="text-button details-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>Details</button>
          {open && (
            <dl className="table compact">
              <div><dt>Right notes</dt><dd className="tnum">{s.correct + s.early + s.late} of {s.notes}</dd></div>
              <div><dt>On time</dt><dd className="tnum">{s.correct} of {s.notes}{s.early ? ` · ${s.early} early` : ""}{s.late ? ` · ${s.late} late` : ""}</dd></div>
              {s.wrong + s.missed + s.extra > 0 && (
                <div><dt>Slips</dt><dd className="tnum">{[s.wrong && `${s.wrong} wrong`, s.missed && `${s.missed} missed`, s.extra && `${s.extra} extra`].filter(Boolean).join(" · ")}</dd></div>
              )}
              {s.meanOffsetMs !== null && (
                <div><dt>Timing</dt><dd className="tnum">{Math.abs(Math.round(s.meanOffsetMs))} ms {s.meanOffsetMs < 0 ? "ahead" : "behind"} on average{s.spreadMs !== null ? ` · spread ±${Math.round(s.spreadMs)} ms` : ""}</dd></div>
              )}
              <div><dt>Tempo</dt><dd className="tnum">{result.bpm} bpm</dd></div>
            </dl>
          )}
        </>
      )}
      {result.wait && result.wait.stepTimes.length > 0 && (
        <p className="result-next tnum">
          Average {(result.wait.stepTimes.reduce((a, b) => a + b, 0) / result.wait.stepTimes.length / 1000).toFixed(1)} s per note.
        </p>
      )}
    </div>
  );
}
