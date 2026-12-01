import { useEffect, useRef, useState } from "react";
import { Metronome, measureLatency } from "../audio/Metronome";
import type { Services } from "../services";

const CLICKS = 12;
const BPM = 80;

/** Tap along to 12 clicks; the typical delay is stored and taken off every timing measurement. */
export function LatencyCheck({ services }: { services: Services }) {
  const [state, setState] = useState<"idle" | "running" | "failed">("idle");
  const [taps, setTaps] = useState(0);
  const latency = services.settings.getSnapshot().latencyMs;
  const stopRef = useRef<() => void>(() => {});

  useEffect(() => () => stopRef.current(), []);

  const run = async () => {
    const metro = new Metronome(services.audio);
    const times: number[] = [];
    setTaps(0);
    const off = services.bus.subscribe((e) => {
      if (e.type === "noteon") {
        times.push(e.time);
        setTaps(times.length);
      }
    });
    setState("running");
    const r = await metro.start({ bpm: BPM, beatsPerBar: 4, countIn: 0, beats: CLICKS });
    const clicks = Array.from({ length: CLICKS }, (_, i) => r.startMs + i * r.msPerBeat);
    const timer = window.setTimeout(() => {
      off();
      const value = measureLatency(clicks, times);
      if (value === null) setState("failed");
      else {
        services.settings.update({ latencyMs: value });
        setState("idle");
      }
    }, r.startMs + CLICKS * r.msPerBeat + 300 - performance.now());
    stopRef.current = () => {
      metro.stop();
      off();
      window.clearTimeout(timer);
    };
  };

  return (
    <>
      {state === "running" ? (
        <>Play any key with each click, {CLICKS} times. <span className="tnum">{taps}</span></>
      ) : (
        <>
          {latency === 0 ? "Not measured." : `${Math.abs(latency)} ms ${latency > 0 ? "after" : "before"} the click; timing is corrected by this.`}{" "}
          <button className="text-button" onClick={() => void run()}>{latency === 0 ? "Measure" : "Measure again"}</button>
          {state === "failed" && <span className="aside">Not enough taps landed near the clicks. Try again, one key per click.</span>}
          <span className="aside">Tap along to {CLICKS} clicks on the MiniFreak, so scores are fair to your setup.</span>
        </>
      )}
    </>
  );
}
