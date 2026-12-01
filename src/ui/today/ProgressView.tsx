import { useMemo, useRef, useState, useSyncExternalStore } from "react";
import { LESSONS, STAGES, lessonById, stepKey } from "../../curriculum";
import { dayKey } from "../../progress/derive";
import { allProgress, skillScores } from "../../progress/learner";
import type { Services } from "../../services";
import { stepTitle } from "../lesson/LessonView";
import { SONGS } from "../../curriculum/songs";

/** Where you stand: days practised, lessons done, skills, recent attempts, and a backup. */
export function ProgressView({ services }: { services: Services }) {
  const attempts = useSyncExternalStore(services.progress.subscribe, services.progress.getSnapshot);
  const progress = useMemo(() => allProgress(attempts), [attempts]);
  const skills = useMemo(() => skillScores(attempts).sort((a, b) => b.score - a.score), [attempts]);
  const [message, setMessage] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const days = new Set(attempts.map((a) => dayKey(a.at)));
  const week = Array.from({ length: 7 }, (_, i) => dayKey(Date.now() - (6 - i) * 86_400_000));
  const doneCount = LESSONS.filter((l) => progress.get(l.id)?.state === "done").length;
  const recent = [...attempts].sort((a, b) => b.at - a.at).slice(0, 12);

  const exportFile = () => {
    const blob = new Blob([JSON.stringify(services.progress.export(), null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `learn-piano-backup-${dayKey(Date.now())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    setMessage("Backup saved to your Downloads folder.");
  };
  const importFile = async (f: File) => {
    try {
      const added = services.progress.import(JSON.parse(await f.text()));
      setMessage(added ? `Added ${added} attempts from the backup.` : "Everything in that backup is already here.");
    } catch (e) {
      setMessage(e instanceof Error && e.message.startsWith("This") ? e.message : "That file couldn't be read.");
    }
  };

  return (
    <>
      <dl className="table">
        <div>
          <dt>Last 7 days</dt>
          <dd>
            <span className="week" aria-label={`Practised on ${week.filter((d) => days.has(d)).length} of the last 7 days`}>
              {week.map((d) => (
                <span key={d} className={days.has(d) ? "on" : undefined} title={d} />
              ))}
            </span>
            <span className="aside">Practised on {week.filter((d) => days.has(d)).length} of the last 7 days · {days.size} {days.size === 1 ? "day" : "days"} in all</span>
          </dd>
        </div>
        <div>
          <dt>Lessons</dt>
          <dd>
            {doneCount} of {LESSONS.length} done
            {STAGES.map((s) => (
              <span key={s.number} className="aside">
                Stage {s.number} · {s.lessons.filter((l) => progress.get(l.id)?.state === "done").length} of {s.lessons.length}
              </span>
            ))}
          </dd>
        </div>
      </dl>

      <p className="kicker section-head">Skills</p>
      {skills.length === 0 ? (
        <p className="empty">Skills appear here once you've tried an exercise or a drill.</p>
      ) : (
        <ul className="skills">
          {skills.map((s) => (
            <li key={s.skill}>
              <span className="skill-name">{s.name}</span>
              <svg className="skill-bar" width="120" height="8" aria-hidden="true">
                <rect x="0.5" y="0.5" width="119" height="7" fill="none" stroke="var(--ink)" />
                <rect x="0.5" y="0.5" width={Math.round(119 * s.score)} height="7" fill="var(--ink)" />
              </svg>
              <span className="skill-score tnum">{Math.round(s.score * 100)}%</span>
            </li>
          ))}
        </ul>
      )}

      <p className="kicker section-head">Recent</p>
      {recent.length === 0 ? (
        <p className="empty">Nothing yet. Your attempts are listed here, newest first.</p>
      ) : (
        <ol className="recent">
          {recent.map((a, i) => {
            const lesson = lessonById(a.lessonId);
            const songTitle = a.lessonId === "songs" ? SONGS.find((x) => x.id === a.step)?.title : undefined;
            const index = lesson ? lesson.steps.findIndex((_, j) => stepKey(lesson, j) === a.step) : -1;
            return (
              <li key={i}>
                <span className="tnum">{new Date(a.at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
                <span>{songTitle ? `Song · ${songTitle}` : lesson ? `${lesson.id} ${index >= 0 ? stepTitle(lesson.steps[index]) : lesson.title}` : a.lessonId}</span>
                <span className="small-caps">{a.passed ? "Passed" : "Tried"}</span>
              </li>
            );
          })}
        </ol>
      )}

      <p className="kicker section-head">Backup</p>
      <p className="note-text">Progress is saved in this browser on this computer. Save a backup now and then, or to move to another browser.</p>
      <div className="controls">
        <div className="control"><button className="text-button" onClick={exportFile} disabled={attempts.length === 0}>Save backup</button></div>
        <div className="control">
          <button className="text-button" onClick={() => file.current?.click()}>Restore from backup</button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && void importFile(e.target.files[0])} />
        </div>
      </div>
      {message && <p className="hint" role="status">{message}</p>}
    </>
  );
}
