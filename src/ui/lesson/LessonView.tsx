import { Fragment, useCallback, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { stepKey } from "../../curriculum";
import type { Lesson, LessonStep } from "../../curriculum/types";
import type { AttemptResult } from "../../engine/PracticeSession";
import { dayKey, lessonProgress, type LessonProgress } from "../../progress/derive";
import type { Attempt } from "../../progress/types";
import type { Services } from "../../services";
import { ExerciseRunner } from "../practice/ExerciseRunner";
import { DrillView } from "./DrillView";
import { CalibrateStep, ConnectStep, RoutineStep, SelfCheck } from "./SetupSteps";
import { useSpace } from "../spaceKey";

/** Width at which lessons and songs show text and exercise side by side (matches styles.css). */
export const SPLIT_QUERY = "(min-width: 960px)";

/** **bold** in lesson text. */
export function rich(text: string): ReactNode {
  return text.split(/(\*\*[^*]+\*\*)/).map((part, i) => (part.startsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>));
}

export function stepTitle(step: LessonStep): string {
  switch (step.kind) {
    case "exercise":
      return step.exercise.title;
    case "drill":
      return step.drill.title;
    case "connect":
      return "Connect";
    case "calibrate":
      return "Measure";
    case "selfcheck":
      return step.title;
    case "routine":
      return "Your routine";
  }
}

export function stateLabel(p: LessonProgress, today: string): string {
  switch (p.state) {
    case "new":
      return "Not started";
    case "started":
      return `${p.steps.filter((s) => s.passed).length} of ${p.steps.length} steps passed`;
    case "again":
      return p.firstPassDay !== null && p.firstPassDay < today ? "Passed once · play it again today to finish" : "Passed once · come back tomorrow to finish";
    case "done":
      return "Done";
  }
}

export function LessonView({ lesson, services, onBack, onNext, initialStep }: { lesson: Lesson; services: Services; onBack: () => void; onNext?: () => void; initialStep?: number }) {
  const attempts = useSyncExternalStore(services.progress.subscribe, services.progress.getSnapshot);
  const keys = useMemo(() => lesson.steps.map((_, i) => stepKey(lesson, i)), [lesson]);
  const progress = useMemo(() => lessonProgress(lesson, keys, attempts), [lesson, keys, attempts]);
  const [current, setCurrent] = useState(() => (initialStep !== undefined && initialStep < lesson.steps.length ? initialStep : progress.next));
  const today = dayKey(Date.now());
  // The explanation is open the first time; afterwards the steps come first and the text is one click away.
  const [showText, setShowText] = useState(() => progress.state === "new");
  const stepRef = useRef<HTMLDivElement>(null);
  const go = (i: number) => {
    setCurrent(i);
    // In one column the step sits below the text, so bring it into view; side by side it is already there.
    if (!window.matchMedia(SPLIT_QUERY).matches) requestAnimationFrame(() => stepRef.current?.scrollIntoView({ block: "start", behavior: "smooth" }));
  };

  const record = useCallback(
    (i: number, passed: boolean, detail?: Attempt["detail"]) =>
      services.progress.record({ lessonId: lesson.id, step: keys[i], kind: lesson.steps[i].kind as Attempt["kind"], passed, detail }),
    [services.progress, lesson, keys],
  );
  const step = lesson.steps[current];
  const passCurrent = useCallback((detail?: Attempt["detail"]) => record(current, true, detail), [record, current]);
  const onExercise = useCallback(
    (r: AttemptResult) => {
      const s = r.evaluation?.summary;
      record(current, r.passed, {
        mode: r.mode,
        bpm: r.bpm,
        accuracy: s ? s.accuracy : null,
        meanOffsetMs: s?.meanOffsetMs ?? null,
        spreadMs: s?.spreadMs ?? null,
        mistakes: r.wait ? r.wait.mistakes.length : null,
      });
    },
    [record, current],
  );

  const passed = progress.steps[current]?.passed ?? false;
  const lastStepDone = progress.steps.every((s) => s.passed);
  const next = current < lesson.steps.length - 1 ? () => go(current + 1) : onNext;
  // Exercises and drills handle Space themselves; the other steps move on with it once done.
  const runnerStep = step.kind === "exercise" || step.kind === "drill";
  useSpace(() => passed && next?.(), !runnerStep);

  return (
    <>
      <button className="back" onClick={onBack}>Course</button>
      <div className="split">
      <article className="lesson split-context">
        <p className="kicker">Lesson {lesson.id} · {stateLabel(progress, today)}</p>
        <h2 className="headline">{lesson.title}</h2>
        <p className="objective">{lesson.objective}</p>
        <p className="why">{lesson.why}</p>
        {showText && lesson.explanation.map((p, i) => (
          <p key={i} className="explain">{rich(p)}</p>
        ))}
        {showText && lesson.practical && (
          <p className="practical"><span className="label">Away from the screen</span>{rich(lesson.practical)}</p>
        )}
        {progress.state !== "new" && (
          <button className="text-button reread" aria-expanded={showText} onClick={() => setShowText(!showText)}>The lesson</button>
        )}
      </article>

      <div className="split-work">
      {lesson.steps.length > 1 && (
        <nav className="steps" aria-label="Steps">
          {lesson.steps.map((s, i) => (
            <button key={i} className="switch" aria-pressed={i === current} onClick={() => go(i)}>
              {i + 1}. {stepTitle(s)} {progress.steps[i].complete ? "✓" : progress.steps[i].passed ? "· once" : ""}
            </button>
          ))}
        </nav>
      )}

      <div key={`${lesson.id}-${current}`} ref={stepRef} className="step-anchor">
        {step.kind === "exercise" && <ExerciseRunner exercise={step.exercise} services={services} stage={lesson.stage} onResult={onExercise} onNext={next} />}
        {step.kind === "drill" && (
          <DrillView
            drill={step.drill}
            services={services}
            onDone={(s) => record(current, s.passed, { rate: s.rate, right: s.right, fluent: s.fluent, rounds: s.rounds, medianMs: s.medianMs })}
            onNext={next}
          />
        )}
        {step.kind === "connect" && <ConnectStep services={services} passed={passed} onPass={passCurrent} />}
        {step.kind === "calibrate" && <CalibrateStep services={services} passed={passed} onPass={passCurrent} />}
        {step.kind === "selfcheck" && <SelfCheck title={step.title} items={step.items} passed={passed} onPass={passCurrent} />}
        {step.kind === "routine" && <RoutineStep passed={passed} onPass={passCurrent} />}
      </div>

      {passed && (
        <div className="next-row">
          {current < lesson.steps.length - 1 ? (
            <button className="text-button strong" onClick={() => go(current + 1)}>Next step</button>
          ) : lastStepDone && onNext ? (
            <button className="text-button strong" onClick={onNext}>Next lesson</button>
          ) : null}
          {progress.state === "again" && <p className="hint">{lesson.gate === "twoDays" ? "This lesson counts as done once you pass it again on another day. Sleep is part of learning." : ""}</p>}
        </div>
      )}
      </div>
      </div>
    </>
  );
}
