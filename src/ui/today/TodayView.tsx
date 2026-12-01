import { useMemo, useSyncExternalStore } from "react";
import { todayPlan, type PlanItem } from "../../progress/learner";
import type { Services } from "../../services";

const KIND: Record<PlanItem["kind"], string> = { review: "Review", lesson: "Lesson", drill: "Drill", play: "Play" };

/** Today's twenty minutes, planned from what you've done so far. */
export function TodayView({ services, onOpenLesson, onPlay }: { services: Services; onOpenLesson: (id: string, step?: number) => void; onPlay: () => void }) {
  const attempts = useSyncExternalStore(services.progress.subscribe, services.progress.getSnapshot);
  const plan = useMemo(() => todayPlan(attempts), [attempts]);
  const date = new Date().toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" });
  const done = plan.filter((p) => p.doneToday).length;
  const first = attempts.length === 0;

  return (
    <>
      <section className="callout">
        <p className="kicker">{date}</p>
        <h2 className="headline">{first ? "Welcome. Twenty minutes, one step at a time." : done === 0 ? "Today's twenty minutes." : done >= plan.length - 1 ? "Today's practice is done. Well played." : "Good, keep going."}</h2>
        <p className="note">{first ? "Start with the first lesson: it connects your MiniFreak. The plan adapts as you go." : "Work top to bottom. Stop while it still feels good."}</p>
      </section>
      <ol className="rows plan">
        {plan.map((item, i) => (
          <li key={i}>
            <button className="row plan-row" onClick={() => (item.lessonId ? onOpenLesson(item.lessonId, item.step) : onPlay())}>
              <span className="plan-time tnum">{item.minutes} min</span>
              <span className="plan-body">
                <span className="kicker">{KIND[item.kind]}{item.doneToday ? " · done today" : ""}</span>
                <span className="row-title">{item.title}</span>
                <span className="row-meta">{item.detail}</span>
              </span>
              <span className="plan-check" aria-label={item.doneToday ? "Done today" : undefined}>{item.doneToday ? "✓" : ""}</span>
            </button>
          </li>
        ))}
      </ol>
    </>
  );
}
