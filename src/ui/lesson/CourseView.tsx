import { useMemo, useSyncExternalStore } from "react";
import { LESSONS, STAGES, lessonById } from "../../curriculum";
import { dayKey, type LessonProgress } from "../../progress/derive";
import { allProgress, suggestLesson } from "../../progress/learner";
import type { Services } from "../../services";
import { LessonView, stateLabel } from "./LessonView";

/** The course: stages and their lessons, each with where you stand. Opening a lesson is never blocked. */
export function CourseView({ services, openId, onOpen }: { services: Services; openId: string | null; onOpen: (id: string | null) => void }) {
  const attempts = useSyncExternalStore(services.progress.subscribe, services.progress.getSnapshot);
  const progress = useMemo(() => allProgress(attempts), [attempts]);
  const today = dayKey(Date.now());

  // "1.2" opens a lesson; "1.2@1" opens it at its second step.
  const [id, at] = (openId ?? "").split("@");
  const lesson = id ? lessonById(id) : undefined;
  if (lesson) {
    const idx = LESSONS.indexOf(lesson);
    const next = LESSONS[idx + 1];
    return (
      <LessonView
        key={openId}
        lesson={lesson}
        services={services}
        initialStep={at !== undefined ? Number(at) : undefined}
        onBack={() => onOpen(null)}
        onNext={next ? () => onOpen(next.id) : undefined}
      />
    );
  }

  const ready = (id: string) => lessonById(id)!.prerequisites.every((p) => progress.get(p)?.state === "done" || progress.get(p)?.state === "again");
  const suggested = suggestLesson(progress, today);
  const due = suggested && progress.get(suggested.id)!.state === "again";

  return (
    <>
      {suggested && (
        <section className="callout">
          <p className="kicker">{due ? "Finish today" : progress.get(suggested.id)!.state === "new" ? "Up next" : "Continue"}</p>
          <h2 className="headline">{suggested.id} {suggested.title}</h2>
          <p className="note">{suggested.objective}</p>
          <button className="text-button strong" onClick={() => onOpen(suggested.id)}>Open lesson</button>
        </section>
      )}
      {STAGES.map((stage) => (
        <section key={stage.number} className="stage">
          <p className="kicker stage-head">Stage {stage.number} · {stage.title}</p>
          <p className="stage-summary">{stage.summary}</p>
          <ul className="rows">
            {stage.lessons.map((l) => {
              const p = progress.get(l.id)!;
              const waiting = !ready(l.id) && p.state === "new";
              return (
                <li key={l.id}>
                  <button className="row lesson-row" onClick={() => onOpen(l.id)}>
                    <StateMark state={p.state} />
                    <span className="row-title">{l.id} {l.title}</span>
                    <span className="row-meta">
                      {waiting ? `Best after ${l.prerequisites.join(", ")}` : stateLabel(p, today)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <p className="hint stage-foot">Stage 3, new hand positions and sharps and flats, comes next.</p>
    </>
  );
}

/** Filled: done. Half: passed once, needs another day. Ring: started. Nothing: not started. */
function StateMark({ state }: { state: LessonProgress["state"] }) {
  return (
    <svg className="row-mark" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
      {state === "done" && <circle cx="5" cy="5" r="4" fill="var(--ink)" />}
      {state === "again" && (
        <>
          <circle cx="5" cy="5" r="3.5" fill="none" stroke="var(--ink)" />
          <path d="M5 1A4 4 0 0 1 5 9Z" fill="var(--ink)" />
        </>
      )}
      {state === "started" && <circle cx="5" cy="5" r="3.5" fill="none" stroke="var(--ink)" />}
    </svg>
  );
}
