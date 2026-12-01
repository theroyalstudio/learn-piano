import { useEffect, useMemo, useRef, useState } from "react";
import type { ExpectedNote, Verdict } from "../../engine/types";
import { barsFor, durationFor, vexKey, type Token } from "../../notation/layout";
import { lengthInBeats } from "../../curriculum/notation";

type VF = typeof import("vexflow/bravura");
let vexflow: Promise<VF> | null = null;
/** VexFlow is large, so it loads the first time a staff is shown. */
const loadVexflow = () => (vexflow ??= import("vexflow/bravura"));

export interface StaffMark {
  beat: number;
  verdicts: (Verdict | null)[];
  /** Names under the notes, letter then solfège: ["E4", "Mi"]. */
  names?: [string, string];
}

interface Props {
  notes: readonly ExpectedNote[];
  beatsPerBar: number;
  /** Beat of the note to play now, for the cursor. */
  current?: number | null;
  /** Shapes under the notes: filled = right, ring = missed, × = wrong, a tick = early or late. */
  marks?: StaffMark[];
  /** Total beats; defaults to the end of the last note, rounded up to a full bar. */
  beats?: number;
  label?: string;
}

const BASS_Y = 75;
/** Height of one system (a line of grand staff), including the row of marks under it. */
const SYS_H = 212;
const MARKS_Y = 152;
const MIN_DRAW_WIDTH = 600;

type Pos = { x: number; line: number };

/**
 * A grand staff (treble for the right hand, bass for the left) drawn in black on white, like a printed method book.
 * Bars wrap onto new lines to fit the width, so a phrase never hides off to the side.
 */
export function Staff({ notes, beatsPerBar, current = null, marks, beats, label, timeSignature = true }: Props & { timeSignature?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLElement>(null);
  const [pos, setPos] = useState<Map<number, Pos>>(new Map());
  const [size, setSize] = useState({ width: 0, height: 0, scale: 1 });
  const [avail, setAvail] = useState(0);
  const [failed, setFailed] = useState(false);
  const bars = Math.max(1, Math.ceil((beats ?? lengthInBeats([...notes])) / beatsPerBar - 1e-6));
  const layout = useMemo(
    () => ({ treble: barsFor(notes, "R", beatsPerBar, bars), bass: barsFor(notes, "L", beatsPerBar, bars) }),
    [notes, beatsPerBar, bars],
  );

  useEffect(() => {
    const el = host.current?.parentElement;
    if (!el) return;
    const measure = () => setAvail(Math.round(el.clientWidth / 40) * 40);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!avail) return;
    let cancelled = false;
    loadVexflow()
      .then((VF) => {
        if (cancelled || !host.current) return;
        // On narrow screens draw for a wider page and scale down, as a printed page would be: two bars a line, not one.
        const drawWidth = Math.max(avail, MIN_DRAW_WIDTH);
        const r = draw(VF, host.current, layout, beatsPerBar, drawWidth, timeSignature);
        const scale = Math.min(1, avail / r.width);
        const svg = host.current.querySelector("svg");
        if (svg) {
          svg.setAttribute("viewBox", `0 0 ${r.width} ${r.height}`);
          svg.setAttribute("width", String(Math.round(r.width * scale)));
          svg.setAttribute("height", String(Math.round(r.height * scale)));
          svg.style.width = `${Math.round(r.width * scale)}px`;
          svg.style.height = `${Math.round(r.height * scale)}px`;
        }
        setPos(r.pos);
        setSize({ width: r.width, height: r.height, scale });
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, [layout, beatsPerBar, avail, timeSignature]);

  if (failed) return <p className="hint">The staff could not be drawn here.</p>;

  const c = current !== null ? pos.get(current) : undefined;
  // Show at most two lines at once and keep the line being played in view, so the page itself never has to scroll.
  const lineH = SYS_H * size.scale;
  const line = c?.line ?? 0;
  useEffect(() => {
    const el = frame.current;
    if (!el || !lineH) return;
    const top = Math.max(0, line * lineH - 4);
    if (Math.abs(el.scrollTop - top) > 2) el.scrollTo({ top, behavior: reducedMotion() ? "auto" : "smooth" });
  }, [line, lineH]);
  // Fit the frame into the space left above the on-screen keyboard: at least one line, at most two.
  const [room, setRoom] = useState(Infinity);
  useEffect(() => {
    const measure = () => {
      const el = frame.current;
      if (!el) return;
      const band = (document.querySelector(".keys-band") as HTMLElement | null)?.offsetHeight ?? 0;
      const top = el.getBoundingClientRect().top + window.scrollY;
      setRoom(window.innerHeight - band - top - 12);
    };
    measure();
    window.addEventListener("resize", measure);
    // Re-fit when the keyboard is resized by dragging its top edge.
    const band = document.querySelector(".keys-band");
    const ro = band && typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (band) ro?.observe(band);
    return () => {
      window.removeEventListener("resize", measure);
      ro?.disconnect();
    };
  }, [size.height]);
  const maxH = lineH ? Math.ceil(Math.min(size.height * size.scale, lineH * 2, Math.max(lineH, room))) + 2 : undefined;
  return (
    <figure
      ref={frame}
      className="staff"
      aria-label={label ?? "Music on the staff"}
      style={{ maxHeight: maxH }}
    >
      <div className="staff-inner" style={{ height: size.height * size.scale || undefined, width: size.width * size.scale || undefined }}>
        <div ref={host} className="staff-svg" />
        <svg className="staff-overlay" width={size.width * size.scale} height={size.height * size.scale} viewBox={`0 0 ${size.width || 1} ${size.height || 1}`} aria-hidden="true">
          {c && <rect className="staff-cursor" x={c.x - 7} y={c.line * SYS_H + MARKS_Y + 52} width="26" height="2" />}
          {marks?.map((m) => {
            const p = pos.get(m.beat);
            if (!p) return null;
            const names = m.names && (
              <g key={`${m.beat}-names`} className="staff-names">
                <text x={p.x + 5} y={p.line * SYS_H + MARKS_Y + 28}>{m.names[0]}</text>
                <text x={p.x + 5} y={p.line * SYS_H + MARKS_Y + 43} className="staff-solfege">{m.names[1]}</text>
              </g>
            );
            return [names, ...m.verdicts.map((v, i) => (
              <VerdictShape key={`${m.beat}-${i}`} v={v} x={p.x + 5 + (i - (m.verdicts.length - 1) / 2) * 12} y={p.line * SYS_H + MARKS_Y} />
            ))];
          })}
        </svg>
      </div>
    </figure>
  );
}

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function VerdictShape({ v, x, y }: { v: Verdict | null; x: number; y: number }) {
  if (v === null) return null;
  return (
    <g transform={`translate(${x - 11} ${y})`}>
      {v === "missed" && <circle cx="11" cy="6" r="4" fill="none" stroke="var(--ink)" strokeWidth="1.2" />}
      {(v === "correct" || v === "early" || v === "late") && <circle cx="11" cy="6" r="4" fill="var(--ink)" />}
      {v === "early" && <path d="M3 1V11" stroke="var(--ink)" strokeWidth="1.2" />}
      {v === "late" && <path d="M19 1V11" stroke="var(--ink)" strokeWidth="1.2" />}
      {v === "wrong" && <path d="M7 2L15 10M15 2L7 10" stroke="var(--ink)" strokeWidth="1.2" />}
    </g>
  );
}

function draw(VF: VF, el: HTMLElement, layout: { treble: Token[][]; bass: Token[][] }, beatsPerBar: number, avail: number, timeSig: boolean) {
  const { Renderer, Stave, StaveNote, Voice, Formatter, StaveConnector, Accidental, Dot } = VF;
  el.innerHTML = "";
  const count = layout.treble.length;
  const perBar = layout.treble.map((t, i) => Math.max(t.length, layout.bass[i].length));
  const head = timeSig ? 74 : 50;
  const natural = perBar.map((n) => 46 + n * 40);

  // Wrap bars into lines that fit.
  const lines: number[][] = [];
  let line: number[] = [];
  let used = 0;
  natural.forEach((w, i) => {
    if (line.length > 0 && used + w > avail - 4) {
      lines.push(line);
      line = [];
      used = 0;
    }
    if (line.length === 0) used += head;
    line.push(i);
    used += w;
  });
  if (line.length) lines.push(line);

  const lineNatural = lines.map((l) => l.reduce((a, i) => a + natural[i], 0) + head);
  const width = Math.min(avail, Math.max(...lineNatural)) + 4;
  const height = lines.length * SYS_H;
  const renderer = new Renderer(el as HTMLDivElement, Renderer.Backends.SVG);
  renderer.resize(width, height);
  const ctx = renderer.getContext();
  const pos = new Map<number, Pos>();

  lines.forEach((barsInLine, li) => {
    const y = li * SYS_H;
    // Stretch a line to the full width only when it is a full line; the last short line keeps natural spacing.
    const full = li < lines.length - 1 || lineNatural[li] > width * 0.8;
    const scale = full ? (width - 4 - head) / (lineNatural[li] - head) : 1;
    let x = 2;
    barsInLine.forEach((bi, k) => {
      const first = k === 0;
      const w = natural[bi] * scale + (first ? head : 0);
      // Less empty room above each staff than VexFlow's default, so more music fits on screen.
      const top = new Stave(x, y, w, { space_above_staff_ln: 2.5 });
      const bottom = new Stave(x, y + BASS_Y, w, { space_above_staff_ln: 2.5 });
      if (first) {
        top.addClef("treble");
        bottom.addClef("bass");
        if (timeSig && li === 0) {
          top.addTimeSignature(`${beatsPerBar}/4`);
          bottom.addTimeSignature(`${beatsPerBar}/4`);
        }
      }
      const last = bi === count - 1;
      if (last) {
        top.setEndBarType(VF.Barline.type.END);
        bottom.setEndBarType(VF.Barline.type.END);
      }
      top.setContext(ctx).draw();
      bottom.setContext(ctx).draw();
      if (first) {
        new StaveConnector(top, bottom).setType("brace").setContext(ctx).draw();
        new StaveConnector(top, bottom).setType("singleLeft").setContext(ctx).draw();
      }
      new StaveConnector(top, bottom).setType(last ? "boldDoubleRight" : "singleRight").setContext(ctx).draw();

      const make = (tokens: Token[], clef: "treble" | "bass") =>
        tokens.map((t) => {
          const { d, dot } = durationFor(t.beats, t.rest, beatsPerBar);
          const restKey = clef === "treble" ? (d === "w" ? "d/5" : "b/4") : d === "w" ? "f/3" : "d/3";
          const note = new StaveNote({
            clef,
            keys: t.rest ? [restKey] : t.keys.map(vexKey),
            duration: t.rest ? `${d}r` : d,
            auto_stem: !t.rest,
            align_center: t.rest && t.beats === beatsPerBar,
          });
          if (!t.rest) t.keys.forEach((k, j) => [1, 3, 6, 8, 10].includes(k % 12) && note.addModifier(new Accidental("#"), j));
          if (dot) Dot.buildAndAttach([note], { all: true });
          return { note, t };
        });
      const tn = make(layout.treble[bi], "treble");
      const bn = make(layout.bass[bi], "bass");
      const voice = (ns: { note: InstanceType<VF["StaveNote"]> }[]) =>
        new Voice({ num_beats: beatsPerBar, beat_value: 4 }).setMode(Voice.Mode.SOFT).addTickables(ns.map((n) => n.note));
      const vt = voice(tn);
      const vb = voice(bn);
      // Eighth notes are beamed in pairs within each beat, as printed music does.
      const beams = [...VF.Beam.generateBeams(tn.map((n) => n.note)), ...VF.Beam.generateBeams(bn.map((n) => n.note))];
      const start = Math.max(top.getNoteStartX(), bottom.getNoteStartX());
      top.setNoteStartX(start);
      bottom.setNoteStartX(start);
      new Formatter().joinVoices([vt]).joinVoices([vb]).format([vt, vb], Math.max(20, top.getNoteEndX() - start - 14));
      vt.draw(ctx, top);
      vb.draw(ctx, bottom);
      for (const b of beams) b.setContext(ctx).draw();
      for (const { note, t } of [...tn, ...bn]) if (!t.rest && !pos.has(t.beat)) pos.set(t.beat, { x: note.getAbsoluteX(), line: li });
      x += w;
    });
  });
  el.querySelector("svg")?.setAttribute("aria-hidden", "true");
  return { pos, width, height };
}
