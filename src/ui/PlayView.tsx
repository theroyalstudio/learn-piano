import { useEffect, useState } from "react";
import type { SessionSnapshot } from "../core/session";
import type { MidiSnapshot } from "../midi/MidiManager";
import { noteInfo, noteName } from "../music/notes";
import { rangeLabel, seconds } from "./format";

interface Props {
  session: SessionSnapshot;
  midi: MidiSnapshot;
  onCalibrate: () => void;
  onCancelCalibration: () => void;
}

const SOURCE: Record<string, string> = { midi: "MIDI", mouse: "Screen", computer: "Keys" };

export function PlayView({ session, midi, onCalibrate, onCancelCalibration }: Props) {
  const now = useNow(session.held.size > 0 || session.shiftNotice !== null);
  const { calibration, log, held, start } = session;
  const latest = log[0];
  const heldNames = [...held.keys()].sort((x, y) => x - y).map(noteName);
  const showShift = session.shiftNotice && now - session.shiftNotice.at < 5000;

  return (
    <>
      {calibration.step !== "idle" ? (
        <section className="callout" aria-live="polite">
          <p className="kicker">Measure your keyboard · step {calibration.step === "lowest" ? 1 : 2} of 2</p>
          <h2 className="headline">
            {calibration.step === "lowest" ? "Press the lowest key on your keyboard." : "Now press the highest key."}
          </h2>
          {session.calibrationError && <p className="note">{session.calibrationError}</p>}
          <button className="text-button" onClick={onCancelCalibration}>Cancel</button>
        </section>
      ) : midi.connected && !session.range ? (
        <section className="callout">
          <p className="kicker">One-time setup</p>
          <h2 className="headline">Measure your keyboard&rsquo;s range, so lessons fit under your fingers.</h2>
          <button className="text-button strong" onClick={onCalibrate}>Measure now</button>
        </section>
      ) : null}

      {showShift && session.range && (
        <p className="notice" role="status">
          Octave {session.shiftNotice!.octaves > 0 ? "+" : "−"}{Math.abs(session.shiftNotice!.octaves)} detected · keyboard now {rangeLabel(session.range)}
        </p>
      )}

      <section className="now" aria-label="Now playing">
        <p className="kicker">{held.size > 0 ? "Playing" : latest ? "Last note" : "Play a note"}</p>
        <p className="now-notes">{heldNames.length ? heldNames.join("  ") : latest ? noteName(latest.midi) : ""}</p>
        {latest && (
          <p className="now-meta">
            Octave {noteInfo(latest.midi).octave} · Velocity {latest.velocity} ·{" "}
            {latest.off === null ? `Holding ${seconds(now - latest.on)} s` : `Held ${seconds(latest.off - latest.on)} s`}
          </p>
        )}
      </section>

      <section aria-label="Note log">
        <div className="log-head small-caps">
          <span>Pressed</span><span>Note</span><span className="num">Vel</span><span className="num">Held</span><span className="num">From</span>
        </div>
        {log.length === 0 ? (
          <p className="empty">Notes appear here as you play: when you pressed, which note, how hard and how long.</p>
        ) : (
          <ol className="log">
            {log.map((n) => (
              <li key={n.key} className="log-row">
                <span className="tnum">{seconds(n.on - (start ?? n.on))}</span>
                <span>{noteName(n.midi)}</span>
                <span className="num tnum">{n.velocity}</span>
                <span className="num tnum">{n.off === null ? "…" : seconds(n.off - n.on)}</span>
                <span className="num small-caps">{SOURCE[n.source]}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </>
  );
}

/** Re-renders about ten times a second while something is changing over time. */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!active) return;
    const id = setInterval(() => setNow(performance.now()), 100);
    return () => clearInterval(id);
  }, [active]);
  return active ? now : performance.now();
}
