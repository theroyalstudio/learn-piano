import { useMemo, useSyncExternalStore } from "react";
import { LESSONS, STAGES, lessonById, stepKey } from "../../curriculum";
import { dayKey, lessonProgress, type LessonProgress } from "../../progress/derive";
import type { Services } from "../../services";
import { LessonView, stateLabel } from "./LessonView";

/** The course: stages and their lessons, each with where you stand. Opening a lesson is never blocked. */
export function CourseView({ services, openId, onOpen }: { services: Services; openId: string | null; onOpen: (id: string | null) => void }) {
  const attempts = useSyncExternalStore(services.progress.subscribe, services.progress.getSnapshot);
  const progress = useMemo(() => {
    const map = new Map<string, LessonProgress>();
    for (const l of LESSONS) map.set(l.id, lessonProgress(l, l.steps.map((_, i) => stepKey(l, i)), attempts));
    return map;
  }, [attempts]);
  const today = dayKey(Date.now());

  const lesson = openId ? lessonById(openId) : undefined;
  if (lesson) {
    const idx = LESSONS.indexOf(lesson);
    const next = LESSONS[idx + 1];
    return <LessonView key={lesson.id} lesson={lesson} services={services} onBack={() => onOpen(null)} onNext={next ? () => onOpen(next.id) : undefined} />;
  }

  // Suggest the first lesson that isn't done and whose prerequisites are; a lesson waiting for its second day comes first.
  const ready = (id: string) => lessonById(id)!.prerequisites.every((p) => progress.get(p)?.state === "done" || progress.get(p)?.state === "again");
  const due = LESSONS.find((l) => progress.get(l.id)!.state === "again" && progress.get(l.id)!.firstPassDay! < today);
  const suggested = due ?? LESSONS.find((l) => progress.get(l.id)!.state !== "done" && progress.get(l.id)!.state !== "again" && ready(l.id));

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
      <p className="hint stage-foot">Stage 2, reading music on the staff, comes next.</p>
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
