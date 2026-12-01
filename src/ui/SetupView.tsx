import type { AudioSnapshot } from "../audio/AudioEngine";
import type { SessionSnapshot } from "../core/session";
import type { MidiSnapshot } from "../midi/MidiManager";
import type { Services } from "../services";
import type { Settings } from "../settings";
import { LatencyCheck } from "./LatencyCheck";
import { keysLabel, rangeLabel, synthRangeLabel } from "./format";

interface Props {
  services: Services;
  session: SessionSnapshot;
  midi: MidiSnapshot;
  audio: AudioSnapshot;
  prefs: Settings;
}

export function SetupView({ services, session, midi, audio, prefs }: Props) {
  const set = (patch: Partial<Settings>) => services.settings.update(patch);

  return (
    <dl className="table">
      <div>
        <dt>Browser</dt>
        <dd>
          {midi.access === "unsupported"
            ? "This browser has no Web MIDI. Use Chrome, Edge, Dia or Firefox to play from the MiniFreak; the on-screen keyboard works here."
            : "Web MIDI is available."}
        </dd>
      </div>

      <div>
        <dt>Access</dt>
        <dd>
          {midi.access === "ready" && "Allowed."}
          {midi.access === "idle" && <button className="text-button" onClick={() => services.midi.connect()}>Allow MIDI</button>}
          {midi.access === "requesting" && "Answer the browser's prompt."}
          {midi.access === "denied" && (
            <>
              {midi.error} <button className="text-button" onClick={() => services.midi.connect()}>Try again</button>
            </>
          )}
          {midi.access === "unsupported" && "—"}
        </dd>
      </div>

      <div>
        <dt>Device</dt>
        <dd>
          {midi.access !== "ready" ? (
            "—"
          ) : midi.devices.length === 0 ? (
            "No MIDI devices found. Connect the MiniFreak by USB and switch it on."
          ) : (
            <ul className="choices">
              {midi.devices.map((d) => (
                <li key={d.id}>
                  <button className="switch" aria-pressed={d.id === midi.selectedId} disabled={!d.connected} onClick={() => services.midi.select(d.id)}>
                    {d.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </dd>
      </div>

      <div>
        <dt>Range</dt>
        <dd>
          {session.range ? (
            <>
              {rangeLabel(session.range)} · {keysLabel(session.range)}
              <span className="aside">The synth&rsquo;s own display calls these {synthRangeLabel(session.range, prefs.synthMiddleC)}.</span>
            </>
          ) : (
            "Not measured yet."
          )}{" "}
          {midi.connected && (
            <button className="text-button" onClick={() => services.session.startCalibration()}>
              {session.range ? "Measure again" : "Measure"}
            </button>
          )}
        </dd>
      </div>

      <div>
        <dt>Synth naming</dt>
        <dd>
          <span className="aside-inline">The app calls Middle C &ldquo;C4&rdquo;. Your synth calls it</span>{" "}
          {(["C3", "C4"] as const).map((v) => (
            <button key={v} className="switch" aria-pressed={prefs.synthMiddleC === v} onClick={() => set({ synthMiddleC: v })}>
              {v}
            </button>
          ))}
        </dd>
      </div>

      <div>
        <dt>Sound</dt>
        <dd>
          <button className="switch" aria-pressed={prefs.sound} onClick={() => { services.audio.enabled = true; set({ sound: true }); }}>On</button>{" "}
          <button className="switch" aria-pressed={!prefs.sound} onClick={() => { services.audio.enabled = false; services.audio.panic(); set({ sound: false }); }}>Off</button>
          <span className="aside">
            {audio.piano === "ready" ? "Grand piano loaded." : audio.piano === "loading" ? `Loading grand piano, ${Math.round(audio.progress * 100)}%.` : audio.piano === "fallback" ? "Piano samples couldn't load; a simple tone plays instead." : "Starts after your first click or key press."}
          </span>
        </dd>
      </div>

      <div>
        <dt>Timing</dt>
        <dd>
          <LatencyCheck services={services} />
        </dd>
      </div>

      <div>
        <dt>Labels</dt>
        <dd>
          <button className="switch" aria-pressed={prefs.letterNames} onClick={() => set({ letterNames: true })}>All letters</button>{" "}
          <button className="switch" aria-pressed={!prefs.letterNames} onClick={() => set({ letterNames: false })}>Only C</button>
        </dd>
      </div>

      <div>
        <dt>Computer keys</dt>
        <dd>
          A W S E D F T G Y H U J K play C to C. Z and X move an octave; now octave {prefs.computerOctave}.
        </dd>
      </div>

      <div>
        <dt>MiniFreak</dt>
        <dd>
          <ol className="checklist">
            <li>Connect it by USB to this computer.</li>
            <li>Turn its volume down: the app plays the piano sound.</li>
            <li>Switch off the arpeggiator and sequencer, which also send notes.</li>
            <li>A sustain pedal in its pedal input works here too.</li>
          </ol>
        </dd>
      </div>
    </dl>
  );
}
