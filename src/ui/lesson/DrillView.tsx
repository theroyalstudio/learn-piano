import { useEffect, useMemo, useRef, useState } from "react";
import { DrillRunner, scoreDrill, type DrillScore, type DrillSpec } from "../../engine/drill";
import type { Services } from "../../services";
import type { KeyMark } from "../Keyboard";
import { Staff } from "../staff/Staff";
import { useSpace } from "../spaceKey";
import { KeyHint } from "../practice/ExerciseRunner";

interface Props {
  drill: DrillSpec;
  services: Services;
  onDone?: (score: DrillScore) => void;
  /** What Space does once the drill is done. */
  onNext?: () => void;
}

/** Asks one question at a time; the answer is a key on the keyboard or a button. */
export function DrillView({ drill, services, onDone, onNext }: Props) {
  const [run, setRun] = useState(0);
  const [runner, setRunner] = useState<DrillRunner | null>(null);
  const [, force] = useState(0);
  const [score, setScore] = useState<DrillScore | null>(null);
  const [wrongShown, setWrongShown] = useState<number[]>([]);
  const sectionRef = useRef<HTMLElement>(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const snap = runner?.snapshot ?? null;
  const prompt = snap?.prompt ?? null;

  const finish = (r: DrillRunner) => {
    const s = scoreDrill(drill, r.snapshot.answers);
    setScore(s);
    onDoneRef.current?.(s);
  };

  const after = (r: DrillRunner, right: boolean | null) => {
    if (right === null) {
      force((n) => n + 1);
      return;
    }
    setWrongShown(right ? [] : (r.snapshot.prompt?.show ?? []));
    force((n) => n + 1);
    if (r.snapshot.done) finish(r);
  };

  // Keyboard answers.
  useEffect(() => {
    if (!runner) return;
    return services.bus.subscribe((e) => {
      if (e.type !== "noteon") return;
      const seq = runner.snapshot.prompt?.sequence;
      const right = runner.key(e.midi, performance.now());
      after(runner, right);
      if (right === false && seq) window.setTimeout(() => hearRef.current(), 600);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [runner, services.bus]);

  // Ear prompts: play the notes when the prompt appears.
  const hear = useMemo(
    () => () => {
      const notes = runner?.snapshot.prompt?.play;
      if (!notes) return;
      const { audio } = services;
      void audio.unlock().then(() => {
        const t0 = audio.now + 0.15;
        notes.forEach((chord, i) => chord.forEach((m) => audio.playAt(m, t0 + i * 0.8, 0.7, 80)));
      });
    },
    [runner, services],
  );
  const hearRef = useRef(hear);
  hearRef.current = hear;
  useEffect(() => {
    if (prompt?.play) hear();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prompt]);

  // Show where the right keys were after a wrong answer.
  useEffect(() => {
    const marks = new Map<number, KeyMark>();
    for (const m of wrongShown) marks.set(m, "target");
    services.marks.set(marks, (a, b) => a.size === b.size && [...a.keys()].every((k) => b.has(k)));
  }, [wrongShown, services.marks]);
  useEffect(() => () => services.marks.set(new Map()), [services.marks]);

  const start = () => {
    setScore(null);
    setWrongShown([]);
    setRunner(new DrillRunner(drill, performance.now()));
    setRun((n) => n + 1);
    // Bring the question above the keyboard.
    if (!window.matchMedia("(min-width: 960px)").matches)
      requestAnimationFrame(() => sectionRef.current?.querySelector(".controls")?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };

  const running = !!snap && !snap.done;
  useSpace((shift) => {
    if (shift) start();
    else if (!runner && !score) start();
    else if (score) (onNext ? onNext() : start());
  });

  return (
    <section className="exercise drill" key={run} ref={sectionRef}>
      <p className="kicker">Drill</p>
      <h2 className="headline">{drill.title}</h2>
      <p className="instruction">{drill.instruction}</p>

      <div className="controls">
        <div className="control">
          <span className="label">Rounds</span>
          <span className="tnum">{snap && !snap.done ? `${snap.index + 1} of ${snap.rounds}` : drill.rounds}</span>
        </div>
        <div className="control">
          <span className="label">Aim</span>
          <span className="tnum">{(drill.timeLimitMs / 1000).toLocaleString()} s each</span>
        </div>
        <div className="control">
          {snap && !snap.done ? (
            <button className="text-button" onClick={() => { setRunner(null); setWrongShown([]); }}>Stop</button>
          ) : (
            <button className="text-button strong" onClick={start}>{score ? "Again" : "Start"}</button>
          )}
        </div>
        {!running && <KeyHint done={!!score} next={!!onNext} />}
      </div>

      {prompt && (
        <div className="prompt" aria-live="assertive">
          {prompt.staff !== undefined ? (
            <Staff notes={[{ midi: prompt.staff, beat: 0, beats: 4, hand: prompt.staff >= 60 ? "R" : "L" }]} beatsPerBar={4} label="Note to play" timeSignature={false} />
          ) : (
            <p className="prompt-text">{prompt.text}</p>
          )}
          {prompt.sequence && (
            <p className="sequence" aria-label={`${snap!.progress} of ${prompt.sequence.length} notes`}>
              {prompt.sequence.map((_, i) => (
                <span key={i} className={i < snap!.progress ? "on" : undefined} />
              ))}
              <button className="text-button" onClick={hear}>Hear again</button>
            </p>
          )}
          {prompt.detail && <p className="prompt-detail">{prompt.detail}</p>}
          {prompt.choices && (
            <div className="answers">
              {prompt.choices.map((c) => (
                <button
                  key={c}
                  className="answer"
                  onClick={() => {
                    const right = runner!.choose(c, performance.now());
                    after(runner!, right);
                    if (right === false && prompt.play) hear();
                  }}
                >
                  {c}
                </button>
              ))}
              {prompt.play && <button className="text-button" onClick={hear}>Hear again</button>}
            </div>
          )}
        </div>
      )}
      {snap?.last && !snap.done && (
        <p className="hint" role="status">
          {snap.last.right ? "Yes." : prompt?.show.length ? "Not that one. The marked keys are right." : prompt?.sequence ? "Not quite. Listen again and start from the first note." : prompt?.play ? "Not that one. Listen again." : snap.last.text}
        </p>
      )}
      {!runner && !score && <p className="hint">Press Start. Answer each one as soon as you know it.</p>}

      {score && <DrillResult score={score} drill={drill} />}
    </section>
  );
}

function DrillResult({ score, drill }: { score: DrillScore; drill: DrillSpec }) {
  const secs = (ms: number) => (ms / 1000).toFixed(1);
  const slow = score.right - score.fluent;
  return (
    <div className="result" aria-live="polite">
      <p className="kicker">{score.passed ? "Passed" : "Result"}</p>
      <p className="result-headline">
        {score.fluent} of {score.rounds} right within {secs(drill.timeLimitMs)} s.
      </p>
      <p className="result-next">
        {score.passed
          ? score.medianMs !== null
            ? `Typical answer ${secs(score.medianMs)} s. Well done.`
            : "Well done."
          : slow > score.rounds - score.right
            ? `Most answers were right but slow. Aim for ${Math.ceil(drill.passRate * score.rounds)} within the time: speed comes from repeating, not rushing.`
            : `Aim for ${Math.ceil(drill.passRate * score.rounds)} of ${score.rounds}. Go again, and take a breath before each answer.`}
      </p>
    </div>
  );
}
