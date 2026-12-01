import type { AudioEngine } from "./AudioEngine";

export interface MetronomeRun {
  /** performance.now() time at which beat 0 (the first beat after the count-in) is heard. */
  startMs: number;
  msPerBeat: number;
  /** Total beats scheduled after the count-in. */
  beats: number;
}

/**
 * Schedules clicks ahead of time on the audio clock, so they stay exact however busy the page is.
 * Beat times are reported on the performance.now() clock, the same clock as MIDI notes.
 */
export class Metronome {
  private timer: number | null = null;

  constructor(private audio: AudioEngine) {}

  /**
   * Count-in, then `beats` more clicks. Returns where beat 0 lands.
   * Call from a click or key press, so audio is allowed to start.
   */
  async start(opts: { bpm: number; beatsPerBar: number; countIn: number; beats: number; clicks?: boolean }): Promise<MetronomeRun> {
    await this.audio.unlock();
    this.stop();
    const spb = 60 / opts.bpm;
    const first = this.audio.now + 0.25;
    const total = opts.countIn + opts.beats;
    const beat0 = first + opts.countIn * spb;
    let next = 0;
    const clicks = opts.clicks ?? true;
    const pump = () => {
      const horizon = this.audio.now + 0.12;
      while (next < total && first + next * spb < horizon) {
        const bar = next < opts.countIn ? next : next - opts.countIn;
        if (clicks || next < opts.countIn) this.audio.click(first + next * spb, bar % opts.beatsPerBar === 0);
        next++;
      }
      if (next >= total) this.stop();
    };
    pump();
    this.timer = window.setInterval(pump, 25);
    return { startMs: this.audio.audioToPerf(beat0), msPerBeat: spb * 1000, beats: opts.beats };
  }

  stop(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
  }
}

/**
 * Tap-along latency measurement: given the heard click times and the taps, returns the typical
 * delay between hearing a click and the note arriving. Ignores the first taps while the player
 * finds the beat, and uses the median so one stray tap doesn't move it.
 */
export function measureLatency(clicks: number[], taps: number[], skip = 3): number | null {
  if (clicks.length < 2) return null;
  const gap = clicks[1] - clicks[0];
  const offsets: number[] = [];
  for (const t of taps) {
    let best = clicks[0];
    for (const c of clicks) if (Math.abs(t - c) < Math.abs(t - best)) best = c;
    const i = clicks.indexOf(best);
    if (i < skip) continue;
    if (Math.abs(t - best) > gap / 2) continue;
    offsets.push(t - best);
  }
  if (offsets.length < 4) return null;
  offsets.sort((a, b) => a - b);
  const mid = Math.floor(offsets.length / 2);
  const median = offsets.length % 2 ? offsets[mid] : (offsets[mid - 1] + offsets[mid]) / 2;
  return Math.max(-200, Math.min(200, Math.round(median)));
}
