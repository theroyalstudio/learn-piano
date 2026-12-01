import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { SONGS, type Song } from "../../curriculum/songs";
import type { AttemptResult } from "../../engine/PracticeSession";
import type { Attempt } from "../../progress/types";
import type { Services } from "../../services";
import { ExerciseRunner } from "../practice/ExerciseRunner";

const LEVELS: Record<Song["level"], string> = { 1: "Level 1 · First tunes", 2: "Level 2 · Both hands, wider range", 3: "Level 3 · Classical pieces" };

/** Songs to play along with: listen first, then play at your own pace or with the metronome. */
export function SongsView({ services, openId, onOpen }: { services: Services; openId: string | null; onOpen: (id: string | null) => void }) {
  const attempts = useSyncExternalStore(services.progress.subscribe, services.progress.getSnapshot);
  const best = useMemo(() => bestBySong(attempts), [attempts]);
  const song = SONGS.find((s) => s.id === openId);

  if (song) {
    const next = SONGS[SONGS.indexOf(song) + 1];
    return <SongView key={song.id} song={song} services={services} onBack={() => onOpen(null)} onNext={next ? () => onOpen(next.id) : undefined} best={best.get(song.id)} />;
  }

  return (
    <>
      <p className="lede-note">Public domain tunes arranged for your keys. Beatles, Pink Floyd and Caetano come later, as chord charts or songs you bring in yourself.</p>
      {([1, 2, 3] as const).map((level) => (
        <section key={level} className="stage">
          <p className="kicker stage-head">{LEVELS[level]}</p>
          <ul className="rows">
            {SONGS.filter((s) => s.level === level).map((s) => (
              <li key={s.id}>
                <button className="row" onClick={() => onOpen(s.id)}>
                  <span className="row-title">{s.title}</span>
                  <span className="row-meta">
                    {s.composer} · {s.hands}
                    {best.get(s.id) ? ` · ${bestLabel(best.get(s.id)!)}` : ""}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}

interface Best {
  /** Highest tempo played through with the metronome and passed. */
  bpm: number | null;
  /** Played through without a slip in Wait for me. */
  wait: boolean;
}

function bestBySong(attempts: readonly Attempt[]): Map<string, Best> {
  const map = new Map<string, Best>();
  for (const a of attempts) {
    if (a.lessonId !== "songs" || !a.passed) continue;
    const b = map.get(a.step) ?? { bpm: null, wait: false };
    if (a.detail?.mode === "tempo" && typeof a.detail.bpm === "number") b.bpm = Math.max(b.bpm ?? 0, a.detail.bpm);
    if (a.detail?.mode === "wait") b.wait = true;
    map.set(a.step, b);
  }
  return map;
}

function bestLabel(b: Best): string {
  return b.bpm !== null ? `Played at ${b.bpm} bpm` : b.wait ? "Played through, own pace" : "";
}

function SongView({ song, services, onBack, onNext, best }: { song: Song; services: Services; onBack: () => void; onNext?: () => void; best?: Best }) {
  const [listening, setListening] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(() => () => {
    if (timer.current !== null) window.clearTimeout(timer.current);
  }, []);

  /** Plays the whole song at its tempo through the app's piano. */
  const listen = async () => {
    const { audio } = services;
    await audio.unlock();
    const spb = 60 / song.bpm;
    const t0 = audio.now + 0.2;
    for (const n of song.notes) audio.playAt(n.midi, t0 + n.beat * spb, Math.max(0.15, n.beats * spb * 0.92), n.hand === "L" ? 58 : 76);
    const end = Math.max(...song.notes.map((n) => n.beat + n.beats));
    setListening(true);
    timer.current = window.setTimeout(() => setListening(false), (end * spb + 0.6) * 1000);
  };

  const onResult = (r: AttemptResult) => {
    const s = r.evaluation?.summary;
    services.progress.record({
      lessonId: "songs",
      step: song.id,
      kind: "exercise",
      passed: r.passed,
      detail: { mode: r.mode, bpm: r.bpm, accuracy: s ? s.accuracy : null, mistakes: r.wait ? r.wait.mistakes.length : null },
    });
  };

  return (
    <>
      <button className="back" onClick={onBack}>All songs</button>
      <div className="split">
      <div className="split-context">
      <p className="kicker song-kicker">{song.composer} · {song.hands}{best && bestLabel(best) ? ` · ${bestLabel(best)}` : ""}</p>
      <p className="song-about">{song.about}</p>
      <div className="controls listen">
        <div className="control">
          <button className="text-button strong" onClick={() => void listen()} disabled={listening}>{listening ? "Listening…" : "Listen first"}</button>
        </div>
        <div className="control"><span className="label">Tip</span><span className="small-note">Learn it in Wait for me, then use the metronome and raise the tempo a little each day.</span></div>
      </div>
      </div>
      <div className="split-work">
        <ExerciseRunner exercise={song} services={services} stage={2} onResult={onResult} onNext={onNext} />
      </div>
      </div>
    </>
  );
}
