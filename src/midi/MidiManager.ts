import type { NoteBus } from "../core/bus";
import { parseMidi } from "./parse";

export type MidiAccessState = "unsupported" | "idle" | "requesting" | "denied" | "ready";

export interface MidiDevice {
  id: string;
  name: string;
  manufacturer: string;
  connected: boolean;
}

export interface MidiSnapshot {
  access: MidiAccessState;
  devices: MidiDevice[];
  selectedId: string | null;
  selectedName: string | null;
  /** True while the chosen device is plugged in and open. */
  connected: boolean;
  error: string | null;
}

const PREFERRED = /minifreak/i;

/**
 * Owns Web MIDI: permission, the device list, hot-plugging and the chosen input.
 * Every note from the chosen input goes onto the shared bus with its own timestamp.
 */
export class MidiManager {
  private access: MIDIAccess | null = null;
  private input: MIDIInput | null = null;
  private listeners = new Set<() => void>();
  private snap: MidiSnapshot;
  /** Name of the device the person last chose, so it reconnects after unplugging or a reload. */
  private wantedName: string | null;

  constructor(
    private bus: NoteBus,
    options: { preferredName?: string | null; onDisconnect?: () => void } = {},
  ) {
    this.wantedName = options.preferredName ?? null;
    this.onDisconnect = options.onDisconnect ?? (() => {});
    const supported = typeof navigator !== "undefined" && typeof navigator.requestMIDIAccess === "function";
    this.snap = {
      access: supported ? "idle" : "unsupported",
      devices: [],
      selectedId: null,
      selectedName: null,
      connected: false,
      error: null,
    };
  }

  private onDisconnect: () => void;

  get snapshot(): MidiSnapshot {
    return this.snap;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): MidiSnapshot => this.snap;

  private set(patch: Partial<MidiSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    for (const l of this.listeners) l();
  }

  /** Asks for MIDI access. Chromium browsers show a permission prompt the first time. */
  async connect(): Promise<void> {
    if (this.snap.access === "unsupported" || this.snap.access === "requesting") return;
    if (this.access) return this.refresh();
    this.set({ access: "requesting", error: null });
    try {
      this.access = await navigator.requestMIDIAccess({ sysex: false });
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      this.set({
        access: "denied",
        error: name === "SecurityError" || name === "NotAllowedError"
          ? "MIDI access was blocked. Allow it in the browser's site settings, then try again."
          : "The browser could not open MIDI.",
      });
      return;
    }
    this.access.onstatechange = () => this.refresh();
    this.set({ access: "ready" });
    this.refresh();
  }

  /** Has the browser already granted access? Lets the app reconnect silently on reload. */
  async alreadyGranted(): Promise<boolean> {
    try {
      const status = await navigator.permissions.query({ name: "midi" as PermissionName });
      return status.state === "granted";
    } catch {
      return false;
    }
  }

  select(id: string): void {
    const device = this.snap.devices.find((d) => d.id === id);
    if (!device) return;
    this.wantedName = device.name;
    this.attach(id);
  }

  private devicesFromAccess(): MidiDevice[] {
    if (!this.access) return [];
    const list: MidiDevice[] = [];
    this.access.inputs.forEach((input) => {
      list.push({
        id: input.id,
        name: input.name ?? "Unnamed device",
        manufacturer: input.manufacturer ?? "",
        connected: input.state === "connected",
      });
    });
    return list;
  }

  private refresh(): void {
    const devices = this.devicesFromAccess();
    this.set({ devices });

    const current = this.input && devices.find((d) => d.id === this.input!.id && d.connected);
    if (current) {
      if (!this.snap.connected) this.set({ connected: true });
      return;
    }
    if (this.input) {
      // The chosen device went away: let go of everything it was holding, so no note hangs.
      this.detach();
      this.onDisconnect();
    }
    const live = devices.filter((d) => d.connected);
    const pick =
      (this.wantedName && live.find((d) => d.name === this.wantedName)) ||
      live.find((d) => PREFERRED.test(d.name)) ||
      (this.wantedName ? undefined : live[0]);
    if (pick) this.attach(pick.id);
  }

  private attach(id: string): void {
    if (!this.access) return;
    const input = this.access.inputs.get(id);
    if (!input) return;
    if (this.input && this.input.id !== id) {
      this.detach();
      this.onDisconnect();
    }
    this.input = input;
    input.onmidimessage = (e: MIDIMessageEvent) => {
      if (!e.data) return;
      const event = parseMidi(e.data, e.timeStamp);
      if (event) this.bus.emit(event);
    };
    input.open?.().catch(() => {});
    this.set({ selectedId: input.id, selectedName: input.name ?? null, connected: true });
  }

  private detach(): void {
    if (this.input) this.input.onmidimessage = null;
    this.input = null;
    this.set({ connected: false });
  }
}
