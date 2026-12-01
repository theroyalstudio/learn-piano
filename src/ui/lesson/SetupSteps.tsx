import { useEffect, useState, useSyncExternalStore } from "react";
import type { Services } from "../../services";
import { rangeLabel } from "../format";

/** Lesson 0.1: passes once a MIDI keyboard is connected, or when the learner chooses the screen keyboard. */
export function ConnectStep({ services, passed, onPass }: { services: Services; passed: boolean; onPass: (detail: Record<string, string>) => void }) {
  const m = useSyncExternalStore(services.midi.subscribe, services.midi.getSnapshot);
  const [heard, setHeard] = useState<string | null>(null);

  useEffect(
    () =>
      services.bus.subscribe((e) => {
        if (e.type === "noteon" && e.source === "midi") setHeard(String(e.midi));
      }),
    [services.bus],
  );
  useEffect(() => {
    if (heard && m.connected && !passed) onPass({ device: m.selectedName ?? "MIDI" });
  }, [heard, m.connected, m.selectedName, passed, onPass]);

  return (
    <section className="exercise">
      <p className="kicker">Step</p>
      <h2 className="headline">{m.connected ? (heard ? "Connected. The app hears your keyboard." : "Connected. Now play any key on it.") : "Connect your keyboard."}</h2>
      <p className="instruction">
        {m.access === "unsupported"
          ? "This browser has no Web MIDI. Open the app in Dia or Chrome to use the MiniFreak."
          : m.access === "denied"
            ? "The browser blocked MIDI. Allow it in the site settings, then try again."
            : m.connected
              ? `${m.selectedName}.`
              : m.access === "ready"
                ? "No MIDI device yet. Plug in the MiniFreak by USB and switch it on; it appears here by itself."
                : "Press the button and allow MIDI access when the browser asks."}
      </p>
      <div className="controls">
        {(m.access === "idle" || m.access === "denied") && (
          <div className="control"><button className="text-button strong" onClick={() => services.midi.connect()}>Connect MIDI</button></div>
        )}
        {!passed && (
          <div className="control"><button className="text-button" onClick={() => onPass({ device: "screen" })}>Use the on-screen keyboard for now</button></div>
        )}
      </div>
      {passed && <p className="hint">Done. You can change devices any time under Setup.</p>}
    </section>
  );
}

/** Lesson 0.2: lowest key, then highest. */
export function CalibrateStep({ services, passed, onPass }: { services: Services; passed: boolean; onPass: (detail: Record<string, number>) => void }) {
  const s = useSyncExternalStore(services.session.subscribe, services.session.getSnapshot);
  const [started, setStarted] = useState(false);

  useEffect(() => {
    if (started && s.calibration.step === "idle" && s.range) {
      setStarted(false);
      onPass({ low: s.range.low, high: s.range.high });
    }
  }, [started, s.calibration.step, s.range, onPass]);

  const measuring = s.calibration.step !== "idle";
  return (
    <section className="exercise">
      <p className="kicker">Step</p>
      <h2 className="headline">
        {measuring ? (s.calibration.step === "lowest" ? "Press the lowest key on your keyboard." : "Now press the highest key.") : s.range ? `Your keys run from ${rangeLabel(s.range)}.` : "Measure your keyboard."}
      </h2>
      {s.calibrationError && <p className="instruction">{s.calibrationError}</p>}
      <div className="controls">
        <div className="control">
          {measuring ? (
            <button className="text-button" onClick={() => { services.session.cancelCalibration(); setStarted(false); }}>Cancel</button>
          ) : (
            <button className="text-button strong" onClick={() => { setStarted(true); services.session.startCalibration(); }}>
              {s.range ? "Measure again" : "Measure now"}
            </button>
          )}
        </div>
        {!measuring && s.range && !passed && (
          <div className="control"><button className="text-button" onClick={() => onPass({ low: s.range!.low, high: s.range!.high })}>That&rsquo;s right</button></div>
        )}
      </div>
      {passed && !measuring && <p className="hint">Done. Lessons now fit your keys. Press an octave button and the app follows.</p>}
    </section>
  );
}

/** A list to tick off honestly; passes when every item is ticked. */
export function SelfCheck({ title, items, passed, onPass }: { title: string; items: string[]; passed: boolean; onPass: () => void }) {
  const [ticked, setTicked] = useState<boolean[]>(() => items.map(() => passed));
  const all = ticked.every(Boolean);
  useEffect(() => {
    if (all && !passed) onPass();
  }, [all, passed, onPass]);
  return (
    <section className="exercise">
      <p className="kicker">Step</p>
      <h2 className="headline">{title}</h2>
      <ul className="ticks">
        {items.map((item, i) => (
          <li key={i}>
            <label>
              <input type="checkbox" checked={ticked[i]} onChange={(e) => setTicked(ticked.map((t, j) => (j === i ? e.target.checked : t)))} />
              <span>{item}</span>
            </label>
          </li>
        ))}
      </ul>
      {passed && <p className="hint">Done. Check these again whenever something feels tight.</p>}
    </section>
  );
}

const ROUTINE = [
  ["3 min", "Review", "Something you learned earlier, so it stays."],
  ["9 min", "Lesson", "The next new thing, slowly."],
  ["4 min", "Drill", "Your weakest skill, chosen from your results."],
  ["4 min", "Play", "Something you enjoy. Later this is a piece to learn."],
] as const;

export function RoutineStep({ passed, onPass }: { passed: boolean; onPass: () => void }) {
  return (
    <section className="exercise">
      <p className="kicker">Step</p>
      <h2 className="headline">Twenty minutes a day.</h2>
      <dl className="table compact">
        {ROUTINE.map(([time, what, why]) => (
          <div key={what}>
            <dt>{time} · {what}</dt>
            <dd>{why}</dd>
          </div>
        ))}
      </dl>
      <p className="hint">Same time each day helps: after coffee, before dinner. Stop while it still feels good.</p>
      <div className="controls">
        <div className="control">
          {passed ? <span className="label">Agreed</span> : <button className="text-button strong" onClick={onPass}>Sounds good</button>}
        </div>
      </div>
    </section>
  );
}
